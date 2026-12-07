(function () {
  const bridge = window.MoringBridge;
  let state = bridge.getState();

  let wins = [];
  let topZ = 30;
  let activeWinId = null;

  let ctrlOpen = false;
  let calOpen = false;
  let spotOpen = false;
  let spotQuery = "";
  let spotIdx = 0;
  let swOpen = false;
  let swIdx = 0;
  let locked = false;
  let calDate = new Date();
  let batteryInfo = { level: 88, charging: false };

  // Pomodoro Focus Session State
  let pomo = { total: 25 * 60, remaining: 25 * 60, running: false, active: false };

  const STUDENT_APPS = [
    { id: "chrome",   name: "Chrome",        w: 760, h: 480 },
    { id: "study",    name: "Study & Streak",w: 760, h: 500 },
    { id: "gemini",   name: "Gemini AI",     w: 640, h: 450 },
    { id: "files",    name: "Files & PDFs",  w: 680, h: 450 },
    { id: "whatsapp", name: "WhatsApp",      w: 620, h: 420 },
    { id: "settings", name: "Settings",      w: 620, h: 520 }
  ];

  // 1-Second Boot Splash Fade-Out
  setTimeout(() => {
    const sp = document.getElementById("boot-splash");
    if (sp) sp.classList.add("done");
  }, 950);

  // Silky 60fps Cursor Line-Reveal Torch
  let torchPending = false, lastMx = -500, lastMy = -500;
  window.addEventListener("pointermove", (e) => {
    lastMx = e.clientX; lastMy = e.clientY;
    if (!torchPending) {
      torchPending = true;
      requestAnimationFrame(() => {
        document.documentElement.style.setProperty("--mx", lastMx + "px");
        document.documentElement.style.setProperty("--my", lastMy + "px");
        torchPending = false;
      });
    }
  });

  function spawnShockwave(x, y) {
    const ring = document.createElement("div");
    ring.className = "shockwave-ring";
    ring.style.left = x + "px";
    ring.style.top = y + "px";
    document.getElementById("fx-layer").appendChild(ring);
    setTimeout(() => ring.remove(), 580);
  }

  if (navigator.getBattery) {
    navigator.getBattery().then((bat) => {
      const sync = () => {
        batteryInfo = { level: Math.round(bat.level * 100), charging: bat.charging };
        if (!bat.charging || bat.level < 1) state = bridge.setState({ laptopMode: true });
        renderRightChrono();
      };
      sync();
      bat.addEventListener("levelchange", sync);
      bat.addEventListener("chargingchange", sync);
    }).catch(() => {});
  }

  function toast(msg) {
    const el = document.createElement("div");
    el.className = "toast"; el.textContent = msg;
    document.getElementById("toast-layer").appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  function notify(title, body) {
    const list = (state.notifications || []).slice();
    list.unshift({ id: "nf" + Date.now(), title, body, time: "Just now" });
    state = bridge.setState({ notifications: list.slice(0, 8) });
    if (calOpen) renderCalPanel();
  }

  function saveSilent(patch) { state = bridge.setState(patch); }

  function updateState(patch, rebuildWins) {
    state = bridge.setState(patch);
    applyVisuals();
    renderTopBar();
    renderLeftDock();
    renderRightChrono();
    renderControlPanel();
    renderCalPanel();
    if (rebuildWins) renderWindows();
  }

  function applyVisuals() {
    document.body.dataset.theme = state.theme;
    document.body.dataset.perf = state.perf;
    document.body.dataset.autohide = state.dockAutoHide ? "true" : "false";
    document.documentElement.style.setProperty("--brightness", (Math.max(45, state.brightness) / 100).toFixed(2));
    document.getElementById("eye-tint").classList.toggle("hidden", !state.eyeCare);

    const wall = document.getElementById("wall-layer");
    const base = document.getElementById("wall-base");
    const torch = document.getElementById("wall-torch");
    if (state.customWallpaper) {
      base.innerHTML = "";
      torch.innerHTML = "";
      wall.style.backgroundImage = `url("${state.customWallpaper}")`;
    } else {
      wall.style.backgroundImage = "";
      const wp = window.LineIcons.WALLPAPERS[state.wallIndex || 0];
      const svg = wp ? wp.svg : "";
      base.innerHTML = svg;
      torch.innerHTML = svg;
    }
  }

  function getTimeParts() {
    const now = new Date();
    const rawH = now.getHours();
    const ampm = state.use24h ? "24H" : (rawH >= 12 ? "PM" : "AM");
    const h = state.use24h ? rawH : (rawH % 12 || 12);
    return {
      hm: String(h).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0"),
      sec: String(now.getSeconds()).padStart(2, "0"),
      ampm,
      day: now.toLocaleDateString([], { weekday: "long" }),
      date: now.toLocaleDateString([], { day: "2-digit", month: "long", year: "numeric" }),
      hhmm24: String(rawH).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0")
    };
  }

  function getExamDaysLeft() {
    const target = new Date((state.examDate || "2027-05-15") + "T00:00:00");
    const diff = Math.ceil((target.getTime() - Date.now()) / 86400000);
    return Math.max(0, diff);
  }

  function fmtPomo(sec) {
    return String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
  }

  function togglePomo() {
    pomo.active = true;
    pomo.running = !pomo.running;
    renderRightChrono();
    renderControlPanel();
  }
  function setPomoDuration(mins) {
    pomo = { total: mins * 60, remaining: mins * 60, running: false, active: true };
    renderRightChrono();
    renderControlPanel();
  }
  function resetPomo() {
    pomo.remaining = pomo.total;
    pomo.running = false;
    pomo.active = false;
    renderRightChrono();
    renderControlPanel();
  }

  function toggleTodoById(todoId) {
    const todos = (state.todos || []).map((t) => t.id === todoId ? Object.assign({}, t, { done: !t.done }) : t);
    const allDone = todos.length > 0 && todos.every((t) => t.done);
    const todayKey = new Date().toDateString();
    let streak = state.streakCount;
    let lastDate = state.lastStreakDate;

    if (allDone && lastDate !== todayKey) {
      streak += 1;
      lastDate = todayKey;
      toast("100% tasks complete! Streak: " + streak + " days");
      notify("Daily Streak +1", "Completed all locked tasks for today.");
    }
    updateState({ todos, streakCount: streak, lastStreakDate: lastDate }, false);
  }

  function getActiveMedia() {
    if (window.__MORING_MEDIA__ && window.__MORING_MEDIA__.playing) return window.__MORING_MEDIA__;
    if (window.MinMedia.isPlaying()) {
      const trk = window.MinMedia.TRACKS[(state.trackIdx + 3) % 3];
      return { playing: true, title: trk.title, artist: trk.artist };
    }
    return null;
  }

  function toggleAudio() {
    window.MinMedia.toggle(state.trackIdx, state.volume);
    renderTopBar();
    renderRightChrono();
    renderControlPanel();
  }

  function stepTrack(dir) {
    const len = window.MinMedia.TRACKS.length;
    const next = (state.trackIdx + dir + len) % len;
    saveSilent({ trackIdx: next });
    if (window.MinMedia.isPlaying()) window.MinMedia.start(next, state.volume);
    renderRightChrono();
    renderControlPanel();
  }

  function takeScreenshot() {
    ctrlOpen = false; renderControlPanel(); renderTopBar();
    const fl = document.getElementById("shot-flash");
    fl.classList.add("flash");
    setTimeout(() => fl.classList.remove("flash"), 80);
    notify("Screenshot Saved", "Saved to ~/Pictures/moring-shot.png");
    toast("Screenshot saved");
  }

  window.onMoringMediaUpdate = function (payload) {
    window.__MORING_MEDIA__ = payload || null;
    renderRightChrono();
    renderTopBar();
  };

  const appCtx = {
    getState: () => state,
    getPomo: () => pomo,
    fmtPomo,
    togglePomo,
    setPomoDuration,
    resetPomo,
    toggleTodoById,
    saveSilent,
    updateState,
    openApp,
    toggleAudio,
    stepTrack,
    toast,
    notify,
    resetAll: () => { state = bridge.resetState(); applyVisuals(); renderAll(); toast("Settings reset"); }
  };

  /* --- WIREFRAME MULTI-WINDOW MANAGER --- */
  function openApp(id) {
    ctrlOpen = false; calOpen = false; spotOpen = false;
    renderControlPanel(); renderCalPanel(); renderSpotlight();

    const app = STUDENT_APPS.find((a) => a.id === id);
    if (!app) return;
    if (id !== "settings" && id !== "study" && bridge.launchNative(id)) { toast("Opening " + app.name); return; }

    const ex = wins.find((w) => w.appId === id);
    if (ex) {
      if (ex.minimized) { ex.minimized = false; focusWin(ex.id); }
      else if (activeWinId === ex.id) { ex.minimized = true; activeWinId = null; }
      else focusWin(ex.id);
      renderWindows(); syncDockAndClock();
      return;
    }

    const off = (wins.length % 5) * 28;
    const w = Math.min(app.w, window.innerWidth - 110);
    const h = Math.min(app.h, window.innerHeight - 90);
    const win = {
      id: "w-" + Date.now() + "-" + id,
      appId: app.id, title: app.name,
      x: Math.max(92, Math.round((window.innerWidth - w) / 2) + off - 20),
      y: Math.max(24, Math.round((window.innerHeight - 38 - h) / 2) + off - 24),
      w, h, z: ++topZ, minimized: false, maximized: false
    };
    wins.push(win);
    activeWinId = win.id;
    renderWindows();
    syncDockAndClock();
  }

  function focusWin(id) {
    const w = wins.find((x) => x.id === id);
    if (!w) return;
    w.z = ++topZ; w.minimized = false; activeWinId = id;
    renderWindows();
    syncDockAndClock();
  }

  function closeWin(id) {
    wins = wins.filter((w) => w.id !== id);
    if (activeWinId === id) {
      const top = wins.filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0];
      activeWinId = top ? top.id : null;
    }
    renderWindows();
    syncDockAndClock();
  }

  function syncDockAndClock() {
    renderTopBar();
    renderLeftDock();
    const anyVisible = wins.some((w) => !w.minimized);
    document.getElementById("right-chrono").classList.toggle("dimmed", anyVisible);
  }

  function renderWindows() {
    const layer = document.getElementById("windows-layer");
    layer.innerHTML = "";
    wins.forEach((w) => {
      if (w.minimized) return;
      const el = document.createElement("section");
      el.className = "os-win" + (activeWinId === w.id ? " focused" : "") + (w.maximized ? " maximized" : "");
      el.style.left = w.x + "px"; el.style.top = w.y + "px";
      el.style.width = w.w + "px"; el.style.height = w.h + "px";
      el.style.zIndex = w.z;

      el.innerHTML = `
        <div class="win-head" data-drag>
          <div class="win-id">${window.LineIcons.app(w.appId)}<span>${w.title}</span></div>
          <div class="win-ctrls">
            <button class="wc-btn" data-min title="Minimize">${window.LineIcons.sys.min}</button>
            <button class="wc-btn" data-max title="Maximize">${window.LineIcons.sys.max}</button>
            <button class="wc-btn cls" data-cls title="Close">${window.LineIcons.sys.close}</button>
          </div>
        </div>
        <div class="win-body"></div>
        <div class="win-resize" data-res></div>
      `;

      el.addEventListener("pointerdown", () => { if (activeWinId !== w.id) focusWin(w.id); });
      const hdr = el.querySelector("[data-drag]");
      hdr.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button") || w.maximized) return;
        const sx = e.clientX - w.x, sy = e.clientY - w.y;
        const mv = (ev) => {
          w.x = Math.max(-w.w + 100, Math.min(window.innerWidth - 100, ev.clientX - sx));
          w.y = Math.max(0, Math.min(window.innerHeight - 80, ev.clientY - sy));
          el.style.left = w.x + "px"; el.style.top = w.y + "px";
        };
        const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
        window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
      });
      hdr.addEventListener("dblclick", (e) => { if (!e.target.closest("button")) { w.maximized = !w.maximized; renderWindows(); } });

      el.querySelector("[data-res]").addEventListener("pointerdown", (e) => {
        if (w.maximized) return;
        e.stopPropagation();
        const sx = e.clientX, sy = e.clientY, sw = w.w, sh = w.h;
        const mv = (ev) => {
          w.w = Math.max(360, sw + (ev.clientX - sx));
          w.h = Math.max(250, sh + (ev.clientY - sy));
          el.style.width = w.w + "px"; el.style.height = w.h + "px";
        };
        const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
        window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
      });

      el.querySelector("[data-min]").onclick = (e) => { e.stopPropagation(); w.minimized = true; activeWinId = null; renderWindows(); syncDockAndClock(); };
      el.querySelector("[data-max]").onclick = (e) => { e.stopPropagation(); w.maximized = !w.maximized; renderWindows(); };
      el.querySelector("[data-cls]").onclick = (e) => { e.stopPropagation(); closeWin(w.id); };

      window.StudentApps.render(w.appId, el.querySelector(".win-body"), appCtx);
      layer.appendChild(el);
    });
  }

  /* --- 1. TOP BAR --- */
  function renderTopBar() {
    const bar = document.getElementById("top-bar");
    const active = wins.find((w) => w.id === activeWinId && !w.minimized);
    const playing = Boolean(getActiveMedia());

    bar.innerHTML = `
      <div class="top-left">
        <div class="os-brand" id="os-brand" title="moring.in OS">
          <span class="brand-icon">${window.LineIcons.brand}</span>
          <span class="brand-wordmark">moring<span class="in-accent">.in</span></span>
        </div>
        ${active ? `<span class="active-app-chip">${active.title}</span>` : ""}
      </div>

      <div class="top-right">
        <button class="top-icon-btn" id="tb-spot" title="Search (Alt+Space)">${window.LineIcons.sys.search}</button>
        <button class="ctrl-trigger ${ctrlOpen ? "active" : ""}" id="ctrl-trig">
          ${playing ? `<span class="eq-mini"><i></i><i></i><i></i></span>` : ""}
          ${window.LineIcons.sys.wifi}
          ${window.LineIcons.sys.vol}
          ${window.LineIcons.sys.sliders}
          <span>Control</span>
          <span class="ctrl-dot"></span>
        </button>
      </div>
    `;

    document.getElementById("os-brand").onclick = () => openApp("settings");
    document.getElementById("tb-spot").onclick = (e) => { e.stopPropagation(); toggleSpotlight(); };
    document.getElementById("ctrl-trig").onclick = (e) => {
      e.stopPropagation();
      calOpen = false; renderCalPanel();
      ctrlOpen = !ctrlOpen;
      renderControlPanel();
      document.getElementById("ctrl-trig").classList.toggle("active", ctrlOpen);
    };
  }

  /* --- 2. LEFT LAYERED WAVE ("LAHER") DOCK + SHOCKWAVE CLICK --- */
  function renderLeftDock() {
    const wrap = document.getElementById("left-dock-wrap");
    const mainApps = STUDENT_APPS.filter((a) => a.id !== "settings");
    const setApp = STUDENT_APPS.find((a) => a.id === "settings");

    const btnHtml = (a) => {
      const w = wins.find((x) => x.appId === a.id);
      const cls = w ? (activeWinId === w.id && !w.minimized ? " focused" : "") : "";
      return `<button class="dock-item${cls}" data-app="${a.id}" data-name="${a.name}">${window.LineIcons.app(a.id)}${w ? `<span class="dock-dot"></span>` : ""}</button>`;
    };

    wrap.innerHTML = `
      <div class="dock-layers-stack">
        <div class="wave-dock" id="wave-dock">
          ${mainApps.map(btnHtml).join("")}
          <div class="dock-sep"></div>
          ${btnHtml(setApp)}
        </div>
      </div>
    `;

    const dock = document.getElementById("wave-dock");
    const items = Array.from(dock.querySelectorAll(".dock-item"));

    dock.addEventListener("pointermove", (e) => {
      const mouseY = e.clientY;
      const radius = 145;
      const power = (state.waveStrength || 45) / 100;
      items.forEach((btn) => {
        const rect = btn.getBoundingClientRect();
        const dist = Math.abs(mouseY - (rect.top + rect.height / 2));
        const norm = Math.max(0, 1 - dist / radius);
        const wave = 0.5 * (1 - Math.cos(Math.PI * norm));
        const scale = 1 + wave * power;
        const pushX = wave * (power * 46);
        const padY = wave * (power * 15);
        btn.style.transform = `translateX(${pushX.toFixed(1)}px) scale(${scale.toFixed(3)})`;
        btn.style.marginTop = `${padY.toFixed(1)}px`;
        btn.style.marginBottom = `${padY.toFixed(1)}px`;
      });
    });

    dock.addEventListener("pointerleave", () => {
      items.forEach((btn) => {
        btn.style.transform = "translateX(0px) scale(1)";
        btn.style.marginTop = "0px";
        btn.style.marginBottom = "0px";
      });
      if (state.dockAutoHide) wrap.classList.remove("revealed");
    });

    items.forEach((btn) => {
      btn.onclick = (e) => {
        const r = btn.getBoundingClientRect();
        spawnShockwave(r.left + r.width / 2, r.top + r.height / 2);
        openApp(btn.dataset.app);
      };
    });
  }

  /* --- 3. RIGHT CHRONO + EXAM HAIRLINE + FOCUS LINE + REACTIVE WAVES + GHOST TODO --- */
  function renderRightChrono() {
    const el = document.getElementById("right-chrono");
    const tp = getTimeParts();
    const media = getActiveMedia();
    const daysLeft = getExamDaysLeft();
    const pendingTodos = (state.todos || []).filter((t) => !t.done).slice(0, 2);
    const pomoPct = Math.round(((pomo.total - pomo.remaining) / Math.max(1, pomo.total)) * 100);
    const batPct = (window.__MORING_STATS__ && window.__MORING_STATS__.battery && window.__MORING_STATS__.battery !== "AC")
      ? parseInt(window.__MORING_STATS__.battery, 10)
      : batteryInfo.level;

    el.innerHTML = `
      <div class="exam-hairline" id="rc-exam" title="Click to edit Target Exam">
        ${state.examName || "TARGET EXAM"} // <strong>${daysLeft} DAYS LEFT</strong>
      </div>

      <div class="time-hero">
        <span class="time-hm" id="rc-hm">${tp.hm}</span>
        <div class="time-sec-col">
          <span class="time-sec" id="rc-sec">${tp.sec}</span>
          <span class="time-ampm" id="rc-ap">${tp.ampm}</span>
        </div>
      </div>

      ${pomo.active ? `
        <div class="focus-line-wrap">
          <div class="focus-meta">
            <span>FOCUS ${pomo.running ? "ACTIVE" : "PAUSED"}</span>
            <strong id="rc-pomo">${fmtPomo(pomo.remaining)}</strong>
          </div>
          <div class="focus-track"><div class="focus-fill" id="rc-pomo-bar" style="width:${pomoPct}%"></div></div>
        </div>` : ""}

      <button class="chrono-date-btn" id="rc-cal-btn" title="Calendar &amp; Study Alerts">
        <div class="day-line" id="rc-day">${tp.day}</div>
        <div class="date-line" id="rc-date">${tp.date}</div>
      </button>

      ${media ? `
        <div class="chrono-media-wave" id="rc-media-box">
          <div class="media-wave-info">
            <strong>${media.title}</strong>
            <small>${media.artist}</small>
          </div>
          <div class="media-bars" id="rc-mbars"><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
          <button class="media-wave-btn" id="rc-m-pause" title="Pause">${window.LineIcons.sys.pause}</button>
          <button class="media-wave-btn" id="rc-m-next" title="Next">${window.LineIcons.sys.next}</button>
        </div>` : ""}

      <div class="chrono-pills">
        <button class="mono-pill" id="rc-streak-btn" title="Open Study Planner">
          <span>STREAK ${state.streakCount}D</span>
          <span style="opacity:.55">${state.planLocked ? "LOCKED" : "OPEN"}</span>
        </button>
        ${state.laptopMode ? `
          <div class="mono-pill" style="cursor:default">
            <div class="bat-bar-shell"><div class="bat-bar-fill" style="width:${batPct}%"></div></div>
            <span>${batPct}%${batteryInfo.charging ? " CHG" : ""}</span>
          </div>` : ""}
      </div>

      ${state.showGhostTodo && pendingTodos.length ? `
        <div class="ghost-todos">
          ${pendingTodos.map((t) => `
            <button class="ghost-item" data-gtodo="${t.id}" title="Click to mark complete">
              <span>${t.text}</span>
              <span class="ghost-box"></span>
            </button>
          `).join("")}
        </div>` : ""}
    `;

    document.getElementById("rc-exam").onclick = () => openApp("study");
    document.getElementById("rc-cal-btn").onclick = (e) => {
      e.stopPropagation();
      ctrlOpen = false; renderControlPanel(); renderTopBar();
      calOpen = !calOpen;
      renderCalPanel();
    };
    document.getElementById("rc-streak-btn").onclick = () => openApp("study");

    // Ghost Todo Direct Tick from Desktop
    el.querySelectorAll("[data-gtodo]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const r = btn.getBoundingClientRect();
        spawnShockwave(r.right - 8, r.top + r.height / 2);
        toggleTodoById(btn.dataset.gtodo);
      };
    });

    // Cursor-Reactive Media Bars
    const mbox = document.getElementById("rc-media-box");
    if (mbox) {
      const bars = Array.from(mbox.querySelectorAll("#rc-mbars span"));
      mbox.addEventListener("pointermove", (e) => {
        bars.forEach((b) => {
          const r = b.getBoundingClientRect();
          const dist = Math.abs(e.clientX - (r.left + r.width / 2));
          const boost = Math.max(0, 1 - dist / 46);
          b.style.transform = `scaleY(${(1 + boost * 0.65).toFixed(2)})`;
        });
      });
      mbox.addEventListener("pointerleave", () => bars.forEach((b) => (b.style.transform = "scaleY(1)")));
    }

    const mp = document.getElementById("rc-m-pause");
    if (mp) mp.onclick = (e) => { e.stopPropagation(); toggleAudio(); };
    const mn = document.getElementById("rc-m-next");
    if (mn) mn.onclick = (e) => { e.stopPropagation(); stepTrack(1); };
  }

  function renderCalPanel() {
    const el = document.getElementById("cal-panel");
    if (!calOpen) { el.classList.add("hidden"); return; }
    el.classList.remove("hidden");

    const y = calDate.getFullYear(), m = calDate.getMonth(), today = new Date();
    const first = new Date(y, m, 1).getDay(), total = new Date(y, m + 1, 0).getDate();
    let cells = ["S","M","T","W","T","F","S"].map((d) => `<div class="cal-dow">${d}</div>`).join("");
    for (let i = 0; i < first; i++) cells += `<div></div>`;
    for (let d = 1; d <= total; d++) {
      const isT = d === today.getDate() && m === today.getMonth() && y === today.getFullYear();
      cells += `<div class="cal-day ${isT ? "today" : ""}">${d}</div>`;
    }
    const notifs = state.notifications || [];
    el.innerHTML = `
      <div class="row" style="justify-content:space-between">
        <strong>${calDate.toLocaleDateString([], { month: "long", year: "numeric" })}</strong>
        <div class="row">
          <button class="mono-btn" style="height:24px;padding:0 8px" id="cp-prev">&lt;</button>
          <button class="mono-btn" style="height:24px;padding:0 8px" id="cp-next">&gt;</button>
        </div>
      </div>
      <div class="cal-grid">${cells}</div>
      <div class="row" style="justify-content:space-between;padding-top:8px;border-top:1px solid var(--border);font-size:11px;font-weight:700;color:var(--text-muted)">
        <span>STUDY ALERTS (${notifs.length})</span>
        <button style="background:none;border:none;color:var(--text);cursor:pointer;font:inherit" id="nf-clr">Clear</button>
      </div>
      ${notifs.length
        ? notifs.slice(0, 3).map((n) => `<div class="item-card" style="padding:8px 10px"><div><strong style="font-size:11.5px">${n.title}</strong><div style="font-size:10.5px;color:var(--text-muted)">${n.body}</div></div></div>`).join("")
        : `<p style="font-size:11.5px;color:var(--text-muted)">No alerts.</p>`}
    `;
    document.getElementById("cp-prev").onclick = () => { calDate = new Date(y, m - 1, 1); renderCalPanel(); };
    document.getElementById("cp-next").onclick = () => { calDate = new Date(y, m + 1, 1); renderCalPanel(); };
    document.getElementById("nf-clr").onclick = () => { saveSilent({ notifications: [] }); renderCalPanel(); };
  }

  /* --- 4. TOP-RIGHT CONTROL PANEL --- */
  function renderControlPanel() {
    const panel = document.getElementById("ctrl-panel");
    if (!ctrlOpen) { panel.classList.add("hidden"); return; }
    panel.classList.remove("hidden");

    const trk = window.MinMedia.TRACKS[(state.trackIdx + 3) % 3];
    const playing = window.MinMedia.isPlaying();

    panel.innerHTML = `
      <div class="cp-head">
        <span>CONTROL PANEL</span>
        <span>${state.theme === "amoled" ? "ULTRA AMOLED" : "PURE LIGHT"}</span>
      </div>

      <div class="cp-grid">
        <button class="cp-tile ${state.wifi ? "on" : ""}" data-t="wifi">
          ${window.LineIcons.sys.wifi}<div><strong>Wi-Fi</strong><small>${state.wifi ? "Connected" : "Off"}</small></div>
        </button>
        <button class="cp-tile ${state.bluetooth ? "on" : ""}" data-t="bluetooth">
          ${window.LineIcons.sys.bt}<div><strong>Bluetooth</strong><small>${state.bluetooth ? "On" : "Off"}</small></div>
        </button>
        <button class="cp-tile ${state.theme === "light" ? "on" : ""}" id="cp-theme">
          ${state.theme === "amoled" ? window.LineIcons.sys.moon : window.LineIcons.sys.sun}
          <div><strong>Theme</strong><small>${state.theme === "amoled" ? "AMOLED Black" : "Pure Light"}</small></div>
        </button>
        <button class="cp-tile ${state.eyeCare ? "on" : ""}" data-t="eyeCare">
          ${window.LineIcons.sys.eye}<div><strong>Reading Tint</strong><small>${state.eyeCare ? "On" : "Off"}</small></div>
        </button>
        <button class="cp-tile ${pomo.running ? "on" : ""}" id="cp-pomo">
          ${window.LineIcons.sys.timer}<div><strong>Focus Timer</strong><small>${pomo.active ? fmtPomo(pomo.remaining) : "Start 25m"}</small></div>
        </button>
        <button class="cp-tile on" id="cp-shield">
          ${window.LineIcons.sys.shield}<div><strong>Study Shield</strong><small>Active</small></div>
        </button>
      </div>

      <div class="cp-box">
        <div class="cp-sl-row">
          <div class="cp-sl-top"><span>${window.LineIcons.sys.vol} Volume</span><strong id="cp-vl">${state.volume}%</strong></div>
          <input type="range" min="0" max="100" value="${state.volume}" id="cp-vol"/>
        </div>
        <div class="cp-sl-row">
          <div class="cp-sl-top"><span>${window.LineIcons.sys.sun} Brightness</span><strong id="cp-bl">${state.brightness}%</strong></div>
          <input type="range" min="45" max="100" value="${state.brightness}" id="cp-bri"/>
        </div>
      </div>

      <div class="cp-box">
        <div class="row" style="justify-content:space-between">
          <div>
            <strong style="font-size:12px;display:block">${trk.title}</strong>
            <small style="font-size:10px;color:var(--text-muted)">${trk.artist}</small>
          </div>
          <div class="row" style="gap:4px">
            <button class="mono-btn" style="height:28px;padding:0 8px" id="cp-play">${playing ? window.LineIcons.sys.pause : window.LineIcons.sys.play}</button>
            <button class="mono-btn" style="height:28px;padding:0 8px" id="cp-next">${window.LineIcons.sys.next}</button>
          </div>
        </div>
      </div>

      <div class="cp-foot">
        <button class="mono-btn" style="flex:1" id="cp-shot">${window.LineIcons.sys.camera} Shot</button>
        <button class="mono-btn" style="flex:1" id="cp-lk">${window.LineIcons.sys.lock} Lock</button>
        <button class="mono-btn inv" id="cp-set">${window.LineIcons.sys.sliders}</button>
      </div>
    `;

    panel.querySelectorAll("[data-t]").forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.t;
        saveSilent({ [key]: !state[key] });
        btn.classList.toggle("on", state[key]);
        applyVisuals();
        const sm = btn.querySelector("small");
        if (sm) {
          if (key === "wifi") sm.textContent = state.wifi ? "Connected" : "Off";
          if (key === "bluetooth") sm.textContent = state.bluetooth ? "On" : "Off";
          if (key === "eyeCare") sm.textContent = state.eyeCare ? "On" : "Off";
        }
      };
    });

    document.getElementById("cp-theme").onclick = () => {
      const next = state.theme === "amoled" ? "light" : "amoled";
      updateState({ theme: next }, false);
      toast(next === "amoled" ? "Ultra AMOLED Black" : "Pure Light");
    };
    document.getElementById("cp-pomo").onclick = () => togglePomo();
    document.getElementById("cp-shield").onclick = () => toast("Study Shield: Adult sites & Shorts permanently blocked");
    document.getElementById("cp-vol").oninput = (e) => {
      const v = Number(e.target.value); saveSilent({ volume: v }); window.MinMedia.setVolume(v);
      document.getElementById("cp-vl").textContent = v + "%";
    };
    document.getElementById("cp-bri").oninput = (e) => {
      const v = Number(e.target.value); saveSilent({ brightness: v }); applyVisuals();
      document.getElementById("cp-bl").textContent = v + "%";
    };
    document.getElementById("cp-play").onclick = () => toggleAudio();
    document.getElementById("cp-next").onclick = () => stepTrack(1);
    document.getElementById("cp-shot").onclick = () => takeScreenshot();
    document.getElementById("cp-lk").onclick = () => { ctrlOpen = false; locked = true; renderControlPanel(); renderTopBar(); renderLock(); };
    document.getElementById("cp-set").onclick = () => openApp("settings");
  }

  /* --- 5. SPOTLIGHT & ALT+TAB --- */
  function toggleSpotlight() {
    spotOpen = !spotOpen; spotQuery = ""; spotIdx = 0;
    ctrlOpen = false; calOpen = false; renderControlPanel(); renderCalPanel();
    renderSpotlight();
  }

  function getSpotRows(q) {
    const trim = q.trim(), low = trim.toLowerCase();
    const rows = [];
    if (trim && /^[0-9+\-*/().\s]+$/.test(trim) && /[+\-*/]/.test(trim)) {
      try {
        const ans = Function('"use strict"; return (' + trim + ')')();
        rows.push({ label: trim + " = " + ans, tag: "CALC", run: () => toast("Result: " + ans) });
      } catch (_) {}
    }
    STUDENT_APPS.filter((a) => !low || a.name.toLowerCase().includes(low) || a.id.includes(low)).forEach((a) => {
      rows.push({ label: a.name, tag: "APP", run: () => openApp(a.id) });
    });
    [
      { label: "Start / Pause 25m Focus Timer", tag: "TIMER", run: () => togglePomo() },
      { label: "Ultra AMOLED Black Theme",      tag: "THEME", run: () => updateState({ theme: "amoled" }, false) },
      { label: "Pure Light White Theme",        tag: "THEME", run: () => updateState({ theme: "light" }, false) },
      { label: "Toggle Focus Audio",            tag: "AUDIO", run: () => toggleAudio() },
      { label: "Lock Screen",                   tag: "LOCK",  run: () => { locked = true; renderLock(); } }
    ].filter((c) => !low || c.label.toLowerCase().includes(low)).forEach((c) => rows.push(c));
    return rows.slice(0, 7);
  }

  function renderSpotlight() {
    const el = document.getElementById("spotlight-layer");
    if (!spotOpen) { el.classList.add("hidden"); el.innerHTML = ""; return; }
    el.classList.remove("hidden");
    const rows = getSpotRows(spotQuery);
    el.innerHTML = `
      <div class="spot-card" onclick="event.stopPropagation()">
        <div class="spot-in-row">
          ${window.LineIcons.sys.search}
          <input id="sp-in" placeholder="Search Chrome, Study Planner, timer, or math..." value="${spotQuery}" autocomplete="off"/>
        </div>
        <div class="spot-list">
          ${rows.map((r, i) => `<button class="spot-row ${i === spotIdx ? "sel" : ""}" data-si="${i}"><span>${r.label}</span><span class="spot-tag">${r.tag}</span></button>`).join("")}
        </div>
      </div>
    `;
    const inp = document.getElementById("sp-in");
    inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length);
    inp.oninput = (e) => { spotQuery = e.target.value; spotIdx = 0; renderSpotlight(); };
    inp.onkeydown = (e) => {
      if (e.key === "ArrowDown" && rows.length) { e.preventDefault(); spotIdx = (spotIdx + 1) % rows.length; renderSpotlight(); }
      else if (e.key === "ArrowUp" && rows.length) { e.preventDefault(); spotIdx = (spotIdx - 1 + rows.length) % rows.length; renderSpotlight(); }
      else if (e.key === "Enter" && rows[spotIdx]) { e.preventDefault(); spotOpen = false; renderSpotlight(); rows[spotIdx].run(); }
    };
    el.querySelectorAll("[data-si]").forEach((b) => (b.onclick = () => { spotOpen = false; renderSpotlight(); rows[Number(b.dataset.si)].run(); }));
  }

  function renderSwitcher() {
    const el = document.getElementById("switcher-layer");
    if (!swOpen || wins.length === 0) { el.classList.add("hidden"); return; }
    el.classList.remove("hidden");
    el.innerHTML = `<div class="sw-box">${wins.map((w, i) => `<div class="sw-card ${i === swIdx ? "active" : ""}">${window.LineIcons.app(w.appId)}<span>${w.title}</span></div>`).join("")}</div>`;
  }

  /* --- 6. CONTEXT MENU & LOCK --- */
  function showCtx(x, y) {
    const m = document.getElementById("ctx-menu");
    m.innerHTML = `
      <button class="ctx-btn" id="cx-sp">${window.LineIcons.sys.search}<span>Search (Alt+Space)</span></button>
      <button class="ctx-btn" id="cx-tm">${window.LineIcons.sys.timer}<span>${pomo.running ? "Pause Focus Timer" : "Start Focus Timer"}</span></button>
      <button class="ctx-btn" id="cx-th">${state.theme === "amoled" ? window.LineIcons.sys.sun : window.LineIcons.sys.moon}<span>Switch to ${state.theme === "amoled" ? "Pure Light" : "Ultra AMOLED"}</span></button>
      <button class="ctx-btn" id="cx-set">${window.LineIcons.sys.sliders}<span>Settings &amp; Line Wallpapers</span></button>
      <div class="ctx-sep"></div>
      <button class="ctx-btn" id="cx-fs">${window.LineIcons.sys.expand}<span>Toggle Full Screen</span></button>
      <button class="ctx-btn" id="cx-lk">${window.LineIcons.sys.lock}<span>Lock Screen</span></button>
    `;
    m.style.left = Math.min(x, window.innerWidth - 220) + "px";
    m.style.top = Math.min(y, window.innerHeight - 220) + "px";
    m.classList.remove("hidden");
    document.getElementById("cx-sp").onclick = () => { hideCtx(); toggleSpotlight(); };
    document.getElementById("cx-tm").onclick = () => { hideCtx(); togglePomo(); };
    document.getElementById("cx-th").onclick = () => { hideCtx(); updateState({ theme: state.theme === "amoled" ? "light" : "amoled" }, false); };
    document.getElementById("cx-set").onclick = () => { hideCtx(); openApp("settings"); };
    document.getElementById("cx-fs").onclick = () => {
      hideCtx();
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      else document.exitFullscreen().catch(() => {});
    };
    document.getElementById("cx-lk").onclick = () => { hideCtx(); locked = true; renderLock(); };
  }
  function hideCtx() { document.getElementById("ctx-menu").classList.add("hidden"); }

  function renderLock() {
    const el = document.getElementById("lock-screen");
    if (!locked) { el.classList.add("hidden"); return; }
    el.classList.remove("hidden");
    const tp = getTimeParts();
    el.innerHTML = `
      <div class="lock-time" id="lk-t">${tp.hm}:${tp.sec}</div>
      <div style="font-family:var(--font-deva);font-size:21px;color:#ffffff">moring.in</div>
      <button class="mono-btn inv" style="height:36px;padding:0 26px;border-radius:999px;margin-top:10px" id="lk-go">Unlock (Enter)</button>
    `;
    document.getElementById("lk-go").onclick = () => { locked = false; renderLock(); };
  }

  function renderAll() {
    applyVisuals();
    renderTopBar();
    renderLeftDock();
    renderRightChrono();
    renderControlPanel();
    renderCalPanel();
    renderWindows();
    renderLock();
  }

  document.getElementById("dock-sensor").addEventListener("pointerenter", () => {
    document.getElementById("left-dock-wrap").classList.add("revealed");
  });

  document.getElementById("spotlight-layer").onclick = () => { spotOpen = false; renderSpotlight(); };
  document.getElementById("wall-layer").addEventListener("contextmenu", (e) => {
    e.preventDefault(); ctrlOpen = false; calOpen = false; renderControlPanel(); renderCalPanel(); renderTopBar();
    showCtx(e.clientX, e.clientY);
  });

  window.addEventListener("click", (e) => {
    if (!e.target.closest("#ctx-menu")) hideCtx();
    if (ctrlOpen && !e.target.closest("#ctrl-panel") && !e.target.closest("#ctrl-trig")) { ctrlOpen = false; renderControlPanel(); renderTopBar(); }
    if (calOpen && !e.target.closest("#cal-panel") && !e.target.closest("#rc-cal-btn")) { calOpen = false; renderCalPanel(); }
  });

  window.addEventListener("keydown", (e) => {
    if (locked && e.key === "Enter") { locked = false; renderLock(); return; }
    if (e.key === "Escape") { spotOpen = false; ctrlOpen = false; calOpen = false; hideCtx(); renderSpotlight(); renderControlPanel(); renderCalPanel(); renderTopBar(); }
    if (e.altKey && e.code === "Space") { e.preventDefault(); toggleSpotlight(); }
    if (e.altKey && e.key.toLowerCase() === "l") { e.preventDefault(); locked = true; renderLock(); }
    if (e.altKey && e.key === "Tab" && wins.length > 0) {
      e.preventDefault();
      if (!swOpen) { swOpen = true; swIdx = 0; }
      else swIdx = (swIdx + 1) % wins.length;
      renderSwitcher();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "Alt" && swOpen) {
      swOpen = false;
      const target = wins[swIdx];
      renderSwitcher();
      if (target) focusWin(target.id);
    }
  });

  // 1-Second Odometer Tick + Pomodoro Focus Tick + Auto Cutoff Lock
  setInterval(() => {
    const tp = getTimeParts();
    const set = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
    set("rc-hm", tp.hm);
    set("rc-ap", tp.ampm);
    set("rc-day", tp.day);
    set("rc-date", tp.date);
    set("lk-t", tp.hm + ":" + tp.sec);

    // Trigger smooth vertical odometer roll on seconds
    const secEl = document.getElementById("rc-sec");
    if (secEl && secEl.textContent !== tp.sec) {
      secEl.textContent = tp.sec;
      secEl.classList.remove("roll");
      void secEl.offsetWidth;
      secEl.classList.add("roll");
    }

    // Pomodoro Tick
    if (pomo.running && pomo.remaining > 0) {
      pomo.remaining--;
      set("rc-pomo", fmtPomo(pomo.remaining));
      const pb = document.getElementById("rc-pomo-bar");
      if (pb) pb.style.width = Math.round(((pomo.total - pomo.remaining) / Math.max(1, pomo.total)) * 100) + "%";
      if (pomo.remaining === 0) {
        pomo.running = false;
        toast("Focus session complete! Great work.");
        notify("Focus Session Done", "Completed a full deep-study block.");
        renderRightChrono();
        renderControlPanel();
      }
    }

    // Automatic Cutoff Lock
    if (!state.planLocked && state.lockCutoffTime && tp.hhmm24 === state.lockCutoffTime && tp.sec === "00") {
      updateState({ planLocked: true }, true);
      toast("Cutoff time reached! Tomorrow's plan is strictly locked.");
    }
  }, 1000);

  renderAll();
})();