import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Dices,
  Download,
  Grid3X3,
  Lock,
  Mic,
  Play,
  Share2,
  Sliders,
  Square,
  Trash2,
  Unlock,
  Volume2,
  Wind,
} from 'lucide-react';
import { audioEngine } from './audio/BadamAudioEngine';
import {
  createBassArpSteps,
  createDrumPattern,
  createInitialLayers,
  createMelodyArpSteps,
  createSamplerArpSteps,
  LAYER_PRESETS,
  randomizeArpSteps,
  SCALES,
} from './audio/presets';
import {
  ArpMode,
  ArpStep,
  DrumSteps,
  LayerId,
  LayerState,
  MasterFxState,
  SamplerInfo,
  ScaleId,
} from './audio/types';
import { ArpStepEditor } from './components/ArpStepEditor';
import { BadamBreathModal } from './components/BadamBreathModal';
import { CrtXyPad } from './components/CrtXyPad';
import { LayerChannelStrip } from './components/LayerChannelStrip';
import { ManualModal } from './components/ManualModal';
import { RotaryKnob } from './components/RotaryKnob';
import { SamplerDeck } from './components/SamplerDeck';

const DRAGON_ARTWORK_URL = '/src/assets/images/badam_dragon_emblem_1796209264841.jpg';
const BREATH_MINI_LOGO_URL = '/src/assets/images/badam_breath_robot_logo_1796217712907.jpg';

const DEFAULT_FX: MasterFxState = {
  cutoff: 0.84,
  resonance: 0.24,
  delayTime: 0.38,
  delayFeedback: 0.32,
  drive: 0.26,
  swing: 0.12,
  masterVolume: 0.86,
};

const HexScrew: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    aria-hidden="true"
    className={`hex-screw inline-flex items-center justify-center w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border border-black/80 ${className}`}
  >
    <span className="w-1.5 h-[1.5px] bg-black/75 rotate-45 block" />
  </span>
);

function formatCutoff(norm: number): string {
  const hz = 120 * Math.pow(154, Math.max(0, Math.min(1, norm)));
  return hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${Math.round(hz)} Hz`;
}

export default function App() {
  // Always start strictly stopped so the user can touch the XY pad immediately on open
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioRunning, setAudioRunning] = useState(false);
  const [bpm, setBpm] = useState(132);
  const [scaleId, setScaleId] = useState<ScaleId>('phrygian');
  const [activeLayer, setActiveLayer] = useState<LayerId>('drums');
  const [latchMode, setLatchMode] = useState(true);
  const [showStepEditor, setShowStepEditor] = useState(false);
  const [showMobileSampler, setShowMobileSampler] = useState(false);
  const [showBreathModal, setShowBreathModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [dragonImgError, setDragonImgError] = useState(false);
  const [isExportingWav, setIsExportingWav] = useState(false);
  const [lastExport, setLastExport] = useState<{
    blob: Blob;
    url: string;
    filename: string;
    durationSec: number;
  } | null>(null);
  const [randomBanner, setRandomBanner] = useState<string | null>(null);

  const [layers, setLayers] = useState<Record<LayerId, LayerState>>(() => createInitialLayers());
  const [fx, setFx] = useState<MasterFxState>(DEFAULT_FX);

  const [sampler, setSampler] = useState<SamplerInfo>(() => ({
    hasCustomRecording: false,
    duration: 0.55,
    label: 'Dragon Vox',
    waveform: audioEngine.getFactoryWaveform(),
    isRecording: false,
    recordingProgress: 0,
    error: null,
  }));

  const tapTimesRef = useRef<number[]>([]);

  // Keep Web Audio engine synchronized with React state
  useEffect(() => {
    audioEngine.syncState({
      isPlaying,
      bpm,
      scaleId,
      rootMidi: SCALES[scaleId].rootMidi,
      activeLayer,
      layers,
      fx,
    });
  }, [isPlaying, bpm, scaleId, activeLayer, layers, fx]);

  // Subscribe to low-latency sequencer step clock & hardware audio unlock state
  useEffect(() => {
    const unsubStep = audioEngine.onStep((step) => {
      setCurrentStep(step);
    });
    const unsubAudio = audioEngine.onAudioState((running) => {
      setAudioRunning(running);
    });
    return () => {
      unsubStep();
      unsubAudio();
    };
  }, []);

  // Clean up audio engine & exported blob URL on unmount
  useEffect(() => {
    return () => {
      audioEngine.destroy();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (lastExport?.url) {
        URL.revokeObjectURL(lastExport.url);
      }
    };
  }, [lastExport]);

  const handleTogglePlay = useCallback(() => {
    audioEngine.unlockAudio();
    if (isPlaying) {
      audioEngine.stop();
      setIsPlaying(false);
    } else {
      const anyOn = Object.values(layers).some((l) => l.active);
      if (!anyOn) {
        const target = layers[activeLayer];
        setLayers((prev) => ({
          ...prev,
          [activeLayer]: { ...prev[activeLayer], active: true, muted: false },
        }));
        audioEngine.engageLayerFromPad(activeLayer, target.x, target.y, true);
      } else {
        audioEngine.start();
      }
      setIsPlaying(true);
    }
  }, [isPlaying, activeLayer, layers]);

  const handleClearAll = useCallback(() => {
    audioEngine.stop();
    setIsPlaying(false);
    setRandomBanner(null);
    setLayers((prev) => ({
      drums: { ...prev.drums, active: false, muted: false },
      bass: { ...prev.bass, active: false, muted: false },
      melody: { ...prev.melody, active: false, muted: false },
      sampler: { ...prev.sampler, active: false, muted: false },
    }));
  }, []);

  // =========================================================================
  // FULL-DECK RANDOMISER: Randomizes presets, arpeggios, drum groove, XY pad
  // positions, scale, BPM, and all Analog FX — plays immediately in sync!
  // =========================================================================
  const handleRandomiseAll = useCallback(() => {
    audioEngine.unlockAudio();

    const scaleKeys = Object.keys(SCALES) as ScaleId[];
    const nextScale = scaleKeys[Math.floor(Math.random() * scaleKeys.length)];
    const nextBpm = 118 + Math.floor(Math.random() * 31); // 118..148 industrial/punk sweet spot
    const arpModes: ArpMode[] = ['custom', 'up', 'down', 'updown', 'acid'];
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const randRange = (min: number, max: number) => min + Math.random() * (max - min);

    const drumPresetIdx = Math.floor(Math.random() * LAYER_PRESETS.drums.length);
    const bassPresetIdx = Math.floor(Math.random() * LAYER_PRESETS.bass.length);
    const melodyPresetIdx = Math.floor(Math.random() * LAYER_PRESETS.melody.length);
    const samplerPresetIdx = Math.floor(Math.random() * LAYER_PRESETS.sampler.length);

    // Punchy industrial random drum pattern anchored on groove beats
    const nextDrumSteps: DrumSteps = {
      kick: Array.from({ length: 16 }, (_, i) =>
        i === 0 || i === 8 ? true : i === 4 || i === 12 ? Math.random() < 0.78 : Math.random() < 0.24
      ),
      snare: Array.from({ length: 16 }, (_, i) =>
        i === 4 || i === 12 ? true : i === 15 ? Math.random() < 0.45 : Math.random() < 0.1
      ),
      hat: Array.from({ length: 16 }, (_, i) =>
        i % 2 === 0 ? Math.random() < 0.85 : Math.random() < 0.55
      ),
      perc: Array.from({ length: 16 }, (_, i) => (i % 4 === 2 ? Math.random() < 0.55 : Math.random() < 0.2)),
    };

    // Expressive randomized Analog FX Rack so Drive, Filter, Resonance, Tape Delay & Swing are all alive
    const nextFx: MasterFxState = {
      cutoff: Number(randRange(0.56, 0.92).toFixed(2)),
      resonance: Number(randRange(0.18, 0.54).toFixed(2)),
      drive: Number(randRange(0.24, 0.64).toFixed(2)),
      delayTime: Number(randRange(0.22, 0.56).toFixed(2)),
      delayFeedback: Number(randRange(0.24, 0.52).toFixed(2)),
      swing: Number(randRange(0.05, 0.26).toFixed(2)),
      masterVolume: fx.masterVolume,
    };

    const nextLayers: Record<LayerId, LayerState> = {
      drums: {
        ...layers.drums,
        active: true,
        muted: false,
        presetIndex: drumPresetIdx,
        x: Number(randRange(0.2, 0.82).toFixed(2)),
        y: Number(randRange(0.42, 0.86).toFixed(2)),
        volume: 0.88,
        drumSteps: nextDrumSteps,
      },
      bass: {
        ...layers.bass,
        active: true,
        muted: false,
        presetIndex: bassPresetIdx,
        arpMode: pick(arpModes),
        arpSteps: randomizeArpSteps('bass'),
        x: Number(randRange(0.14, 0.76).toFixed(2)),
        y: Number(randRange(0.45, 0.88).toFixed(2)),
        volume: 0.82,
      },
      melody: {
        ...layers.melody,
        active: true,
        muted: false,
        presetIndex: melodyPresetIdx,
        arpMode: pick(arpModes),
        arpSteps: randomizeArpSteps('melody'),
        x: Number(randRange(0.2, 0.84).toFixed(2)),
        y: Number(randRange(0.42, 0.88).toFixed(2)),
        volume: 0.72,
      },
      sampler: {
        ...layers.sampler,
        active: true,
        muted: false,
        presetIndex: samplerPresetIdx,
        arpMode: pick(arpModes),
        arpSteps: randomizeArpSteps('sampler'),
        x: Number(randRange(0.22, 0.78).toFixed(2)),
        y: Number(randRange(0.44, 0.84).toFixed(2)),
        volume: 0.64,
      },
    };

    // Push snapshot synchronously to Web Audio engine so step 0 fires immediately with the new loop & FX!
    audioEngine.syncState({
      isPlaying: true,
      bpm: nextBpm,
      scaleId: nextScale,
      rootMidi: SCALES[nextScale].rootMidi,
      activeLayer,
      layers: nextLayers,
      fx: nextFx,
    });
    audioEngine.start();

    setScaleId(nextScale);
    setBpm(nextBpm);
    setFx(nextFx);
    setLayers(nextLayers);
    setIsPlaying(true);
    setRandomBanner(`${nextBpm} BPM · ${SCALES[nextScale].name} · All 4 Layers + FX`);
  }, [activeLayer, fx.masterVolume, layers]);

  // =========================================================================
  // SEAMLESS 4-BAR STEREO 16-BIT WAV EXPORTER (Includes all live FX & samples)
  // =========================================================================
  const handleExportWav = useCallback(async () => {
    if (isExportingWav) return;
    audioEngine.unlockAudio();
    setIsExportingWav(true);
    try {
      const result = await audioEngine.exportLoopToWav(4);
      const url = URL.createObjectURL(result.blob);
      setLastExport({ ...result, url });

      // Trigger immediate download across Desktop, iPadOS & iOS Safari
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      setIsExportingWav(false);
    }
  }, [isExportingWav]);

  const handleShareWav = useCallback(async () => {
    if (!lastExport) return;
    try {
      const file = new File([lastExport.blob], lastExport.filename, { type: 'audio/wav' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: 'BaDaM Dragon Loop',
          text: 'Created with BaDaM Dragon by Shift Software',
          files: [file],
        });
        return;
      }
    } catch {
      // User cancelled share sheet; fall through silently
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = lastExport.url;
    anchor.download = lastExport.filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }, [lastExport]);

  const handleTapTempo = useCallback(() => {
    const now = performance.now();
    const taps = tapTimesRef.current.filter((t) => now - t < 2000);
    taps.push(now);
    tapTimesRef.current = taps.slice(-5);
    if (taps.length >= 2) {
      let sum = 0;
      for (let i = 1; i < taps.length; i++) {
        sum += taps[i] - taps[i - 1];
      }
      const avgMs = sum / (taps.length - 1);
      const nextBpm = Math.max(80, Math.min(180, Math.round(60000 / avgMs)));
      setBpm(nextBpm);
    }
  }, []);

  // =========================================================================
  // XY PAD INTERACTION HANDLERS (Starts stopped, plays immediately on first touch)
  // =========================================================================
  const handleXyStart = useCallback(
    (layerId: LayerId, x: number, y: number) => {
      const startedClock = audioEngine.engageLayerFromPad(layerId, x, y, latchMode);
      if (startedClock) {
        setIsPlaying(true);
      }

      setLayers((prev) => ({
        ...prev,
        [layerId]: {
          ...prev[layerId],
          x,
          y,
          muted: false,
          active: latchMode ? true : prev[layerId].active,
        },
      }));
    },
    [latchMode]
  );

  const handleXyMove = useCallback((layerId: LayerId, x: number, y: number) => {
    audioEngine.updateLayerXY(layerId, x, y);
    setLayers((prev) => ({
      ...prev,
      [layerId]: {
        ...prev[layerId],
        x,
        y,
      },
    }));
  }, []);

  const handleXyEnd = useCallback(
    (layerId: LayerId) => {
      audioEngine.releaseLayerFromPad(layerId, latchMode);
      if (!latchMode) {
        setLayers((prev) => ({
          ...prev,
          [layerId]: {
            ...prev[layerId],
            active: false,
          },
        }));
      }
    },
    [latchMode]
  );

  // =========================================================================
  // LAYER & PRESET CONTROLS
  // =========================================================================
  const handleSelectLayer = useCallback((id: LayerId) => {
    setActiveLayer(id);
    if (id === 'sampler') {
      setShowMobileSampler(true);
    }
  }, []);

  const handleToggleLayerActive = useCallback(
    (id: LayerId) => {
      audioEngine.unlockAudio();
      const target = layers[id];
      const nextActive = !target.active;

      if (nextActive) {
        const started = audioEngine.engageLayerFromPad(id, target.x, target.y, true);
        if (started) {
          setIsPlaying(true);
        }
      }

      setLayers((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          active: nextActive,
          muted: nextActive ? false : prev[id].muted,
        },
      }));
      setActiveLayer(id);
    },
    [layers]
  );

  const handleToggleLayerMute = useCallback((id: LayerId) => {
    setLayers((prev) => ({
      ...prev,
      [id]: { ...prev[id], muted: !prev[id].muted },
    }));
  }, []);

  const handleCyclePreset = useCallback((id: LayerId, dir: -1 | 1) => {
    const count = LAYER_PRESETS[id].length;
    setLayers((prev) => {
      const nextIndex = (prev[id].presetIndex + dir + count) % count;
      return {
        ...prev,
        [id]: {
          ...prev[id],
          presetIndex: nextIndex,
          drumSteps: id === 'drums' ? createDrumPattern(nextIndex) : prev[id].drumSteps,
        },
      };
    });
  }, []);

  const handleLayerVolume = useCallback((id: LayerId, volume: number) => {
    setLayers((prev) => ({
      ...prev,
      [id]: { ...prev[id], volume },
    }));
  }, []);

  // =========================================================================
  // ADVANCED ARP & DRUM STEP EDITOR HANDLERS
  // =========================================================================
  const handleChangeArpMode = useCallback((layerId: LayerId, mode: ArpMode) => {
    setLayers((prev) => ({
      ...prev,
      [layerId]: { ...prev[layerId], arpMode: mode },
    }));
  }, []);

  const handleUpdateArpStep = useCallback((layerId: LayerId, index: number, patch: Partial<ArpStep>) => {
    setLayers((prev) => {
      const nextSteps = prev[layerId].arpSteps.map((st, idx) => (idx === index ? { ...st, ...patch } : st));
      return {
        ...prev,
        [layerId]: { ...prev[layerId], arpSteps: nextSteps },
      };
    });
  }, []);

  const handleToggleDrumCell = useCallback((lane: keyof DrumSteps, index: number) => {
    setLayers((prev) => {
      const ds = prev.drums.drumSteps ?? createDrumPattern(prev.drums.presetIndex);
      const nextLane = ds[lane].map((v, i) => (i === index ? !v : v));
      return {
        ...prev,
        drums: {
          ...prev.drums,
          drumSteps: {
            ...ds,
            [lane]: nextLane,
          },
        },
      };
    });
  }, []);

  const handleRandomizePattern = useCallback((layerId: LayerId) => {
    setLayers((prev) => {
      if (layerId === 'drums') {
        const randDrum: DrumSteps = {
          kick: Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? Math.random() < 0.85 : Math.random() < 0.22)),
          snare: Array.from({ length: 16 }, (_, i) => (i === 4 || i === 12 ? true : Math.random() < 0.14)),
          hat: Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? Math.random() < 0.8 : Math.random() < 0.45)),
          perc: Array.from({ length: 16 }, () => Math.random() < 0.26),
        };
        return { ...prev, drums: { ...prev.drums, drumSteps: randDrum } };
      }
      return {
        ...prev,
        [layerId]: {
          ...prev[layerId],
          arpSteps: randomizeArpSteps(layerId),
        },
      };
    });
  }, []);

  const handleResetPattern = useCallback((layerId: LayerId) => {
    setLayers((prev) => {
      if (layerId === 'drums') {
        return {
          ...prev,
          drums: { ...prev.drums, drumSteps: createDrumPattern(prev.drums.presetIndex) },
        };
      }
      const fresh =
        layerId === 'bass'
          ? createBassArpSteps()
          : layerId === 'melody'
            ? createMelodyArpSteps()
            : createSamplerArpSteps();
      return {
        ...prev,
        [layerId]: { ...prev[layerId], arpSteps: fresh, arpMode: 'custom' },
      };
    });
  }, []);

  // =========================================================================
  // VOICE / SOUND SAMPLER HANDLERS
  // =========================================================================
  const handleStartRecording = useCallback(() => {
    setActiveLayer('sampler');
    setSampler((prev) => ({ ...prev, isRecording: true, recordingProgress: 0, error: null }));
    void audioEngine.startRecording(
      3000,
      (pct) => {
        setSampler((prev) => ({ ...prev, recordingProgress: pct }));
      },
      ({ waveform, duration }) => {
        setSampler({
          hasCustomRecording: true,
          duration,
          label: 'Mic Sample',
          waveform,
          isRecording: false,
          recordingProgress: 0,
          error: null,
        });
        audioEngine.triggerImmediateHit('sampler', 0.5, 0.72);
      },
      (message) => {
        setSampler((prev) => ({
          ...prev,
          isRecording: false,
          recordingProgress: 0,
          error: message,
        }));
      }
    );
  }, []);

  const handleStopRecording = useCallback(() => {
    audioEngine.stopRecording();
  }, []);

  const handleAuditionSample = useCallback(() => {
    audioEngine.unlockAudio();
    audioEngine.triggerImmediateHit('sampler', layers.sampler.x, layers.sampler.y);
  }, [layers.sampler.x, layers.sampler.y]);

  const handleResetFactorySample = useCallback(() => {
    const res = audioEngine.resetToFactorySample();
    setSampler({
      hasCustomRecording: false,
      duration: res.duration,
      label: 'Dragon Vox',
      waveform: res.waveform,
      isRecording: false,
      recordingProgress: 0,
      error: null,
    });
    audioEngine.triggerImmediateHit('sampler', 0.5, 0.7);
  }, []);

  const handleCapturedFromBreath = useCallback(
    (res: { waveform: number[]; duration: number; presetName: string }) => {
      setSampler({
        hasCustomRecording: true,
        duration: res.duration,
        label: `Breath · ${res.presetName}`,
        waveform: res.waveform,
        isRecording: false,
        recordingProgress: 0,
        error: null,
      });
      setActiveLayer('sampler');
    },
    []
  );

  const bpmNorm = (bpm - 80) / 100;
  const activeCount = Object.values(layers).filter((l) => l.active && !l.muted).length;

  return (
    <div className="min-h-[100dvh] w-full bg-[#06080b] text-zinc-100 flex flex-col items-center justify-start lg:justify-center px-1.5 sm:px-4 lg:px-6 pt-[max(0.45rem,env(safe-area-inset-top))] pb-[max(0.6rem,env(safe-area-inset-bottom))]">
      {/* =====================================================================
          RETRO-CYBERPUNK DIE-CAST CHROME HARDWARE CHASSIS — BaDaM DRAGON
         ===================================================================== */}
      <main className="chrome-chassis relative w-full max-w-[1380px] rounded-[20px] sm:rounded-[28px] border border-slate-300/55 p-2 sm:p-4 lg:p-5 flex flex-col gap-2 sm:gap-3.5">
        {/* Corner Cast-Metal Hex Screws & Industrial Side Bumper Rails */}
        <HexScrew className="hidden sm:inline-flex absolute top-2.5 left-2.5" />
        <HexScrew className="hidden sm:inline-flex absolute top-2.5 right-2.5" />
        <HexScrew className="hidden sm:inline-flex absolute bottom-2.5 left-2.5" />
        <HexScrew className="hidden sm:inline-flex absolute bottom-2.5 right-2.5" />

        {/* ===================================================================
            TOP HARDWARE BEZEL (Hyper-Optimized for iPhone 16 Pro Max + iPad Pro)
           =================================================================== */}
        <header className="chrome-bezel rounded-xl sm:rounded-2xl px-2.5 sm:px-4 py-2 sm:py-2.5 border border-slate-300/45 flex flex-col gap-2">
          {/* Row 1: Brand Plate + Primary Play/Stop + BaDaM Breath + Manual */}
          <div className="flex items-center justify-between gap-2">
            {/* Brand Nameplate + Mobile Curling Red Dragon Crest */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="lg:hidden relative w-10 h-10 sm:w-11 sm:h-11 rounded-lg overflow-hidden border border-red-400/80 bg-zinc-950 shrink-0 shadow-[0_0_12px_rgba(239,68,68,0.28)]">
                {!dragonImgError ? (
                  <img
                    src={DRAGON_ARTWORK_URL}
                    alt="Curling crimson red BaDaM Dragon emblem on brushed chrome"
                    referrerPolicy="no-referrer"
                    onError={() => setDragonImgError(true)}
                    className="w-full h-full object-cover object-[50%_30%] scale-[1.35]"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-red-900 via-zinc-900 to-black flex items-center justify-center font-display text-xs font-extrabold text-red-500">
                    BD
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <h1 className="font-display text-xl sm:text-3xl font-extrabold tracking-[0.06em] text-white leading-none whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    BaDaM <span className="text-red-500 drop-shadow-[0_0_10px_rgba(239,68,68,0.6)]">DRAGON</span>
                  </h1>
                  <span className="hidden md:inline font-mono text-[11px] text-slate-300 whitespace-nowrap">
                    Bass · Drums · Melody
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[9px] sm:text-[11px] text-slate-300/90 truncate">
                  Shift Software <span aria-hidden="true">·</span> Chris Horne
                </p>
              </div>
            </div>

            {/* Primary Action Cluster (Always fits on 1 crisp row on iPhone 16 Pro Max!) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* SPECIAL BUTTON: BaDaM Breath Virtual Ocarina Synth */}
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlockAudio();
                  setShowBreathModal(true);
                }}
                className="min-h-[40px] sm:min-h-[44px] pl-1 pr-2 sm:pl-1.5 sm:pr-3 py-1 rounded-xl bg-gradient-to-b from-slate-200/20 via-sky-500/20 to-slate-900/85 hover:from-sky-400/35 hover:to-slate-900 border border-sky-400/80 hover:border-sky-300 text-white font-display text-xs sm:text-sm font-extrabold tracking-[0.08em] uppercase inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(56,189,248,0.35)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                title="Open BaDaM Breath — blow into your mic to play the virtual chrome ocarina synth"
              >
                <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg overflow-hidden border border-sky-300/75 bg-zinc-950 shrink-0 inline-flex items-center justify-center">
                  <img
                    src={BREATH_MINI_LOGO_URL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover scale-[1.15]"
                  />
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5 text-sky-300 hidden sm:inline" />
                  <span>Breath</span>
                </span>
              </button>

              {/* Play / Stop Hardware Transport */}
              <button
                type="button"
                onClick={handleTogglePlay}
                className={`min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 py-1.5 rounded-xl font-display text-xs sm:text-base font-bold tracking-[0.1em] uppercase inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isPlaying
                    ? 'bg-red-600 hover:bg-red-500 text-white shadow-[0_0_20px_rgba(239,68,68,0.65)]'
                    : 'mech-btn border border-slate-400/55 text-zinc-100 hover:border-red-400/80'
                }`}
              >
                {isPlaying ? <Square className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" /> : <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current text-red-500" />}
                <span>{isPlaying ? 'Stop' : 'Play'}</span>
              </button>

              {/* Desktop inline utility controls */}
              <div className="hidden lg:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleTapTempo}
                  className="mech-btn min-h-[44px] px-3 py-1.5 rounded-xl border border-slate-400/45 hover:border-slate-200/70 font-mono text-xs tabular-nums text-zinc-100 inline-flex flex-col items-center justify-center leading-tight cursor-pointer whitespace-nowrap"
                  title="Tap repeatedly to set tempo"
                >
                  <span className="text-red-400 font-bold">{bpm}</span>
                  <span className="text-[9px] text-slate-300">TAP BPM</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLatchMode((v) => !v)}
                  className={`mech-btn min-h-[44px] px-3 py-2 rounded-xl border font-mono text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    latchMode
                      ? 'border-amber-400/80 text-amber-300'
                      : 'border-slate-500/50 text-slate-300 hover:text-white'
                  }`}
                  title="Latch keeps each layer looping after you lift your finger"
                >
                  {latchMode ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{latchMode ? 'Latch' : 'Hold'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowStepEditor((v) => !v)}
                  className={`mech-btn min-h-[44px] px-3 py-2 rounded-xl border font-mono text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    showStepEditor
                      ? 'border-emerald-400/80 text-emerald-300'
                      : 'border-slate-400/45 text-zinc-100 hover:border-slate-200/70'
                  }`}
                  title="Open 16-Step Arpeggiator & Drum Pattern Matrix"
                >
                  <Grid3X3 className="w-4 h-4" />
                  <span>Arp Steps</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearAll}
                  aria-label="Clear all playing loops"
                  className="mech-btn min-h-[44px] min-w-[44px] px-2.5 py-2 rounded-xl border border-slate-500/50 hover:border-red-400/80 text-slate-300 hover:text-red-400 inline-flex items-center justify-center cursor-pointer"
                  title="Stop & clear all layers"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Manual & Tutorial Button */}
              <button
                type="button"
                onClick={() => setShowManualModal(true)}
                aria-label="Open Tutorial and Owner's Manual"
                className="mech-btn min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-400/55 hover:border-amber-300/80 text-slate-100 hover:text-amber-200 font-mono text-[10px] sm:text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                title="Open Step-by-Step Tutorial & Pro Manual"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">Manual</span>
              </button>
            </div>
          </div>

          {/* Row 2 (Mobile / Tablet Compact 4-Column Hardware Utility Strip — Zero Wrapping!) */}
          <div className="grid grid-cols-4 gap-1.5 lg:hidden">
            <button
              type="button"
              onClick={handleTapTempo}
              className="mech-btn min-h-[38px] px-2 py-1 rounded-lg border border-slate-400/45 font-mono text-[10px] tabular-nums text-zinc-100 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              title="Tap repeatedly to set tempo"
            >
              <span className="text-red-400 font-bold">{bpm}</span>
              <span className="text-slate-300">BPM</span>
            </button>

            <button
              type="button"
              onClick={() => setLatchMode((v) => !v)}
              className={`mech-btn min-h-[38px] px-2 py-1 rounded-lg border font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                latchMode
                  ? 'border-amber-400/80 text-amber-300'
                  : 'border-slate-500/50 text-slate-300'
              }`}
            >
              {latchMode ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              <span>{latchMode ? 'Latch' : 'Hold'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowStepEditor((v) => !v)}
              className={`mech-btn min-h-[38px] px-2 py-1 rounded-lg border font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                showStepEditor
                  ? 'border-emerald-400/80 text-emerald-300'
                  : 'border-slate-400/45 text-zinc-100'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Arp</span>
            </button>

            <button
              type="button"
              onClick={handleClearAll}
              className="mech-btn min-h-[38px] px-2 py-1 rounded-lg border border-slate-500/50 hover:border-red-400/80 text-slate-300 hover:text-red-400 font-mono text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              title="Stop & clear all layers"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </header>

        {/* Retro-Cyberpunk Crimson Hazard Trim Bar + RANDOMISER & SAVE WAV Hardware Strip */}
        <div className="flex flex-col gap-1.5">
          <div className="grid grid-cols-[1.25fr_1fr] sm:grid-cols-[auto_auto_1fr] items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleRandomiseAll}
              className="min-h-[42px] px-3 sm:px-4 py-1.5 rounded-xl bg-gradient-to-b from-amber-400 via-orange-500 to-red-600 hover:from-amber-300 hover:to-red-500 border border-amber-200/80 text-zinc-950 font-display text-sm sm:text-base font-extrabold tracking-[0.12em] uppercase inline-flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(245,158,11,0.45)] active:translate-y-[1px] transition-all cursor-pointer whitespace-nowrap"
              title="Randomize arpeggios, drum beats, presets, scale, tempo, and all Analog FX & play instantly"
            >
              <Dices className="w-4 h-4 shrink-0" />
              <span>RANDOMISER</span>
            </button>

            <button
              type="button"
              onClick={handleExportWav}
              disabled={isExportingWav}
              className={`min-h-[42px] px-3 sm:px-4 py-1.5 rounded-xl font-display text-sm sm:text-base font-extrabold tracking-[0.1em] uppercase inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap border ${
                isExportingWav
                  ? 'bg-emerald-500 border-emerald-300 text-zinc-950 shadow-[0_0_18px_rgba(16,185,129,0.55)]'
                  : 'mech-btn border-emerald-400/75 hover:border-emerald-300 text-emerald-200 hover:text-white'
              }`}
              title="Export seamless 4-bar stereo 16-bit WAV file including all active tracks and FX"
            >
              <Download className={`w-4 h-4 shrink-0 ${isExportingWav ? 'animate-bounce' : 'text-emerald-400'}`} />
              <span>{isExportingWav ? 'Rendering…' : 'Save WAV'}</span>
            </button>

            {/* Right Status / Export Info & Hazard Strip */}
            <div className="col-span-2 sm:col-span-1 flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-black/45 border border-slate-700/60 min-w-0">
              {lastExport ? (
                <>
                  <span className="font-mono text-[10px] text-emerald-300 truncate">
                    WAV Ready · {lastExport.filename} ({lastExport.durationSec.toFixed(1)}s)
                  </span>
                  <button
                    type="button"
                    onClick={handleShareWav}
                    className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/60 font-mono text-[10px] font-semibold text-emerald-200 inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                    title="Share or re-download WAV loop"
                  >
                    <Share2 className="w-3 h-3" />
                    <span>Share</span>
                  </button>
                </>
              ) : randomBanner ? (
                <span className="font-mono text-[10px] text-amber-300 truncate">
                  {randomBanner}
                </span>
              ) : (
                <div className="flex items-center gap-2 w-full" aria-hidden="true">
                  <div className="cyber-hazard h-1.5 flex-1 rounded-full opacity-80" />
                  <span className="font-mono text-[9px] tracking-[0.2em] text-slate-400 uppercase whitespace-nowrap">
                    CRT-XY · MK-IV
                  </span>
                  <div className="cyber-hazard h-1.5 flex-1 rounded-full opacity-80" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ===================================================================
            MAIN ERGONOMIC INSTRUMENT DECK (3-Wing on iPad Pro/Desktop,
            Hyper-Optimized Single Flow on iPhone 16 Pro Max)
           =================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)_248px] xl:grid-cols-[288px_minmax(0,1fr)_264px] gap-2.5 sm:gap-4 items-stretch">
          {/* -----------------------------------------------------------------
              LEFT CHROME WING (iPad Pro / Desktop): CURLING RED DRAGON PLATE,
              SAMPLER RECORDER & MASTER MIX
             ----------------------------------------------------------------- */}
          <aside className="hidden lg:flex flex-col gap-3">
            {/* Bolted Curling Red Dragon Cast-Chrome Emblem Plate */}
            <div className="stamped-plate relative rounded-2xl p-2 border border-slate-400/45 overflow-hidden">
              <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden border border-zinc-700/80 bg-zinc-950">
                {!dragonImgError ? (
                  <img
                    src={DRAGON_ARTWORK_URL}
                    alt="Curling crimson red dragon emblazoned on brushed chrome chassis of the BaDaM Dragon"
                    referrerPolicy="no-referrer"
                    onError={() => setDragonImgError(true)}
                    className="w-full h-full object-cover object-[50%_26%] scale-[1.26]"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-red-950 via-zinc-900 to-black flex flex-col items-center justify-center p-4 text-center">
                    <span className="font-display text-2xl font-extrabold tracking-widest text-red-500">
                      BaDaM DRAGON
                    </span>
                    <span className="mt-1 font-mono text-[10px] text-zinc-400">
                      ANALOG CYBERPUNK LOOP SYNTH
                    </span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 pt-6 pb-2 flex items-end justify-between">
                  <span className="font-display text-sm font-bold tracking-[0.16em] uppercase text-zinc-100">
                    BaDaM Dragon
                  </span>
                  <span className="font-mono text-[10px] text-red-400">
                    {activeCount}/4 LAYERS
                  </span>
                </div>
              </div>
            </div>

            {/* Voice / Sound Sampler Deck */}
            <SamplerDeck
              sampler={sampler}
              onStartRecord={handleStartRecording}
              onStopRecord={handleStopRecording}
              onAudition={handleAuditionSample}
              onResetFactory={handleResetFactorySample}
            />

            {/* Master Scale & Output Volume Plate */}
            <div className="recessed-bay rounded-xl p-3 border border-zinc-800/90 flex flex-col gap-2.5 mt-auto">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="desktop-scale" className="font-display text-xs font-bold tracking-[0.14em] uppercase text-zinc-300">
                  Scale / Key
                </label>
                <select
                  id="desktop-scale"
                  value={scaleId}
                  onChange={(e) => setScaleId(e.target.value as ScaleId)}
                  className="bg-black/75 border border-zinc-700/80 text-zinc-100 font-mono text-[11px] rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-red-500 cursor-pointer"
                >
                  {Object.values(SCALES).map((s) => (
                    <option key={s.id} value={s.id} className="bg-zinc-950">
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-zinc-400 shrink-0" />
                <label htmlFor="master-vol-desktop" className="font-mono text-[10px] uppercase text-zinc-400">
                  Out
                </label>
                <input
                  id="master-vol-desktop"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={fx.masterVolume}
                  onChange={(e) => setFx((prev) => ({ ...prev, masterVolume: parseFloat(e.target.value) }))}
                  className="flex-1 accent-red-500 cursor-pointer"
                />
                <span className="font-mono text-[10px] tabular-nums text-zinc-300 w-7 text-right">
                  {Math.round(fx.masterVolume * 100)}
                </span>
              </div>
            </div>
          </aside>

          {/* -----------------------------------------------------------------
              CENTER FOCAL ANCHOR: CURVED GLASS CRT X-Y PAD + 4 LAYER PADS
             ----------------------------------------------------------------- */}
          <section className="flex flex-col gap-2 sm:gap-3 min-w-0">
            {/* Deep Gleaming Brushed Chrome CRT Bezel Housing */}
            <div className="chrome-bezel rounded-[20px] sm:rounded-[24px] p-1.5 sm:p-3 border border-slate-300/45 flex-1 flex flex-col">
              <CrtXyPad
                layers={layers}
                activeLayer={activeLayer}
                currentStep={currentStep}
                isPlaying={isPlaying}
                audioLocked={isPlaying && !audioRunning}
                onPointerStart={handleXyStart}
                onPointerMove={handleXyMove}
                onPointerEnd={handleXyEnd}
              />
            </div>

            {/* 4 Illuminated Mechanical Layer Switch Strip */}
            <LayerChannelStrip
              layers={layers}
              activeLayer={activeLayer}
              onSelectLayer={handleSelectLayer}
              onToggleActive={handleToggleLayerActive}
              onToggleMute={handleToggleLayerMute}
              onCyclePreset={handleCyclePreset}
              onChangeVolume={handleLayerVolume}
            />

            {/* Mobile/Tablet Quick Sampler Drawer */}
            <div className="lg:hidden flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowMobileSampler((v) => !v)}
                className="mech-btn min-h-[42px] w-full px-3 py-1.5 rounded-xl border border-sky-500/40 text-zinc-200 font-display text-xs font-bold tracking-[0.12em] uppercase flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Mic className="w-4 h-4 text-sky-400" />
                  <span>Voice &amp; Sound Sampler ({sampler.label})</span>
                </span>
                <span className="font-mono text-[10px] text-sky-400">
                  {showMobileSampler ? 'HIDE' : 'OPEN'}
                </span>
              </button>
              {showMobileSampler && (
                <SamplerDeck
                  sampler={sampler}
                  onStartRecord={handleStartRecording}
                  onStopRecord={handleStopRecording}
                  onAudition={handleAuditionSample}
                  onResetFactory={handleResetFactorySample}
                />
              )}
            </div>
          </section>

          {/* -----------------------------------------------------------------
              RIGHT CHROME MODULATION RACK: TACTILE FILTER & DELAY KNOBS
             ----------------------------------------------------------------- */}
          <section
            aria-label="Filter, delay, and drive rotary knobs"
            className="stamped-plate rounded-2xl p-2.5 sm:p-3.5 border border-slate-400/40 flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center justify-between border-b border-zinc-700/70 pb-1.5">
              <div className="flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-red-400" />
                <h2 className="font-display text-xs font-bold tracking-[0.16em] uppercase text-zinc-200">
                  Analog FX Rack
                </h2>
              </div>
              <span className="font-mono text-[10px] text-zinc-400">Drag knobs</span>
            </div>

            {/* 6 Tactile Machined Knobs: 3x2 compact on iPhone, 2x3 on iPad/Desktop */}
            <div className="grid grid-cols-3 lg:grid-cols-2 gap-x-2 gap-y-3 sm:gap-y-4 py-0.5 place-items-center">
              <RotaryKnob
                label="Cutoff"
                size="sm"
                value={fx.cutoff}
                defaultValue={DEFAULT_FX.cutoff}
                displayValue={formatCutoff(fx.cutoff)}
                accentColor="#ef4444"
                onChange={(v) => setFx((prev) => ({ ...prev, cutoff: v }))}
              />
              <RotaryKnob
                label="Reso"
                size="sm"
                value={fx.resonance}
                defaultValue={DEFAULT_FX.resonance}
                displayValue={`${Math.round(fx.resonance * 100)}%`}
                accentColor="#f97316"
                onChange={(v) => setFx((prev) => ({ ...prev, resonance: v }))}
              />
              <RotaryKnob
                label="Drive"
                size="sm"
                value={fx.drive}
                defaultValue={DEFAULT_FX.drive}
                displayValue={`${Math.round(fx.drive * 100)}%`}
                accentColor="#f59e0b"
                onChange={(v) => setFx((prev) => ({ ...prev, drive: v }))}
              />
              <RotaryKnob
                label="Dly Time"
                size="sm"
                value={fx.delayTime}
                defaultValue={DEFAULT_FX.delayTime}
                displayValue={`${Math.round(50 + fx.delayTime * 540)}ms`}
                accentColor="#38bdf8"
                onChange={(v) => setFx((prev) => ({ ...prev, delayTime: v }))}
              />
              <RotaryKnob
                label="Dly Fdbk"
                size="sm"
                value={fx.delayFeedback}
                defaultValue={DEFAULT_FX.delayFeedback}
                displayValue={`${Math.round(fx.delayFeedback * 100)}%`}
                accentColor="#10b981"
                onChange={(v) => setFx((prev) => ({ ...prev, delayFeedback: v }))}
              />
              <RotaryKnob
                label="Tempo"
                size="sm"
                value={bpmNorm}
                defaultValue={(132 - 80) / 100}
                displayValue={`${bpm} BPM`}
                accentColor="#ef4444"
                onChange={(v) => setBpm(Math.round(80 + v * 100))}
              />
            </div>

            {/* Groove Swing & Reset FX Footer inside Rack */}
            <div className="recessed-bay rounded-xl p-2 border border-zinc-800/90 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="swing-slider" className="font-mono text-[10px] uppercase text-zinc-400">
                  Swing
                </label>
                <input
                  id="swing-slider"
                  type="range"
                  min={0}
                  max={0.45}
                  step={0.01}
                  value={fx.swing}
                  onChange={(e) => setFx((prev) => ({ ...prev, swing: parseFloat(e.target.value) }))}
                  className="flex-1 accent-amber-500 cursor-pointer"
                />
                <span className="font-mono text-[10px] tabular-nums text-zinc-300 w-8 text-right">
                  {Math.round((fx.swing / 0.45) * 100)}%
                </span>
              </div>

              <button
                type="button"
                onClick={() => setFx(DEFAULT_FX)}
                className="w-full py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 font-mono text-[10px] uppercase tracking-wider text-zinc-300 transition-colors cursor-pointer"
              >
                Zero FX Knobs
              </button>
            </div>
          </section>
        </div>

        {/* ===================================================================
            ADVANCED 16-STEP ARPEGGIATOR & DRUM PATTERN MATRIX (Collapsible)
           =================================================================== */}
        {showStepEditor && (
          <section aria-label="Advanced 16-step arpeggiator and drum pattern editor">
            <ArpStepEditor
              layer={layers[activeLayer]}
              scaleId={scaleId}
              currentStep={currentStep}
              isPlaying={isPlaying}
              onChangeScale={setScaleId}
              onChangeArpMode={handleChangeArpMode}
              onUpdateArpStep={handleUpdateArpStep}
              onToggleDrumCell={handleToggleDrumCell}
              onRandomizePattern={handleRandomizePattern}
              onResetPattern={handleResetPattern}
            />
          </section>
        )}

        {/* ===================================================================
            STAMPED CHROME MAKER'S PLATE FOOTER + MACHINED LOUVER VENTS
           =================================================================== */}
        <footer className="px-1.5 pt-1.5 flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px] sm:text-[11px] text-slate-300/90 border-t border-slate-400/30">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="chrome-vents hidden sm:inline-block w-12 h-3 rounded-sm opacity-80" aria-hidden="true" />
            <span className="font-semibold text-white">BaDaM Dragon</span>
            <span aria-hidden="true">·</span>
            <span>Bass and Drums and Melody</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>Made by Shift Software</span>
            <span aria-hidden="true">·</span>
            <span className="text-white">Vibe coded by Chris Horne</span>
            <span className="chrome-vents hidden sm:inline-block w-12 h-3 rounded-sm opacity-80" aria-hidden="true" />
          </div>
        </footer>
      </main>

      {/* =====================================================================
          BaDaM BREATH — VIRTUAL CHROME OCARINA SYNTHESIZER MODAL
         ===================================================================== */}
      <BadamBreathModal
        isOpen={showBreathModal}
        scaleId={scaleId}
        isMainLoopPlaying={isPlaying}
        onToggleMainLoop={handleTogglePlay}
        onClose={() => setShowBreathModal(false)}
        onCapturedToSampler={handleCapturedFromBreath}
      />

      {/* =====================================================================
          INTERACTIVE STEP-BY-STEP TUTORIAL & PRO INSTRUCTION MANUAL MODAL
         ===================================================================== */}
      <ManualModal
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
        onOpenBreath={() => {
          audioEngine.unlockAudio();
          setShowBreathModal(true);
        }}
        onOpenArpSteps={() => setShowStepEditor(true)}
      />
    </div>
  );
}
