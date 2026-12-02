import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Disc,
  Mic,
  MicOff,
  Play,
  Square,
  Wind,
  X,
} from 'lucide-react';
import { BREATH_PRESETS, breathEngine } from '../audio/BreathSynthEngine';
import { midiToNoteName, SCALES } from '../audio/presets';
import { ScaleId } from '../audio/types';

const BREATH_LOGO_URL = '/src/assets/images/badam_breath_robot_logo_1796217712907.jpg';

const KEY_BINDINGS = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'];

interface BadamBreathModalProps {
  isOpen: boolean;
  scaleId: ScaleId;
  isMainLoopPlaying: boolean;
  onToggleMainLoop: () => void;
  onClose: () => void;
  onCapturedToSampler: (result: { waveform: number[]; duration: number; presetName: string }) => void;
}

interface AirParticle {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  hueShift: number;
}

export const BadamBreathModal: React.FC<BadamBreathModalProps> = ({
  isOpen,
  scaleId,
  isMainLoopPlaying,
  onToggleMainLoop,
  onClose,
  onCapturedToSampler,
}) => {
  const [presetIdx, setPresetIdx] = useState(0);
  const [octaveOffset, setOctaveOffset] = useState(0); // -1, 0, +1
  const [micEnabled, setMicEnabled] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [touchAir, setTouchAir] = useState(false);
  const [sensitivity, setSensitivity] = useState(0.66);
  const [heldKeyIdx, setHeldKeyIdx] = useState<number | null>(null);
  const [breathPressure, setBreathPressure] = useState(0);
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturePct, setCapturePct] = useState(0);
  const [captureNotice, setCaptureNotice] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pressureRef = useRef(0);
  const heldKeyRef = useRef<number | null>(null);
  const preset = BREATH_PRESETS[presetIdx];
  const scale = SCALES[scaleId];

  heldKeyRef.current = heldKeyIdx;

  // 8 Ocarina notes locked to the BaDaM Dragon's active scale (+2 octaves up into expressive wind register)
  const notes = useMemo(() => {
    const baseMidi = scale.rootMidi + 24 + octaveOffset * 12;
    return scale.intervals.slice(0, 8).map((semi, idx) => {
      const midi = Math.max(36, Math.min(96, baseMidi + semi));
      return {
        idx,
        midi,
        label: midiToNoteName(midi),
        keyHint: KEY_BINDINGS[idx].toUpperCase(),
      };
    });
  }, [scale, octaveOffset]);

  useEffect(() => {
    breathEngine.setPreset(preset);
  }, [preset]);

  useEffect(() => {
    breathEngine.setSensitivity(sensitivity);
  }, [sensitivity]);

  useEffect(() => {
    breathEngine.setTouchAirMode(touchAir);
  }, [touchAir]);

  // Subscribe to ultra-fast breath pressure telemetry when modal is open
  useEffect(() => {
    if (!isOpen) {
      breathEngine.stopAllAndReleaseMic();
      setMicEnabled(false);
      setHeldKeyIdx(null);
      setBreathPressure(0);
      pressureRef.current = 0;
      return;
    }

    breathEngine.init();
    const unsub = breathEngine.onPressure((p) => {
      pressureRef.current = p;
      setBreathPressure(p);
    });
    return () => {
      unsub();
      breathEngine.stopAllAndReleaseMic();
    };
  }, [isOpen]);

  // =========================================================================
  // TRIPPY BREATH-REACTIVE CRT VISUALIZER SCREEN INSIDE THE OCARINA CHASSIS
  // =========================================================================
  useEffect(() => {
    if (!isOpen) return;
    const canvas = scopeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let raf = 0;
    let phase = 0;
    let smoothAir = 0;
    const timeData = new Uint8Array(128);
    const freqData = new Uint8Array(128);

    const particles: AirParticle[] = Array.from({ length: 34 }, (_, i) => ({
      angle: (i / 34) * Math.PI * 2,
      radius: Math.random(),
      speed: 0.008 + Math.random() * 0.016,
      size: 1.2 + Math.random() * 2.2,
      hueShift: i % 3,
    }));

    const draw = (timeMs: number) => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const rawAir = pressureRef.current;
      const heldIdx = heldKeyRef.current;
      const noteNorm = heldIdx !== null ? heldIdx / 7 : 0.35;
      smoothAir = smoothAir * 0.78 + rawAir * 0.22;

      const analyser = breathEngine.getOutAnalyser();
      let fftEnergy = 0;
      if (analyser) {
        analyser.getByteTimeDomainData(timeData);
        analyser.getByteFrequencyData(freqData);
        for (let i = 0; i < 32; i++) fftEnergy += freqData[i];
        fftEnergy = fftEnergy / (32 * 255);
      }

      const energy = Math.min(1, Math.max(smoothAir, fftEnergy * 1.35));
      const isBlowing = energy > 0.03;

      if (!reducedMotion) {
        phase += 0.016 + energy * 0.085;
      }

      // 1. Deep CRT phosphor dark tube background
      ctx.clearRect(0, 0, w, h);
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.68);
      bg.addColorStop(0, '#0d1920');
      bg.addColorStop(0.6, '#050a0e');
      bg.addColorStop(1, '#020406');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle CRT graticule crosshairs
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();

      const cx = w * 0.5;
      const cy = h * 0.5;
      const palette = [preset.color, '#38bdf8', '#f43f5e', '#a855f7'];

      // 2. Trippy Breath-Driven Wind-Vortex Kaleidoscope Tunnel & Harmonic Rose Petals
      if (!reducedMotion) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const ringCount = 5;
        const petals = 4 + Math.round(noteNorm * 5); // 4..9 harmonic wind petals shift per ocarina key!
        const maxR = Math.min(w * 0.44, h * 0.92);

        for (let r = 0; r < ringCount; r++) {
          const depth = ((r / ringCount) + phase * 0.16) % 1;
          const radBase = 8 + Math.pow(depth, 1.25) * maxR * (0.55 + energy * 0.85);
          const col = palette[r % palette.length];
          const rot = phase * (r % 2 === 0 ? 1.1 : -0.95) + r * 0.7;

          ctx.strokeStyle = col;
          ctx.globalAlpha = Math.sin(depth * Math.PI) * (isBlowing ? 0.32 + energy * 0.55 : 0.16);
          ctx.lineWidth = 1.2 + depth * (isBlowing ? 2.4 : 1.1);
          ctx.shadowColor = col;
          ctx.shadowBlur = isBlowing ? 16 : 8;

          ctx.beginPath();
          const segs = 48;
          for (let s = 0; s <= segs; s++) {
            const theta = (s / segs) * Math.PI * 2;
            const bin = freqData[(s + r * 4) % 48] / 255;
            const wave =
              Math.sin(theta * petals + rot * 2.2) * (5 + energy * 24) * depth +
              bin * 20 * depth;
            const rr = Math.max(4, radBase + wave);
            const px = cx + Math.cos(theta + rot) * rr * 1.45;
            const py = cy + Math.sin(theta + rot) * rr * 0.78;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }

        // Swirling Neon Wind-Stream Particles accelerating outward with breath
        particles.forEach((pt) => {
          pt.radius += pt.speed * (0.45 + energy * 3.8);
          pt.angle += 0.015 + energy * 0.055;
          if (pt.radius > 1) {
            pt.radius = 0.04;
            pt.angle = Math.random() * Math.PI * 2;
          }
          const px = cx + Math.cos(pt.angle) * pt.radius * w * 0.48;
          const py = cy + Math.sin(pt.angle) * pt.radius * h * 0.48;
          const col = palette[pt.hueShift % palette.length];
          ctx.fillStyle = col;
          ctx.globalAlpha = Math.sin(pt.radius * Math.PI) * (isBlowing ? 0.85 : 0.25);
          ctx.shadowColor = col;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(px, py, pt.size * (0.7 + energy * 0.9), 0, Math.PI * 2);
          ctx.fill();
        });

        ctx.restore();
      }

      // 3. Dual-Trace Luminous Phosphor Oscilloscope across center
      if (analyser) {
        const slice = w / (timeData.length - 1);
        ctx.save();
        ctx.strokeStyle = preset.color;
        ctx.lineWidth = isBlowing ? 4 : 2;
        ctx.globalAlpha = isBlowing ? 0.72 : 0.4;
        ctx.shadowColor = preset.color;
        ctx.shadowBlur = isBlowing ? 18 : 10;
        ctx.beginPath();
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          const y = h * 0.5 + v * h * 0.42;
          if (i === 0) ctx.moveTo(0, y);
          else ctx.lineTo(i * slice, y);
        }
        ctx.stroke();

        // Hot white filament core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.3;
        ctx.globalAlpha = isBlowing ? 0.85 : 0.35;
        ctx.shadowBlur = 6;
        ctx.stroke();
        ctx.restore();
      }

      // 4. Analog CRT Static Fuzz & Slow Rolling Hum Bar
      if (!reducedMotion) {
        ctx.save();
        const humY = ((timeMs * 0.036) % (h + 40)) - 20;
        const humGrad = ctx.createLinearGradient(0, humY - 12, 0, humY + 12);
        humGrad.addColorStop(0, 'rgba(255,255,255,0)');
        humGrad.addColorStop(0.5, 'rgba(186,230,253,0.07)');
        humGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = humGrad;
        ctx.fillRect(0, humY - 12, w, 24);

        const fuzz = 24 + Math.floor(energy * 26);
        ctx.fillStyle = '#e0f2fe';
        for (let i = 0; i < fuzz; i++) {
          ctx.globalAlpha = 0.03 + Math.random() * 0.07;
          ctx.fillRect(Math.random() * w, Math.random() * h, Math.random() < 0.2 ? 4 : 1.2, 1);
        }
        ctx.restore();
      }

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [isOpen, preset.color]);

  // Computer keyboard support (A-K keys hold ocarina notes; Space blows synthetic air)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        breathEngine.setManualAirHeld(true);
        return;
      }
      const idx = KEY_BINDINGS.indexOf(e.key.toLowerCase());
      if (idx !== -1 && notes[idx]) {
        setHeldKeyIdx(idx);
        breathEngine.noteOn(notes[idx].midi);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        breathEngine.setManualAirHeld(false);
        return;
      }
      const idx = KEY_BINDINGS.indexOf(e.key.toLowerCase());
      if (idx !== -1 && notes[idx]) {
        breathEngine.noteOff(notes[idx].midi);
        setHeldKeyIdx((prev) => (prev === idx ? null : prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isOpen, notes, onClose]);

  const handleToggleMic = useCallback(async () => {
    setMicError(null);
    if (micEnabled) {
      breathEngine.disableMicBreath();
      setMicEnabled(false);
    } else {
      const res = await breathEngine.enableMicBreath();
      if (res.ok) {
        setMicEnabled(true);
      } else {
        setMicEnabled(false);
        setMicError(res.error ?? 'Could not access microphone.');
        setTouchAir(true);
      }
    }
  }, [micEnabled]);

  const handleKeyDown = (idx: number, midi: number, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeldKeyIdx(idx);
    breathEngine.noteOn(midi);
  };

  const handleKeyUp = (idx: number, midi: number, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    breathEngine.noteOff(midi);
    setHeldKeyIdx((prev) => (prev === idx ? null : prev));
  };

  const handleCaptureToSampler = () => {
    if (isCapturing) {
      breathEngine.stopCaptureToSampler();
      return;
    }
    setCaptureNotice(null);
    setIsCapturing(true);
    setCapturePct(0);
    breathEngine.startCaptureToSampler(
      2500,
      (pct) => setCapturePct(pct),
      (res) => {
        setIsCapturing(false);
        setCapturePct(0);
        setCaptureNotice(`Loaded "${preset.name}" into Sampler Arp!`);
        onCapturedToSampler({ ...res, presetName: preset.name });
      },
      (msg) => {
        setIsCapturing(false);
        setCapturePct(0);
        setCaptureNotice(msg);
      }
    );
  };

  if (!isOpen) return null;

  const isSounding = heldKeyIdx !== null && breathPressure > 0.02;
  const breathZoneLabel =
    breathPressure > 0.72
      ? 'OVERBLOW'
      : breathPressure > 0.34
        ? 'STEADY'
        : breathPressure > 0.04
          ? 'WHISPER'
          : 'IDLE';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="BaDaM Breath Virtual Ocarina Synthesizer"
      className="fixed inset-0 z-50 bg-black/86 backdrop-blur-md flex items-start sm:items-center justify-center px-2 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-y-auto"
    >
      {/* Retro-Cyberpunk Polished Brushed Metal Ocarina Chassis */}
      <div className="chrome-chassis-silver relative w-full max-w-[820px] rounded-[22px] sm:rounded-[26px] border border-slate-300/65 p-2.5 sm:p-4 flex flex-col gap-2.5 sm:gap-3 my-0 sm:my-auto">
        {/* Corner Machined Hex Bolts */}
        <span aria-hidden="true" className="hex-screw hidden sm:inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-black/80 absolute top-2.5 left-2.5">
          <span className="w-1.5 h-[1.5px] bg-black/75 rotate-45 block" />
        </span>
        <span aria-hidden="true" className="hex-screw hidden sm:inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-black/80 absolute top-2.5 right-2.5">
          <span className="w-1.5 h-[1.5px] bg-black/75 rotate-45 block" />
        </span>

        {/* Top Chrome Bezel: Blowing Robot Logo + BaDaM Breath Branding + Close */}
        <div className="chrome-bezel rounded-xl sm:rounded-2xl p-2 sm:p-3 border border-slate-300/45 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Blowing Robot Chrome Badge */}
            <div
              className="relative w-12 h-12 sm:w-15 sm:h-15 rounded-xl overflow-hidden border-2 shrink-0 bg-zinc-950 transition-shadow duration-150"
              style={{
                borderColor: isSounding ? preset.color : 'rgba(148, 163, 184, 0.55)',
                boxShadow: isSounding ? `0 0 22px ${preset.color}` : 'inset 0 2px 6px rgba(0,0,0,0.85)',
              }}
            >
              {!logoError ? (
                <img
                  src={BREATH_LOGO_URL}
                  alt="BaDaM Breath chrome robot blowing glowing wind stream into futuristic ocarina"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-cover scale-[1.12]"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-sky-900 via-zinc-900 to-red-900 flex items-center justify-center">
                  <Wind className="w-6 h-6 text-sky-300" />
                </div>
              )}
            </div>

            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-3xl font-extrabold tracking-[0.08em] text-white leading-none whitespace-nowrap drop-shadow-[0_1px_6px_rgba(56,189,248,0.45)]">
                BaDaM <span style={{ color: preset.color }}>BREATH</span>
              </h2>
              <p className="mt-0.5 font-mono text-[9px] sm:text-[11px] text-slate-300 truncate">
                Virtual Breath Ocarina <span aria-hidden="true">·</span> {scale.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleMainLoop}
              className={`mech-btn min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border font-mono text-[10px] sm:text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isMainLoopPlaying
                  ? 'border-red-400/80 text-red-300'
                  : 'border-slate-500/60 text-slate-200 hover:border-slate-300'
              }`}
              title="Play or pause main BaDaM Dragon backing loop while soloing"
            >
              {isMainLoopPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current text-red-400" />}
              <span>Loop</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close BaDaM Breath"
              className="mech-btn min-h-[40px] min-w-[40px] rounded-xl border border-slate-400/50 hover:border-white text-slate-100 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cyber Cyan Hazard Accent Strip */}
        <div className="cyber-hazard-cyan h-1.5 w-full rounded-full opacity-80" aria-hidden="true" />

        {/* Dedicated Trippy CRT Visualizer Screen + Mic & Air Controls */}
        <div className="grid grid-cols-1 md:grid-cols-[1.3fr_1fr] gap-2.5">
          {/* Glowing Curved CRT Breath Visualizer & Airflow Meter */}
          <div
            className="crt-housing crt-flicker relative rounded-2xl p-2.5 border flex flex-col gap-1.5 overflow-hidden"
            style={{
              borderColor: isSounding ? preset.color : 'rgba(100, 116, 139, 0.55)',
              boxShadow: isSounding
                ? `inset 0 0 32px rgba(0,0,0,0.96), 0 0 22px ${preset.color}66`
                : 'inset 0 0 32px rgba(0,0,0,0.96)',
            }}
          >
            <div className="relative z-10 flex items-center justify-between font-mono text-[10px] sm:text-[11px]">
              <span className="uppercase font-bold" style={{ color: preset.color, textShadow: `0 0 10px ${preset.color}` }}>
                {heldKeyIdx !== null ? `NOTE ${notes[heldKeyIdx]?.label}` : 'HOLD KEY + BLOW MIC'}
              </span>
              <span className="tabular-nums text-slate-200">
                {breathZoneLabel} · {Math.round(breathPressure * 100).toString().padStart(3, '0')}%
              </span>
            </div>

            {/* Large Trippy Breath-Reactive Kaleidoscope & Scope CRT Screen */}
            <div className="relative z-10 h-28 sm:h-36 w-full rounded-xl overflow-hidden border border-zinc-800/90">
              <canvas ref={scopeCanvasRef} className="absolute inset-0 block w-full h-full" />
              <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-70" />
              <div className="crt-glass-glare pointer-events-none absolute inset-0" />
            </div>

            {/* Segmented Glowing Breath Pressure Meter */}
            <div className="relative z-10 grid grid-cols-16 gap-0.5 sm:gap-1">
              {Array.from({ length: 16 }, (_, i) => {
                const thresh = (i + 1) / 16;
                const lit = breathPressure >= thresh - 0.04;
                const barColor = i > 12 ? '#ef4444' : i > 8 ? '#f59e0b' : preset.color;
                return (
                  <div
                    key={i}
                    className="h-1.5 sm:h-2 rounded-[1px] transition-all duration-75"
                    style={{
                      backgroundColor: lit ? barColor : 'rgba(148, 163, 184, 0.14)',
                      boxShadow: lit ? `0 0 10px ${barColor}` : 'none',
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Mic Breath Arm, Sensitivity & Touch-Air Controls */}
          <div className="recessed-bay rounded-2xl p-2.5 sm:p-3 border border-slate-600/50 flex flex-col justify-between gap-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleToggleMic}
                className={`min-h-[42px] px-2.5 py-1.5 rounded-xl font-display text-sm font-bold tracking-[0.1em] uppercase inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  micEnabled
                    ? 'bg-sky-500 text-zinc-950 shadow-[0_0_18px_rgba(56,189,248,0.65)]'
                    : 'mech-btn border border-sky-400/60 text-sky-200 hover:border-sky-300'
                }`}
              >
                {micEnabled ? <Mic className="w-4 h-4 shrink-0" /> : <MicOff className="w-4 h-4 shrink-0" />}
                <span>{micEnabled ? 'Mic Armed' : 'Arm Mic'}</span>
              </button>

              <button
                type="button"
                onClick={() => setTouchAir((v) => !v)}
                className={`min-h-[42px] px-2.5 py-1.5 rounded-xl font-display text-sm font-bold tracking-[0.1em] uppercase inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  touchAir
                    ? 'bg-amber-400 text-zinc-950 shadow-[0_0_16px_rgba(251,191,36,0.55)]'
                    : 'mech-btn border border-slate-500/60 text-slate-200 hover:border-slate-300'
                }`}
                title="Play notes by touch alone without blowing into mic"
              >
                <Wind className="w-4 h-4 shrink-0" />
                <span>{touchAir ? 'Touch-Air On' : 'Touch-Air'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="breath-sens" className="font-mono text-[10px] uppercase text-slate-300 whitespace-nowrap">
                Mic Gain
              </label>
              <input
                id="breath-sens"
                type="range"
                min={0.15}
                max={1}
                step={0.01}
                value={sensitivity}
                onChange={(e) => setSensitivity(parseFloat(e.target.value))}
                className="flex-1 accent-sky-400 cursor-pointer"
              />
              <span className="font-mono text-[10px] tabular-nums text-slate-200 w-8 text-right">
                {Math.round(sensitivity * 100)}%
              </span>
            </div>

            {micError ? (
              <p className="font-mono text-[10px] text-amber-300 leading-snug">{micError}</p>
            ) : (
              <p className="font-mono text-[10px] text-slate-400 leading-snug">
                {micEnabled
                  ? 'Blow softly for whispers, blow hard for loud overblow!'
                  : 'Tap Arm Mic to blow dynamically, or toggle Touch-Air.'}
              </p>
            )}
          </div>
        </div>

        {/* 12 Retro-Futuristic Synth Presets Selector */}
        <div className="recessed-bay rounded-2xl p-2 sm:p-2.5 border border-slate-600/50 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setPresetIdx((i) => (i - 1 + BREATH_PRESETS.length) % BREATH_PRESETS.length)}
                aria-label="Previous Breath preset"
                className="mech-btn w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-slate-500/60 flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-mono text-[9px] sm:text-[10px] text-slate-400">
                  <span style={{ color: preset.color }} className="font-bold">
                    PATCH {(presetIdx + 1).toString().padStart(2, '0')}/{BREATH_PRESETS.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{preset.tag}</span>
                </div>
                <div className="font-display text-base sm:text-lg font-extrabold tracking-wide text-white truncate leading-tight">
                  {preset.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPresetIdx((i) => (i + 1) % BREATH_PRESETS.length)}
                aria-label="Next Breath preset"
                className="mech-btn w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-slate-500/60 flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Octave Switcher */}
            <div className="flex items-center gap-1 shrink-0">
              {([-1, 0, 1] as const).map((oct) => (
                <button
                  key={oct}
                  type="button"
                  onClick={() => setOctaveOffset(oct)}
                  className={`px-2 py-1 rounded-lg font-mono text-[9px] sm:text-[10px] font-bold cursor-pointer transition-colors ${
                    octaveOffset === oct
                      ? 'bg-slate-100 text-zinc-950'
                      : 'bg-zinc-900 text-slate-400 border border-zinc-700 hover:text-white'
                  }`}
                >
                  {oct === 0 ? '0' : oct > 0 ? '+1' : '-1'}
                </button>
              ))}
            </div>
          </div>

          {/* 12 One-Tap Preset Chips Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1">
            {BREATH_PRESETS.map((p, i) => {
              const active = i === presetIdx;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetIdx(i)}
                  className={`px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-lg font-mono text-[9px] sm:text-[10px] text-left truncate transition-all cursor-pointer border ${
                    active
                      ? 'bg-zinc-900 text-white font-semibold'
                      : 'bg-black/45 text-slate-400 border-zinc-800 hover:text-slate-100 hover:border-zinc-600'
                  }`}
                  style={
                    active
                      ? { borderColor: p.color, boxShadow: `0 0 12px ${p.color}44` }
                      : undefined
                  }
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* ===================================================================
            8 HEAVY MILLED CHROME OCARINA KEYS (Ultra-Low-Latency Touch Deck)
           =================================================================== */}
        <div className="chrome-bezel rounded-2xl p-2.5 sm:p-3 border border-slate-300/45 flex flex-col gap-2">
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
            {notes.map((n) => {
              const pressed = heldKeyIdx === n.idx;
              const glowing = pressed && breathPressure > 0.02;
              return (
                <button
                  key={n.idx}
                  type="button"
                  onPointerDown={(e) => handleKeyDown(n.idx, n.midi, e)}
                  onPointerUp={(e) => handleKeyUp(n.idx, n.midi, e)}
                  onPointerCancel={(e) => handleKeyUp(n.idx, n.midi, e)}
                  style={{ '--key-glow': preset.color } as React.CSSProperties}
                  className={`relative min-h-[68px] sm:min-h-[86px] rounded-xl sm:rounded-2xl border select-none touch-none flex flex-col items-center justify-between p-2 transition-transform duration-75 cursor-pointer ${
                    pressed
                      ? 'ocarina-key-pressed border-white/80'
                      : 'ocarina-key border-slate-300/50 hover:border-slate-200'
                  }`}
                >
                  {/* Top Ocarina Finger-Hole Illuminated Ring */}
                  <span
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border transition-all duration-75"
                    style={{
                      backgroundColor: glowing ? '#ffffff' : pressed ? preset.color : '#0c1015',
                      borderColor: pressed ? '#ffffff' : 'rgba(226,232,240,0.45)',
                      boxShadow: glowing
                        ? `0 0 16px ${preset.color}, 0 0 6px #ffffff`
                        : pressed
                          ? `0 0 10px ${preset.color}`
                          : 'inset 0 2px 4px rgba(0,0,0,0.9)',
                    }}
                  />

                  <span
                    className="font-display text-lg sm:text-2xl font-extrabold tracking-wider leading-none"
                    style={{
                      color: pressed ? '#ffffff' : '#f1f5f9',
                      textShadow: glowing ? `0 0 14px ${preset.color}` : '0 1px 2px rgba(0,0,0,0.8)',
                    }}
                  >
                    {n.label}
                  </span>

                  <span className="font-mono text-[8px] sm:text-[9px] text-slate-300/80 uppercase">
                    Key {n.keyHint}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom Bar: Hold-to-Blow Thumb Pad + Capture to BaDaM Dragon Sampler */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-1.5 sm:gap-2 pt-0.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                breathEngine.setManualAirHeld(true);
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                breathEngine.setManualAirHeld(false);
              }}
              onPointerCancel={() => breathEngine.setManualAirHeld(false)}
              className="mech-btn min-h-[44px] px-3 py-2 rounded-xl border border-sky-400/50 hover:border-sky-300 text-sky-200 font-display text-sm font-bold tracking-[0.12em] uppercase inline-flex items-center justify-center gap-2 select-none touch-none cursor-pointer"
            >
              <Wind className="w-4 h-4" />
              <span>Hold To Blow Air (or Mic)</span>
            </button>

            <button
              type="button"
              onClick={handleCaptureToSampler}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl font-display text-sm font-bold tracking-[0.12em] uppercase inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                isCapturing
                  ? 'bg-red-600 text-white shadow-[0_0_20px_rgba(239,68,68,0.65)]'
                  : 'mech-btn border border-red-400/60 hover:border-red-300 text-zinc-100'
              }`}
              title="Record your BaDaM Breath note directly into the Layer 4 Sampler Arp"
            >
              <Disc className={`w-4 h-4 ${isCapturing ? 'animate-spin' : 'text-red-400'}`} />
              <span>
                {isCapturing ? `Sampling ${Math.round(capturePct * 100)}%` : 'Sample to X-Y Pad'}
              </span>
            </button>
          </div>

          {captureNotice && (
            <p className="font-mono text-[10px] sm:text-[11px] text-emerald-300 text-center">{captureNotice}</p>
          )}
        </div>
      </div>
    </div>
  );
};
