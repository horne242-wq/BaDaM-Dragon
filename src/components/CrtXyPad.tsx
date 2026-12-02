import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/BadamAudioEngine';
import { LAYER_PRESETS } from '../audio/presets';
import { LayerId, LayerState } from '../audio/types';

interface CrtXyPadProps {
  layers: Record<LayerId, LayerState>;
  activeLayer: LayerId;
  currentStep: number;
  isPlaying: boolean;
  audioLocked?: boolean;
  onPointerStart: (layerId: LayerId, x: number, y: number) => void;
  onPointerMove: (layerId: LayerId, x: number, y: number) => void;
  onPointerEnd: (layerId: LayerId) => void;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
  color: string;
}

interface PulseRing {
  x: number;
  y: number;
  age: number;
  color: string;
}

const AXIS_LABELS: Record<LayerId, { x: string; y: string }> = {
  drums: { x: 'X · BREAK / FILL', y: 'Y · GRIT / HATS' },
  bass: { x: 'X · SCALE PITCH', y: 'Y · ACID FILTER' },
  melody: { x: 'X · ARP ROOT', y: 'Y · SHIMMER / CUT' },
  sampler: { x: 'X · SAMPLE PITCH', y: 'Y · FORMANT / GATE' },
};

const LAYER_ORDER: LayerId[] = ['drums', 'bass', 'melody', 'sampler'];

export const CrtXyPad: React.FC<CrtXyPadProps> = ({
  layers,
  activeLayer,
  currentStep,
  isPlaying,
  audioLocked = false,
  onPointerStart,
  onPointerMove,
  onPointerEnd,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDownRef = useRef(false);
  const trailRef = useRef<TrailPoint[]>([]);
  const pulsesRef = useRef<PulseRing[]>([]);
  const lastStepRef = useRef<number>(-1);

  // Keep latest props in refs so the 60fps CRT renderer never restarts
  const stateRef = useRef({ layers, activeLayer, currentStep, isPlaying });
  stateRef.current = { layers, activeLayer, currentStep, isPlaying };

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    audioEngine.unlockAudio();
    isDownRef.current = true;
    const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
    const col = stateRef.current.layers[stateRef.current.activeLayer].color;
    trailRef.current.push({ x, y, age: 0, color: col });
    pulsesRef.current.push({ x, y, age: 0, color: col });
    onPointerStart(stateRef.current.activeLayer, x, y);
  };

  useEffect(() => {
    const onWinMove = (e: PointerEvent) => {
      if (!isDownRef.current) return;
      const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
      const col = stateRef.current.layers[stateRef.current.activeLayer].color;
      trailRef.current.push({ x, y, age: 0, color: col });
      if (trailRef.current.length > 52) {
        trailRef.current.shift();
      }
      onPointerMove(stateRef.current.activeLayer, x, y);
    };

    const onWinUp = () => {
      if (!isDownRef.current) return;
      isDownRef.current = false;
      audioEngine.unlockAudio();
      onPointerEnd(stateRef.current.activeLayer);
    };

    window.addEventListener('pointermove', onWinMove, { passive: true });
    window.addEventListener('pointerup', onWinUp, { passive: true });
    window.addEventListener('pointercancel', onWinUp, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
    };
  }, [onPointerMove, onPointerEnd]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let rafId = 0;
    let lastW = 0;
    let lastH = 0;
    let lastDpr = 0;
    let smoothedBass = 0;
    let smoothedMid = 0;
    let smoothedHigh = 0;
    let vortexPhase = 0;
    let nextGlitchAt = 2400;
    let glitchUntil = 0;
    let glitchBandY = 0.5;
    let glitchShift = 0;

    const waveformBuf = new Uint8Array(128);
    const freqBuf = new Uint8Array(128);

    const render = (timeMs: number) => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (w !== lastW || h !== lastH || dpr !== lastDpr) {
        lastW = w;
        lastH = h;
        lastDpr = dpr;
        canvas.width = Math.max(1, Math.floor(w * dpr));
        canvas.height = Math.max(1, Math.floor(h * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const { layers: curLayers, activeLayer: curActive, currentStep: step, isPlaying: playing } = stateRef.current;
      const activeObj = curLayers[curActive];
      const activeColors = LAYER_ORDER.filter((id) => curLayers[id].active && !curLayers[id].muted).map(
        (id) => curLayers[id].color
      );
      if (activeColors.length === 0) activeColors.push(activeObj.color);

      // Extract live FFT energy bands for trippy visualizations
      const analyser = audioEngine.getAnalyser();
      let bass = 0;
      let mid = 0;
      let high = 0;
      if (analyser && playing) {
        analyser.getByteTimeDomainData(waveformBuf);
        analyser.getByteFrequencyData(freqBuf);
        for (let i = 0; i < 8; i++) bass += freqBuf[i];
        for (let i = 8; i < 28; i++) mid += freqBuf[i];
        for (let i = 28; i < 64; i++) high += freqBuf[i];
        bass = bass / (8 * 255);
        mid = mid / (20 * 255);
        high = high / (36 * 255);
      }
      smoothedBass = smoothedBass * 0.78 + bass * 0.22;
      smoothedMid = smoothedMid * 0.8 + mid * 0.2;
      smoothedHigh = smoothedHigh * 0.82 + high * 0.18;
      const totalEnergy = Math.min(1, smoothedBass * 0.55 + smoothedMid * 0.35 + smoothedHigh * 0.25);

      if (!reducedMotion) {
        vortexPhase += 0.012 + totalEnergy * 0.055 + (isDownRef.current ? 0.02 : 0);
      }

      // Trigger occasional subtle atmospheric CRT sync-jitter glitch
      if (!reducedMotion && timeMs > nextGlitchAt) {
        glitchUntil = timeMs + 55 + Math.random() * 85;
        glitchBandY = 0.15 + Math.random() * 0.7;
        glitchShift = (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random() * 2.8);
        nextGlitchAt = timeMs + 3400 + Math.random() * 5200;
      }
      const inGlitch = !reducedMotion && timeMs < glitchUntil;

      // Spawn beat-synced phosphor shockwave rings from active latched layers on downbeats
      if (playing && step !== lastStepRef.current) {
        lastStepRef.current = step;
        if (step % 4 === 0) {
          LAYER_ORDER.forEach((id) => {
            const l = curLayers[id];
            if (l.active && !l.muted) {
              pulsesRef.current.push({ x: l.x, y: l.y, age: 0, color: l.color });
            }
          });
          if (pulsesRef.current.length > 20) {
            pulsesRef.current.splice(0, pulsesRef.current.length - 20);
          }
        }
      }

      // 1. Deep CRT phosphor dark tube fill
      ctx.clearRect(0, 0, w, h);
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 6, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bgGrad.addColorStop(0, '#0f1c1e');
      bgGrad.addColorStop(0.55, '#060c0e');
      bgGrad.addColorStop(1, '#020405');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const activePx = activeObj.x * w;
      const activePy = (1 - activeObj.y) * h;

      // Ambient phosphor screen glow centered on active layer position
      ctx.save();
      const ambientRad = Math.max(w, h) * (isDownRef.current ? 0.72 : 0.52);
      const ambientGrad = ctx.createRadialGradient(activePx, activePy, 4, activePx, activePy, ambientRad);
      ambientGrad.addColorStop(0, activeObj.color);
      ambientGrad.addColorStop(0.35, activeObj.glowColor);
      ambientGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = isDownRef.current ? 0.34 : playing ? 0.2 + totalEnergy * 0.14 : 0.11;
      ctx.fillStyle = ambientGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // =====================================================================
      // 2. TRIPPY AUDIO-REACTIVE CYBERPUNK KALEIDOSCOPE & LISSAJOUS TUNNEL
      // =====================================================================
      if ((playing || isDownRef.current) && !reducedMotion) {
        const cx = w * 0.5 + (activePx - w * 0.5) * 0.36;
        const cy = h * 0.5 + (activePy - h * 0.5) * 0.36;
        const maxR = Math.min(w, h) * 0.62;
        const energyBoost = 0.28 + totalEnergy * 0.95;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 2a. Nested Warping Psychedelic Kaleidoscope Tunnel Rings
        const ringCount = 6;
        const petals = 5 + Math.floor(activeObj.x * 5); // 5..9 symmetry folds warped by X
        for (let rIdx = 0; rIdx < ringCount; rIdx++) {
          const depth = ((rIdx / ringCount) + (vortexPhase * 0.14)) % 1;
          const baseRadius = 14 + Math.pow(depth, 1.35) * maxR * (0.85 + smoothedBass * 0.55);
          const ringColor = activeColors[rIdx % activeColors.length];
          const rot = vortexPhase * (rIdx % 2 === 0 ? 1 : -0.85) + rIdx * 0.65;
          const alpha = Math.sin(depth * Math.PI) * (0.24 + totalEnergy * 0.42);

          ctx.strokeStyle = ringColor;
          ctx.globalAlpha = Math.max(0.04, Math.min(0.7, alpha));
          ctx.lineWidth = 1.2 + depth * 2.2;
          ctx.shadowColor = ringColor;
          ctx.shadowBlur = 14;

          ctx.beginPath();
          const segs = 56;
          for (let s = 0; s <= segs; s++) {
            const theta = (s / segs) * Math.PI * 2;
            const binIdx = (s + rIdx * 5) % 48;
            const fftVal = freqBuf[binIdx] / 255;
            const warp =
              Math.sin(theta * petals + rot * 2.1) * (8 + activeObj.y * 16 + smoothedMid * 22) * depth +
              fftVal * 26 * depth;
            const rad = Math.max(6, baseRadius + warp);
            const px = cx + Math.cos(theta + rot) * rad;
            const py = cy + Math.sin(theta + rot) * rad * 0.86;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }

        // 2b. Hypnotic Neon Lissajous Harmonic Ribbon (sweeps across CRT)
        const lissColor = activeColors[(activeColors.length - 1) % activeColors.length];
        const freqA = 2 + Math.floor(activeObj.x * 3);
        const freqB = 3 + Math.floor(activeObj.y * 3);
        ctx.strokeStyle = lissColor;
        ctx.globalAlpha = 0.2 + smoothedMid * 0.45 + (isDownRef.current ? 0.15 : 0);
        ctx.lineWidth = 1.8;
        ctx.shadowColor = lissColor;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        const stepsLiss = 110;
        const rx = w * (0.24 + smoothedBass * 0.14);
        const ry = h * (0.28 + smoothedHigh * 0.14);
        for (let i = 0; i <= stepsLiss; i++) {
          const t = (i / stepsLiss) * Math.PI * 2;
          const lx = cx + Math.sin(freqA * t + vortexPhase * 1.4) * rx;
          const ly = cy + Math.sin(freqB * t - vortexPhase * 0.9) * ry;
          if (i === 0) ctx.moveTo(lx, ly);
          else ctx.lineTo(lx, ly);
        }
        ctx.stroke();

        // 2c. Radial FFT Spectrum Spikes bursting around vortex center
        const rayCount = 28;
        for (let i = 0; i < rayCount; i++) {
          const bin = freqBuf[(i * 2) % 64] / 255;
          if (bin < 0.08) continue;
          const ang = (i / rayCount) * Math.PI * 2 + vortexPhase * 0.55;
          const innerR = 18 + smoothedBass * 18;
          const outerR = innerR + bin * maxR * 0.46 * energyBoost;
          const rayCol = activeColors[i % activeColors.length];
          ctx.strokeStyle = rayCol;
          ctx.globalAlpha = 0.18 + bin * 0.48;
          ctx.lineWidth = 1.5;
          ctx.shadowColor = rayCol;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
          ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
          ctx.stroke();
        }

        ctx.restore();
      }

      // 3. Luminous CRT Oscilloscope Graticule (8x8 subdivisions) + Proximity-Reactive Glowing Nodes
      const cols = 8;
      const rows = 8;
      ctx.lineWidth = 1;
      for (let i = 1; i < cols; i++) {
        const gx = (w / cols) * i;
        ctx.strokeStyle = i === cols / 2 ? 'rgba(186, 230, 253, 0.22)' : 'rgba(148, 163, 184, 0.09)';
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let j = 1; j < rows; j++) {
        const gy = (h / rows) * j;
        ctx.strokeStyle = j === rows / 2 ? 'rgba(186, 230, 253, 0.22)' : 'rgba(148, 163, 184, 0.09)';
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Proximity-lit phosphor grid intersections that illuminate around the fingertip
      ctx.save();
      for (let i = 1; i < cols; i++) {
        for (let j = 1; j < rows; j++) {
          const gx = (w / cols) * i;
          const gy = (h / rows) * j;
          const dist = Math.hypot(gx - activePx, gy - activePy);
          const influence = Math.max(0, 1 - dist / (Math.min(w, h) * 0.45));
          if (influence > 0.05) {
            ctx.fillStyle = activeObj.color;
            ctx.globalAlpha = influence * (isDownRef.current ? 0.95 : 0.52);
            ctx.shadowColor = activeObj.color;
            ctx.shadowBlur = 12 * influence;
            ctx.beginPath();
            ctx.arc(gx, gy, 1.5 + influence * 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // 4. Expanding Beat & Touch Phosphor Shockwave Rings
      const pulses = pulsesRef.current;
      for (let i = pulses.length - 1; i >= 0; i--) {
        pulses[i].age += 0.032;
        if (pulses[i].age >= 1) {
          pulses.splice(i, 1);
        }
      }
      pulses.forEach((p) => {
        ctx.save();
        const radius = 16 + p.age * 118;
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = Math.max(0, (1 - p.age) * 0.68);
        ctx.lineWidth = Math.max(1, (1 - p.age) * 3.5);
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(p.x * w, (1 - p.y) * h, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // 5. Super-Glowing Dual-Trace Live Web Audio Oscilloscope (with subtle RGB chromatic ghost!)
      if (analyser && playing) {
        const sliceW = w / (waveformBuf.length - 1);
        const shiftX = inGlitch ? glitchShift : 0;

        ctx.save();
        // Faint cyan/red chromatic aberration ghost trace for authentic CRT gun convergence drift
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i < waveformBuf.length; i++) {
          const v = (waveformBuf[i] - 128) / 128;
          const wy = h * 0.5 + v * h * 0.32 - 1.5;
          if (i === 0) ctx.moveTo(shiftX + 2, wy);
          else ctx.lineTo(i * sliceW + shiftX + 2, wy);
        }
        ctx.stroke();

        // Wide phosphor bloom outer trace
        ctx.strokeStyle = activeObj.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 5;
        ctx.shadowColor = activeObj.color;
        ctx.shadowBlur = 22;
        ctx.beginPath();
        for (let i = 0; i < waveformBuf.length; i++) {
          const v = (waveformBuf[i] - 128) / 128;
          const wy = h * 0.5 + v * h * 0.32;
          if (i === 0) ctx.moveTo(shiftX, wy);
          else ctx.lineTo(i * sliceW + shiftX, wy);
        }
        ctx.stroke();

        // Hot white-core inner phosphor trace
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.78;
        ctx.lineWidth = 1.6;
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.restore();
      } else {
        // Luminous standby CRT phosphor hum beam
        ctx.save();
        ctx.strokeStyle = activeObj.color;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 2;
        ctx.shadowColor = activeObj.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 6) {
          const hum = Math.sin(x * 0.04 + timeMs * 0.005) * 1.8;
          if (x === 0) ctx.moveTo(x, h * 0.5 + hum);
          else ctx.lineTo(x, h * 0.5 + hum);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 6. Vivid Fingertip Phosphor Persistence Comet Trail
      const trail = trailRef.current;
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].age += 0.036;
        if (trail[i].age >= 1) {
          trail.splice(i, 1);
        }
      }
      if (trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          const life = Math.max(0, 1 - p1.age);

          ctx.strokeStyle = p1.color;
          ctx.globalAlpha = life * 0.85;
          ctx.lineWidth = Math.max(3, life * 22);
          ctx.shadowColor = p1.color;
          ctx.shadowBlur = 26;
          ctx.beginPath();
          ctx.moveTo(p0.x * w, (1 - p0.y) * h);
          ctx.lineTo(p1.x * w, (1 - p1.y) * h);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = life * 0.72;
          ctx.lineWidth = Math.max(1, life * 5);
          ctx.shadowBlur = 10;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 7. Render All Glowing Layer Phosphor Reticles
      const beatPulse = playing && step % 4 === 0 ? 1 : playing && step % 2 === 0 ? 0.5 : 0.18;

      LAYER_ORDER.forEach((id) => {
        const layer = curLayers[id];
        const isCurrent = id === curActive;
        const isLit = layer.active && !layer.muted;
        if (!isLit && !isCurrent) return;

        const px = layer.x * w;
        const py = (1 - layer.y) * h;

        ctx.save();
        const bloomRadius = isCurrent && isDownRef.current ? 165 : isCurrent ? 105 + beatPulse * 24 : 58 + beatPulse * 16;
        const glow = ctx.createRadialGradient(px, py, 2, px, py, bloomRadius);
        glow.addColorStop(0, '#ffffff');
        glow.addColorStop(0.14, layer.color);
        glow.addColorStop(0.42, layer.glowColor);
        glow.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.globalAlpha = isCurrent && isDownRef.current ? 0.92 : isLit ? 0.54 : 0.26;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, bloomRadius, 0, Math.PI * 2);
        ctx.fill();

        if (isCurrent) {
          ctx.globalAlpha = isDownRef.current ? 0.85 : isLit ? 0.45 : 0.25;
          ctx.strokeStyle = layer.color;
          ctx.lineWidth = isDownRef.current ? 1.5 : 1;
          ctx.shadowColor = layer.color;
          ctx.shadowBlur = 12;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(px, 0);
          ctx.lineTo(px, h);
          ctx.moveTo(0, py);
          ctx.lineTo(w, py);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.globalAlpha = isLit || (isCurrent && isDownRef.current) ? 1 : 0.65;
        ctx.strokeStyle = layer.color;
        ctx.lineWidth = isCurrent ? 2.6 : 1.8;
        ctx.shadowColor = layer.color;
        ctx.shadowBlur = isCurrent ? 24 : 14;
        const ringR = isCurrent ? (isDownRef.current ? 28 : 20 + beatPulse * 5) : 13 + beatPulse * 3.5;
        ctx.beginPath();
        ctx.arc(px, py, ringR, 0, Math.PI * 2);
        ctx.stroke();

        if (isCurrent && isDownRef.current) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, py, ringR * 0.55, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(px, py, isCurrent ? 5.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowColor = layer.color;
        ctx.shadowBlur = 10;
        ctx.font = '700 10px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#ffffff';
        const labelText = layer.shortLabel.toUpperCase();
        const tx = px + ringR + 8 > w - 58 ? px - ringR - 52 : px + ringR + 8;
        const ty = py - 6 < 16 ? py + 16 : py - 6;
        ctx.fillText(labelText, tx, ty);
        ctx.restore();
      });

      // =====================================================================
      // 8. AUTHENTIC ANALOG CRT ATMOSPHERE: FUZZ SNOW, HUM BAR & SYNC GLITCH
      // =====================================================================
      if (!reducedMotion) {
        ctx.save();
        // 8a. Slow rolling horizontal CRT power-hum scan bar
        const humY = ((timeMs * 0.042) % (h + 80)) - 40;
        const humGrad = ctx.createLinearGradient(0, humY - 22, 0, humY + 22);
        humGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        humGrad.addColorStop(0.5, 'rgba(200, 240, 255, 0.055)');
        humGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = humGrad;
        ctx.fillRect(0, humY - 22, w, 44);

        // 8b. Procedural analog CRT static fuzz & phosphor snow speckles
        const fuzzCount = Math.floor(42 + smoothedBass * 40 + (inGlitch ? 55 : 0));
        ctx.fillStyle = '#e2f8ff';
        for (let f = 0; f < fuzzCount; f++) {
          const fx = Math.random() * w;
          const fy = Math.random() * h;
          const fw = Math.random() < 0.2 ? 3 + Math.random() * 8 : 1.3;
          ctx.globalAlpha = 0.03 + Math.random() * (inGlitch ? 0.14 : 0.065);
          ctx.fillRect(fx, fy, fw, 1);
        }

        // 8c. Rare micro horizontal scan-sync tear band
        if (inGlitch) {
          const by = glitchBandY * h;
          ctx.fillStyle = activeObj.color;
          ctx.globalAlpha = 0.12;
          ctx.fillRect(0, by, w, 3);
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.16;
          ctx.fillRect(0, by + 4, w, 1);
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const currentLayerObj = layers[activeLayer];
  const presetName = LAYER_PRESETS[activeLayer][currentLayerObj.presetIndex]?.name ?? '';
  const anyActive = Object.values(layers).some((l) => l.active && !l.muted);

  return (
    <div className="relative flex flex-col w-full h-full">
      {/* Recessed Curved Glass CRT Touch Surface with Phosphor Spill & Subtle Flicker */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onTouchStart={() => audioEngine.unlockAudio()}
        onTouchEnd={() => audioEngine.unlockAudio()}
        onMouseDown={() => audioEngine.unlockAudio()}
        onMouseUp={() => audioEngine.unlockAudio()}
        onClick={() => audioEngine.unlockAudio()}
        role="application"
        aria-label={`BaDaM Dragon glowing X-Y touch pad controlling ${currentLayerObj.label}`}
        className="crt-housing crt-flicker relative flex-1 min-h-[225px] h-[238px] sm:h-[295px] lg:h-auto lg:min-h-[365px] w-full rounded-[18px] sm:rounded-[20px] overflow-hidden cursor-crosshair select-none touch-none border"
        style={{
          borderColor: currentLayerObj.glowColor,
          boxShadow: `inset 0 0 42px rgba(0,0,0,0.98), inset 0 0 26px ${currentLayerObj.glowColor.replace('0.75', '0.3')}, 0 0 24px ${currentLayerObj.glowColor.replace('0.75', '0.32')}`,
        }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />

        {/* Heavy Retro CRT Scanlines + RGB Shadow Mask & Convex Curved Glass Reflection */}
        <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-75" />
        <div className="crt-glass-glare pointer-events-none absolute inset-0" />

        {/* Top-Left & Top-Right CRT HUD Readout */}
        <div className="pointer-events-none absolute top-2 left-3 right-3 flex items-center justify-between gap-2 font-mono text-[10px] sm:text-[11px] tracking-wide">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="font-bold uppercase whitespace-nowrap"
              style={{ color: currentLayerObj.color, textShadow: `0 0 12px ${currentLayerObj.color}` }}
            >
              {currentLayerObj.shortLabel}
            </span>
            <span className="text-zinc-500" aria-hidden="true">/</span>
            <span className="text-zinc-100 truncate drop-shadow-[0_0_6px_rgba(255,255,255,0.3)]">{presetName}</span>
          </div>
          <div className="font-mono tabular-nums text-zinc-300 whitespace-nowrap shrink-0">
            X {Math.round(currentLayerObj.x * 100).toString().padStart(2, '0')} · Y{' '}
            {Math.round(currentLayerObj.y * 100).toString().padStart(2, '0')}
          </div>
        </div>

        {/* First-Touch Invitation when Stopped & Idle */}
        {!anyActive && !isPlaying && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
            <div className="text-center">
              <p
                className="font-display text-xl sm:text-2xl font-extrabold tracking-[0.2em] uppercase"
                style={{ color: currentLayerObj.color, textShadow: `0 0 22px ${currentLayerObj.color}` }}
              >
                Touch &amp; Drag CRT Pad
              </p>
              <p className="mt-1 font-mono text-[10px] sm:text-[11px] text-zinc-300">
                Ready · Press pad to launch synced loop
              </p>
            </div>
          </div>
        )}

        {/* iOS Safari Audio Wake Helper (only visible if browser briefly holds audio suspended mid-touch) */}
        {isPlaying && audioLocked && (
          <div className="pointer-events-none absolute inset-x-4 top-9 flex justify-center">
            <span className="px-2.5 py-1 rounded bg-black/80 border border-amber-400/70 font-mono text-[10px] text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.45)]">
              Tap CRT pad to unmute iOS audio
            </span>
          </div>
        )}

        {/* Bottom Axis Legend & Luminous 16-Step Phosphor Playhead */}
        <div className="pointer-events-none absolute bottom-1.5 sm:bottom-2 left-3 right-3 flex flex-col gap-1">
          <div className="flex items-center justify-between font-mono text-[9px] sm:text-[10px] tracking-wider text-zinc-300/85">
            <span>{AXIS_LABELS[activeLayer].x}</span>
            <span>{AXIS_LABELS[activeLayer].y}</span>
          </div>
          <div className="grid grid-cols-16 gap-0.5 sm:gap-1">
            {Array.from({ length: 16 }, (_, idx) => {
              const isHead = isPlaying && currentStep === idx;
              const isBeat = idx % 4 === 0;
              return (
                <div
                  key={idx}
                  className="h-1.5 sm:h-2 rounded-[1px] transition-opacity duration-75"
                  style={{
                    backgroundColor: isHead
                      ? '#ffffff'
                      : isBeat
                        ? currentLayerObj.glowColor.replace('0.75', '0.34')
                        : 'rgba(113, 113, 122, 0.24)',
                    boxShadow: isHead ? `0 0 14px ${currentLayerObj.color}, 0 0 6px #ffffff` : 'none',
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
