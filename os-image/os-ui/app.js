(function () {
  const bridge = window.MoringBridge;
  let state = bridge.getState();
  let stats = bridge.getLiveStats();

  let windows = [];
  let topZ = 20;
  let focusedWinId = null;
  let quickOpen = false;
  let calOpen = false;
  let launcherOpen = false;
  let launcherQuery = "";
  let locked = false;

  const ICONS = {
    brand: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="11" height="11" rx="3.5" fill="#8b5cf6"/><circle cx="23" cy="8.5" r="5.5" fill="#ec4899"/><circle cx="8.5" cy="23" r="5.5" fill="#38bdf8"/><rect x="18" y="18" width="11" height="11" rx="3.5" fill="#6366f1"/></svg>`,
    browser: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#2563eb"/><circle cx="16" cy="16" r="7.5" fill="#60a5fa"/><circle cx="16" cy="16" r="3.8" fill="#ffffff"/></svg>`,
    files: `<svg viewBox="0 0 32 32" fill="none"><path d="M4 9a3 3 0 013-3h6.5l3 3H25a3 3 0 013 3v11a3 3 0 01-3 3H7a3 3 0 01-3-3V9z" fill="#38bdf8"/><rect x="4" y="12" width="24" height="14" rx="3" fill="#0284c7"/></svg>`,
    studio: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="8" fill="#8b5cf6"/><path d="M10 12h12M10 16h12M10 20h7" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/><circle cx="20.5" cy="20" r="2.2" fill="#ffffff"/></svg>`,
    phone: `<svg viewBox="0 0 32 32" fill="none"><rect x="8.5" y="3" width="15" height="26" rx="4" fill="#10b981"/><rect x="10.5" y="6.5" width="11" height="17" rx="1.5" fill="#064e3b"/><circle cx="16" cy="26.2" r="1.3" fill="#a7f3d0"/></svg>`,
    gemini: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="8" fill="#18152b" stroke="#a855f7" stroke-width="1.5"/><path d="M16 7l2.5 6.5L25 16l-6.5 2.5L16 25l-2.5-6.5L7 16l6.5-2.5L16 7z" fill="#c084fc"/></svg>`,
    windows: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="4" width="10.5" height="10.5" rx="2.5" fill="#38bdf8"/><rect x="17.5" y="4" width="10.5" height="10.5" rx="2.5" fill="#60a5fa"/><rect x="4" y="17.5" width="10.5" height="10.5" rx="2.5" fill="#818cf8"/><rect x="17.5" y="17.5" width="10.5" height="10.5" rx="2.5" fill="#a78bfa"/></svg>`,
    store: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="9" width="24" height="19" rx="5" fill="#f59e0b"/><path d="M11 11V8a5 5 0 0110 0v3" stroke="#fef3c7" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.2" fill="currentColor"/><circle cx="15" cy="17" r="2.2" fill="currentColor"/></svg>`
  };

  const CORE_APPS = [
    { id: "browser", name: "Browser", icon: ICONS.browser, w: 780, h: 490 },
    { id: "files", name: "Silk Files", icon: ICONS.files, w: 760, h: 480 },
    { id: "studio", name: "Silk Studio", icon: ICONS.studio, w: 820, h: 520 },
    { id: "store", name: "Silk Store", icon: ICONS.store, w: 780, h: 500 },
    { id: "phone", name: "Android Sync", icon: ICONS.phone, w: 700, h: 460 },
    { id: "windows", name: "Windows Apps", icon: ICONS.windows, w: 720, h: 450 },
    { id: "gemini", name: "Gemini", icon: ICONS.gemini, w: 660, h: 440 }
  ];

  function getAllApps() {
    const extras = (state.installedStoreApps || []).map((id) => {
      const s = window.SilkAppsUI.STORE_CATALOG.find((x) => x.id === id);
      if (!s) return null;
      return {
        id: s.id,
        name: s.name,
        w: 620,
        h: 420,
        icon: `<svg viewBox="0 0 32 32"><rect x="3" y="3" width="26" height="26" rx="8" fill="${s.color}"/><text x="16" y="21" text-anchor="middle" fill="#fff" font-size="11" font-weight="700" font-family="sans-serif">${s.short}</text></svg>`
      };
    }).filter(Boolean);
    return CORE_APPS.concat(extras);
  }

  function toast(text) {
    const stack = document.getElementById("toast-stack");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = text;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  function notify(title, body) {
    const list = (state.notifications || []).slice();
    list.unshift({ id: "n" + Date.now(), title, body, time: "Just now" });
    updateState({ notifications: list.slice(0, 8) });
  }

  function updateState(patch) {
    state = bridge.setState(patch);
    renderAll();
  }

  const fmtTime = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const fmtDate = () => new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
  const fmtBarClock = () => `${new Date().toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}  |  ${fmtTime()}`;

  const appCtx = {
    getState: () => state,
    updateState,
    toast,
    notify,
    lockScreen: () => { locked = true; closePopovers(); renderLockScreen(); },
    toggleFullscreen: () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      else document.exitFullscreen().catch(() => {});
    },
    resetDefaults: () => {
      state = bridge.resetState();
      renderAll();
      toast("Reset to Silk defaults");
    }
  };

  /* --- Window Manager --- */
  function openApp(appId) {
    launcherOpen = false;
    closePopovers();
    renderLauncher();

    const app = getAllApps().find((a) => a.id === appId);
    if (!app) return;

    if (appId !== "studio" && bridge.launchNative(appId)) {
      toast(`Opening ${app.name}...`);
      return;
    }

    const existing = windows.find((w) => w.appId === appId);
    if (existing) {
      if (existing.minimized) {
        existing.minimized = false;
        focusWin(existing.id);
      } else if (focusedWinId === existing.id) {
        existing.minimized = true;
        focusedWinId = null;
      } else {
        focusWin(existing.id);
      }
      renderWindows();
      renderDock();
      renderTopBar();
      return;
    }

    const offset = (windows.length % 5) * 28;
    const width = Math.min(app.w, window.innerWidth - 60);
    const height = Math.min(app.h, window.innerHeight - 130);
    const win = {
      id: "w-" + Date.now() + "-" + appId,
      appId: app.id,
      title: app.name,
      icon: app.icon,
      x: Math.max(24, Math.round((window.innerWidth - width) / 2) + offset - 30),
      y: Math.max(48, Math.round((window.innerHeight - height) / 2) + offset - 40),
      w: width,
      h: height,
      z: ++topZ,
      minimized: false,
      maximized: false
    };
    windows.push(win);
    focusedWinId = win.id;
    renderWindows();
    renderDock();
    renderTopBar();
  }

  function focusWin(id) {
    const w = windows.find((x) => x.id === id);
    if (!w) return;
    w.z = ++topZ;
    w.minimized = false;
    focusedWinId = id;
    renderWindows();
    renderDock();
    renderTopBar();
  }

  function closeWin(id) {
    windows = windows.filter((w) => w.id !== id);
    if (focusedWinId === id) {
      const top = windows.filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0];
      focusedWinId = top ? top.id : null;
    }
    renderWindows();
    renderDock();
    renderTopBar();
  }

  function renderWindows() {
    const layer = document.getElementById("windows-layer");
    layer.innerHTML = "";

    windows.forEach((w) => {
      if (w.minimized) return;
      const el = document.createElement("section");
      el.className = "silk-win" + (focusedWinId === w.id ? " focused" : "") + (w.maximized ? " maximized" : "");
      el.style.left = w.x + "px";
      el.style.top = w.y + "px";
      el.style.width = w.w + "px";
      el.style.height = w.h + "px";
      el.style.zIndex = w.z;

      el.innerHTML = `
        <div class="win-bar" data-drag="${w.id}">
          <div class="win-title-wrap">${w.icon}<span>${w.title}</span></div>
          <div class="win-controls">
            <button class="win-ctrl" data-min="${w.id}" title="Minimize">&#8211;</button>
            <button class="win-ctrl" data-max="${w.id}" title="Maximize">&#9633;</button>
            <button class="win-ctrl close" data-close="${w.id}" title="Close">&times;</button>
          </div>
        </div>
        <div class="win-body"></div>
      `;

      el.addEventListener("pointerdown", () => {
        if (focusedWinId !== w.id) focusWin(w.id);
      });

      const bar = el.querySelector("[data-drag]");
      bar.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button") || w.maximized) return;
        const startX = e.clientX - w.x;
        const startY = e.clientY - w.y;
        const onMove = (ev) => {
          w.x = Math.max(-w.w + 120, Math.min(window.innerWidth - 120, ev.clientX - startX));
          w.y = Math.max(state.layout === "float" || state.layout === "side" ? 36 : 0, Math.min(window.innerHeight - 60, ev.clientY - startY));
          el.style.left = w.x + "px";
          el.style.top = w.y + "px";
        };
        const onUp = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });

      bar.addEventListener("dblclick", (e) => {
        if (e.target.closest("button")) return;
        w.maximized = !w.maximized;
        renderWindows();
      });

      el.querySelector("[data-min]").onclick = (e) => { e.stopPropagation(); w.minimized = true; focusedWinId = null; renderWindows(); renderDock(); renderTopBar(); };
      el.querySelector("[data-max]").onclick = (e) => { e.stopPropagation(); w.maximized = !w.maximized; renderWindows(); };
      el.querySelector("[data-close]").onclick = (e) => { e.stopPropagation(); closeWin(w.id); };

      const body = el.querySelector(".win-body");
      window.SilkAppsUI.render(w.appId, body, appCtx);
      layer.appendChild(el);
    });
  }

  /* --- Root Attributes & Desktop --- */
  function applyRootAttrs() {
    document.body.dataset.layout = state.layout;
    document.body.dataset.mode = state.mode;
    document.body.dataset.perf = state.perf;
    document.body.dataset.wallpaper = state.wallpaper;
    const r = document.documentElement.style;
    r.setProperty("--accent", state.accent);
    r.setProperty("--dock-size", (state.dockSize || 46) + "px");
    r.setProperty("--radius", (state.radius || 18) + "px");
    r.setProperty("--glass-alpha", ((state.glassAlpha || 72) / 100).toFixed(2));
    r.setProperty("--brightness", (Math.max(45, state.brightness) / 100).toFixed(2));

    const desk = document.getElementById("desktop-layer");
    if (state.customWallpaper) desk.style.backgroundImage = `url("${state.customWallpaper}")`;
    else desk.style.backgroundImage = "";
  }

  function renderDesktop() {
    const el = document.getElementById("desktop-layer");
    const w = state.widgets;
    el.innerHTML = `
      <div class="widget-panel">
        ${w.clock ? `
          <div class="glass-card">
            <div class="clock-readout" id="w-time">${fmtTime()}</div>
            <div class="date-readout" id="w-date">${fmtDate()}</div>
            <div class="badge-row">
              <span class="badge">moring.in Silk v2</span>
              <span class="badge ok">${state.perf === "feather" ? "Feather" : "Silk Glass"}</span>
            </div>
          </div>` : ""}
        ${w.stats ? `
          <div class="glass-card">
            <div class="metric-head"><span>Memory</span><strong id="w-ram">${stats.ramUsed} / ${stats.ramTotal} MB</strong></div>
            <div class="metric-track"><div class="metric-fill" id="w-ram-bar" style="width:${stats.ramPct}%"></div></div>
            <div class="metric-head"><span>Processor</span><strong id="w-cpu">${stats.cpu}%</strong></div>
            <div class="metric-track" style="margin-bottom:0"><div class="metric-fill" id="w-cpu-bar" style="width:${stats.cpu}%"></div></div>
          </div>` : ""}
        ${w.notes ? `
          <div class="glass-card">
            <div class="metric-head"><strong>Quick Notes</strong><span>Auto-saved</span></div>
            <textarea class="notes-box" id="w-note">${state.noteText || ""}</textarea>
          </div>` : ""}
      </div>
      <div class="brand-stamp">moring.in OS  |  Silk Shell v2</div>
    `;
    const note = document.getElementById("w-note");
    if (note) note.addEventListener("input", (e) => { state = bridge.setState({ noteText: e.target.value }); });
  }

  /* --- Top Bar & Dock --- */
  function renderTopBar() {
    const el = document.getElementById("topbar-layer");
    const activeWin = windows.find((w) => w.id === focusedWinId && !w.minimized);
    const hasNotif = (state.notifications || []).length > 0;
    el.innerHTML = `
      <div class="bar-group">
        <button class="bar-btn" id="bar-apps">${ICONS.brand}<strong>moring.in</strong></button>
        ${activeWin ? `<span class="bar-active-app">${activeWin.title}</span>` : ""}
      </div>
      <div class="bar-clock" id="bar-clock">
        <span id="bar-clock-txt">${fmtBarClock()}</span>
        ${hasNotif ? `<span class="notif-dot"></span>` : ""}
      </div>
      <div class="bar-group">
        <button class="bar-btn" id="bar-quick">${ICONS.sliders}<span>${state.wifi ? "Wi-Fi" : "Offline"}</span><span>${stats.battery}</span></button>
        <button class="bar-btn pill-accent" id="bar-studio">Silk Studio</button>
      </div>
    `;
    document.getElementById("bar-apps").onclick = (e) => { e.stopPropagation(); launcherOpen = !launcherOpen; closePopovers(); renderLauncher(); };
    document.getElementById("bar-studio").onclick = () => openApp("studio");
    document.getElementById("bar-quick").onclick = (e) => { e.stopPropagation(); calOpen = false; quickOpen = !quickOpen; renderPopovers(); };
    document.getElementById("bar-clock").onclick = (e) => { e.stopPropagation(); quickOpen = false; calOpen = !calOpen; renderPopovers(); };
  }

  function renderDock() {
    const el = document.getElementById("dock-layer");
    const apps = getAllApps();
    const isClassic = state.layout === "classic";

    el.innerHTML = `
      <div class="dock-bar">
        ${isClassic ? `<button class="bar-btn" id="c-apps">${ICONS.brand}<strong>moring.in</strong></button>` : ""}
        <div class="dock-items">
          ${!isClassic ? `<button class="dock-btn" data-tip="Apps (Alt+Space)" id="d-apps">${ICONS.brand}</button><div class="dock-divider"></div>` : ""}
          ${apps.map((a) => {
            const win = windows.find((w) => w.appId === a.id);
            const cls = win ? (focusedWinId === win.id && !win.minimized ? " running focused" : " running") : "";
            return `<button class="dock-btn${cls}" data-tip="${a.name}" data-app="${a.id}">${a.icon}${win ? `<span class="dock-indicator"></span>` : ""}</button>`;
          }).join("")}
        </div>
        ${isClassic ? `
          <div class="bar-group">
            <span class="bar-clock" id="c-clock">${fmtBarClock()}</span>
            <button class="bar-btn" id="c-quick">${ICONS.sliders}</button>
            <button class="bar-btn pill-accent" id="c-studio">Silk Studio</button>
          </div>` : ""}
      </div>
    `;

    const appsBtn = document.getElementById("d-apps") || document.getElementById("c-apps");
    if (appsBtn) appsBtn.onclick = (e) => { e.stopPropagation(); launcherOpen = !launcherOpen; closePopovers(); renderLauncher(); };
    const cStudio = document.getElementById("c-studio");
    if (cStudio) cStudio.onclick = () => openApp("studio");
    const cQuick = document.getElementById("c-quick");
    if (cQuick) cQuick.onclick = (e) => { e.stopPropagation(); calOpen = false; quickOpen = !quickOpen; renderPopovers(); };
    const cClock = document.getElementById("c-clock");
    if (cClock) cClock.onclick = (e) => { e.stopPropagation(); quickOpen = false; calOpen = !calOpen; renderPopovers(); };

    el.querySelectorAll("[data-app]").forEach((btn) => (btn.onclick = () => openApp(btn.dataset.app)));
  }

  /* --- Popovers (Quick Panel + Calendar/Notifications) --- */
  function closePopovers() {
    quickOpen = false;
    calOpen = false;
    hideContextMenu();
    renderPopovers();
  }

  function renderPopovers() {
    const qp = document.getElementById("quick-panel");
    if (!quickOpen) qp.classList.add("hidden");
    else {
      qp.classList.remove("hidden");
      qp.innerHTML = `
        <div class="qp-grid">
          <button class="qp-tile ${state.wifi ? "active" : ""}" id="qp-wifi">Wi-Fi<span>${state.wifi ? "Connected" : "Off"}</span></button>
          <button class="qp-tile ${state.bluetooth ? "active" : ""}" id="qp-bt">Bluetooth<span>${state.bluetooth ? "Ready" : "Off"}</span></button>
          <button class="qp-tile ${state.mode === "light" ? "active" : ""}" id="qp-mode">Theme<span>${state.mode === "dark" ? "Silk Dark" : "Silk Light"}</span></button>
          <button class="qp-tile ${state.perf === "feather" ? "active" : ""}" id="qp-perf">Speed<span>${state.perf === "feather" ? "Feather" : "Silk Glass"}</span></button>
        </div>
        <div class="slider-row">
          <label><span>Sound</span><span>${state.volume}%</span></label>
          <input type="range" min="0" max="100" value="${state.volume}" id="qp-vol" />
        </div>
        <div class="slider-row">
          <label><span>Brightness</span><span>${state.brightness}%</span></label>
          <input type="range" min="50" max="100" value="${state.brightness}" id="qp-bri" />
        </div>
        <div class="qp-foot">
          <button id="qp-fs">Full Screen</button>
          <button id="qp-lock">Lock</button>
          <button id="qp-studio">Studio</button>
        </div>
      `;
      document.getElementById("qp-wifi").onclick = () => updateState({ wifi: !state.wifi });
      document.getElementById("qp-bt").onclick = () => updateState({ bluetooth: !state.bluetooth });
      document.getElementById("qp-mode").onclick = () => updateState({ mode: state.mode === "dark" ? "light" : "dark" });
      document.getElementById("qp-perf").onclick = () => updateState({ perf: state.perf === "glass" ? "feather" : "glass" });
      document.getElementById("qp-vol").oninput = (e) => { state = bridge.setState({ volume: Number(e.target.value) }); renderPopovers(); };
      document.getElementById("qp-bri").oninput = (e) => { state = bridge.setState({ brightness: Number(e.target.value) }); applyRootAttrs(); };
      document.getElementById("qp-fs").onclick = () => { appCtx.toggleFullscreen(); closePopovers(); };
      document.getElementById("qp-lock").onclick = () => appCtx.lockScreen();
      document.getElementById("qp-studio").onclick = () => openApp("studio");
    }

    const cp = document.getElementById("calendar-panel");
    if (!calOpen) cp.classList.add("hidden");
    else {
      cp.classList.remove("hidden");
      const now = new Date();
      const monthName = now.toLocaleDateString([], { month: "long", year: "numeric" });
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      let cells = ["Su","Mo","Tu","We","Th","Fr","Sa"].map((d) => `<div class="cal-dow">${d}</div>`).join("");
      for (let i = 0; i < firstDay; i++) cells += `<div></div>`;
      for (let d = 1; d <= daysInMonth; d++) cells += `<div class="cal-day ${d === now.getDate() ? "today" : ""}">${d}</div>`;

      const notifs = state.notifications || [];
      cp.innerHTML = `
        <div class="cal-head"><h4>${monthName}</h4><span style="font-size:12px;color:var(--text-muted)">${fmtTime()}</span></div>
        <div class="cal-grid">${cells}</div>
        <div class="notif-head"><span>Notifications (${notifs.length})</span><button class="notif-clear" id="n-clear">Clear all</button></div>
        ${notifs.length ? notifs.map((n) => `<div class="notif-item"><strong>${n.title}</strong><small>${n.body} - ${n.time}</small></div>`).join("") : `<p style="font-size:12px;color:var(--text-muted)">All caught up.</p>`}
      `;
      document.getElementById("n-clear").onclick = () => updateState({ notifications: [] });
    }
  }

  /* --- Launcher & Lock Screen & Context Menu --- */
  function renderLauncher() {
    const layer = document.getElementById("launcher-layer");
    if (!launcherOpen) { layer.classList.add("hidden"); layer.innerHTML = ""; return; }
    layer.classList.remove("hidden");
    const list = getAllApps().filter((a) => a.name.toLowerCase().includes(launcherQuery.toLowerCase()));
    layer.innerHTML = `
      <div class="launcher-box" onclick="event.stopPropagation()">
        <input class="text-input" id="l-search" placeholder="Search moring.in apps..." value="${launcherQuery}" />
        <div class="launcher-grid">
          ${list.map((a) => `<button class="app-tile" data-lapp="${a.id}">${a.icon}<span>${a.name}</span></button>`).join("")}
        </div>
      </div>
    `;
    const inp = document.getElementById("l-search");
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
    inp.oninput = (e) => { launcherQuery = e.target.value; renderLauncher(); };
    layer.querySelectorAll("[data-lapp]").forEach((b) => (b.onclick = () => openApp(b.dataset.lapp)));
  }

  function renderLockScreen() {
    const el = document.getElementById("lock-screen");
    if (!locked) { el.classList.add("hidden"); return; }
    el.classList.remove("hidden");
    el.innerHTML = `
      <div class="lock-time" id="lk-time">${fmtTime()}</div>
      <div class="lock-date" id="lk-date">${fmtDate()}</div>
      <div class="lock-avatar">M</div>
      <div style="font-size:15px;font-weight:600">moring</div>
      <button class="unlock-btn" id="lk-unlock">Unlock Silk Desktop</button>
    `;
    document.getElementById("lk-unlock").onclick = () => { locked = false; renderLockScreen(); };
  }

  function showContextMenu(x, y) {
    const m = document.getElementById("context-menu");
    m.innerHTML = `
      <button class="ctx-item" id="ctx-studio">Open Silk Studio</button>
      <button class="ctx-item" id="ctx-files">Open Silk Files</button>
      <button class="ctx-item" id="ctx-store">Open Silk Store</button>
      <div class="ctx-sep"></div>
      <button class="ctx-item" id="ctx-layout">Switch Layout</button>
      <button class="ctx-item" id="ctx-mode">Toggle Dark / Light</button>
      <button class="ctx-item" id="ctx-lock">Lock Screen</button>
    `;
    m.style.left = Math.min(x, window.innerWidth - 210) + "px";
    m.style.top = Math.min(y, window.innerHeight - 230) + "px";
    m.classList.remove("hidden");

    document.getElementById("ctx-studio").onclick = () => openApp("studio");
    document.getElementById("ctx-files").onclick = () => openApp("files");
    document.getElementById("ctx-store").onclick = () => openApp("store");
    document.getElementById("ctx-layout").onclick = () => {
      const ids = ["float", "classic", "side", "focus"];
      const next = ids[(ids.indexOf(state.layout) + 1) % ids.length];
      updateState({ layout: next });
      toast("Layout: " + next);
      hideContextMenu();
    };
    document.getElementById("ctx-mode").onclick = () => { updateState({ mode: state.mode === "dark" ? "light" : "dark" }); hideContextMenu(); };
    document.getElementById("ctx-lock").onclick = () => appCtx.lockScreen();
  }

  function hideContextMenu() { document.getElementById("context-menu").classList.add("hidden"); }

  function renderAll() {
    applyRootAttrs();
    renderDesktop();
    renderTopBar();
    renderDock();
    renderWindows();
    renderPopovers();
    renderLauncher();
    renderLockScreen();
  }

  document.getElementById("launcher-layer").onclick = () => { launcherOpen = false; renderLauncher(); };
  document.getElementById("desktop-layer").addEventListener("contextmenu", (e) => {
    e.preventDefault();
    closePopovers();
    showContextMenu(e.clientX, e.clientY);
  });
  window.addEventListener("click", () => closePopovers());
  document.getElementById("quick-panel").addEventListener("click", (e) => e.stopPropagation());
  document.getElementById("calendar-panel").addEventListener("click", (e) => e.stopPropagation());
  document.getElementById("context-menu").addEventListener("click", (e) => e.stopPropagation());

  window.addEventListener("keydown", (e) => {
    if (locked && e.key === "Enter") { locked = false; renderLockScreen(); return; }
    if (e.key === "Escape") { launcherOpen = false; closePopovers(); renderLauncher(); }
    if (e.altKey && e.code === "Space") { e.preventDefault(); launcherOpen = !launcherOpen; closePopovers(); renderLauncher(); }
    if (e.altKey && e.key.toLowerCase() === "l") { e.preventDefault(); appCtx.lockScreen(); }
  });

  setInterval(() => {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set("w-time", fmtTime());
    set("w-date", fmtDate());
    set("bar-clock-txt", fmtBarClock());
    set("c-clock", fmtBarClock());
    set("lk-time", fmtTime());
    set("lk-date", fmtDate());
  }, 1000);

  setInterval(() => {
    stats = bridge.getLiveStats();
    const ram = document.getElementById("w-ram");
    const cpu = document.getElementById("w-cpu");
    const rb = document.getElementById("w-ram-bar");
    const cb = document.getElementById("w-cpu-bar");
    if (ram) ram.textContent = `${stats.ramUsed} / ${stats.ramTotal} MB`;
    if (cpu) cpu.textContent = `${stats.cpu}%`;
    if (rb) rb.style.width = `${stats.ramPct}%`;
    if (cb) cb.style.width = `${stats.cpu}%`;
  }, 2500);

  renderAll();
})();