import React, { useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Dices,
  Disc,
  Download,
  Grid3X3,
  Layers,
  Mic,
  Sliders,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { BREATH_PRESETS } from '../audio/BreathSynthEngine';
import { LAYER_PRESETS } from '../audio/presets';

interface ManualModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenBreath?: () => void;
  onOpenArpSteps?: () => void;
}

interface TutorialStep {
  number: string;
  title: string;
  audience: string;
  accent: string;
  summary: string;
  actions: string[];
  proTip: string;
  ctaLabel?: string;
  ctaAction?: 'close' | 'breath' | 'arp';
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    number: '01',
    title: 'Touch & Drag the Glowing CRT X-Y Pad',
    audience: 'Beginner · Instant Jam',
    accent: '#ef4444',
    summary:
      'BaDaM Dragon starts stopped and silent so you stay in full control. The moment your finger touches the glowing CRT glass, the selected layer fires immediately in time.',
    actions: [
      'Drums (Layer 01) are selected by default — press and drag anywhere on the CRT screen to kick off an industrial beat loop.',
      'Slide left/right (X-axis) to morph breakbeat fills, double-kicks, and glitch ratchets.',
      'Slide up/down (Y-axis) to crank up hi-hat density, metallic percussion, and drive grit.',
      'Because Latch is ON by default, lifting your finger keeps your groove looping hands-free.',
    ],
    proTip:
      'Switch Latch to Hold when you want momentary stutter drops that cut out the instant you lift your finger off the CRT glass.',
    ctaLabel: 'Try on CRT Pad',
    ctaAction: 'close',
  },
  {
    number: '02',
    title: 'Stack Synth Bass & Melody in Exact Sync',
    audience: 'Beginner · 3-in-One Layering',
    accent: '#f59e0b',
    summary:
      'Every new layer you play locks automatically to the running 16-step master bar clock — no matter when your finger lands, your bass and melody stay razor-tight in time.',
    actions: [
      'While Drums are looping, tap pad 02 BASS and drag the CRT pad to add an acid synth bassline.',
      'Tap pad 03 MELODY and sweep across the screen to layer cutting cyberpunk arpeggios.',
      'Use the left/right preset arrows below the 4 pads to switch between 4 industrial/punk engines per layer (e.g. 303 Acid Saw, Reese Grind, Wire FM Bell).',
      'Tap ON/ADD or the speaker Mute button on any pad to drop layers in and out live.',
    ],
    proTip:
      'Drag X across Bass and Melody to transpose riffs live through the chosen musical scale — every note stays musically locked in key.',
    ctaLabel: 'Back to Deck',
    ctaAction: 'close',
  },
  {
    number: '03',
    title: 'Twist the Tactile Analog FX Knobs',
    audience: 'Beginner → Pro · Live Transitions',
    accent: '#f97316',
    summary:
      'The machined chrome rotary rack shapes the entire mix through an analog-modeled signal chain: Drive → Resonant Low-Pass Filter → Tape Dub Delay → Glue Limiter.',
    actions: [
      'Touch any knurled chrome knob and drag vertically up or down (hold Shift on desktop for fine micro-precision).',
      'Sweep Cutoff down with Reso raised for classic warehouse filter builds, then snap Cutoff open on beat 1.',
      'Dial Dly Time and Dly Fdbk for dark punk-dub echoes, or crank Drive for industrial saturation.',
      'Double-tap (or double-click) any knob to snap it instantly back to its factory sweet spot, or hit Zero FX Knobs.',
    ],
    proTip:
      'Use Tap BPM repeatedly to match a live drummer or DJ deck on stage, and nudge Swing up to 25–40% for gritty electro-punk groove.',
  },
  {
    number: '04',
    title: 'Sample Your Voice into Layer 04 Sampler Arp',
    audience: 'Creative · Custom Voice Arpeggio',
    accent: '#38bdf8',
    summary:
      'Turn any shout, beatbox, synth stab, or room noise into a chromatically pitched cyberpunk arpeggio played directly from the CRT X-Y pad.',
    actions: [
      'Tap pad 04 SAMPLER (on iPhone, this opens the Voice & Sound Sampler bay below the pads).',
      'Tap Record Voice (up to 3 seconds) and make a sound — BaDaM automatically trims leading silence and normalizes punch.',
      'Drag the CRT X-Y pad: X pitches your voice across the scale, while Y sweeps resonant formants and stutter gates.',
      'Cycle Sampler presets between Chromatic Chop, Cyber Stutter, Reverse Grit, and Acid Formant (or tap Dragon Vox to restore the factory robot vocal).',
    ],
    proTip:
      'Short, punchy syllables ("HEY!", "KSH!", or a metallic clink) make the cleanest high-speed 16th-note sampler arpeggios.',
  },
  {
    number: '05',
    title: 'Blow the BaDaM Breath Virtual Ocarina',
    audience: 'Signature Feature · Breath Control',
    accent: '#22d3ee',
    summary:
      'BaDaM Breath is a zero-allocation, ultra-low-latency breath synthesizer with 12 retro-futuristic patches that responds directly to how softly or hard you blow into your phone microphone.',
    actions: [
      'Tap the BaDaM Breath button in the top chrome bezel to open the brushed-metal ocarina chassis.',
      'Tap Arm Mic (allow microphone permission), hold any of the 8 milled chrome keys, and blow gently or hard into your smartphone mic.',
      'Blow softly for warm, delicate whispers; blow harder to drive full volume, bright filter sweeps, FM harmonic overblow, and wilder CRT vortex visuals.',
      'Tap Sample to X-Y Pad to record your live ocarina solo straight into Layer 04 Sampler Arp!',
    ],
    proTip:
      'No mic handy? Toggle Touch-Air On (or hold the bottom Blow Air bar / Spacebar on desktop) to play immediately with zero blowing.',
    ctaLabel: 'Open BaDaM Breath',
    ctaAction: 'breath',
  },
  {
    number: '06',
    title: 'Instant RANDOMISER, Pro Arp Steps & Save WAV',
    audience: 'Zero-Effort Jam → Pro Export',
    accent: '#10b981',
    summary:
      'Want an instant cyberpunk track? Hit RANDOMISER to generate a full 4-layer loop with randomized arpeggios, presets, and live Analog FX — or customize every step in Arp Steps and export a seamless 4-bar WAV.',
    actions: [
      'Tap RANDOMISER right above the CRT pad to generate fresh arpeggios, drum grooves, presets, scale, BPM, and live Drive/Filter/Delay FX across all 4 tracks instantly.',
      'Tap Save WAV at any time to render a seamless 4-bar Stereo 16-bit PCM WAV loop with all tracks, custom samples, and Analog FX baked in (plus one-tap Share on iPhone).',
      'Want full manual control? Tap Arp Steps to edit every 16th-note step, pitch degree, octave, accent, 303 acid slide, and drum hit.',
      'Switch Arp Mode between Custom, Up, Down, Up/Down, and Acid — or change the master Scale/Key anytime.',
    ],
    proTip:
      'Keep tapping RANDOMISER until a groove hooks you, tweak Cutoff/Delay or mute a layer, then hit Save WAV to drop your custom loop straight into GarageBand, Logic, or Ableton.',
    ctaLabel: 'Open Arp Steps',
    ctaAction: 'arp',
  },
];

export const ManualModal: React.FC<ManualModalProps> = ({
  isOpen,
  onClose,
  onOpenBreath,
  onOpenArpSteps,
}) => {
  const [tab, setTab] = useState<'tutorial' | 'manual'>('tutorial');
  const [stepIdx, setStepIdx] = useState(0);

  if (!isOpen) return null;

  const step = TUTORIAL_STEPS[stepIdx];

  const handleStepCta = () => {
    if (step.ctaAction === 'breath' && onOpenBreath) {
      onClose();
      onOpenBreath();
      return;
    }
    if (step.ctaAction === 'arp' && onOpenArpSteps) {
      onClose();
      onOpenArpSteps();
      return;
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="BaDaM Dragon Owner's Manual and Step-by-Step Tutorial"
      className="fixed inset-0 z-50 bg-black/88 backdrop-blur-md flex items-start sm:items-center justify-center px-2 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-y-auto"
    >
      <div className="chrome-chassis relative w-full max-w-[860px] rounded-[22px] sm:rounded-[26px] border border-slate-300/60 p-3 sm:p-4 flex flex-col gap-3 my-0 sm:my-auto max-h-[94dvh]">
        {/* Top Bezel Header */}
        <div className="chrome-bezel rounded-xl sm:rounded-2xl p-2.5 sm:p-3 border border-slate-300/40 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-zinc-950 border border-red-400/70 flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(239,68,68,0.3)]">
              <BookOpen className="w-5 h-5 text-red-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-[0.08em] text-white leading-none truncate">
                BaDaM <span className="text-red-500">MANUAL</span>
              </h2>
              <p className="mt-0.5 font-mono text-[9px] sm:text-[11px] text-slate-300 truncate">
                Shift Software Field Guide · Beginners &amp; Live Pros
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Manual"
            className="mech-btn min-h-[40px] min-w-[40px] rounded-xl border border-slate-400/50 hover:border-white text-slate-100 inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher Tabs: Step-by-Step Tutorial vs. Complete Reference Manual */}
        <div className="grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('tutorial')}
            className={`min-h-[42px] px-3 py-2 rounded-xl font-display text-sm sm:text-base font-bold tracking-[0.1em] uppercase inline-flex items-center justify-center gap-2 transition-all cursor-pointer border ${
              tab === 'tutorial'
                ? 'bg-red-600 border-red-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.45)]'
                : 'mech-btn border-slate-500/50 text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Step-by-Step Tutorial</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('manual')}
            className={`min-h-[42px] px-3 py-2 rounded-xl font-display text-sm sm:text-base font-bold tracking-[0.1em] uppercase inline-flex items-center justify-center gap-2 transition-all cursor-pointer border ${
              tab === 'manual'
                ? 'bg-sky-500 border-sky-300 text-zinc-950 shadow-[0_0_16px_rgba(56,189,248,0.45)]'
                : 'mech-btn border-slate-500/50 text-slate-300 hover:text-white'
            }`}
          >
            <Cpu className="w-4 h-4" />
            <span>Pro Reference Manual</span>
          </button>
        </div>

        {/* ===================================================================
            TAB 1: INTERACTIVE 6-STEP GUIDED TUTORIAL
           =================================================================== */}
        {tab === 'tutorial' ? (
          <div className="flex flex-col gap-3 overflow-y-auto pr-0.5">
            {/* Step Number Rail (01 - 06) */}
            <div className="grid grid-cols-6 gap-1.5">
              {TUTORIAL_STEPS.map((s, idx) => {
                const active = idx === stepIdx;
                return (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    className={`py-2 px-1 rounded-lg font-mono text-[10px] sm:text-xs font-bold transition-all cursor-pointer border ${
                      active
                        ? 'bg-zinc-900 text-white'
                        : 'bg-black/45 text-slate-400 border-zinc-800 hover:text-white hover:border-zinc-600'
                    }`}
                    style={
                      active
                        ? { borderColor: s.accent, boxShadow: `0 0 12px ${s.accent}55` }
                        : undefined
                    }
                  >
                    STEP {s.number}
                  </button>
                );
              })}
            </div>

            {/* Active Tutorial Card */}
            <div
              className="crt-housing relative rounded-2xl p-4 sm:p-5 border flex flex-col gap-3 overflow-hidden"
              style={{ borderColor: `${step.accent}99` }}
            >
              <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-35" />

              <div className="relative z-10 flex flex-wrap items-baseline justify-between gap-2">
                <span
                  className="font-mono text-[11px] font-bold uppercase tracking-widest"
                  style={{ color: step.accent }}
                >
                  Step {step.number} of 06 · {step.audience}
                </span>
              </div>

              <h3 className="relative z-10 font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-white leading-tight">
                {step.title}
              </h3>

              <p className="relative z-10 text-xs sm:text-sm text-slate-200 leading-relaxed">
                {step.summary}
              </p>

              <ol className="relative z-10 flex flex-col gap-2 mt-1">
                {step.actions.map((act, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 bg-black/50 border border-zinc-800/90 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-100 leading-snug"
                  >
                    <span
                      className="font-mono text-[11px] font-bold shrink-0 mt-0.5"
                      style={{ color: step.accent }}
                    >
                      0{i + 1}
                    </span>
                    <span>{act}</span>
                  </li>
                ))}
              </ol>

              {/* Pro Performance Tip */}
              <div className="relative z-10 rounded-xl bg-zinc-950/90 border border-amber-400/40 px-3.5 py-2.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  Pro Tip
                </span>
                <p className="mt-0.5 text-xs text-slate-200 leading-relaxed">{step.proTip}</p>
              </div>
            </div>

            {/* Bottom Step Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="mech-btn min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-500/60 text-slate-100 font-mono text-xs inline-flex items-center gap-1.5 disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>

              {step.ctaLabel && (
                <button
                  type="button"
                  onClick={handleStepCta}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-display text-sm font-extrabold tracking-[0.12em] uppercase cursor-pointer transition-colors"
                >
                  {step.ctaLabel}
                </button>
              )}

              {stepIdx < TUTORIAL_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-mono text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Next Step</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTab('manual')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-mono text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Read Full Manual</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          /* ===================================================================
             TAB 2: COMPLETE PRO REFERENCE INSTRUCTION MANUAL
             =================================================================== */
          <div className="flex flex-col gap-3 overflow-y-auto pr-1 text-xs sm:text-sm text-slate-200 leading-relaxed">
            {/* Section 1: CRT X-Y Pad Axis Matrix */}
            <section className="recessed-bay rounded-2xl p-3.5 border border-slate-700/70 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-red-400">
                <Layers className="w-4 h-4" />
                <h3 className="font-display text-base sm:text-lg font-extrabold tracking-wider uppercase text-white">
                  1. CRT X-Y Pad Modulation Matrix
                </h3>
              </div>
              <p className="text-xs text-slate-300">
                Each of the 4 synchronized layers maps horizontal (X) and vertical (Y) touch coordinates to dedicated live sound-shaping parameters:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="bg-black/55 border border-red-500/35 rounded-xl p-2.5">
                  <div className="text-red-400 font-bold uppercase">01 · Drums (Beat Loops)</div>
                  <div className="mt-1 text-slate-200">X: Syncopation, bar turnaround fills &amp; 32nd double-kick/hat ratchets</div>
                  <div className="text-slate-300">Y: Hi-hat density, open-hat decay, snare brightness &amp; kick distortion grit</div>
                </div>
                <div className="bg-black/55 border border-amber-500/35 rounded-xl p-2.5">
                  <div className="text-amber-400 font-bold uppercase">02 · Synth Bass</div>
                  <div className="mt-1 text-slate-200">X: Transposes bass arp live across scale degrees (0–7)</div>
                  <div className="text-slate-300">Y: Acid filter cutoff, resonance squelch &amp; high-Y octave blip accents</div>
                </div>
                <div className="bg-black/55 border border-emerald-500/35 rounded-xl p-2.5">
                  <div className="text-emerald-400 font-bold uppercase">03 · Melody Arp</div>
                  <div className="mt-1 text-slate-200">X: Shifts arpeggio root cleanly through the active scale</div>
                  <div className="text-slate-300">Y: Opens harmonic filter shimmer &amp; unlocks 1/32 cyberpunk upper-octave echoes</div>
                </div>
                <div className="bg-black/55 border border-sky-500/35 rounded-xl p-2.5">
                  <div className="text-sky-400 font-bold uppercase">04 · Sampler Arp</div>
                  <div className="mt-1 text-slate-200">X: Chromatic sample pitch shift (-7 to +7 semitones) &amp; slice offset</div>
                  <div className="text-slate-300">Y: Formant bandpass sweep, filter Q bite &amp; rhythmic stutter gate</div>
                </div>
              </div>
            </section>

            {/* Section 2: Analog Signal Chain & Knobs */}
            <section className="recessed-bay rounded-2xl p-3.5 border border-slate-700/70 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-amber-400">
                <Sliders className="w-4 h-4" />
                <h3 className="font-display text-base sm:text-lg font-extrabold tracking-wider uppercase text-white">
                  2. Analog FX Rack &amp; Master Signal Flow
                </h3>
              </div>
              <p className="font-mono text-[10px] sm:text-[11px] text-amber-300 bg-black/50 border border-zinc-800 rounded-lg px-2.5 py-1.5">
                4 Layer Buses → 2× Oversampled Analog Drive → Resonant Low-Pass Filter → Parallel Tape Dub Delay (3.4kHz LP) → Master Glue Limiter → CRT Visualizer
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-300">
                <li><strong className="text-white">Cutoff &amp; Reso:</strong> 120 Hz – 18.5 kHz exponential sweep with biting analog self-resonance.</li>
                <li><strong className="text-white">Drive:</strong> Warm diode waveshaper saturation that thickens 909 kicks and acid saws.</li>
                <li><strong className="text-white">Dly Time &amp; Fdbk:</strong> Tempo-aware dark analog tape echo with smooth pitch-glide trails.</li>
                <li><strong className="text-white">Tempo &amp; Swing:</strong> 80–180 BPM master clock (plus Tap BPM) with odd-16th analog groove swing.</li>
              </ul>
            </section>

            {/* Section 3: Advanced 16-Step Arpeggiator & Scales */}
            <section className="recessed-bay rounded-2xl p-3.5 border border-slate-700/70 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-emerald-400">
                <Grid3X3 className="w-4 h-4" />
                <h3 className="font-display text-base sm:text-lg font-extrabold tracking-wider uppercase text-white">
                  3. Pro 16-Step Arpeggiator &amp; Bar-Sync Architecture
                </h3>
              </div>
              <p className="text-xs text-slate-300">
                Open <strong className="text-white">Arp Steps</strong> to edit every 16th-note step in real time. All arp modes (<strong className="text-white">Custom</strong>, <strong className="text-white">Up</strong>, <strong className="text-white">Down</strong>, <strong className="text-white">Up/Down</strong>, <strong className="text-white">Acid</strong>) compute their ordinal position strictly relative to beat 1 of the 16-step bar, guaranteeing that newly engaged layers lock 100% in phase with existing grooves.
              </p>
              <p className="text-xs text-slate-300">
                <strong className="text-white">Built-in Industrial &amp; Punk Scales:</strong> E Phrygian Punk · D Dark Minor · C Industrial Tritone · F# Acid Dorian. Changing scale updates Bass, Melody, Sampler, and all 8 BaDaM Breath ocarina keys simultaneously.
              </p>
            </section>

            {/* Section 4: BaDaM Breath, RANDOMISER & WAV Export */}
            <section className="recessed-bay rounded-2xl p-3.5 border border-sky-500/40 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-sky-400">
                <Wind className="w-4 h-4" />
                <h3 className="font-display text-base sm:text-lg font-extrabold tracking-wider uppercase text-white">
                  4. BaDaM Breath Ocarina, RANDOMISER &amp; Stereo WAV Export
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                <div className="bg-black/45 rounded-xl p-2.5 border border-zinc-800">
                  <div className="font-semibold text-sky-300 inline-flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5" />
                    <span>Breath-Strength Expression</span>
                  </div>
                  <p className="mt-1">
                    Raw microphone audio is sampled every 8ms with echo/noise suppression disabled. Blow softly for hushed, warm notes; blow hard for full loudness, wide-open filter brightness, FM harmonic overblow, and louder wind chiff. Use <strong className="text-white">Sample to X-Y Pad</strong> to capture your solo into Layer 04.
                  </p>
                </div>
                <div className="bg-black/45 rounded-xl p-2.5 border border-zinc-800">
                  <div className="font-semibold text-amber-300 inline-flex items-center gap-1.5">
                    <Dices className="w-3.5 h-3.5" />
                    <span>RANDOMISER &amp; Save WAV</span>
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <p className="mt-1">
                    Hit <strong className="text-white">RANDOMISER</strong> to instantly generate fresh arpeggios, drum beats, presets, scale, tempo, and active Drive/Filter/Delay FX across all 4 layers. Tap <strong className="text-white">Save WAV</strong> to render a seamless 4-bar 44.1kHz Stereo 16-bit WAV file (with a 1-bar preroll so tape delay tails wrap cleanly on beat 1!).
                  </p>
                </div>
              </div>
              <p className="font-mono text-[10px] text-slate-400">
                Desktop shortcuts inside BaDaM Breath: Hold keys A–K for the 8 scale notes · Hold Spacebar to blow synthetic air · Esc to close.
              </p>
            </section>

            {/* Section 5: Complete Factory Sound Bank */}
            <section className="recessed-bay rounded-2xl p-3.5 border border-slate-700/70 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-red-400">
                <Disc className="w-4 h-4" />
                <h3 className="font-display text-base sm:text-lg font-extrabold tracking-wider uppercase text-white">
                  5. Factory Sound Presets ({16 + BREATH_PRESETS.length} Total Patches)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[10px]">
                {(['drums', 'bass', 'melody', 'sampler'] as const).map((id) => (
                  <div key={id} className="bg-black/45 rounded-xl p-2 border border-zinc-800">
                    <div className="uppercase font-bold text-slate-200 mb-1">{id} Engines</div>
                    {LAYER_PRESETS[id].map((p) => (
                      <div key={p.name} className="text-slate-400 truncate">
                        <span className="text-slate-100">{p.name}</span> — {p.description}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <div className="bg-black/45 rounded-xl p-2 border border-zinc-800 font-mono text-[10px]">
                <div className="uppercase font-bold text-sky-300 mb-1">
                  BaDaM Breath 12 Ocarina Synth Patches
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-300">
                  {BREATH_PRESETS.map((p) => (
                    <span key={p.id}>
                      <span style={{ color: p.color }}>■</span> {p.name}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Footer Credits inside Manual */}
            <div className="text-center font-mono text-[10px] text-slate-400 pt-1">
              BaDaM Dragon (Bass · Drums · Melody) · Made by Shift Software · Vibe coded by Chris Horne
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
