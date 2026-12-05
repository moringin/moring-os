const params = new URLSearchParams(window.location.search);
const SURFACE = params.get("surface") || "desktop";
const root = document.getElementById("app");

let state = {
  layout: "float",
  mode: "dark",
  accent: "#8b5cf6",
  wallpaper: "nebula",
  perf: "glass",
  widgets: { clock: true, stats: true, notes: true },
};
let stats = { cpu: 4, ramUsed: 320, ramTotal: 4096, ramPct: 8, wifi: "Online", devMode: false };
let overlayMode = "launcher";
let studioTab = "looks";
let searchQuery = "";
let updateLogs = [];

function send(payload) {
  if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.moring) {
    window.webkit.messageHandlers.moring.postMessage(JSON.stringify(payload));
  }
}

const ICONS = {
  silk: `<svg viewBox="0 0 64 64"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#3b82f6"/></linearGradient></defs><rect x="6" y="6" width="22" height="22" rx="7" fill="url(#g1)"/><circle cx="46" cy="17" r="11" fill="#ec4899"/><circle cx="17" cy="46" r="11" fill="#3b82f6"/><rect x="35" y="35" width="22" height="22" rx="7" fill="url(#g1)"/></svg>`,
  browser: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="#2563eb"/><circle cx="32" cy="32" r="15" fill="#60a5fa"/><circle cx="32" cy="32" r="8" fill="#ffffff"/></svg>`,
  files: `<svg viewBox="0 0 64 64"><path d="M8 18a6 6 0 016-6h14l6 6h16a6 6 0 016 6v24a6 6 0 01-6 6H14a6 6 0 01-6-6V18z" fill="#38bdf8"/><rect x="8" y="24" width="48" height="28" rx="6" fill="#0284c7"/></svg>`,
  studio: `<svg viewBox="0 0 64 64"><defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a855f7"/><stop offset="100%" stop-color="#6366f1"/></linearGradient></defs><rect x="6" y="6" width="52" height="52" rx="16" fill="url(#g2)"/><path d="M22 24h20M22 32h20M22 40h12" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="42" cy="40" r="4" fill="#fff"/></svg>`,
  phone: `<svg viewBox="0 0 64 64"><rect x="16" y="6" width="32" height="52" rx="8" fill="#10b981"/><rect x="20" y="13" width="24" height="34" rx="3" fill="#064e3b"/><circle cx="32" cy="52" r="2.5" fill="#a7f3d0"/></svg>`,
  gemini: `<svg viewBox="0 0 64 64"><defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a855f7"/><stop offset="50%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#ec4899"/></linearGradient></defs><rect x="6" y="6" width="52" height="52" rx="16" fill="#17132b" stroke="#8b5cf6" stroke-width="2"/><path d="M32 14l5 13 13 5-13 5-5 13-5-13-13-5 13-5z" fill="url(#g3)"/></svg>`,
  windows: `<svg viewBox="0 0 64 64"><rect x="8" y="8" width="22" height="22" rx="5" fill="#38bdf8"/><rect x="34" y="8" width="22" height="22" rx="5" fill="#60a5fa"/><rect x="8" y="34" width="22" height="22" rx="5" fill="#818cf8"/><rect x="34" y="34" width="22" height="22" rx="5" fill="#a78bfa"/></svg>`,
  power: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.8 6.8a8 8 0 1010.4 0"/></svg>`,
};

const APPS = [
  { id: "browser", name: "Browser", icon: ICONS.browser, action: () => send({ action: "launch", cmd: ["chromium-browser"] }) },
  { id: "files", name: "Files", icon: ICONS.files, action: () => send({ action: "launch", cmd: ["thunar"] }) },
  { id: "studio", name: "Silk Studio", icon: ICONS.studio, action: () => send({ action: "overlay", mode: "studio" }) },
  { id: "phone", name: "Phone Sync", icon: ICONS.phone, action: () => send({ action: "launch", cmd: ["kdeconnect-app"] }) },
  { id: "gemini", name: "Gemini", icon: ICONS.gemini, action: () => send({ action: "launch", cmd: ["chromium-browser", "--app=https://gemini.google.com"] }) },
  { id: "win", name: "Windows Apps", icon: ICONS.windows, action: () => { send({ action: "overlay", mode: "studio" }); studioTab = "apps"; } },
  { id: "wifi", name: "Network", icon: ICONS.browser, action: () => send({ action: "launch", cmd: ["nm-connection-editor"] }) },
  { id: "audio", name: "Sound", icon: ICONS.studio, action: () => send({ action: "launch", cmd: ["pavucontrol"] }) },
];

function applyThemeAttrs() {
  document.body.dataset.mode = state.mode || "dark";
  document.body.dataset.layout = state.layout || "float";
  document.body.dataset.perf = state.perf || "glass";
  document.body.dataset.wallpaper = state.wallpaper || "nebula";
  document.documentElement.style.setProperty("--accent", state.accent || "#8b5cf6");
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function nowDate() {
  return new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
}
function shortClock() {
  const d = new Date();
  return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + " \u00b7 " + nowTime();
}

function renderDesktop() {
  const w = state.widgets || { clock: true, stats: true, notes: true };
  const savedNote = localStorage.getItem("moring_note") || "Welcome to moring.in OS\nClick Silk Studio to customize layouts, themes, Windows apps & Android sync.";
  root.innerHTML = `
    <div class="desktop-canvas">
      <div class="widget-stack">
        ${w.clock ? `
          <div class="glass-card">
            <div class="clock-time" id="d-time">${nowTime()}</div>
            <div class="clock-date" id="d-date">${nowDate()}</div>
            <div class="pill-row">
              <span class="pill">moring.in Silk</span>
              <span class="pill ok">${state.perf === "feather" ? "Feather" : "Optimal"}</span>
            </div>
          </div>` : ""}
        ${w.stats ? `
          <div class="glass-card">
            <div class="stat-row"><span>Memory</span><strong id="s-ram">${stats.ramUsed} / ${stats.ramTotal} MB</strong></div>
            <div class="meter"><div class="meter-fill" id="m-ram" style="width:${stats.ramPct}%"></div></div>
            <div class="stat-row"><span>Processor</span><strong id="s-cpu">${stats.cpu}%</strong></div>
            <div class="meter" style="margin-bottom:0"><div class="meter-fill" id="m-cpu" style="width:${stats.cpu}%"></div></div>
          </div>` : ""}
        ${w.notes ? `
          <div class="glass-card">
            <div class="stat-row"><strong>Quick Notes</strong><span>Auto-saved</span></div>
            <textarea class="notes-area" id="d-notes">${savedNote}</textarea>
          </div>` : ""}
      </div>
      <div class="brand-watermark">moring.in OS \u00b7 Silk ${stats.devMode ? "\u00b7 LIVE DEV" : ""}</div>
    </div>
  `;
  const ta = document.getElementById("d-notes");
  if (ta) ta.addEventListener("input", (e) => localStorage.setItem("moring_note", e.target.value));
}

function renderBar() {
  root.innerHTML = `
    <div class="top-bar">
      <div class="bar-group">
        <button class="bar-btn" id="btn-launch"><span style="width:16px;height:16px;display:inline-block">${ICONS.silk}</span><strong>moring.in</strong></button>
        ${stats.devMode ? `<button class="bar-btn accent" id="btn-reload">Live Dev</button>` : ""}
      </div>
      <div class="bar-clock" id="b-clock">${shortClock()}</div>
      <div class="bar-group">
        <button class="bar-btn" id="btn-ram">${stats.ramUsed} MB</button>
        <button class="bar-btn" id="btn-wifi">${stats.wifi}</button>
        <button class="bar-btn accent" id="btn-studio">Silk Studio</button>
        <button class="bar-btn" id="btn-pwr"><span style="width:15px;height:15px;display:inline-block">${ICONS.power}</span></button>
      </div>
    </div>
  `;
  document.getElementById("btn-launch").onclick = () => send({ action: "overlay", mode: "launcher" });
  document.getElementById("btn-studio").onclick = () => send({ action: "overlay", mode: "studio" });
  document.getElementById("btn-wifi").onclick = () => send({ action: "launch", cmd: ["nm-connection-editor"] });
  document.getElementById("btn-pwr").onclick = () => send({ action: "overlay", mode: "studio" });
  const rel = document.getElementById("btn-reload");
  if (rel) rel.onclick = () => send({ action: "reload" });
}

function renderDock() {
  const dockList = APPS.slice(0, 6);
  const classicRight = state.layout === "classic"
    ? `<div class="bar-group"><span class="bar-clock" id="d-bar-clock">${shortClock()}</span><button class="bar-btn accent" id="c-studio">Studio</button></div>`
    : "";
  root.innerHTML = `
    <div class="dock-wrap">
      <div class="dock">
        ${state.layout === "classic" ? `<button class="bar-btn" id="c-launch"><span style="width:18px;height:18px;display:inline-block">${ICONS.silk}</span><strong>moring.in</strong></button>` : ""}
        <div class="dock-icons">
          ${state.layout !== "classic" ? `<button class="dock-item" title="Apps" id="dock-launcher">${ICONS.silk}</button><div class="dock-sep"></div>` : ""}
          ${dockList.map((a) => `<button class="dock-item" title="${a.name}" data-app="${a.id}">${a.icon}</button>`).join("")}
        </div>
        ${classicRight}
      </div>
    </div>
  `;
  const dl = document.getElementById("dock-launcher") || document.getElementById("c-launch");
  if (dl) dl.onclick = () => send({ action: "overlay", mode: "launcher" });
  const cs = document.getElementById("c-studio");
  if (cs) cs.onclick = () => send({ action: "overlay", mode: "studio" });
  root.querySelectorAll("[data-app]").forEach((el) => {
    const app = APPS.find((a) => a.id === el.dataset.app);
    if (app) el.onclick = app.action;
  });
}

function renderOverlay() {
  if (overlayMode === "launcher") {
    const filtered = APPS.filter((a) => a.name.toLowerCase().includes(searchQuery.toLowerCase()));
    root.innerHTML = `
      <div class="overlay-backdrop" id="backdrop">
        <div class="modal compact" onclick="event.stopPropagation()">
          <div class="modal-head">
            <div><div class="modal-title">moring.in Apps</div><div class="modal-sub">Everything cleanly organized - zero terminal needed</div></div>
            <button class="close-btn" id="ov-close">&times;</button>
          </div>
          <div class="modal-body">
            <input class="search-input" id="ov-search" placeholder="Search apps..." value="${searchQuery}" autofocus />
            <div class="app-grid">
              ${filtered.map((a) => `<button class="app-tile" data-app="${a.id}">${a.icon}<span>${a.name}</span></button>`).join("")}
            </div>
          </div>
        </div>
      </div>
    `;
    document.getElementById("backdrop").onclick = () => send({ action: "overlay", mode: "close" });
    document.getElementById("ov-close").onclick = () => send({ action: "overlay", mode: "close" });
    const inp = document.getElementById("ov-search");
    inp.oninput = (e) => { searchQuery = e.target.value; renderOverlay(); };
    root.querySelectorAll("[data-app]").forEach((el) => {
      const app = APPS.find((a) => a.id === el.dataset.app);
      if (app) el.onclick = app.action;
    });
    return;
  }

  const layouts = [
    ["float", "Float", "Slim top bar + floating glass dock + desktop widgets."],
    ["classic", "Classic", "Single clean bottom bar with everything in one place."],
    ["side", "Side", "Top bar paired with a vertical floating left dock."],
    ["focus", "Focus", "Distraction-free side rail + centered clock & notes."],
  ];
  const accents = ["#8b5cf6", "#3b82f6", "#10b981", "#ec4899", "#f59e0b"];
  const walls = [["nebula", "Silk Nebula"], ["ocean", "Midnight Ocean"], ["emerald", "Emerald Mist"], ["sunset", "Sunset Aura"], ["carbon", "Pure Carbon"]];
  const w = state.widgets || { clock: true, stats: true, notes: true };

  let bodyHtml = "";
  if (studioTab === "looks") {
    bodyHtml = `
      <div class="section-label">Desktop Layout</div>
      <div class="studio-grid">
        ${layouts.map(([id, name, desc]) => `
          <button class="option-card ${state.layout === id ? "active" : ""}" data-layout="${id}">
            <h4>${name}</h4><p>${desc}</p>
          </button>`).join("")}
      </div>
      <div class="section-label">Theme Mode & Performance</div>
      <div class="chip-row">
        <button class="chip ${state.mode === "dark" ? "active" : ""}" data-mode="dark">Silk Dark</button>
        <button class="chip ${state.mode === "light" ? "active" : ""}" data-mode="light">Silk Light</button>
        <button class="chip ${state.perf === "glass" ? "active" : ""}" data-perf="glass">Silk Glass</button>
        <button class="chip ${state.perf === "feather" ? "active" : ""}" data-perf="feather">Feather (Low-End PC)</button>
      </div>
      <div class="section-label">Accent Color</div>
      <div class="chip-row">
        ${accents.map((c) => `<button class="swatch ${state.accent === c ? "active" : ""}" style="background:${c}" data-accent="${c}"></button>`).join("")}
      </div>
      <div class="section-label">Wallpaper</div>
      <div class="chip-row">
        ${walls.map(([id, name]) => `<button class="chip ${state.wallpaper === id ? "active" : ""}" data-wall="${id}">${name}</button>`).join("")}
      </div>
      <div class="section-label">Desktop Widgets</div>
      <div class="chip-row">
        <button class="chip ${w.clock ? "active" : ""}" data-widget="clock">Clock Card</button>
        <button class="chip ${w.stats ? "active" : ""}" data-widget="stats">Live CPU / RAM</button>
        <button class="chip ${w.notes ? "active" : ""}" data-widget="notes">Quick Notes</button>
      </div>
    `;
  } else if (studioTab === "apps") {
    bodyHtml = `
      <div class="studio-grid">
        <button class="option-card" id="act-bottles">
          <h4>Windows Software (.exe Runner)</h4>
          <p>Install & launch Bottles on demand so Windows apps run without bloating your OS.</p>
        </button>
        <button class="option-card" id="act-gemini">
          <h4>Gemini Workspace</h4>
          <p>Launch Gemini in its own clean app window with your Google account.</p>
        </button>
      </div>
      <div class="section-label">Screen Resolution</div>
      <div class="chip-row">
        ${["1920x1080", "1600x900", "1366x768", "1280x720"].map((r) => `<button class="chip" data-res="${r}">${r}</button>`).join("")}
      </div>
      <div class="log-box" id="studio-log">${updateLogs.join("\n") || "Installer logs will appear here..."}</div>
    `;
  } else if (studioTab === "phone") {
    bodyHtml = `
      <div class="studio-grid">
        <button class="option-card" id="act-kdeconnect">
          <h4>Android Sync Hub</h4>
          <p>Sync calls, notifications, SMS, clipboard & instant Wi-Fi file sharing with your Android phone.</p>
        </button>
        <button class="option-card" id="act-bt">
          <h4>Bluetooth Devices</h4>
          <p>Pair earbuds, phones, speakers & wireless controllers.</p>
        </button>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="section-label">System Controls & Atomic Updates</div>
      <div class="chip-row">
        <button class="chip active" id="act-update">Check & Install OS Update</button>
        <button class="chip" id="act-reload">Reload Silk UI</button>
        <button class="chip" id="act-reboot">Restart PC</button>
        <button class="chip" id="act-off">Power Off</button>
      </div>
      <div class="log-box" id="studio-log">${updateLogs.join("\n") || "Ready - click Check & Install OS Update anytime."}</div>
    `;
  }

  root.innerHTML = `
    <div class="overlay-backdrop" id="backdrop">
      <div class="modal" onclick="event.stopPropagation()">
        <div class="modal-head">
          <div><div class="modal-title">moring.in Silk Studio</div><div class="modal-sub">Pure HTML/CSS/JS control center - customize everything in 1 click</div></div>
          <button class="close-btn" id="ov-close">&times;</button>
        </div>
        <div class="tab-bar">
          <button class="tab-btn ${studioTab === "looks" ? "active" : ""}" data-tab="looks">Looks & Layouts</button>
          <button class="tab-btn ${studioTab === "apps" ? "active" : ""}" data-tab="apps">Windows & Display</button>
          <button class="tab-btn ${studioTab === "phone" ? "active" : ""}" data-tab="phone">Phone Sync</button>
          <button class="tab-btn ${studioTab === "system" ? "active" : ""}" data-tab="system">System & Updates</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    </div>
  `;

  document.getElementById("backdrop").onclick = () => send({ action: "overlay", mode: "close" });
  document.getElementById("ov-close").onclick = () => send({ action: "overlay", mode: "close" });
  root.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { studioTab = b.dataset.tab; renderOverlay(); }));
  root.querySelectorAll("[data-layout]").forEach((b) => (b.onclick = () => send({ action: "setState", state: { layout: b.dataset.layout } })));
  root.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => send({ action: "setState", state: { mode: b.dataset.mode } })));
  root.querySelectorAll("[data-perf]").forEach((b) => (b.onclick = () => send({ action: "setState", state: { perf: b.dataset.perf } })));
  root.querySelectorAll("[data-accent]").forEach((b) => (b.onclick = () => send({ action: "setState", state: { accent: b.dataset.accent } })));
  root.querySelectorAll("[data-wall]").forEach((b) => (b.onclick = () => send({ action: "setState", state: { wallpaper: b.dataset.wall } })));
  root.querySelectorAll("[data-widget]").forEach((b) => (b.onclick = () => {
    const next = Object.assign({}, state.widgets);
    next[b.dataset.widget] = !next[b.dataset.widget];
    send({ action: "setState", state: { widgets: next } });
  }));
  root.querySelectorAll("[data-res]").forEach((b) => (b.onclick = () => send({ action: "resolution", value: b.dataset.res })));

  const byId = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  byId("act-bottles", () => { updateLogs = []; send({ action: "bottles" }); });
  byId("act-gemini", () => send({ action: "launch", cmd: ["chromium-browser", "--app=https://gemini.google.com"] }));
  byId("act-kdeconnect", () => send({ action: "launch", cmd: ["kdeconnect-app"] }));
  byId("act-bt", () => send({ action: "launch", cmd: ["blueman-manager"] }));
  byId("act-update", () => { updateLogs = []; send({ action: "updateOS" }); });
  byId("act-reload", () => send({ action: "reload" }));
  byId("act-reboot", () => send({ action: "power", kind: "reboot" }));
  byId("act-off", () => send({ action: "power", kind: "poweroff" }));
}

function render() {
  applyThemeAttrs();
  if (SURFACE === "desktop") renderDesktop();
  else if (SURFACE === "bar") renderBar();
  else if (SURFACE === "dock") renderDock();
  else if (SURFACE === "overlay") renderOverlay();
}

window.onSilkState = (next) => { state = next; render(); };
window.onOverlayMode = (mode) => { overlayMode = mode; render(); };
window.onSilkStats = (s) => {
  stats = s;
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt("s-ram", `${s.ramUsed} / ${s.ramTotal} MB`);
  setTxt("s-cpu", `${s.cpu}%`);
  setTxt("btn-ram", `${s.ramUsed} MB`);
  setTxt("btn-wifi", s.wifi);
  const mr = document.getElementById("m-ram"); if (mr) mr.style.width = `${s.ramPct}%`;
  const mc = document.getElementById("m-cpu"); if (mc) mc.style.width = `${s.cpu}%`;
};
window.onSilkLog = (line) => {
  if (line === "__DONE_OK__") updateLogs.push("Done! Update ready - click Restart PC.");
  else updateLogs.push(line);
  const box = document.getElementById("studio-log");
  if (box) { box.textContent = updateLogs.join("\n"); box.scrollTop = box.scrollHeight; }
};

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && SURFACE === "overlay") send({ action: "overlay", mode: "close" });
});

setInterval(() => {
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt("d-time", nowTime());
  setTxt("d-date", nowDate());
  setTxt("b-clock", shortClock());
  setTxt("d-bar-clock", shortClock());
}, 1000);

render();