import { createInitialLayers, midiToFreq, SCALES } from './presets';
import { ArpStep, EngineSnapshot, LayerId, LayerState, MasterFxState } from './types';

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = Math.max(0, amount * 160);
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    if (k < 1) {
      curve[i] = x;
    } else {
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
  }
  return curve;
}

function createNoiseBuffer(ctx: BaseAudioContext, durationSec = 1.2): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Generates an aggressive industrial cyber-vox starter buffer so the Sampler Arp
 * produces awesome playable sounds immediately before the user records their own voice.
 */
function createFactoryDragonSample(ctx: BaseAudioContext): AudioBuffer {
  const duration = 0.55;
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  // Synthesize a gritty formant "BAH-DAM" robotic synth vocal burst
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const env = Math.min(1, t / 0.012) * Math.exp(-t * 5.2);
    const pitch = 138 * (1 + 0.14 * Math.exp(-t * 14));
    const phase = 2 * Math.PI * pitch * t;
    // Formant-like harmonics + metallic ring mod
    const raw =
      0.5 * Math.sin(phase) +
      0.32 * Math.sin(phase * 2.01 + Math.sin(phase * 0.5)) +
      0.24 * Math.sin(phase * 5.2) * Math.exp(-t * 7) +
      0.16 * Math.sin(phase * 8.7) * Math.exp(-t * 10) +
      0.12 * (Math.random() * 2 - 1) * Math.exp(-t * 28);
    // Warm diode saturation
    data[i] = Math.tanh(raw * 2.2) * env * 0.92;
  }
  return buffer;
}

export function extractWaveform(buffer: AudioBuffer, bars = 48): number[] {
  const channel = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channel.length / bars));
  const result: number[] = [];
  let maxPeak = 0.01;
  for (let i = 0; i < bars; i++) {
    let peak = 0;
    const start = i * blockSize;
    const end = Math.min(channel.length, start + blockSize);
    for (let j = start; j < end; j++) {
      const val = Math.abs(channel[j]);
      if (val > peak) peak = val;
    }
    if (peak > maxPeak) maxPeak = peak;
    result.push(peak);
  }
  return result.map((v) => Math.max(0.06, v / maxPeak));
}

function encodeStereoWav16(
  buffer: AudioBuffer,
  startSample: number,
  frameCount: number
): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const left = buffer.getChannelData(0);
  const right = numChannels > 1 ? buffer.getChannelData(1) : left;

  const endSample = Math.min(buffer.length, startSample + frameCount);
  const actualFrames = Math.max(1, endSample - startSample);

  // Measure peak for clean headroom without clipping
  let peak = 0.001;
  for (let i = 0; i < actualFrames; i++) {
    const al = Math.abs(left[startSample + i] ?? 0);
    const ar = Math.abs(right[startSample + i] ?? 0);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
  }
  const normGain = peak > 0.96 ? 0.96 / peak : 1.0;

  const dataByteLength = actualFrames * 2 * 2; // stereo * 16-bit
  const wavBuffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(wavBuffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 2, true); // 2 channels (stereo)
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true); // byteRate = sampleRate * 2ch * 2bytes
  view.setUint16(32, 4, true); // blockAlign
  view.setUint16(34, 16, true); // bitsPerSample
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  const fadeSamples = Math.min(96, Math.floor(actualFrames / 8));
  for (let i = 0; i < actualFrames; i++) {
    let env = 1;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > actualFrames - fadeSamples) env = (actualFrames - i) / fadeSamples;

    const l = Math.max(-1, Math.min(1, (left[startSample + i] ?? 0) * normGain * env));
    const r = Math.max(-1, Math.min(1, (right[startSample + i] ?? 0) * normGain * env));

    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

export class BadamAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private masterDrive: WaveShaperNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedbackGain: GainNode | null = null;
  private delayWetGain: GainNode | null = null;
  private delayToneFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private layerGains: Record<LayerId, GainNode | null> = {
    drums: null,
    bass: null,
    melody: null,
    sampler: null,
  };
  private noiseBuffer: AudioBuffer | null = null;

  // Sampler buffers (normal + reversed)
  private sampleBuffer: AudioBuffer | null = null;
  private reversedSampleBuffer: AudioBuffer | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private recordedChunks: Blob[] = [];
  private recordStopTimeout: number | null = null;

  // Lookahead clock scheduler (tight 45ms lookahead for instant responsive layering in strict sync)
  private schedulerTimer: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private readonly scheduleAheadTime = 0.045;
  private readonly lookaheadMs = 15;
  private audioUnlocked = false;

  // Live state reference — pre-initialized so even an instant pre-effect tap produces audio
  private state: EngineSnapshot = {
    isPlaying: false,
    bpm: 132,
    scaleId: 'phrygian',
    rootMidi: SCALES.phrygian.rootMidi,
    activeLayer: 'drums',
    layers: createInitialLayers(),
    fx: {
      cutoff: 0.84,
      resonance: 0.24,
      delayTime: 0.38,
      delayFeedback: 0.32,
      drive: 0.26,
      swing: 0.12,
      masterVolume: 0.86,
    },
  };
  private stepListeners: Set<(step: number) => void> = new Set();
  private audioStateListeners: Set<(running: boolean) => void> = new Set();
  private lastBassFreq = 82.41;
  private waitingForResume = false;
  private iosSilentAudioEl: HTMLAudioElement | null = null;

  // Active touch state per layer for immediate live expression
  private heldLayer: LayerId | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockHandler = () => {
        this.unlockAudio();
      };
      // Register capture-phase non-passive listeners for user activation across iOS Safari, iPadOS & Desktop
      window.addEventListener('pointerdown', unlockHandler, { capture: true, passive: true });
      window.addEventListener('pointerup', unlockHandler, { capture: true, passive: true });
      window.addEventListener('touchstart', unlockHandler, { capture: true, passive: true });
      window.addEventListener('touchend', unlockHandler, { capture: true, passive: true });
      window.addEventListener('mousedown', unlockHandler, { capture: true, passive: true });
      window.addEventListener('mouseup', unlockHandler, { capture: true, passive: true });
      window.addEventListener('click', unlockHandler, { capture: true, passive: true });
      window.addEventListener('keydown', unlockHandler, { capture: true, passive: true });
    }
  }

  public isAudioRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  public onAudioState(cb: (running: boolean) => void): () => void {
    this.audioStateListeners.add(cb);
    return () => {
      this.audioStateListeners.delete(cb);
    };
  }

  private emitAudioState(running: boolean): void {
    this.audioStateListeners.forEach((cb) => cb(running));
  }

  private enableIosPlaybackSession(): void {
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      // Never lock to 'playback' because iOS Safari blocks getUserMedia microphone access in playback-only mode.
      if (nav.audioSession && nav.audioSession.type === 'playback') {
        nav.audioSession.type = 'auto';
      }
    } catch {
      // Ignore on browsers without AudioSession API
    }
  }

  /**
   * Plays a tiny silent inline WAV via HTMLAudioElement once on first gesture.
   * This forces iOS Safari (even with the iPhone silent switch engaged!) to wake
   * the hardware speaker route so Web Audio plays immediately.
   */
  private wakeIosMediaElement(): void {
    if (this.audioUnlocked || typeof document === 'undefined') return;
    try {
      if (!this.iosSilentAudioEl) {
        const audio = document.createElement('audio');
        audio.setAttribute('playsinline', 'true');
        audio.setAttribute('webkit-playsinline', 'true');
        audio.preload = 'auto';
        // Minimal valid 1-sample silent PCM WAV data URI
        audio.src =
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        this.iosSilentAudioEl = audio;
      }
      const p = this.iosSilentAudioEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Ignore autoplay promise rejection before user activation
        });
      }
    } catch {
      // Ignore
    }
  }

  public unlockAudio(): void {
    this.enableIosPlaybackSession();
    this.wakeIosMediaElement();
    const ctx = this.ensureContext();
    if (ctx.state !== 'running') {
      void ctx.resume().then(() => {
        this.onContextResumed();
      });
    } else {
      this.audioUnlocked = true;
      this.emitAudioState(true);
      if (this.waitingForResume) {
        this.onContextResumed();
      }
    }
  }

  private onContextResumed(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.audioUnlocked = true;
    this.emitAudioState(true);
    if (this.schedulerTimer !== null && (this.waitingForResume || this.nextNoteTime < this.ctx.currentTime - 0.05)) {
      this.waitingForResume = false;
      this.nextNoteTime = this.ctx.currentTime + 0.006;
      this.scheduler();
    }
  }

  public ensureContext(): AudioContext {
    this.enableIosPlaybackSession();
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.ctx.onstatechange = () => {
        const running = this.ctx?.state === 'running';
        this.emitAudioState(Boolean(running));
        if (running) {
          this.onContextResumed();
        }
      };

      this.masterDrive = this.ctx.createWaveShaper();
      this.masterDrive.oversample = '2x';
      this.masterDrive.curve = makeDistortionCurve(0.25);

      this.masterFilter = this.ctx.createBiquadFilter();
      this.masterFilter.type = 'lowpass';
      this.masterFilter.frequency.value = 14000;
      this.masterFilter.Q.value = 1.4;

      // Analog-style dark dub delay send
      this.delayNode = this.ctx.createDelay(1.5);
      this.delayNode.delayTime.value = 0.28;
      this.delayFeedbackGain = this.ctx.createGain();
      this.delayFeedbackGain.gain.value = 0.34;
      this.delayToneFilter = this.ctx.createBiquadFilter();
      this.delayToneFilter.type = 'lowpass';
      this.delayToneFilter.frequency.value = 3400;
      this.delayWetGain = this.ctx.createGain();
      this.delayWetGain.gain.value = 0.24;

      // Punchy master glue limiter
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 8;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.72;

      // Per-layer buses
      (['drums', 'bass', 'melody', 'sampler'] as LayerId[]).forEach((id) => {
        const gain = this.ctx!.createGain();
        gain.gain.value = 0.82;
        gain.connect(this.masterDrive!);
        this.layerGains[id] = gain;
      });

      // Master chain
      this.masterDrive.connect(this.masterFilter);
      // Dry path
      this.masterFilter.connect(this.compressor);
      // Delay send path
      this.masterFilter.connect(this.delayNode);
      this.delayNode.connect(this.delayToneFilter);
      this.delayToneFilter.connect(this.delayFeedbackGain);
      this.delayFeedbackGain.connect(this.delayNode);
      this.delayToneFilter.connect(this.delayWetGain);
      this.delayWetGain.connect(this.compressor);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.noiseBuffer = createNoiseBuffer(this.ctx, 1.0);
      this.setSampleBuffer(createFactoryDragonSample(this.ctx));

      if (this.state) {
        this.applyMasterFx(this.state.fx, this.state.bpm);
        this.syncLayerVolumes(this.state.layers);
      }
    }

    if (this.ctx.state !== 'running') {
      void this.ctx.resume().then(() => {
        this.onContextResumed();
      });
    } else {
      this.audioUnlocked = true;
    }

    // Play a 1-sample silent buffer on gesture until context is running (iOS Safari hardware speaker wake)
    if (!this.audioUnlocked && this.ctx) {
      try {
        const silent = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        const src = this.ctx.createBufferSource();
        src.buffer = silent;
        src.connect(this.ctx.destination);
        src.start(0);
      } catch {
        // Ignore if context cannot start yet
      }
    }
    return this.ctx;
  }

  public getMasterOutputNode(): AudioNode | null {
    this.ensureContext();
    return this.compressor;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getFactoryWaveform(): number[] {
    if (this.sampleBuffer) {
      return extractWaveform(this.sampleBuffer, 48);
    }
    // Fallback deterministic visual bars before AudioContext unlocks
    return Array.from({ length: 48 }, (_, i) => {
      const env = Math.exp(-i / 18);
      return Math.max(0.08, Math.abs(Math.sin(i * 0.75) * 0.85 + Math.cos(i * 1.9) * 0.15) * env);
    });
  }

  private setSampleBuffer(buffer: AudioBuffer): void {
    this.sampleBuffer = buffer;
    if (this.ctx) {
      const rev = this.ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const src = buffer.getChannelData(c);
        const dst = rev.getChannelData(c);
        for (let i = 0; i < src.length; i++) {
          dst[i] = src[src.length - 1 - i];
        }
      }
      this.reversedSampleBuffer = rev;
    }
  }

  public resetToFactorySample(): { waveform: number[]; duration: number } {
    const ctx = this.ensureContext();
    const factory = createFactoryDragonSample(ctx);
    this.setSampleBuffer(factory);
    return {
      waveform: extractWaveform(factory, 48),
      duration: factory.duration,
    };
  }

  public loadExternalSampleBuffer(rawBuffer: AudioBuffer): { waveform: number[]; duration: number } {
    const ctx = this.ensureContext();
    const processed = this.trimAndNormalizeBuffer(ctx, rawBuffer);
    this.setSampleBuffer(processed);
    return {
      waveform: extractWaveform(processed, 48),
      duration: processed.duration,
    };
  }

  public syncState(snapshot: EngineSnapshot): void {
    this.state = snapshot;
    if (this.ctx) {
      this.applyMasterFx(snapshot.fx, snapshot.bpm);
      this.syncLayerVolumes(snapshot.layers);
    }
  }

  public setHeldLayer(layerId: LayerId | null): void {
    this.heldLayer = layerId;
  }

  /**
   * Synchronously engages a layer directly from the XY pad pointerdown event.
   * - If the transport is idle (Play has NOT been pressed yet), unlocks Web Audio,
   *   synchronously activates the layer, starts the master clock at step 0, and
   *   schedules step 0 IMMEDIATELY (~6ms) so sound plays from the very first touch!
   * - If the transport is ALREADY running (e.g. Bass is playing and you add Melody),
   *   keeps the running master clock untouched and synchronously arms the new layer
   *   so it enters 100% phase-locked on the exact next 16th-note grid tick!
   */
  public engageLayerFromPad(layerId: LayerId, x: number, y: number, latchMode: boolean): boolean {
    this.unlockAudio();
    const ctx = this.ensureContext();
    this.heldLayer = layerId;

    if (this.state) {
      const targetLayer = this.state.layers[layerId];
      targetLayer.x = x;
      targetLayer.y = y;
      targetLayer.muted = false;
      if (latchMode) {
        targetLayer.active = true;
      }
      const gain = this.layerGains[layerId];
      if (gain) {
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setValueAtTime(targetLayer.volume, ctx.currentTime);
      }
    }

    if (this.schedulerTimer === null) {
      this.start();
      return true;
    }
    return false;
  }

  public releaseLayerFromPad(layerId: LayerId, latchMode: boolean): void {
    if (this.heldLayer === layerId) {
      this.heldLayer = null;
    }
    if (!latchMode && this.state) {
      this.state.layers[layerId].active = false;
    }
  }

  public updateLayerXY(layerId: LayerId, x: number, y: number): void {
    if (!this.state) return;
    this.state.layers[layerId].x = x;
    this.state.layers[layerId].y = y;
  }

  public applyMasterFx(fx: MasterFxState, bpm: number): void {
    if (!this.ctx || !this.masterFilter || !this.masterDrive || !this.delayNode || !this.delayFeedbackGain || !this.delayWetGain || !this.masterGain) {
      return;
    }
    const now = this.ctx.currentTime;

    // Exponential filter cutoff 120Hz -> 18,500Hz
    const cutoffHz = 120 * Math.pow(154, Math.max(0, Math.min(1, fx.cutoff)));
    this.masterFilter.frequency.setTargetAtTime(cutoffHz, now, 0.015);
    this.masterFilter.Q.setTargetAtTime(0.7 + fx.resonance * 15.5, now, 0.015);

    // Analog drive curve
    this.masterDrive.curve = makeDistortionCurve(fx.drive);

    // Tempo-aware or free tape delay time (60ms to 1.5 beats)
    const beatSec = 60 / Math.max(60, bpm);
    const delaySec = Math.max(0.045, Math.min(1.2, 0.05 + fx.delayTime * beatSec * 1.25));
    this.delayNode.delayTime.setTargetAtTime(delaySec, now, 0.04);

    // Feedback & wet send scale together with subtle tape warmth
    const fb = Math.min(0.82, fx.delayFeedback * 0.8);
    const wet = fx.delayFeedback <= 0.01 ? 0 : Math.min(0.68, 0.08 + fx.delayFeedback * 0.62);
    this.delayFeedbackGain.gain.setTargetAtTime(fb, now, 0.02);
    this.delayWetGain.gain.setTargetAtTime(wet, now, 0.02);

    this.masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1.1, fx.masterVolume)), now, 0.015);
  }

  private syncLayerVolumes(layers: Record<LayerId, LayerState>): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    (['drums', 'bass', 'melody', 'sampler'] as LayerId[]).forEach((id) => {
      const gain = this.layerGains[id];
      const layer = layers[id];
      if (gain && layer) {
        const target = layer.muted ? 0 : layer.volume;
        gain.gain.setTargetAtTime(target, now, 0.015);
      }
    });
  }

  public onStep(cb: (step: number) => void): () => void {
    this.stepListeners.add(cb);
    return () => {
      this.stepListeners.delete(cb);
    };
  }

  public start(): void {
    const ctx = this.ensureContext();
    if (this.schedulerTimer !== null) return;

    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.008;
    this.waitingForResume = ctx.state !== 'running';

    this.schedulerTimer = window.setInterval(() => {
      this.scheduler();
    }, this.lookaheadMs);

    // Run first scheduler pass immediately if context is already running
    this.scheduler();
  }

  public stop(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.waitingForResume = false;
    this.currentStep = 0;
    this.emitStep(-1);
  }

  /**
   * Immediate low-latency one-shot preview trigger when touching the XY pad
   * while playback starts, so fingers get instant tactile audio response.
   */
  public triggerImmediateHit(layerId: LayerId, x: number, y: number): void {
    const ctx = this.ensureContext();
    if (!this.state) return;
    const now = ctx.currentTime + 0.004;
    const stepDuration = 60 / this.state.bpm / 4;
    const layer = { ...this.state.layers[layerId], x, y };

    if (layerId === 'drums') {
      this.triggerKick(now, layer, 0.95);
      if (y > 0.5) this.triggerHat(now, layer, false, 0.45);
    } else if (layerId === 'bass') {
      const freq = this.computeArpFreq(layer, 0, -12);
      this.triggerBassNote(now, stepDuration, freq, layer, true, false);
    } else if (layerId === 'melody') {
      const freq = this.computeArpFreq(layer, 0, 12);
      this.triggerMelodyNote(now, stepDuration, freq, layer, true);
    } else if (layerId === 'sampler') {
      this.triggerSamplerNote(now, stepDuration, layer, 0, true);
    }
  }

  private emitStep(step: number): void {
    this.stepListeners.forEach((cb) => cb(step));
  }

  private scheduler(): void {
    if (!this.ctx || !this.state) return;

    // Never call ctx.resume() inside setInterval (Safari piles up rejected promises outside gestures).
    // Simply hold step 0 ready until onContextResumed() fires from the gesture unlock.
    if (this.ctx.state !== 'running') {
      this.waitingForResume = true;
      return;
    }

    if (this.waitingForResume || this.nextNoteTime < this.ctx.currentTime - 0.12) {
      this.waitingForResume = false;
      this.nextNoteTime = this.ctx.currentTime + 0.006;
    }

    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
      const stepToPlay = this.currentStep;
      const playTime = this.nextNoteTime;

      this.scheduleStep(stepToPlay, playTime);

      // Schedule UI playhead update synchronized to audio clock
      const delayMs = Math.max(0, (playTime - this.ctx.currentTime) * 1000);
      window.setTimeout(() => {
        if (this.schedulerTimer !== null) {
          this.emitStep(stepToPlay);
        }
      }, delayMs);

      // Advance clock with analog swing on odd 16th steps
      const baseStepSec = 60 / Math.max(60, this.state.bpm) / 4;
      const swingAmt = this.state.fx.swing * 0.42;
      const stepDuration = stepToPlay % 2 === 0 ? baseStepSec * (1 + swingAmt) : baseStepSec * (1 - swingAmt);
      this.nextNoteTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % 16;
    }
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.state) return;
    const stepDuration = 60 / Math.max(60, this.state.bpm) / 4;

    (['drums', 'bass', 'melody', 'sampler'] as LayerId[]).forEach((id) => {
      const layer = this.state!.layers[id];
      const shouldSound = !layer.muted && (layer.active || this.heldLayer === id);
      if (!shouldSound) return;

      if (id === 'drums') {
        this.scheduleDrumsStep(step, time, stepDuration, layer);
      } else if (id === 'bass') {
        this.scheduleArpLayer(step, time, stepDuration, layer, 'bass');
      } else if (id === 'melody') {
        this.scheduleArpLayer(step, time, stepDuration, layer, 'melody');
      } else if (id === 'sampler') {
        this.scheduleArpLayer(step, time, stepDuration, layer, 'sampler');
      }
    });
  }

  // =========================================================================
  // DRUM SYNTHESIS ENGINE (Industrial / Cyberpunk / 909 / Foundry)
  // =========================================================================
  private scheduleDrumsStep(step: number, time: number, stepDur: number, layer: LayerState): void {
    const pattern = layer.drumSteps;
    if (!pattern) return;

    const x = layer.x; // 0..1 morphs breakbeat fills, double-time ratchets & syncopation
    const y = layer.y; // 0..1 morphs grit, metallic hat intensity & filter brightness

    const kickHit = pattern.kick[step] || (x > 0.72 && step === 14) || (x > 0.85 && step === 11);
    const snareHit = pattern.snare[step] || (x > 0.65 && step === 15);
    const hatHit = pattern.hat[step] || (y > 0.62 && step % 2 === 1) || (y > 0.84);
    const percHit = pattern.perc[step] || (x > 0.52 && y > 0.55 && step % 4 === 2);

    if (kickHit) {
      this.triggerKick(time, layer, 1.0);
      // Ratchet double-kick fill at high X on bar turnaround
      if (x > 0.78 && (step === 14 || step === 15)) {
        this.triggerKick(time + stepDur * 0.5, layer, 0.75);
      }
    }
    if (snareHit) {
      this.triggerSnare(time, layer, step === 4 || step === 12 ? 1.0 : 0.72);
      if (x > 0.82 && step === 15) {
        this.triggerSnare(time + stepDur * 0.5, layer, 0.65);
      }
    }
    if (hatHit) {
      const open = (step % 4 === 2 && y > 0.45) || (step === 14 && y > 0.6);
      this.triggerHat(time, layer, open, 0.55 + y * 0.45);
      // High-X glitchy 32nd hi-hat roll
      if (x > 0.7 && step % 4 === 3) {
        this.triggerHat(time + stepDur * 0.5, layer, false, 0.45);
      }
    }
    if (percHit) {
      this.triggerIndustrialPerc(time, layer, 0.65 + y * 0.35);
    }
  }

  private triggerKick(time: number, layer: LayerState, velocity: number): void {
    const ctx = this.ctx;
    const dest = this.layerGains.drums;
    if (!ctx || !dest) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const shaper = ctx.createWaveShaper();

    const preset = layer.presetIndex;
    const startFreq = preset === 3 ? 210 : preset === 1 ? 135 : 165;
    const endFreq = preset === 3 ? 48 : preset === 1 ? 36 : 42;
    const decay = preset === 3 ? 0.36 : preset === 2 ? 0.24 : 0.32;

    osc.type = preset === 3 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(startFreq + layer.y * 40, time);
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + 0.055);
    osc.frequency.exponentialRampToValueAtTime(Math.max(26, endFreq * 0.75), time + decay);

    const grit = preset === 3 ? 0.85 : 0.25 + layer.y * 0.45;
    shaper.curve = makeDistortionCurve(grit);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(velocity * 1.15, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + decay);

    osc.connect(shaper);
    shaper.connect(gain);
    gain.connect(dest);

    osc.start(time);
    osc.stop(time + decay + 0.02);
  }

  private triggerSnare(time: number, layer: LayerState, velocity: number): void {
    const ctx = this.ctx;
    const dest = this.layerGains.drums;
    if (!ctx || !dest || !this.noiseBuffer) return;

    const preset = layer.presetIndex;
    const decay = preset === 1 ? 0.28 : 0.19;

    // Noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = preset === 1 ? 'bandpass' : 'highpass';
    filter.frequency.setValueAtTime(900 + layer.y * 2600, time);
    filter.Q.value = preset === 1 ? 2.6 : 0.9;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(velocity * 0.75, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + decay);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(dest);
    noise.start(time);
    noise.stop(time + decay + 0.02);

    // Snare body / industrial clang tone
    const tone = ctx.createOscillator();
    tone.type = preset === 1 ? 'square' : 'triangle';
    const bodyFreq = preset === 1 ? 245 : 185;
    tone.frequency.setValueAtTime(bodyFreq + layer.x * 55, time);
    tone.frequency.exponentialRampToValueAtTime(95, time + 0.08);

    const toneGain = ctx.createGain();
    toneGain.gain.setValueAtTime(velocity * 0.58, time);
    toneGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    tone.connect(toneGain);
    toneGain.connect(dest);
    tone.start(time);
    tone.stop(time + 0.13);
  }

  private triggerHat(time: number, layer: LayerState, open: boolean, velocity: number): void {
    const ctx = this.ctx;
    const dest = this.layerGains.drums;
    if (!ctx || !dest || !this.noiseBuffer) return;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(5200 + layer.y * 3800, time);
    hp.Q.value = 1.2;

    const decay = open ? 0.18 : 0.048;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(velocity * 0.34, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + decay);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(dest);
    noise.start(time);
    noise.stop(time + decay + 0.015);
  }

  private triggerIndustrialPerc(time: number, layer: LayerState, velocity: number): void {
    const ctx = this.ctx;
    const dest = this.layerGains.drums;
    if (!ctx || !dest) return;

    // Metallic FM anvil hit
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const outGain = ctx.createGain();
    const bp = ctx.createBiquadFilter();

    const base = 310 + layer.x * 420;
    carrier.type = 'square';
    carrier.frequency.setValueAtTime(base, time);
    mod.type = 'sawtooth';
    mod.frequency.setValueAtTime(base * 1.414, time);
    modGain.gain.setValueAtTime(base * 2.2, time);
    modGain.gain.exponentialRampToValueAtTime(10, time + 0.11);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100 + layer.y * 2800, time);
    bp.Q.value = 3.2;

    outGain.gain.setValueAtTime(velocity * 0.32, time);
    outGain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(bp);
    bp.connect(outGain);
    outGain.connect(dest);

    carrier.start(time);
    mod.start(time);
    carrier.stop(time + 0.15);
    mod.stop(time + 0.15);
  }

  // =========================================================================
  // ARPEGGIO PITCH COMPUTATION (Respects Custom Steps + Arp Modes + XY Pad)
  // =========================================================================
  private getResolvedStep(layer: LayerState, stepIndex: number): ArpStep {
    const steps = layer.arpSteps;
    const normStep = ((stepIndex % steps.length) + steps.length) % steps.length;
    const baseStep = steps[normStep];
    if (layer.arpMode === 'custom' || !baseStep.active) {
      return baseStep;
    }

    // Collect active steps to arpeggiate through, strictly locked to bar phase (resets cleanly on step 0)
    const activeSteps = steps.filter((s) => s.active);
    if (activeSteps.length === 0) {
      return baseStep;
    }

    // Count ordinal index of this active step within the 16-step bar so rhythm never drifts
    let activeOrdinal = 0;
    for (let i = 0; i < normStep; i++) {
      if (steps[i].active) activeOrdinal++;
    }

    const sorted = [...activeSteps].sort((a, b) => a.degree + a.octave * 8 - (b.degree + b.octave * 8));
    let picked: ArpStep;
    if (layer.arpMode === 'up') {
      picked = sorted[activeOrdinal % sorted.length];
    } else if (layer.arpMode === 'down') {
      picked = sorted[(sorted.length - 1 - (activeOrdinal % sorted.length) + sorted.length) % sorted.length];
    } else if (layer.arpMode === 'updown') {
      const cycle = Math.max(1, sorted.length * 2 - 2);
      const pos = activeOrdinal % cycle;
      const idx = pos < sorted.length ? pos : cycle - pos;
      picked = sorted[Math.max(0, Math.min(sorted.length - 1, idx))];
    } else {
      // acid: bar-locked deterministic industrial leap pattern
      const idx = (activeOrdinal * 3 + Math.floor(layer.x * 5)) % sorted.length;
      picked = sorted[idx];
    }

    // Preserve the step's bar-locked accent/gate timing while applying arp pitch/octave
    return {
      ...baseStep,
      degree: picked.degree,
      octave: picked.octave,
    };
  }

  private computeArpFreq(layer: LayerState, stepIndex: number, baseOctaveOffsetSemitones: number): number {
    const scale = SCALES[this.state?.scaleId ?? 'phrygian'];
    const step = this.getResolvedStep(layer, stepIndex);
    // X-axis transposes smoothly through scale degrees (0..7) so moving finger across X plays expressive riffs!
    const xTransposeDegrees = Math.floor(layer.x * 7.99);
    const totalDegree = step.degree + xTransposeDegrees;
    const octaveShift = Math.floor(totalDegree / scale.intervals.length) + step.octave;
    const degInScale = ((totalDegree % scale.intervals.length) + scale.intervals.length) % scale.intervals.length;

    const midi = scale.rootMidi + baseOctaveOffsetSemitones + scale.intervals[degInScale] + octaveShift * 12;
    return midiToFreq(Math.max(24, Math.min(108, midi)));
  }

  private scheduleArpLayer(
    stepIndex: number,
    time: number,
    stepDur: number,
    layer: LayerState,
    kind: 'bass' | 'melody' | 'sampler'
  ): void {
    const step = this.getResolvedStep(layer, stepIndex);
    if (!step.active) return;

    if (kind === 'bass') {
      const freq = this.computeArpFreq(layer, stepIndex, -6);
      this.triggerBassNote(time, stepDur * step.gate, freq, layer, step.accent, step.slide);
      // High Y adds screaming 32nd octave acid blip on accented steps
      if (layer.y > 0.85 && step.accent) {
        this.triggerBassNote(time + stepDur * 0.5, stepDur * 0.4, freq * 2, layer, false, false);
      }
    } else if (kind === 'melody') {
      const freq = this.computeArpFreq(layer, stepIndex, 12);
      this.triggerMelodyNote(time, stepDur * step.gate, freq, layer, step.accent);
      // High Y triggers double-speed 1/32 cyberpunk shimmer step
      if (layer.y > 0.82 && stepIndex % 2 === 0) {
        const freq2 = this.computeArpFreq(layer, (stepIndex + 1) % 16, 24);
        this.triggerMelodyNote(time + stepDur * 0.5, stepDur * 0.42, freq2, layer, false);
      }
    } else if (kind === 'sampler') {
      this.triggerSamplerNote(time, stepDur * step.gate, layer, stepIndex, step.accent);
      if (layer.y > 0.8 && step.accent) {
        this.triggerSamplerNote(time + stepDur * 0.5, stepDur * 0.42, layer, (stepIndex + 2) % 16, false);
      }
    }
  }

  // =========================================================================
  // SYNTH BASS ENGINE (303 Acid / Reese Grind / Punk Fuzz / EBM Iron Stab)
  // =========================================================================
  private triggerBassNote(
    time: number,
    dur: number,
    freq: number,
    layer: LayerState,
    accent: boolean,
    slide: boolean
  ): void {
    const ctx = this.ctx;
    const dest = this.layerGains.bass;
    if (!ctx || !dest) return;

    const preset = layer.presetIndex;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const vca = ctx.createGain();
    const shaper = ctx.createWaveShaper();

    if (preset === 0) {
      // 303 Acid Saw
      osc1.type = 'sawtooth';
      osc2.type = 'square';
    } else if (preset === 1) {
      // Reese Grind
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc2.detune.value = 18 + layer.y * 14;
    } else if (preset === 2) {
      // Punk Fuzz Sub
      osc1.type = 'square';
      osc2.type = 'sine';
    } else {
      // EBM Iron Stab
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
    }

    const startFreq = slide ? this.lastBassFreq : freq;
    this.lastBassFreq = freq;

    osc1.frequency.setValueAtTime(startFreq, time);
    osc2.frequency.setValueAtTime(preset === 2 ? startFreq * 0.5 : startFreq * (preset === 3 ? 1.5 : 1), time);
    if (slide) {
      osc1.frequency.exponentialRampToValueAtTime(freq, time + Math.min(0.08, dur * 0.6));
      osc2.frequency.exponentialRampToValueAtTime(
        preset === 2 ? freq * 0.5 : freq * (preset === 3 ? 1.5 : 1),
        time + Math.min(0.08, dur * 0.6)
      );
    }

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = preset === 0 ? 0.25 : preset === 1 ? 0.72 : 0.65;

    filter.type = 'lowpass';
    const baseCut = 180 + layer.y * 2800;
    const peakCut = Math.min(12000, baseCut * (accent ? 3.2 : 2.1));
    filter.frequency.setValueAtTime(peakCut, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, baseCut * 0.55), time + dur + 0.05);
    filter.Q.setValueAtTime(preset === 0 ? 6 + layer.y * 10 : 2.5 + layer.y * 6.5, time);

    shaper.curve = makeDistortionCurve(preset === 2 ? 0.75 : 0.28 + layer.y * 0.35);

    const peakGain = accent ? 0.72 : 0.54;
    vca.gain.setValueAtTime(0.0008, time);
    vca.gain.linearRampToValueAtTime(peakGain, time + 0.006);
    vca.gain.exponentialRampToValueAtTime(0.0008, time + dur + 0.06);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(shaper);
    shaper.connect(vca);
    vca.connect(dest);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.08);
    osc2.stop(time + dur + 0.08);
  }

  // =========================================================================
  // MELODY ARP ENGINE (Razor Saw / CRT Chip Punk / Wire FM / Riot Square)
  // =========================================================================
  private triggerMelodyNote(
    time: number,
    dur: number,
    freq: number,
    layer: LayerState,
    accent: boolean
  ): void {
    const ctx = this.ctx;
    const dest = this.layerGains.melody;
    if (!ctx || !dest) return;

    const preset = layer.presetIndex;
    const filter = ctx.createBiquadFilter();
    const vca = ctx.createGain();

    filter.type = preset === 1 ? 'bandpass' : 'lowpass';
    const baseCut = 650 + layer.y * 7800;
    filter.frequency.setValueAtTime(Math.min(15000, baseCut * (accent ? 1.8 : 1.25)), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(300, baseCut * 0.45), time + dur + 0.08);
    filter.Q.value = preset === 1 ? 2.4 : 2.2 + layer.y * 7.5;

    const peak = accent ? 0.48 : 0.36;
    vca.gain.setValueAtTime(0.0008, time);
    vca.gain.linearRampToValueAtTime(peak, time + 0.005);
    vca.gain.exponentialRampToValueAtTime(0.0008, time + dur + 0.09);

    if (preset === 2) {
      // Wire FM Bell
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();

      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(freq, time);
      mod.type = 'triangle';
      mod.frequency.setValueAtTime(freq * 2.756, time);
      modGain.gain.setValueAtTime(freq * (1.2 + layer.y * 2.6), time);
      modGain.gain.exponentialRampToValueAtTime(20, time + dur + 0.04);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(filter);

      carrier.start(time);
      mod.start(time);
      carrier.stop(time + dur + 0.11);
      mod.stop(time + dur + 0.11);
    } else {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = preset === 0 ? 'sawtooth' : 'square';
      osc2.type = preset === 1 ? 'square' : 'sawtooth';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(preset === 1 ? freq * 2 : freq, time);
      osc2.detune.value = preset === 0 ? 14 : preset === 3 ? -10 : 5;

      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = preset === 1 ? 0.35 : 0.6;

      osc1.connect(filter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(filter);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.11);
      osc2.stop(time + dur + 0.11);
    }

    filter.connect(vca);
    vca.connect(dest);
  }

  // =========================================================================
  // SAMPLER ARPEGGIO ENGINE (Recorded Voice/Sound pitched across ARP steps!)
  // =========================================================================
  private triggerSamplerNote(
    time: number,
    dur: number,
    layer: LayerState,
    stepIndex: number,
    accent: boolean
  ): void {
    const ctx = this.ctx;
    const dest = this.layerGains.sampler;
    if (!ctx || !dest || !this.sampleBuffer) return;

    const preset = layer.presetIndex;
    const useReverse = preset === 2 && this.reversedSampleBuffer;
    const buffer = useReverse ? this.reversedSampleBuffer! : this.sampleBuffer;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    // Compute musical pitch shift relative to scale root using playbackRate
    const scale = SCALES[this.state?.scaleId ?? 'phrygian'];
    const step = this.getResolvedStep(layer, stepIndex);
    const xSemitoneShift = Math.round((layer.x - 0.5) * 14); // -7..+7 semitones via X
    const deg = step.degree % scale.intervals.length;
    const semitones = scale.intervals[deg] + step.octave * 12 + xSemitoneShift;
    const playbackRate = Math.max(0.35, Math.min(3.5, Math.pow(2, semitones / 12)));
    src.playbackRate.setValueAtTime(playbackRate, time);

    const filter = ctx.createBiquadFilter();
    filter.type = preset === 3 ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(preset === 3 ? 450 + layer.y * 3600 : 800 + layer.y * 12000, time);
    filter.Q.value = preset === 3 ? 4.5 + layer.y * 8 : 1.1 + layer.y * 4.5;

    const vca = ctx.createGain();
    const sliceDur = preset === 1 ? Math.min(dur * 0.65, 0.12) : Math.min(dur * 1.4, buffer.duration / playbackRate);
    const startOffset = preset === 1 ? Math.min(buffer.duration * 0.45, layer.x * buffer.duration * 0.35) : 0;

    const peak = accent ? 0.95 : 0.72;
    vca.gain.setValueAtTime(0.0008, time);
    vca.gain.linearRampToValueAtTime(peak, time + 0.008);
    vca.gain.setValueAtTime(peak, time + Math.max(0.02, sliceDur - 0.025));
    vca.gain.exponentialRampToValueAtTime(0.0008, time + Math.max(0.04, sliceDur + 0.03));

    src.connect(filter);
    filter.connect(vca);
    vca.connect(dest);

    src.start(time, startOffset, Math.max(0.05, sliceDur + 0.04));
  }

  // =========================================================================
  // MICROPHONE VOICE / SOUND RECORDER FOR SAMPLER LAYER
  // =========================================================================
  public async startRecording(
    maxDurationMs = 3000,
    onProgress?: (pct: number) => void,
    onComplete?: (result: { waveform: number[]; duration: number }) => void,
    onError?: (message: string) => void
  ): Promise<void> {
    const ctx = this.ensureContext();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError?.('Microphone capture is not supported in this browser.');
      return;
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch {
      onError?.('Microphone permission denied. Allow mic access or use the built-in Dragon Vox.');
      return;
    }

    this.recordedChunks = [];
    const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', ''];
    const selectedMime = mimeCandidates.find((m) => !m || MediaRecorder.isTypeSupported(m)) ?? '';

    try {
      this.mediaRecorder = selectedMime
        ? new MediaRecorder(this.mediaStream, { mimeType: selectedMime })
        : new MediaRecorder(this.mediaStream);
    } catch {
      this.mediaRecorder = new MediaRecorder(this.mediaStream);
    }

    const startTime = performance.now();
    const progressTimer = window.setInterval(() => {
      const pct = Math.min(1, (performance.now() - startTime) / maxDurationMs);
      onProgress?.(pct);
    }, 40);

    this.mediaRecorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) this.recordedChunks.push(ev.data);
    };

    this.mediaRecorder.onstop = async () => {
      window.clearInterval(progressTimer);
      if (this.recordStopTimeout !== null) {
        window.clearTimeout(this.recordStopTimeout);
        this.recordStopTimeout = null;
      }
      this.cleanupStream();

      try {
        const blob = new Blob(this.recordedChunks, { type: this.mediaRecorder?.mimeType || 'audio/webm' });
        const arrayBuf = await blob.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf);
        const processed = this.trimAndNormalizeBuffer(ctx, decoded);
        this.setSampleBuffer(processed);
        onComplete?.({
          waveform: extractWaveform(processed, 48),
          duration: processed.duration,
        });
      } catch {
        onError?.('Could not decode recorded audio. Try recording again.');
      }
    };

    this.mediaRecorder.start();
    this.recordStopTimeout = window.setTimeout(() => {
      this.stopRecording();
    }, maxDurationMs);
  }

  public stopRecording(): void {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
    }
  }

  private cleanupStream(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
  }

  private trimAndNormalizeBuffer(ctx: AudioContext, input: AudioBuffer): AudioBuffer {
    const raw = input.getChannelData(0);
    let maxAmp = 0;
    for (let i = 0; i < raw.length; i++) {
      const a = Math.abs(raw[i]);
      if (a > maxAmp) maxAmp = a;
    }
    if (maxAmp < 0.005) return input;

    // Trim leading silence so the sample fires instantaneously on beat 1
    const threshold = maxAmp * 0.08;
    let startIdx = 0;
    while (startIdx < raw.length - 1 && Math.abs(raw[startIdx]) < threshold) {
      startIdx++;
    }
    startIdx = Math.max(0, startIdx - Math.floor(input.sampleRate * 0.008));

    const maxSamples = Math.min(raw.length - startIdx, Math.floor(input.sampleRate * 2.5));
    const outLen = Math.max(Math.floor(input.sampleRate * 0.15), maxSamples);
    const out = ctx.createBuffer(1, outLen, input.sampleRate);
    const dst = out.getChannelData(0);
    const norm = 0.92 / maxAmp;

    for (let i = 0; i < outLen; i++) {
      const srcVal = raw[startIdx + i] ?? 0;
      // Short fade-in/out to prevent clicks
      const fadeIn = i < 128 ? i / 128 : 1;
      const fadeOut = i > outLen - 256 ? (outLen - i) / 256 : 1;
      dst[i] = srcVal * norm * fadeIn * fadeOut;
    }
    return out;
  }

  /**
   * Renders a studio-quality, seamless 4-bar Stereo 16-bit PCM WAV loop offline
   * including all active layers, custom voice/Breath samples, analog drive,
   * resonant filter, stereo tape dub delay (with 1-bar preroll so tails wrap
   * seamlessly on beat 1), swing, and master glue limiter.
   */
  public async exportLoopToWav(bars = 4): Promise<{
    blob: Blob;
    filename: string;
    durationSec: number;
  }> {
    const snap = this.state;
    const bpm = Math.max(60, Math.min(200, snap.bpm));
    const sampleRate = 44100;
    const baseStepSec = 60 / bpm / 4;
    const barDurationSec = baseStepSec * 16;
    const prerollBars = 1;
    const totalBars = prerollBars + bars;
    const totalDurationSec = barDurationSec * totalBars + 0.08;
    const totalFrames = Math.ceil(totalDurationSec * sampleRate);

    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    const offlineCtx = new OfflineCtx(2, totalFrames, sampleRate);

    // Clone or build sample buffers inside offlineCtx so Safari/WebKit never throws context mismatch
    const cloneBuffer = (src: AudioBuffer | null): AudioBuffer => {
      if (!src) return createFactoryDragonSample(offlineCtx);
      const out = offlineCtx.createBuffer(src.numberOfChannels, src.length, src.sampleRate);
      for (let c = 0; c < src.numberOfChannels; c++) {
        out.getChannelData(c).set(src.getChannelData(c));
      }
      return out;
    };

    const offSample = cloneBuffer(this.sampleBuffer);
    const offRevSample = offlineCtx.createBuffer(
      offSample.numberOfChannels,
      offSample.length,
      offSample.sampleRate
    );
    for (let c = 0; c < offSample.numberOfChannels; c++) {
      const s = offSample.getChannelData(c);
      const d = offRevSample.getChannelData(c);
      for (let i = 0; i < s.length; i++) {
        d[i] = s[s.length - 1 - i];
      }
    }
    const offNoise = createNoiseBuffer(offlineCtx, 1.2);

    // Build full Analog FX chain on offlineCtx
    const fx = snap.fx;
    const drive = offlineCtx.createWaveShaper();
    drive.oversample = '2x';
    drive.curve = makeDistortionCurve(fx.drive);

    const filter = offlineCtx.createBiquadFilter();
    filter.type = 'lowpass';
    const cutoffHz = 120 * Math.pow(154, Math.max(0, Math.min(1, fx.cutoff)));
    filter.frequency.setValueAtTime(cutoffHz, 0);
    filter.Q.setValueAtTime(0.7 + fx.resonance * 15.5, 0);

    // Stereo Analog Tape Dub Delay send (subtle left/right Haas spread for lush width)
    const beatSec = 60 / bpm;
    const delaySec = Math.max(0.045, Math.min(1.2, 0.05 + fx.delayTime * beatSec * 1.25));
    const fbAmt = Math.min(0.82, fx.delayFeedback * 0.8);
    const wetAmt = fx.delayFeedback <= 0.01 ? 0 : Math.min(0.68, 0.08 + fx.delayFeedback * 0.62);

    const delayL = offlineCtx.createDelay(1.5);
    delayL.delayTime.setValueAtTime(delaySec, 0);
    const delayR = offlineCtx.createDelay(1.5);
    delayR.delayTime.setValueAtTime(Math.min(1.45, delaySec + 0.016), 0);

    const delayToneL = offlineCtx.createBiquadFilter();
    delayToneL.type = 'lowpass';
    delayToneL.frequency.setValueAtTime(3400, 0);
    const delayToneR = offlineCtx.createBiquadFilter();
    delayToneR.type = 'lowpass';
    delayToneR.frequency.setValueAtTime(3100, 0);

    const fbL = offlineCtx.createGain();
    fbL.gain.setValueAtTime(fbAmt, 0);
    const fbR = offlineCtx.createGain();
    fbR.gain.setValueAtTime(fbAmt, 0);

    const wetL = offlineCtx.createGain();
    wetL.gain.setValueAtTime(wetAmt, 0);
    const wetR = offlineCtx.createGain();
    wetR.gain.setValueAtTime(wetAmt, 0);

    const merger = offlineCtx.createChannelMerger(2);

    const comp = offlineCtx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-10, 0);
    comp.knee.setValueAtTime(8, 0);
    comp.ratio.setValueAtTime(6, 0);
    comp.attack.setValueAtTime(0.003, 0);
    comp.release.setValueAtTime(0.14, 0);

    const outMaster = offlineCtx.createGain();
    outMaster.gain.setValueAtTime(Math.max(0.2, Math.min(1.1, fx.masterVolume)), 0);

    // Layer buses
    const offLayerGains: Record<LayerId, GainNode> = {
      drums: offlineCtx.createGain(),
      bass: offlineCtx.createGain(),
      melody: offlineCtx.createGain(),
      sampler: offlineCtx.createGain(),
    };

    const anyLayerOn = (['drums', 'bass', 'melody', 'sampler'] as LayerId[]).some(
      (id) => snap.layers[id].active && !snap.layers[id].muted
    );

    (['drums', 'bass', 'melody', 'sampler'] as LayerId[]).forEach((id) => {
      const layer = snap.layers[id];
      offLayerGains[id].gain.setValueAtTime(layer.muted ? 0 : layer.volume, 0);
      offLayerGains[id].connect(drive);
    });

    drive.connect(filter);
    // Dry stereo feed
    filter.connect(merger, 0, 0);
    filter.connect(merger, 0, 1);

    // Wet stereo tape delay feed
    filter.connect(delayL);
    delayL.connect(delayToneL);
    delayToneL.connect(fbL);
    fbL.connect(delayL);
    delayToneL.connect(wetL);
    wetL.connect(merger, 0, 0);

    filter.connect(delayR);
    delayR.connect(delayToneR);
    delayToneR.connect(fbR);
    fbR.connect(delayR);
    delayToneR.connect(wetR);
    wetR.connect(merger, 0, 1);

    merger.connect(comp);
    comp.connect(outMaster);
    outMaster.connect(offlineCtx.destination);

    // Synchronously schedule all steps onto offlineCtx, then restore live engine references immediately!
    const prevCtx = this.ctx;
    const prevLayerGains = this.layerGains;
    const prevNoise = this.noiseBuffer;
    const prevSample = this.sampleBuffer;
    const prevRevSample = this.reversedSampleBuffer;
    const prevBassFreq = this.lastBassFreq;
    const prevHeld = this.heldLayer;

    try {
      this.ctx = offlineCtx as unknown as AudioContext;
      this.layerGains = offLayerGains;
      this.noiseBuffer = offNoise;
      this.sampleBuffer = offSample;
      this.reversedSampleBuffer = offRevSample;
      this.lastBassFreq = 82.41;
      this.heldLayer = null;

      let cursorTime = 0.01;
      const swingAmt = fx.swing * 0.42;

      for (let bar = 0; bar < totalBars; bar++) {
        for (let step = 0; step < 16; step++) {
          (['drums', 'bass', 'melody', 'sampler'] as LayerId[]).forEach((id) => {
            const layer = snap.layers[id];
            // If user exported while stopped/empty, render drums + bass + melody so WAV is never silent
            const shouldSound = anyLayerOn
              ? !layer.muted && layer.active
              : id !== 'sampler' && !layer.muted;
            if (!shouldSound) return;

            if (id === 'drums') {
              this.scheduleDrumsStep(step, cursorTime, baseStepSec, layer);
            } else {
              this.scheduleArpLayer(step, cursorTime, baseStepSec, layer, id);
            }
          });

          const stepDuration =
            step % 2 === 0 ? baseStepSec * (1 + swingAmt) : baseStepSec * (1 - swingAmt);
          cursorTime += stepDuration;
        }
      }
    } finally {
      // Restore live playback graph BEFORE awaiting offline render so live audio never hiccups!
      this.ctx = prevCtx;
      this.layerGains = prevLayerGains;
      this.noiseBuffer = prevNoise;
      this.sampleBuffer = prevSample;
      this.reversedSampleBuffer = prevRevSample;
      this.lastBassFreq = prevBassFreq;
      this.heldLayer = prevHeld;
    }

    const rendered = await offlineCtx.startRendering();
    const prerollFrames = Math.floor((0.01 + barDurationSec * prerollBars) * sampleRate);
    const loopFrames = Math.floor(barDurationSec * bars * sampleRate);
    const blob = encodeStereoWav16(rendered, prerollFrames, loopFrames);

    const scaleTag = snap.scaleId.toLowerCase();
    const filename = `badam-dragon-${bpm}bpm-${scaleTag}-${bars}bars.wav`;

    return {
      blob,
      filename,
      durationSec: barDurationSec * bars,
    };
  }

  public destroy(): void {
    this.stop();
    this.stopRecording();
    this.cleanupStream();
    this.audioUnlocked = false;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioEngine = new BadamAudioEngine();
