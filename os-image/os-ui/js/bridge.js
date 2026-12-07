(function () {
  const KEY = "moring_student_flagship_v2";
  const DEFAULTS = {
    theme: "amoled",
    perf: "glass",
    wallIndex: 1,
    customWallpaper: "",
    volume: 70,
    brightness: 100,
    wifi: true,
    bluetooth: true,
    eyeCare: false,
    laptopMode: true,
    use24h: false,
    dockAutoHide: false,
    waveStrength: 45,
    trackIdx: 0,
    showGhostTodo: true,

    // Target Exam Hairline Countdown
    examName: "TARGET EXAM",
    examDate: "2027-05-15",

    // Student Tomorrow-Lock & Streak
    streakCount: 4,
    lastStreakDate: "",
    lockCutoffTime: "22:30",
    planLocked: false,
    todos: [
      { id: "td1", subject: "Physics", text: "Electrostatics NCERT + 25 PYQs", done: false },
      { id: "td2", subject: "Maths",   text: "Definite Integration lecture & sheet", done: false },
      { id: "td3", subject: "Coding",  text: "Solve 3 DSA problems", done: true }
    ],
    syllabus: [
      { id: "sy1", subject: "Physics",   chapter: "Electrostatics & Capacitance", done: true },
      { id: "sy2", subject: "Physics",   chapter: "Current Electricity", done: false },
      { id: "sy3", subject: "Maths",     chapter: "Calculus - Integration", done: false },
      { id: "sy4", subject: "Chemistry", chapter: "Chemical Kinetics", done: true }
    ],
    studyNotes: "moring.in Student Notes\n- Focus on high-weightage chapters first\n- Lock tomorrow's todo list before cutoff time",
    notifications: [
      { id: "nf1", title: "Study Shield Active", body: "Adult sites & Shorts permanently blocked.", time: "Now" }
    ]
  };

  function read() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "null");
      return Object.assign({}, DEFAULTS, s || {}, {
        todos: Array.isArray(s && s.todos) ? s.todos : DEFAULTS.todos.slice(),
        syllabus: Array.isArray(s && s.syllabus) ? s.syllabus : DEFAULTS.syllabus.slice(),
        notifications: Array.isArray(s && s.notifications) ? s.notifications : DEFAULTS.notifications.slice()
      });
    } catch (_) {
      return Object.assign({}, DEFAULTS);
    }
  }

  function write(next) {
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (_) {}
  }

  window.MoringBridge = {
    isNativeOS() {
      return Boolean(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.moring);
    },
    getState() { return read(); },
    setState(patch) {
      const next = Object.assign({}, read(), patch || {});
      write(next);
      if (this.isNativeOS()) {
        window.webkit.messageHandlers.moring.postMessage(JSON.stringify({ action: "setState", state: next }));
      }
      return next;
    },
    resetState() {
      try { localStorage.removeItem(KEY); } catch (_) {}
      return read();
    },
    launchNative(appId) {
      if (this.isNativeOS()) {
        window.webkit.messageHandlers.moring.postMessage(JSON.stringify({ action: "launchApp", appId }));
        return true;
      }
      return false;
    }
  };
})();