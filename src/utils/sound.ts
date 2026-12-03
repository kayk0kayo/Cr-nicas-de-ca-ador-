// Web Audio API Procedural Sound Synthesizer (Zero external MP3/WAV dependencies)

class SoundEngine {
  private ctx: AudioContext | null = null;
  public volume = 0.65;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainLowpass: BiquadFilterNode | null = null;
  private rainHighpass: BiquadFilterNode | null = null;
  private rainNoiseBuffer: AudioBuffer | null = null;
  private natureFilter: BiquadFilterNode | null = null;
  private dayBirdGain: GainNode | null = null;
  private nightCricketGain: GainNode | null = null;
  private cricketOscA: OscillatorNode | null = null;
  private cricketOscB: OscillatorNode | null = null;
  private cricketStridLfo: OscillatorNode | null = null;
  private cricketStridLfoGain: GainNode | null = null;
  private cricketSwellLfo: OscillatorNode | null = null;
  private cricketSwellLfoGain: GainNode | null = null;
  private cricketBedModGain: GainNode | null = null;
  private cricketBedSwellGain: GainNode | null = null;
  private nextBirdChirpTimer = 0.85;
  private nextCricketBurstTimer = 0.65;
  private lastNatureIsNight: boolean | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.getContext();
  }

  public setVolume(nextVolume: number) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(nextVolume) ? nextVolume : 0));
    this.volume = clamped;
    if (this.ctx && clamped <= 0) {
      const now = this.ctx.currentTime;
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.dayBirdGain) this.dayBirdGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.nightCricketGain) this.nightCricketGain.gain.setTargetAtTime(0, now, 0.06);
    }
  }

  public playVolumeTest() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    const notes = [587.33, 880.0];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.2 * this.volume, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }

  public playOniSpawn(isLowerMoon = false) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const dur = isLowerMoon ? 0.95 : 0.65;

    // 1. Dark sinister emergence sub-rumble
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(isLowerMoon ? 46 : 62, now);
    sub.frequency.exponentialRampToValueAtTime(isLowerMoon ? 112 : 140, now + dur * 0.42);
    sub.frequency.exponentialRampToValueAtTime(38, now + dur);

    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(isLowerMoon ? 380 : 320, now);

    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime((isLowerMoon ? 0.34 : 0.22) * this.volume, now + 0.14);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    sub.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + dur + 0.02);

    // 2. Shadow mist eruption hiss
    const nLen = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      const t = i / nLen;
      data[i] = (Math.random() * 2 - 1) * Math.sin(Math.min(1, t * 1.1) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(280, now);
    bp.frequency.exponentialRampToValueAtTime(1420, now + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(340, now + dur);
    bp.Q.value = 1.6;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime((isLowerMoon ? 0.24 : 0.16) * this.volume, now + 0.12);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.02);
  }

  public playHunterSpawn(isHashira = false) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    // 1. Swift Shunpo wind-step swoosh
    const swooshLen = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, swooshLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < swooshLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / swooshLen) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    bp.Q.value = 1.5;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.2 * this.volume, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.24);

    // 2. Grounded boot touchdown thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(125, now + 0.06);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    thudGain.gain.setValueAtTime((isHashira ? 0.34 : 0.24) * this.volume, now + 0.06);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now + 0.06);
    thud.stop(now + 0.26);

    // 3. Crisp Nichirin tsuba / scabbard settle chime
    const ring = ctx.createOscillator();
    const rGain = ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(isHashira ? 1760 : 1320, now + 0.09);
    ring.frequency.exponentialRampToValueAtTime(isHashira ? 1175 : 880, now + 0.36);
    rGain.gain.setValueAtTime((isHashira ? 0.14 : 0.08) * this.volume, now + 0.09);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    ring.connect(rGain);
    rGain.connect(ctx.destination);
    ring.start(now + 0.09);
    ring.stop(now + 0.4);
  }

  public playPlayerSpawn() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    // 1. Clean descent breeze & landing thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(118, now + 0.04);
    thud.frequency.exponentialRampToValueAtTime(44, now + 0.22);
    thudGain.gain.setValueAtTime(0.24 * this.volume, now + 0.04);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now + 0.04);
    thud.stop(now + 0.24);

    // 2. Warm sanctuary chime
    const chime = ctx.createOscillator();
    const cGain = ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(784, now + 0.08);
    chime.frequency.exponentialRampToValueAtTime(1174.66, now + 0.34);
    cGain.gain.setValueAtTime(0.11 * this.volume, now + 0.08);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    chime.connect(cGain);
    cGain.connect(ctx.destination);
    chime.start(now + 0.08);
    chime.stop(now + 0.4);
  }

  public playKatanaSwing(comboStep = 1) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;

    const now = ctx.currentTime;
    // White noise buffer for sharp wind slash
    const bufferSize = ctx.sampleRate * 0.16;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = 900 + comboStep * 240;
    filter.frequency.setValueAtTime(baseFreq, now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 2.2, now + 0.08);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.16);
    filter.Q.value = 2.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.28 * this.volume, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.16);

    // Subtle metallic ring of Nichirin blade
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1680 + comboStep * 180, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.14);

    oscGain.gain.setValueAtTime(0.08 * this.volume, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playOniHit(isKill = false) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = isKill ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isKill ? 320 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(isKill ? 65 : 90, now + (isKill ? 0.35 : 0.18));

    gain.gain.setValueAtTime(0.32 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isKill ? 0.35 : 0.18));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isKill ? 0.35 : 0.18));

    if (isKill) {
      // High purification chime
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(880, now + 0.05);
      chime.frequency.exponentialRampToValueAtTime(1320, now + 0.45);
      chimeGain.gain.setValueAtTime(0.18 * this.volume, now + 0.05);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      chime.connect(chimeGain);
      chimeGain.connect(ctx.destination);
      chime.start(now + 0.05);
      chime.stop(now + 0.45);
    }
  }

  public playDamageTaken(blocked = false) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (blocked) {
      // Metallic parry clang
      osc.type = 'square';
      osc.frequency.setValueAtTime(1120, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.15);
      gain.gain.setValueAtTime(0.22 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    } else {
      // Heavy thud
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
      gain.gain.setValueAtTime(0.35 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playJump() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);

    gain.gain.setValueAtTime(0.15 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playExerciseRep() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.setValueAtTime(440, now + 0.07);

    gain.gain.setValueAtTime(0.16 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playLevelUp() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;

    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880]; // A major Japanese pentatonic feel
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.22 * this.volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playWoodChop() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
    gain.gain.setValueAtTime(0.35 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playTreeFall() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.85);
    gain.gain.setValueAtTime(0.4 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.85);
  }

  public playEatOnigiri() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    [0, 0.09, 0.18].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(380 + i * 90, now + offset);
      osc.frequency.exponentialRampToValueAtTime(140, now + offset + 0.08);
      gain.gain.setValueAtTime(0.2 * this.volume, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.08);
    });
  }

  public playBreathingStream() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 0.25;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.25);
  }

  public playKatanaDraw(sheathing: boolean) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;

    const now = ctx.currentTime;
    const duration = sheathing ? 0.24 : 0.28;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const env = sheathing ? Math.sin(t * Math.PI) * (1 - t * 0.35) : Math.sin(t * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 5.5;
    if (sheathing) {
      filter.frequency.setValueAtTime(2900, now);
      filter.frequency.exponentialRampToValueAtTime(1150, now + duration);
    } else {
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(3600, now + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.16 * this.volume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);

    // Steel blade shimmer (drawing) vs crisp koiguchi lock snap (sheathing)
    if (sheathing) {
      const snap = ctx.createOscillator();
      const snapGain = ctx.createGain();
      snap.type = 'triangle';
      const clickAt = now + 0.38;
      snap.frequency.setValueAtTime(720, clickAt);
      snap.frequency.exponentialRampToValueAtTime(220, clickAt + 0.06);
      snapGain.gain.setValueAtTime(0.24 * this.volume, clickAt);
      snapGain.gain.exponentialRampToValueAtTime(0.001, clickAt + 0.065);
      snap.connect(snapGain);
      snapGain.connect(ctx.destination);
      snap.start(clickAt);
      snap.stop(clickAt + 0.07);
    } else {
      const ring = ctx.createOscillator();
      const ringGain = ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(2150, now + 0.08);
      ring.frequency.exponentialRampToValueAtTime(2720, now + 0.34);
      ringGain.gain.setValueAtTime(0.085 * this.volume, now + 0.08);
      ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      ring.connect(ringGain);
      ringGain.connect(ctx.destination);
      ring.start(now + 0.08);
      ring.stop(now + 0.36);
    }
  }

  public playOniWindup(isHeavy = false) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isHeavy ? 115 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(isHeavy ? 210 : 260, now + 0.22);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, now);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.16 * this.volume, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playParryClash() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    // Bright dual-harmonic Nichirin steel deflection ring
    [1760, 2637].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.82, now + 0.28);

      gain.gain.setValueAtTime((idx === 0 ? 0.24 : 0.16) * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.29);
    });
  }

  public playDodgeRoll() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      data[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI) * 0.9;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.24);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.24);

    // Subtle grounded body roll thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(115, now + 0.06);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    thumpGain.gain.setValueAtTime(0.2 * this.volume, now + 0.06);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    thump.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thump.start(now + 0.06);
    thump.stop(now + 0.23);
  }

  public playHeavyWindup() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.30);
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.16 * this.volume, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.33);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(75, now);
    sub.frequency.exponentialRampToValueAtTime(135, now + 0.28);
    subGain.gain.setValueAtTime(0.01, now);
    subGain.gain.linearRampToValueAtTime(0.14 * this.volume, now + 0.14);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.32);
  }

  public playHeavySwing() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.32);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.44));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(540, now);
    filter.frequency.exponentialRampToValueAtTime(2100, now + 0.08);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.32);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.46 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.32);

    const low = ctx.createOscillator();
    const lowGain = ctx.createGain();
    low.type = 'sawtooth';
    low.frequency.setValueAtTime(215, now);
    low.frequency.exponentialRampToValueAtTime(42, now + 0.27);
    lowGain.gain.setValueAtTime(0.24 * this.volume, now);
    lowGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    low.connect(lowGain);
    lowGain.connect(ctx.destination);
    low.start(now);
    low.stop(now + 0.28);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.25);
    subGain.gain.setValueAtTime(0.22 * this.volume, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.26);
  }

  public playHeavyImpact(isKill = false) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    // 1. Deep seismic body thud
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isKill ? 155 : 138, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.32);
    subGain.gain.setValueAtTime((isKill ? 0.52 : 0.44) * this.volume, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.35);

    // 2. Mid-range crunch punch
    const crunch = ctx.createOscillator();
    const crunchGain = ctx.createGain();
    crunch.type = 'sawtooth';
    crunch.frequency.setValueAtTime(290, now);
    crunch.frequency.exponentialRampToValueAtTime(58, now + 0.20);
    crunchGain.gain.setValueAtTime(0.26 * this.volume, now);
    crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    crunch.connect(crunchGain);
    crunchGain.connect(ctx.destination);
    crunch.start(now);
    crunch.stop(now + 0.22);

    // 3. Sharp filtered impact crackle
    const bufferSize = Math.floor(ctx.sampleRate * 0.18);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.18);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.38 * this.volume, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.18);
  }

  public playGuardImpact(guardBroken = false) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (guardBroken) {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.42);
      gain.gain.setValueAtTime(0.38 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
      gain.gain.setValueAtTime(0.24 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    }
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (guardBroken ? 0.43 : 0.15));
  }

  public playPostureBreak() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    // Souls-like resonant posture shatter chord + low boom
    [110, 587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * (idx === 0 ? 0.45 : 0.72), now + 0.48);

      gain.gain.setValueAtTime((idx === 0 ? 0.34 : 0.2) * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.49);
    });
  }

  public playRiposteImpact() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sawtooth';
    thud.frequency.setValueAtTime(160, now);
    thud.frequency.exponentialRampToValueAtTime(36, now + 0.45);
    thudGain.gain.setValueAtTime(0.45 * this.volume, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.46);

    const ring = ctx.createOscillator();
    const ringGain = ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(1320, now + 0.04);
    ring.frequency.exponentialRampToValueAtTime(660, now + 0.52);
    ringGain.gain.setValueAtTime(0.24 * this.volume, now + 0.04);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    ring.connect(ringGain);
    ringGain.connect(ctx.destination);
    ring.start(now + 0.04);
    ring.stop(now + 0.53);
  }

  public playGuardCounter() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    // Elden Ring Guard Counter chime: sharp bright harmonic flare + weighted slash sweep
    [1318.5, 1975.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.14);
      gain.gain.setValueAtTime((idx === 0 ? 0.22 : 0.15) * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    });
  }

  public playLandingImpact() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    gain.gain.setValueAtTime(0.18 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public updateRainAmbience(intensity: number, muffled = false) {
    // Strictly never auto-start AudioContext before a user gesture
    if (!this.ctx || this.ctx.state !== 'running') return;
    const clamped = Math.max(0, Math.min(1, intensity));
    const targetGain = clamped > 0.01 && this.volume > 0 ? clamped * 0.11 * this.volume : 0;
    const now = this.ctx.currentTime;

    if (targetGain <= 0.0005) {
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(0, now, 0.2);
      }
      return;
    }

    if (!this.rainSource || !this.rainGain || !this.rainLowpass || !this.rainHighpass) {
      if (!this.rainNoiseBuffer) {
        const len = Math.floor(this.ctx.sampleRate * 3.0);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        // Pink-weighted noise for soft, natural rain patter rather than harsh static
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.95 * b2 + white * 0.048;
          ch[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.055) * 1.65));
        }
        this.rainNoiseBuffer = buf;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = this.rainNoiseBuffer;
      src.loop = true;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(340, now);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(muffled ? 780 : 2750, now);
      lp.Q.setValueAtTime(0.6, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);

      this.rainSource = src;
      this.rainHighpass = hp;
      this.rainLowpass = lp;
      this.rainGain = gain;
    }

    this.rainLowpass.frequency.setTargetAtTime(muffled ? 760 : 2650 + clamped * 600, now, 0.25);
    this.rainGain.gain.setTargetAtTime(targetGain, now, 0.25);
  }

  public stopRainAmbience() {
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.rainSource = null;
    }
    if (this.rainHighpass) {
      this.rainHighpass.disconnect();
      this.rainHighpass = null;
    }
    if (this.rainLowpass) {
      this.rainLowpass.disconnect();
      this.rainLowpass = null;
    }
    if (this.rainGain) {
      this.rainGain.disconnect();
      this.rainGain = null;
    }
  }

  public playDistantThunder() {
    if (!this.ctx || this.ctx.state !== 'running' || this.volume <= 0) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = 2.3;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      const env = Math.sin(Math.min(1, t * 4.2) * Math.PI * 0.5) * Math.pow(1 - t, 1.45);
      data[i] = last * 4.5 * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(165, now);
    lp.frequency.exponentialRampToValueAtTime(52, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.32 * this.volume, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  public playThunderSlash(intensity = 1) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const scale = Math.max(0.5, Math.min(1.6, intensity));

    // Crisp electric crackle burst
    const dur = 0.22;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const snap = Math.random() < 0.22 ? 1.8 : 0.75;
      data[i] = (Math.random() * 2 - 1) * snap * Math.exp(-t * 5.2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2400, now);
    hp.frequency.exponentialRampToValueAtTime(920, now + dur);
    hp.Q.value = 1.6;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.26 * scale * this.volume, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    // High-voltage sawtooth zap sweep
    const zap = ctx.createOscillator();
    const zGain = ctx.createGain();
    zap.type = 'sawtooth';
    zap.frequency.setValueAtTime(1420, now);
    zap.frequency.exponentialRampToValueAtTime(210, now + 0.14);
    zGain.gain.setValueAtTime(0.14 * scale * this.volume, now);
    zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    zap.connect(zGain);
    zGain.connect(ctx.destination);
    zap.start(now);
    zap.stop(now + 0.16);
  }

  public playElectricArcHit() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    [0, 0.045].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 1950 : 2420, now + offset);
      osc.frequency.exponentialRampToValueAtTime(480, now + offset + 0.06);
      gain.gain.setValueAtTime(0.11 * this.volume, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  }

  public playThunderSkill(formIndex = 1) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const heavy = formIndex >= 5 ? 1.25 : 1.0;

    // 1. Thunderclap sub-bass shockwave
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(140 * heavy, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.55);

    const subLp = ctx.createBiquadFilter();
    subLp.type = 'lowpass';
    subLp.frequency.setValueAtTime(280, now);

    subGain.gain.setValueAtTime(0.42 * this.volume, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(subLp);
    subLp.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.6);

    // 2. Crackling lightning storm burst
    const dur = formIndex >= 7 ? 0.72 : 0.48;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const crack = Math.random() < 0.16 ? 2.2 : 0.7;
      data[i] = (Math.random() * 2 - 1) * crack * Math.pow(1 - t, 1.35);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2900, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur);
    bp.Q.value = 1.1;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.38 * this.volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.04);

    // 3. Sonic thunder flash ring
    const ring = ctx.createOscillator();
    const rGain = ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(980 + formIndex * 90, now);
    ring.frequency.exponentialRampToValueAtTime(2600, now + 0.09);
    ring.frequency.exponentialRampToValueAtTime(520, now + 0.34);
    rGain.gain.setValueAtTime(0.18 * this.volume, now);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    ring.connect(rGain);
    rGain.connect(ctx.destination);
    ring.start(now);
    ring.stop(now + 0.38);
  }

  public playThunderTeleportRoll() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    // 1. Snappy Thunderclap Air-Snap (compact sub-bass flash pop)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    subGain.gain.setValueAtTime(0.36 * this.volume, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.25);

    // 2. High-Voltage Blink Zip (instant teleport frequency snap)
    const zip = ctx.createOscillator();
    const zipGain = ctx.createGain();
    zip.type = 'sawtooth';
    zip.frequency.setValueAtTime(2480, now);
    zip.frequency.exponentialRampToValueAtTime(340, now + 0.085);
    zip.frequency.exponentialRampToValueAtTime(1680, now + 0.16);
    zipGain.gain.setValueAtTime(0.16 * this.volume, now);
    zipGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    zip.connect(zipGain);
    zipGain.connect(ctx.destination);
    zip.start(now);
    zip.stop(now + 0.19);

    // 3. Thick Electric Static Crackle Tail
    const dur = 0.28;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const crack = Math.random() < 0.2 ? 2.1 : 0.72;
      data[i] = (Math.random() * 2 - 1) * crack * Math.pow(1 - t, 1.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3200, now);
    bp.frequency.exponentialRampToValueAtTime(680, now + dur);
    bp.Q.value = 1.3;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32 * this.volume, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.02);
  }

  public playFlameSlash(isHeavy = false) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const dur = isHeavy ? 0.36 : 0.22;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const crackle = Math.random() < 0.06 ? 1.8 : 0.85;
      data[i] = (Math.random() * 2 - 1) * crackle * Math.sin(t * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isHeavy ? 420 : 620, now);
    bp.frequency.exponentialRampToValueAtTime(isHeavy ? 1450 : 1950, now + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(280, now + dur);
    bp.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime((isHeavy ? 0.36 : 0.24) * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public playFlameDodgeRoll() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const dur = 0.42;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(Math.sin(t * Math.PI), 0.75);
      const crackle = Math.random() < 0.09 ? 1.9 : 0.85;
      data[i] = (Math.random() * 2 - 1) * crackle * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(320, now + dur);
    bp.Q.value = 1.05;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32 * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    // Incandescent ignition thump at dodge launch
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    oGain.gain.setValueAtTime(0.24 * this.volume, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    osc.connect(oGain);
    oGain.connect(ctx.destination);

    src.start(now);
    src.stop(now + dur + 0.02);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playFlameHit() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    oGain.gain.setValueAtTime(0.26 * this.volume, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playFlameSkill(formIndex: number) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const isUltimate = formIndex >= 9;

    // 1. Blazing hearth sub-boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(isUltimate ? 115 : 145, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + (isUltimate ? 0.95 : 0.45));
    const subLp = ctx.createBiquadFilter();
    subLp.type = 'lowpass';
    subLp.frequency.setValueAtTime(isUltimate ? 380 : 320, now);
    subGain.gain.setValueAtTime((isUltimate ? 0.34 : 0.24) * this.volume, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + (isUltimate ? 0.98 : 0.48));
    sub.connect(subLp);
    subLp.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + (isUltimate ? 1.0 : 0.5));

    // 2. Roaring inferno whoosh + ember crackle
    const dur = isUltimate ? 1.1 : 0.56;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const snap = Math.random() < 0.08 ? 1.9 : 0.85;
      data[i] = (Math.random() * 2 - 1) * snap * Math.pow(1 - t, 0.85);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isUltimate ? 540 : 480, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + dur * 0.28);
    bp.frequency.exponentialRampToValueAtTime(320, now + dur);
    bp.Q.value = 0.85;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime((isUltimate ? 0.44 : 0.32) * this.volume, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.03);

    // 3. Harmonic solar ring shimmer
    const ring = ctx.createOscillator();
    const rGain = ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(440 + formIndex * 35, now);
    ring.frequency.exponentialRampToValueAtTime(isUltimate ? 880 : 660, now + 0.25);
    ring.frequency.exponentialRampToValueAtTime(220, now + (isUltimate ? 0.85 : 0.4));
    rGain.gain.setValueAtTime((isUltimate ? 0.16 : 0.1) * this.volume, now);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + (isUltimate ? 0.88 : 0.42));
    ring.connect(rGain);
    rGain.connect(ctx.destination);
    ring.start(now);
    ring.stop(now + (isUltimate ? 0.9 : 0.44));
  }

  private ensureNatureBus(ctx: AudioContext, muffled: boolean) {
    if (this.natureFilter && this.dayBirdGain && this.nightCricketGain) return;
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(muffled ? 1150 : 5600, now);
    filter.Q.setValueAtTime(0.65, now);
    filter.connect(ctx.destination);

    const dayGain = ctx.createGain();
    dayGain.gain.setValueAtTime(0.0001, now);
    dayGain.connect(filter);

    const nightGain = ctx.createGain();
    nightGain.gain.setValueAtTime(0.0001, now);
    nightGain.connect(filter);

    // Subtle continuous nocturnal cricket chorus bed (suzumushi/korogi texture)
    const bedModGain = ctx.createGain();
    bedModGain.gain.setValueAtTime(0.015, now);

    const bedSwellGain = ctx.createGain();
    bedSwellGain.gain.setValueAtTime(0.55, now);

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(4080, now);

    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.setValueAtTime(4415, now);

    const stridLfo = ctx.createOscillator();
    stridLfo.type = 'sine';
    stridLfo.frequency.setValueAtTime(22.5, now);

    const stridLfoGain = ctx.createGain();
    stridLfoGain.gain.setValueAtTime(0.013, now);

    const swellLfo = ctx.createOscillator();
    swellLfo.type = 'sine';
    swellLfo.frequency.setValueAtTime(0.42, now);

    const swellLfoGain = ctx.createGain();
    swellLfoGain.gain.setValueAtTime(0.32, now);

    oscA.connect(bedModGain);
    oscB.connect(bedModGain);
    stridLfo.connect(stridLfoGain);
    stridLfoGain.connect(bedModGain.gain);

    bedModGain.connect(bedSwellGain);
    swellLfo.connect(swellLfoGain);
    swellLfoGain.connect(bedSwellGain.gain);
    bedSwellGain.connect(nightGain);

    oscA.start(now);
    oscB.start(now);
    stridLfo.start(now);
    swellLfo.start(now);

    this.natureFilter = filter;
    this.dayBirdGain = dayGain;
    this.nightCricketGain = nightGain;
    this.cricketOscA = oscA;
    this.cricketOscB = oscB;
    this.cricketStridLfo = stridLfo;
    this.cricketStridLfoGain = stridLfoGain;
    this.cricketSwellLfo = swellLfo;
    this.cricketSwellLfoGain = swellLfoGain;
    this.cricketBedModGain = bedModGain;
    this.cricketBedSwellGain = bedSwellGain;
  }

  private connectWithOptionalPan(ctx: AudioContext, source: AudioNode, dest: AudioNode, panValue: number) {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, panValue)), ctx.currentTime);
      source.connect(panner);
      panner.connect(dest);
    } else {
      source.connect(dest);
    }
  }

  private playBirdCall(ctx: AudioContext) {
    if (!this.dayBirdGain) return;
    const now = ctx.currentTime + 0.02;
    const pan = (Math.random() * 2 - 1) * 0.78;
    const motif = Math.random();

    if (motif < 0.34) {
      // Japanese Bush Warbler (Uguisu): soft sustained whistle followed by bright cascading trill
      const baseFreq = 1780 + Math.random() * 240;

      const osc1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.045, now + 0.24);
      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(0.065, now + 0.05);
      g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);
      osc1.connect(g1);
      this.connectWithOptionalPan(ctx, g1, this.dayBirdGain, pan);
      osc1.start(now);
      osc1.stop(now + 0.29);

      const t2 = now + 0.31;
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(baseFreq * 1.38, t2);
      osc2.frequency.exponentialRampToValueAtTime(baseFreq * 1.72, t2 + 0.055);
      osc2.frequency.exponentialRampToValueAtTime(baseFreq * 1.24, t2 + 0.14);
      osc2.frequency.exponentialRampToValueAtTime(baseFreq * 1.56, t2 + 0.21);
      g2.gain.setValueAtTime(0.0001, t2);
      g2.gain.linearRampToValueAtTime(0.075, t2 + 0.025);
      g2.gain.exponentialRampToValueAtTime(0.0001, t2 + 0.24);
      osc2.connect(g2);
      this.connectWithOptionalPan(ctx, g2, this.dayBirdGain, pan);
      osc2.start(t2);
      osc2.stop(t2 + 0.26);
    } else if (motif < 0.7) {
      // Sweet double mountain songbird chirp
      const root = 2450 + Math.random() * 650;
      for (let i = 0; i < 2; i++) {
        const start = now + i * (0.11 + Math.random() * 0.03);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const f0 = root * (1 + i * 0.09);
        osc.frequency.setValueAtTime(f0, start);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.28, start + 0.035);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.94, start + 0.085);

        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.068, start + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.095);

        osc.connect(g);
        this.connectWithOptionalPan(ctx, g, this.dayBirdGain, pan);
        osc.start(start);
        osc.stop(start + 0.11);
      }
    } else {
      // Quick sunlit canopy twitter (3-4 delicate short notes)
      const count = 3 + (Math.random() < 0.45 ? 1 : 0);
      const root = 2900 + Math.random() * 850;
      let cursor = now;
      for (let i = 0; i < count; i++) {
        const dur = 0.048 + Math.random() * 0.02;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        const pitch = root * (0.94 + Math.random() * 0.18);
        osc.frequency.setValueAtTime(pitch, cursor);
        osc.frequency.exponentialRampToValueAtTime(pitch * (i % 2 === 0 ? 1.18 : 0.86), cursor + dur);

        g.gain.setValueAtTime(0.0001, cursor);
        g.gain.linearRampToValueAtTime(0.048, cursor + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, cursor + dur);

        osc.connect(g);
        this.connectWithOptionalPan(ctx, g, this.dayBirdGain, pan);
        osc.start(cursor);
        osc.stop(cursor + dur + 0.015);
        cursor += dur + 0.035 + Math.random() * 0.025;
      }
    }
  }

  private playSoloCricketChirp(ctx: AudioContext, delayOffset = 0, panOverride?: number) {
    if (!this.nightCricketGain) return;
    const startBase = ctx.currentTime + 0.02 + delayOffset;
    const pan = panOverride !== undefined ? panOverride : (Math.random() * 2 - 1) * 0.82;
    const pulses = 3 + Math.floor(Math.random() * 3); // 3 to 5 crisp stridulation pulses
    const baseFreq = 4200 + Math.random() * 580;
    const pulseDur = 0.032;
    const gapDur = 0.022;
    const totalDur = pulses * (pulseDur + gapDur) + 0.04;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, startBase);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startBase);

    for (let i = 0; i < pulses; i++) {
      const t0 = startBase + i * (pulseDur + gapDur);
      osc.frequency.setValueAtTime(baseFreq + (i % 2 === 0 ? 0 : 45), t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.052, t0 + 0.006);
      g.gain.linearRampToValueAtTime(0.044, t0 + pulseDur - 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + pulseDur);
    }

    osc.connect(g);
    this.connectWithOptionalPan(ctx, g, this.nightCricketGain, pan);
    osc.start(startBase);
    osc.stop(startBase + totalDur);

    // Occasional distant second cricket answering from the opposite side
    if (delayOffset === 0 && Math.random() < 0.38) {
      const answerPan = Math.max(-0.82, Math.min(0.82, -pan * (0.65 + Math.random() * 0.3)));
      this.playSoloCricketChirp(ctx, 0.36 + Math.random() * 0.28, answerPan);
    }
  }

  public updateNatureAmbience(isNight: boolean, rainMix: number, muffled: boolean, dt: number) {
    // Strictly never auto-start AudioContext before a user gesture
    if (!this.ctx || this.ctx.state !== 'running') return;
    const safeDt = Math.min(0.1, Math.max(0, dt));
    const rain = Math.max(0, Math.min(1, rainMix));
    const now = this.ctx.currentTime;

    this.ensureNatureBus(this.ctx, muffled);
    if (!this.natureFilter || !this.dayBirdGain || !this.nightCricketGain) return;

    const indoorScale = muffled ? 0.45 : 1.0;
    const dayTarget =
      !isNight && this.volume > 0 ? this.volume * indoorScale * (1 - rain * 0.78) * 0.65 : 0;
    const nightTarget =
      isNight && this.volume > 0 ? this.volume * indoorScale * (1 - rain * 0.42) * 0.6 : 0;

    // Smoothly muffle indoors and crossfade Day Birds <-> Night Crickets
    this.natureFilter.frequency.setTargetAtTime(muffled ? 1150 : 5600, now, 0.25);
    this.dayBirdGain.gain.setTargetAtTime(dayTarget, now, 0.6);
    this.nightCricketGain.gain.setTargetAtTime(nightTarget, now, 0.6);

    // When day/night phase switches, schedule a prompt cue for the new phase
    if (this.lastNatureIsNight !== null && this.lastNatureIsNight !== isNight) {
      if (isNight) {
        this.nextCricketBurstTimer = 0.45 + Math.random() * 0.45;
      } else {
        this.nextBirdChirpTimer = 0.45 + Math.random() * 0.5;
      }
    }
    this.lastNatureIsNight = isNight;

    if (!isNight) {
      if (dayTarget > 0.05) {
        this.nextBirdChirpTimer -= safeDt;
        if (this.nextBirdChirpTimer <= 0) {
          this.playBirdCall(this.ctx);
          this.nextBirdChirpTimer = 1.5 + Math.random() * 2.9 + rain * 2.4;
        }
      }
    } else {
      if (nightTarget > 0.05) {
        this.nextCricketBurstTimer -= safeDt;
        if (this.nextCricketBurstTimer <= 0) {
          this.playSoloCricketChirp(this.ctx);
          this.nextCricketBurstTimer = 1.6 + Math.random() * 2.5 + rain * 1.4;
        }
      }
    }
  }

  public stopNatureAmbience() {
    const oscs = [this.cricketOscA, this.cricketOscB, this.cricketStridLfo, this.cricketSwellLfo];
    for (const osc of oscs) {
      if (osc) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore already stopped oscillator
        }
      }
    }
    this.cricketOscA = null;
    this.cricketOscB = null;
    this.cricketStridLfo = null;
    this.cricketSwellLfo = null;

    const nodes: Array<AudioNode | null> = [
      this.cricketStridLfoGain,
      this.cricketSwellLfoGain,
      this.cricketBedModGain,
      this.cricketBedSwellGain,
      this.dayBirdGain,
      this.nightCricketGain,
      this.natureFilter,
    ];
    for (const node of nodes) {
      if (node) {
        try {
          node.disconnect();
        } catch {
          // Ignore already disconnected node
        }
      }
    }
    this.cricketStridLfoGain = null;
    this.cricketSwellLfoGain = null;
    this.cricketBedModGain = null;
    this.cricketBedSwellGain = null;
    this.dayBirdGain = null;
    this.nightCricketGain = null;
    this.natureFilter = null;
    this.lastNatureIsNight = null;
    this.nextBirdChirpTimer = 0.85;
    this.nextCricketBurstTimer = 0.65;
  }

  public playWaterSlash(isHeavy = false) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const dur = isHeavy ? 0.34 : 0.22;

    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI) * (0.65 + 0.35 * Math.sin(t * 28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isHeavy ? 520 : 760, now);
    bp.frequency.exponentialRampToValueAtTime(isHeavy ? 1850 : 2100, now + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(340, now + dur);
    bp.Q.value = 1.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime((isHeavy ? 0.3 : 0.22) * this.volume, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    const drop = ctx.createOscillator();
    const dropGain = ctx.createGain();
    drop.type = 'sine';
    drop.frequency.setValueAtTime(isHeavy ? 420 : 620, now);
    drop.frequency.exponentialRampToValueAtTime(isHeavy ? 960 : 1240, now + 0.12);
    dropGain.gain.setValueAtTime(0.08 * this.volume, now);
    dropGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    drop.connect(dropGain);
    dropGain.connect(ctx.destination);
    drop.start(now);
    drop.stop(now + 0.16);
  }

  public playWaterForm(formIndex: number, isUltimate = false) {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const dur = isUltimate ? 1.35 : 0.62;

    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const waveEnv = Math.sin(Math.min(1, t * 1.15) * Math.PI);
      const foam = 0.72 + 0.28 * Math.sin(t * 42 + formIndex);
      data[i] = (Math.random() * 2 - 1) * waveEnv * foam;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isUltimate ? 320 : 480 + formIndex * 35, now);
    filter.frequency.exponentialRampToValueAtTime(isUltimate ? 2400 : 1950, now + dur * 0.42);
    filter.frequency.exponentialRampToValueAtTime(280, now + dur);
    filter.Q.value = isUltimate ? 1.4 : 2.1;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime((isUltimate ? 0.42 : 0.28) * this.volume, now + 0.08);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.03);

    const notes = isUltimate ? [293.66, 440.0, 587.33, 880.0, 1174.66] : [392.0, 587.33 + formIndex * 24];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * (isUltimate ? 0.14 : 0.07);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = isUltimate && idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t0 + 0.22);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime((isUltimate ? 0.18 : 0.12) * this.volume, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + (isUltimate ? 0.48 : 0.28));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + (isUltimate ? 0.52 : 0.3));
    });
  }

  public playWaterDodgeRoll() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const dur = 0.36;

    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(360, now + dur);
    bp.Q.value = 1.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28 * this.volume, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    const whoosh = ctx.createOscillator();
    const wGain = ctx.createGain();
    whoosh.type = 'sine';
    whoosh.frequency.setValueAtTime(240, now);
    whoosh.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    whoosh.frequency.exponentialRampToValueAtTime(190, now + dur);
    wGain.gain.setValueAtTime(0.11 * this.volume, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    whoosh.connect(wGain);
    wGain.connect(ctx.destination);
    whoosh.start(now);
    whoosh.stop(now + dur + 0.02);
  }

  public playCrowCaw() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;

    [0, 0.24].forEach((offset, idx) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(idx === 0 ? 740 : 690, t0);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 520 : 470, t0 + 0.18);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(48, t0);
      modGain.gain.setValueAtTime(65, t0);
      mod.connect(modGain);
      modGain.connect(osc.frequency);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1350, t0);
      filter.Q.value = 2.4;

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.24 * this.volume, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t0);
      mod.start(t0);
      osc.stop(t0 + 0.22);
      mod.stop(t0 + 0.22);
    });
  }

  public playFinalSelectionFanfare() {
    const ctx = this.getContext();
    if (!ctx || this.volume <= 0) return;
    const now = ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((freq, idx) => {
      const t0 = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.16 * this.volume, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.72);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.75);
    });
  }
}

export const soundEngine = new SoundEngine();
