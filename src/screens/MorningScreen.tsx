import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Crown,
  EyeOff,
  Heart,
  Skull,
  Sun,
  Target,
  Trophy,
  Users,
  Volume2,
} from 'lucide-react';
import { getAlivePlayers } from '../engine/gameEngine';
import { narrator, type VoiceProfile } from '../engine/narrator';
import { GENERAL_SCRIPTS, pickScriptEntry } from '../engine/narratorScripts';
import { ROLES } from '../engine/roles';
import type { DeathRecord, GameState, NightEventLog } from '../engine/types';
import { RoleSummaryBadge } from '../components/RoleVisuals';
import { KillDeathOverlay, type KillDeathKind } from '../components/KillDeathEffects';

interface MorningScreenProps {
  gameState: GameState;
  nightDeaths: DeathRecord[];
  nightEvents: NightEventLog[];
  pendingHunterId: string | null;
  soundEnabled: boolean;
  humanNarrator: boolean;
  fastMode: boolean;
  hideDeadRoles: boolean;
  voiceProfile: VoiceProfile;
  browserVoiceURI: string;
  onHunterShoot: (hunterId: string, targetId: string) => void;
  onGoToVoting: () => void;
  onGoToEnd: () => void;
}

export const MorningScreen: React.FC<MorningScreenProps> = ({
  gameState,
  nightDeaths,
  nightEvents,
  pendingHunterId,
  soundEnabled,
  humanNarrator,
  fastMode,
  hideDeadRoles,
  voiceProfile,
  browserVoiceURI,
  onHunterShoot,
  onGoToVoting,
  onGoToEnd,
}) => {
  const [hunterTargetId, setHunterTargetId] = useState<string | null>(null);
  const [cinematic, setCinematic] = useState<{
    kind: KillDeathKind;
    title: string;
    subtitle: string;
    victimNames: string[];
  } | null>(() => {
    if (nightDeaths.length === 0) return null;
    const names = nightDeaths
      .map((d) => gameState.players.find((p) => p.id === d.playerId)?.name)
      .filter((n): n is string => Boolean(n));
    return {
      kind: 'wolf-kill',
      title: 'Serangan Semalam!',
      subtitle: `${nightDeaths.length} warga ditemukan gugur di balik kabut pagi ini.`,
      victimNames: names,
    };
  });
  const alivePlayers = getAlivePlayers(gameState);
  const pendingHunter = pendingHunterId
    ? gameState.players.find((p) => p.id === pendingHunterId)
    : null;

  const dawnEntry = useMemo(
    () => pickScriptEntry(GENERAL_SCRIPTS.dawnBreak, gameState.round),
    [gameState.round]
  );
  const peacefulEntry = useMemo(
    () => pickScriptEntry(GENERAL_SCRIPTS.peacefulMorning, gameState.round),
    [gameState.round]
  );
  const tragicEntry = GENERAL_SCRIPTS.tragicMorningIntro[0];

  const victimNamesText = useMemo(() => {
    if (nightDeaths.length === 0) return '';
    if (hideDeadRoles) {
      const names = nightDeaths
        .map((d) => gameState.players.find((pl) => pl.id === d.playerId)?.name)
        .filter(Boolean)
        .join(' dan ');
      return `Semalam, warga yang gugur adalah ${names}. Perannya tetap menjadi rahasia kabut.`;
    }
    const victims = nightDeaths
      .map((d) => {
        const p = gameState.players.find((pl) => pl.id === d.playerId);
        return p ? `${p.name}, yang ternyata adalah ${ROLES[p.role].name}` : '';
      })
      .filter(Boolean)
      .join('; dan ');
    return `Semalam, warga yang gugur adalah ${victims}.`;
  }, [nightDeaths, gameState.players, hideDeadRoles]);

  const displayMorningLine =
    nightDeaths.length === 0
      ? `${dawnEntry.text} ${peacefulEntry.text}`
      : `${dawnEntry.text} ${tragicEntry.text} ${victimNamesText}`;

  const speakMorning = () => {
    const opts = {
      enabled: soundEnabled,
      humanNarrator,
      profile: voiceProfile,
      browserVoiceURI,
      cue: 'dawn-chime' as const,
    };

    if (nightDeaths.length === 0) {
      narrator.speakSequence([dawnEntry, peacefulEntry], opts);
    } else {
      narrator.speakSequence([dawnEntry, tragicEntry], {
        ...opts,
        dynamicTailText: victimNamesText,
      });
    }
  };

  useEffect(() => {
    speakMorning();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.round, nightDeaths.length, soundEnabled, humanNarrator, voiceProfile]);

  return (
    <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col justify-between anim-mist-wipe">
      {cinematic && (
        <KillDeathOverlay
          kind={cinematic.kind}
          title={cinematic.title}
          subtitle={cinematic.subtitle}
          victimNames={cinematic.victimNames}
          soundEnabled={soundEnabled}
          fastMode={fastMode}
          onFinish={() => setCinematic(null)}
        />
      )}
      <div className="flex items-center justify-between text-xs text-[#e9e6f4]/80">
        <span className="px-3 py-1 rounded-full border border-[#f0b45a]/40 bg-[#0b0a1a]/60 inline-flex items-center gap-1.5">
          <Sun className="w-3.5 h-3.5 text-[#f0b45a]" />
          Pagi ke-{gameState.round}
        </span>
        <button
          type="button"
          onClick={speakMorning}
          className="min-h-[40px] px-3 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/60 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Volume2 className="w-4 h-4 text-[#f0b45a]" />
          <span>Bacakan</span>
        </button>
      </div>

      <main className="my-auto py-5 space-y-4">
        <section className="rounded-3xl border border-[#f0b45a]/35 bg-[#0b0a1a]/82 backdrop-blur-md p-6 text-center space-y-4 shadow-2xl">
          <h2 className="font-storybook text-4xl text-[#f0b45a]">
            {nightDeaths.length === 0 ? 'Pagi yang Damai' : 'Kabar Duka di Desa Kabut'}
          </h2>

          <p className="text-sm text-[#e9e6f4]/85 leading-relaxed">“{displayMorningLine}”</p>

          {nightDeaths.length > 0 && (
            <div className="space-y-2.5 pt-2 text-left">
              {nightDeaths.map((d, idx) => {
                const p = gameState.players.find((pl) => pl.id === d.playerId);
                if (!p) return null;
                return (
                  <div
                    key={`${d.playerId}-${d.cause}`}
                    style={{ animationDelay: `${idx * 120}ms` }}
                    className="anim-victim-reveal rounded-2xl border border-[#c2284b]/60 bg-[#c2284b]/18 p-3.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Skull className="w-5 h-5 text-[#fda4af] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#e9e6f4] truncate">
                          {p.name}
                        </div>
                        <div className="text-xs text-[#fda4af]">
                          {d.cause === 'patah_hati'
                            ? 'Ikut gugur karena patah hati'
                            : d.cause === 'pengawal_korban'
                              ? 'Berkorban melindungi warga'
                              : d.cause === 'pemburu'
                                ? 'Terkena tembakan Pemburu'
                                : 'Gugur semalam'}
                        </div>
                      </div>
                    </div>
                    {hideDeadRoles && !ROLES[p.role].publicFromStart ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#e9e6f4]/70 shrink-0">
                        <EyeOff className="w-3 h-3" />
                        <span>Dirahasiakan</span>
                      </span>
                    ) : (
                      <RoleSummaryBadge roleId={p.role} />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {gameState.round === 1 && gameState.lovers && (
            <div className="rounded-2xl border border-[#f472b6]/40 bg-[#f472b6]/12 p-3 text-xs text-[#fbcfe8] flex items-center justify-center gap-2">
              <Heart className="w-4 h-4 shrink-0" />
              <span>Cupid telah menyatukan sepasang kekasih rahasia semalam.</span>
            </div>
          )}

          {nightEvents
            .filter(
              (e) =>
                e.type === 'gadis_kecil' ||
                (e.type === 'info' && e.message.includes('Anak Serigala'))
            )
            .map((e, i) => (
              <div
                key={i}
                className="rounded-2xl border border-[#f0b45a]/35 bg-[#2a1650]/70 p-3 text-xs text-[#fde68a]"
              >
                {e.message}
              </div>
            ))}
        </section>

        {pendingHunter && alivePlayers.length > 0 && (
          <section className="rounded-3xl border-2 border-[#fb923c] bg-[#1a0d18]/92 backdrop-blur-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#fb923c]/20 border border-[#fb923c]/60 flex items-center justify-center text-[#fb923c]">
                <Target className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-storybook text-2xl text-[#fdba74]">
                  Tembakan Terakhir Pemburu!
                </h3>
                <p className="text-xs text-[#e9e6f4]/80">
                  <strong>{pendingHunter.name}</strong> gugur dan berhak menembak satu pemain hidup sekarang.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {alivePlayers.map((p) => {
                const selected = hunterTargetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setHunterTargetId(p.id)}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-medium text-left transition cursor-pointer ${
                      selected
                        ? 'border-[#fb923c] bg-[#fb923c]/25 text-[#ffedd5]'
                        : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/70 text-[#e9e6f4]'
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!hunterTargetId}
              onClick={() => {
                if (hunterTargetId) {
                  const targetName =
                    alivePlayers.find((p) => p.id === hunterTargetId)?.name ?? '';
                  setCinematic({
                    kind: 'hunter-shot',
                    title: 'Tembakan Pemburu!',
                    subtitle: `${pendingHunter.name} melepaskan tembakan terakhirnya.`,
                    victimNames: targetName ? [targetName] : [],
                  });
                  onHunterShoot(pendingHunter.id, hunterTargetId);
                  setHunterTargetId(null);
                }
              }}
              className="w-full min-h-[50px] rounded-2xl bg-[#fb923c] text-[#0b0a1a] font-semibold text-sm disabled:opacity-40 cursor-pointer"
            >
              Lepaskan Tembakan
            </button>
          </section>
        )}

        <section className="rounded-2xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/72 backdrop-blur-md p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#e9e6f4]/75">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Users className="w-4 h-4 text-[#f0b45a]" />
              Warga Tersisa ({alivePlayers.length}/{gameState.players.length})
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {alivePlayers.map((p) => (
              <span
                key={p.id}
                className="text-xs px-2.5 py-1 rounded-full border border-[#e9e6f4]/15 bg-[#2a1650]/65 text-[#e9e6f4] inline-flex items-center gap-1"
              >
                {p.role === 'kepala_desa' && (
                  <Crown className="w-3 h-3 text-[#f0b45a]" aria-label="Kepala Desa" />
                )}
                <span>{p.name}</span>
              </span>
            ))}
          </div>
        </section>
      </main>

      {!pendingHunter && (
        <div className="pt-2">
          {gameState.winner ? (
            <button
              type="button"
              onClick={onGoToEnd}
              className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-xl flex items-center justify-center gap-2 cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
            >
              <Trophy className="w-5 h-5" />
              <span>Lihat Pemenang!</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToVoting}
              className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-xl flex items-center justify-center gap-2 cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
            >
              <span>Lanjut ke Diskusi &amp; Voting Rahasia</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
