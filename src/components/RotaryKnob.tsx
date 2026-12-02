import React, { useRef } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number; // 0..1
  defaultValue: number;
  displayValue: string;
  accentColor?: string;
  size?: 'sm' | 'md';
  onChange: (next: number) => void;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  defaultValue,
  displayValue,
  accentColor = '#ef4444',
  size = 'md',
  onChange,
}) => {
  const dragStartRef = useRef<{ y: number; startVal: number } | null>(null);

  const clamped = Math.max(0, Math.min(1, value));
  // Sweep from -135deg to +135deg (270deg total travel)
  const angleDeg = -135 + clamped * 270;

  const dim = size === 'sm' ? 48 : 56;
  const r = size === 'sm' ? 20 : 23;
  const cx = dim / 2;
  const cy = dim / 2;
  const circumference = 2 * Math.PI * r;
  const arcSpan = circumference * 0.75; // 270 degrees
  const activeLength = arcSpan * clamped;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { y: e.clientY, startVal: clamped };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    e.preventDefault();
    const dy = dragStartRef.current.y - e.clientY;
    const sensitivity = e.shiftKey ? 360 : 150;
    const next = Math.max(0, Math.min(1, dragStartRef.current.startVal + dy / sensitivity));
    onChange(next);
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = -Math.sign(e.deltaY) * 0.035;
    onChange(Math.max(0, Math.min(1, clamped + delta)));
  };

  const handleDoubleClick = () => {
    onChange(defaultValue);
  };

  return (
    <div className="flex flex-col items-center select-none">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped * 100)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(Math.min(1, clamped + 0.05));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(Math.max(0, clamped - 0.05));
          }
        }}
        title={`${label} (drag up/down, double-click to reset)`}
        className="relative flex items-center justify-center cursor-ns-resize touch-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        style={{ width: dim + 8, height: dim + 8 }}
      >
        {/* Illuminated Precision Arc Track */}
        <svg
          width={dim + 8}
          height={dim + 8}
          viewBox={`0 0 ${dim} ${dim}`}
          className="pointer-events-none absolute inset-0"
        >
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="rgba(255, 255, 255, 0.1)"
            strokeWidth="2.5"
            strokeDasharray={`${arcSpan} ${circumference}`}
            strokeLinecap="round"
            transform={`rotate(135 ${cx} ${cy})`}
          />
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={accentColor}
            strokeWidth="2.5"
            strokeDasharray={`${activeLength} ${circumference}`}
            strokeLinecap="round"
            transform={`rotate(135 ${cx} ${cy})`}
            style={{ filter: `drop-shadow(0 0 4px ${accentColor})` }}
          />
        </svg>

        {/* Knurled Cast Metal Outer Collar & Cap */}
        <div
          className="knurled-knob relative rounded-full flex items-center justify-center transition-transform duration-75"
          style={{
            width: dim - 12,
            height: dim - 12,
            transform: `rotate(${angleDeg}deg)`,
          }}
        >
          <div className="knob-cap w-[76%] h-[76%] rounded-full relative flex items-start justify-center pt-1">
            <span
              className="block w-[2.5px] h-2.5 rounded-full"
              style={{
                backgroundColor: accentColor,
                boxShadow: `0 0 6px ${accentColor}`,
              }}
            />
          </div>
        </div>
      </div>

      <span className="mt-1 font-display text-[11px] font-bold tracking-[0.12em] uppercase text-zinc-300 leading-none whitespace-nowrap">
        {label}
      </span>
      <span className="mt-0.5 font-mono text-[10px] tabular-nums text-zinc-400 leading-none whitespace-nowrap">
        {displayValue}
      </span>
    </div>
  );
};
