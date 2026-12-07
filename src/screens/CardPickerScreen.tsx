import React, { useMemo, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Moon, Sparkles } from 'lucide-react';
import { ROLES } from '../engine/roles';
import { shuffleArray } from '../engine/gameEngine';
import type { RoleId } from '../engine/types';
import { CardBackArt, getTeamBadgeClass, getTeamLabel, RoleIcon } from '../components/RoleVisuals';
import { WaitingMoonPips } from '../components/LoadingOverlays';

interface CardPickerScreenProps {
  playerNames: string[];
  assignedRoles: RoleId[]; // Already pre-shuffled at start per PRD 6.1
  fastMode: boolean;
  onBackToNames: () => void;
  onTriggerReshuffleAnim: (callback: () => void) => void;
  onCompletePicking: () => void;
}

export const CardPickerScreen: React.FC<CardPickerScreenProps> = ({
  playerNames,
  assignedRoles,
  fastMode,
  onBackToNames,
  onTriggerReshuffleAnim,
  onCompletePicking,
}) => {
  const total = playerNames.length;
  const [currentIdx, setCurrentIdx] = useState(0);
  const [phase, setPhase] = useState<'handoff' | 'picking' | 'revealed'>('handoff');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);

  // Visual card slot IDs reshuffled every turn so other players can't track taken positions (PRD 6.1)
  const [visualCards, setVisualCards] = useState<number[]>(() =>
    shuffleArray(Array.from({ length: total }, (_, i) => i + 1))
  );

  const currentName = playerNames[currentIdx];
  const currentRole = assignedRoles[currentIdx];
  const roleDef = ROLES[currentRole];
  const remainingCount = total - currentIdx;

  // Grid columns = ceil(sqrt(N)) per PRD 6.1 so up to 25 cards fit nicely on phones
  const gridCols = useMemo(() => {
    const base = Math.ceil(Math.sqrt(Math.max(1, remainingCount)));
    return Math.min(5, Math.max(2, base));
  }, [remainingCount]);

  const handleOpenCard = () => {
    if (selectedSlot === null) return;
    setPhase('revealed');
    // Trigger 3D flip right after modal mounts
    window.requestAnimationFrame(() => {
      window.setTimeout(() => setIsFlipped(true), 40);
    });
  };

  const handleHideAndNext = () => {
    setIsFlipped(false);
    const delay = fastMode ? 150 : 280;

    window.setTimeout(() => {
      const nextIdx = currentIdx + 1;
      if (nextIdx >= total) {
        onCompletePicking();
        return;
      }

      const nextVisual = shuffleArray(
        visualCards.filter((slot) => slot !== selectedSlot)
      );

      // Reshuffle cards animation between turns
      onTriggerReshuffleAnim(() => {
        setVisualCards(nextVisual);
        setSelectedSlot(null);
        setCurrentIdx(nextIdx);
        setPhase('handoff');
      });
    }, delay);
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col anim-mist-wipe">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 pb-3">
        <button
          type="button"
          onClick={onBackToNames}
          className="min-h-[44px] px-3 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-xs text-[#e9e6f4] hover:border-[#f0b45a]/50 transition inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Nama</span>
        </button>

        <div className="text-right">
          <div className="text-xs uppercase tracking-widest text-[#f0b45a] font-semibold">
            Langkah 4 dari 4 • Pilih Kartu
          </div>
          <div className="text-xs text-[#e9e6f4]/70">
            Pemain {currentIdx + 1} dari {total}
          </div>
        </div>
      </header>

      <WaitingMoonPips
        readyCount={currentIdx}
        totalCount={total}
        label={`Tersisa ${remainingCount} kartu tertutup di meja`}
      />

      {/* Phase A: Handoff Privacy Screen */}
      {phase === 'handoff' && (
        <main className="flex-1 flex flex-col items-center justify-center text-center py-6">
          <div className="w-full rounded-3xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/80 backdrop-blur-md p-7 space-y-6 shadow-2xl anim-mist-wipe">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2a1650]/90 border border-[#f0b45a]/45 flex items-center justify-center text-[#f0b45a]">
              <Moon className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.22em] text-[#e9e6f4]/60">
                Oper Perangkat Ke
              </p>
              <h2 className="font-storybook text-4xl text-[#f0b45a] break-words">
                {currentName}
              </h2>
              <p className="text-sm text-[#e9e6f4]/75 max-w-xs mx-auto leading-relaxed">
                Pastikan pemain lain tidak mengintip layar sebelum memilih kartu peranmu.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPhase('picking')}
              className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-lg hover:brightness-105 active:scale-[0.99] transition cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
            >
              Saya {currentName}, Pilih Kartu
            </button>
          </div>
        </main>
      )}

      {/* Phase B: Face-Down Card Grid */}
      {phase === 'picking' && (
        <main className="flex-1 flex flex-col justify-between py-3 space-y-4 anim-mist-wipe">
          <div className="text-center space-y-1">
            <h2 className="font-storybook text-3xl text-[#e9e6f4]">
              Giliran {currentName}
            </h2>
            <p className="text-xs text-[#e9e6f4]/75">
              Ketuk satu kartu tertutup di bawah, lalu tekan &ldquo;Buka Kartu&rdquo;.
            </p>
          </div>

          <div
            className="grid gap-2 sm:gap-2.5 my-auto"
            style={{
              gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
            }}
          >
            {visualCards.map((slotId, idx) => {
              const isSelected = selectedSlot === slotId;
              return (
                <button
                  key={slotId}
                  type="button"
                  onClick={() => setSelectedSlot(slotId)}
                  aria-pressed={isSelected}
                  aria-label={`Kartu tertutup ${idx + 1}`}
                  className={`min-h-[64px] aspect-[5/7] rounded-xl border flex flex-col items-center justify-center transition-all duration-200 cursor-pointer relative overflow-hidden ${
                    isSelected
                      ? 'border-[#f0b45a] ring-2 ring-[#f0b45a]/75 -translate-y-1.5 scale-[1.04] shadow-[0_0_24px_rgba(240,180,90,0.45)]'
                      : 'border-[#e9e6f4]/18 hover:border-[#f0b45a]/55 hover:-translate-y-0.5'
                  }`}
                  style={{
                    background: isSelected
                      ? 'linear-gradient(155deg, #3c1e6e 0%, #742258 100%)'
                      : 'linear-gradient(155deg, #2a1650 0%, #5a1d4e 100%)',
                  }}
                >
                  <CardBackArt compact={remainingCount > 9} />
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#f0b45a] shadow-[0_0_8px_#f0b45a]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="sticky bottom-3 pt-2">
            <button
              type="button"
              onClick={handleOpenCard}
              disabled={selectedSlot === null}
              className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-xl hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center justify-center gap-2 cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
            >
              <Eye className="w-5 h-5" />
              <span>Buka Kartu</span>
            </button>
          </div>
        </main>
      )}

      {/* Phase C: 3D Flip Reveal */}
      {phase === 'revealed' && (
        <main className="flex-1 flex flex-col items-center justify-center py-4 space-y-6">
          <div className="perspective-1000 w-full max-w-xs">
            <div
              className={`relative w-full min-h-[370px] preserve-3d transition-transform duration-500 ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front (Face-Down Back of Card before flip) */}
              <div
                className="backface-hidden absolute inset-0 rounded-3xl border-2 border-[#f0b45a]/60 flex flex-col items-center justify-center gap-3 shadow-2xl"
                style={{
                  background: 'linear-gradient(155deg, #2a1650 0%, #5a1d4e 100%)',
                }}
              >
                <CardBackArt />
                <span className="font-storybook text-lg text-[#e9e6f4]/90">
                  Desa Kabut
                </span>
              </div>

              {/* Back (Revealed Role Card after 180deg flip) */}
              <div
                className="backface-hidden rotate-y-180 absolute inset-0 rounded-3xl border-2 p-6 flex flex-col items-center justify-between text-center shadow-2xl bg-[#0b0a1a]/95"
                style={{
                  borderColor: `${roleDef.accentHex}aa`,
                  boxShadow: `0 0 36px ${roleDef.accentHex}33`,
                }}
              >
                <div className="space-y-2 w-full">
                  <div className="flex items-center justify-between text-xs text-[#e9e6f4]/65">
                    <span>{currentName}</span>
                    <span>{roleDef.active}</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${getTeamBadgeClass(
                      roleDef.team
                    )}`}
                  >
                    {getTeamLabel(roleDef.team)}
                  </span>
                </div>

                <div className="space-y-3 my-4">
                  <div
                    className="w-20 h-20 mx-auto rounded-2xl border-2 flex items-center justify-center"
                    style={{
                      backgroundColor: roleDef.badgeBg,
                      borderColor: `${roleDef.accentHex}88`,
                      color: roleDef.accentHex,
                    }}
                  >
                    <RoleIcon roleId={currentRole} className="w-10 h-10" />
                  </div>

                  <h3
                    className="font-storybook text-4xl tracking-wide"
                    style={{ color: roleDef.accentHex }}
                  >
                    {roleDef.name}
                  </h3>

                  <p className="text-sm text-[#e9e6f4]/90 leading-relaxed">
                    {roleDef.ability}
                  </p>
                </div>

                <div className="w-full pt-2 border-t border-[#e9e6f4]/12 text-xs text-[#e9e6f4]/65">
                  {roleDef.publicFromStart
                    ? 'Peranmu terbuka bagi seluruh desa sejak awal.'
                    : currentRole === 'werewolf' ||
                        currentRole === 'serigala_alfa' ||
                        currentRole === 'anak_serigala' ||
                        currentRole === 'serigala_putih' ||
                        currentRole === 'tukang' ||
                        currentRole === 'antek'
                      ? 'Sesama rekan akan diperkenalkan pada Malam 1.'
                      : roleDef.winCondition}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleHideAndNext}
            className="w-full max-w-xs min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-xl hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer"
            style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
          >
            {currentIdx + 1 >= total ? (
              <>
                <Sparkles className="w-5 h-5" />
                <span>Sembunyikan &amp; Mulai Malam</span>
              </>
            ) : (
              <>
                <EyeOff className="w-5 h-5" />
                <span>Sembunyikan &amp; Oper HP</span>
              </>
            )}
          </button>
        </main>
      )}
    </div>
  );
};

