import {
  AcousticEnvironmentProfile,
  DEFAULT_ACOUSTIC_LEDGER,
} from './environmentLedger';
import {
  EncodedWatermarkFrame,
  encodeStateWatermark,
  getCarrierFrequencies,
  MachineStatePayload,
  WatermarkBandMode,
} from './watermarkCodec';

export interface MixerBusLevels {
  masterGain: number; // 0..1
  mainBusGain: number; // 0..1
  spatialBusGain: number; // 0..1
  watermarkBusGain: number; // 0..1 (siloed sub-channel)
}

export interface AcousticSpectrumSnapshot {
  rmsEnergy: number;
  lowBand: number;
  midBand: number;
  highBand: number;
  watermarkCarrier: number;
  bins: Uint8Array; // 128 frequency bins (0..255)
  activeBitIndex: number;
}

// Standalone Zero-Dependency Intelligent 3-Bus Web Audio Mixer
// Bus 1: Main Audible Harmonic & Synth Bus (auto-leveled via DynamicsCompressor)
// Bus 2: Spatial Throw & Dynamic Environment Bus (Pan + Haas Delay + Wall Damping)
// Bus 3: Siloed Sub-Channel State Watermark Bus (Isolated high-pass FSK carrier)
export class DoubleRAcousticMixer {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGainNode: GainNode | null = null;
  private mainBusGainNode: GainNode | null = null;
  private spatialBusGainNode: GainNode | null = null;
  private spatialPanner: StereoPannerNode | null = null;
  private reflectionDelay: DelayNode | null = null;
  private reflectionFeedback: GainNode | null = null;
  private reflectionFilter: BiquadFilterNode | null = null;

  // Siloed Sub-Channel Watermark Bus
  private watermarkBusGainNode: GainNode | null = null;
  private watermarkFilter: BiquadFilterNode | null = null;
  private watermarkOsc: OscillatorNode | null = null;
  private watermarkGate: GainNode | null = null;

  // Continuous Shatter Hz oscillator
  private shatterOsc: OscillatorNode | null = null;
  private shatterGain: GainNode | null = null;

  // Live FFT Analyzer (preallocated zero-GC buffer)
  private analyser: AnalyserNode | null = null;
  private fftBins = new Uint8Array(128);
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micActive = false;

  private enabled = false;
  private watermarkActive = false;
  private watermarkBand: WatermarkBandMode = 'ultrasonic-silo';
  private watermarkTimer: number | null = null;
  private watermarkBitCursor = 0;
  private currentFrame: EncodedWatermarkFrame = encodeStateWatermark({
    terminalMask: 1,
    moveCount: 0,
    kernelCode: 0,
  });

  private profile: AcousticEnvironmentProfile = { ...DEFAULT_ACOUSTIC_LEDGER[0] };
  private levels: MixerBusLevels = {
    masterGain: 0.72,
    mainBusGain: 0.8,
    spatialBusGain: 0.65,
    watermarkBusGain: 0.25,
  };

  // Synthetic visual pulse decay when audio context is muted so spectrum stays informative
  private syntheticEnergy = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isMicActive(): boolean {
    return this.micActive;
  }

  public isWatermarkActive(): boolean {
    return this.watermarkActive;
  }

  public getProfile(): AcousticEnvironmentProfile {
    return this.profile;
  }

  public getLevels(): MixerBusLevels {
    return this.levels;
  }

  public getCurrentWatermarkFrame(): EncodedWatermarkFrame {
    return this.currentFrame;
  }

  public getWatermarkBand(): WatermarkBandMode {
    return this.watermarkBand;
  }

  private ensureGraph(): void {
    if (this.ctx) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Intelligent Master Compressor (prevents bus clipping across dynamic environments)
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.14;
    this.compressor = comp;

    const master = ctx.createGain();
    master.gain.value = this.levels.masterGain;
    this.masterGainNode = master;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.74;
    this.analyser = analyser;

    // Bus 1: Main Audible Bus
    const mainBus = ctx.createGain();
    mainBus.gain.value = this.levels.mainBusGain;
    this.mainBusGainNode = mainBus;

    // Bus 2: Spatial Throw & Environment Reflection Bus
    const spatialBus = ctx.createGain();
    spatialBus.gain.value = this.levels.spatialBusGain;
    this.spatialBusGainNode = spatialBus;

    const panner = ctx.createStereoPanner();
    const delay = ctx.createDelay(0.5);
    const feedback = ctx.createGain();
    const dampFilter = ctx.createBiquadFilter();
    dampFilter.type = 'lowpass';

    this.spatialPanner = panner;
    this.reflectionDelay = delay;
    this.reflectionFeedback = feedback;
    this.reflectionFilter = dampFilter;

    // Route Main -> Spatial Send & Compressor
    mainBus.connect(comp);
    mainBus.connect(spatialBus);
    spatialBus.connect(delay);
    delay.connect(dampFilter);
    dampFilter.connect(feedback);
    feedback.connect(delay);
    dampFilter.connect(panner);
    panner.connect(comp);

    // Bus 3: Siloed Sub-Channel State Watermark Bus (isolated high-pass carrier)
    const wmBus = ctx.createGain();
    wmBus.gain.value = this.levels.watermarkBusGain * 0.18;
    const wmFilter = ctx.createBiquadFilter();
    wmFilter.type = 'highpass';
    wmFilter.Q.value = 4.0;
    const wmGate = ctx.createGain();
    wmGate.gain.value = 0;

    this.watermarkBusGainNode = wmBus;
    this.watermarkFilter = wmFilter;
    this.watermarkGate = wmGate;

    wmGate.connect(wmFilter);
    wmFilter.connect(wmBus);
    // Route watermark directly to master & analyser (bypasses room reverb/delay so bits stay crisp)
    wmBus.connect(analyser);
    wmBus.connect(master);

    // Final output chain
    comp.connect(analyser);
    comp.connect(master);
    master.connect(ctx.destination);

    this.applyEnvironmentProfile(this.profile);
    this.applyWatermarkBand(this.watermarkBand);
  }

  public setEnabled(next: boolean, shatterActive = false, shatterHz = 144): void {
    this.enabled = next;
    if (next) {
      this.ensureGraph();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.syncShatter(shatterActive, shatterHz);
      if (this.watermarkActive) {
        this.startWatermarkCarrier();
      }
    } else {
      this.stopShatter();
      this.stopWatermarkCarrier();
    }
  }

  public applyEnvironmentProfile(profile: AcousticEnvironmentProfile): void {
    this.profile = { ...profile };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const delaySec = Math.max(0.008, Math.min(0.45, (profile.reflectionDelayMs + profile.haasOffsetMs) / 1000));
    if (this.reflectionDelay) {
      this.reflectionDelay.delayTime.setTargetAtTime(delaySec, now, 0.04);
    }
    if (this.reflectionFeedback) {
      this.reflectionFeedback.gain.setTargetAtTime(
        Math.max(0, Math.min(0.76, profile.reflectionFeedback)),
        now,
        0.04
      );
    }
    if (this.reflectionFilter) {
      this.reflectionFilter.frequency.setTargetAtTime(
        Math.max(250, Math.min(18000, profile.dampingCutoffHz)),
        now,
        0.04
      );
    }
    if (this.spatialPanner) {
      const pan = Math.max(-1, Math.min(1, profile.azimuthDeg / 90));
      this.spatialPanner.pan.setTargetAtTime(pan, now, 0.04);
    }
  }

  public setBusLevels(partial: Partial<MixerBusLevels>): void {
    this.levels = { ...this.levels, ...partial };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGainNode) {
      this.masterGainNode.gain.setTargetAtTime(this.levels.masterGain, now, 0.03);
    }
    if (this.mainBusGainNode) {
      this.mainBusGainNode.gain.setTargetAtTime(this.levels.mainBusGain, now, 0.03);
    }
    if (this.spatialBusGainNode) {
      this.spatialBusGainNode.gain.setTargetAtTime(this.levels.spatialBusGain, now, 0.03);
    }
    if (this.watermarkBusGainNode) {
      this.watermarkBusGainNode.gain.setTargetAtTime(this.levels.watermarkBusGain * 0.18, now, 0.03);
    }
  }

  public updateMachineState(payload: MachineStatePayload): EncodedWatermarkFrame {
    this.currentFrame = encodeStateWatermark(payload);
    return this.currentFrame;
  }

  public setWatermarkBand(mode: WatermarkBandMode): void {
    this.watermarkBand = mode;
    this.applyWatermarkBand(mode);
  }

  private applyWatermarkBand(mode: WatermarkBandMode): void {
    if (!this.ctx || !this.watermarkFilter) return;
    const { highpassHz } = getCarrierFrequencies(mode);
    this.watermarkFilter.frequency.setTargetAtTime(highpassHz, this.ctx.currentTime, 0.02);
  }

  public setWatermarkActive(active: boolean): void {
    this.watermarkActive = active;
    if (active && this.enabled) {
      this.startWatermarkCarrier();
    } else {
      this.stopWatermarkCarrier();
    }
  }

  private startWatermarkCarrier(): void {
    if (!this.ctx || !this.watermarkGate) return;
    if (!this.watermarkOsc) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const { spaceHz } = getCarrierFrequencies(this.watermarkBand);
      osc.frequency.value = spaceHz;
      osc.connect(this.watermarkGate);
      osc.start();
      this.watermarkOsc = osc;
    }
    this.watermarkGate.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.02);

    if (this.watermarkTimer === null) {
      // Shift FSK bit symbol every 65 ms (~15.4 baud deterministic state beacon)
      this.watermarkTimer = window.setInterval(() => {
        if (!this.ctx || !this.watermarkOsc || !this.watermarkActive) return;
        const bit = this.currentFrame.bits[this.watermarkBitCursor % 24];
        const { spaceHz, markHz } = getCarrierFrequencies(this.watermarkBand);
        this.watermarkOsc.frequency.setTargetAtTime(
          bit ? markHz : spaceHz,
          this.ctx.currentTime,
          0.008
        );
        this.watermarkBitCursor = (this.watermarkBitCursor + 1) % 24;
      }, 65);
    }
  }

  private stopWatermarkCarrier(): void {
    if (this.watermarkTimer !== null) {
      window.clearInterval(this.watermarkTimer);
      this.watermarkTimer = null;
    }
    if (this.watermarkGate && this.ctx) {
      this.watermarkGate.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    }
  }

  public emitWatermarkBurst(): void {
    this.syntheticEnergy = Math.max(this.syntheticEnergy, 0.75);
    if (!this.enabled) return;
    this.ensureGraph();
    if (!this.ctx || !this.watermarkBusGainNode) return;
    const now = this.ctx.currentTime;
    const { spaceHz, markHz } = getCarrierFrequencies(this.watermarkBand);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.35, now + 0.015);
    for (let i = 0; i < 8; i++) {
      const bit = this.currentFrame.bits[i];
      osc.frequency.setValueAtTime(bit ? markHz : spaceHz, now + i * 0.032);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(g);
    g.connect(this.watermarkFilter || this.watermarkBusGainNode);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  // Joker Sonography / Porpoise Echolocation Click-Train & Formant Ping
  public playPorpoiseSonographyPing(): void {
    this.syntheticEnergy = 1.0;
    if (!this.enabled) return;
    this.ensureGraph();
    if (!this.ctx || !this.mainBusGainNode) return;
    const now = this.ctx.currentTime;
    const clicks = 6;
    const interval = Math.max(0.025, 1 / Math.max(8, this.profile.porpoiseClickRateHz));

    for (let i = 0; i < clicks; i++) {
      const tStart = now + i * interval;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'triangle';
      const baseF = 1150 + i * 240;
      osc.frequency.setValueAtTime(baseF, tStart);
      osc.frequency.exponentialRampToValueAtTime(baseF * 2.1, tStart + 0.018);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.65, tStart + 0.055);

      filt.type = 'bandpass';
      filt.frequency.value = baseF * 1.4;
      filt.Q.value = 3.5;

      g.gain.setValueAtTime(0.0001, tStart);
      g.gain.linearRampToValueAtTime(0.11, tStart + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0005, tStart + 0.065);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.mainBusGainNode);
      osc.start(tStart);
      osc.stop(tStart + 0.07);
    }
  }

  // Spatial Throw / Directional Azimuth Sweep across the environment ledger
  public playSpatialThrowSweep(): void {
    this.syntheticEnergy = 0.9;
    if (!this.enabled) return;
    this.ensureGraph();
    if (!this.ctx || !this.mainBusGainNode) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const pan = this.ctx.createStereoPanner();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.55);

    const targetPan = Math.max(-1, Math.min(1, this.profile.azimuthDeg / 90));
    pan.pan.setValueAtTime(-targetPan || -0.75, now);
    pan.pan.linearRampToValueAtTime(targetPan || 0.75, now + 0.52);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.56);

    osc.connect(pan);
    pan.connect(g);
    g.connect(this.mainBusGainNode);
    osc.start(now);
    osc.stop(now + 0.58);
  }

  public playTwist(axisIndex: number): void {
    this.syntheticEnergy = Math.max(this.syntheticEnergy, 0.55);
    if (!this.enabled || !this.ctx || !this.mainBusGainNode) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 260 + axisIndex * 48;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, now + 0.065);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
    osc.connect(gain);
    gain.connect(this.mainBusGainNode);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playBlueRayPulse(): void {
    this.syntheticEnergy = 0.95;
    if (!this.enabled || !this.ctx || !this.mainBusGainNode) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(132, now + 0.42);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.45);
    osc.connect(gain);
    gain.connect(this.mainBusGainNode);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playTeslaContact(terminalId: number, active: boolean): void {
    this.syntheticEnergy = Math.max(this.syntheticEnergy, 0.72);
    if (!this.enabled || !this.ctx || !this.mainBusGainNode) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    filter.type = 'bandpass';
    const freq = (active ? 420 : 280) + terminalId * 34;
    filter.frequency.setValueAtTime(freq * 1.8, now);
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(active ? freq * 1.5 : freq * 0.72, now + 0.14);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.mainBusGainNode);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public syncShatter(active: boolean, hz: number): void {
    if (!this.enabled || !this.ctx || !this.mainBusGainNode || !active) {
      this.stopShatter();
      return;
    }

    if (!this.shatterOsc || !this.shatterGain) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = hz;
      filter.type = 'lowpass';
      filter.frequency.value = Math.min(900, hz * 2.5);
      gain.gain.value = 0.045;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.mainBusGainNode);
      osc.start();
      this.shatterOsc = osc;
      this.shatterGain = gain;
    } else {
      this.shatterOsc.frequency.setTargetAtTime(hz, this.ctx.currentTime, 0.05);
    }
  }

  private stopShatter(): void {
    if (this.shatterOsc) {
      try {
        this.shatterOsc.stop();
        this.shatterOsc.disconnect();
      } catch {
        // Already stopped
      }
      this.shatterOsc = null;
    }
    if (this.shatterGain) {
      try {
        this.shatterGain.disconnect();
      } catch {
        // Already disconnected
      }
      this.shatterGain = null;
    }
  }

  public async setMicEnabled(next: boolean): Promise<{ ok: boolean; error?: string }> {
    if (!next) {
      if (this.micSource) {
        try {
          this.micSource.disconnect();
        } catch {
          // Ignore
        }
        this.micSource = null;
      }
      if (this.micStream) {
        this.micStream.getTracks().forEach((tr) => tr.stop());
        this.micStream = null;
      }
      this.micActive = false;
      return { ok: true };
    }

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return { ok: false, error: 'Microphone API unavailable in this browser.' };
      }
      this.ensureGraph();
      if (!this.ctx || !this.analyser) {
        return { ok: false, error: 'Web Audio context unavailable.' };
      }
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const src = this.ctx.createMediaStreamSource(stream);
      // Feed strictly to analyser (never speakers) to prevent acoustic feedback loop
      src.connect(this.analyser);
      this.micStream = stream;
      this.micSource = src;
      this.micActive = true;
      return { ok: true };
    } catch {
      this.micActive = false;
      return { ok: false, error: 'Microphone permission denied or unavailable.' };
    }
  }

  // Zero-allocation real-time multi-band spectrum readout
  public sampleSpectrum(): AcousticSpectrumSnapshot {
    this.syntheticEnergy = Math.max(0, this.syntheticEnergy - 0.03);

    if (this.analyser && (this.enabled || this.micActive)) {
      this.analyser.getByteFrequencyData(this.fftBins);
    } else {
      // Quiet floor when muted so spectrum UI still indicates active watermark bit cursor
      this.fftBins.fill(0);
      if (this.syntheticEnergy > 0.01) {
        for (let i = 2; i < 42; i++) {
          this.fftBins[i] = Math.min(
            255,
            Math.round(this.syntheticEnergy * 180 * Math.exp(-Math.pow((i - 14) / 11, 2)))
          );
        }
      }
    }

    let low = 0;
    let mid = 0;
    let high = 0;
    let wm = 0;
    let total = 0;

    for (let i = 0; i < 128; i++) {
      const v = this.fftBins[i] / 255;
      total += v;
      if (i < 12) low += v;
      else if (i < 48) mid += v;
      else if (i < 96) high += v;
      else wm += v;
    }

    return {
      rmsEnergy: Math.min(1, (total / 128) * 2.4),
      lowBand: Math.min(1, (low / 12) * 1.4),
      midBand: Math.min(1, (mid / 36) * 1.6),
      highBand: Math.min(1, (high / 48) * 1.8),
      watermarkCarrier: this.watermarkActive
        ? Math.max(0.35, Math.min(1, (wm / 32) * 3.0))
        : Math.min(1, (wm / 32) * 2.2),
      bins: this.fftBins,
      activeBitIndex: this.watermarkBitCursor,
    };
  }
}

export const acousticMixer = new DoubleRAcousticMixer();
