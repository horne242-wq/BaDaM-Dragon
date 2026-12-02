import React from 'react';
import { Mic, Play, RotateCcw, Square } from 'lucide-react';
import { SamplerInfo } from '../audio/types';

interface SamplerDeckProps {
  sampler: SamplerInfo;
  onStartRecord: () => void;
  onStopRecord: () => void;
  onAudition: () => void;
  onResetFactory: () => void;
}

export const SamplerDeck: React.FC<SamplerDeckProps> = ({
  sampler,
  onStartRecord,
  onStopRecord,
  onAudition,
  onResetFactory,
}) => {
  return (
    <div className="recessed-bay rounded-xl p-3 border border-zinc-800/90 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display text-xs font-bold tracking-[0.14em] uppercase text-sky-400 whitespace-nowrap">
            Voice &amp; Sound Sampler
          </span>
          <span className="text-zinc-600 font-mono text-xs" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] text-zinc-300 truncate">
            {sampler.isRecording
              ? `Recording ${(sampler.recordingProgress * 3).toFixed(1)}s`
              : `${sampler.label} (${sampler.duration.toFixed(2)}s)`}
          </span>
        </div>

        <button
          type="button"
          onClick={onResetFactory}
          disabled={sampler.isRecording}
          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 font-mono text-[10px] text-zinc-300 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Restore built-in Dragon cyber voice chop"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Dragon Vox</span>
        </button>
      </div>

      {/* Mini CRT Waveform Display */}
      <div className="crt-housing relative h-12 rounded-lg border border-zinc-800/90 px-2.5 flex items-center gap-[2px] overflow-hidden">
        <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-50" />
        {sampler.waveform.map((amp, i) => (
          <div
            key={i}
            className="flex-1 rounded-[1px] transition-all duration-150"
            style={{
              height: `${Math.max(12, Math.min(92, amp * 90))}%`,
              backgroundColor: sampler.isRecording ? '#ef4444' : '#38bdf8',
              boxShadow: sampler.isRecording
                ? '0 0 6px rgba(239, 68, 68, 0.7)'
                : '0 0 6px rgba(56, 189, 248, 0.55)',
            }}
          />
        ))}
        {sampler.isRecording && (
          <div
            className="pointer-events-none absolute bottom-0 left-0 h-1 bg-red-500 transition-all duration-75"
            style={{ width: `${sampler.recordingProgress * 100}%` }}
          />
        )}
      </div>

      {/* Tactile Record & Audition Controls */}
      <div className="grid grid-cols-[1fr_auto] gap-2">
        {sampler.isRecording ? (
          <button
            type="button"
            onClick={onStopRecord}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-display font-bold tracking-[0.12em] uppercase text-sm inline-flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(239,68,68,0.5)] cursor-pointer whitespace-nowrap"
          >
            <Square className="w-4 h-4 fill-current" />
            <span>Stop Capture</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartRecord}
            className="mech-btn min-h-[44px] px-4 py-2 rounded-lg border border-red-500/40 hover:border-red-400 text-zinc-100 font-display font-bold tracking-[0.12em] uppercase text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Mic className="w-4 h-4 text-red-500" />
            <span>Rec Voice / Sound</span>
          </button>
        )}

        <button
          type="button"
          onClick={onAudition}
          disabled={sampler.isRecording}
          className="mech-btn min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-lg border border-sky-500/40 hover:border-sky-400 text-sky-300 font-mono text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          title="Preview sample trigger"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Test</span>
        </button>
      </div>

      {sampler.error ? (
        <p className="font-mono text-[11px] text-amber-400 leading-snug">{sampler.error}</p>
      ) : (
        <p className="font-mono text-[10px] text-zinc-400 leading-snug">
          Auto-trims silence &amp; pitches across the Sampler X-Y arpeggio pad.
        </p>
      )}
    </div>
  );
};
