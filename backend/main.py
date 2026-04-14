"""
Interpreter Backend — FastAPI WebSocket Server
Handles: Audio → STT/Translation → TTS → Audio
"""

import asyncio
import base64
import json
import logging
import os
import re
import struct
import time
from contextlib import asynccontextmanager
from datetime import datetime, timedelta

import httpx
from azure.storage.blob import BlobServiceClient, generate_blob_sas, BlobSasPermissions
from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from pathlib import Path

from pydantic import BaseModel
from fastapi.responses import HTMLResponse, JSONResponse

from services.speechmatics_client import SpeechmaticsClient
from services.minimax_client import MinimaxClient, get_language_name
from services.speechmatics_tts_client import SpeechmaticsTTSClient
from services.azure_translation_client import AzureTranslationClient
from services.azure_conversation_client import AzureConversationClient
from services.azure_tts_client import AzureTtsClient
from services.profile_store import init_db, get_profile, upsert_profile, update_voice_profile, set_voice_status, list_profiles
from services.azure_translator import translate_text_azure
from supermemory.client import SupermemorySession
from supermemory.query import query_memories

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("interpreter")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Application lifespan context manager."""
    logger.info("Interpreter backend starting...")
    init_db()
    logger.info("SQLite profile store initialized")
    yield
    logger.info("Interpreter backend shutting down.")


app = FastAPI(title="Interpreter Backend", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


ENV_PATH = Path(__file__).resolve().parent / ".env"

MANAGED_ENV_KEYS = [
    "SPEECHMATICS_API_KEY",
    "MINIMAX_API_KEY",
    "USE_SPEECHMATICS_TRANSLATION",
    "TTS_PROVIDER",
    "STT_PROVIDER",
    "TRANSLATION_TRIGGER_CHAR_THRESHOLD",
    "SPEECHMATICS_MAX_DELAY",
    "SPEECHMATICS_RT_WS_URL",
    "AZURE_SPEECH_KEY",
    "AZURE_SPEECH_REGION",
    "AZURE_SEGMENTATION_SILENCE_MS",
]


def _read_env() -> dict[str, str]:
    vals: dict[str, str] = {}
    if not ENV_PATH.exists():
        return vals
    for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if "=" in line:
            k, v = line.split("=", 1)
            vals[k.strip()] = v.strip()
    return vals


def _write_env(updates: dict[str, str]) -> None:
    lines: list[str] = []
    seen: set[str] = set()
    if ENV_PATH.exists():
        for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if stripped and not stripped.startswith("#") and "=" in stripped:
                k = stripped.split("=", 1)[0].strip()
                if k in updates:
                    lines.append(f"{k}={updates[k]}")
                    seen.add(k)
                    continue
            lines.append(line)
    for k, v in updates.items():
        if k not in seen:
            lines.append(f"{k}={v}")
    ENV_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")


@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "ok", "service": "interpreter-backend"}


@app.get("/test-azure")
async def test_azure():
    """Test Azure Speech Services configuration independently of WebSocket."""
    azure_key = os.getenv("AZURE_SPEECH_KEY", "")
    azure_region = os.getenv("AZURE_SPEECH_REGION", "eastus")

    if not azure_key:
        return JSONResponse(
            {"status": "error", "message": "AZURE_SPEECH_KEY not configured"},
            status_code=500
        )

    try:
        import azure.cognitiveservices.speech as speechsdk

        # Create a basic speech config to verify credentials
        speech_config = speechsdk.SpeechConfig(
            subscription=azure_key,
            region=azure_region
        )

        return {
            "status": "ok",
            "key_prefix": azure_key[:8] if len(azure_key) >= 8 else "****",
            "region": azure_region,
            "message": "Azure Speech config created successfully"
        }
    except Exception as e:
        return JSONResponse(
            {"status": "error", "message": f"Azure config test failed: {str(e)}"},
            status_code=500
        )


@app.get("/api/settings")
async def get_settings():
    env = _read_env()
    result = {}
    for k in MANAGED_ENV_KEYS:
        val = env.get(k, "")
        if "KEY" in k and val:
            result[k] = val[:4] + "****" + val[-4:] if len(val) > 8 else "****"
        else:
            result[k] = val
    result["_keys_configured"] = bool(env.get("SPEECHMATICS_API_KEY"))
    return result


class SettingsPayload(BaseModel):
    settings: dict[str, str]


@app.post("/api/settings")
async def update_settings(payload: SettingsPayload):
    allowed = {k: v for k, v in payload.settings.items() if k in MANAGED_ENV_KEYS}
    if not allowed:
        return JSONResponse({"error": "No valid settings provided"}, status_code=400)
    _write_env(allowed)
    load_dotenv(override=True)
    return {"updated": list(allowed.keys()), "message": "Settings saved. Restart translation session to apply."}


@app.get("/", response_class=HTMLResponse)
async def dashboard():
    html_path = Path(__file__).resolve().parent / "dashboard.html"
    return HTMLResponse(html_path.read_text(encoding="utf-8"))


# ── Voice Profile REST API (replaces Convex) ──────────────────────────


class ProfilePayload(BaseModel):
    user_id: str
    display_name: str
    language: str
    email: str | None = None


class VoiceProfilePayload(BaseModel):
    user_id: str
    voice_profile_id: str
    voice_profile_status: str = "ready"
    voice_audio_path: str | None = None


class VoiceStatusPayload(BaseModel):
    user_id: str
    status: str


@app.get("/api/voice-profile")
async def get_voice_profile(userId: str):
    """Lookup a user's voice profile by userId — mirrors the old Convex HTTP endpoint."""
    profile = get_profile(userId)
    if not profile:
        return JSONResponse({"error": "Profile not found"}, status_code=404)
    return {
        "voiceProfileId": profile.get("voice_profile_id"),
        "voiceAudioUrl": profile.get("voice_audio_path"),
        "voiceProfileStatus": profile.get("voice_profile_status", "none"),
        "language": profile.get("language"),
        "displayName": profile.get("display_name"),
    }


@app.get("/api/profiles")
async def api_list_profiles():
    return list_profiles()


@app.post("/api/profiles")
async def api_upsert_profile(payload: ProfilePayload):
    return upsert_profile(
        user_id=payload.user_id,
        display_name=payload.display_name,
        language=payload.language,
        email=payload.email,
    )


@app.post("/api/voice-profile")
async def api_update_voice_profile(payload: VoiceProfilePayload):
    result = update_voice_profile(
        user_id=payload.user_id,
        voice_profile_id=payload.voice_profile_id,
        voice_profile_status=payload.voice_profile_status,
        voice_audio_path=payload.voice_audio_path,
    )
    if not result:
        return JSONResponse({"error": "Profile not found. Create a profile first."}, status_code=404)
    return result


@app.patch("/api/voice-status")
async def api_set_voice_status(payload: VoiceStatusPayload):
    result = set_voice_status(user_id=payload.user_id, status=payload.status)
    if not result:
        return JSONResponse({"error": "Profile not found"}, status_code=404)
    return result


# ── ASL Translation Endpoint ──────────────────────────────────────────


class ASLTranslatePayload(BaseModel):
    text: str
    source_lang: str = "en"
    target_lang: str = "en"


class MemoryQueryPayload(BaseModel):
    query: str
    limit: int = 5
    tab_url: str | None = None
    scope: str = "current"


@app.post("/asl")
async def asl_translate(payload: ASLTranslatePayload):
    """
    Translate text and return Hand Talk widget embed URL.

    If source and target languages are the same, returns the original text.
    Otherwise uses Azure Translator as fallback.
    """
    text = payload.text.strip()
    if not text:
        return JSONResponse({"error": "Text is required"}, status_code=400)

    source_lang = payload.source_lang
    target_lang = payload.target_lang

    # If same language, no translation needed
    if source_lang == target_lang:
        translated_text = text
    else:
        # Use Azure Translator as fallback
        azure_translator_key = os.getenv("AZURE_TRANSLATOR_KEY", "")
        azure_translator_region = os.getenv("AZURE_TRANSLATOR_REGION", "eastus")

        if not azure_translator_key:
            return JSONResponse(
                {"error": "Azure Translator not configured. Set AZURE_TRANSLATOR_KEY in .env"},
                status_code=500
            )

        try:
            translated_text = await translate_text_azure(
                text=text,
                source_lang=source_lang,
                target_lang=target_lang,
                api_key=azure_translator_key,
                region=azure_translator_region,
            )
        except Exception as e:
            logger.error(f"Azure Translator error: {e}")
            return JSONResponse({"error": f"Translation failed: {str(e)}"}, status_code=500)

    # Hand Talk widget script approach
    return {
        "translated_text": translated_text,
        "hand_talk_script": "https://api.handtalk.me/plugin/latest/handtalk.min.js",
        "hand_talk_config": {
            "token": "YOUR_HANDTALK_TOKEN_HERE",
            "align": "top",
            "side": "right"
        }
    }


@app.post("/api/memories/query")
async def api_query_memories(payload: MemoryQueryPayload):
    """
    Query Supermemory for conversation context and memories.

    Args:
        payload: Query parameters including search text, limit, tab_url, and scope

    Returns:
        Memory search results with answer and matching memory items
    """
    query = payload.query.strip()
    if not query:
        return JSONResponse({"error": "Query is required"}, status_code=400)

    try:
        return await query_memories(
            query,
            limit=max(1, min(payload.limit, 8)),
            tab_url=payload.tab_url,
        )
    except Exception as e:
        logger.error(f"Memory query failed: {e}")
        return JSONResponse({"error": str(e)}, status_code=500)


@app.get("/sign-lookup")
async def sign_lookup(word: str):
    """
    Look up ASL sign for a word.

    Returns:
    - If word is a filler: {"type": "skip", "word": "<word>"}
    - Otherwise: {"type": "fingerspell", "letters": [{"letter": "a", "url": "<sas_url>"}, ...], "word": "<word>"}
    """
    # Clean the word: lowercase and strip punctuation
    clean_word = re.sub(r'[^a-z\s]', '', word.lower().strip())

    if not clean_word:
        return JSONResponse(
            {"error": "Invalid word - must contain at least one letter"},
            status_code=400
        )

    # Define filler words to skip (3 letters or less + common fillers)
    filler_words = {
        "the", "a", "is", "it", "to", "of", "in", "and", "or",
        "an", "at", "be", "by", "do", "for", "go", "he", "i", "if",
        "me", "my", "no", "on", "so", "up", "us", "we"
    }

    # Skip filler words
    if clean_word in filler_words or len(clean_word) <= 2:
        return {
            "type": "skip",
            "word": clean_word
        }

    # Always fingerspell non-filler words - generate SAS URLs for each letter
    connection_string = os.environ.get("AZURE_STORAGE_CONNECTION_STRING", "")
    container_name = "asl-signs"

    try:
        blob_service_client = BlobServiceClient.from_connection_string(connection_string)

        # Extract only letters from the word
        letters_only = re.sub(r'[^a-z]', '', clean_word)

        letter_urls = []
        for letter in letters_only:
            blob_name = f"letters/{letter}.gif"

            # Check if blob exists
            blob_client = blob_service_client.get_blob_client(container=container_name, blob=blob_name)
            try:
                blob_client.get_blob_properties()

                # Generate SAS URL with 24-hour expiry
                # Extract account name and key from connection string
                account_name = os.environ.get("AZURE_STORAGE_ACCOUNT_NAME", "signbridgevb")
                account_key = os.environ.get("AZURE_STORAGE_ACCOUNT_KEY", "")

                sas_token = generate_blob_sas(
                    account_name=account_name,
                    container_name=container_name,
                    blob_name=blob_name,
                    account_key=account_key,
                    permission=BlobSasPermissions(read=True),
                    expiry=datetime.utcnow() + timedelta(hours=24)
                )

                sas_url = f"https://{account_name}.blob.core.windows.net/{container_name}/{blob_name}?{sas_token}"

                letter_urls.append({
                    "letter": letter,
                    "url": sas_url
                })

            except Exception as e:
                logger.warning(f"Blob not found for letter '{letter}': {e}")
                # Skip missing letters
                continue

        if not letter_urls:
            return JSONResponse(
                {"error": f"No ASL images found for word '{word}'"},
                status_code=404
            )

        return {
            "type": "fingerspell",
            "letters": letter_urls,
            "word": clean_word
        }

    except Exception as e:
        logger.error(f"Error generating SAS URLs: {e}")
        return JSONResponse(
            {"error": f"Failed to generate sign URLs: {str(e)}"},
            status_code=500
        )


@app.get("/sign-image")
async def sign_image(url: str):
    """
    Fetch ASL sign image from Azure Blob Storage and return as base64 data URL.

    This endpoint is needed because Azure Blob Storage returns images with
    Content-Type: application/octet-stream, which browsers won't render directly.

    Args:
        url: The SAS URL of the image blob

    Returns:
        {"dataUrl": "data:image/gif;base64,..."} for successful fetch
    """
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(url, timeout=10.0)
            response.raise_for_status()

            # Convert binary data to base64
            image_data = response.content
            base64_data = base64.b64encode(image_data).decode('utf-8')

            # Return as data URL
            data_url = f"data:image/gif;base64,{base64_data}"

            return {"dataUrl": data_url}

    except httpx.HTTPStatusError as e:
        logger.error(f"HTTP error fetching image from {url}: {e}")
        return JSONResponse(
            {"error": f"Failed to fetch image: HTTP {e.response.status_code}"},
            status_code=502
        )
    except Exception as e:
        logger.error(f"Error fetching image from {url}: {e}")
        return JSONResponse(
            {"error": f"Failed to fetch image: {str(e)}"},
            status_code=500
        )


@app.websocket("/ws/avatar")
async def websocket_avatar(ws: WebSocket):
    """
    Azure Avatar WebSocket endpoint.

    Protocol:
    - Client establishes WebRTC peer connection
    - Client sends text messages: {"text": "hello world"}
    - Server uses Azure Speech SDK Avatar API to generate video
    - Returns avatar video via WebRTC or fallback to text
    """
    await ws.accept()
    logger.info("[Avatar WS] Client connected")

    azure_key = os.getenv("AZURE_SPEECH_KEY", "")
    azure_region = os.getenv("AZURE_SPEECH_REGION", "eastus")

    if not azure_key:
        await ws.send_json({
            "type": "error",
            "message": "Azure Speech Key not configured"
        })
        await ws.close()
        return

    try:
        import azure.cognitiveservices.speech as speechsdk

        # Create speech config for avatar
        speech_config = speechsdk.SpeechConfig(
            subscription=azure_key,
            region=azure_region
        )

        # Avatar config - using Lisa avatar (female, American English)
        # Available avatars: lisa, anna, jenny, james
        avatar_character = "lisa"
        avatar_style = "casual-sitting"

        logger.info(f"[Avatar WS] Configured with avatar: {avatar_character}, style: {avatar_style}")

        # For now, send WebRTC signaling info
        # Azure Avatar requires WebRTC ICE server configuration
        await ws.send_json({
            "type": "avatar_ready",
            "avatar": avatar_character,
            "style": avatar_style,
            "message": "Azure Avatar service ready"
        })

        # Handle incoming messages
        while True:
            try:
                data = await ws.receive()

                if data.get("type") == "websocket.disconnect":
                    break

                if "text" in data:
                    msg = json.loads(data["text"])

                    if msg.get("type") == "text" and "text" in msg:
                        text = msg["text"].strip()
                        if not text:
                            continue

                        logger.info(f"[Avatar WS] Received text: {text[:60]}")

                        # For now, fall back to text display
                        # Full WebRTC avatar implementation requires more complex setup
                        await ws.send_json({
                            "type": "tts_fallback",
                            "text": text,
                            "message": "Displaying text - video avatar requires WebRTC setup"
                        })

                    elif msg.get("type") == "webrtc_offer":
                        # Handle WebRTC offer from client
                        # This would set up the video stream
                        logger.info("[Avatar WS] Received WebRTC offer")
                        await ws.send_json({
                            "type": "tts_fallback",
                            "text": "WebRTC offer received",
                            "message": "Avatar video streaming not yet implemented"
                        })

            except WebSocketDisconnect:
                break
            except Exception as e:
                logger.error(f"[Avatar WS] Error: {e}")
                await ws.send_json({
                    "type": "error",
                    "message": str(e)
                })

    except Exception as e:
        logger.error(f"[Avatar WS] Setup error: {e}")
        await ws.send_json({
            "type": "error",
            "message": f"Avatar setup failed: {str(e)}"
        })
    finally:
        logger.info("[Avatar WS] Client disconnected")


@app.websocket("/ws/translate")
async def websocket_translate(ws: WebSocket):
    """
    Main translation WebSocket endpoint.

    Protocol:
    - Client sends JSON config first: { type: "config", source_lang, target_lang }
    - Client sends binary PCM audio chunks (16kHz, mono, int16)
    - Server sends back:
      - JSON: { type: "transcript", text: "...", is_final: bool }
      - JSON: { type: "translated_text", text: "..." }
      - Binary: translated audio (audio bytes from selected TTS provider)
    """
    await ws.accept()
    logger.info("[WS] Client connected - WebSocket accepted")

    source_lang = "en"
    target_lang = "es"

    speechmatics_key = os.getenv("SPEECHMATICS_API_KEY", "")
    minimax_key = os.getenv("MINIMAX_API_KEY", "")
    minimax_group_id = os.getenv("MINIMAX_GROUP_ID", "")
    use_speechmatics_translation = os.getenv(
        "USE_SPEECHMATICS_TRANSLATION", "1"
    ).strip().lower() not in {"0", "false", "no"}
    tts_provider = os.getenv("TTS_PROVIDER", "azure").strip().lower() or "azure"
    translation_trigger_chars = int(
        os.getenv("TRANSLATION_TRIGGER_CHAR_THRESHOLD", "24")
    )
    translation_partial_min_delta_chars = int(
        os.getenv("TRANSLATION_PARTIAL_MIN_DELTA_CHARS", "12")
    )
    translation_partial_min_interval = (
        int(os.getenv("TRANSLATION_PARTIAL_MIN_INTERVAL_MS", "300")) / 1000.0
    )

    stt_provider = os.getenv("STT_PROVIDER", "azure").strip().lower() or "azure"
    if stt_provider not in {"azure", "azure_diarize", "speechmatics"}:
        stt_provider = "azure"

    azure_key = os.getenv("AZURE_SPEECH_KEY", "")
    azure_region = os.getenv("AZURE_SPEECH_REGION", "eastus")

    stt_client: SpeechmaticsClient | AzureTranslationClient | AzureConversationClient | None = None
    minimax = MinimaxClient(api_key=minimax_key, group_id=minimax_group_id)
    speechmatics_tts = SpeechmaticsTTSClient(api_key=speechmatics_key)
    azure_tts = AzureTtsClient(api_key=azure_key, region=azure_region)
    connection_open = True

    # Buffer for accumulating transcript before translation
    transcript_buffer = ""
    translation_queue: asyncio.Queue[str | None] = asyncio.Queue()
    translation_worker_task: asyncio.Task | None = None
    translation_lock = asyncio.Lock()
    sentence_counter = 0  # alternates voices for multi-speaker
    audio_chunk_count = 0  # track audio chunks received
    first_audio_chunk_logged = False
    supermemory_session: SupermemorySession | None = None

    # Keepalive task to prevent WebSocket timeout
    async def send_keepalive():
        """Send periodic keepalive pings to prevent WebSocket timeout."""
        while connection_open:
            try:
                await asyncio.sleep(10)
                if connection_open:
                    await safe_send_json({"type": "keepalive", "timestamp": time.time()})
                    logger.debug("[WS] Keepalive ping sent")
            except Exception as e:
                logger.warning("[WS] Keepalive error: %s", e)
                break

    keepalive_task = asyncio.create_task(send_keepalive())

    async def safe_send_json(payload: dict) -> bool:
        nonlocal connection_open
        if not connection_open:
            return False
        try:
            await ws.send_json(payload)
            return True
        except (WebSocketDisconnect, RuntimeError):
            connection_open = False
            return False

    async def safe_send_bytes(payload: bytes) -> bool:
        nonlocal connection_open
        if not connection_open:
            return False
        try:
            await ws.send_bytes(payload)
            return True
        except (WebSocketDisconnect, RuntimeError):
            connection_open = False
            return False

    async def enqueue_translation(text: str) -> None:
        if not text.strip():
            return
        if not connection_open:
            return
        await translation_queue.put(text.strip())
        logger.info("[Queue] enqueued (depth=%d): %s", translation_queue.qsize(), text[:60])

    async def translation_worker() -> None:
        while True:
            item = await translation_queue.get()
            try:
                if item is None:
                    logger.info("[Queue] worker got stop signal")
                    return
                logger.info("[Queue] processing: %s", item[:60])
                if stt_provider in {"azure", "azure_diarize"} or use_speechmatics_translation:
                    await speak_translated_text(item)
                else:
                    await translate_and_speak(item)
            except Exception as e:
                # Never let a single failure crash the worker — log and continue.
                logger.error("translation_worker error (will continue): %s", e)
            finally:
                translation_queue.task_done()

    async def on_transcript(text: str, is_final: bool):
        """Called when STT produces a transcript segment."""
        nonlocal transcript_buffer

        if not connection_open:
            return

        try:
            sent = await safe_send_json({
                "type": "transcript",
                "text": text,
                "is_final": is_final,
            })
            if not sent:
                return

            if is_final and text.strip():
                if supermemory_session:
                    supermemory_session.add_transcript(text)

                if stt_provider in {"azure", "azure_diarize"} or use_speechmatics_translation:
                    return

                transcript_buffer += " " + text.strip()

                if (
                    len(transcript_buffer) > translation_trigger_chars
                    or transcript_buffer.rstrip().endswith((".", "!", "?", "。", "！", "？"))
                ):
                    await enqueue_translation(transcript_buffer.strip())
                    transcript_buffer = ""
        except (ConnectionError, RuntimeError) as e:
            logger.error("Error in on_transcript: %s", e)

    async def on_translation(text: str, is_final: bool):
        """Called when translation produces translated text.

        Partials are shown in the UI for live visual feedback.
        Only finals are sent to TTS — this avoids word repetition
        (Azure revises partials) and audio ticks from short fragments.
        Short segmentation ensures finals arrive quickly (~5-8 words).
        """
        nonlocal sentence_counter
        if not connection_open:
            return

        try:
            if is_final:
                sentence_counter += 1
                sent = await safe_send_json({
                    "type": "translated_text",
                    "text": text,
                })
                if not sent:
                    return
                # Enqueue the complete final text for TTS
                if text.strip():
                    if supermemory_session:
                        supermemory_session.add_translation(text.strip())
                    await enqueue_translation(text.strip())
            else:
                await safe_send_json({
                    "type": "translated_text_partial",
                    "text": text,
                })
        except (ConnectionError, RuntimeError) as e:
            logger.error("Error in on_translation: %s", e)

    def _pad_wav_silence(wav_data: bytes, silence_ms: int = 150) -> bytes:
        """Append silence to a 16kHz 16-bit mono WAV for natural sentence breaks."""
        if len(wav_data) < 44 or silence_ms <= 0:
            return wav_data
        silence_bytes = int(16000 * 2 * silence_ms / 1000)
        result = bytearray(wav_data)
        # Update RIFF chunk size (offset 4) and data subchunk size (offset 40)
        struct.pack_into('<I', result, 4, struct.unpack('<I', result[4:8])[0] + silence_bytes)
        struct.pack_into('<I', result, 40, struct.unpack('<I', result[40:44])[0] + silence_bytes)
        result.extend(b'\x00' * silence_bytes)
        return bytes(result)

    async def synthesize_tts_streaming(translated_text: str) -> None:
        """Synthesize TTS and stream audio chunks to client as they arrive."""
        if not connection_open or not translated_text.strip():
            return

        gender_hint: str | None = None
        speaker_id: str | None = None
        if isinstance(stt_client, (AzureTranslationClient, AzureConversationClient)):
            gender_hint = stt_client.last_speaker_gender
            speaker_id = stt_client.last_speaker_id

        try:
            if tts_provider == "azure":
                audio_data = await azure_tts.text_to_speech(
                    text=translated_text,
                    language=target_lang,
                    gender_hint=gender_hint,
                    speaker_id=speaker_id,
                )
                if audio_data:
                    # Pad silence for natural sentence breaks
                    audio_data = _pad_wav_silence(audio_data, silence_ms=150)
                    sent = await safe_send_bytes(audio_data)
                    if sent:
                        logger.info("[TTS] Sent %d bytes of audio for: %s", len(audio_data), translated_text[:60])
                    return
                logger.warning(
                    "[TTS] Azure returned no audio for '%s' (target=%s) — falling back",
                    translated_text[:60], target_lang,
                )

            if tts_provider == "speechmatics":
                audio_data = await speechmatics_tts.text_to_speech(
                    text=translated_text,
                    language=target_lang,
                )
                if audio_data:
                    sent = await safe_send_bytes(audio_data)
                    if sent:
                        logger.info("[TTS] Sent %d bytes of audio", len(audio_data))
                    return

            # Fallback to MiniMax
            audio_data = await minimax.text_to_speech(
                text=translated_text,
                language=target_lang,
            )
            if audio_data:
                sent = await safe_send_bytes(audio_data)
                if sent:
                    logger.info("[TTS] Sent %d bytes of audio (MiniMax)", len(audio_data))

        except Exception as e:
            logger.error("TTS synthesis error: %s", e)
            await safe_send_json({
                "type": "error",
                "message": str(e),
            })

    async def speak_translated_text(translated_text: str):
        """Generate and stream TTS audio from already-translated text."""
        if not connection_open or not translated_text.strip():
            return

        try:
            logger.info("[Translate] → %s", translated_text)
            await synthesize_tts_streaming(translated_text)
        except Exception as e:
            logger.error("TTS error: %s", e)
            await safe_send_json({
                "type": "error",
                "message": str(e),
            })

    async def translate_and_speak(text: str):
        """Translate text and send back TTS audio."""
        async with translation_lock:
            if not connection_open or not text.strip():
                return
            try:
                # Step 1: Translate via MiniMax LLM
                src_name = get_language_name(source_lang)
                tgt_name = get_language_name(target_lang)

                translated_chunks: list[str] = []
                translated = ""
                last_partial_emit_at = 0.0
                last_partial_emit_len = 0
                async for chunk in minimax.translate_stream(
                    text=text,
                    source_language=src_name,
                    target_language=tgt_name,
                ):
                    if not connection_open:
                        return
                    translated_chunks.append(chunk)
                    translated = "".join(translated_chunks).strip()
                    if translated:
                        now = time.monotonic()
                        delta_len = len(translated) - last_partial_emit_len
                        should_emit_partial = (
                            delta_len >= translation_partial_min_delta_chars
                            or (now - last_partial_emit_at) >= translation_partial_min_interval
                            or translated.endswith((".", "!", "?", "。", "！", "？"))
                        )
                        if should_emit_partial:
                            sent = await safe_send_json({
                                "type": "translated_text_partial",
                                "text": translated,
                            })
                            if not sent:
                                return
                            last_partial_emit_at = now
                            last_partial_emit_len = len(translated)

                # Fallback if streaming returned no text.
                if not translated:
                    translated = await minimax.translate(
                        text=text,
                        source_language=src_name,
                        target_language=tgt_name,
                    ) or ""
                translated = translated.strip()

                if not translated:
                    return

                # Send translated text to client
                sent = await safe_send_json({
                    "type": "translated_text",
                    "text": translated,
                })
                if not sent:
                    return

                logger.info("[Translate] %s → %s", text, translated)

                # Step 2: TTS via MiniMax Speech
                audio_data = await synthesize_tts(translated)

                if audio_data:
                    # Send binary audio back
                    sent = await safe_send_bytes(audio_data)
                    if sent:
                        logger.info("[TTS] Sent %d bytes of audio", len(audio_data))

            except (httpx.HTTPStatusError, ConnectionError, ValueError) as e:
                logger.error("Translation/TTS error: %s", e)
                await safe_send_json({
                    "type": "error",
                    "message": str(e),
                })

    try:
        translation_worker_task = asyncio.create_task(translation_worker())

        while True:
            data = await ws.receive()
            if data.get("type") == "websocket.disconnect":
                connection_open = False
                break

            if "text" in data:
                # JSON message
                msg = json.loads(data["text"])

                if msg.get("type") == "config":
                    source_lang = msg.get("source_lang", "en")
                    target_lang = msg.get("target_lang", "es")
                    requested_tts_provider = str(msg.get("tts_provider", "")).strip().lower()
                    if requested_tts_provider in {"minimax", "azure"}:
                        tts_provider = requested_tts_provider
                    # Force Azure TTS for streaming — speechmatics is non-streaming (slow)
                    if tts_provider != "azure":
                        tts_provider = "azure"
                    sentence_counter = 0
                    tab_url = msg.get("tab_url") or None
                    tab_title = msg.get("tab_title") or None
                    supermemory_session = SupermemorySession(
                        source_lang=source_lang,
                        target_lang=target_lang,
                        tab_url=tab_url,
                        tab_title=tab_title,
                    )
                    logger.info("[WS] Config received: %s → %s", source_lang, target_lang)
                    logger.info("[WS] STT provider: %s  TTS provider: %s", stt_provider, tts_provider)

                    if stt_client:
                        logger.info("[WS] Closing existing STT client")
                        await stt_client.close()

                    logger.info("[WS] Creating new STT client: provider=%s", stt_provider)
                    if stt_provider == "azure":
                        stt_client = AzureTranslationClient(
                            api_key=azure_key,
                            region=azure_region,
                            language=source_lang,
                            target_language=target_lang,
                            on_transcript=on_transcript,
                            on_translation=on_translation,
                        )
                    elif stt_provider == "azure_diarize":
                        stt_client = AzureConversationClient(
                            api_key=azure_key,
                            region=azure_region,
                            language=source_lang,
                            target_language=target_lang,
                            on_transcript=on_transcript,
                            on_translation=on_translation,
                        )
                    else:
                        stt_client = SpeechmaticsClient(
                            api_key=speechmatics_key,
                            language=source_lang,
                            target_language=target_lang if use_speechmatics_translation else None,
                            on_transcript=on_transcript,
                            on_translation=on_translation if use_speechmatics_translation else None,
                        )
                    await stt_client.connect()
                    logger.info("STT client connected: provider=%s", stt_provider)

                elif msg.get("type") == "stop":
                    logger.info("Stop requested by client")
                    if stt_client:
                        await stt_client.close()
                        stt_client = None
                    # Drain pending translation
                    while not translation_queue.empty():
                        try:
                            translation_queue.get_nowait()
                            translation_queue.task_done()
                        except asyncio.QueueEmpty:
                            break
                    await safe_send_json({"type": "stopped"})

            elif "bytes" in data:
                audio_bytes = data["bytes"]
                audio_chunk_count += 1

                # Log first audio chunk for debugging
                if not first_audio_chunk_logged:
                    logger.info("[WS] First audio chunk received: %d bytes", len(audio_bytes))
                    if len(audio_bytes) < 100:
                        logger.warning("[WS] Audio chunks too small (%d bytes) - may be format issue. Expected PCM 16-bit mono 16kHz", len(audio_bytes))
                    first_audio_chunk_logged = True

                # Log periodic stats
                if audio_chunk_count % 100 == 0:
                    logger.info("[WS] Audio chunks received: %d (last chunk: %d bytes)", audio_chunk_count, len(audio_bytes))

                if stt_client and stt_client.is_connected:
                    logger.debug("[WS] Forwarding audio chunk to STT client: %d bytes", len(audio_bytes))
                    await stt_client.send_audio(audio_bytes)
                else:
                    logger.warning("[WS] STT client not connected, dropping audio chunk")

    except WebSocketDisconnect:
        connection_open = False
        logger.info("[WS] Client disconnected")
    except RuntimeError as e:
        connection_open = False
        logger.error("[WS] WebSocket error: %s", e)
    finally:
        connection_open = False
        logger.info("[WS] Cleaning up session (received %d audio chunks)", audio_chunk_count)

        # Cancel keepalive task
        if keepalive_task and not keepalive_task.done():
            keepalive_task.cancel()
            try:
                await keepalive_task
            except asyncio.CancelledError:
                pass

        if translation_worker_task:
            # Signal worker to stop after processing remaining items.
            # Do NOT drain the queue — let the worker finish what's pending.
            await translation_queue.put(None)
            try:
                await asyncio.wait_for(translation_worker_task, timeout=15.0)
            except (asyncio.TimeoutError, asyncio.CancelledError):
                logger.warning("translation_worker did not finish in time")

        if supermemory_session:
            await supermemory_session.flush()

        if stt_client:
            await stt_client.close()
        await speechmatics_tts.close()
        await minimax.close()
        await azure_tts.close()
        logger.info("Session cleaned up")
