import { audioEngine } from './BadamAudioEngine';
import { midiToFreq } from './presets';

export interface BreathPreset {
  id: string;
  name: string;
  tag: string;
  color: string;
  osc1Type: OscillatorType;
  osc2Type: OscillatorType;
  osc2Ratio: number;
  osc2Detune: number;
  osc2Mix: number;
  fmRatio: number;
  fmDepth: number;
  noiseMix: number;
  noiseFreq: number;
  filterType: BiquadFilterType;
  filterMinHz: number;
  filterMaxHz: number;
  filterQ: number;
  drive: number;
  vibratoDepth: number;
  vibratoRate: number;
  echoMix: number;
  glideSec: number;
}

export const BREATH_PRESETS: BreathPreset[] = [
  {
    id: 'cyber-ocarina',
    name: 'Cyber Ocarina',
    tag: 'WIND',
    color: '#38bdf8',
    osc1Type: 'sine',
    osc2Type: 'triangle',
    osc2Ratio: 2.0,
    osc2Detune: 3,
    osc2Mix: 0.22,
    fmRatio: 1,
    fmDepth: 12,
    noiseMix: 0.26,
    noiseFreq: 2400,
    filterType: 'lowpass',
    filterMinHz: 520,
    filterMaxHz: 4200,
    filterQ: 2.4,
    drive: 0.08,
    vibratoDepth: 6,
    vibratoRate: 5.6,
    echoMix: 0.34,
    glideSec: 0.014,
  },
  {
    id: 'neon-pan-flute',
    name: 'Neon Pan Flute',
    tag: 'AIRY',
    color: '#22d3ee',
    osc1Type: 'triangle',
    osc2Type: 'sine',
    osc2Ratio: 3.0,
    osc2Detune: -5,
    osc2Mix: 0.14,
    fmRatio: 2,
    fmDepth: 18,
    noiseMix: 0.42,
    noiseFreq: 3100,
    filterType: 'lowpass',
    filterMinHz: 600,
    filterMaxHz: 5200,
    filterQ: 1.8,
    drive: 0.1,
    vibratoDepth: 8,
    vibratoRate: 5.2,
    echoMix: 0.44,
    glideSec: 0.018,
  },
  {
    id: 'blade-brass',
    name: 'Blade Runner Brass',
    tag: 'CS-80',
    color: '#f59e0b',
    osc1Type: 'sawtooth',
    osc2Type: 'sawtooth',
    osc2Ratio: 1.0,
    osc2Detune: 14,
    osc2Mix: 0.85,
    fmRatio: 1,
    fmDepth: 0,
    noiseMix: 0.06,
    noiseFreq: 1800,
    filterType: 'lowpass',
    filterMinHz: 240,
    filterMaxHz: 6400,
    filterQ: 2.8,
    drive: 0.28,
    vibratoDepth: 10,
    vibratoRate: 4.8,
    echoMix: 0.46,
    glideSec: 0.025,
  },
  {
    id: 'chrome-shakuhachi',
    name: 'Chrome Shakuhachi',
    tag: 'BAMBOO',
    color: '#e2e8f0',
    osc1Type: 'triangle',
    osc2Type: 'sawtooth',
    osc2Ratio: 2.0,
    osc2Detune: 6,
    osc2Mix: 0.18,
    fmRatio: 1.5,
    fmDepth: 45,
    noiseMix: 0.52,
    noiseFreq: 2800,
    filterType: 'bandpass',
    filterMinHz: 480,
    filterMaxHz: 3900,
    filterQ: 1.9,
    drive: 0.18,
    vibratoDepth: 12,
    vibratoRate: 6.0,
    echoMix: 0.38,
    glideSec: 0.022,
  },
  {
    id: 'acid-whistle',
    name: 'Acid Whistle 303',
    tag: 'ACID',
    color: '#10b981',
    osc1Type: 'sawtooth',
    osc2Type: 'square',
    osc2Ratio: 0.5,
    osc2Detune: 0,
    osc2Mix: 0.35,
    fmRatio: 1,
    fmDepth: 0,
    noiseMix: 0.08,
    noiseFreq: 3400,
    filterType: 'lowpass',
    filterMinHz: 260,
    filterMaxHz: 7500,
    filterQ: 11.5,
    drive: 0.52,
    vibratoDepth: 5,
    vibratoRate: 6.5,
    echoMix: 0.32,
    glideSec: 0.032,
  },
  {
    id: 'vapor-choir',
    name: 'Vapor Glass Choir',
    tag: 'VOX',
    color: '#a78bfa',
    osc1Type: 'sawtooth',
    osc2Type: 'triangle',
    osc2Ratio: 2.0,
    osc2Detune: -9,
    osc2Mix: 0.55,
    fmRatio: 2,
    fmDepth: 25,
    noiseMix: 0.24,
    noiseFreq: 1900,
    filterType: 'bandpass',
    filterMinHz: 550,
    filterMaxHz: 2600,
    filterQ: 4.8,
    drive: 0.12,
    vibratoDepth: 9,
    vibratoRate: 5.0,
    echoMix: 0.54,
    glideSec: 0.028,
  },
  {
    id: 'punk-reed',
    name: 'Punk Electric Reed',
    tag: 'GRIT',
    color: '#ef4444',
    osc1Type: 'square',
    osc2Type: 'sawtooth',
    osc2Ratio: 1.0,
    osc2Detune: 11,
    osc2Mix: 0.72,
    fmRatio: 2,
    fmDepth: 35,
    noiseMix: 0.16,
    noiseFreq: 2100,
    filterType: 'lowpass',
    filterMinHz: 320,
    filterMaxHz: 5800,
    filterQ: 4.2,
    drive: 0.78,
    vibratoDepth: 11,
    vibratoRate: 6.2,
    echoMix: 0.24,
    glideSec: 0.014,
  },
  {
    id: 'subzero-theremin',
    name: 'Subzero Theremin',
    tag: 'SCI-FI',
    color: '#38bdf8',
    osc1Type: 'sine',
    osc2Type: 'sine',
    osc2Ratio: 2.0,
    osc2Detune: 2,
    osc2Mix: 0.16,
    fmRatio: 1,
    fmDepth: 8,
    noiseMix: 0.04,
    noiseFreq: 4000,
    filterType: 'lowpass',
    filterMinHz: 900,
    filterMaxHz: 8000,
    filterQ: 1.2,
    drive: 0.05,
    vibratoDepth: 24,
    vibratoRate: 6.8,
    echoMix: 0.48,
    glideSec: 0.048,
  },
  {
    id: 'crt-chip-ocarina',
    name: 'CRT Chip Ocarina',
    tag: '8-BIT',
    color: '#4ade80',
    osc1Type: 'square',
    osc2Type: 'square',
    osc2Ratio: 2.0,
    osc2Detune: 4,
    osc2Mix: 0.3,
    fmRatio: 4,
    fmDepth: 16,
    noiseMix: 0.1,
    noiseFreq: 4500,
    filterType: 'lowpass',
    filterMinHz: 700,
    filterMaxHz: 8800,
    filterQ: 2.0,
    drive: 0.36,
    vibratoDepth: 14,
    vibratoRate: 7.5,
    echoMix: 0.28,
    glideSec: 0.008,
  },
  {
    id: 'industrial-foghorn',
    name: 'Industrial Foghorn',
    tag: 'DARK',
    color: '#f97316',
    osc1Type: 'sawtooth',
    osc2Type: 'square',
    osc2Ratio: 0.5,
    osc2Detune: -16,
    osc2Mix: 0.9,
    fmRatio: 1.414,
    fmDepth: 95,
    noiseMix: 0.18,
    noiseFreq: 1200,
    filterType: 'lowpass',
    filterMinHz: 180,
    filterMaxHz: 3200,
    filterQ: 3.4,
    drive: 0.82,
    vibratoDepth: 7,
    vibratoRate: 3.4,
    echoMix: 0.42,
    glideSec: 0.036,
  },
  {
    id: 'laser-harp',
    name: 'Laser Harp Lead',
    tag: 'FM',
    color: '#06b6d4',
    osc1Type: 'sine',
    osc2Type: 'triangle',
    osc2Ratio: 2.0,
    osc2Detune: 7,
    osc2Mix: 0.42,
    fmRatio: 3.0,
    fmDepth: 160,
    noiseMix: 0.12,
    noiseFreq: 3800,
    filterType: 'lowpass',
    filterMinHz: 600,
    filterMaxHz: 9600,
    filterQ: 3.0,
    drive: 0.22,
    vibratoDepth: 8,
    vibratoRate: 5.8,
    echoMix: 0.52,
    glideSec: 0.012,
  },
  {
    id: 'plasma-bagpipe',
    name: 'Plasma Bagpipe',
    tag: 'RIOT',
    color: '#f43f5e',
    osc1Type: 'sawtooth',
    osc2Type: 'sawtooth',
    osc2Ratio: 1.498, // Perfect 5th harmonic drone
    osc2Detune: 12,
    osc2Mix: 0.78,
    fmRatio: 2.0,
    fmDepth: 55,
    noiseMix: 0.14,
    noiseFreq: 2600,
    filterType: 'lowpass',
    filterMinHz: 420,
    filterMaxHz: 6800,
    filterQ: 5.5,
    drive: 0.68,
    vibratoDepth: 9,
    vibratoRate: 6.4,
    echoMix: 0.36,
    glideSec: 0.015,
  },
];

function makeSoftDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = Math.max(0, amount * 110);
  const n = 512;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  const deg = Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = k < 1 ? x : ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

/**
 * Ultra-low-latency persistent voice synthesizer controlled by real-time
 * microphone breath airflow (virtual ocarina) or instant touch-air override.
 */
export class BreathSynthEngine {
  private ctx: AudioContext | null = null;
  private initialized = false;

  // Persistent zero-allocation synth graph
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private osc2Gain: GainNode | null = null;
  private fmMod: OscillatorNode | null = null;
  private fmGain: GainNode | null = null;
  private lfo: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private noiseSrc: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;

  private filter: BiquadFilterNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private vca: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private outGain: GainNode | null = null;
  private outAnalyser: AnalyserNode | null = null;

  // Internal capture destination to bounce Breath audio straight into BaDaM Dragon's Sampler!
  private captureDest: MediaStreamAudioDestinationNode | null = null;
  private captureRecorder: MediaRecorder | null = null;
  private captureChunks: Blob[] = [];
  private captureTimeout: number | null = null;

  // Ultra-fast Microphone Breath Detector
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micFilter: BiquadFilterNode | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micData = new Float32Array(256);
  private pollTimer: number | null = null;

  // Live control state
  private preset: BreathPreset = BREATH_PRESETS[0];
  private heldMidi: number | null = null;
  private sensitivity = 0.62; // 0..1 (higher = lighter blow triggers louder)
  private touchAirActive = false;
  private manualAirHeld = false;
  private micActive = false;
  private currentPressure = 0;

  private pressureListeners = new Set<(pressure: number) => void>();

  public init(): void {
    const ctx = audioEngine.ensureContext();
    this.ctx = ctx;

    if (this.initialized) return;
    this.initialized = true;

    const now = ctx.currentTime;

    // 1. Primary & Secondary Oscillators
    this.osc1 = ctx.createOscillator();
    this.osc2 = ctx.createOscillator();
    this.osc2Gain = ctx.createGain();

    // 2. FM Modulator
    this.fmMod = ctx.createOscillator();
    this.fmGain = ctx.createGain();
    this.fmMod.connect(this.fmGain);
    this.fmGain.connect(this.osc1.frequency);

    // 3. Vibrato LFO
    this.lfo = ctx.createOscillator();
    this.lfoGain = ctx.createGain();
    this.lfo.connect(this.lfoGain);
    this.lfoGain.connect(this.osc1.detune);
    this.lfoGain.connect(this.osc2.detune);

    // 4. Continuous Air / Breath Chiff Noise Source
    const noiseLen = Math.floor(ctx.sampleRate * 1.5);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.noiseSrc = ctx.createBufferSource();
    this.noiseSrc.buffer = noiseBuf;
    this.noiseSrc.loop = true;

    this.noiseFilter = ctx.createBiquadFilter();
    this.noiseFilter.type = 'bandpass';
    this.noiseFilter.Q.value = 1.6;
    this.noiseGain = ctx.createGain();
    this.noiseSrc.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);

    // 5. Filter -> Drive -> Breath VCA -> Lush Echo -> Output
    this.filter = ctx.createBiquadFilter();
    this.shaper = ctx.createWaveShaper();
    this.shaper.oversample = '2x';
    this.vca = ctx.createGain();
    this.vca.gain.setValueAtTime(0.00001, now);

    this.delayNode = ctx.createDelay(1.0);
    this.delayNode.delayTime.value = 0.24;
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = 0.34;
    const delayLp = ctx.createBiquadFilter();
    delayLp.type = 'lowpass';
    delayLp.frequency.value = 4200;
    this.delayWet = ctx.createGain();

    this.outGain = ctx.createGain();
    this.outGain.gain.value = 0.92;

    this.outAnalyser = ctx.createAnalyser();
    this.outAnalyser.fftSize = 256;
    this.outAnalyser.smoothingTimeConstant = 0.6;

    // Routing
    this.osc1.connect(this.filter);
    this.osc2.connect(this.osc2Gain);
    this.osc2Gain.connect(this.filter);
    this.noiseGain.connect(this.filter);

    this.filter.connect(this.shaper);
    this.shaper.connect(this.vca);

    // Dry + Shimmer Echo
    this.vca.connect(this.outGain);
    this.vca.connect(this.delayNode);
    this.delayNode.connect(delayLp);
    delayLp.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    delayLp.connect(this.delayWet);
    this.delayWet.connect(this.outGain);

    this.outGain.connect(this.outAnalyser);
    const masterDest = audioEngine.getMasterOutputNode();
    if (masterDest) {
      this.outAnalyser.connect(masterDest);
    } else {
      this.outAnalyser.connect(ctx.destination);
    }

    // Internal bounce stream for Sampler capture
    try {
      this.captureDest = ctx.createMediaStreamDestination();
      this.outGain.connect(this.captureDest);
    } catch {
      this.captureDest = null;
    }

    // Start persistent generators silently (VCA is closed at ~0)
    this.osc1.start(now);
    this.osc2.start(now);
    this.fmMod.start(now);
    this.lfo.start(now);
    this.noiseSrc.start(now);

    this.applyPreset(this.preset);
    this.startPolling();
  }

  public getOutAnalyser(): AnalyserNode | null {
    return this.outAnalyser;
  }

  public onPressure(cb: (pressure: number) => void): () => void {
    this.pressureListeners.add(cb);
    return () => {
      this.pressureListeners.delete(cb);
    };
  }

  public setSensitivity(val: number): void {
    this.sensitivity = Math.max(0.1, Math.min(1, val));
  }

  public setTouchAirMode(enabled: boolean): void {
    this.touchAirActive = enabled;
    this.updateVoiceEnvelope(this.currentPressure);
  }

  public setManualAirHeld(held: boolean): void {
    this.init();
    this.manualAirHeld = held;
    this.updateVoiceEnvelope(this.currentPressure);
  }

  public setPreset(preset: BreathPreset): void {
    this.preset = preset;
    if (this.initialized) {
      this.applyPreset(preset);
      if (this.heldMidi !== null) {
        this.setPitchImmediate(this.heldMidi, true);
      }
    }
  }

  private applyPreset(p: BreathPreset): void {
    if (!this.ctx || !this.osc1 || !this.osc2 || !this.osc2Gain || !this.fmGain || !this.noiseFilter || !this.noiseGain || !this.filter || !this.shaper || !this.lfo || !this.lfoGain || !this.delayWet) {
      return;
    }
    const now = this.ctx.currentTime;
    this.osc1.type = p.osc1Type;
    this.osc2.type = p.osc2Type;
    this.osc2.detune.setTargetAtTime(p.osc2Detune, now, 0.01);
    this.osc2Gain.gain.setTargetAtTime(p.osc2Mix, now, 0.01);
    this.fmGain.gain.setTargetAtTime(p.fmDepth, now, 0.01);
    this.noiseFilter.frequency.setTargetAtTime(p.noiseFreq, now, 0.01);
    this.noiseGain.gain.setTargetAtTime(p.noiseMix, now, 0.01);
    this.filter.type = p.filterType;
    this.filter.Q.setTargetAtTime(p.filterQ, now, 0.01);
    this.shaper.curve = makeSoftDriveCurve(p.drive);
    this.lfo.frequency.setTargetAtTime(p.vibratoRate, now, 0.01);
    this.lfoGain.gain.setTargetAtTime(p.vibratoDepth, now, 0.01);
    this.delayWet.gain.setTargetAtTime(p.echoMix, now, 0.015);
  }

  /**
   * Called synchronously on button pointerdown for ultra-low-latency note response.
   */
  public noteOn(midi: number): void {
    this.init();
    const wasPlaying = this.heldMidi !== null;
    this.heldMidi = midi;
    this.setPitchImmediate(midi, !wasPlaying);
    this.updateVoiceEnvelope(this.currentPressure);
  }

  public noteOff(midi: number): void {
    if (this.heldMidi === midi) {
      this.heldMidi = null;
      this.updateVoiceEnvelope(this.currentPressure);
    }
  }

  public allNotesOff(): void {
    this.heldMidi = null;
    this.manualAirHeld = false;
    this.updateVoiceEnvelope(0);
  }

  private setPitchImmediate(midi: number, snapInstant: boolean): void {
    if (!this.ctx || !this.osc1 || !this.osc2 || !this.fmMod) return;
    const now = this.ctx.currentTime;
    const freq = midiToFreq(midi);
    const glide = snapInstant ? 0.002 : this.preset.glideSec;

    this.osc1.frequency.cancelScheduledValues(now);
    this.osc2.frequency.cancelScheduledValues(now);
    this.fmMod.frequency.cancelScheduledValues(now);

    if (snapInstant) {
      this.osc1.frequency.setValueAtTime(freq, now);
      this.osc2.frequency.setValueAtTime(freq * this.preset.osc2Ratio, now);
      this.fmMod.frequency.setValueAtTime(freq * this.preset.fmRatio, now);
    } else {
      this.osc1.frequency.setTargetAtTime(freq, now, glide);
      this.osc2.frequency.setTargetAtTime(freq * this.preset.osc2Ratio, now, glide);
      this.fmMod.frequency.setTargetAtTime(freq * this.preset.fmRatio, now, glide);
    }
  }

  public async enableMicBreath(): Promise<{ ok: boolean; error?: string }> {
    if (this.micActive && this.micStream) {
      return { ok: true };
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return { ok: false, error: 'Microphone unavailable in this browser. Use Touch-Air mode instead.' };
    }

    // Ensure iOS Safari AudioSession is never stuck in output-only 'playback' mode before requesting mic
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'auto' && nav.audioSession.type !== 'play-and-record') {
        nav.audioSession.type = 'auto';
      }
    } catch {
      // Ignore on browsers without AudioSession API
    }

    let stream: MediaStream | null = null;
    try {
      // Disable voice DSP so raw blowing airflow dynamics (soft whisper -> loud blow) pass untouched
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (primaryErr) {
      const errName = primaryErr instanceof Error ? primaryErr.name : '';
      // If constraints were rejected by the device, fall back to plain { audio: true }
      if (errName !== 'NotAllowedError' && errName !== 'PermissionDeniedError') {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (fallbackErr) {
          const fbName = fallbackErr instanceof Error ? fallbackErr.name : '';
          return {
            ok: false,
            error:
              fbName === 'NotAllowedError' || fbName === 'PermissionDeniedError'
                ? 'Mic permission denied — check browser mic permissions or toggle Touch-Air.'
                : 'Could not open microphone on this device — Touch-Air enabled instead.',
          };
        }
      } else {
        return {
          ok: false,
          error: 'Mic permission denied — allow microphone access in Safari settings, or use Touch-Air.',
        };
      }
    }

    try {
      this.init();
      const ctx = this.ctx!;
      if (ctx.state !== 'running') {
        void ctx.resume();
      }

      this.micStream = stream;
      this.micSource = ctx.createMediaStreamSource(this.micStream);
      // Highpass focused on breath airflow turbulence (>180Hz), rejecting low handling rumble
      this.micFilter = ctx.createBiquadFilter();
      this.micFilter.type = 'highpass';
      this.micFilter.frequency.value = 180;

      this.micAnalyser = ctx.createAnalyser();
      this.micAnalyser.fftSize = 256;
      this.micAnalyser.smoothingTimeConstant = 0.18;

      this.micSource.connect(this.micFilter);
      this.micFilter.connect(this.micAnalyser);
      // IMPORTANT: Never connect micAnalyser to ctx.destination (zero feedback screech!)

      this.micActive = true;
      this.startPolling();
      return { ok: true };
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      return {
        ok: false,
        error: 'Could not connect microphone to synth — Touch-Air enabled instead.',
      };
    }
  }

  public disableMicBreath(): void {
    this.micActive = false;
    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {
        // ignore
      }
      this.micSource = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    this.micAnalyser = null;
    this.currentPressure = 0;
    this.updateVoiceEnvelope(0);
    this.emitPressure(0);
  }

  private startPolling(): void {
    if (this.pollTimer !== null) return;
    // Tight 8ms sensor loop for instantaneous breath-to-sound ocarina feel
    this.pollTimer = window.setInterval(() => {
      let micPressure = 0;
      if (this.micActive && this.micAnalyser) {
        this.micAnalyser.getFloatTimeDomainData(this.micData);
        let sumSq = 0;
        for (let i = 0; i < this.micData.length; i++) {
          const s = this.micData[i];
          sumSq += s * s;
        }
        const rms = Math.sqrt(sumSq / this.micData.length);
        // Wide-range dynamic breath curve: soft whisper -> medium sing -> hard loud overblow!
        const noiseFloor = 0.006 + (1 - this.sensitivity) * 0.026;
        const gainScale = 2.6 + this.sensitivity * 9.5;
        if (rms > noiseFloor) {
          const normalized = Math.min(1, (rms - noiseFloor) * gainScale);
          micPressure = Math.pow(normalized, 1.12);
        }
      }

      const syntheticAir = this.manualAirHeld ? 0.86 : this.touchAirActive && this.heldMidi !== null ? 0.78 : 0;
      const targetPressure = Math.max(micPressure, syntheticAir);

      // Fast attack smoothing (instant), smooth natural acoustic breath decay
      const coeff = targetPressure > this.currentPressure ? 0.62 : 0.25;
      this.currentPressure = this.currentPressure + (targetPressure - this.currentPressure) * coeff;
      if (this.currentPressure < 0.004) this.currentPressure = 0;

      this.updateVoiceEnvelope(this.currentPressure);
      this.emitPressure(this.currentPressure);
    }, 8);
  }

  private updateVoiceEnvelope(pressure: number): void {
    if (!this.ctx || !this.vca || !this.filter || !this.lfoGain || !this.fmGain || !this.noiseGain) return;
    const now = this.ctx.currentTime;
    const sounding = this.heldMidi !== null && pressure > 0.012;

    if (sounding) {
      // Wide expressive breath dynamics:
      // Soft blow (0.15) -> gentle warm whisper (~0.08 gain, dark filter)
      // Hard loud blow (0.95+) -> full-strength blast (~0.98 gain, wide open bright filter + harmonic overblow!)
      const targetGain = Math.min(0.98, 0.025 + Math.pow(pressure, 1.42) * 0.955);
      const cutSpan = this.preset.filterMaxHz - this.preset.filterMinHz;
      const targetCut = Math.max(120, this.preset.filterMinHz + cutSpan * Math.pow(pressure, 1.28));
      const targetVib = this.preset.vibratoDepth * (0.25 + pressure * 1.15);
      const targetFm = this.preset.fmDepth * (0.28 + Math.pow(pressure, 1.35) * 1.45);
      const targetAirChiff = this.preset.noiseMix * (0.3 + pressure * 1.2);

      this.vca.gain.setTargetAtTime(targetGain, now, 0.006); // ~6ms ultra-fast attack!
      this.filter.frequency.setTargetAtTime(targetCut, now, 0.009);
      this.lfoGain.gain.setTargetAtTime(targetVib, now, 0.02);
      this.fmGain.gain.setTargetAtTime(targetFm, now, 0.012);
      this.noiseGain.gain.setTargetAtTime(targetAirChiff, now, 0.012);
    } else {
      this.vca.gain.setTargetAtTime(0.00001, now, 0.018);
      this.filter.frequency.setTargetAtTime(this.preset.filterMinHz, now, 0.025);
      this.fmGain.gain.setTargetAtTime(this.preset.fmDepth * 0.25, now, 0.02);
    }
  }

  private emitPressure(p: number): void {
    this.pressureListeners.forEach((cb) => cb(p));
  }

  /**
   * Captures up to 2.5 seconds of pure internal BaDaM Breath synth output
   * directly into BaDaM Dragon's Layer 4 Sampler Arpeggiator!
   */
  public startCaptureToSampler(
    maxMs = 2500,
    onProgress?: (pct: number) => void,
    onComplete?: (res: { waveform: number[]; duration: number }) => void,
    onError?: (msg: string) => void
  ): void {
    this.init();
    if (!this.captureDest || typeof MediaRecorder === 'undefined') {
      onError?.('Internal synth capture is not supported in this browser.');
      return;
    }

    this.captureChunks = [];
    const mimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', ''];
    const selected = mimes.find((m) => !m || MediaRecorder.isTypeSupported(m)) ?? '';

    try {
      this.captureRecorder = selected
        ? new MediaRecorder(this.captureDest.stream, { mimeType: selected })
        : new MediaRecorder(this.captureDest.stream);
    } catch {
      this.captureRecorder = new MediaRecorder(this.captureDest.stream);
    }

    const startMs = performance.now();
    const progTimer = window.setInterval(() => {
      onProgress?.(Math.min(1, (performance.now() - startMs) / maxMs));
    }, 40);

    this.captureRecorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) this.captureChunks.push(ev.data);
    };

    this.captureRecorder.onstop = async () => {
      window.clearInterval(progTimer);
      if (this.captureTimeout !== null) {
        window.clearTimeout(this.captureTimeout);
        this.captureTimeout = null;
      }
      try {
        const blob = new Blob(this.captureChunks, { type: this.captureRecorder?.mimeType || 'audio/webm' });
        const arr = await blob.arrayBuffer();
        const decoded = await this.ctx!.decodeAudioData(arr);
        const loaded = audioEngine.loadExternalSampleBuffer(decoded);
        onComplete?.(loaded);
      } catch {
        onError?.('Play a note while capturing to load it into the Sampler Arp.');
      }
    };

    this.captureRecorder.start();
    this.captureTimeout = window.setTimeout(() => {
      this.stopCaptureToSampler();
    }, maxMs);
  }

  public stopCaptureToSampler(): void {
    if (this.captureRecorder && this.captureRecorder.state === 'recording') {
      this.captureRecorder.stop();
    }
  }

  public stopAllAndReleaseMic(): void {
    this.allNotesOff();
    this.stopCaptureToSampler();
    this.disableMicBreath();
  }
}

export const breathEngine = new BreathSynthEngine();
