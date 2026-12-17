/* ============================================================
   AfterJob — Notification tone engine
   ------------------------------------------------------------
   All tones are synthesized with the Web Audio API at runtime,
   so the repo ships zero audio files and works offline.
   The user picks their tone in Settings → Notifications.
   ============================================================ */

const AJTones = (() => {
  "use strict";

  /* ---------- Tone catalog ----------
     id        : stored in settings (localStorage)
     name/desc : shown in the tone picker UI
  */
  const catalog = [
    { id: "steel-chime",  name: "Steel Chime",  desc: "Bright two-note chime. The AfterJob default." },
    { id: "copper-bell",  name: "Copper Bell",  desc: "Warm single bell with a long, easy tail." },
    { id: "double-ping",  name: "Double Ping",  desc: "Two quick pings. Subtle and office-friendly." },
    { id: "marimba-drop", name: "Marimba Drop", desc: "Soft wooden two-note fall. Low-key but clear." },
    { id: "wrench-tap",   name: "Wrench Tap",   desc: "Two metallic taps. Made for the trades." },
    { id: "urgent-pulse", name: "Urgent Pulse", desc: "Insistent minor-third pulse. Built for 1–3★ alerts." },
  ];

  let ctx = null;

  /* Get (or create) the AudioContext and make sure it is running.
     Browsers only allow audio after a user gesture — the app calls
     unlock() on the first pointerdown, and every play() attempt also
     resumes a suspended context. */
  function ac() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      try { ctx = new AC(); } catch (e) { return null; }
    }
    if (ctx.state === "suspended") { ctx.resume().catch(() => {}); }
    return ctx;
  }

  function unlock() { ac(); }

  /* ---------- helpers ---------- */

  // One enveloped oscillator note.
  function note(c, out, { type = "sine", freq, freqEnd = null, t, dur, vol = 0.4 }) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // Short filtered noise burst (for the metallic "tap" tones).
  let noiseBuf = null;
  function tap(c, out, { t, dur = 0.05, freq = 2400, q = 9, vol = 0.5 }) {
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, Math.ceil(c.sampleRate * 0.06), c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    const bp = c.createBiquadFilter();
    const g = c.createGain();
    src.buffer = noiseBuf;
    bp.type = "bandpass";
    bp.frequency.value = freq;
    bp.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(out);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  /* ---------- tone recipes ----------
     Each receives (audioCtx, masterOut, t0). Keep levels modest so
     multi-note tones never clip. */
  const recipes = {
    "steel-chime": (c, out, t) => {
      note(c, out, { type: "sine", freq: 880,      t,           dur: 0.55, vol: 0.32 });
      note(c, out, { type: "sine", freq: 1318.51,  t: t + 0.13, dur: 0.85, vol: 0.28 });
      note(c, out, { type: "sine", freq: 1760,     t: t + 0.13, dur: 0.35, vol: 0.08 });
    },
    "copper-bell": (c, out, t) => {
      note(c, out, { type: "sine", freq: 659.25, t, dur: 1.5, vol: 0.30 });
      note(c, out, { type: "sine", freq: 664.0,  t, dur: 1.4, vol: 0.12 }); // beating detune = warmth
      note(c, out, { type: "sine", freq: 1648,   t, dur: 0.9, vol: 0.10 }); // inharmonic partial
    },
    "double-ping": (c, out, t) => {
      note(c, out, { type: "triangle", freq: 1046.5, t,           dur: 0.14, vol: 0.34 });
      note(c, out, { type: "triangle", freq: 1046.5, t: t + 0.17, dur: 0.20, vol: 0.30 });
    },
    "marimba-drop": (c, out, t) => {
      note(c, out, { type: "triangle", freq: 659.25, t,           dur: 0.30, vol: 0.36 });
      note(c, out, { type: "triangle", freq: 523.25, t: t + 0.17, dur: 0.55, vol: 0.34 });
      note(c, out, { type: "sine",     freq: 261.63, t: t + 0.17, dur: 0.40, vol: 0.10 });
    },
    "wrench-tap": (c, out, t) => {
      tap(c, out, { t,            freq: 2350, vol: 0.55 });
      tap(c, out, { t: t + 0.16,  freq: 1980, vol: 0.50 });
    },
    "urgent-pulse": (c, out, t) => {
      // A4 → F4 pair, twice. Distinct "pay attention" shape.
      note(c, out, { type: "triangle", freq: 440,   t,           dur: 0.15, vol: 0.34 });
      note(c, out, { type: "triangle", freq: 349.23, t: t + 0.18, dur: 0.22, vol: 0.34 });
      note(c, out, { type: "triangle", freq: 440,   t: t + 0.48, dur: 0.15, vol: 0.30 });
      note(c, out, { type: "triangle", freq: 349.23, t: t + 0.66, dur: 0.30, vol: 0.30 });
    },
  };

  /* ---------- public API ---------- */

  // Play a tone by id. volume: 0..1 (perceptual curve applied).
  function play(id, opts = {}) {
    const volume = Math.min(1, Math.max(0, typeof opts.volume === "number" ? opts.volume : 0.8));
    if (volume <= 0) return;
    const c = ac();
    if (!c) return;
    const recipe = recipes[id] || recipes["steel-chime"];
    const out = c.createGain();
    out.gain.value = volume * volume;
    out.connect(c.destination);
    try {
      recipe(c, out, c.currentTime + 0.02);
    } catch (e) {
      /* audio must never break the app */
    }
    // let the master gain node go after the longest tone finishes
    setTimeout(() => { try { out.disconnect(); } catch (e) {} }, 2200);
  }

  function preview(id, volume) { play(id, { volume }); }

  function getTone(id) {
    return catalog.find((t) => t.id === id) || catalog[0];
  }

  return { catalog, play, preview, unlock, getTone };
})();
