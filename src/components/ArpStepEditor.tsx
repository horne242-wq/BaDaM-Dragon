import React from 'react';
import { Dices, RotateCcw } from 'lucide-react';
import { midiToNoteName, SCALES } from '../audio/presets';
import { ArpMode, ArpStep, DrumSteps, LayerId, LayerState, ScaleId } from '../audio/types';

interface ArpStepEditorProps {
  layer: LayerState;
  scaleId: ScaleId;
  currentStep: number;
  isPlaying: boolean;
  onChangeScale: (scaleId: ScaleId) => void;
  onChangeArpMode: (layerId: LayerId, mode: ArpMode) => void;
  onUpdateArpStep: (layerId: LayerId, index: number, patch: Partial<ArpStep>) => void;
  onToggleDrumCell: (lane: keyof DrumSteps, index: number) => void;
  onRandomizePattern: (layerId: LayerId) => void;
  onResetPattern: (layerId: LayerId) => void;
}

const ARP_MODES: { id: ArpMode; label: string }[] = [
  { id: 'custom', label: 'Steps' },
  { id: 'up', label: 'Up' },
  { id: 'down', label: 'Down' },
  { id: 'updown', label: 'Up/Dn' },
  { id: 'acid', label: 'Acid' },
];

const DRUM_LANES: { key: keyof DrumSteps; label: string }[] = [
  { key: 'kick', label: 'KICK' },
  { key: 'snare', label: 'SNARE' },
  { key: 'hat', label: 'HAT' },
  { key: 'perc', label: 'METAL' },
];

export const ArpStepEditor: React.FC<ArpStepEditorProps> = ({
  layer,
  scaleId,
  currentStep,
  isPlaying,
  onChangeScale,
  onChangeArpMode,
  onUpdateArpStep,
  onToggleDrumCell,
  onRandomizePattern,
  onResetPattern,
}) => {
  const scale = SCALES[scaleId];
  const octaveOffset = layer.id === 'bass' ? -6 : layer.id === 'melody' ? 12 : 0;

  return (
    <div className="crt-housing relative rounded-[18px] border border-zinc-800/90 p-3 sm:p-4 overflow-hidden flex flex-col gap-3">
      <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-45" />

      {/* Top Editor Controls Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="font-display text-sm font-bold tracking-[0.14em] uppercase whitespace-nowrap"
            style={{ color: layer.color, textShadow: `0 0 8px ${layer.glowColor}` }}
          >
            {layer.shortLabel} Pattern Matrix
          </span>
          <span className="text-zinc-600 font-mono text-xs" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] text-zinc-400 truncate">
            {layer.id === 'drums' ? '16-Step Beat Grid' : 'Tap cells to shape arpeggio'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {layer.id !== 'drums' && (
            <>
              {/* Arp Mode Selector */}
              <div className="flex items-center bg-black/60 border border-zinc-800 rounded-md p-0.5">
                {ARP_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeArpMode(layer.id, m.id)}
                    className={`px-2 py-1 font-mono text-[10px] uppercase rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      layer.arpMode === m.id
                        ? 'bg-zinc-200 text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Scale Selector */}
              <select
                aria-label="Musical scale"
                value={scaleId}
                onChange={(e) => onChangeScale(e.target.value as ScaleId)}
                className="bg-black/70 border border-zinc-700/80 text-zinc-200 font-mono text-[11px] rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-red-500 cursor-pointer"
              >
                {Object.values(SCALES).map((s) => (
                  <option key={s.id} value={s.id} className="bg-zinc-950 text-zinc-100">
                    {s.name}
                  </option>
                ))}
              </select>
            </>
          )}

          <button
            type="button"
            onClick={() => onRandomizePattern(layer.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 font-mono text-[11px] text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Generate fresh industrial pattern"
          >
            <Dices className="w-3.5 h-3.5" />
            <span>Mutate</span>
          </button>

          <button
            type="button"
            onClick={() => onResetPattern(layer.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 font-mono text-[11px] text-zinc-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Reset pattern to preset default"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main 16-Step Matrix (horizontally scrollable on narrow iPhone, full fit on iPad/Desktop) */}
      <div className="relative z-10 overflow-x-auto pb-1">
        {layer.id === 'drums' && layer.drumSteps ? (
          <div className="min-w-[560px] flex flex-col gap-2">
            {/* Step Index Header */}
            <div className="grid grid-cols-[56px_repeat(16,minmax(0,1fr))] gap-1 items-center">
              <span className="font-mono text-[10px] text-zinc-500">STEP</span>
              {Array.from({ length: 16 }, (_, i) => (
                <div
                  key={i}
                  className={`text-center font-mono text-[10px] tabular-nums ${
                    isPlaying && currentStep === i
                      ? 'text-red-400 font-bold'
                      : i % 4 === 0
                        ? 'text-zinc-300'
                        : 'text-zinc-600'
                  }`}
                >
                  {(i + 1).toString().padStart(2, '0')}
                </div>
              ))}
            </div>

            {/* 4 Drum Lanes */}
            {DRUM_LANES.map((lane) => (
              <div key={lane.key} className="grid grid-cols-[56px_repeat(16,minmax(0,1fr))] gap-1 items-center">
                <span className="font-mono text-[11px] font-semibold text-zinc-300 tracking-wider">
                  {lane.label}
                </span>
                {layer.drumSteps![lane.key].map((on, idx) => {
                  const isHead = isPlaying && currentStep === idx;
                  const isGroupBorder = idx % 4 === 0;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onToggleDrumCell(lane.key, idx)}
                      aria-label={`${lane.label} step ${idx + 1} ${on ? 'on' : 'off'}`}
                      className={`h-9 rounded-[4px] border transition-all cursor-pointer ${
                        isGroupBorder ? 'border-zinc-600/80' : 'border-zinc-800/90'
                      }`}
                      style={{
                        backgroundColor: on
                          ? isHead
                            ? '#ffffff'
                            : layer.color
                          : isHead
                            ? 'rgba(239, 68, 68, 0.22)'
                            : 'rgba(24, 27, 32, 0.85)',
                        boxShadow: on ? `0 0 ${isHead ? 14 : 7}px ${layer.glowColor}` : 'none',
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <div className="min-w-[600px] grid grid-cols-16 gap-1">
            {layer.arpSteps.map((step, idx) => {
              const isHead = isPlaying && currentStep === idx;
              const isBeat = idx % 4 === 0;
              const degInScale = step.degree % scale.intervals.length;
              const midi = scale.rootMidi + octaveOffset + scale.intervals[degInScale] + step.octave * 12;
              const noteText = midiToNoteName(midi);

              return (
                <div
                  key={idx}
                  className={`flex flex-col items-center gap-1 p-1 rounded-md border transition-colors ${
                    isHead
                      ? 'bg-zinc-800/80 border-zinc-400/70'
                      : isBeat
                        ? 'bg-zinc-950/75 border-zinc-700/60'
                        : 'bg-zinc-950/50 border-zinc-800/70'
                  }`}
                >
                  {/* Step Number */}
                  <span
                    className={`font-mono text-[9px] tabular-nums leading-none ${
                      isHead ? 'text-white font-bold' : isBeat ? 'text-zinc-300' : 'text-zinc-600'
                    }`}
                  >
                    {(idx + 1).toString().padStart(2, '0')}
                  </span>

                  {/* Pitch Bar (click to cycle scale degree 0..7) */}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateArpStep(layer.id, idx, {
                        active: true,
                        degree: (step.degree + 1) % 8,
                      })
                    }
                    title={`Step ${idx + 1}: ${noteText} (click to raise pitch)`}
                    className="relative w-full h-16 rounded-[3px] bg-black/75 border border-zinc-800 overflow-hidden flex flex-col justify-end cursor-pointer"
                  >
                    <div
                      className="w-full transition-all duration-100"
                      style={{
                        height: step.active ? `${((step.degree + 1) / 8) * 100}%` : '10%',
                        backgroundColor: step.active ? layer.color : 'rgba(63, 63, 70, 0.35)',
                        opacity: step.active ? (isHead ? 1 : 0.82) : 0.35,
                        boxShadow: step.active ? `0 0 10px ${layer.glowColor}` : 'none',
                      }}
                    />
                    <span className="pointer-events-none absolute inset-x-0 bottom-0.5 text-center font-mono text-[9px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {step.active ? noteText : '--'}
                    </span>
                  </button>

                  {/* Gate Active Toggle */}
                  <button
                    type="button"
                    onClick={() => onUpdateArpStep(layer.id, idx, { active: !step.active })}
                    className={`w-full py-1 rounded-[3px] font-mono text-[9px] font-semibold uppercase transition-colors cursor-pointer ${
                      step.active
                        ? 'text-zinc-950'
                        : 'bg-zinc-900 text-zinc-500 hover:text-zinc-300'
                    }`}
                    style={step.active ? { backgroundColor: layer.color } : undefined}
                  >
                    {step.active ? 'ON' : 'OFF'}
                  </button>

                  {/* Octave Cycle (+1 / 0 / -1) */}
                  <button
                    type="button"
                    onClick={() => {
                      const nextOct = step.octave === 0 ? 1 : step.octave === 1 ? -1 : 0;
                      onUpdateArpStep(layer.id, idx, { octave: nextOct });
                    }}
                    className={`w-full py-0.5 rounded-[3px] font-mono text-[9px] tabular-nums border cursor-pointer ${
                      step.octave !== 0
                        ? 'border-zinc-500 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-800/80 bg-black/40 text-zinc-500 hover:text-zinc-300'
                    }`}
                    title="Toggle step octave offset"
                  >
                    {step.octave > 0 ? '+1' : step.octave < 0 ? '-1' : '0'}
                  </button>

                  {/* Accent Toggle */}
                  <button
                    type="button"
                    onClick={() => onUpdateArpStep(layer.id, idx, { accent: !step.accent })}
                    className={`w-full py-0.5 rounded-[3px] font-mono text-[9px] border cursor-pointer ${
                      step.accent
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-300'
                        : 'border-zinc-800/80 bg-black/40 text-zinc-600 hover:text-zinc-300'
                    }`}
                    title="Toggle step accent"
                  >
                    ACC
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
