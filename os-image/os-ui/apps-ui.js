/**
 * Interactive Core Apps for moring.in Silk Shell v2
 */
(function () {
  const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const STORE_CATALOG = [
    { id: "vscode", name: "VS Code", cat: "Developer", color: "#007acc", short: "VS", desc: "Lightweight code editor for web & OS dev." },
    { id: "vlc", name: "VLC Player", cat: "Media", color: "#f97316", short: "VL", desc: "Play any video or audio format smoothly." },
    { id: "spotify", name: "Spotify", cat: "Music", color: "#16a34a", short: "SP", desc: "Stream music and podcasts seamlessly." },
    { id: "whatsapp", name: "WhatsApp", cat: "Chat", color: "#22c55e", short: "WA", desc: "Fast desktop messaging synced with phone." },
    { id: "telegram", name: "Telegram", cat: "Chat", color: "#0ea5e9", short: "TG", desc: "Cloud messaging and instant file transfer." },
    { id: "gimp", name: "Photo Studio", cat: "Design", color: "#8b5cf6", short: "PS", desc: "Edit wallpapers, icons, and graphics." }
  ];

  const FILE_SYSTEM = {
    Home: [
      { name: "Desktop", type: "folder" },
      { name: "Documents", type: "folder" },
      { name: "Downloads", type: "folder" },
      { name: "Pictures", type: "folder" },
      { name: "moring-notes.txt", type: "file" }
    ],
    Desktop: [
      { name: "Silk-Guide.pdf", type: "file" },
      { name: "Project-Plan.md", type: "file" }
    ],
    Documents: [
      { name: "OS-Roadmap.md", type: "file" },
      { name: "Design-Tokens.json", type: "file" }
    ],
    Downloads: [
      { name: "wallpaper-4k.png", type: "file" },
      { name: "setup-app.exe", type: "file" }
    ],
    Pictures: [
      { name: "Silk-Nebula.png", type: "file" },
      { name: "Midnight-Ocean.png", type: "file" }
    ]
  };

  let filesDir = "Home";
  let filesQuery = "";
  let studioSection = "layouts";
  let browserUrl = "https://moring.in";
  let winApps = [
    { name: "Notepad++", type: "x64 Prefix", status: "Ready" },
    { name: "Tally Prime", type: "Business Prefix", status: "Ready" },
    { name: "Photo Editor .exe", type: "Graphics Prefix", status: "Ready" }
  ];

  const LAYOUTS = [
    { id: "float", title: "Float", desc: "Slim top bar, floating glass dock, and desktop cards." },
    { id: "classic", title: "Classic", desc: "Unified bottom bar with apps, clock, and quick tray." },
    { id: "side", title: "Side", desc: "Top bar paired with a vertical floating left dock." },
    { id: "focus", title: "Focus", desc: "Distraction-free side rail with centered clock & notes." }
  ];

  const WALLS = [
    { id: "nebula", label: "Silk Nebula" },
    { id: "ocean", label: "Midnight Ocean" },
    { id: "emerald", label: "Emerald Mist" },
    { id: "sunset", label: "Sunset Aura" },
    { id: "carbon", label: "Pure Carbon" }
  ];
  const ACCENTS = ["#8b5cf6", "#3b82f6", "#10b981", "#ec4899", "#f59e0b", "#06b6d4"];

  window.SilkAppsUI = {
    STORE_CATALOG,

    render(appId, container, ctx) {
      if (appId === "studio") return this.renderStudio(container, ctx);
      if (appId === "files") return this.renderFiles(container, ctx);
      if (appId === "store") return this.renderStore(container, ctx);
      if (appId === "browser") return this.renderBrowser(container, ctx);
      if (appId === "phone") return this.renderPhoneSync(container, ctx);
      if (appId === "windows") return this.renderWindowsRunner(container, ctx);
      if (appId === "gemini") return this.renderGemini(container, ctx);

      const storeApp = STORE_CATALOG.find((a) => a.id === appId);
      container.innerHTML = `
        <div class="browser-stage">
          <div class="store-badge" style="width:64px;height:64px;font-size:24px;border-radius:18px;background:${storeApp ? storeApp.color : "var(--accent)"}">${storeApp ? storeApp.short : "OS"}</div>
          <h3>${esc(storeApp ? storeApp.name : appId)}</h3>
          <p style="color:var(--text-muted);max-width:360px;font-size:13px">${esc(storeApp ? storeApp.desc : "Running inside moring.in Silk Shell preview.")}</p>
          <span class="badge ok">Installed via Silk Store</span>
        </div>
      `;
    },

    renderStudio(container, ctx) {
      const s = ctx.getState();
      const sections = [
        ["layouts", "Layouts & Theme"],
        ["tuning", "Dock & Glass"],
        ["widgets", "Desktop Widgets"],
        ["system", "System & Reset"]
      ];

      let main = "";
      if (studioSection === "layouts") {
        main = `
          <div class="group-label">Desktop Layout</div>
          <div class="cards-2col">
            ${LAYOUTS.map((l) => `<button class="choice-card ${s.layout === l.id ? "active" : ""}" data-lay="${l.id}"><h4>${l.title}</h4><p>${l.desc}</p></button>`).join("")}
          </div>
          <div class="group-label">Theme & Speed Mode</div>
          <div class="chips-wrap">
            <button class="action-chip ${s.mode === "dark" ? "active" : ""}" data-mode="dark">Silk Dark</button>
            <button class="action-chip ${s.mode === "light" ? "active" : ""}" data-mode="light">Silk Light</button>
            <button class="action-chip ${s.perf === "glass" ? "active" : ""}" data-perf="glass">Silk Glass</button>
            <button class="action-chip ${s.perf === "feather" ? "active" : ""}" data-perf="feather">Feather (Low-End PC)</button>
          </div>
          <div class="group-label">Accent Color</div>
          <div class="chips-wrap">
            ${ACCENTS.map((c) => `<button class="color-dot ${s.accent === c ? "active" : ""}" style="background:${c}" data-acc="${c}"></button>`).join("")}
          </div>
          <div class="group-label">Wallpaper Preset</div>
          <div class="chips-wrap">
            ${WALLS.map((w) => `<button class="action-chip ${s.wallpaper === w.id && !s.customWallpaper ? "active" : ""}" data-wall="${w.id}">${w.label}</button>`).join("")}
          </div>
          <div class="group-label">Custom Image Wallpaper (URL)</div>
          <div class="inline-row">
            <input class="text-input" id="st-wall-url" placeholder="Paste any image URL..." value="${esc(s.customWallpaper)}" />
            <button class="action-chip active" id="st-wall-apply">Apply</button>
          </div>
        `;
      } else if (studioSection === "tuning") {
        main = `
          <div class="group-label">Live Surface & Dock Tuning</div>
          <div class="slider-row">
            <label><span>Dock Icon Size</span><strong>${s.dockSize}px</strong></label>
            <input type="range" min="38" max="60" value="${s.dockSize}" id="sl-dock" />
          </div>
          <div class="slider-row">
            <label><span>Corner Roundness</span><strong>${s.radius}px</strong></label>
            <input type="range" min="6" max="26" value="${s.radius}" id="sl-rad" />
          </div>
          <div class="slider-row">
            <label><span>Glass Opacity</span><strong>${s.glassAlpha}%</strong></label>
            <input type="range" min="45" max="96" value="${s.glassAlpha}" id="sl-alpha" />
          </div>
          <p style="font-size:12px;color:var(--text-muted);margin-top:8px">All adjustments update the entire OS shell in real time and save automatically.</p>
        `;
      } else if (studioSection === "widgets") {
        main = `
          <div class="group-label">Toggle Desktop Widgets</div>
          <div class="cards-2col">
            <button class="choice-card ${s.widgets.clock ? "active" : ""}" data-wid="clock"><h4>Live Clock Card</h4><p>Time, date, and current performance badge.</p></button>
            <button class="choice-card ${s.widgets.stats ? "active" : ""}" data-wid="stats"><h4>System Meter</h4><p>Real-time memory and processor load bars.</p></button>
            <button class="choice-card ${s.widgets.notes ? "active" : ""}" data-wid="notes"><h4>Quick Notes</h4><p>Sticky scratchpad auto-saved locally.</p></button>
          </div>
        `;
      } else {
        main = `
          <div class="group-label">moring.in OS - Silk Edition 2.0</div>
          <div class="chips-wrap">
            <button class="action-chip active" id="sys-upd">Check OS Updates</button>
            <button class="action-chip" id="sys-lock">Lock Screen</button>
            <button class="action-chip" id="sys-fs">Toggle Full Screen</button>
            <button class="action-chip" id="sys-reset">Reset All Defaults</button>
          </div>
          <div class="group-label">Architecture Status</div>
          <p style="font-size:12.5px;color:var(--text-muted);line-height:1.5">
            Mode: <strong style="color:var(--text-main)">${window.MoringBridge.isNativeOS() ? "Native moring.in OS (WebKitGTK)" : "Local Browser Prototype (OS-Ready Bridge)"}</strong><br/>
            Installed Store Apps: <strong style="color:var(--text-main)">${s.installedStoreApps.length}</strong>
          </p>
        `;
      }

      container.innerHTML = `
        <div class="app-split">
          <div class="app-sidebar">
            ${sections.map(([id, label]) => `<button class="side-item ${studioSection === id ? "active" : ""}" data-sec="${id}">${label}</button>`).join("")}
          </div>
          <div class="app-main">${main}</div>
        </div>
      `;

      container.querySelectorAll("[data-sec]").forEach((b) => (b.onclick = () => { studioSection = b.dataset.sec; this.renderStudio(container, ctx); }));
      container.querySelectorAll("[data-lay]").forEach((b) => (b.onclick = () => ctx.updateState({ layout: b.dataset.lay })));
      container.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => ctx.updateState({ mode: b.dataset.mode })));
      container.querySelectorAll("[data-perf]").forEach((b) => (b.onclick = () => ctx.updateState({ perf: b.dataset.perf })));
      container.querySelectorAll("[data-acc]").forEach((b) => (b.onclick = () => ctx.updateState({ accent: b.dataset.acc })));
      container.querySelectorAll("[data-wall]").forEach((b) => (b.onclick = () => ctx.updateState({ wallpaper: b.dataset.wall, customWallpaper: "" })));
      container.querySelectorAll("[data-wid]").forEach((b) => (b.onclick = () => ctx.updateState({ widgets: { [b.dataset.wid]: !s.widgets[b.dataset.wid] } })));

      const wallApply = container.querySelector("#st-wall-apply");
      if (wallApply) wallApply.onclick = () => {
        const url = container.querySelector("#st-wall-url").value.trim();
        ctx.updateState({ customWallpaper: url });
        ctx.toast(url ? "Custom wallpaper applied" : "Cleared custom wallpaper");
      };
      const slDock = container.querySelector("#sl-dock");
      if (slDock) slDock.oninput = (e) => ctx.updateState({ dockSize: Number(e.target.value) });
      const slRad = container.querySelector("#sl-rad");
      if (slRad) slRad.oninput = (e) => ctx.updateState({ radius: Number(e.target.value) });
      const slAlpha = container.querySelector("#sl-alpha");
      if (slAlpha) slAlpha.oninput = (e) => ctx.updateState({ glassAlpha: Number(e.target.value) });

      const byId = (id, fn) => { const el = container.querySelector("#" + id); if (el) el.onclick = fn; };
      byId("sys-upd", () => { ctx.notify("OS Updates", "moring.in OS is up to date (Silk 2.0)."); ctx.toast("System is up to date"); });
      byId("sys-lock", () => ctx.lockScreen());
      byId("sys-fs", () => ctx.toggleFullscreen());
      byId("sys-reset", () => ctx.resetDefaults());
    },

    renderFiles(container, ctx) {
      const folders = Object.keys(FILE_SYSTEM);
      const items = (FILE_SYSTEM[filesDir] || []).filter((f) => f.name.toLowerCase().includes(filesQuery.toLowerCase()));

      container.innerHTML = `
        <div class="app-split">
          <div class="app-sidebar">
            ${folders.map((f) => `<button class="side-item ${filesDir === f ? "active" : ""}" data-dir="${f}">${f}</button>`).join("")}
          </div>
          <div class="app-main">
            <div class="files-toolbar">
              <strong style="font-size:13px;min-width:90px">/${esc(filesDir)}</strong>
              <input class="text-input" id="f-search" placeholder="Filter files..." value="${esc(filesQuery)}" />
              <button class="action-chip active" id="f-new">+ Folder</button>
            </div>
            <div class="files-grid">
              ${items.map((it) => `
                <button class="file-tile" data-item="${esc(it.name)}" data-type="${it.type}">
                  <span class="file-icon">${it.type === "folder" ? "ðŸ“" : "ðŸ“„"}</span>
                  <span>${esc(it.name)}</span>
                </button>`).join("")}
            </div>
          </div>
        </div>
      `;

      container.querySelectorAll("[data-dir]").forEach((b) => (b.onclick = () => { filesDir = b.dataset.dir; filesQuery = ""; this.renderFiles(container, ctx); }));
      const inp = container.querySelector("#f-search");
      inp.oninput = (e) => { filesQuery = e.target.value; this.renderFiles(container, ctx); };
      container.querySelector("#f-new").onclick = () => {
        const name = "New-Folder-" + (FILE_SYSTEM[filesDir].length + 1);
        FILE_SYSTEM[filesDir].push({ name, type: "folder" });
        FILE_SYSTEM[name] = [];
        ctx.toast(`Created ${name}`);
        this.renderFiles(container, ctx);
      };
      container.querySelectorAll("[data-item]").forEach((el) => {
        el.onclick = () => {
          const n = el.dataset.item;
          if (el.dataset.type === "folder" && FILE_SYSTEM[n]) {
            filesDir = n; this.renderFiles(container, ctx);
          } else {
            ctx.toast(`Opened ${n}`);
          }
        };
      });
    },

    renderStore(container, ctx) {
      const installed = ctx.getState().installedStoreApps;
      container.innerHTML = `
        <div class="app-main">
          <div class="group-label">moring.in App Store (1-Click Install)</div>
          <div class="store-grid">
            ${STORE_CATALOG.map((app) => {
              const isInst = installed.includes(app.id);
              return `
                <div class="store-card">
                  <div class="store-meta">
                    <div class="store-badge" style="background:${app.color}">${app.short}</div>
                    <div><h4>${app.name}</h4><p>${app.cat} - ${app.desc}</p></div>
                  </div>
                  <button class="action-chip ${isInst ? "" : "active"}" data-store-toggle="${app.id}">${isInst ? "Remove" : "Install"}</button>
                </div>`;
            }).join("")}
          </div>
        </div>
      `;

      container.querySelectorAll("[data-store-toggle]").forEach((btn) => {
        btn.onclick = () => {
          const id = btn.dataset.storeToggle;
          const app = STORE_CATALOG.find((a) => a.id === id);
          const cur = ctx.getState().installedStoreApps.slice();
          const exists = cur.includes(id);
          const next = exists ? cur.filter((x) => x !== id) : cur.concat(id);
          ctx.updateState({ installedStoreApps: next });
          ctx.toast(exists ? `Removed ${app.name}` : `Installed ${app.name} to Launcher & Dock`);
          if (!exists) ctx.notify("App Installed", `${app.name} is ready in your Launcher.`);
        };
      });
    },

    renderBrowser(container, ctx) {
      container.innerHTML = `
        <div class="browser-bar">
          <input class="text-input" id="br-url" value="${esc(browserUrl)}" />
          <button class="action-chip active" id="br-go">Go</button>
        </div>
        <div class="browser-stage">
          <h2 style="font-size:28px;letter-spacing:-0.8px">moring.in Browser</h2>
          <p style="color:var(--text-muted);font-size:13px;max-width:420px">Fast, clean web workspace. On native moring.in OS this opens Chromium directly.</p>
          <div class="bookmark-row">
            <button class="action-chip" data-bm="https://moring.in">moring.in</button>
            <button class="action-chip" data-bm="https://github.com">GitHub</button>
            <button class="action-chip" data-bm="https://gemini.google.com">Gemini</button>
            <button class="action-chip" data-bm="https://youtube.com">YouTube</button>
          </div>
          <p id="br-status" style="font-size:12px;color:var(--accent)">Active tab: ${esc(browserUrl)}</p>
        </div>
      `;
      const go = (url) => {
        browserUrl = url;
        container.querySelector("#br-url").value = url;
        container.querySelector("#br-status").textContent = "Active tab: " + url;
        ctx.toast("Navigated to " + url);
      };
      container.querySelector("#br-go").onclick = () => go(container.querySelector("#br-url").value.trim() || "https://moring.in");
      container.querySelectorAll("[data-bm]").forEach((b) => (b.onclick = () => go(b.dataset.bm)));
    },

    renderPhoneSync(container, ctx) {
      container.innerHTML = `
        <div class="app-main">
          <div class="group-label">Connected Android Device</div>
          <div class="store-card" style="margin-bottom:14px">
            <div class="store-meta">
              <div class="store-badge" style="background:#10b981">PH</div>
              <div><h4>My Android Phone</h4><p>Wi-Fi Sync Active - Battery 82% - Notifications Mirrored</p></div>
            </div>
            <span class="badge ok">Paired</span>
          </div>
          <div class="cards-2col">
            <button class="choice-card" id="ph-clip"><h4>Sync Clipboard</h4><p>Instantly push copied text between PC and phone.</p></button>
            <button class="choice-card" id="ph-ping"><h4>Ring Phone</h4><p>Find your phone nearby with a loud ping.</p></button>
            <button class="choice-card" id="ph-file"><h4>Send File Over Wi-Fi</h4><p>Fast zero-cable transfer with KDE Connect backend.</p></button>
            <button class="choice-card" id="ph-sms"><h4>Messages & Calls</h4><p>Reply to SMS and see incoming call alerts on desktop.</p></button>
          </div>
        </div>
      `;
      container.querySelector("#ph-clip").onclick = () => ctx.toast("Clipboard synced with Android phone");
      container.querySelector("#ph-ping").onclick = () => ctx.toast("Ringing Android phone...");
      container.querySelector("#ph-file").onclick = () => ctx.toast("File picker ready for Wi-Fi transfer");
      container.querySelector("#ph-sms").onclick = () => ctx.notify("Android Sync", "SMS & Call bridge active.");
    },

    renderWindowsRunner(container, ctx) {
      container.innerHTML = `
        <div class="app-main">
          <div class="inline-row" style="justify-content:space-between;margin-bottom:12px">
            <div class="group-label" style="margin:0">Windows Software (.exe / .msi Runner)</div>
            <button class="action-chip active" id="win-add">+ Run .exe Installer</button>
          </div>
          <div class="store-grid">
            ${winApps.map((a) => `
              <div class="store-card">
                <div class="store-meta">
                  <div class="store-badge" style="background:#3b82f6">W</div>
                  <div><h4>${esc(a.name)}</h4><p>${esc(a.type)} - ${esc(a.status)}</p></div>
                </div>
                <button class="action-chip" data-wrun="${esc(a.name)}">Launch</button>
              </div>`).join("")}
          </div>
        </div>
      `;
      container.querySelector("#win-add").onclick = () => {
        const n = "CustomApp-" + (winApps.length + 1) + ".exe";
        winApps.push({ name: n, type: "Bottles Sandbox", status: "Ready" });
        ctx.toast(`Added ${n}`);
        this.renderWindowsRunner(container, ctx);
      };
      container.querySelectorAll("[data-wrun]").forEach((b) => (b.onclick = () => ctx.toast(`Launching ${b.dataset.wrun}...`)));
    },

    renderGemini(container, ctx) {
      container.innerHTML = `
        <div class="browser-stage">
          <div class="store-badge" style="width:58px;height:58px;font-size:24px;border-radius:18px;background:linear-gradient(135deg,#a855f7,#3b82f6)">G</div>
          <h3>Gemini Workspace</h3>
          <p style="color:var(--text-muted);font-size:13px;max-width:380px">Dedicated AI assistant window built right into moring.in OS.</p>
          <div class="inline-row" style="width:100%;max-width:440px">
            <input class="text-input" id="gem-in" placeholder="Ask Gemini anything..." />
            <button class="action-chip active" id="gem-send">Ask</button>
          </div>
        </div>
      `;
      container.querySelector("#gem-send").onclick = () => {
        const q = container.querySelector("#gem-in").value.trim();
        if (q) ctx.toast("Sent prompt to Gemini Workspace");
      };
    }
  };
})();