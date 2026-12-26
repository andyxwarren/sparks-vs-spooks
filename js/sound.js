// Every sound is made here from simple tones, so there are no sound files to load.
const Sound = (() => {
  let ctx = null, out = null, tune = null, beat = 0;
  const last = {};

  // browsers only allow sound after the first touch
  function wake() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
      }
      if (ctx.state !== 'running') ctx.resume();
    } catch {}
  }
  addEventListener('pointerdown', wake, true);
  addEventListener('touchend', wake, true);

  // one note: slides from one pitch to another while it fades
  function note(from, to, length, { wave = 'sine', loud = 0.2, after = 0 } = {}) {
    if (!ctx || !Save.sound || ctx.state !== 'running') return;
    const t = ctx.currentTime + after, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(loud, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain); gain.connect(out);
    osc.start(t); osc.stop(t + length + 0.02);
  }
  const run = (pitches, gap, opts) => pitches.forEach((p, i) => note(p, p, gap * 1.8, { ...opts, after: i * gap }));

  const sounds = {
    tap:     () => note(620, 760, 0.07, { loud: 0.12 }),
    zap:     () => note(1400, 500, 0.07, { wave: 'square', loud: 0.025 }),
    hero:    () => note(900, 1500, 0.08, { wave: 'triangle', loud: 0.05 }),
    gum:     () => note(240, 520, 0.12, { loud: 0.12 }),
    rocket:  () => note(300, 900, 0.25, { wave: 'sawtooth', loud: 0.04 }),
    boom:    () => { note(150, 45, 0.3, { wave: 'triangle', loud: 0.3 }); note(90, 40, 0.35, { wave: 'square', loud: 0.05 }); },
    fridge:  () => note(1800, 2400, 0.12, { loud: 0.03 }),
    hoover:  () => note(180, 420, 0.4, { wave: 'sawtooth', loud: 0.05 }),
    pop:     () => note(500, 1100, 0.09, { loud: 0.12 }),
    clang:   () => note(1250, 1180, 0.16, { wave: 'triangle', loud: 0.08 }),
    coin:    () => run([988, 1319], 0.06, { wave: 'triangle', loud: 0.1 }),
    surprise:() => run([659, 784, 988, 1319], 0.06, { wave: 'triangle', loud: 0.14 }),
    build:   () => run([330, 440, 660], 0.06, { wave: 'triangle', loud: 0.16 }),
    power:   () => run([440, 660, 880, 1320], 0.05, { loud: 0.18 }),
    woof:    () => { note(320, 160, 0.09, { wave: 'square', loud: 0.07 }); note(340, 150, 0.1, { wave: 'square', loud: 0.07, after: 0.14 }); },
    ouch:    () => note(300, 110, 0.35, { wave: 'triangle', loud: 0.25 }),
    wave:    () => { note(400, 620, 0.35, { loud: 0.12 }); note(620, 380, 0.45, { loud: 0.12, after: 0.35 }); },   // woo-ooo
    boss:    () => run([147, 139, 131, 98], 0.2, { wave: 'sawtooth', loud: 0.1 }),
    win:     () => run([523, 659, 784, 1047, 784, 1047], 0.12, { wave: 'triangle', loud: 0.2 }),
    lose:    () => run([392, 349, 311, 262], 0.2, { loud: 0.18 }),
    star:    () => run([1047, 1568], 0.08, { wave: 'triangle', loud: 0.16 }),
    no:      () => note(200, 170, 0.12, { wave: 'square', loud: 0.05 }),
  };
  // the same sound twice at the same moment only plays once, so big battles don't roar
  function play(name) {
    const t = performance.now();
    if (t - (last[name] || 0) < 55) return;
    last[name] = t;
    sounds[name]();
  }

  // ---------- quiet background tune: tiptoeing plucks in a minor key ----------
  const bass = [110, 110, 87.3, 98], bell = [440, 523, 659, 523, 587, 523, 440, 0, 349, 440, 523, 440, 494, 440, 392, 0];
  function music(on) {
    clearInterval(tune); tune = null;
    if (!on) return;
    beat = 0;
    tune = setInterval(() => {
      if (document.hidden) return;
      const bar = Math.floor(beat / 8) % 4;
      if (beat % 4 === 0) note(bass[bar], bass[bar], 0.35, { wave: 'triangle', loud: 0.07 });
      const n = bell[beat % 16];
      if (n && (beat % 64 < 40 || beat % 2 === 0)) note(n, n, 0.3, { loud: 0.035 });
      beat++;
    }, 270);
  }

  return { play, music };
})();
