/**
 * moring.in OS Bridge v2
 * Preview mode: full local persistence + simulated live OS stats.
 * Native OS mode (Labwc + WebKitGTK): forwards actions to real system backend.
 */
(function () {
  const KEY = "moring_silk_v2_state";
  const DEFAULTS = {
    layout: "float",
    mode: "dark",
    perf: "glass",
    accent: "#8b5cf6",
    wallpaper: "nebula",
    customWallpaper: "",
    dockSize: 46,
    radius: 18,
    glassAlpha: 72,
    volume: 75,
    brightness: 100,
    wifi: true,
    bluetooth: true,
    installedStoreApps: [],
    widgets: { clock: true, stats: true, notes: true },
    noteText: "moring.in OS - Silk v2\n- Open Silk Files, Store, or Studio\n- Drag windows & customize Dock size\n- Click Top Clock for Calendar & Alerts",
    notifications: [
      { id: "n1", title: "Welcome to Silk Shell v2", body: "Window manager, Silk Files & App Store are live.", time: "Just now" },
      { id: "n2", title: "System Optimal", body: "moring.in OS engine running smoothly.", time: "1m ago" }
    ]
  };

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      return Object.assign({}, DEFAULTS, saved || {}, {
        widgets: Object.assign({}, DEFAULTS.widgets, (saved && saved.widgets) || {}),
        installedStoreApps: Array.isArray(saved && saved.installedStoreApps) ? saved.installedStoreApps : [],
        notifications: Array.isArray(saved && saved.notifications) ? saved.notifications : DEFAULTS.notifications.slice()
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
      const cur = read();
      const next = Object.assign({}, cur, patch || {}, {
        widgets: Object.assign({}, cur.widgets, (patch && patch.widgets) || {})
      });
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
    },

    runAction(actionId, payload) {
      if (this.isNativeOS()) {
        window.webkit.messageHandlers.moring.postMessage(JSON.stringify({ action: actionId, payload: payload || null }));
      }
      return Promise.resolve(`Action "${actionId}" completed.`);
    },

    getLiveStats() {
      if (this.isNativeOS() && window.__MORING_STATS__) return window.__MORING_STATS__;
      const j = Math.floor(Math.random() * 5);
      const ramUsed = 285 + j * 7;
      const ramTotal = 4096;
      return {
        cpu: 3 + j,
        ramUsed,
        ramTotal,
        ramPct: Math.round((ramUsed / ramTotal) * 100),
        battery: "94%"
      };
    }
  };
})();