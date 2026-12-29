// Procedural Web Audio synthesizer for SEKTOR ZERO (zombie / biohazard survival horror).
// Triggered strictly by engine AudioEvent records; zero external audio assets.

const CUE = {
  CARD_RUSTLE: 1,     // dossier / gear slide
  MATCH_FIRE: 2,      // molotov / flare ignition
  HIT: 3,             // shotgun / machete wet impact
  WARD: 4,            // ballistic plate / steel door clank
  HEAL: 5,            // medical injector hiss + clean pulse
  SANITY_DRAIN: 6,    // viral cough / Geiger bio-static
  HEARTBEAT: 7,       // panic heartbeat + respirator pulse
  BELL: 8,            // quarantine klaxon / bulkhead slam
  CURSE: 9,           // biohazard contamination alarm + zombie growl
  VICTORY: 10,        // safe-room clearance chord
  DEFEAT: 11,         // ECG flatline drop
  REJECT: 12,         // empty magazine dry click
};

export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.masterVolume = 0.75;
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

  setVolume(v) {
    const n = Number(v);
    if (Number.isFinite(n)) this.masterVolume = Math.max(0, Math.min(1, n));
  }

  _buildNoise() {
    const len = this.ctx.sampleRate * 1.4;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 0x5f3759df;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  play(cueId, intensity = 1.0, param = 0.0) {
    if (this.muted || this.masterVolume <= 0.001 || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.05, Math.min(1.4, intensity)) * this.masterVolume;

    switch (cueId) {
      case CUE.CARD_RUSTLE:
        // Tactical gear/folder shuffle + faint metallic click.
        this._noiseBurst(now, 0.075, 2200, 1.8, 0.065 * vol);
        break;
      case CUE.MATCH_FIRE:
        // Molotov whoosh + roaring flare crackle.
        this._noiseBurst(now, 0.34, 720, 0.7, 0.16 * vol);
        this._tone(now, "sawtooth", 140, 58, 0.28, 0.075 * vol);
        break;
      case CUE.HIT:
        // Brutal gunshot / blade crunch impact.
        this._noiseBurst(now, 0.14, 340, 0.7, 0.19 * vol);
        this._tone(now, "sawtooth", 160, 34, 0.18, 0.18 * vol);
        break;
      case CUE.WARD:
        // Heavy steel barricade clank.
        this._tone(now, "square", 320, 210, 0.1, 0.07 * vol);
        this._tone(now + 0.02, "triangle", 640, 590, 0.24, 0.06 * vol);
        break;
      case CUE.HEAL:
        // Pneumatic med-injector hiss + crisp sterile tone.
        this._noiseBurst(now, 0.16, 4200, 2.2, 0.06 * vol);
        this._tone(now + 0.08, "sine", 520, 660, 0.25, 0.06 * vol);
        break;
      case CUE.SANITY_DRAIN:
        // Geiger clicks + sickly viral drone.
        this._noiseBurst(now, 0.38, 1900, 3.6, 0.07 * vol);
        this._tone(now, "sawtooth", 118, 86, 0.45, 0.07 * vol);
        this._geiger(now, 0.35, 0.06 * vol);
        break;
      case CUE.HEARTBEAT: {
        const ms = performance.now();
        if (ms - this.lastHeartbeatMs < 620) return;
        this.lastHeartbeatMs = ms;
        this._tone(now, "sine", 74, 32, 0.13, 0.26 * vol);
        this._tone(now + 0.17, "sine", 62, 30, 0.15, 0.2 * vol);
        break;
      }
      case CUE.BELL:
        // Heavy quarantine bulkhead slam + short low klaxon pulse.
        this._noiseBurst(now, 0.22, 180, 0.6, 0.16 * vol);
        this._klaxon(now, param > 0.25 ? 210 : 165, 0.48, 0.11 * vol);
        break;
      case CUE.CURSE:
        // Biohazard double beep + low infected rasping growl.
        this._tone(now, "square", 880, 880, 0.08, 0.06 * vol);
        this._tone(now + 0.12, "square", 660, 620, 0.12, 0.06 * vol);
        this._tone(now + 0.05, "sawtooth", 96, 52, 0.48, 0.1 * vol);
        break;
      case CUE.VICTORY:
        // Quarantine clearance triad.
        this._tone(now, "triangle", 261.6, 261.6, 0.45, 0.1 * vol);
        this._tone(now + 0.16, "triangle", 329.6, 329.6, 0.5, 0.1 * vol);
        this._tone(now + 0.32, "triangle", 392.0, 392.0, 0.75, 0.12 * vol);
        break;
      case CUE.DEFEAT:
        // ECG flatline tone fading into static.
        this._tone(now, "sine", 990, 985, 1.5, 0.08 * vol);
        this._noiseBurst(now + 0.4, 1.1, 1400, 1.1, 0.06 * vol);
        break;
      case CUE.REJECT:
        // Dry empty-chamber click.
        this._noiseBurst(now, 0.03, 3200, 3.0, 0.09 * vol);
        break;
      default:
        break;
    }
  }

  playSpatial(cueId, gain = 1.0, pan = 0.0) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return;
    if (typeof this.ctx.createStereoPanner === "function") {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), this.ctx.currentTime);
      panner.connect(this.ctx.destination);
      this._outNode = panner;
      this.play(cueId, gain, 0.0);
      this._outNode = null;
      setTimeout(() => { try { panner.disconnect(); } catch {} }, 1800);
    } else {
      this.play(cueId, gain, 0.0);
    }
  }

  _tone(start, type, freq0, freq1, dur, gainPeak) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(this._outNode || this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.03);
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
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this._outNode || this.ctx.destination);
    src.start(start, Math.random() * 0.4, dur + 0.02);
  }

  _klaxon(start, freq, dur, gainPeak) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.linearRampToValueAtTime(freq * 1.18, start + dur * 0.5);
    osc.frequency.linearRampToValueAtTime(freq * 0.85, start + dur);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this._outNode || this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  _geiger(start, dur, gainPeak) {
    for (let i = 0; i < 6; i++) {
      this._noiseBurst(start + i * (dur / 6) + Math.random() * 0.02, 0.014, 4800, 4.0, gainPeak);
    }
  }
}
