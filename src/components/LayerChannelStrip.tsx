import React from 'react';
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { LAYER_PRESETS } from '../audio/presets';
import { LayerId, LayerState } from '../audio/types';

interface LayerChannelStripProps {
  layers: Record<LayerId, LayerState>;
  activeLayer: LayerId;
  onSelectLayer: (id: LayerId) => void;
  onToggleActive: (id: LayerId) => void;
  onToggleMute: (id: LayerId) => void;
  onCyclePreset: (id: LayerId, dir: -1 | 1) => void;
  onChangeVolume: (id: LayerId, volume: number) => void;
}

const LAYER_ORDER: LayerId[] = ['drums', 'bass', 'melody', 'sampler'];

export const LayerChannelStrip: React.FC<LayerChannelStripProps> = ({
  layers,
  activeLayer,
  onSelectLayer,
  onToggleActive,
  onToggleMute,
  onCyclePreset,
  onChangeVolume,
}) => {
  const current = layers[activeLayer];
  const presets = LAYER_PRESETS[activeLayer];
  const currentPreset = presets[current.presetIndex];

  return (
    <div className="flex flex-col gap-2.5">
      {/* 4 Illuminated Tactile Mechanical Layer Selector Pads */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {LAYER_ORDER.map((id, idx) => {
          const layer = layers[id];
          const isSelected = activeLayer === id;
          const isRunning = layer.active && !layer.muted;

          return (
            <div
              key={id}
              className={`relative rounded-xl p-1.5 sm:p-2 transition-all border ${
                isSelected
                  ? 'bg-zinc-900/95 border-zinc-400/70 shadow-[0_0_20px_rgba(0,0,0,0.65)]'
                  : 'bg-zinc-950/75 border-zinc-800/90 hover:border-zinc-700'
              }`}
            >
              {/* Illuminated top LED strip showing real layer active playback state */}
              <div
                className="h-1.5 w-full rounded-full mb-1.5 transition-all"
                style={{
                  backgroundColor: isRunning
                    ? layer.color
                    : layer.active && layer.muted
                      ? 'rgba(161, 161, 170, 0.35)'
                      : 'rgba(63, 63, 70, 0.45)',
                  boxShadow: isRunning ? `0 0 10px ${layer.glowColor}` : 'none',
                }}
              />

              {/* Main Pad Select Button (>=44px touch height) */}
              <button
                type="button"
                onClick={() => onSelectLayer(id)}
                className="w-full min-h-[44px] flex flex-col items-start justify-center text-left cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-red-500 rounded"
              >
                <span className="font-mono text-[9px] text-zinc-500 leading-none">
                  0{idx + 1}
                </span>
                <span
                  className="mt-0.5 font-display text-sm sm:text-base font-extrabold tracking-[0.08em] uppercase leading-tight whitespace-nowrap"
                  style={{
                    color: isSelected || isRunning ? layer.color : '#e4e4e7',
                    textShadow: isSelected ? `0 0 10px ${layer.glowColor}` : 'none',
                  }}
                >
                  {layer.shortLabel}
                </span>
                <span className="mt-0.5 font-mono text-[9px] text-zinc-400 truncate w-full">
                  {isRunning ? 'LOOPING' : layer.muted && layer.active ? 'MUTED' : 'STANDBY'}
                </span>
              </button>

              {/* Bottom Quick Controls: Loop On/Off + Mute */}
              <div className="mt-1.5 pt-1.5 border-t border-zinc-800/90 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => onToggleActive(id)}
                  className={`flex-1 py-1 px-1.5 rounded font-mono text-[9px] font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                    layer.active
                      ? 'bg-zinc-200 text-zinc-950'
                      : 'bg-zinc-900 text-zinc-400 hover:text-zinc-100'
                  }`}
                  title={layer.active ? `Stop ${layer.shortLabel} loop` : `Start ${layer.shortLabel} loop`}
                >
                  {layer.active ? 'ON' : 'ADD'}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleMute(id)}
                  aria-label={layer.muted ? `Unmute ${layer.shortLabel}` : `Mute ${layer.shortLabel}`}
                  className={`p-1 rounded transition-colors cursor-pointer ${
                    layer.muted
                      ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                      : 'bg-zinc-900 text-zinc-400 hover:text-zinc-100'
                  }`}
                  title={layer.muted ? 'Unmute layer' : 'Mute layer'}
                >
                  {layer.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Layer Sound Preset & Mix Strip */}
      <div className="recessed-bay rounded-xl px-3 py-2 border border-zinc-800/90 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onCyclePreset(activeLayer, -1)}
            aria-label="Previous sound preset"
            className="mech-btn min-w-[36px] min-h-[36px] rounded-lg border border-zinc-700/80 flex items-center justify-center text-zinc-200 hover:text-white cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-zinc-400">
              <span className="uppercase font-semibold" style={{ color: current.color }}>
                {current.shortLabel} Preset
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentPreset.tag}</span>
            </div>
            <div className="font-display text-sm sm:text-base font-bold tracking-wide text-zinc-100 truncate">
              {currentPreset.name}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCyclePreset(activeLayer, 1)}
            aria-label="Next sound preset"
            className="mech-btn min-w-[36px] min-h-[36px] rounded-lg border border-zinc-700/80 flex items-center justify-center text-zinc-200 hover:text-white cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Layer Level Fader */}
        <div className="flex items-center gap-2 shrink-0">
          <label
            htmlFor="layer-level-slider"
            className="font-mono text-[10px] uppercase text-zinc-400 whitespace-nowrap"
          >
            Lvl
          </label>
          <input
            id="layer-level-slider"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={current.volume}
            onChange={(e) => onChangeVolume(activeLayer, parseFloat(e.target.value))}
            className="w-20 sm:w-24 accent-red-500 cursor-pointer"
          />
          <span className="font-mono text-[10px] tabular-nums text-zinc-300 w-7 text-right">
            {Math.round(current.volume * 100)}
          </span>
        </div>
      </div>
    </div>
  );
};
