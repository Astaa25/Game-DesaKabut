import React, { useEffect } from 'react';
import { Gavel, Skull, Target } from 'lucide-react';
import { soundEngine } from '../engine/soundEffects';

export type KillDeathKind = 'wolf-kill' | 'execution' | 'hunter-shot' | 'you-died';

interface KillDeathOverlayProps {
  kind: KillDeathKind;
  title: string;
  subtitle?: string;
  victimNames?: string[];
  soundEnabled: boolean;
  fastMode: boolean;
  onFinish: () => void;
}

export const KillDeathOverlay: React.FC<KillDeathOverlayProps> = ({
  kind,
  title,
  subtitle,
  victimNames = [],
  soundEnabled,
  fastMode,
  onFinish,
}) => {
  useEffect(() => {
    const cue =
      kind === 'wolf-kill' || kind === 'hunter-shot' ? 'kill-slash' : 'death-toll';
    soundEngine.play(cue, soundEnabled);

    const duration =
      kind === 'you-died'
        ? fastMode
          ? 1400
          : 2500
        : fastMode
          ? 900
          : 1850;
    const id = window.setTimeout(onFinish, duration);
    return () => window.clearTimeout(id);
  }, [kind, soundEnabled, fastMode, onFinish]);

  const isSlash = kind === 'wolf-kill' || kind === 'you-died';

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${title}. Ketuk untuk melanjutkan.`}
      onClick={onFinish}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          onFinish();
        }
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center bg-[#09040c]/92 backdrop-blur-md cursor-pointer select-none overflow-hidden"
    >
      {/* Crimson Blood Vignette */}
      <div
        className="anim-blood-flash absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(194,40,75,0.22) 0%, rgba(194,40,75,0.52) 68%, rgba(15,3,10,0.95) 100%)',
        }}
      />

      {/* Animated 3-Claw Slash SVG */}
      {isSlash && (
        <svg
          viewBox="0 0 320 320"
          className="absolute w-72 h-72 sm:w-96 sm:h-96 pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <filter id="dkClawGlow">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path
            d="M42 74 Q146 132 254 246"
            fill="none"
            stroke="#e13b5e"
            strokeWidth="8"
            strokeLinecap="round"
            filter="url(#dkClawGlow)"
            className="anim-claw-1"
          />
          <path
            d="M72 44 Q174 114 282 224"
            fill="none"
            stroke="#f0b45a"
            strokeWidth="6"
            strokeLinecap="round"
            filter="url(#dkClawGlow)"
            className="anim-claw-2"
          />
          <path
            d="M28 112 Q124 166 226 276"
            fill="none"
            stroke="#c2284b"
            strokeWidth="7"
            strokeLinecap="round"
            filter="url(#dkClawGlow)"
            className="anim-claw-3"
          />
        </svg>
      )}

      {/* Center Emblem + Dramatic Title */}
      <div className="relative z-10 anim-impact-shake flex flex-col items-center gap-4 max-w-sm">
        <div className="anim-skull-fallen w-20 h-20 rounded-3xl border-2 border-[#c2284b] bg-[#1a0714]/90 shadow-[0_0_40px_rgba(194,40,75,0.65)] flex items-center justify-center text-[#fda4af]">
          {kind === 'execution' ? (
            <Gavel className="w-10 h-10" />
          ) : kind === 'hunter-shot' ? (
            <Target className="w-10 h-10 text-[#fb923c]" />
          ) : (
            <Skull className="w-10 h-10" />
          )}
        </div>

        <div className="space-y-1.5">
          <p className="text-xs uppercase tracking-[0.26em] text-[#fda4af] font-semibold">
            {kind === 'you-died'
              ? 'Takdir di Desa Kabut'
              : kind === 'execution'
                ? 'Hukuman Warga'
                : kind === 'hunter-shot'
                  ? 'Tembakan Pemburu'
                  : 'Serangan di Balik Kabut'}
          </p>
          <h2 className="font-storybook text-4xl sm:text-5xl text-[#e9e6f4] drop-shadow-[0_4px_20px_rgba(194,40,75,0.7)]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-sm text-[#e9e6f4]/85 leading-relaxed pt-1">{subtitle}</p>
          )}
        </div>

        {victimNames.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {victimNames.map((name) => (
              <span
                key={name}
                className="px-3.5 py-1.5 rounded-full border border-[#c2284b]/70 bg-[#c2284b]/25 text-xs font-semibold text-[#fecdd3]"
              >
                † {name}
              </span>
            ))}
          </div>
        )}

        <p className="text-[11px] text-[#e9e6f4]/45 pt-2">Ketuk layar untuk lewati</p>
      </div>
    </div>
  );
};

