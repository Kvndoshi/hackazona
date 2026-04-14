# Debugging Audio Flow - Comprehensive Logging Added

## Changes Made

### 1. Offscreen Document (`extension/src/offscreen/offscreen.ts`)

**Added logging for:**
- Document load confirmation
- All incoming messages with type and target
- Start capture flow with detailed steps:
  - Stream ID received
  - Media stream obtained and track count
  - AudioContext creation and sample rate
  - Worklet loading from URL
  - AudioWorkletNode creation
  - Node connections
  - Message handler attachment
- Audio chunk processing:
  - First audio chunk from worklet with sample count and rate
  - Average amplitude for silence detection
  - Silence skip notifications (every 100th chunk)
  - First non-silent audio chunk sent
  - Periodic updates every 100 chunks
  - Errors when sending audio chunks

### 2. Background Script (`extension/src/background.ts`)

**Added logging for:**
- Message listener registration confirmation
- All received messages with details:
  - Type, target, sender info
  - Data presence and length
  - Why messages are ignored
- Offscreen document management:
  - Checking if offscreen exists
  - Creating offscreen document
  - Success confirmation
- Message sending to offscreen:
  - What message is being sent
  - Retry attempts
  - Success/failure status
- Start capture flow:
  - Function called with parameters
  - Tab resolution
  - Backend connection
  - Offscreen document creation
  - Stream ID retrieval
  - Message to offscreen
- WebSocket connection:
  - Connection established
  - Audio format specification
  - Config sent with values
  - Close event with code and reason
- Audio forwarding:
  - Validation checks (data exists, socket state)
  - WebSocket state name and number
  - First audio chunk details (size, type, first bytes)
  - Periodic stats every 100 chunks
  - Send success/errors

## How to Test

### 1. Rebuild Extension

```bash
cd /Users/vibhor/Documents/ASU/Hackazona/signbridge-final/extension
npm run build
```

### 2. Reload Extension in Chrome

1. Go to `chrome://extensions/`
2. Click the refresh icon on the extension
3. Or disable and re-enable it

### 3. Open Browser Console

1. Right-click extension icon → "Inspect popup" (for popup console)
2. Right-click anywhere → "Inspect" (for page console)
3. In DevTools, go to Console tab

### 4. View Background Script Logs

1. Go to `chrome://extensions/`
2. Find the extension
3. Click "service worker" or "background page" link
4. A DevTools window will open showing background logs

### 5. View Offscreen Document Logs

1. Go to `chrome://extensions/`
2. While capture is running, click "offscreen document" link
3. A DevTools window will open showing offscreen logs

### 6. Start Translation and Check Logs

**Look for this sequence:**

**Background Console:**
```
[BG] startCapture called with: {sourceLang: "en", targetLang: "hi", ...}
[BG] Resolving capture tab ID...
[BG] Using tab for capture: 12345
[BG] Connecting to backend WebSocket...
[BG] Connected to backend WebSocket
[BG] Config sent: {source_lang: "en", target_lang: "hi", ...}
[BG] Ensuring offscreen document exists...
[BG] Creating offscreen document...
[BG] Offscreen document created successfully
[BG] Getting media stream ID for tab capture...
[BG] Got stream ID: abc123...
[BG] Sending message to offscreen: start-capture
[BG] Message sent to offscreen successfully: start-capture
[BG] Capture state updated - isCapturing: true
```

**Offscreen Console:**
```
[Offscreen] Document loaded and ready
[Offscreen] Received message: start-capture target: offscreen
[Offscreen] Handling start-capture message
[Offscreen] Starting capture with streamId: abc123...
[Offscreen] Getting media stream from tab...
[Offscreen] Media stream obtained, tracks: 1
[Offscreen] AudioContext created at 48000 Hz
[Offscreen] MediaStreamSource node created
[Offscreen] Loading capture worklet from: chrome-extension://...
[Offscreen] Capture worklet loaded successfully
[Offscreen] AudioWorkletNode created
[Offscreen] Audio nodes connected
[Offscreen] Worklet message handler attached
[Offscreen] Capture started successfully - waiting for audio data from worklet
[Offscreen] First audio chunk received from worklet: 4096 samples at 48000 Hz
[Offscreen] Average amplitude: 0.05
[Offscreen] First non-silent audio chunk - sending to background: 8192 bytes
```

**Background Console (after audio starts):**
```
[BG] Received message: {type: "audio-data", target: "background", hasData: true, dataLength: 8192}
[BG] First audio chunk received from offscreen: 8192 bytes
[BG] message.data type: Array
[BG] Audio format: PCM 16-bit mono 16kHz, sending as ArrayBuffer
[BG] First 20 bytes: [0, 0, 1, 0, 2, 0, ...]
[BG] WebSocket state: OPEN
[BG] Sent audio chunk to backend: 8192 bytes (total: 1)
```

**Backend Terminal:**
```
[WS] First audio chunk received: 8192 bytes
[WS] Forwarding audio chunk to STT client: 8192 bytes
[Azure] Got audio chunk: 8192 bytes
```

## Troubleshooting by Log Output

### If you see: "[Offscreen] Document loaded and ready"
✅ Offscreen document is created

### If you DON'T see any offscreen logs:
❌ Offscreen document not created or console not open
- Check `chrome://extensions/` for offscreen document link
- Check for errors in background console about offscreen creation

### If you see: "[Offscreen] Skipping silence (amplitude: 0.0001)"
⚠️ Audio is being captured but it's too quiet
- Check if the tab is playing audio
- Check if the correct tab is selected
- Try playing audio in the tab

### If you see offscreen logs but NO "[BG] Received message: {type: 'audio-data'...}"
❌ Messages from offscreen not reaching background
- Check if chrome.runtime.sendMessage is failing
- Look for errors in offscreen console

### If you see "[BG] Cannot send audio - WebSocket state: CONNECTING (0)"
⚠️ WebSocket not fully open yet
- Wait a moment, it should connect
- Check backend is running

### If you see "[BG] Cannot send audio - WebSocket state: CLOSED (3)"
❌ WebSocket disconnected
- Check backend logs for why it closed
- Check if backend is still running

### If background receives audio but backend gets 0 chunks:
❌ Audio not being sent over WebSocket correctly
- Check WebSocket.send() is using ArrayBuffer
- Check backend is receiving binary frames

## Expected Flow

1. User clicks "Start Translation"
2. Background: startCapture() called
3. Background: Connects to backend WebSocket
4. Background: Creates offscreen document
5. Background: Gets tab capture stream ID
6. Background: Sends start-capture to offscreen
7. Offscreen: Receives start-capture message
8. Offscreen: Gets media stream from tab
9. Offscreen: Creates AudioContext and worklet
10. Offscreen: Connects audio nodes
11. Worklet: Processes audio chunks
12. Offscreen: Receives chunks from worklet
13. Offscreen: Downsamples to 16kHz
14. Offscreen: Converts to PCM Int16
15. Offscreen: Sends to background via sendMessage
16. Background: Receives audio-data message
17. Background: Forwards to WebSocket as binary
18. Backend: Receives binary audio chunk
19. Backend: Forwards to Azure/Speechmatics
20. Azure: Processes and returns transcript
