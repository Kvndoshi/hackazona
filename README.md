# SignBridge Final - Live Translation with ASL Support

A comprehensive Chrome extension for real-time speech translation with Text-to-Speech and ASL (American Sign Language) avatar support. Perfect for Google Meet calls and live conversations.

## Features

- **Real-time Translation**: Live speech-to-text, translation, and text-to-speech
- **Multiple Providers**:
  - STT: Azure Speech, Azure Conversation (diarization), Speechmatics
  - Translation: Azure Translator, Speechmatics, MiniMax
  - TTS: Azure Speech (with gender matching), Speechmatics, MiniMax
- **ASL Avatar**: Optional Hand Talk integration for sign language translation
- **Google Meet Integration**: Floating widget that appears automatically in meetings
- **Audio Routing**: BlackHole support for routing translated audio into calls
- **Speaker Diarization**: Multi-speaker detection with Azure Conversation mode

## Architecture

```
signbridge-final/
├── backend/           # FastAPI WebSocket server
│   ├── main.py        # Main server with endpoints
│   ├── services/      # STT/TTS/Translation clients
│   └── .env.example   # Configuration template
└── extension/         # Chrome Extension
    ├── src/
    │   ├── popup/     # Extension popup UI (React)
    │   ├── content/   # Google Meet widget (TS)
    │   ├── background.ts # Service worker
    │   └── offscreen/ # Audio processing
    └── manifest.json
```

## Setup

### Backend Setup

1. **Install Python Dependencies**
   ```bash
   cd backend
   pip install -r requirements.txt
   ```

2. **Configure Environment Variables**
   ```bash
   cp .env.example .env
   # Edit .env with your API keys
   ```

3. **Required API Keys**
   - **Azure Speech Services** (recommended):
     - `AZURE_SPEECH_KEY`: Get from https://portal.azure.com
     - `AZURE_SPEECH_REGION`: e.g., `eastus`
   
   - **Azure Translator** (fallback for ASL endpoint):
     - `AZURE_TRANSLATOR_KEY`: Get from https://portal.azure.com
     - `AZURE_TRANSLATOR_REGION`: e.g., `eastus`
   
   - **Speechmatics** (optional):
     - `SPEECHMATICS_API_KEY`: Get from https://portal.speechmatics.com
     - Use code `VOICEAGENT200` for $200 credit
   
   - **MiniMax** (optional):
     - `MINIMAX_API_KEY`: Get from https://www.minimax.io

4. **Start the Backend**
   ```bash
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

5. **Verify Backend is Running**
   - Navigate to http://localhost:8000/health
   - Should return `{"status": "ok", "service": "interpreter-backend"}`

### Extension Setup

1. **Install Dependencies**
   ```bash
   cd extension
   npm install
   ```

2. **Build the Extension**
   ```bash
   npm run build
   ```

3. **Load in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" (top right)
   - Click "Load unpacked"
   - Select the `extension/dist` folder

4. **Configure Extension**
   - Click the extension icon in Chrome toolbar
   - Click "Settings"
   - Enter your API keys (optional - backend will use .env keys)
   - Set Backend URL (default: `ws://localhost:8000`)

## Usage

### Basic Translation

1. **Start Backend**
   ```bash
   cd backend
   uvicorn main:app --reload --port 8000
   ```

2. **Open Extension Popup**
   - Click the Interpreter extension icon
   - Select source and target languages
   - (Optional) Select BlackHole as output device for audio routing
   - Click "Start Translation"

3. **In Google Meet**
   - Join a meeting at meet.google.com
   - A floating translation widget appears automatically
   - Expand it to see live transcripts and translations

### ASL Avatar (Hand Talk)

1. **Enable ASL in Popup**
   - Open extension popup
   - Check "Enable ASL Avatar"

2. **In Google Meet**
   - When enabled, translated text is sent to Hand Talk
   - Hand Talk displays an ASL avatar signing the translation
   - Note: Requires Hand Talk API token (configured in widget)

### Audio Routing with BlackHole

To route translated audio into a Google Meet call:

1. **Install BlackHole** (macOS):
   ```bash
   brew install blackhole-2ch
   ```

2. **Configure Audio MIDI Setup** (macOS):
   - Open "Audio MIDI Setup" app
   - Create a "Multi-Output Device" with BlackHole + your speakers
   - Create an "Aggregate Device" with your mic + BlackHole

3. **In Extension**:
   - Select "BlackHole 2ch" as output device
   - Click refresh icon to reload devices

4. **In Google Meet**:
   - Set microphone to "BlackHole 2ch" or Aggregate Device
   - Other participants will hear the translated audio

## API Endpoints

### WebSocket

- **`/ws/translate`**: Main translation WebSocket
  - Send: `{"type": "config", "source_lang": "en", "target_lang": "es"}`
  - Send: Binary PCM audio chunks (16kHz, mono, int16)
  - Receive: JSON transcripts and translations, binary TTS audio

### REST API

- **`GET /health`**: Health check
- **`GET /api/settings`**: Get current backend settings
- **`POST /api/settings`**: Update backend settings
- **`GET /api/voice-profile?userId=X`**: Get voice profile for user
- **`POST /api/profiles`**: Create/update user profile
- **`POST /asl`**: Translate text for ASL (returns Hand Talk config)
  ```json
  POST /asl
  {
    "text": "Hello world",
    "source_lang": "en",
    "target_lang": "en"
  }
  ```

## Configuration

### Provider Selection

Edit `.env` to change providers:

```bash
# STT Provider: azure | azure_diarize | speechmatics
STT_PROVIDER=azure

# TTS Provider: azure | speechmatics | minimax
TTS_PROVIDER=azure

# Use Speechmatics for translation (faster)
USE_SPEECHMATICS_TRANSLATION=1
```

### Latency Tuning

Adjust these values in `.env`:

```bash
# Characters to accumulate before triggering translation
TRANSLATION_TRIGGER_CHAR_THRESHOLD=24

# Speechmatics finalization delay (seconds)
SPEECHMATICS_MAX_DELAY=1.0

# Azure segmentation silence threshold (milliseconds)
AZURE_SEGMENTATION_SILENCE_MS=300
```

### Voice Customization

Set TTS voice overrides:

```bash
# Global voice override for MiniMax
MINIMAX_TTS_VOICE_ID=English_expressive_narrator

# Per-language voice override
MINIMAX_TTS_VOICE_ID_ES=Spanish_SereneWoman

# Speechmatics voice
SPEECHMATICS_TTS_VOICE_ID=sarah
```

## Development

### Backend Development

```bash
cd backend
uvicorn main:app --reload --port 8000
```

### Extension Development

```bash
cd extension
npm run dev
```

This starts Vite in watch mode. Reload the extension in `chrome://extensions/` after changes.

### Project Structure

**Backend Services:**
- `speechmatics_client.py`: Speechmatics Real-time STT
- `azure_translation_client.py`: Azure Speech Translation
- `azure_conversation_client.py`: Azure Conversation Transcription (diarization)
- `azure_tts_client.py`: Azure Text-to-Speech
- `azure_translator.py`: Azure Translator (fallback for ASL)
- `minimax_client.py`: MiniMax translation and TTS
- `speechmatics_tts_client.py`: Speechmatics TTS

**Extension Components:**
- `popup/App.tsx`: Main popup UI (React)
- `content/meet-widget.ts`: Google Meet overlay widget
- `background.ts`: Service worker orchestrating WebSocket + audio
- `offscreen/offscreen.html`: Audio capture and playback

## Troubleshooting

### Backend Not Connecting

- Verify backend is running: `curl http://localhost:8000/health`
- Check WebSocket URL in extension settings
- Ensure CORS is not blocking (backend has `allow_origins=["*"]`)

### No Audio Output

- Check output device selection in extension popup
- Verify BlackHole is installed and selected
- Test with "System Default" first

### Extension Not Loading

- Check Chrome console for errors: `chrome://extensions/` → "Errors"
- Rebuild extension: `npm run build`
- Reload extension after changes

### Hand Talk Not Working

- Check browser console for Hand Talk script load errors
- Verify ASL is enabled in extension popup
- Ensure Hand Talk token is configured (if required)

### Audio Quality Issues

- Reduce `SPEECHMATICS_MAX_DELAY` for faster but potentially less accurate results
- Increase `AZURE_SEGMENTATION_SILENCE_MS` for better sentence segmentation
- Try different TTS providers (Azure has best quality)

## Credits

- **Speechmatics**: Real-time STT and TTS
- **MiniMax**: Translation and TTS
- **Azure Cognitive Services**: Speech, Translation, TTS
- **Hand Talk**: ASL avatar
- **BlackHole**: Virtual audio driver (macOS)

## License

MIT License - see LICENSE file for details
