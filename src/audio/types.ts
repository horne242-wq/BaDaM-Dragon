export type LayerId = 'drums' | 'bass' | 'melody' | 'sampler';

export type ScaleId = 'phrygian' | 'minor' | 'industrial' | 'dorian';

export type ArpMode = 'custom' | 'up' | 'down' | 'updown' | 'acid';

export interface ArpStep {
  active: boolean;
  /** Scale degree index 0..7 */
  degree: number;
  /** Octave offset -1, 0, or 1 */
  octave: number;
  accent: boolean;
  slide: boolean;
  /** Gate length multiplier 0.2..1.0 */
  gate: number;
}

export interface DrumSteps {
  kick: boolean[];
  snare: boolean[];
  hat: boolean[];
  perc: boolean[];
}

export interface LayerState {
  id: LayerId;
  label: string;
  shortLabel: string;
  color: string;
  glowColor: string;
  active: boolean;
  latched: boolean;
  muted: boolean;
  volume: number;
  x: number;
  y: number;
  presetIndex: number;
  arpMode: ArpMode;
  arpSteps: ArpStep[];
  drumSteps?: DrumSteps;
}

export interface MasterFxState {
  cutoff: number; // 0..1
  resonance: number; // 0..1
  delayTime: number; // 0..1
  delayFeedback: number; // 0..1
  drive: number; // 0..1
  swing: number; // 0..0.45
  masterVolume: number; // 0..1
}

export interface SamplerInfo {
  hasCustomRecording: boolean;
  duration: number;
  label: string;
  waveform: number[];
  isRecording: boolean;
  recordingProgress: number;
  error: string | null;
}

export interface EngineSnapshot {
  isPlaying: boolean;
  bpm: number;
  scaleId: ScaleId;
  rootMidi: number;
  activeLayer: LayerId;
  layers: Record<LayerId, LayerState>;
  fx: MasterFxState;
}
