import React, { useEffect, useState } from 'react';

export type LoadingOverlayKind =
  | 'boot'
  | 'deck-shuffle'
  | 'night-fall'
  | 'dawn-rising'
  | 'vote-tally'
  | 'online-connect';

interface LoadingOverlayProps {
  kind: LoadingOverlayKind;
  title?: string;
  subtitle?: string;
  roomCode?: string;
  errorMessage?: string | null;
  onRetry?: () => void;
  onCancel?: () => void;
}

const BOOT_MESSAGES = [
  'Menyiapkan kabut malam...',
  'Menyalakan narator suara...',
  'Menggelar kartu peran...',
];

const ONLINE_MESSAGES = [
  'Membuka gerbang Desa Kabut...',
  'Menyambungkan ke server room...',
  'Menyelaraskan purnama...',
];

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  kind,
  title,
  subtitle,
  roomCode,
  errorMessage,
  onRetry,
  onCancel,
}) => {
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    if (kind !== 'boot' && kind !== 'online-connect') return;
    const id = window.setInterval(() => {
      setMsgIdx((prev) => prev + 1);
    }, 1100);
    return () => window.clearInterval(id);
  }, [kind]);

  const bgClass =
    kind === 'dawn-rising'
      ? 'bg-gradient-to-b from-[#1d123b]/95 via-[#5a1d4e]/95 to-[#a85552]/95'
      : 'bg-[#0b0a1a]/92 backdrop-blur-md';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-40 flex flex-col items-center justify-center px-6 text-center anim-mist-wipe ${bgClass}`}
    >
      {/* 1. App Boot — Siklus Fase Bulan */}
      {kind === 'boot' && (
        <div className="flex flex-col items-center gap-4">
          <svg viewBox="0 0 88 88" className="w-20 h-20" aria-hidden="true">
            <defs>
              <clipPath id="dkBootMoonClip">
                <circle cx="44" cy="44" r="26" />
              </clipPath>
            </defs>
            <circle
              cx="44"
              cy="44"
              r="33"
              fill="none"
              stroke="#f0b45a"
              strokeOpacity="0.28"
              strokeWidth="1.2"
              strokeDasharray="4 5"
            />
            <g clipPath="url(#dkBootMoonClip)">
              <circle cx="44" cy="44" r="26" className="anim-moon-phase" fill="#e9e6f4" />
              <circle cx="44" cy="44" r="25" fill="#0b0a1a" className="anim-moon-shadow" />
            </g>
          </svg>
          <p className="font-storybook text-xl text-[#e9e6f4]">
            {title ?? 'Desa Kabut'}
          </p>
          <p className="text-sm text-[#e9e6f4]/75">
            {subtitle ?? BOOT_MESSAGES[msgIdx % BOOT_MESSAGES.length]}
          </p>
        </div>
      )}

      {/* 2. Kocok Tumpukan Kartu */}
      {kind === 'deck-shuffle' && (
        <div className="flex flex-col items-center gap-5">
          <div className="relative w-40 h-28 flex items-center justify-center">
            <div
              className="anim-card-l absolute w-14 h-20 rounded-xl border border-[#f0b45a]/55 shadow-xl flex flex-col items-center justify-center"
              style={{ background: 'linear-gradient(155deg, #2a1650, #5a1d4e)' }}
            >
              <span className="text-base text-[#f0b45a]">☾</span>
            </div>
            <div
              className="anim-card-m absolute w-14 h-20 rounded-xl border border-[#f0b45a]/80 shadow-2xl flex flex-col items-center justify-center z-10"
              style={{ background: 'linear-gradient(155deg, #2a1650, #5a1d4e)' }}
            >
              <span className="text-base text-[#e9e6f4]">✦</span>
            </div>
            <div
              className="anim-card-r absolute w-14 h-20 rounded-xl border border-[#c2284b]/60 shadow-xl flex flex-col items-center justify-center"
              style={{ background: 'linear-gradient(155deg, #2a1650, #5a1d4e)' }}
            >
              <span className="text-base text-[#c2284b]">☾</span>
            </div>
          </div>
          <div className="space-y-1">
            <p className="font-storybook text-2xl text-[#e9e6f4]">
              {title ?? 'Mengacak Kartu Peran...'}
            </p>
            <p className="text-sm text-[#e9e6f4]/70">
              {subtitle ?? 'Posisi kartu diacak ulang agar rahasia terjaga'}
            </p>
          </div>
        </div>
      )}

      {/* 3. Gerhana Turun (Masuk Fase Malam) */}
      {kind === 'night-fall' && (
        <div className="flex flex-col items-center gap-5">
          <div className="relative w-24 h-24">
            <div
              className="absolute -inset-6 rounded-full blur-2xl opacity-70"
              style={{
                background:
                  'radial-gradient(circle, rgba(194,40,75,0.65) 0%, rgba(194,40,75,0) 70%)',
              }}
            />
            <svg viewBox="0 0 100 100" className="relative w-24 h-24">
              <defs>
                <radialGradient id="dkNightFallMoon" cx="38%" cy="35%" r="68%">
                  <stop offset="0%" stopColor="#f0b45a" stopOpacity="0.4" />
                  <stop offset="40%" stopColor="#c2284b" />
                  <stop offset="100%" stopColor="#5a1d4e" />
                </radialGradient>
              </defs>
              <circle cx="50" cy="50" r="40" fill="url(#dkNightFallMoon)" />
            </svg>
          </div>
          <div className="space-y-1.5">
            <p className="font-storybook text-3xl text-[#e9e6f4]">
              {title ?? 'Malam Tiba di Desa Kabut'}
            </p>
            <p className="text-sm text-[#e9e6f4]/75 max-w-xs">
              {subtitle ?? 'Semua warga, tutup mata kalian rapat-rapat...'}
            </p>
          </div>
        </div>
      )}

      {/* 4. Fajar Menyingsing (Resolusi Malam -> Pagi) */}
      {kind === 'dawn-rising' && (
        <div className="relative w-full max-w-sm py-10 flex flex-col items-center gap-3 overflow-hidden">
          <div
            className="anim-sunrise absolute -bottom-10 w-64 h-36 rounded-full blur-2xl pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(240,180,90,0.85) 0%, rgba(240,180,90,0) 72%)',
            }}
          />
          <span className="anim-firefly-1 absolute left-[18%] top-[24%] w-2 h-2 rounded-full bg-[#f0b45a] shadow-[0_0_10px_#f0b45a]" />
          <span className="anim-firefly-2 absolute right-[20%] top-[34%] w-2 h-2 rounded-full bg-[#f0b45a] shadow-[0_0_10px_#f0b45a]" />
          <span className="anim-firefly-3 absolute left-[52%] top-[14%] w-1.5 h-1.5 rounded-full bg-[#e9e6f4] shadow-[0_0_8px_#e9e6f4]" />
          <p className="relative z-10 font-storybook text-3xl text-[#e9e6f4] drop-shadow">
            {title ?? 'Fajar Menyingsing...'}
          </p>
          <p className="relative z-10 text-sm text-[#e9e6f4]/90">
            {subtitle ?? 'Menyelesaikan peristiwa semalam di Desa Kabut'}
          </p>
        </div>
      )}

      {/* 5. Cincin Purnama (Hitung Voting) */}
      {kind === 'vote-tally' && (
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-24 h-24 flex items-center justify-center">
            <svg viewBox="0 0 80 80" className="w-24 h-24 -rotate-90" aria-hidden="true">
              <circle cx="40" cy="40" r="34" fill="none" stroke="#2a1650" strokeWidth="5" />
              <circle
                cx="40"
                cy="40"
                r="34"
                fill="none"
                stroke="#f0b45a"
                strokeWidth="5"
                strokeLinecap="round"
                className="anim-vote-ring"
              />
            </svg>
            <span className="anim-vote-heart absolute font-storybook text-xl text-[#f0b45a]">
              ✦
            </span>
          </div>
          <div className="space-y-1">
            <p className="font-storybook text-2xl text-[#e9e6f4]">
              {title ?? 'Menghitung Suara Desa...'}
            </p>
            <p className="text-sm text-[#e9e6f4]/75">
              {subtitle ?? 'Keputusan warga segera diumumkan'}
            </p>
          </div>
        </div>
      )}

      {/* 6. Jejak Cakar & Lentera (Koneksi Online / Reconnect) */}
      {kind === 'online-connect' && (
        <div className="flex flex-col items-center gap-4 max-w-xs">
          {roomCode && (
            <div className="px-4 py-1.5 rounded-lg border border-[#f0b45a]/45 bg-[#2a1650]/70 font-mono text-sm tracking-[0.28em] text-[#f0b45a]">
              {roomCode}
            </div>
          )}

          {errorMessage ? (
            <>
              <div className="w-16 h-16 rounded-full border border-[#c2284b]/60 bg-[#2a1650]/70 flex items-center justify-center text-2xl text-[#e9e6f4]/60">
                ☾
              </div>
              <p className="font-storybook text-xl text-[#e9e6f4]">
                Gerbang Kabut Belum Terbuka
              </p>
              <p className="text-sm text-[#e9e6f4]/75 leading-relaxed">{errorMessage}</p>
              <div className="flex items-center gap-3 pt-2">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#f0b45a] text-[#0b0a1a] text-sm font-semibold cursor-pointer hover:brightness-105 transition"
                  >
                    Coba Lagi
                  </button>
                )}
                {onCancel && (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#e9e6f4]/25 bg-[#2a1650]/60 text-sm text-[#e9e6f4] cursor-pointer hover:bg-[#2a1650] transition"
                  >
                    Kembali
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3.5 py-2" aria-hidden="true">
                <svg viewBox="0 0 24 24" className="w-6 h-6 fill-[#c2284b] anim-paw-1">
                  <circle cx="7" cy="8" r="2.1" />
                  <circle cx="12" cy="6" r="2.2" />
                  <circle cx="17" cy="8" r="2.1" />
                  <ellipse cx="12" cy="14.5" rx="4.5" ry="3.8" />
                </svg>
                <svg viewBox="0 0 24 24" className="w-6 h-6 fill-[#e9e6f4] anim-paw-2">
                  <circle cx="7" cy="8" r="2.1" />
                  <circle cx="12" cy="6" r="2.2" />
                  <circle cx="17" cy="8" r="2.1" />
                  <ellipse cx="12" cy="14.5" rx="4.5" ry="3.8" />
                </svg>
                <svg viewBox="0 0 24 24" className="w-6 h-6 fill-[#f0b45a] anim-paw-3">
                  <circle cx="7" cy="8" r="2.1" />
                  <circle cx="12" cy="6" r="2.2" />
                  <circle cx="17" cy="8" r="2.1" />
                  <ellipse cx="12" cy="14.5" rx="4.5" ry="3.8" />
                </svg>
                <svg viewBox="0 0 24 24" className="w-6 h-6 fill-[#c2284b] anim-paw-4">
                  <circle cx="7" cy="8" r="2.1" />
                  <circle cx="12" cy="6" r="2.2" />
                  <circle cx="17" cy="8" r="2.1" />
                  <ellipse cx="12" cy="14.5" rx="4.5" ry="3.8" />
                </svg>
              </div>
              <p className="font-storybook text-xl text-[#e9e6f4]">
                {title ?? ONLINE_MESSAGES[msgIdx % ONLINE_MESSAGES.length]}
              </p>
              <p className="text-xs text-[#e9e6f4]/70">
                {subtitle ?? 'Menunggu respon jaringan...'}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Twilight Skeleton Shimmer (PRD 8.3) for loading role lists / lobby cards.
 */
export const TwilightSkeletonList: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5" aria-label="Memuat daftar..." role="status">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="p-4 rounded-2xl border border-[#5a1d4e]/40 bg-[#0b0a1a]/65 space-y-3"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl skeleton-twilight shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/3 rounded skeleton-twilight" />
            <div className="h-2.5 w-1/3 rounded skeleton-twilight" />
          </div>
        </div>
        <div className="h-2.5 w-full rounded skeleton-twilight" />
        <div className="h-2.5 w-4/5 rounded skeleton-twilight" />
      </div>
    ))}
  </div>
);

/**
 * Animated Sleep / Waiting Pips (PRD 8.3 — Layar Tidur Desa & Denyut Purnama).
 */
export const WaitingMoonPips: React.FC<{
  readyCount: number;
  totalCount: number;
  label?: string;
}> = ({ readyCount, totalCount, label }) => {
  const cappedTotal = Math.min(totalCount, 12);
  const cappedReady = Math.min(readyCount, cappedTotal);

  return (
    <div className="flex flex-col items-center gap-2.5 py-2" role="status" aria-live="polite">
      <div className="flex items-center gap-2 flex-wrap justify-center">
        {Array.from({ length: cappedTotal }).map((_, i) => {
          const isReady = i < cappedReady;
          return (
            <span
              key={i}
              style={!isReady ? { animationDelay: `${(i % 4) * 0.25}s` } : undefined}
              className={`w-2.5 h-2.5 rounded-full transition-all ${
                isReady
                  ? 'bg-[#f0b45a] shadow-[0_0_8px_#f0b45a]'
                  : 'bg-[#e9e6f4]/35 anim-wait-pip'
              }`}
            />
          );
        })}
      </div>
      {label && <p className="text-xs text-[#e9e6f4]/70">{label}</p>}
    </div>
  );
};

