window.LineIcons = {
  brand: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7.5 16V8.5l4.5 5 4.5-5V16" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  app(id) {
    const map = {
      chrome:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M12 8.5h8.2M8.9 13.8L4.8 6.7M15.1 13.8l-4.1 7.1"/></svg>`,
      study:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
      gemini:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 2c1.5 6 4 8.5 10 10-6 1.5-8.5 4-10 10-1.5-6-4-8.5-10-10 6-1.5 8.5-4 10-10z" stroke-linejoin="round"/></svg>`,
      files:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>`,
      whatsapp: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
      settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`
    };
    return map[id] || map.study;
  },

  sys: {
    search: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>`,
    wifi: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M5 12.55a11 11 0 0 1 14.08 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/></svg>`,
    bt: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6.5 6.5l11 11L12 23V1l5.5 5.5-11 11"/></svg>`,
    vol: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`,
    sun: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>`,
    moon: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
    sliders: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/></svg>`,
    eye: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>`,
    timer: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9 2h6"/></svg>`,
    shield: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    camera: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`,
    lock: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
    expand: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>`,
    min: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M5 12h14"/></svg>`,
    max: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>`,
    close: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
    play: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6 4l14 8-14 8V4z"/></svg>`,
    pause: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
    next: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M5 4l10 8-10 8V4zM19 5v14"/></svg>`
  },

  // Minimal Geometric Line Wallpapers (Rendered in Dual Base + Cursor Torch Layers)
  WALLPAPERS: [
    { name: "Pure Void",     svg: "" },
    { name: "Wave Lines",    svg: `<svg class="wall-svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke-width="1.3"><path d="M-100 320 C 480 120, 1120 520, 2020 200"/><path d="M-100 400 C 500 200, 1140 600, 2020 280"/><path d="M-100 660 C 480 460, 1120 880, 2020 520"/><path d="M-100 740 C 520 540, 1160 940, 2020 600"/><path d="M-100 820 C 560 620, 1200 980, 2020 680"/></g></svg>` },
    { name: "Orbit Rings",   svg: `<svg class="wall-svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke-width="1.3"><circle cx="1360" cy="540" r="180"/><circle cx="1360" cy="540" r="320"/><circle cx="1360" cy="540" r="480"/><circle cx="1360" cy="540" r="660"/><line x1="0" y1="540" x2="1920" y2="540"/><line x1="1360" y1="0" x2="1360" y2="1080"/></g></svg>` },
    { name: "Arch Grid",     svg: `<svg class="wall-svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice"><defs><pattern id="ag-p" width="76" height="76" patternUnits="userSpaceOnUse"><path d="M 76 0 L 0 0 0 76" fill="none" stroke-width="1.1"/></pattern></defs><rect width="1920" height="1080" fill="url(#ag-p)"/></svg>` },
    { name: "Horizon Cross", svg: `<svg class="wall-svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke-width="1.3"><line x1="240" y1="0" x2="240" y2="1080"/><line x1="960" y1="0" x2="960" y2="1080"/><line x1="0" y1="840" x2="1920" y2="840"/><circle cx="240" cy="840" r="160"/><circle cx="960" cy="540" r="240"/></g></svg>` }
  ]
};