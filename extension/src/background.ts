// ── Interpreter Service Worker ──
// Orchestrates: popup ↔ offscreen ↔ backend WebSocket

const BACKEND_WS_URL = "ws://localhost:8000/ws/translate";

interface TranslationState {
  isCapturing: boolean;
  captureStartedAt: number | null;
  tabId: number | null;
  backendSocket: WebSocket | null;
  sourceLang: string;
  targetLang: string;
  ttsProvider: "minimax" | "speechmatics";
  outputDeviceId: string | null;
  firstAudioLogged: boolean;
  audioChunksSent: number;
}

const state: TranslationState = {
  isCapturing: false,
  captureStartedAt: null,
  tabId: null,
  backendSocket: null,
  sourceLang: "en",
  targetLang: "es",
  ttsProvider: "speechmatics",
  outputDeviceId: null,
  firstAudioLogged: false,
  audioChunksSent: 0,
};

// ── Message Types ──
type Message =
  | {
      type: "start-capture";
      sourceLang: string;
      targetLang: string;
      ttsProvider?: "minimax" | "speechmatics";
      tabId?: number;
    }
  | { type: "stop-capture" }
  | { type: "audio-data"; data: number[] }
  | { type: "translated-audio"; data: number[] }
  | { type: "transcript"; text: string; isFinal: boolean }
  | { type: "translated-text-partial"; text: string }
  | { type: "translated-text"; text: string }
  | { type: "status"; status: string }
  | { type: "error"; message: string }
  | { type: "set-output-device"; deviceId: string }
  | { type: "get-state" };

// ── Offscreen Document Management ──
async function ensureOffscreenDocument(): Promise<void> {
  console.log("[BG] Checking if offscreen document exists...");
  const contexts = await chrome.runtime.getContexts({});
  const offscreen = contexts.find(
    (c) => c.contextType === "OFFSCREEN_DOCUMENT"
  );
  if (!offscreen) {
    console.log("[BG] Creating offscreen document...");
    await chrome.offscreen.createDocument({
      url: "src/offscreen/offscreen.html",
      reasons: [chrome.offscreen.Reason.USER_MEDIA],
      justification: "Capturing tab audio for live translation",
    });
    console.log("[BG] Offscreen document created successfully");
  } else {
    console.log("[BG] Offscreen document already exists");
  }
}

async function removeOffscreenDocument(): Promise<void> {
  const contexts = await chrome.runtime.getContexts({});
  const offscreen = contexts.find(
    (c) => c.contextType === "OFFSCREEN_DOCUMENT"
  );
  if (offscreen) {
    await chrome.offscreen.closeDocument();
  }
}

async function sendMessageToOffscreen(
  message: Record<string, unknown>,
  retries = 12,
  retryDelayMs = 80
): Promise<void> {
  console.log("[BG] Sending message to offscreen:", message.type);
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await chrome.runtime.sendMessage(message);
      console.log("[BG] Message sent to offscreen successfully:", message.type);
      return;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const isReceiverNotReady =
        errMsg.includes("Receiving end does not exist") ||
        errMsg.includes("Could not establish connection");
      if (!isReceiverNotReady || attempt === retries) {
        console.error("[BG] Failed to send message to offscreen after", attempt, "attempts:", errMsg);
        throw err;
      }
      console.log("[BG] Offscreen not ready, retry", attempt, "/", retries);
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }
}

// ── Backend WebSocket Connection ──
function connectToBackend(): void {
  if (state.backendSocket?.readyState === WebSocket.OPEN) {
    console.log("[BG] WebSocket already open, skipping reconnect");
    return;
  }

  console.log("[BG] Creating new WebSocket connection to:", BACKEND_WS_URL);
  const ws = new WebSocket(BACKEND_WS_URL);
  state.backendSocket = ws;
  console.log("[BG] WebSocket created, initial state:", ws.readyState, "(CONNECTING)");

  ws.onopen = () => {
    console.log("[BG] ========================================");
    console.log("[BG] ✓ WebSocket CONNECTED to backend");
    console.log("[BG] ✓ WebSocket readyState:", ws.readyState, "(OPEN)");
    console.log("[BG] ✓ Audio format: PCM 16-bit mono 16kHz");
    console.log("[BG] ✓ Will send audio as binary ArrayBuffer");
    console.log("[BG] ========================================");
    // Send config
    ws.send(
      JSON.stringify({
        type: "config",
        source_lang: state.sourceLang,
        target_lang: state.targetLang,
        tts_provider: state.ttsProvider,
      })
    );
    console.log("[BG] Config sent:", { source_lang: state.sourceLang, target_lang: state.targetLang, tts_provider: state.ttsProvider });
    broadcastToPopup({ type: "status", status: "connected" });
  };

  ws.onmessage = (event) => {
    if (event.data instanceof Blob) {
      // Binary = translated audio from backend
      event.data.arrayBuffer().then((buffer) => {
        const audioData = Array.from(new Uint8Array(buffer));
        // Forward translated audio to offscreen for playback
        chrome.runtime.sendMessage({
          type: "translated-audio",
          target: "offscreen",
          data: audioData,
        });
      });
    } else {
      // JSON = transcript or status
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "transcript") {
          broadcastToPopup({
            type: "transcript",
            text: msg.text,
            isFinal: msg.is_final,
          });
        } else if (msg.type === "translated_text_partial") {
          broadcastToPopup({
            type: "translated-text-partial",
            text: msg.text,
          });
        } else if (msg.type === "translated_text") {
          broadcastToPopup({
            type: "translated-text",
            text: msg.text,
          });
        } else if (msg.type === "error") {
          broadcastToPopup({ type: "error", message: msg.message });
        }
      } catch {
        console.warn("[BG] Unknown message from backend:", event.data);
      }
    }
  };

  ws.onerror = (e) => {
    console.error("[BG] Backend WebSocket error:", e);
    broadcastToPopup({
      type: "error",
      message: "Backend connection failed. Is the server running?",
    });
  };

  ws.onclose = (event) => {
    console.log("[BG] Backend WebSocket closed:", {
      code: event.code,
      reason: event.reason,
      wasClean: event.wasClean
    });

    // Only set to null if we're not capturing (intentional disconnect)
    // If we're capturing, keep the reference so we can attempt reconnection
    if (!state.isCapturing) {
      state.backendSocket = null;
      console.log("[BG] Cleared backendSocket (not capturing)");
    } else {
      console.warn("[BG] WebSocket closed while capturing! Attempting reconnect...");
      state.backendSocket = null;
      // Attempt to reconnect after a short delay
      setTimeout(() => {
        if (state.isCapturing && !state.backendSocket) {
          console.log("[BG] Attempting to reconnect backend WebSocket...");
          connectToBackend();
        }
      }, 1000);

      broadcastToPopup({
        type: "status",
        status: "disconnected",
      });
    }
  };
}

function disconnectBackend(): void {
  if (state.backendSocket) {
    state.backendSocket.close();
    state.backendSocket = null;
  }
}

function isCapturableTabUrl(url?: string): boolean {
  // URL can be unavailable due permission scope; treat unknown as capturable
  // and let tabCapture return a precise error if needed.
  if (!url) return true;
  const lower = url.toLowerCase();
  if (
    lower.startsWith("chrome://") ||
    lower.startsWith("chrome-extension://") ||
    lower.startsWith("edge://") ||
    lower.startsWith("devtools://") ||
    lower.startsWith("about:")
  ) {
    return false;
  }
  return true;
}

async function resolveCaptureTabId(
  requestedTabId?: number,
  senderTabId?: number
): Promise<number | null> {
  // Highest priority: explicit tab ID from popup.
  if (typeof requestedTabId === "number") {
    try {
      const tab = await chrome.tabs.get(requestedTabId);
      if (tab.id && isCapturableTabUrl(tab.url)) return tab.id;
    } catch {
      // fall through to other strategies
    }
  }

  // Second priority: sender tab (content script / widget).
  if (typeof senderTabId === "number") {
    try {
      const tab = await chrome.tabs.get(senderTabId);
      if (tab.id && isCapturableTabUrl(tab.url)) return tab.id;
    } catch {
      // fall through to other strategies
    }
  }

  // Fallback: active tab in last focused browser window.
  const [focusedActive] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });
  if (focusedActive?.id && isCapturableTabUrl(focusedActive.url)) {
    return focusedActive.id;
  }

  // Next fallback: any active capturable tab.
  const activeTabs = await chrome.tabs.query({ active: true });
  const candidate = activeTabs.find((tab) => tab.id && isCapturableTabUrl(tab.url));
  if (candidate?.id) return candidate.id;

  // Last fallback: most recently focused Google Meet tab.
  const meetTabs = await chrome.tabs.query({ url: ["https://meet.google.com/*"] });
  if (meetTabs.length > 0) {
    meetTabs.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));
    const meet = meetTabs.find((tab) => tab.id && isCapturableTabUrl(tab.url));
    if (meet?.id) return meet.id;
  }

  return null;
}

// ── Start / Stop Capture ──
async function startCapture(
  sourceLang: string,
  targetLang: string,
  ttsProvider?: "minimax" | "speechmatics",
  requestedTabId?: number,
  senderTabId?: number
): Promise<void> {
  console.log("[BG] startCapture called with:", { sourceLang, targetLang, ttsProvider, requestedTabId, senderTabId });

  state.sourceLang = sourceLang;
  state.targetLang = targetLang;
  if (ttsProvider === "speechmatics" || ttsProvider === "minimax") {
    state.ttsProvider = ttsProvider;
  }

  console.log("[BG] Resolving capture tab ID...");
  const tabId = await resolveCaptureTabId(requestedTabId, senderTabId);
  if (!tabId) {
    console.error("[BG] No active tab found for capture");
    broadcastToPopup({ type: "error", message: "No active tab found" });
    return;
  }

  state.tabId = tabId;
  console.log("[BG] Using tab for capture:", tabId);

  // Connect to backend first
  console.log("[BG] Connecting to backend WebSocket...");
  connectToBackend();

  // Create offscreen document
  console.log("[BG] Ensuring offscreen document exists...");
  await ensureOffscreenDocument();

  // Get stream ID for tab capture
  console.log("[BG] Getting media stream ID for tab capture...");
  const streamId = await new Promise<string>((resolve, reject) => {
    chrome.tabCapture.getMediaStreamId(
      { targetTabId: tabId },
      (id?: string) => {
        const err = chrome.runtime.lastError;
        if (err) {
          console.error("[BG] getMediaStreamId error:", err.message);
          reject(new Error(err.message));
          return;
        }
        if (!id) {
          console.error("[BG] getMediaStreamId returned no ID");
          reject(new Error("Failed to get tab capture stream ID"));
          return;
        }
        console.log("[BG] Got stream ID:", id);
        resolve(id);
      }
    );
  });

  // Tell offscreen to start capturing
  console.log("[BG] Sending start-capture message to offscreen with streamId:", streamId);
  await sendMessageToOffscreen({
    type: "start-capture",
    target: "offscreen",
    streamId,
    outputDeviceId: state.outputDeviceId,
  });

  state.isCapturing = true;
  state.captureStartedAt = Date.now();
  state.firstAudioLogged = false;
  state.audioChunksSent = 0;
  console.log("[BG] Capture state updated - isCapturing: true");
  broadcastToPopup({ type: "status", status: "capturing" });
}

async function stopCapture(): Promise<void> {
  // Tell offscreen to stop
  await sendMessageToOffscreen({
    type: "stop-capture",
    target: "offscreen",
  }).catch(() => {
    // Ignore if offscreen is already gone.
  });

  disconnectBackend();
  await removeOffscreenDocument();

  state.isCapturing = false;
  state.captureStartedAt = null;
  broadcastToPopup({ type: "status", status: "idle" });
  state.tabId = null;
}

// ── Broadcast to Popup + Content Script ──
function broadcastToPopup(msg: object): void {
  const fullMsg = { ...msg, target: "popup" };
  chrome.runtime.sendMessage(fullMsg).catch(() => {});
  if (state.tabId) {
    chrome.tabs.sendMessage(state.tabId, fullMsg).catch(() => {});
  }
}

// ── Message Listener ──
console.log("[BG] Background script message listener registered");
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("[BG] Received message:", {
    type: message.type,
    target: message.target,
    hasData: !!message.data,
    dataLength: message.data ? (Array.isArray(message.data) ? message.data.length : "not array") : "no data",
    sender: sender.tab ? `tab ${sender.tab.id}` : sender.url || "unknown"
  });

  if (message.target && message.target !== "background") {
    console.log("[BG] Ignoring message - target is:", message.target);
    return;
  }

  switch (message.type) {
    case "start-capture": {
      const senderTabId = sender.tab?.id;
      startCapture(
        message.sourceLang,
        message.targetLang,
        message.ttsProvider,
        message.tabId,
        senderTabId
      )
        .then(() => sendResponse({ success: true }))
        .catch((e) => {
          broadcastToPopup({ type: "error", message: e.message });
          sendResponse({ success: false, error: e.message });
        });
      return true;
    }

    case "stop-capture":
      stopCapture()
        .then(() => sendResponse({ success: true }))
        .catch((e) => sendResponse({ success: false, error: e.message }));
      return true;

    case "audio-data":
      // PCM audio from offscreen → forward to backend as binary
      if (!message.data) {
        console.error("[BG] Received audio-data message with no data!");
        break;
      }

      state.audioChunksSent = (state.audioChunksSent || 0) + 1;
      const chunkNum = state.audioChunksSent;

      // Log first 10 chunks in detail, then every 100th
      if (chunkNum <= 10) {
        console.log(`[BG] Chunk #${chunkNum} - received from offscreen, data length:`,
          Array.isArray(message.data) ? message.data.length : typeof message.data);
      }

      // Check if socket exists and is ready
      if (!state.backendSocket || state.backendSocket.readyState !== WebSocket.OPEN) {
        const wsState = state.backendSocket?.readyState;
        const wsStateNames = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
        const wsStateName = wsState !== undefined ? wsStateNames[wsState] : "NULL";

        // Only log every 100 chunks to avoid spam
        if (chunkNum <= 10 || chunkNum % 100 === 0) {
          console.warn(`[BG] Chunk #${chunkNum} - Socket not ready, state: ${wsStateName} - dropping audio`);
        }

        // Attempt to reconnect if socket is null during capture
        if (!state.backendSocket && state.isCapturing) {
          console.log("[BG] Attempting to reconnect backend...");
          connectToBackend();
        }
        break;
      }

      const wsState = state.backendSocket.readyState;
      const wsStateNames = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
      const wsStateName = wsStateNames[wsState] || "UNKNOWN";

      const bytes = new Uint8Array(message.data);

      // Detailed logging for first audio chunk
      if (!state.firstAudioLogged) {
        console.log("[BG] === FIRST AUDIO CHUNK DETAILS ===");
        console.log("[BG] Received from offscreen:", bytes.length, "bytes");
        console.log("[BG] message.data type:", Array.isArray(message.data) ? "Array" : typeof message.data);
        console.log("[BG] Audio format: PCM 16-bit mono 16kHz, sending as ArrayBuffer");
        console.log("[BG] First 20 bytes:", Array.from(bytes.slice(0, 20)));
        console.log("[BG] WebSocket state:", wsStateName);
        console.log("[BG] bytes.buffer.byteLength:", bytes.buffer.byteLength);
        state.firstAudioLogged = true;
      }

      try {
        state.backendSocket.send(bytes.buffer);
        if (chunkNum <= 10) {
          console.log(`[BG] Chunk #${chunkNum} - Successfully sent to WebSocket:`, bytes.buffer.byteLength, "bytes");
        } else if (chunkNum % 100 === 0) {
          console.log(`[BG] Sent ${chunkNum} audio chunks to backend`);
        }
      } catch (err) {
        console.error(`[BG] Chunk #${chunkNum} - Error sending audio to WebSocket:`, err);
      }
      break;

    case "error":
      broadcastToPopup({
        type: "error",
        message: message.message || "An unknown extension error occurred",
      });
      break;

    case "set-output-device":
      state.outputDeviceId = message.deviceId || null;
      // Forward to offscreen to set output device
      ensureOffscreenDocument().then(() => {
        void sendMessageToOffscreen({
          type: "set-output-device",
          target: "offscreen",
          deviceId: message.deviceId,
        });
      });
      break;

    case "get-state":
      sendResponse({
        isCapturing: state.isCapturing,
        captureStartedAt: state.captureStartedAt,
        sourceLang: state.sourceLang,
        targetLang: state.targetLang,
        ttsProvider: state.ttsProvider,
        outputDeviceId: state.outputDeviceId,
      });
      return false;

    case "ASL_TOGGLE":
      // Forward ASL toggle to all tabs (YouTube, Zoom, Teams, Meet, etc.)
      console.log("[BG] Forwarding ASL_TOGGLE to all tabs, enabled:", message.enabled);
      chrome.tabs.query({}, (tabs) => {
        let sentCount = 0;
        tabs.forEach((tab) => {
          if (tab.id) {
            chrome.tabs.sendMessage(tab.id, {
              type: "ASL_TOGGLE",
              enabled: message.enabled,
            }).then(() => {
              sentCount++;
            }).catch((err) => {
              // Silently ignore tabs that don't have content script loaded
              // Only log if it's a real error (not "no receiver")
              if (!err.message.includes("Could not establish connection")) {
                console.log("[BG] Could not send ASL_TOGGLE to tab", tab.id, ":", err.message);
              }
            });
          }
        });
        console.log("[BG] Sent ASL_TOGGLE to", sentCount, "tabs");
      });
      break;
  }
});

// ── Tab Close Handler ──
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === state.tabId && state.isCapturing) {
    stopCapture();
  }
});
