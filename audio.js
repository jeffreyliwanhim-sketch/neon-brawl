/* =========================================================
   音效與晶片音樂（純程序生成，不需外部檔案）
   ========================================================= */
NB.Audio = (function () {
  let ctx = null;
  let master, musicBus, sfxBus;
  let started = false;
  let muted = false;
  let noiseBuf = null;

  let timer = null;
  let step = 0;
  let nextNoteTime = 0;
  let scale = [0, 2, 5, 7, 9, 12, 14];
  let bpm = 140;
  let playing = false;

  function makeNoise(c) {
    const len = Math.floor(c.sampleRate * 0.4);
    const b = c.createBuffer(1, len, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function init() {
    if (started) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0.34;
    musicBus.connect(master);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.75;
    sfxBus.connect(master);

    noiseBuf = makeNoise(ctx);
    started = true;
  }

  function resume() {
    init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function now() {
    return ctx ? ctx.currentTime : 0;
  }

  /* --------- 基礎音源 --------- */
  function tone(freq, dur, type, gain, slideTo, bus) {
    if (!ctx || muted) return;
    const t = now();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus || sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, gain, filterFreq, type, fslide) {
    if (!ctx || muted) return;
    const t = now();
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.setValueAtTime(filterFreq || 1200, t);
    if (fslide) f.frequency.exponentialRampToValueAtTime(Math.max(80, fslide), t + dur);
    f.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain || 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(sfxBus);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  /* --------- 音效 --------- */
  const SFX = {
    punch() { noise(0.09, 0.35, 900, 'bandpass', 300); tone(150, 0.09, 'square', 0.22, 60); },
    kick() { noise(0.13, 0.4, 600, 'bandpass', 180); tone(110, 0.14, 'triangle', 0.3, 45); },
    sweep() { noise(0.18, 0.3, 420, 'lowpass', 140); tone(80, 0.18, 'sine', 0.3, 40); },
    block() { noise(0.1, 0.3, 2600, 'highpass', 1200); tone(320, 0.07, 'square', 0.14, 180); },
    parry() { tone(880, 0.12, 'square', 0.2, 1760); tone(1320, 0.18, 'triangle', 0.12, 2200); },
    whiff() { noise(0.12, 0.16, 1800, 'highpass', 700); },
    special() { tone(220, 0.22, 'sawtooth', 0.22, 660); noise(0.2, 0.2, 900, 'bandpass', 2400); },
    super() {
      tone(110, 0.5, 'sawtooth', 0.26, 880);
      tone(220, 0.45, 'square', 0.14, 1320);
      noise(0.5, 0.2, 500, 'lowpass', 4000);
    },
    hitheavy() { noise(0.2, 0.45, 500, 'lowpass', 120); tone(70, 0.22, 'sine', 0.4, 32); },
    ko() {
      tone(440, 0.5, 'square', 0.22, 110);
      setTimeout(() => tone(220, 0.7, 'sawtooth', 0.18, 55), 160);
    },
    jump() { noise(0.08, 0.12, 1600, 'highpass', 600); },
    land() { noise(0.1, 0.18, 300, 'lowpass', 90); },
    ui() { tone(740, 0.05, 'square', 0.12, 980); },
    confirm() { tone(660, 0.07, 'square', 0.14); setTimeout(() => tone(990, 0.1, 'square', 0.14), 70); },
    coin() { tone(988, 0.07, 'square', 0.14); setTimeout(() => tone(1319, 0.2, 'square', 0.16), 70); },
    shield() { tone(420, 0.28, 'sine', 0.2, 1100); tone(840, 0.3, 'triangle', 0.1, 1700); },
    shieldoff() { tone(900, 0.16, 'sine', 0.12, 300); },
    shieldhit() { tone(1500, 0.07, 'square', 0.13, 700); noise(0.07, 0.2, 3400, 'highpass', 1800); },
    ready() { tone(660, 0.09, 'square', 0.16); setTimeout(() => tone(880, 0.09, 'square', 0.16), 80); setTimeout(() => tone(1320, 0.18, 'square', 0.18), 160); },
    bell() { tone(1180, 0.5, 'triangle', 0.2, 1170); tone(590, 0.6, 'sine', 0.18, 585); },
    round() { tone(300, 0.16, 'square', 0.16); setTimeout(() => tone(400, 0.1, 'square', 0.16), 120); setTimeout(() => tone(600, 0.2, 'square', 0.18), 220); },
  };

  function sfx(name) {
    if (!started) return;
    if (muted) return;
    const fn = SFX[name];
    if (fn) fn();
  }

  /* --------- 晶片音樂 --------- */
  function midi(n) {
    return 440 * Math.pow(2, (n - 9) / 12);
  }

  function scheduleStep(s, t) {
    const spb = 60 / bpm / 4; // 16 分音符
    const bar = Math.floor(s / 16) % 4;
    const root = [0, 0, 5, 3][bar];
    const beat = s % 16;

    // 低音
    if (beat % 2 === 0) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(midi(28 + root + (beat % 8 === 4 ? 7 : 0)), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + spb * 1.6);
      o.connect(g).connect(musicBus);
      o.start(t);
      o.stop(t + spb * 1.8);
    }

    // 主旋律：用音階跳躍
    if (beat % 2 === 1 || beat === 0) {
      const idx = (s * 3 + Math.floor(s / 8)) % scale.length;
      const oct = beat === 0 ? 12 : 0;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(midi(52 + scale[idx] + root + oct), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.17, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + spb * 1.2);
      o.connect(g).connect(musicBus);
      o.start(t);
      o.stop(t + spb * 1.4);
    }

    // 鼓
    if (beat % 4 === 0) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.1);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g).connect(musicBus);
      o.start(t);
      o.stop(t + 0.16);
      noise(0.05, 0.09, 3200, 'highpass');
    }
    if (beat === 4 || beat === 12) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 1400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      src.connect(f).connect(g).connect(musicBus);
      src.start(t);
      src.stop(t + 0.14);
    }
    if (beat % 2 === 0) noise(0.03, 0.04, 7000, 'highpass');
  }

  function scheduler() {
    if (!ctx || !playing) return;
    const spb = 60 / bpm / 4;
    while (nextNoteTime < ctx.currentTime + 0.2) {
      scheduleStep(step, nextNoteTime);
      nextNoteTime += spb;
      step = (step + 1) % 64;
    }
  }

  function startMusic(key) {
    init();
    if (!ctx) return;
    scale = NB.SCALES[key] || NB.SCALES.A;
    resume();
    playing = true;
    step = 0;
    nextNoteTime = ctx.currentTime + 0.08;
    if (!timer) timer = setInterval(scheduler, 60);
  }

  function stopMusic() { playing = false; }

  function setMuted(v) {
    muted = v;
    if (master) master.gain.value = v ? 0 : 0.9;
  }

  return {
    init, resume, sfx, startMusic, stopMusic, setMuted,
    isMuted: () => muted,
    get ready() { return started; },
  };
})();
