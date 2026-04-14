/**
 * Google Meet overlay widget — injected as a content script.
 * Renders a floating translation control panel at the bottom-right of the
 * meeting window using shadow DOM for full style isolation.
 */

import { LANGUAGES } from "../utils/languages";

const MEETING_PATTERN = /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}/i;
const BACKEND_URL = "ws://localhost:8000";

type WidgetStatus = "idle" | "connected" | "capturing" | "disconnected" | "error";

const STATUS_LABELS: Record<WidgetStatus, string> = {
  idle: "Ready",
  connected: "Connected",
  capturing: "Translating live",
  disconnected: "Disconnected",
  error: "Error",
};

/* ═══════════════════════════════════════════
   CSS (injected into shadow DOM)
   ═══════════════════════════════════════════ */
const WIDGET_CSS = `
@import url("https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap");

:host {
  all: initial;
  font-family: "DM Sans", -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  --bg: #1e1e24;
  --surface: #262630;
  --elevated: #2e2e3a;
  --hover: #363642;
  --border: #444450;
  --border-a: #5a5a68;
  --text: #fafafa;
  --text2: #c8c8d0;
  --muted: #8888a0;
  --amber: #f0c674;
  --amber-dim: rgba(240,198,116,0.15);
  --amber-glow: rgba(240,198,116,0.35);
  --green: #86efac;
  --green-dim: rgba(134,239,172,0.12);
  --red: #fca5a5;
  --red-dim: rgba(252,165,165,0.12);
  --r: 12px;
  --rs: 8px;
}

*,*::before,*::after { box-sizing: border-box; margin: 0; padding: 0; }

/* ── FAB (minimized) ── */
.fab {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--bg);
  border: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s ease;
  position: relative;
  box-shadow: 0 4px 24px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.06);
}

.fab:hover {
  border-color: var(--border-a);
  transform: scale(1.08);
  box-shadow: 0 6px 32px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.1);
}

.fab svg {
  width: 20px;
  height: 20px;
  color: var(--amber);
}

.fab-dot {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--muted);
  border: 2px solid var(--bg);
}

.fab-dot.capturing {
  background: var(--amber);
  animation: fpulse 2s ease-in-out infinite;
}

.fab-dot.connected { background: var(--green); }
.fab-dot.error, .fab-dot.disconnected { background: var(--red); }

@keyframes fpulse {
  0%,100% { opacity: 1; }
  50% { opacity: 0.4; }
}

/* ── Panel (expanded) ── */
.panel {
  width: 310px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 8px 48px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.08);
  overflow: hidden;
  animation: panel-in 0.25s ease;
}

@keyframes panel-in {
  from { opacity: 0; transform: translateY(12px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

/* header */
.p-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px 10px;
}

.p-logo {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: linear-gradient(135deg, var(--amber-dim), transparent);
  border: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.p-logo svg { width: 14px; height: 14px; color: var(--amber); }

.p-title {
  flex: 1;
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
  letter-spacing: -0.3px;
}

.p-waveform {
  width: 32px;
  height: 16px;
  color: var(--muted);
  transition: color 0.4s;
}

.p-waveform.active { color: var(--amber); }

.p-minimize {
  width: 24px;
  height: 24px;
  background: none;
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  font-size: 14px;
  line-height: 1;
}

.p-minimize:hover {
  color: var(--text2);
  border-color: var(--border-a);
}

/* status */
.p-status {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 16px;
  font-size: 11px;
  color: var(--text2);
  font-weight: 500;
}

.s-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--muted);
  flex-shrink: 0;
}

.s-dot.capturing {
  background: var(--amber);
  animation: fpulse 2s ease-in-out infinite;
}

.s-dot.connected { background: var(--green); }
.s-dot.error, .s-dot.disconnected { background: var(--red); }

/* body */
.p-body {
  padding: 8px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* languages */
.langs {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  overflow: hidden;
}

.langs select {
  flex: 1;
  min-width: 0;
  padding: 7px 24px 7px 9px;
  background: var(--elevated);
  border: 1px solid var(--border);
  border-radius: var(--rs);
  color: var(--text);
  font-size: 12px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8' fill='%235a5a65' viewBox='0 0 16 16'%3E%3Cpath d='M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 8px center;
  transition: border-color 0.2s;
}

.langs select:focus {
  outline: none;
  border-color: var(--border-a);
}

.langs select:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.swap-btn {
  width: 26px;
  height: 26px;
  background: var(--elevated);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.25s;
}

.swap-btn svg { width: 12px; height: 12px; transition: transform 0.3s; }

.swap-btn:hover {
  color: var(--text2);
  border-color: var(--border-a);
}

.swap-btn:hover svg { transform: rotate(180deg); }
.swap-btn:disabled { opacity: 0.3; cursor: not-allowed; }

/* action button */
.action-btn {
  width: 100%;
  padding: 10px;
  border: none;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.3s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
}

.action-btn svg { width: 13px; height: 13px; }

.action-btn.start {
  background: var(--amber);
  color: #09090b;
}

.action-btn.start:hover {
  box-shadow: 0 4px 20px var(--amber-glow);
  transform: translateY(-1px);
}

.action-btn.stop {
  background: var(--elevated);
  color: var(--text);
  border: 1px solid var(--border);
}

.action-btn.stop:hover {
  background: var(--hover);
  border-color: var(--border-a);
}

/* transcript */
.transcript {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--rs);
  padding: 10px;
  max-height: 120px;
  min-height: 48px;
  overflow-y: auto;
  font-size: 11px;
  line-height: 1.6;
  color: var(--text2);
}

.transcript::-webkit-scrollbar { width: 3px; }
.transcript::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }

.t-entry {
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
  animation: tup 0.3s ease;
}

.t-entry:last-child { margin-bottom: 0; padding-bottom: 0; border-bottom: none; }

.t-orig { color: var(--muted); font-size: 10px; font-style: italic; margin-bottom: 2px; }
.t-trans { color: var(--text); font-weight: 500; font-size: 11.5px; }

.t-empty {
  color: var(--muted);
  text-align: center;
  padding: 10px 0;
  font-size: 10.5px;
}

@keyframes tup {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

/* waveform SVG */
.wf .wf-bar {
  transform-origin: center;
  transform: scaleY(1);
  transition: transform 0.3s;
}

.wf.active .wf-bar {
  animation: wfd 0.7s ease-in-out infinite alternate;
}

.wf.active .wf-bar:nth-child(1) { animation-delay: 0ms; }
.wf.active .wf-bar:nth-child(2) { animation-delay: 120ms; }
.wf.active .wf-bar:nth-child(3) { animation-delay: 240ms; }
.wf.active .wf-bar:nth-child(4) { animation-delay: 160ms; }
.wf.active .wf-bar:nth-child(5) { animation-delay: 80ms; }

@keyframes wfd {
  0% { transform: scaleY(0.25); }
  100% { transform: scaleY(1); }
}

/* container positioning */
.widget-anchor {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 2147483646;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}
`;

/* ═══════════════════════════════════════════
   SVG Snippets
   ═══════════════════════════════════════════ */
const SVG_GLOBE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;

const SVG_WAVEFORM = `<svg viewBox="0 0 32 20" fill="currentColor" class="wf"><rect class="wf-bar" x="3" y="6" width="3" height="8" rx="1.5"/><rect class="wf-bar" x="8.5" y="3" width="3" height="14" rx="1.5"/><rect class="wf-bar" x="14" y="1" width="3" height="18" rx="1.5"/><rect class="wf-bar" x="19.5" y="4" width="3" height="12" rx="1.5"/><rect class="wf-bar" x="25" y="6.5" width="3" height="7" rx="1.5"/></svg>`;

const SVG_SWAP = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16l-4-4 4-4"/><path d="M17 8l4 4-4 4"/><path d="M3 12h18"/></svg>`;

const SVG_PLAY = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v14l11-7-11-7z"/></svg>`;

const SVG_STOP = `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>`;

const SVG_MINUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>`;

/* ═══════════════════════════════════════════
   Widget Class
   ═══════════════════════════════════════════ */
class InterpreterWidget {
  private host: HTMLDivElement;
  private shadow: ShadowRoot;
  private anchor!: HTMLDivElement;
  private fab!: HTMLDivElement;
  private panel!: HTMLDivElement;

  private expanded = false;
  private status: WidgetStatus = "idle";
  private isCapturing = false;
  private sourceLang = "en";
  private targetLang = "es";

  private transcripts: { orig: string; trans: string }[] = [];
  private currentOrig = "";
  private currentTrans = "";

  private fabDot!: HTMLDivElement;
  private statusDot!: HTMLDivElement;
  private statusLabel!: HTMLSpanElement;
  private waveformEl!: HTMLDivElement;
  private sourceSelect!: HTMLSelectElement;
  private targetSelect!: HTMLSelectElement;
  private swapBtn!: HTMLButtonElement;
  private actionBtn!: HTMLButtonElement;
  private transcriptBox!: HTMLDivElement;

  private aslEnabled = false;
  private fingerspellTimeout: number | null = null;
  private lastSignedWord = "";
  private signQueue: string[] = [];
  private isSigningActive = false;

  constructor() {
    this.host = document.createElement("div");
    this.host.id = "interpreter-meet-widget-host";
    this.shadow = this.host.attachShadow({ mode: "closed" });

    const style = document.createElement("style");
    style.textContent = WIDGET_CSS;
    this.shadow.appendChild(style);

    this.buildDOM();
    document.body.appendChild(this.host);

    this.loadSettings();
    this.listenForMessages();
    this.syncState();
  }

  /* ── DOM Construction ── */

  private buildDOM(): void {
    this.anchor = this.el("div", "widget-anchor");

    this.buildFab();
    this.buildPanel();

    this.anchor.appendChild(this.fab);
    this.shadow.appendChild(this.anchor);
  }

  private buildFab(): void {
    this.fab = this.el("div", "fab");
    this.fab.innerHTML = SVG_GLOBE;

    this.fabDot = this.el("div", "fab-dot");
    this.fab.appendChild(this.fabDot);

    this.fab.addEventListener("click", () => this.toggleExpand());
  }

  private buildPanel(): void {
    this.panel = this.el("div", "panel");

    // Header
    const header = this.el("div", "p-header");
    const logo = this.el("div", "p-logo");
    logo.innerHTML = SVG_GLOBE;
    const title = this.el("span", "p-title");
    title.textContent = "Interpreter";

    this.waveformEl = this.el("div", "p-waveform");
    this.waveformEl.innerHTML = SVG_WAVEFORM;

    const minBtn = this.el("button", "p-minimize") as HTMLButtonElement;
    minBtn.innerHTML = SVG_MINUS;
    minBtn.addEventListener("click", () => this.toggleExpand());

    header.append(logo, title, this.waveformEl, minBtn);

    // Status
    const statusRow = this.el("div", "p-status");
    this.statusDot = this.el("div", "s-dot");
    this.statusLabel = this.el("span") as HTMLSpanElement;
    this.statusLabel.textContent = "Ready";
    statusRow.append(this.statusDot, this.statusLabel);

    // Body
    const body = this.el("div", "p-body");

    // Languages
    const langs = this.el("div", "langs");
    this.sourceSelect = this.buildLangSelect(this.sourceLang);
    this.targetSelect = this.buildLangSelect(this.targetLang);
    this.swapBtn = this.el("button", "swap-btn") as HTMLButtonElement;
    this.swapBtn.innerHTML = SVG_SWAP;
    this.swapBtn.addEventListener("click", () => this.swapLangs());
    langs.append(this.sourceSelect, this.swapBtn, this.targetSelect);

    // Action button
    this.actionBtn = this.el("button", "action-btn start") as HTMLButtonElement;
    this.actionBtn.innerHTML = `${SVG_PLAY}<span>Start Translation</span>`;
    this.actionBtn.addEventListener("click", () => this.toggleCapture());

    // Transcript
    this.transcriptBox = this.el("div", "transcript");
    this.transcriptBox.innerHTML = `<div class="t-empty">Translations will appear here</div>`;

    body.append(langs, this.actionBtn, this.transcriptBox);
    this.panel.append(header, statusRow, body);
  }

  private buildLangSelect(selected: string): HTMLSelectElement {
    const sel = document.createElement("select");
    for (const lang of LANGUAGES) {
      const opt = document.createElement("option");
      opt.value = lang.code;
      opt.textContent = lang.name;
      if (lang.code === selected) opt.selected = true;
      sel.appendChild(opt);
    }
    return sel;
  }

  /* ── Expand / Collapse ── */

  private toggleExpand(): void {
    this.expanded = !this.expanded;
    if (this.expanded) {
      this.fab.remove();
      this.anchor.appendChild(this.panel);
    } else {
      this.panel.remove();
      this.anchor.appendChild(this.fab);
    }
  }

  /* ── Language Swap ── */

  private swapLangs(): void {
    const tmp = this.sourceSelect.value;
    this.sourceSelect.value = this.targetSelect.value;
    this.targetSelect.value = tmp;
    this.sourceLang = this.sourceSelect.value;
    this.targetLang = this.targetSelect.value;
    chrome.storage.sync.set({ sourceLang: this.sourceLang, targetLang: this.targetLang });
  }

  /* ── Start / Stop ── */

  private toggleCapture(): void {
    if (this.isCapturing) {
      chrome.runtime.sendMessage({ type: "stop-capture", target: "background" });
    } else {
      this.sourceLang = this.sourceSelect.value;
      this.targetLang = this.targetSelect.value;
      chrome.storage.sync.set({ sourceLang: this.sourceLang, targetLang: this.targetLang });
      chrome.runtime.sendMessage(
        {
          type: "start-capture",
          target: "background",
          sourceLang: this.sourceLang,
          targetLang: this.targetLang,
        },
        (response) => {
          if (chrome.runtime.lastError) {
            this.setStatus("error", chrome.runtime.lastError.message);
            return;
          }
          if (response && !response.success) {
            this.setStatus("error", response.error || "Failed to start capture");
          }
        }
      );
    }
  }

  /* ── Status Updates ── */

  private setStatus(s: WidgetStatus, errorMsg?: string): void {
    this.status = s;
    this.isCapturing = s === "capturing";

    this.fabDot.className = `fab-dot ${s}`;
    this.statusDot.className = `s-dot ${s}`;
    this.statusLabel.textContent = s === "error" ? (errorMsg || "Error") : STATUS_LABELS[s];

    this.waveformEl.className = `p-waveform${this.isCapturing ? " active" : ""}`;
    const wfSvg = this.waveformEl.querySelector(".wf");
    if (wfSvg) {
      wfSvg.classList.toggle("active", this.isCapturing);
    }

    this.sourceSelect.disabled = this.isCapturing;
    this.targetSelect.disabled = this.isCapturing;
    this.swapBtn.disabled = this.isCapturing;

    if (this.isCapturing) {
      this.actionBtn.className = "action-btn stop";
      this.actionBtn.innerHTML = `${SVG_STOP}<span>Stop Translation</span>`;
    } else {
      this.actionBtn.className = "action-btn start";
      this.actionBtn.innerHTML = `${SVG_PLAY}<span>Start Translation</span>`;
    }
  }

  /* ── Transcript Rendering ── */

  private renderTranscript(): void {
    const box = this.transcriptBox;
    if (this.transcripts.length === 0 && !this.currentOrig) {
      box.innerHTML = `<div class="t-empty">Translations will appear here</div>`;
      return;
    }

    let html = "";
    const recent = this.transcripts.slice(-5);
    for (const t of recent) {
      html += `<div class="t-entry"><div class="t-orig">${this.esc(t.orig)}</div><div class="t-trans">${this.esc(t.trans)}</div></div>`;
    }
    if (this.currentOrig) {
      html += `<div class="t-entry"><div class="t-orig">${this.esc(this.currentOrig)}</div>`;
      if (this.currentTrans) {
        html += `<div class="t-trans">${this.esc(this.currentTrans)}</div>`;
      }
      html += `</div>`;
    }
    box.innerHTML = html;
    box.scrollTop = box.scrollHeight;
  }

  /* ── Chrome Messaging ── */

  private listenForMessages(): void {
    chrome.runtime.onMessage.addListener((msg: any) => {
      // Handle ASL_TOGGLE message
      if (msg.type === "ASL_TOGGLE") {
        console.log("[ASL] Received ASL_TOGGLE, enabled:", msg.enabled);
        this.aslEnabled = msg.enabled;
        if (msg.enabled) {
          this.initASLPanel();
        } else {
          this.hideASLPanel();
        }
        return;
      }

      if (msg.target !== "popup") return;

      console.log('[ASL] Message passed filter, type:', msg.type, 'isFinal:', msg.isFinal, 'aslEnabled:', this.aslEnabled);

      // Add debug logging for ASL
      console.log("[ASL DEBUG] Message received:", msg.type, msg);

      switch (msg.type) {
        case "status":
          this.setStatus(msg.status as WidgetStatus);
          break;
        case "transcript":
          if (msg.isFinal) {
            this.currentOrig = (this.currentOrig + " " + msg.text).trim();
          } else {
            this.currentOrig = msg.text;
          }

          // Show ASL sign for English transcript if enabled (works on both final and non-final)
          if (this.aslEnabled && msg.text) {
            const lastMeaningfulWord = this.getLastMeaningfulWord(msg.text);
            // Only trigger if word has changed (debounced)
            if (lastMeaningfulWord && lastMeaningfulWord !== this.lastSignedWord) {
              console.log("[ASL] Signing English word:", lastMeaningfulWord);
              this.lastSignedWord = lastMeaningfulWord;
              this.showWordSign(lastMeaningfulWord);
            }
          }

          this.renderTranscript();
          break;
        case "translated-text":
          this.transcripts.push({ orig: this.currentOrig, trans: msg.text });
          this.currentOrig = "";
          this.currentTrans = "";
          this.renderTranscript();
          break;
        case "translated-text-partial":
          this.currentTrans = msg.text;
          this.renderTranscript();
          break;
        case "error":
          this.setStatus("error", msg.message);
          break;
      }
    });
  }

  private syncState(): void {
    chrome.runtime.sendMessage({ type: "get-state", target: "background" }, (res) => {
      if (chrome.runtime.lastError) return;
      if (res?.isCapturing) {
        this.setStatus("capturing");
      }
    });
  }

  private loadSettings(): void {
    chrome.storage.sync.get(["sourceLang", "targetLang", "aslEnabled"], (data) => {
      if (data.sourceLang) {
        this.sourceLang = data.sourceLang;
        this.sourceSelect.value = data.sourceLang;
      }
      if (data.targetLang) {
        this.targetLang = data.targetLang;
        this.targetSelect.value = data.targetLang;
      }
      if (typeof data.aslEnabled === "boolean") {
        this.aslEnabled = data.aslEnabled;
        if (this.aslEnabled) {
          this.initASLPanel();
        }
      }
    });
  }

  /* ── ASL Panel Integration ── */

  private initASLPanel(): void {
    // Don't create duplicate panels
    if (document.getElementById("signbridge-asl-panel")) {
      console.log("[ASL] Panel already exists");
      return;
    }

    console.log("[ASL] Initializing ASL panel");

    // Create floating panel
    const panel = document.createElement("div");
    panel.id = "signbridge-asl-panel";
    panel.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      width: 240px;
      height: 340px;
      background: linear-gradient(145deg, rgba(255, 255, 255, 0.13) 0%, rgba(255, 255, 255, 0.08) 100%);
      backdrop-filter: blur(24px) saturate(200%);
      -webkit-backdrop-filter: blur(24px) saturate(200%);
      border-radius: 14px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      z-index: 999999;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.15);
      animation: asl-slide-in 0.3s ease-out;
      font-family: "Outfit", -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
    `;

    // Add keyframe animation for panel entrance
    const style = document.createElement("style");
    style.textContent = `
      @keyframes asl-slide-in {
        from {
          transform: translateY(20px);
          opacity: 0;
        }
        to {
          transform: translateY(0);
          opacity: 1;
        }
      }
    `;
    document.head.appendChild(style);

    // Header bar
    const header = document.createElement("div");
    header.style.cssText = `
      background: linear-gradient(160deg, #3395ff 0%, #007aff 50%, #005ecb 100%);
      color: #ffffff;
      padding: 10px 14px;
      font-family: "Outfit", -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
      font-size: 13px;
      font-weight: 600;
      display: flex;
      justify-content: space-between;
      align-items: center;
      cursor: move;
      box-shadow: 0 2px 10px rgba(0, 122, 255, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.25);
    `;
    header.innerHTML = 'ASL Interpreter <span id="asl-close" style="cursor:pointer;font-size:18px;font-weight:300;opacity:0.9">×</span>';

    // Content container
    const content = document.createElement("div");
    content.style.cssText = `
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: linear-gradient(160deg, rgba(0, 0, 0, 0.3) 0%, rgba(0, 0, 0, 0.5) 100%);
      position: relative;
    `;

    // Canvas for fingerspelling (kept for fallback/old method)
    const canvas = document.createElement("canvas");
    canvas.id = "asl-canvas";
    canvas.width = 280;
    canvas.height = 240;
    canvas.style.cssText = `
      width: 280px;
      height: 240px;
      display: none;
    `;

    // Image element for displaying ASL letters with smooth transitions
    const letterImg = document.createElement("img");
    letterImg.id = "asl-letter-img";
    letterImg.style.cssText = `
      position: absolute;
      width: 170px;
      height: 170px;
      border-radius: 12px;
      object-fit: cover;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      transition: opacity 0.2s ease-in-out;
      opacity: 0;
      display: none;
    `;

    // Word label at top
    const wordLabel = document.createElement("div");
    wordLabel.id = "asl-word-label";
    wordLabel.style.cssText = `
      position: absolute;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      color: rgba(255, 255, 255, 0.95);
      font-family: "Outfit", -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
      font-size: 18px;
      font-weight: 700;
      text-align: center;
      z-index: 10;
      letter-spacing: 2px;
      text-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
    `;
    wordLabel.innerHTML = "Ready to sign";

    // Progress bar container
    const progressContainer = document.createElement("div");
    progressContainer.id = "asl-progress-container";
    progressContainer.style.cssText = `
      position: absolute;
      bottom: 0;
      left: 0;
      width: 100%;
      height: 4px;
      background: rgba(255, 255, 255, 0.08);
      overflow: hidden;
    `;

    // Progress bar fill
    const progressBar = document.createElement("div");
    progressBar.id = "asl-progress-bar";
    progressBar.style.cssText = `
      height: 100%;
      width: 0%;
      background: #30d158;
      box-shadow: 0 0 10px rgba(48, 209, 88, 0.5);
      transition: width 0.6s ease;
    `;

    progressContainer.appendChild(progressBar);

    content.appendChild(canvas);
    content.appendChild(letterImg);
    content.appendChild(wordLabel);
    content.appendChild(progressContainer);

    panel.appendChild(header);
    panel.appendChild(content);
    document.body.appendChild(panel);

    // Close button
    const closeBtn = document.getElementById("asl-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        this.aslEnabled = false;
        chrome.storage.sync.set({ aslEnabled: false });
        this.hideASLPanel();
      });
    }

    // Make draggable
    this.makeDraggable(panel, header);

    console.log("[ASL] Panel initialized successfully");
  }

  private getLastMeaningfulWord(text: string): string {
    const skipWords = [
      "the", "a", "an", "is", "in", "of", "to",
      "and", "it", "i", "he", "she", "we", "you", "they", "was",
      "are", "be", "been", "has", "had", "but", "or", "for", "at",
      "by", "from", "with", "this", "that", "these", "those",
      "on", "as", "so", "if", "can", "do", "will", "would"
    ];

    const words = text
      .toLowerCase()
      .replace(/[^a-z\s]/g, "")
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 2 && !skipWords.includes(w));

    return words[words.length - 1] || "";
  }

  private cancelFingerspell(): void {
    if (this.fingerspellTimeout !== null) {
      clearTimeout(this.fingerspellTimeout);
      this.fingerspellTimeout = null;
    }
  }

  private showWordSign(word: string): void {
    console.log('[ASL] showWordSign called with:', word);
    const cleanWord = word.toLowerCase().trim().replace(/[^a-z]/g, "");
    if (!cleanWord) return;

    // Skip filler words (3 chars or less)
    if (cleanWord.length <= 3) {
      console.log('[ASL] Skipping filler word:', cleanWord);
      return;
    }

    console.log("[ASL] Signing word:", cleanWord);

    // If currently signing, queue the word (max 2 items)
    if (this.isSigningActive) {
      console.log('[ASL] Signing in progress, queueing word:', cleanWord);
      this.signQueue.push(cleanWord);
      // Keep only the last 2 words in queue
      if (this.signQueue.length > 2) {
        const dropped = this.signQueue.shift();
        console.log('[ASL] Queue full, dropped:', dropped);
      }
      return;
    }

    // Otherwise, start signing immediately
    this.lookupAndSign(cleanWord);
  }

  private async lookupAndSign(word: string): Promise<void> {
    console.log('[ASL] lookupAndSign called with:', word);

    // Mark signing as active
    this.isSigningActive = true;

    try {
      const response = await fetch(
        `http://localhost:8000/sign-lookup?word=${encodeURIComponent(word)}`
      );

      if (!response.ok) {
        throw new Error(`Backend returned ${response.status}`);
      }

      const data = await response.json();

      console.log("[ASL] Backend response:", data);

      if (data.type === "skip") {
        console.log("[ASL] Backend says skip word:", data.word);
        this.isSigningActive = false;
        this.processNextInQueue();
      } else if (data.type === "fingerspell") {
        this.playLetterSequence(data.letters, data.word);
      } else if (data.type === "word") {
        this.playWordSign(data.url, data.word);
      } else {
        // Unknown type, mark as inactive and try queue
        this.isSigningActive = false;
        this.processNextInQueue();
      }
    } catch (err) {
      console.warn("[ASL] Backend lookup failed, using fallback:", err);
      // Fall back to old fingerspell behavior
      this.fingerspell(word);
    }
  }

  private processNextInQueue(): void {
    if (this.signQueue.length === 0) {
      console.log('[ASL] Queue empty, no more words to sign');
      return;
    }

    const nextWord = this.signQueue.shift();
    if (nextWord) {
      console.log('[ASL] Processing next word from queue:', nextWord);
      this.lookupAndSign(nextWord);
    }
  }

  private async playLetterSequence(
    letters: Array<{ letter: string; url: string }>,
    word: string
  ): Promise<void> {
    const letterImg = document.getElementById("asl-letter-img") as HTMLImageElement;
    const label = document.getElementById("asl-word-label");
    const progressBar = document.getElementById("asl-progress-bar");

    if (!letterImg || !label || !progressBar) {
      console.error("[ASL] Panel elements not found - img:", !!letterImg, "label:", !!label, "progress:", !!progressBar);
      return;
    }

    // Cancel any previous animation
    this.cancelFingerspell();

    console.log("[ASL] Playing letter sequence for:", word);

    if (letters.length === 0) return;

    // Show loading state
    label.innerHTML = `Loading ${word.toUpperCase()}...`;
    letterImg.style.display = "none";
    progressBar.style.width = "0%";

    try {
      // STEP 1: PRELOAD ALL IMAGES IN PARALLEL
      console.log("[ASL] Preloading", letters.length, "images...");
      const preloadPromises = letters.map(letterData =>
        fetch(`http://localhost:8000/sign-image?url=${encodeURIComponent(letterData.url)}`)
          .then(response => response.json())
          .then(data => ({ letter: letterData.letter, dataUrl: data.dataUrl }))
      );

      const preloadedImages = await Promise.all(preloadPromises);
      console.log("[ASL] All images preloaded successfully");

      // Create Map for quick lookup
      const imageMap = new Map<string, string>();
      preloadedImages.forEach(img => imageMap.set(img.letter, img.dataUrl));

      // STEP 2: START ANIMATION WITH PRELOADED IMAGES
      letterImg.style.display = "block";

      let index = 0;

      const showLetter = () => {
        if (index >= letters.length) {
          // Done - show completion
          letterImg.style.opacity = "0";
          setTimeout(() => {
            letterImg.style.display = "none";
            label.innerHTML = `<span style="color: #30d158;">✓</span> ${word.toUpperCase()}`;
            progressBar.style.width = "100%";

            // Reset after 1.5 seconds, then process queue
            this.fingerspellTimeout = window.setTimeout(() => {
              label.innerHTML = "Ready to sign";
              progressBar.style.width = "0%";
              this.fingerspellTimeout = null;

              // Mark signing as complete and process next word in queue
              this.isSigningActive = false;
              this.processNextInQueue();
            }, 1500);
          }, 200);
          return;
        }

        const letterData = letters[index];
        const letter = letterData.letter.toLowerCase();
        const dataUrl = imageMap.get(letter);

        if (!dataUrl) {
          console.error("[ASL] No preloaded image for letter:", letter);
          index++;
          showLetter();
          return;
        }

        console.log("[ASL] Showing letter:", letter.toUpperCase(), `(${index + 1}/${letters.length})`);

        // Update word label with current letter highlighted in green
        const wordUpper = word.toUpperCase();
        const highlightedWord = wordUpper.split('').map((char, i) => {
          if (i === index) {
            return `<span style="color: #30d158;">${char}</span>`;
          }
          return char;
        }).join('');
        label.innerHTML = highlightedWord;

        // Update progress bar
        const progress = ((index + 1) / letters.length) * 100;
        progressBar.style.width = `${progress}%`;

        // Crossfade: fade out, change src, fade in
        letterImg.style.opacity = "0";

        setTimeout(() => {
          letterImg.src = dataUrl;
          letterImg.style.opacity = "1";
        }, 200);

        // Schedule next letter after 900ms
        index++;
        this.fingerspellTimeout = window.setTimeout(showLetter, 900);
      };

      showLetter();

    } catch (err) {
      console.error("[ASL] Failed to preload images:", err);
      label.innerHTML = "Failed to load signs";
      letterImg.style.display = "none";
      progressBar.style.width = "0%";

      // Reset after 2 seconds, then process queue
      setTimeout(() => {
        label.innerHTML = "Ready to sign";

        // Mark signing as complete and process next word in queue
        this.isSigningActive = false;
        this.processNextInQueue();
      }, 2000);
    }
  }

  private playWordSign(url: string, word: string): void {
    const canvas = document.getElementById("asl-canvas") as HTMLCanvasElement;
    const label = document.getElementById("asl-word-label");

    if (!canvas || !label) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Cancel any previous animation
    this.cancelFingerspell();

    console.log("[ASL] Playing word sign for:", word);

    // Clear canvas
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top: Show word in white
    ctx.fillStyle = "#fff";
    ctx.font = "14px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(word.toUpperCase(), canvas.width / 2, 20);

    label.textContent = `Signing: ${word.toUpperCase()}`;

    // Load and draw word sign image through backend (converts to base64)
    fetch(`http://localhost:8000/sign-image?url=${encodeURIComponent(url)}`)
      .then(response => response.json())
      .then(data => {
        const img = new Image();
        img.src = data.dataUrl;

        img.onload = () => {
          // Draw image centered (140x140px)
          const imgSize = 140;
          const x = (canvas.width - imgSize) / 2;
          const y = (canvas.height - imgSize) / 2 - 10;
          const radius = 12;

          // Draw with rounded corners
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(x + radius, y);
          ctx.lineTo(x + imgSize - radius, y);
          ctx.quadraticCurveTo(x + imgSize, y, x + imgSize, y + radius);
          ctx.lineTo(x + imgSize, y + imgSize - radius);
          ctx.quadraticCurveTo(x + imgSize, y + imgSize, x + imgSize - radius, y + imgSize);
          ctx.lineTo(x + radius, y + imgSize);
          ctx.quadraticCurveTo(x, y + imgSize, x, y + imgSize - radius);
          ctx.lineTo(x, y + radius);
          ctx.quadraticCurveTo(x, y, x + radius, y);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(img, x, y, imgSize, imgSize);
          ctx.restore();

          // Show word sign for 2 seconds then reset
          this.fingerspellTimeout = window.setTimeout(() => {
            ctx.fillStyle = "#111";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            label.textContent = "Ready to sign";
            this.fingerspellTimeout = null;
          }, 2000);
        };

        img.onerror = () => {
          // Fallback: show word as text
          ctx.fillStyle = "#00c853";
          ctx.font = "bold 32px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(word.toUpperCase(), canvas.width / 2, canvas.height / 2);

          this.fingerspellTimeout = window.setTimeout(() => {
            ctx.fillStyle = "#111";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            label.textContent = "Ready to sign";
            this.fingerspellTimeout = null;
          }, 2000);
        };
      })
      .catch(err => {
        console.error("[ASL] Failed to fetch word sign image:", err);
        // Fallback: show word as text
        ctx.fillStyle = "#00c853";
        ctx.font = "bold 32px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(word.toUpperCase(), canvas.width / 2, canvas.height / 2);

        this.fingerspellTimeout = window.setTimeout(() => {
          ctx.fillStyle = "#111";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          label.textContent = "Ready to sign";
          this.fingerspellTimeout = null;
        }, 2000);
      });
  }

  private fingerspell(text: string): void {
    const canvas = document.getElementById("asl-canvas") as HTMLCanvasElement;
    const label = document.getElementById("asl-word-label");

    if (!canvas || !label) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Cancel any previous animation
    this.cancelFingerspell();

    console.log("[ASL] Fingerspelling:", text);

    // Get only letters
    const letters = text.toUpperCase().replace(/[^A-Z]/g, "").split("");
    if (letters.length === 0) return;

    let index = 0;

    const showLetter = () => {
      if (index >= letters.length) {
        // Done fingerspelling - show checkmark
        ctx.fillStyle = "#111";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#00c853";
        ctx.font = "bold 48px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✓", canvas.width / 2, canvas.height / 2 - 30);

        ctx.fillStyle = "#00c853";
        ctx.font = "18px sans-serif";
        ctx.fillText(text.toUpperCase(), canvas.width / 2, canvas.height / 2 + 20);

        label.textContent = `✓ ${text}`;

        // Reset after 1 second
        this.fingerspellTimeout = window.setTimeout(() => {
          ctx.fillStyle = "#111";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          label.textContent = "Ready to sign";
          this.fingerspellTimeout = null;
        }, 1000);
        return;
      }

      const letter = letters[index];

      // Clear canvas with background
      ctx.fillStyle = "#111";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Top: Show full word in white
      ctx.fillStyle = "#fff";
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(text.toUpperCase(), canvas.width / 2, 20);

      // Middle: Load and draw ASL alphabet image
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = `https://raw.githubusercontent.com/imran-dev-life/asl-alphabet/main/asl_alphabet/${letter.toLowerCase()}.jpg`;

      img.onload = () => {
        // Draw image centered (140x140px equivalent)
        const imgSize = 140;
        const x = (canvas.width - imgSize) / 2;
        const y = (canvas.height - imgSize) / 2 - 10;
        const radius = 12;

        // Draw with rounded corners effect by clipping
        ctx.save();
        ctx.beginPath();
        // Manual rounded rectangle path for compatibility
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + imgSize - radius, y);
        ctx.quadraticCurveTo(x + imgSize, y, x + imgSize, y + radius);
        ctx.lineTo(x + imgSize, y + imgSize - radius);
        ctx.quadraticCurveTo(x + imgSize, y + imgSize, x + imgSize - radius, y + imgSize);
        ctx.lineTo(x + radius, y + imgSize);
        ctx.quadraticCurveTo(x, y + imgSize, x, y + imgSize - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, x, y, imgSize, imgSize);
        ctx.restore();

        // Bottom: Progress in gray (drawn after image loads)
        ctx.fillStyle = "#666";
        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(`${index + 1} / ${letters.length}`, canvas.width / 2, canvas.height - 20);

        // Schedule next letter AFTER image is displayed
        if (index < letters.length) {
          this.fingerspellTimeout = window.setTimeout(showLetter, 600);
        } else {
          // All letters shown, show completion
          this.fingerspellTimeout = window.setTimeout(showLetter, 600);
        }
      };

      img.onerror = () => {
        // Fallback: draw letter as text if image fails
        ctx.fillStyle = "#00c853";
        ctx.font = "bold 96px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(letter, canvas.width / 2, canvas.height / 2);

        // Bottom: Progress in gray
        ctx.fillStyle = "#666";
        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(`${index + 1} / ${letters.length}`, canvas.width / 2, canvas.height - 20);

        // Schedule next letter AFTER text fallback is displayed
        if (index < letters.length) {
          this.fingerspellTimeout = window.setTimeout(showLetter, 600);
        } else {
          // All letters shown, show completion
          this.fingerspellTimeout = window.setTimeout(showLetter, 600);
        }
      };

      // Update label
      label.textContent = `Signing: ${text.toUpperCase()} [${letter}]`;

      index++;
      // DON'T schedule next letter here - wait for image to load first
    };

    showLetter();
  }

  private hideASLPanel(): void {
    // Cancel any running animation
    this.cancelFingerspell();

    const panel = document.getElementById("signbridge-asl-panel");
    if (panel) {
      panel.remove();
      console.log("[ASL] Panel removed");
    }
  }

  private makeDraggable(panel: HTMLElement, handle: HTMLElement): void {
    let isDragging = false;
    let currentX: number;
    let currentY: number;
    let initialX: number;
    let initialY: number;
    let xOffset = 0;
    let yOffset = 0;

    handle.addEventListener("mousedown", (e: MouseEvent) => {
      initialX = e.clientX - xOffset;
      initialY = e.clientY - yOffset;
      if (e.target === handle || handle.contains(e.target as Node)) {
        isDragging = true;
      }
    });

    document.addEventListener("mousemove", (e: MouseEvent) => {
      if (isDragging) {
        e.preventDefault();
        currentX = e.clientX - initialX;
        currentY = e.clientY - initialY;
        xOffset = currentX;
        yOffset = currentY;
        panel.style.transform = `translate(${currentX}px, ${currentY}px)`;
      }
    });

    document.addEventListener("mouseup", () => {
      isDragging = false;
    });
  }

  /* ── Helpers ── */

  private el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className?: string
  ): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    if (className) e.className = className;
    return e;
  }

  private esc(s: string): string {
    const d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
  }

  destroy(): void {
    this.host.remove();
  }

  showWidgetUI(): void {
    this.host.style.display = 'flex';
  }

  hideWidgetUI(): void {
    this.host.style.display = 'none';
  }
}

/* ═══════════════════════════════════════════
   Activation Logic
   ═══════════════════════════════════════════ */

let widget: InterpreterWidget | null = null;

function maybeActivate(): void {
  // Activate widget on all pages (YouTube, Zoom, Teams, Meet, etc.)
  // Only show widget UI on Google Meet, but ASL panel can work anywhere
  const inMeeting = MEETING_PATTERN.test(window.location.pathname);

  if (!widget) {
    widget = new InterpreterWidget();
    // Hide the main widget UI if not on Google Meet, but keep ASL functionality
    if (!inMeeting) {
      widget.hideWidgetUI();
    }
  } else if (widget) {
    // Show/hide widget UI based on whether we're in a Google Meet
    if (inMeeting) {
      widget.showWidgetUI();
    } else {
      widget.hideWidgetUI();
    }
  }
}

maybeActivate();

let lastHref = location.href;
const observer = new MutationObserver(() => {
  if (location.href !== lastHref) {
    lastHref = location.href;
    maybeActivate();
  }
});
observer.observe(document.body, { childList: true, subtree: true });
