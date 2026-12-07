(function () {
  const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const BLOCKED_DOMAINS = [
    "pornhub", "xvideos", "xnxx", "xhamster", "redtube", "onlyfans", "nsfw", "adult", "xxx",
    "instagram", "tiktok", "netflix", "reddit"
  ];

  const STUDENT_FILES = {
    "Study Materials": [
      { name: "Physics-Electrostatics.pdf", content: "Chapter 1: Electric Charges & Fields\n- Gauss Law applications\n- Electric dipole torque = pE sin(theta)" },
      { name: "Maths-Integration-Sheet.pdf", content: "Definite Integrals Properties:\n1. King's Property: int_a^b f(x)dx = int_a^b f(a+b-x)dx" },
      { name: "Exam-Timetable.txt", content: "06:00 AM - Revision\n09:00 AM - Mock Test\n02:00 PM - Lecture Notes" }
    ],
    "Handwritten Notes": [
      { name: "Organic-Reactions.md", content: "SN1 vs SN2 Mechanism Summary\n- SN1: 2 steps, carbocation intermediate\n- SN2: 1 step, backside attack, inversion" }
    ],
    "PYQ Papers": [
      { name: "2026-Paper-1.pdf", content: "[2026 Previous Year Question Paper - Ready for offline reading]" }
    ]
  };

  let studyTab = "lock";
  let browserUrl = "https://youtube.com (Lecture-Only Mode)";
  let blockedAttempt = "";
  let geminiChat = [
    { role: "ai", text: "Hi! I am your Gemini Study Assistant. Ask any concept, formula, or request practice questions." }
  ];
  let curFolder = "Study Materials";
  let openFile = null;

  window.StudentApps = {
    render(id, body, ctx) {
      if (id === "study")    return this.studyPlanner(body, ctx);
      if (id === "chrome")   return this.chromeGuard(body, ctx);
      if (id === "gemini")   return this.geminiTutor(body, ctx);
      if (id === "files")    return this.studentFiles(body, ctx);
      if (id === "whatsapp") return this.whatsappStudy(body, ctx);
      if (id === "settings") return this.settings(body, ctx);
    },

    /* 1. STUDY PLANNER + TOMORROW-LOCK + EXAM TARGET + POMODORO + STREAK */
    studyPlanner(body, ctx) {
      const s = ctx.getState();
      const todos = s.todos || [];
      const doneCount = todos.filter((t) => t.done).length;
      const locked = Boolean(s.planLocked);
      const pomo = ctx.getPomo();

      body.innerHTML = `
        <div class="pane">
          <div class="row" style="justify-content:space-between;flex-wrap:wrap">
            <div class="row">
              <button class="mono-btn ${studyTab === "lock" ? "inv" : ""}" data-st="lock">Tomorrow-Lock</button>
              <button class="mono-btn ${studyTab === "syllabus" ? "inv" : ""}" data-st="syllabus">Roadmap</button>
              <button class="mono-btn ${studyTab === "focus" ? "inv" : ""}" data-st="focus">Timer &amp; Exam</button>
              <button class="mono-btn ${studyTab === "notes" ? "inv" : ""}" data-st="notes">Notes</button>
            </div>
            <span style="font-family:var(--font-mono);font-size:11.5px;font-weight:700">STREAK: ${s.streakCount}D</span>
          </div>

          ${studyTab === "lock" ? `
            <div class="lock-banner">
              <div>
                <strong style="font-size:13px">${locked ? "PLAN STRICTLY LOCKED (ZERO EDITS)" : "PLAN OPEN FOR TOMORROW"}</strong>
                <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px">
                  ${locked
                    ? "Complete all locked tasks today to increase your Daily Streak (" + doneCount + "/" + todos.length + " done)."
                    : "Finalize tomorrow's tasks before " + esc(s.lockCutoffTime) + ". Once locked, nothing can be edited or deleted."}
                </div>
              </div>
              <div class="row">
                ${!locked ? `
                  <input type="time" class="os-in" id="st-cutoff" value="${esc(s.lockCutoffTime)}" style="width:110px;height:30px"/>
                  <button class="mono-btn inv" id="st-lock-now">${window.LineIcons.sys.lock} Lock Plan</button>
                ` : `<span style="font-family:var(--font-mono);font-size:11px;padding:4px 10px;border:1px solid var(--border-strong);border-radius:99px">LOCKED</span>`}
              </div>
            </div>

            ${!locked ? `
              <div class="row">
                <input class="os-in" id="td-sub" placeholder="Subject" style="width:130px"/>
                <input class="os-in" id="td-txt" placeholder="What will you study tomorrow?"/>
                <button class="mono-btn inv" id="td-add">+ Add</button>
              </div>
            ` : ""}

            <div style="display:flex;flex-direction:column;gap:7px;overflow-y:auto;flex:1">
              ${todos.map((t) => `
                <div class="todo-row">
                  <div class="row" style="min-width:0;flex:1">
                    <button class="todo-chk ${t.done ? "done" : ""}" data-chk="${t.id}">${t.done ? "&#10003;" : ""}</button>
                    <div style="min-width:0">
                      <span style="font-family:var(--font-mono);font-size:10px;color:var(--text-muted)">[${esc(t.subject || "STUDY")}]</span>
                      <div class="todo-txt ${t.done ? "done" : ""}" style="font-size:12.5px;font-weight:500">${esc(t.text)}</div>
                    </div>
                  </div>
                  ${!locked ? `<button class="mono-btn" style="height:24px;padding:0 8px" data-del="${t.id}">&times;</button>` : `<span style="font-family:var(--font-mono);font-size:10px;color:var(--text-muted)">FIXED</span>`}
                </div>
              `).join("")}
            </div>
          ` : studyTab === "syllabus" ? `
            <div class="row">
              <input class="os-in" id="sy-sub" placeholder="Subject" style="width:130px"/>
              <input class="os-in" id="sy-ch" placeholder="Add syllabus chapter or milestone..."/>
              <button class="mono-btn inv" id="sy-add">+ Chapter</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:7px;overflow-y:auto;flex:1">
              ${(s.syllabus || []).map((c) => `
                <div class="todo-row">
                  <div class="row">
                    <button class="todo-chk ${c.done ? "done" : ""}" data-sychk="${c.id}">${c.done ? "&#10003;" : ""}</button>
                    <div>
                      <span style="font-family:var(--font-mono);font-size:10px;color:var(--text-muted)">${esc(c.subject)}</span>
                      <div class="todo-txt ${c.done ? "done" : ""}" style="font-size:12.5px;font-weight:500">${esc(c.chapter)}</div>
                    </div>
                  </div>
                  <span style="font-family:var(--font-mono);font-size:10px;color:var(--text-muted)">${c.done ? "DONE" : "PENDING"}</span>
                </div>
              `).join("")}
            </div>
          ` : studyTab === "focus" ? `
            <div class="lock-banner">
              <div>
                <strong>POMODORO FOCUS TIMER</strong>
                <div style="font-family:var(--font-mono);font-size:26px;font-weight:700;margin-top:4px">${ctx.fmtPomo(pomo.remaining)}</div>
              </div>
              <div class="row" style="flex-wrap:wrap">
                <button class="mono-btn ${pomo.total === 1500 ? "inv" : ""}" id="pm-25">25m</button>
                <button class="mono-btn ${pomo.total === 3000 ? "inv" : ""}" id="pm-50">50m</button>
                <button class="mono-btn inv" id="pm-tog">${pomo.running ? "Pause" : "Start"}</button>
                <button class="mono-btn" id="pm-rst">Reset</button>
              </div>
            </div>
            <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);margin-top:4px">TARGET EXAM COUNTDOWN (SHOWN ABOVE DESKTOP CLOCK)</div>
            <div class="row">
              <input class="os-in" id="ex-name" value="${esc(s.examName)}" placeholder="Exam Name (e.g. JEE / NEET / GATE)"/>
              <input type="date" class="os-in" id="ex-date" value="${esc(s.examDate)}" style="width:170px"/>
              <button class="mono-btn inv" id="ex-save">Save</button>
            </div>
          ` : `
            <textarea id="st-notes-area" style="flex:1;min-height:220px;background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:12px;color:var(--text);font:inherit;line-height:1.55;outline:none;resize:none;user-select:text">${esc(s.studyNotes)}</textarea>
          `}
        </div>
      `;

      body.querySelectorAll("[data-st]").forEach((b) => (b.onclick = () => { studyTab = b.dataset.st; this.studyPlanner(body, ctx); }));

      if (studyTab === "lock") {
        const cut = body.querySelector("#st-cutoff");
        if (cut) cut.onchange = (e) => ctx.saveSilent({ lockCutoffTime: e.target.value });
        const lockBtn = body.querySelector("#st-lock-now");
        if (lockBtn) lockBtn.onclick = () => {
          if (todos.length === 0) { ctx.toast("Add at least 1 task before locking"); return; }
          ctx.updateState({ planLocked: true }, false);
          ctx.toast("Plan Locked! Zero edits allowed.");
          this.studyPlanner(body, ctx);
        };
        const addBtn = body.querySelector("#td-add");
        if (addBtn) addBtn.onclick = () => {
          const sub = body.querySelector("#td-sub").value.trim() || "General";
          const txt = body.querySelector("#td-txt").value.trim();
          if (!txt) return;
          ctx.updateState({ todos: todos.concat({ id: "td-" + Date.now(), subject: sub, text: txt, done: false }) }, false);
          this.studyPlanner(body, ctx);
        };
        body.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
          ctx.updateState({ todos: todos.filter((x) => x.id !== b.dataset.del) }, false);
          this.studyPlanner(body, ctx);
        }));
        body.querySelectorAll("[data-chk]").forEach((b) => (b.onclick = () => {
          ctx.toggleTodoById(b.dataset.chk);
          this.studyPlanner(body, ctx);
        }));
      } else if (studyTab === "syllabus") {
        body.querySelector("#sy-add").onclick = () => {
          const sub = body.querySelector("#sy-sub").value.trim() || "Subject";
          const ch = body.querySelector("#sy-ch").value.trim();
          if (!ch) return;
          ctx.saveSilent({ syllabus: (s.syllabus || []).concat({ id: "sy-" + Date.now(), subject: sub, chapter: ch, done: false }) });
          this.studyPlanner(body, ctx);
        };
        body.querySelectorAll("[data-sychk]").forEach((b) => (b.onclick = () => {
          ctx.saveSilent({ syllabus: (s.syllabus || []).map((c) => c.id === b.dataset.sychk ? Object.assign({}, c, { done: !c.done }) : c) });
          this.studyPlanner(body, ctx);
        }));
      } else if (studyTab === "focus") {
        body.querySelector("#pm-25").onclick = () => { ctx.setPomoDuration(25); this.studyPlanner(body, ctx); };
        body.querySelector("#pm-50").onclick = () => { ctx.setPomoDuration(50); this.studyPlanner(body, ctx); };
        body.querySelector("#pm-tog").onclick = () => { ctx.togglePomo(); this.studyPlanner(body, ctx); };
        body.querySelector("#pm-rst").onclick = () => { ctx.resetPomo(); this.studyPlanner(body, ctx); };
        body.querySelector("#ex-save").onclick = () => {
          const nm = body.querySelector("#ex-name").value.trim().toUpperCase() || "TARGET EXAM";
          const dt = body.querySelector("#ex-date").value || "2027-05-15";
          ctx.updateState({ examName: nm, examDate: dt }, false);
          ctx.toast("Exam countdown updated");
        };
      } else {
        body.querySelector("#st-notes-area").oninput = (e) => ctx.saveSilent({ studyNotes: e.target.value });
      }
    },

    /* 2. CHROME SINGLE BROWSER + STUDY SHIELD */
    chromeGuard(body, ctx) {
      body.innerHTML = `
        <div class="pane">
          <div class="row">
            <input class="os-in" id="ch-url" value="${esc(browserUrl)}" placeholder="Enter study URL or test blocked site..."/>
            <button class="mono-btn inv" id="ch-go">Go</button>
          </div>
          <div class="row" style="flex-wrap:wrap">
            <button class="mono-btn" data-bm="https://youtube.com (Lecture-Only Mode)">YouTube (Lectures Only)</button>
            <button class="mono-btn" data-bm="https://ncert.nic.in">NCERT Portal</button>
            <button class="mono-btn" data-bm="https://gemini.google.com">Gemini Web</button>
            <button class="mono-btn" data-bm="https://adult-site-test.xxx">Test Adult Block</button>
          </div>
          ${blockedAttempt ? `
            <div style="flex:1;border:1px solid var(--border-strong);border-radius:14px;padding:24px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px">
              ${window.LineIcons.sys.shield}
              <h3>Blocked by moring.in Study Shield</h3>
              <p style="font-size:12px;color:var(--text-muted);max-width:380px">
                Access to <strong>${esc(blockedAttempt)}</strong> is permanently blocked at OS DNS &amp; Browser Policy level.
              </p>
              <button class="mono-btn inv" id="ch-back">Back to Safe Study Mode</button>
            </div>
          ` : `
            <div style="flex:1;border:1px solid var(--border);border-radius:14px;padding:24px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px">
              <h3>Single Browser &middot; Distraction-Free</h3>
              <p style="font-size:12px;color:var(--text-muted);max-width:400px">
                Active: <strong>${esc(browserUrl)}</strong><br/>
                YouTube Shorts &amp; Adult/NSFW domains are locked out at system level.
              </p>
            </div>
          `}
        </div>
      `;
      const navigate = (raw) => {
        const val = raw.trim() || "https://youtube.com (Lecture-Only Mode)";
        if (BLOCKED_DOMAINS.some((bad) => val.toLowerCase().includes(bad))) {
          blockedAttempt = val;
          ctx.toast("Blocked by Study Shield");
        } else {
          blockedAttempt = "";
          browserUrl = val;
        }
        this.chromeGuard(body, ctx);
      };
      body.querySelector("#ch-go").onclick = () => navigate(body.querySelector("#ch-url").value);
      body.querySelector("#ch-url").onkeydown = (e) => { if (e.key === "Enter") navigate(e.target.value); };
      body.querySelectorAll("[data-bm]").forEach((b) => (b.onclick = () => navigate(b.dataset.bm)));
      const bk = body.querySelector("#ch-back");
      if (bk) bk.onclick = () => { blockedAttempt = ""; browserUrl = "https://youtube.com (Lecture-Only Mode)"; this.chromeGuard(body, ctx); };
    },

    /* 3. GEMINI AI DOUBT SOLVER */
    geminiTutor(body) {
      body.innerHTML = `
        <div class="pane">
          <div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px">
            ${geminiChat.map((m) => `
              <div style="align-self:${m.role === "user" ? "flex-end" : "flex-start"};max-width:84%;padding:9px 12px;border-radius:11px;border:1px solid var(--border);background:${m.role === "user" ? "var(--inv-bg)" : "var(--surface)"};color:${m.role === "user" ? "var(--inv-fg)" : "var(--text)"};font-size:12.5px;line-height:1.45;user-select:text">
                ${esc(m.text)}
              </div>
            `).join("")}
          </div>
          <div class="row">
            <input class="os-in" id="gm-q" placeholder="Ask any physics, maths, coding doubt..." autocomplete="off"/>
            <button class="mono-btn inv" id="gm-send">Ask</button>
          </div>
        </div>
      `;
      const ask = () => {
        const inp = body.querySelector("#gm-q");
        const q = inp.value.trim(); if (!q) return;
        geminiChat.push({ role: "user", text: q });
        geminiChat.push({ role: "ai", text: "Breakdown for \"" + q + "\": Identify given values, apply core concept, and verify units. (Connects directly to Gemini in native OS)." });
        this.geminiTutor(body);
      };
      body.querySelector("#gm-send").onclick = ask;
      body.querySelector("#gm-q").onkeydown = (e) => { if (e.key === "Enter") ask(); };
    },

    /* 4. STUDENT FILES & PDF READER */
    studentFiles(body, ctx) {
      const list = STUDENT_FILES[curFolder] || [];
      body.innerHTML = `
        <div class="pane">
          <div class="row" style="flex-wrap:wrap">
            ${Object.keys(STUDENT_FILES).map((f) => `<button class="mono-btn ${curFolder === f ? "inv" : ""}" data-fld="${f}">${f}</button>`).join("")}
          </div>
          <div class="grid-2">
            ${list.map((it) => `
              <div class="item-card">
                <div><strong>${esc(it.name)}</strong><div style="font-size:10.5px;color:var(--text-muted)">Study Document</div></div>
                <button class="mono-btn" data-op="${esc(it.name)}">Read</button>
              </div>
            `).join("")}
          </div>
          ${openFile ? `
            <div class="item-card" style="flex-direction:column;align-items:stretch">
              <div class="row" style="justify-content:space-between"><strong>${esc(openFile.name)}</strong><button class="mono-btn" style="height:24px;padding:0 8px" id="fl-x">&times;</button></div>
              <pre style="font-family:var(--font-mono);font-size:11.5px;white-space:pre-wrap;line-height:1.5;user-select:text">${esc(openFile.content)}</pre>
            </div>
          ` : ""}
        </div>
      `;
      body.querySelectorAll("[data-fld]").forEach((b) => (b.onclick = () => { curFolder = b.dataset.fld; openFile = null; this.studentFiles(body, ctx); }));
      body.querySelectorAll("[data-op]").forEach((b) => (b.onclick = () => { openFile = list.find((x) => x.name === b.dataset.op) || null; this.studentFiles(body, ctx); }));
      const x = body.querySelector("#fl-x"); if (x) x.onclick = () => { openFile = null; this.studentFiles(body, ctx); };
    },

    /* 5. WHATSAPP STUDY BRIDGE */
    whatsappStudy(body, ctx) {
      body.innerHTML = `
        <div class="pane">
          <div class="item-card">
            <div><strong>WhatsApp Web (Study Bridge)</strong><div style="font-size:11px;color:var(--text-muted)">Receive class PDFs &amp; teacher notices without touching your phone</div></div>
            <span style="font-family:var(--font-mono);font-size:10.5px;font-weight:700">SYNCED</span>
          </div>
          <div class="item-card"><div><strong>Physics Batch Group</strong><div style="font-size:11px;color:var(--text-muted)">Today's DPP-14.pdf uploaded</div></div><button class="mono-btn" id="wa-save">Save PDF</button></div>
          <div class="item-card"><div><strong>Study Partner</strong><div style="font-size:11px;color:var(--text-muted)">Did you lock tomorrow's tasks yet?</div></div><button class="mono-btn inv" id="wa-open-st">Open Planner</button></div>
        </div>
      `;
      body.querySelector("#wa-save").onclick = () => ctx.toast("Saved DPP-14.pdf to Study Materials");
      body.querySelector("#wa-open-st").onclick = () => ctx.openApp("study");
    },

    /* 6. SETTINGS */
    settings(body, ctx) {
      const s = ctx.getState();
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Auto";
      body.innerHTML = `
        <div class="pane">
          <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted)">MONOCHROME THEME (ONLY BLACK &amp; WHITE)</div>
          <div class="row">
            <button class="mono-btn ${s.theme === "amoled" ? "inv" : ""}" id="ms-am">Ultra AMOLED Black</button>
            <button class="mono-btn ${s.theme === "light" ? "inv" : ""}" id="ms-lt">Pure Light White</button>
          </div>

          <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);margin-top:4px">INTERACTIVE LINE WALLPAPERS (CURSOR TORCH)</div>
          <div class="wall-swatches">
            ${window.LineIcons.WALLPAPERS.map((w, i) => `<button class="wall-sw ${!s.customWallpaper && s.wallIndex === i ? "active" : ""}" data-wp="${i}">${w.name}</button>`).join("")}
          </div>
          <div class="row">
            <label class="mono-btn inv">Upload Wallpaper <input type="file" accept="image/*" id="ms-wl" style="display:none"/></label>
            <button class="mono-btn" id="ms-wlr">Reset Line BG</button>
          </div>

          <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);margin-top:4px">DESKTOP ELEMENTS &amp; DOCK</div>
          <div class="row" style="flex-wrap:wrap">
            <button class="mono-btn ${s.showGhostTodo ? "inv" : ""}" id="ms-gh">Ghost Todos: ${s.showGhostTodo ? "ON" : "OFF"}</button>
            <button class="mono-btn ${s.dockAutoHide ? "inv" : ""}" id="ms-ah">Auto-Hide Dock: ${s.dockAutoHide ? "ON" : "OFF"}</button>
            <button class="mono-btn ${s.laptopMode ? "inv" : ""}" id="ms-lap">Battery: ${s.laptopMode ? "Laptop" : "Hidden"}</button>
            <button class="mono-btn ${s.use24h ? "inv" : ""}" id="ms-24h">Clock: ${s.use24h ? "24H" : "12H"}</button>
            <button class="mono-btn inv" id="ms-tz">TZ: ${tz}</button>
          </div>
          <div class="cp-sl-row">
            <div class="cp-sl-top"><span>Wave ("Laher") Strength</span><strong>${s.waveStrength}%</strong></div>
            <input type="range" min="15" max="75" value="${s.waveStrength}" id="ms-wav"/>
          </div>
          <div class="row" style="margin-top:4px">
            <button class="mono-btn" id="ms-rst">Reset All Defaults</button>
          </div>
        </div>
      `;
      body.querySelector("#ms-am").onclick = () => { ctx.updateState({ theme: "amoled" }, false); this.settings(body, ctx); };
      body.querySelector("#ms-lt").onclick = () => { ctx.updateState({ theme: "light" }, false); this.settings(body, ctx); };
      body.querySelectorAll("[data-wp]").forEach((b) => (b.onclick = () => { ctx.updateState({ wallIndex: Number(b.dataset.wp), customWallpaper: "" }, false); this.settings(body, ctx); }));
      body.querySelector("#ms-wlr").onclick = () => { ctx.updateState({ wallIndex: 1, customWallpaper: "" }, false); this.settings(body, ctx); };
      body.querySelector("#ms-wl").onchange = (e) => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        const r = new FileReader();
        r.onload = () => { ctx.updateState({ customWallpaper: r.result }, false); ctx.toast("Wallpaper applied"); };
        r.readAsDataURL(f);
      };
      body.querySelector("#ms-gh").onclick = () => { ctx.updateState({ showGhostTodo: !s.showGhostTodo }, false); this.settings(body, ctx); };
      body.querySelector("#ms-ah").onclick = () => { ctx.updateState({ dockAutoHide: !s.dockAutoHide }, false); this.settings(body, ctx); };
      body.querySelector("#ms-lap").onclick = () => { ctx.updateState({ laptopMode: !s.laptopMode }, false); this.settings(body, ctx); };
      body.querySelector("#ms-24h").onclick = () => { ctx.updateState({ use24h: !s.use24h }, false); this.settings(body, ctx); };
      body.querySelector("#ms-tz").onclick = () => ctx.toast("Auto Timezone syncs automatically on Linux OS");
      body.querySelector("#ms-wav").oninput = (e) => ctx.saveSilent({ waveStrength: Number(e.target.value) });
      body.querySelector("#ms-rst").onclick = () => { ctx.resetAll(); this.settings(body, ctx); };
    }
  };
})();