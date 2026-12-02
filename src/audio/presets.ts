import { ArpStep, DrumSteps, LayerId, LayerState, ScaleId } from './types';

export interface ScaleDefinition {
  id: ScaleId;
  name: string;
  rootName: string;
  rootMidi: number;
  intervals: number[];
}

export const SCALES: Record<ScaleId, ScaleDefinition> = {
  phrygian: {
    id: 'phrygian',
    name: 'E Phrygian Punk',
    rootName: 'E',
    rootMidi: 40, // E2
    intervals: [0, 1, 3, 5, 7, 8, 10, 12],
  },
  minor: {
    id: 'minor',
    name: 'D Dark Minor',
    rootName: 'D',
    rootMidi: 38, // D2
    intervals: [0, 2, 3, 5, 7, 8, 10, 12],
  },
  industrial: {
    id: 'industrial',
    name: 'C Industrial Tritone',
    rootName: 'C',
    rootMidi: 36, // C2
    intervals: [0, 1, 3, 6, 7, 8, 11, 12],
  },
  dorian: {
    id: 'dorian',
    name: 'F# Acid Dorian',
    rootName: 'F#',
    rootMidi: 42, // F#2
    intervals: [0, 2, 3, 5, 7, 9, 10, 12],
  },
};

export interface PresetMeta {
  name: string;
  tag: string;
  description: string;
}

export const LAYER_PRESETS: Record<LayerId, PresetMeta[]> = {
  drums: [
    { name: 'Cyber Punk 909', tag: 'DRIVE', description: 'Overdriven 909 stomp & razor hats' },
    { name: 'Slag Foundry', tag: 'METAL', description: 'Clangorous EBM anvil & sub-kick' },
    { name: 'Acid Break', tag: 'BREAK', description: 'Syncopated punk-rave breakbeat' },
    { name: 'Gabber Riot', tag: 'HARD', description: 'Clipped hardcore warehouse pulse' },
  ],
  bass: [
    { name: '303 Acid Saw', tag: 'ACID', description: 'Snarling resonant squelch sawtooth' },
    { name: 'Reese Grind', tag: 'GRIND', description: 'Detuned dual-saw industrial growl' },
    { name: 'Punk Fuzz Sub', tag: 'FUZZ', description: 'Diode-clipped square & sub octave' },
    { name: 'EBM Iron Stab', tag: 'STAB', description: 'Percussive FM metallic bass pulse' },
  ],
  melody: [
    { name: 'Razor Saw Lead', tag: 'RAZOR', description: 'Cutting cyberpunk synth arp lead' },
    { name: 'CRT Chip Punk', tag: '8-BIT', description: 'Gritty pulse-width arcade shriek' },
    { name: 'Wire FM Bell', tag: 'CLANG', description: 'Inharmonic steel-wire FM chimes' },
    { name: 'Riot Square', tag: 'PUNK', description: 'High-voltage overdriven punk riff' },
  ],
  sampler: [
    { name: 'Chromatic Chop', tag: 'PITCH', description: 'Pitched vocal/sound arpeggio' },
    { name: 'Cyber Stutter', tag: 'GATE', description: 'Tight rhythmic micro-slice stutter' },
    { name: 'Reverse Grit', tag: 'REV', description: 'Backwards tape-flip arp slices' },
    { name: 'Acid Formant', tag: 'RESO', description: 'High-Q resonant filter sample arp' },
  ],
};

export function createDrumPattern(presetIndex: number): DrumSteps {
  switch (presetIndex) {
    case 1: // Slag Foundry (EBM stomp)
      return {
        kick:  [true, false, false, false, true, false, false, false, true, false, true, false, true, false, false, false],
        snare: [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, true],
        hat:   [true, false, true, true, true, false, true, false, true, false, true, true, true, false, true, true],
        perc:  [false, false, true, false, false, false, false, true, false, false, true, false, false, true, false, false],
      };
    case 2: // Acid Break
      return {
        kick:  [true, false, false, false, false, false, true, false, false, false, true, false, false, false, false, false],
        snare: [false, false, false, false, true, false, false, true, false, true, false, false, true, false, false, false],
        hat:   [true, true, true, false, true, true, true, false, true, true, true, false, true, true, true, true],
        perc:  [false, false, false, true, false, false, false, false, false, false, false, true, false, false, true, false],
      };
    case 3: // Gabber Riot
      return {
        kick:  [true, false, false, false, true, false, false, false, true, false, false, false, true, false, true, false],
        snare: [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
        hat:   [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, true],
        perc:  [true, false, false, true, false, false, true, false, true, false, false, true, false, true, false, true],
      };
    case 0:
    default: // Cyber Punk 909
      return {
        kick:  [true, false, false, true, true, false, false, false, true, false, true, false, true, false, false, false],
        snare: [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, true],
        hat:   [true, false, true, false, true, false, true, true, true, false, true, false, true, true, true, false],
        perc:  [false, false, false, true, false, false, true, false, false, false, false, true, false, false, true, false],
      };
  }
}

export function createBassArpSteps(): ArpStep[] {
  const degrees = [0, 0, 1, 0, 4, 0, 3, 1, 0, 0, 5, 4, 0, 1, 3, 1];
  const actives = [true, false, true, false, true, false, true, true, true, false, true, false, true, false, true, true];
  const octaves = [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0];
  const accents = [true, false, false, false, true, false, true, false, true, false, false, false, true, false, true, false];
  const slides  = [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false];

  return degrees.map((degree, i) => ({
    active: actives[i],
    degree,
    octave: octaves[i],
    accent: accents[i],
    slide: slides[i],
    gate: accents[i] ? 0.8 : 0.56,
  }));
}

export function createMelodyArpSteps(): ArpStep[] {
  const degrees = [0, 2, 4, 7, 4, 2, 5, 4, 0, 2, 4, 7, 5, 4, 2, 1];
  const actives = [true, false, true, true, true, false, true, false, true, false, true, true, true, false, true, true];
  const octaves = [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0];
  const accents = [true, false, false, true, true, false, false, false, true, false, false, true, true, false, false, true];

  return degrees.map((degree, i) => ({
    active: actives[i],
    degree,
    octave: octaves[i],
    accent: accents[i],
    slide: false,
    gate: 0.62,
  }));
}

export function createSamplerArpSteps(): ArpStep[] {
  const degrees = [0, 0, 3, 4, 0, 5, 3, 1, 0, 2, 4, 7, 5, 3, 1, 0];
  const actives = [true, false, true, false, true, false, true, false, true, false, true, true, true, false, true, false];
  const octaves = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0];
  const accents = [true, false, false, false, true, false, false, false, true, false, true, false, true, false, false, false];

  return degrees.map((degree, i) => ({
    active: actives[i],
    degree,
    octave: octaves[i],
    accent: accents[i],
    slide: false,
    gate: 0.72,
  }));
}

export function createInitialLayers(): Record<LayerId, LayerState> {
  return {
    drums: {
      id: 'drums',
      label: 'Beat Loops',
      shortLabel: 'Drums',
      color: '#ef4444', // Crimson red phosphor
      glowColor: 'rgba(239, 68, 68, 0.75)',
      active: false,
      latched: true,
      muted: false,
      volume: 0.88,
      x: 0.32,
      y: 0.62,
      presetIndex: 0,
      arpMode: 'custom',
      arpSteps: createBassArpSteps(),
      drumSteps: createDrumPattern(0),
    },
    bass: {
      id: 'bass',
      label: 'Synth Bass',
      shortLabel: 'Bass',
      color: '#f59e0b', // Amber CRT phosphor
      glowColor: 'rgba(245, 158, 11, 0.75)',
      active: false,
      latched: true,
      muted: false,
      volume: 0.82,
      x: 0.42,
      y: 0.56,
      presetIndex: 0,
      arpMode: 'custom',
      arpSteps: createBassArpSteps(),
    },
    melody: {
      id: 'melody',
      label: 'Melody Arp',
      shortLabel: 'Melody',
      color: '#10b981', // Phosphor emerald
      glowColor: 'rgba(16, 185, 129, 0.75)',
      active: false,
      latched: true,
      muted: false,
      volume: 0.74,
      x: 0.64,
      y: 0.58,
      presetIndex: 0,
      arpMode: 'custom',
      arpSteps: createMelodyArpSteps(),
    },
    sampler: {
      id: 'sampler',
      label: 'Sampler Arp',
      shortLabel: 'Sampler',
      color: '#38bdf8', // CRT ice cyan
      glowColor: 'rgba(56, 189, 248, 0.75)',
      active: false,
      latched: true,
      muted: false,
      volume: 0.85,
      x: 0.5,
      y: 0.68,
      presetIndex: 0,
      arpMode: 'custom',
      arpSteps: createSamplerArpSteps(),
    },
  };
}

export function randomizeArpSteps(layerId: LayerId): ArpStep[] {
  const density = layerId === 'bass' ? 0.68 : layerId === 'sampler' ? 0.62 : 0.72;
  return Array.from({ length: 16 }, (_, i) => {
    const isDownbeat = i % 4 === 0;
    const active = isDownbeat ? Math.random() < 0.88 : Math.random() < density;
    return {
      active,
      degree: isDownbeat ? (Math.random() < 0.6 ? 0 : Math.floor(Math.random() * 5)) : Math.floor(Math.random() * 8),
      octave: Math.random() < 0.22 ? 1 : layerId === 'bass' && Math.random() < 0.12 ? -1 : 0,
      accent: isDownbeat ? Math.random() < 0.65 : Math.random() < 0.28,
      slide: layerId === 'bass' && Math.random() < 0.22,
      gate: 0.4 + Math.random() * 0.5,
    };
  });
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiToNoteName(midi: number): string {
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}
