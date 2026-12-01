// audio.js — every sound in EMBERFALL is synthesised with WebAudio: no audio
// files, nothing to load. Thocks and clinks for gathering, a soft pop for a
// pickup, hammering for a craft, a low growl when teeth land, birdsong over
// the meadow by day and wind through ash at night.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientTimer = 0;
  }

  // Browsers only let audio start after a gesture; the title screen's click
  // calls this.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.15, freq = 800, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  chop()  { this.noise(0.09, 0.25, 420); this.tone(120, 0.07, 'triangle', 0.12, 70); }
  mine()  { this.noise(0.06, 0.2, 1900); this.tone(1250, 0.05, 'square', 0.05, 900); }
  crack() { this.noise(0.22, 0.3, 300); this.tone(90, 0.2, 'triangle', 0.2, 45); }
  pickup(){ this.tone(660, 0.08, 'sine', 0.14, 990); }
  eat()   { this.noise(0.08, 0.12, 600); this.tone(220, 0.1, 'sine', 0.08, 160, 0.05); }
  craft() { this.noise(0.07, 0.2, 900); this.noise(0.07, 0.2, 900, 0.13); this.tone(520, 0.09, 'sine', 0.1, 780, 0.24); }
  place() { this.noise(0.12, 0.25, 350); this.tone(140, 0.12, 'triangle', 0.15, 90); }
  hurt()  { this.tone(160, 0.18, 'sawtooth', 0.14, 70); this.noise(0.12, 0.12, 500); }
  bite()  { this.noise(0.1, 0.22, 1100); this.tone(300, 0.12, 'sawtooth', 0.08, 120); }
  howl()  { this.tone(392, 0.9, 'sine', 0.07, 587); this.tone(392, 0.9, 'sine', 0.05, 580, 0.06); }
  swing() { this.noise(0.07, 0.07, 2400); }
  splash(){ this.noise(0.15, 0.08, 700); }

  // Sparse ambience: daytime birdsong, night wind and the odd distant howl.
  updateAmbient(dt, night, raining) {
    if (!this.ctx) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = night ? 3.5 + Math.random() * 5 : 2 + Math.random() * 4;
    if (raining) { this.noise(0.8, 0.03, 1000); return; }
    if (night) {
      this.noise(1.2, 0.025, 300);
      if (Math.random() < 0.16) this.howl();
    } else {
      const base = 1900 + Math.random() * 700;
      this.tone(base, 0.09, 'sine', 0.03, base * 1.2);
      this.tone(base * 1.1, 0.08, 'sine', 0.025, base * 0.9, 0.14);
    }
  }
}
