(function () {
  const TRACKS = [
    { title: "Deep Focus Noise", artist: "Study Audio", freq: 110, harmonic: 165 },
    { title: "Monochrome Rain",  artist: "Calm Wave",   freq: 130.8, harmonic: 196 },
    { title: "Zero Distraction", artist: "Alpha Tone",  freq: 98, harmonic: 147 }
  ];

  let ac = null, osc1 = null, osc2 = null, gain = null, playing = false;

  window.MinMedia = {
    TRACKS,
    isPlaying() { return playing; },
    start(idx, volPct) {
      this.stop();
      const t = TRACKS[(idx + TRACKS.length) % TRACKS.length];
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        ac = new Ctx(); gain = ac.createGain();
        gain.gain.value = ((volPct || 70) / 100) * 0.04;
        osc1 = ac.createOscillator(); osc2 = ac.createOscillator();
        osc1.type = "sine"; osc2.type = "triangle";
        osc1.frequency.value = t.freq; osc2.frequency.value = t.harmonic;
        const filt = ac.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 320;
        osc1.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(ac.destination);
        osc1.start(); osc2.start();
      } catch (_) {}
      playing = true;
    },
    setVolume(volPct) {
      if (gain && ac) gain.gain.setTargetAtTime(((volPct || 0) / 100) * 0.04, ac.currentTime, 0.05);
    },
    stop() {
      try { if (osc1) osc1.stop(); if (osc2) osc2.stop(); if (ac) ac.close(); } catch (_) {}
      ac = osc1 = osc2 = gain = null; playing = false;
    },
    toggle(idx, volPct) { if (playing) this.stop(); else this.start(idx, volPct); return playing; }
  };
})();