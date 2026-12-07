import React from 'react';
import { Heart, Home, RotateCcw, Skull, Trophy } from 'lucide-react';
import { ROLES } from '../engine/roles';
import type { GameState } from '../engine/types';
import { RoleSummaryBadge } from '../components/RoleVisuals';

interface EndScreenProps {
  gameState: GameState;
  onPlayAgainSameSetup: () => void;
  onBackHome: () => void;
}

export const EndScreen: React.FC<EndScreenProps> = ({
  gameState,
  onPlayAgainSameSetup,
  onBackHome,
}) => {
  const winner = gameState.winner;
  const isWolfWin = winner?.winner === 'werewolf';

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 min-h-dvh flex flex-col space-y-5 anim-mist-wipe">
      {/* Winner Hero */}
      <section
        className={`rounded-3xl border-2 p-7 text-center space-y-3 backdrop-blur-md shadow-2xl ${
          isWolfWin
            ? 'border-[#c2284b] bg-[#1b0816]/88'
            : 'border-[#f0b45a]/75 bg-[#0b0a1a]/88'
        }`}
      >
        <div
          className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center border ${
            isWolfWin
              ? 'border-[#c2284b] bg-[#c2284b]/25 text-[#fda4af]'
              : 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
          }`}
        >
          <Trophy className="w-8 h-8" />
        </div>

        <p className="text-xs uppercase tracking-[0.22em] text-[#f0b45a]">
          Permainan Berakhir • {gameState.round} Ronde
        </p>
        <h1 className="font-storybook text-4xl sm:text-5xl text-[#e9e6f4]">
          {winner?.title ?? 'Permainan Selesai'}
        </h1>
        <p className="text-sm text-[#e9e6f4]/80 max-w-md mx-auto leading-relaxed">
          {winner?.subtitle}
        </p>
      </section>

      {/* All Roles Revealed (2 cards per row) */}
      <section className="rounded-3xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/80 backdrop-blur-md p-4 sm:p-5 space-y-3">
        <h2 className="font-storybook text-2xl text-[#e9e6f4]">Semua Peran Terbuka</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {gameState.players.map((p) => {
            const isWinner = winner?.winningPlayerIds.includes(p.id);
            const isLover = gameState.lovers?.includes(p.id);

            return (
              <div
                key={p.id}
                className={`rounded-2xl border p-2.5 sm:p-3 flex flex-col justify-between gap-2 min-w-0 ${
                  isWinner
                    ? 'border-[#f0b45a]/50 bg-[#2a1650]/70'
                    : 'border-[#e9e6f4]/12 bg-[#0b0a1a]/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {!p.alive && <Skull className="w-3.5 h-3.5 text-[#fda4af] shrink-0" />}
                    {isLover && <Heart className="w-3.5 h-3.5 text-[#f472b6] fill-current shrink-0" />}
                    <span
                      className={`text-xs sm:text-sm font-semibold truncate ${
                        p.alive ? 'text-[#e9e6f4]' : 'text-[#e9e6f4]/60 line-through'
                      }`}
                    >
                      {p.name}
                    </span>
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#e9e6f4]/60 truncate">
                    {p.alive ? 'Bertahan hidup' : `Gugur ronde ${p.diedOnRound ?? '-'}`}
                    {p.originalRole !== p.role
                      ? ` • Awal: ${ROLES[p.originalRole].name}`
                      : ''}
                  </div>
                </div>
                <div className="self-start">
                  <RoleSummaryBadge roleId={p.role} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Match Log */}
      {gameState.history.length > 0 && (
        <section className="rounded-2xl border border-[#e9e6f4]/12 bg-[#0b0a1a]/70 p-4 space-y-2">
          <h3 className="text-xs uppercase tracking-widest text-[#f0b45a] font-semibold">
            Kronologi Desa Kabut
          </h3>
          <ul className="space-y-1 text-xs text-[#e9e6f4]/75">
            {gameState.history.map((line, i) => (
              <li key={i}>• {line}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Actions (2 columns) */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-2 pb-6">
        <button
          type="button"
          onClick={onPlayAgainSameSetup}
          className="min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-sm text-[#0b0a1a] shadow-xl flex items-center justify-center gap-2 cursor-pointer"
          style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
        >
          <RotateCcw className="w-4 h-4" />
          <span>Main Lagi (Komposisi Sama)</span>
        </button>

        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[52px] px-5 py-3.5 rounded-2xl border border-[#e9e6f4]/20 bg-[#2a1650]/75 text-sm font-semibold text-[#e9e6f4] flex items-center justify-center gap-2 cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </button>
      </div>
    </div>
  );
};

