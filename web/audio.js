// Procedural Web Audio synthesizer driven strictly by engine AudioEvent records.
// Zero external audio assets.

const CUE = {
  CARD_RUSTLE: 1,
  MATCH_FIRE: 2,
  HIT: 3,
  WARD: 4,
  HEAL: 5,
  SANITY_DRAIN: 6,
  HEARTBEAT: 7,
  BELL: 8,
  CURSE: 9,
  VICTORY: 10,
  DEFEAT: 11,
  REJECT: 12,
};

export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.lastHeartbeatMs = 0;
  }

  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this._buildNoise();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = Boolean(m);
  }

  _buildNoise() {
    const len = this.ctx.sampleRate * 1.2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 0x12345678;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  play(cueId, intensity = 1.0, param = 0.0) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.05, Math.min(1.4, intensity));

    switch (cueId) {
      case CUE.CARD_RUSTLE:
        this._noiseBurst(now, 0.085, 1600, 2.2, 0.07 * vol);
        break;
      case CUE.MATCH_FIRE:
        this._noiseBurst(now, 0.22, 950, 0.9, 0.14 * vol);
        this._tone(now, "triangle", 190, 95, 0.2, 0.06 * vol);
        break;
      case CUE.HIT:
        this._tone(now, "sawtooth", 145, 42, 0.16, 0.15 * vol);
        this._noiseBurst(now, 0.11, 420, 1.0, 0.13 * vol);
        break;
      case CUE.WARD:
        this._tone(now, "sine", 520, 480, 0.24, 0.08 * vol);
        this._tone(now, "triangle", 780, 740, 0.19, 0.05 * vol);
        break;
      case CUE.HEAL:
        this._tone(now, "sine", 330, 396, 0.35, 0.07 * vol);
        this._tone(now + 0.06, "sine", 495, 528, 0.42, 0.05 * vol);
        break;
      case CUE.SANITY_DRAIN:
        this._tone(now, "sine", 415, 290, 0.55, 0.08 * vol);
        this._tone(now, "sine", 431, 273, 0.55, 0.06 * vol);
        this._noiseBurst(now, 0.42, 2400, 4.0, 0.045 * vol);
        break;
      case CUE.HEARTBEAT: {
        const ms = performance.now();
        if (ms - this.lastHeartbeatMs < 650) return;
        this.lastHeartbeatMs = ms;
        this._tone(now, "sine", 78, 36, 0.14, 0.24 * vol);
        this._tone(now + 0.18, "sine", 68, 34, 0.16, 0.18 * vol);
        break;
      }
      case CUE.BELL:
        this._bell(now, param > 0.25 ? 164.8 : 138.6, 1.6, 0.14 * vol);
        break;
      case CUE.CURSE:
        this._tone(now, "sawtooth", 196, 138.6, 0.48, 0.09 * vol);
        this._tone(now, "triangle", 277.2, 185, 0.48, 0.06 * vol);
        break;
      case CUE.VICTORY:
        this._bell(now, 220, 1.8, 0.12 * vol);
        this._bell(now + 0.22, 277.2, 2.0, 0.1 * vol);
        this._bell(now + 0.44, 329.6, 2.2, 0.11 * vol);
        break;
      case CUE.DEFEAT:
        this._bell(now, 98, 2.6, 0.18 * vol);
        this._bell(now + 0.45, 73.4, 3.0, 0.16 * vol);
        break;
      case CUE.REJECT:
        this._tone(now, "square", 120, 88, 0.07, 0.045 * vol);
        break;
      default:
        break;
    }
  }

  _tone(start, type, freq0, freq1, dur, gainPeak) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  _noiseBurst(start, dur, centerFreq, q, gainPeak) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(centerFreq, start);
    filter.Q.setValueAtTime(q, start);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(start, Math.random() * 0.4, dur + 0.02);
  }

  _bell(start, baseFreq, dur, gainPeak) {
    const partials = [1.0, 2.0, 2.41, 3.01, 4.18];
    const amps = [1.0, 0.48, 0.34, 0.22, 0.14];
    for (let i = 0; i < partials.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq * partials[i], start);
      const decay = dur / (1 + i * 0.45);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainPeak * amps[i], start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + decay + 0.03);
    }
  }
}
