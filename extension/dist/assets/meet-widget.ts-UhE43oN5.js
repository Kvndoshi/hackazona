var T=Object.defineProperty;var k=(u,e,i)=>e in u?T(u,e,{enumerable:!0,configurable:!0,writable:!0,value:i}):u[e]=i;var l=(u,e,i)=>k(u,typeof e!="symbol"?e+"":e,i);import{L as C}from"./languages-l3NF9G8N.js";const E=/^\/[a-z]{3}-[a-z]{4}-[a-z]{3}/i,A={idle:"Ready",connected:"Connected",capturing:"Translating live",disconnected:"Disconnected",error:"Error"},z=`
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
`,b='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',B='<svg viewBox="0 0 32 20" fill="currentColor" class="wf"><rect class="wf-bar" x="3" y="6" width="3" height="8" rx="1.5"/><rect class="wf-bar" x="8.5" y="3" width="3" height="14" rx="1.5"/><rect class="wf-bar" x="14" y="1" width="3" height="18" rx="1.5"/><rect class="wf-bar" x="19.5" y="4" width="3" height="12" rx="1.5"/><rect class="wf-bar" x="25" y="6.5" width="3" height="7" rx="1.5"/></svg>',M='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16l-4-4 4-4"/><path d="M17 8l4 4-4 4"/><path d="M3 12h18"/></svg>',x='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v14l11-7-11-7z"/></svg>',I='<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',U='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>';class ${constructor(){l(this,"host");l(this,"shadow");l(this,"anchor");l(this,"fab");l(this,"panel");l(this,"expanded",!1);l(this,"status","idle");l(this,"isCapturing",!1);l(this,"sourceLang","en");l(this,"targetLang","es");l(this,"transcripts",[]);l(this,"currentOrig","");l(this,"currentTrans","");l(this,"fabDot");l(this,"statusDot");l(this,"statusLabel");l(this,"waveformEl");l(this,"sourceSelect");l(this,"targetSelect");l(this,"swapBtn");l(this,"actionBtn");l(this,"transcriptBox");l(this,"aslEnabled",!1);l(this,"fingerspellTimeout",null);l(this,"lastSignedWord","");l(this,"signQueue",[]);l(this,"isSigningActive",!1);this.host=document.createElement("div"),this.host.id="interpreter-meet-widget-host",this.shadow=this.host.attachShadow({mode:"closed"});const e=document.createElement("style");e.textContent=z,this.shadow.appendChild(e),this.buildDOM(),document.body.appendChild(this.host),this.loadSettings(),this.listenForMessages(),this.syncState()}buildDOM(){this.anchor=this.el("div","widget-anchor"),this.buildFab(),this.buildPanel(),this.anchor.appendChild(this.fab),this.shadow.appendChild(this.anchor)}buildFab(){this.fab=this.el("div","fab"),this.fab.innerHTML=b,this.fabDot=this.el("div","fab-dot"),this.fab.appendChild(this.fabDot),this.fab.addEventListener("click",()=>this.toggleExpand())}buildPanel(){this.panel=this.el("div","panel");const e=this.el("div","p-header"),i=this.el("div","p-logo");i.innerHTML=b;const s=this.el("span","p-title");s.textContent="Interpreter",this.waveformEl=this.el("div","p-waveform"),this.waveformEl.innerHTML=B;const t=this.el("button","p-minimize");t.innerHTML=U,t.addEventListener("click",()=>this.toggleExpand()),e.append(i,s,this.waveformEl,t);const n=this.el("div","p-status");this.statusDot=this.el("div","s-dot"),this.statusLabel=this.el("span"),this.statusLabel.textContent="Ready",n.append(this.statusDot,this.statusLabel);const d=this.el("div","p-body"),c=this.el("div","langs");this.sourceSelect=this.buildLangSelect(this.sourceLang),this.targetSelect=this.buildLangSelect(this.targetLang),this.swapBtn=this.el("button","swap-btn"),this.swapBtn.innerHTML=M,this.swapBtn.addEventListener("click",()=>this.swapLangs()),c.append(this.sourceSelect,this.swapBtn,this.targetSelect),this.actionBtn=this.el("button","action-btn start"),this.actionBtn.innerHTML=`${x}<span>Start Translation</span>`,this.actionBtn.addEventListener("click",()=>this.toggleCapture()),this.transcriptBox=this.el("div","transcript"),this.transcriptBox.innerHTML='<div class="t-empty">Translations will appear here</div>',d.append(c,this.actionBtn,this.transcriptBox),this.panel.append(e,n,d)}buildLangSelect(e){const i=document.createElement("select");for(const s of C){const t=document.createElement("option");t.value=s.code,t.textContent=s.name,s.code===e&&(t.selected=!0),i.appendChild(t)}return i}toggleExpand(){this.expanded=!this.expanded,this.expanded?(this.fab.remove(),this.anchor.appendChild(this.panel)):(this.panel.remove(),this.anchor.appendChild(this.fab))}swapLangs(){const e=this.sourceSelect.value;this.sourceSelect.value=this.targetSelect.value,this.targetSelect.value=e,this.sourceLang=this.sourceSelect.value,this.targetLang=this.targetSelect.value,chrome.storage.sync.set({sourceLang:this.sourceLang,targetLang:this.targetLang})}toggleCapture(){this.isCapturing?chrome.runtime.sendMessage({type:"stop-capture",target:"background"}):(this.sourceLang=this.sourceSelect.value,this.targetLang=this.targetSelect.value,chrome.storage.sync.set({sourceLang:this.sourceLang,targetLang:this.targetLang}),chrome.runtime.sendMessage({type:"start-capture",target:"background",sourceLang:this.sourceLang,targetLang:this.targetLang},e=>{if(chrome.runtime.lastError){this.setStatus("error",chrome.runtime.lastError.message);return}e&&!e.success&&this.setStatus("error",e.error||"Failed to start capture")}))}setStatus(e,i){this.status=e,this.isCapturing=e==="capturing",this.fabDot.className=`fab-dot ${e}`,this.statusDot.className=`s-dot ${e}`,this.statusLabel.textContent=e==="error"?i||"Error":A[e],this.waveformEl.className=`p-waveform${this.isCapturing?" active":""}`;const s=this.waveformEl.querySelector(".wf");s&&s.classList.toggle("active",this.isCapturing),this.sourceSelect.disabled=this.isCapturing,this.targetSelect.disabled=this.isCapturing,this.swapBtn.disabled=this.isCapturing,this.isCapturing?(this.actionBtn.className="action-btn stop",this.actionBtn.innerHTML=`${I}<span>Stop Translation</span>`):(this.actionBtn.className="action-btn start",this.actionBtn.innerHTML=`${x}<span>Start Translation</span>`)}renderTranscript(){const e=this.transcriptBox;if(this.transcripts.length===0&&!this.currentOrig){e.innerHTML='<div class="t-empty">Translations will appear here</div>';return}let i="";const s=this.transcripts.slice(-5);for(const t of s)i+=`<div class="t-entry"><div class="t-orig">${this.esc(t.orig)}</div><div class="t-trans">${this.esc(t.trans)}</div></div>`;this.currentOrig&&(i+=`<div class="t-entry"><div class="t-orig">${this.esc(this.currentOrig)}</div>`,this.currentTrans&&(i+=`<div class="t-trans">${this.esc(this.currentTrans)}</div>`),i+="</div>"),e.innerHTML=i,e.scrollTop=e.scrollHeight}listenForMessages(){chrome.runtime.onMessage.addListener(e=>{if(e.type==="ASL_TOGGLE"){console.log("[ASL] Received ASL_TOGGLE, enabled:",e.enabled),this.aslEnabled=e.enabled,e.enabled?this.initASLPanel():this.hideASLPanel();return}if(e.target==="popup")switch(console.log("[ASL] Message passed filter, type:",e.type,"isFinal:",e.isFinal,"aslEnabled:",this.aslEnabled),console.log("[ASL DEBUG] Message received:",e.type,e),e.type){case"status":this.setStatus(e.status);break;case"transcript":if(e.isFinal?this.currentOrig=(this.currentOrig+" "+e.text).trim():this.currentOrig=e.text,this.aslEnabled&&e.text){const i=this.getLastMeaningfulWord(e.text);i&&i!==this.lastSignedWord&&(console.log("[ASL] Signing English word:",i),this.lastSignedWord=i,this.showWordSign(i))}this.renderTranscript();break;case"translated-text":this.transcripts.push({orig:this.currentOrig,trans:e.text}),this.currentOrig="",this.currentTrans="",this.renderTranscript();break;case"translated-text-partial":this.currentTrans=e.text,this.renderTranscript();break;case"error":this.setStatus("error",e.message);break}})}syncState(){chrome.runtime.sendMessage({type:"get-state",target:"background"},e=>{chrome.runtime.lastError||e!=null&&e.isCapturing&&this.setStatus("capturing")})}loadSettings(){chrome.storage.sync.get(["sourceLang","targetLang","aslEnabled"],e=>{e.sourceLang&&(this.sourceLang=e.sourceLang,this.sourceSelect.value=e.sourceLang),e.targetLang&&(this.targetLang=e.targetLang,this.targetSelect.value=e.targetLang),typeof e.aslEnabled=="boolean"&&(this.aslEnabled=e.aslEnabled,this.aslEnabled&&this.initASLPanel())})}initASLPanel(){if(document.getElementById("signbridge-asl-panel")){console.log("[ASL] Panel already exists");return}console.log("[ASL] Initializing ASL panel");const e=document.createElement("div");e.id="signbridge-asl-panel",e.style.cssText=`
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
    `;const i=document.createElement("style");i.textContent=`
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
    `,document.head.appendChild(i);const s=document.createElement("div");s.style.cssText=`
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
    `,s.innerHTML='ASL Interpreter <span id="asl-close" style="cursor:pointer;font-size:18px;font-weight:300;opacity:0.9">×</span>';const t=document.createElement("div");t.style.cssText=`
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: linear-gradient(160deg, rgba(0, 0, 0, 0.3) 0%, rgba(0, 0, 0, 0.5) 100%);
      position: relative;
    `;const n=document.createElement("canvas");n.id="asl-canvas",n.width=280,n.height=240,n.style.cssText=`
      width: 280px;
      height: 240px;
      display: none;
    `;const d=document.createElement("img");d.id="asl-letter-img",d.style.cssText=`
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
    `;const c=document.createElement("div");c.id="asl-word-label",c.style.cssText=`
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
    `,c.innerHTML="Ready to sign";const p=document.createElement("div");p.id="asl-progress-container",p.style.cssText=`
      position: absolute;
      bottom: 0;
      left: 0;
      width: 100%;
      height: 4px;
      background: rgba(255, 255, 255, 0.08);
      overflow: hidden;
    `;const r=document.createElement("div");r.id="asl-progress-bar",r.style.cssText=`
      height: 100%;
      width: 0%;
      background: #30d158;
      box-shadow: 0 0 10px rgba(48, 209, 88, 0.5);
      transition: width 0.6s ease;
    `,p.appendChild(r),t.appendChild(n),t.appendChild(d),t.appendChild(c),t.appendChild(p),e.appendChild(s),e.appendChild(t),document.body.appendChild(e);const a=document.getElementById("asl-close");a&&a.addEventListener("click",()=>{this.aslEnabled=!1,chrome.storage.sync.set({aslEnabled:!1}),this.hideASLPanel()}),this.makeDraggable(e,s),console.log("[ASL] Panel initialized successfully")}getLastMeaningfulWord(e){const i=["the","a","an","is","in","of","to","and","it","i","he","she","we","you","they","was","are","be","been","has","had","but","or","for","at","by","from","with","this","that","these","those","on","as","so","if","can","do","will","would"],s=e.toLowerCase().replace(/[^a-z\s]/g,"").trim().split(/\s+/).filter(t=>t.length>2&&!i.includes(t));return s[s.length-1]||""}cancelFingerspell(){this.fingerspellTimeout!==null&&(clearTimeout(this.fingerspellTimeout),this.fingerspellTimeout=null)}showWordSign(e){console.log("[ASL] showWordSign called with:",e);const i=e.toLowerCase().trim().replace(/[^a-z]/g,"");if(i){if(i.length<=3){console.log("[ASL] Skipping filler word:",i);return}if(console.log("[ASL] Signing word:",i),this.isSigningActive){if(console.log("[ASL] Signing in progress, queueing word:",i),this.signQueue.push(i),this.signQueue.length>2){const s=this.signQueue.shift();console.log("[ASL] Queue full, dropped:",s)}return}this.lookupAndSign(i)}}async lookupAndSign(e){console.log("[ASL] lookupAndSign called with:",e),this.isSigningActive=!0;try{const i=await fetch(`http://localhost:8000/sign-lookup?word=${encodeURIComponent(e)}`);if(!i.ok)throw new Error(`Backend returned ${i.status}`);const s=await i.json();console.log("[ASL] Backend response:",s),s.type==="skip"?(console.log("[ASL] Backend says skip word:",s.word),this.isSigningActive=!1,this.processNextInQueue()):s.type==="fingerspell"?this.playLetterSequence(s.letters,s.word):s.type==="word"?this.playWordSign(s.url,s.word):(this.isSigningActive=!1,this.processNextInQueue())}catch(i){console.warn("[ASL] Backend lookup failed, using fallback:",i),this.fingerspell(e)}}processNextInQueue(){if(this.signQueue.length===0){console.log("[ASL] Queue empty, no more words to sign");return}const e=this.signQueue.shift();e&&(console.log("[ASL] Processing next word from queue:",e),this.lookupAndSign(e))}async playLetterSequence(e,i){const s=document.getElementById("asl-letter-img"),t=document.getElementById("asl-word-label"),n=document.getElementById("asl-progress-bar");if(!s||!t||!n){console.error("[ASL] Panel elements not found - img:",!!s,"label:",!!t,"progress:",!!n);return}if(this.cancelFingerspell(),console.log("[ASL] Playing letter sequence for:",i),e.length!==0){t.innerHTML=`Loading ${i.toUpperCase()}...`,s.style.display="none",n.style.width="0%";try{console.log("[ASL] Preloading",e.length,"images...");const d=e.map(o=>fetch(`http://localhost:8000/sign-image?url=${encodeURIComponent(o.url)}`).then(g=>g.json()).then(g=>({letter:o.letter,dataUrl:g.dataUrl}))),c=await Promise.all(d);console.log("[ASL] All images preloaded successfully");const p=new Map;c.forEach(o=>p.set(o.letter,o.dataUrl)),s.style.display="block";let r=0;const a=()=>{if(r>=e.length){s.style.opacity="0",setTimeout(()=>{s.style.display="none",t.innerHTML=`<span style="color: #30d158;">✓</span> ${i.toUpperCase()}`,n.style.width="100%",this.fingerspellTimeout=window.setTimeout(()=>{t.innerHTML="Ready to sign",n.style.width="0%",this.fingerspellTimeout=null,this.isSigningActive=!1,this.processNextInQueue()},1500)},200);return}const g=e[r].letter.toLowerCase(),h=p.get(g);if(!h){console.error("[ASL] No preloaded image for letter:",g),r++,a();return}console.log("[ASL] Showing letter:",g.toUpperCase(),`(${r+1}/${e.length})`);const y=i.toUpperCase().split("").map((m,L)=>L===r?`<span style="color: #30d158;">${m}</span>`:m).join("");t.innerHTML=y;const S=(r+1)/e.length*100;n.style.width=`${S}%`,s.style.opacity="0",setTimeout(()=>{s.src=h,s.style.opacity="1"},200),r++,this.fingerspellTimeout=window.setTimeout(a,900)};a()}catch(d){console.error("[ASL] Failed to preload images:",d),t.innerHTML="Failed to load signs",s.style.display="none",n.style.width="0%",setTimeout(()=>{t.innerHTML="Ready to sign",this.isSigningActive=!1,this.processNextInQueue()},2e3)}}}playWordSign(e,i){const s=document.getElementById("asl-canvas"),t=document.getElementById("asl-word-label");if(!s||!t)return;const n=s.getContext("2d");n&&(this.cancelFingerspell(),console.log("[ASL] Playing word sign for:",i),n.fillStyle="#111",n.fillRect(0,0,s.width,s.height),n.fillStyle="#fff",n.font="14px sans-serif",n.textAlign="center",n.textBaseline="top",n.fillText(i.toUpperCase(),s.width/2,20),t.textContent=`Signing: ${i.toUpperCase()}`,fetch(`http://localhost:8000/sign-image?url=${encodeURIComponent(e)}`).then(d=>d.json()).then(d=>{const c=new Image;c.src=d.dataUrl,c.onload=()=>{const r=(s.width-140)/2,a=(s.height-140)/2-10,o=12;n.save(),n.beginPath(),n.moveTo(r+o,a),n.lineTo(r+140-o,a),n.quadraticCurveTo(r+140,a,r+140,a+o),n.lineTo(r+140,a+140-o),n.quadraticCurveTo(r+140,a+140,r+140-o,a+140),n.lineTo(r+o,a+140),n.quadraticCurveTo(r,a+140,r,a+140-o),n.lineTo(r,a+o),n.quadraticCurveTo(r,a,r+o,a),n.closePath(),n.clip(),n.drawImage(c,r,a,140,140),n.restore(),this.fingerspellTimeout=window.setTimeout(()=>{n.fillStyle="#111",n.fillRect(0,0,s.width,s.height),t.textContent="Ready to sign",this.fingerspellTimeout=null},2e3)},c.onerror=()=>{n.fillStyle="#00c853",n.font="bold 32px sans-serif",n.textAlign="center",n.textBaseline="middle",n.fillText(i.toUpperCase(),s.width/2,s.height/2),this.fingerspellTimeout=window.setTimeout(()=>{n.fillStyle="#111",n.fillRect(0,0,s.width,s.height),t.textContent="Ready to sign",this.fingerspellTimeout=null},2e3)}}).catch(d=>{console.error("[ASL] Failed to fetch word sign image:",d),n.fillStyle="#00c853",n.font="bold 32px sans-serif",n.textAlign="center",n.textBaseline="middle",n.fillText(i.toUpperCase(),s.width/2,s.height/2),this.fingerspellTimeout=window.setTimeout(()=>{n.fillStyle="#111",n.fillRect(0,0,s.width,s.height),t.textContent="Ready to sign",this.fingerspellTimeout=null},2e3)}))}fingerspell(e){const i=document.getElementById("asl-canvas"),s=document.getElementById("asl-word-label");if(!i||!s)return;const t=i.getContext("2d");if(!t)return;this.cancelFingerspell(),console.log("[ASL] Fingerspelling:",e);const n=e.toUpperCase().replace(/[^A-Z]/g,"").split("");if(n.length===0)return;let d=0;const c=()=>{if(d>=n.length){t.fillStyle="#111",t.fillRect(0,0,i.width,i.height),t.fillStyle="#00c853",t.font="bold 48px sans-serif",t.textAlign="center",t.textBaseline="middle",t.fillText("✓",i.width/2,i.height/2-30),t.fillStyle="#00c853",t.font="18px sans-serif",t.fillText(e.toUpperCase(),i.width/2,i.height/2+20),s.textContent=`✓ ${e}`,this.fingerspellTimeout=window.setTimeout(()=>{t.fillStyle="#111",t.fillRect(0,0,i.width,i.height),s.textContent="Ready to sign",this.fingerspellTimeout=null},1e3);return}const p=n[d];t.fillStyle="#111",t.fillRect(0,0,i.width,i.height),t.fillStyle="#fff",t.font="14px sans-serif",t.textAlign="center",t.textBaseline="top",t.fillText(e.toUpperCase(),i.width/2,20);const r=new Image;r.crossOrigin="anonymous",r.src=`https://raw.githubusercontent.com/imran-dev-life/asl-alphabet/main/asl_alphabet/${p.toLowerCase()}.jpg`,r.onload=()=>{const o=(i.width-140)/2,g=(i.height-140)/2-10,h=12;t.save(),t.beginPath(),t.moveTo(o+h,g),t.lineTo(o+140-h,g),t.quadraticCurveTo(o+140,g,o+140,g+h),t.lineTo(o+140,g+140-h),t.quadraticCurveTo(o+140,g+140,o+140-h,g+140),t.lineTo(o+h,g+140),t.quadraticCurveTo(o,g+140,o,g+140-h),t.lineTo(o,g+h),t.quadraticCurveTo(o,g,o+h,g),t.closePath(),t.clip(),t.drawImage(r,o,g,140,140),t.restore(),t.fillStyle="#666",t.font="13px sans-serif",t.textAlign="center",t.textBaseline="bottom",t.fillText(`${d+1} / ${n.length}`,i.width/2,i.height-20),d<n.length?this.fingerspellTimeout=window.setTimeout(c,600):this.fingerspellTimeout=window.setTimeout(c,600)},r.onerror=()=>{t.fillStyle="#00c853",t.font="bold 96px sans-serif",t.textAlign="center",t.textBaseline="middle",t.fillText(p,i.width/2,i.height/2),t.fillStyle="#666",t.font="13px sans-serif",t.textAlign="center",t.textBaseline="bottom",t.fillText(`${d+1} / ${n.length}`,i.width/2,i.height-20),d<n.length?this.fingerspellTimeout=window.setTimeout(c,600):this.fingerspellTimeout=window.setTimeout(c,600)},s.textContent=`Signing: ${e.toUpperCase()} [${p}]`,d++};c()}hideASLPanel(){this.cancelFingerspell();const e=document.getElementById("signbridge-asl-panel");e&&(e.remove(),console.log("[ASL] Panel removed"))}makeDraggable(e,i){let s=!1,t,n,d,c,p=0,r=0;i.addEventListener("mousedown",a=>{d=a.clientX-p,c=a.clientY-r,(a.target===i||i.contains(a.target))&&(s=!0)}),document.addEventListener("mousemove",a=>{s&&(a.preventDefault(),t=a.clientX-d,n=a.clientY-c,p=t,r=n,e.style.transform=`translate(${t}px, ${n}px)`)}),document.addEventListener("mouseup",()=>{s=!1})}el(e,i){const s=document.createElement(e);return i&&(s.className=i),s}esc(e){const i=document.createElement("div");return i.textContent=e,i.innerHTML}destroy(){this.host.remove()}showWidgetUI(){this.host.style.display="flex"}hideWidgetUI(){this.host.style.display="none"}}let f=null;function v(){const u=E.test(window.location.pathname);f?f&&(u?f.showWidgetUI():f.hideWidgetUI()):(f=new $,u||f.hideWidgetUI())}v();let w=location.href;const P=new MutationObserver(()=>{location.href!==w&&(w=location.href,v())});P.observe(document.body,{childList:!0,subtree:!0});
