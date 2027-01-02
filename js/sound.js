// All sound effects and music, made in code (no audio files needed)
const Sound = {
  on: { sound: true, music: true },
  theme: null,
  last: {},
  // makes short or soft effects as easy to hear as the others
  loud: { tap: 2.5, talkFoe: 2, spark: 1.7, flash: 2.2, hit: 4.5, blocked: 5, poof: 2.8, hurt: 4.5, throw: 6,
    skate: 3, push: 4, thud: 2, warn: 2.5, roots: 4, slam: 2, shield: 2.2, mirror: 2.5 },
  boost: 1,

  init() {
    try { Object.assign(this.on, JSON.parse(localStorage.getItem('fuzzlekins-audio'))); } catch (err) { /* private mode */ }
    // Browsers only allow sound after the first tap or key press
    const wake = () => this.wake();
    ['pointerup', 'touchend', 'click', 'keydown'].forEach(type => addEventListener(type, wake, true));
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend();
      else this.ctx.resume();
    });
    document.addEventListener('click', e => {
      if (e.target.closest('button') && e.target.id !== 'attack') this.play('tap');
    });
    [['sound', 'Sounds'], ['music', 'Music']].forEach(([kind, label]) => {
      const button = document.getElementById('toggle-' + kind);
      const draw = () => {
        button.textContent = `${label}: ${this.on[kind] ? 'On' : 'Off'}`;
        button.classList.toggle('off', !this.on[kind]);
        button.setAttribute('aria-pressed', this.on[kind]);
      };
      button.addEventListener('click', () => {
        button.blur();
        this.on[kind] = !this.on[kind];
        try { localStorage.setItem('fuzzlekins-audio', JSON.stringify(this.on)); } catch (err) { /* private mode */ }
        if (this.ctx) this.setVolumes();
        draw();
      });
      draw();
    });
  },

  wake() {
    if (!this.ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      this.setup(new Audio());
      setInterval(() => this.playMusic(0.4), 120);
    }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume();
  },

  setup(ctx) {
    this.ctx = ctx;
    const out = ctx.createDynamicsCompressor();         // keeps busy fights from getting too loud
    out.connect(ctx.destination);
    this.effects = ctx.createGain();
    this.effects.connect(out);
    this.tune = ctx.createGain();
    this.tune.connect(out);
    this.hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.setVolumes();
  },

  setVolumes() {
    const now = this.ctx.currentTime;
    this.effects.gain.setTargetAtTime(this.on.sound ? 0.6 : 0, now, 0.02);
    this.tune.gain.setTargetAtTime(this.on.music ? 0.4 : 0, now, 0.1);
  },

  // One note that can slide from one pitch to another
  note(from, to, length, { type = 'sine', volume = 0.3, wait = 0, at, into } = {}) {
    const start = at === undefined ? this.ctx.currentTime + wait : at;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume * (into ? 1 : this.boost), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain);
    gain.connect(into || this.effects);
    osc.start(start);
    osc.stop(start + length + 0.02);
  },

  // A puff of noise: thumps, whooshes and snow
  puff(length, pitch, { volume = 0.3, wait = 0, at, into, type = 'lowpass' } = {}) {
    const start = at === undefined ? this.ctx.currentTime + wait : at;
    const source = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    source.buffer = this.hiss;
    filter.type = type;
    filter.frequency.value = pitch;
    gain.gain.setValueAtTime(volume * (into ? 1 : this.boost), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(into || this.effects);
    source.start(start);
    source.stop(start + length);
  },

  chime(notes, step, options) {
    notes.forEach((n, i) => this.note(n, n, 0.45, { type: 'triangle', volume: 0.25, wait: i * step, ...options }));
  },

  list: {
    tap: s => s.note(520, 700, 0.07, { type: 'triangle', volume: 0.2 }),
    talkPip: s => { s.note(620, 760, 0.07, { type: 'triangle', volume: 0.2 }); s.note(700, 560, 0.08, { type: 'triangle', volume: 0.2, wait: 0.09 }); },
    talkElder: s => { s.note(230, 190, 0.12, { type: 'triangle', volume: 0.35 }); s.note(210, 250, 0.12, { type: 'triangle', volume: 0.35, wait: 0.13 }); },
    talkFoe: s => { s.note(160, 110, 0.14, { type: 'sawtooth', volume: 0.16 }); s.note(130, 170, 0.12, { type: 'sawtooth', volume: 0.16, wait: 0.15 }); },
    spark: s => { s.note(1300, 420, 0.13, { type: 'triangle', volume: 0.28 }); s.note(2400, 1200, 0.08, { volume: 0.1 }); },
    ready: s => s.chime([880, 1320], 0.06, { volume: 0.16 }),
    flash: s => { s.note(300, 1500, 0.3, { type: 'triangle', volume: 0.35 }); s.puff(0.4, 3500, { volume: 0.25 }); },
    hit: s => { s.note(420, 170, 0.1, { type: 'square', volume: 0.13 }); s.puff(0.07, 1600, { volume: 0.22 }); },
    blocked: s => s.note(1700, 1500, 0.12, { type: 'square', volume: 0.07 }),
    poof: s => { s.puff(0.3, 1100, { volume: 0.4 }); s.note(500, 90, 0.28, { type: 'triangle', volume: 0.3 }); },
    hurt: s => { s.note(520, 210, 0.22, { type: 'square', volume: 0.16 }); s.puff(0.12, 700, { volume: 0.35 }); },
    knockout: s => [440, 370, 311, 220].forEach((n, i) => s.note(n, n * 0.94, 0.28, { type: 'triangle', volume: 0.3, wait: i * 0.16 })),
    throw: s => s.puff(0.2, 1400, { volume: 0.3, type: 'bandpass' }),
    puff: s => { s.note(190, 520, 0.75, { type: 'triangle', volume: 0.2 }); s.note(300, 300, 0.1, { type: 'square', volume: 0.07 }); },
    spit: s => { s.note(620, 170, 0.13, { type: 'triangle', volume: 0.35 }); s.puff(0.16, 1800, { volume: 0.3, type: 'bandpass' }); },
    splat: s => { s.puff(0.18, 1300, { volume: 0.45 }); s.note(260, 120, 0.1, { volume: 0.25 }); },
    mistAway: s => { s.puff(0.6, 2400, { volume: 0.4, type: 'bandpass' }); s.note(420, 980, 0.35, { type: 'sine', volume: 0.18 }); },
    mistBack: s => { s.puff(0.7, 700, { volume: 0.3 }); s.note(520, 300, 0.4, { type: 'sine', volume: 0.12 }); },
    mistPass: s => s.puff(0.22, 900, { volume: 0.3, type: 'bandpass' }),
    moan: s => { s.note(240, 330, 0.45, { type: 'sine', volume: 0.3 }); s.note(330, 200, 0.5, { type: 'sine', volume: 0.25, wait: 0.42 }); },
    swoop: s => { s.note(700, 220, 0.4, { type: 'sine', volume: 0.3 }); s.puff(0.4, 1500, { volume: 0.3, type: 'bandpass' }); },
    warn: s => { s.note(300, 300, 0.1, { type: 'square', volume: 0.1 }); s.note(300, 300, 0.1, { type: 'square', volume: 0.1, wait: 0.16 }); },
    roots: s => { s.note(110, 180, 0.3, { type: 'sawtooth', volume: 0.2 }); s.puff(0.25, 500, { volume: 0.4 }); },
    slam: s => { s.note(130, 38, 0.5, { volume: 0.8 }); s.puff(0.45, 320, { volume: 0.8 }); },
    skate: s => { s.puff(0.45, 3200, { volume: 0.35, type: 'bandpass' }); s.note(900, 1900, 0.3, { type: 'triangle', volume: 0.1 }); },
    squelch: s => { s.puff(0.13, 420, { volume: 0.3 }); s.note(150, 260, 0.1, { type: 'sine', volume: 0.12, wait: 0.03 }); },
    push: s => s.puff(0.3, 900, { volume: 0.4, type: 'bandpass' }),
    thud: s => { s.note(190, 70, 0.18, { volume: 0.5 }); s.puff(0.12, 900, { volume: 0.4 }); s.note(1900, 1300, 0.12, { type: 'triangle', volume: 0.08 }); },
    lock: s => { s.note(150, 90, 0.16, { volume: 0.5 }); s.chime([784, 1175, 1568], 0.07, { volume: 0.2 }); },
    shield: s => { s.note(200, 640, 0.5, { type: 'triangle', volume: 0.25 }); s.note(302, 966, 0.5, { type: 'triangle', volume: 0.15 }); },
    chip: s => { s.note(1500, 900, 0.09, { type: 'triangle', volume: 0.22 }); s.puff(0.08, 3000, { volume: 0.3, type: 'bandpass' }); s.note(2300, 1900, 0.06, { type: 'triangle', volume: 0.1, wait: 0.04 }); },
    crash: s => { s.puff(0.3, 1500, { volume: 0.6 }); s.note(170, 60, 0.25, { volume: 0.5 }); s.chime([2093, 1568, 2349, 1760], 0.035, { volume: 0.1 }); },
    inhale: s => { s.puff(1.1, 500, { volume: 0.22, type: 'bandpass' }); s.note(180, 420, 1, { type: 'sine', volume: 0.16 }); },
    gust: s => { s.puff(1, 900, { volume: 0.6, type: 'bandpass' }); s.puff(0.95, 2600, { volume: 0.25, type: 'bandpass' }); s.note(520, 260, 1, { type: 'sine', volume: 0.1 }); },
    croak: s => { [0, 0.11, 0.22].forEach(w => s.note(118, 82, 0.09, { type: 'sawtooth', volume: 0.16, wait: w })); },
    hop: s => { s.note(150, 420, 0.2, { type: 'triangle', volume: 0.25 }); s.puff(0.12, 600, { volume: 0.2 }); },
    splash: s => { s.puff(0.35, 620, { volume: 0.6 }); s.note(170, 70, 0.2, { volume: 0.4 }); s.puff(0.2, 1800, { volume: 0.2, wait: 0.05, type: 'bandpass' }); },
    sporeUp: s => { s.note(260, 620, 0.9, { type: 'sine', volume: 0.2 }); s.note(390, 930, 0.9, { type: 'sine', volume: 0.1 }); },
    spores: s => { s.puff(0.25, 1300, { volume: 0.35 }); s.chime([494, 587, 740], 0.07, { type: 'sine', volume: 0.16 }); },
    popSpore: s => { s.note(700, 1500, 0.07, { type: 'sine', volume: 0.28 }); s.puff(0.08, 2400, { volume: 0.2 }); },
    wake: s => s.chime([523, 659, 988], 0.07, { type: 'sine', volume: 0.24 }),
    sleepy: s => s.note(520, 330, 0.25, { type: 'sine', volume: 0.14 }),
    asleep: s => s.chime([440, 349, 262], 0.1, { type: 'sine', volume: 0.16 }),
    gulp: s => { s.note(90, 260, 1.2, { type: 'triangle', volume: 0.3 }); s.puff(1.1, 500, { volume: 0.2 }); },
    burp: s => { s.note(150, 62, 0.55, { type: 'sawtooth', volume: 0.28 }); s.note(118, 50, 0.6, { type: 'square', volume: 0.1 }); s.puff(0.3, 380, { volume: 0.4 }); },
    boing: s => { s.note(190, 480, 0.12, { type: 'sine', volume: 0.34 }); s.note(430, 230, 0.2, { type: 'sine', volume: 0.24, wait: 0.11 }); },
    blub: s => s.note(130, 290, 0.14, { type: 'sine', volume: 0.3 }),
    hiss: s => { s.puff(0.9, 2600, { volume: 0.16 }); s.note(300, 520, 0.9, { type: 'triangle', volume: 0.16 }); },
    lick: s => { s.note(260, 980, 0.12, { type: 'triangle', volume: 0.3 }); s.note(980, 300, 0.22, { type: 'triangle', volume: 0.18, wait: 0.13 }); },
    trick: s => { s.chime([392, 494, 622, 830], 0.06, { type: 'triangle', volume: 0.18 }); s.puff(0.35, 1100, { volume: 0.35 }); },
    fake: s => { s.puff(0.2, 1500, { volume: 0.35 }); s.note(600, 240, 0.2, { type: 'triangle', volume: 0.2 }); },
    unmask: s => { s.puff(0.2, 900, { volume: 0.4 }); s.note(240, 620, 0.16, { type: 'triangle', volume: 0.3 }); s.note(660, 880, 0.14, { type: 'triangle', volume: 0.22, wait: 0.13 }); },
    shine: s => { s.note(440, 990, 1, { type: 'triangle', volume: 0.16 }); s.note(660, 1480, 1, { type: 'sine', volume: 0.1 }); },
    ray: s => { s.note(1300, 500, 0.5, { type: 'sawtooth', volume: 0.1 }); s.puff(0.45, 2200, { volume: 0.18 }); },
    shatter: s => s.chime([1568, 1175, 1976, 1318], 0.05, { volume: 0.17 }),
    lantern: s => s.chime([659, 880, 1109], 0.08),
    mirror: s => { s.note(900, 1350, 0.1, { type: 'triangle', volume: 0.22 }); s.note(1800, 1800, 0.3, { volume: 0.1, wait: 0.06 }); },
    open: s => { s.puff(0.7, 260, { volume: 0.5 }); s.chime([392, 523, 659, 784], 0.1); },
    crystal: s => s.chime([784, 988, 1175, 1568, 1976], 0.09, { type: 'sine', volume: 0.28 }),
    win: s => { s.chime([523, 659, 784, 1047], 0.13); s.chime([262, 330, 392], 0.13, { volume: 0.15 }); }
  },

  play(name) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.on.sound) return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] || -1) < 0.05) return;   // five thorns at once make one sound
    this.last[name] = now;
    this.boost = this.loud[name] || 1;
    this.list[name](this);
  },

  talk(who) { this.play(who === 'Pip' ? 'talkPip' : who === 'Elder' ? 'talkElder' : 'talkFoe'); },

  // Music: notes are piano key numbers (60 = middle C), 0 = rest, 8 steps in a bar
  themes: {
    calm: { step: 0.36, lead: 'sine', volume: 0.3, chords: [[48, 55, 64], [45, 52, 60], [41, 53, 57], [43, 50, 59]],
      melody: [76, 0, 0, 79, 0, 0, 74, 0, 72, 0, 0, 76, 0, 0, 0, 0, 69, 0, 72, 0, 77, 0, 0, 0, 74, 0, 0, 71, 0, 67, 0, 0,
               76, 0, 0, 79, 0, 0, 84, 0, 81, 0, 79, 0, 76, 0, 0, 0, 77, 0, 76, 0, 72, 0, 0, 0, 74, 0, 0, 0, 72, 0, 0, 0] },
    forest: { step: 0.31, lead: 'triangle', volume: 0.2, chords: [[38, 50, 57], [38, 50, 53], [34, 46, 53], [36, 48, 55]],
      melody: [0, 0, 69, 0, 0, 74, 0, 0, 0, 0, 77, 0, 76, 0, 0, 0, 0, 0, 74, 0, 0, 70, 0, 0, 72, 0, 0, 0, 67, 0, 0, 0,
               0, 0, 69, 0, 0, 74, 0, 77, 0, 0, 81, 0, 0, 0, 0, 0, 0, 79, 0, 77, 0, 0, 74, 0, 0, 0, 72, 0, 0, 0, 0, 0] },
    lake: { step: 0.34, lead: 'sine', volume: 0.28, chords: [[45, 57, 64], [41, 53, 60], [48, 55, 64], [43, 55, 62]],
      melody: [88, 0, 0, 84, 0, 0, 83, 0, 0, 0, 81, 0, 0, 0, 0, 0, 84, 0, 0, 79, 0, 0, 76, 0, 0, 0, 79, 0, 74, 0, 0, 0,
               88, 0, 0, 84, 0, 0, 83, 0, 81, 0, 0, 0, 77, 0, 0, 0, 79, 0, 0, 84, 0, 0, 83, 0, 0, 0, 79, 0, 0, 0, 0, 0] },
    marsh: { step: 0.33, lead: 'triangle', volume: 0.19, chords: [[38, 50, 56], [38, 50, 53], [41, 53, 60], [37, 49, 56]],
      melody: [0, 0, 74, 0, 0, 73, 0, 0, 69, 0, 0, 0, 0, 0, 65, 0, 0, 0, 68, 0, 0, 69, 0, 0, 0, 0, 73, 0, 0, 0, 0, 0,
               0, 0, 74, 0, 0, 77, 0, 76, 0, 0, 73, 0, 0, 0, 69, 0, 0, 0, 72, 0, 0, 69, 0, 0, 68, 0, 0, 0, 62, 0, 0, 0] },
    boss: { step: 0.2, lead: 'triangle', volume: 0.22, drive: true, chords: [[40, 52, 59], [40, 52, 55], [36, 48, 55], [35, 47, 54]],
      melody: [76, 0, 0, 75, 76, 0, 71, 0, 0, 0, 67, 0, 71, 0, 0, 0, 72, 0, 0, 71, 72, 0, 67, 0, 69, 0, 66, 0, 63, 0, 0, 0,
               76, 0, 0, 75, 76, 0, 79, 0, 0, 0, 78, 0, 76, 0, 0, 0, 72, 0, 76, 0, 79, 0, 76, 0, 75, 0, 78, 0, 71, 0, 0, 0] }
  },

  music(name) {
    if (this.theme === name) return;
    this.theme = name;
    this.beat = 0;
    this.nextNote = 0;
  },

  // Called often: writes the next few notes just before they are needed
  playMusic(ahead) {
    if (!this.theme || this.ctx.state === 'suspended' || !this.on.music) return;
    const t = this.themes[this.theme], now = this.ctx.currentTime;
    if (this.nextNote < now) this.nextNote = now + 0.06;
    while (this.nextNote < now + ahead) {
      const i = this.beat % t.melody.length, chord = t.chords[Math.floor(i / 8) % t.chords.length];
      const key = (n, length, type, volume) => {
        const pitch = 440 * Math.pow(2, (n - 69) / 12);
        this.note(pitch, pitch, length, { type, volume, at: this.nextNote, into: this.tune });
      };
      if (t.melody[i]) key(t.melody[i], t.step * 4, t.lead, t.volume);
      if (t.drive) {
        key(chord[0] + (i % 4 === 3 ? 12 : 0), t.step * 0.9, 'sawtooth', 0.13);
        if (i % 8 === 0 || i % 8 === 3) this.puff(0.14, 180, { volume: 0.7, at: this.nextNote, into: this.tune });
        if (i % 2) this.puff(0.04, 6000, { volume: 0.07, type: 'highpass', at: this.nextNote, into: this.tune });
      } else {
        if (i % 8 === 0) key(chord[0], t.step * 8, 'triangle', 0.3);
        if (i % 4 === 2) key(chord[1], t.step * 4, 'sine', 0.16);
        if (i % 4 === 0 && i % 8) key(chord[2], t.step * 4, 'sine', 0.14);
      }
      this.nextNote += t.step;
      this.beat++;
    }
  }
};