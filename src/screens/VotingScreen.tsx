import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Crown,
  EyeOff,
  Gavel,
  Lock,
  Moon,
  Skull,
  Target,
  Trophy,
  Users,
  Volume2,
} from 'lucide-react';
import { getAlivePlayers } from '../engine/gameEngine';
import { narrator, type VoiceProfile } from '../engine/narrator';
import { GENERAL_SCRIPTS, pickScriptEntry } from '../engine/narratorScripts';
import { soundEngine } from '../engine/soundEffects';
import type { GameState, VoteResolutionResult } from '../engine/types';
import { WaitingMoonPips } from '../components/LoadingOverlays';
import { getTeamLabel, TeamFactionBadge } from '../components/RoleVisuals';
import { KillDeathOverlay, type KillDeathKind } from '../components/KillDeathEffects';

export interface SecretVoteSummary {
  votesByTarget: Record<string, number>;
  kepalaDesaChoiceId: string | null;
  abstainCount: number;
  totalVoters: number;
}

interface VotingScreenProps {
  gameState: GameState;
  voteResult: VoteResolutionResult | null;
  voteSummary: SecretVoteSummary | null;
  pendingHunterId: string | null;
  soundEnabled: boolean;
  humanNarrator: boolean;
  fastMode: boolean;
  hideDeadRoles: boolean;
  discussionSeconds: number;
  votingSeconds: number;
  voiceProfile: VoiceProfile;
  browserVoiceURI: string;
  onSubmitVote: (summary: SecretVoteSummary) => void;
  onKepalaDesaTieBreak: (chosenPlayerId: string | null) => void;
  onHunterShoot: (hunterId: string, targetId: string) => void;
  onNextNight: () => void;
  onGoToEnd: () => void;
}

export const VotingScreen: React.FC<VotingScreenProps> = ({
  gameState,
  voteResult,
  voteSummary,
  pendingHunterId,
  soundEnabled,
  humanNarrator,
  fastMode,
  hideDeadRoles,
  discussionSeconds,
  votingSeconds,
  voiceProfile,
  browserVoiceURI,
  onSubmitVote,
  onKepalaDesaTieBreak,
  onHunterShoot,
  onNextNight,
  onGoToEnd,
}) => {
  const alivePlayers = useMemo(() => getAlivePlayers(gameState), [gameState]);
  const kepalaDesa = useMemo(
    () => alivePlayers.find((p) => p.role === 'kepala_desa') ?? null,
    [alivePlayers]
  );

  // Discussion timer auto-runs from configured upfront value (cannot be skipped early!)
  const [secondsLeft, setSecondsLeft] = useState(discussionSeconds);
  const [voteSecondsLeft, setVoteSecondsLeft] = useState(votingSeconds);
  const [tieBreakSecondsLeft, setTieBreakSecondsLeft] = useState(30);
  const [tieBreakChoice, setTieBreakChoice] = useState<string | 'mercy' | null>(null);

  // Secret per-player voting state
  const [stage, setStage] = useState<'discussion' | 'handoff' | 'pick'>('discussion');
  const [voterIdx, setVoterIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | 'abstain' | null>(null);
  const [secretVotes, setSecretVotes] = useState<Record<string, number>>({});
  const [kepalaChoiceId, setKepalaChoiceId] = useState<string | null>(null);
  const [abstainCount, setAbstainCount] = useState(0);

  // Pending Pemburu target & execution kill cinematic
  const [hunterTargetId, setHunterTargetId] = useState<string | null>(null);
  const [cinematic, setCinematic] = useState<{
    kind: KillDeathKind;
    title: string;
    subtitle: string;
    victimNames: string[];
  } | null>(null);
  const shownExecIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    if (
      voteResult?.executedPlayerId &&
      shownExecIdRef.current !== voteResult.executedPlayerId
    ) {
      shownExecIdRef.current = voteResult.executedPlayerId;
      const target = gameState.players.find((p) => p.id === voteResult.executedPlayerId);
      if (target) {
        setCinematic({
          kind: 'execution',
          title: `${target.name} Dieksekusi!`,
          subtitle: 'Keputusan suara terbanyak Desa Kabut telah dijatuhkan.',
          victimNames: [target.name],
        });
      }
    }
  }, [voteResult?.executedPlayerId, gameState.players]);

  const narratorOpts = useMemo(
    () => ({
      enabled: soundEnabled,
      humanNarrator,
      profile: voiceProfile,
      browserVoiceURI,
    }),
    [soundEnabled, humanNarrator, voiceProfile, browserVoiceURI]
  );

  // Voice Over on Discussion start & Voting Result reveal
  useEffect(() => {
    if (!voteResult) {
      if (stage === 'discussion') {
        narrator.speakEntry(
          pickScriptEntry(GENERAL_SCRIPTS.votingStart, gameState.round),
          { ...narratorOpts, cue: 'soft-chime' }
        );
      }
      return;
    }

    if (voteResult.executedPlayerId) {
      const target = gameState.players.find((p) => p.id === voteResult.executedPlayerId);
      if (target) {
        const tail = hideDeadRoles
          ? `${target.name} dieksekusi oleh warga. Peran dan fraksinya tetap dirahasiakan.`
          : `${target.name} dieksekusi, berasal dari ${getTeamLabel(target.team)}.`;
        narrator.speakSequence([GENERAL_SCRIPTS.votingExecutedIntro[0]], {
          ...narratorOpts,
          cue: 'vote-reveal',
          dynamicTailText: tail,
        });
      }
    } else if (voteResult.isTie) {
      narrator.speakEntry(
        pickScriptEntry(GENERAL_SCRIPTS.votingTie, gameState.round),
        { ...narratorOpts, cue: 'vote-reveal' }
      );
    } else {
      narrator.speakEntry(
        pickScriptEntry(GENERAL_SCRIPTS.votingNoExecution, gameState.round),
        { ...narratorOpts, cue: 'vote-reveal' }
      );
    }
  }, [voteResult, stage, gameState.round, gameState.players, narratorOpts]);

  // Auto-running discussion countdown (anti-skip: runs down from configured upfront duration)
  useEffect(() => {
    if (stage !== 'discussion' || voteResult || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage, voteResult, secondsLeft]);

  // Per-ballot voting countdown during secret ballot pick
  useEffect(() => {
    if (stage !== 'pick' || voteResult) return;
    setVoteSecondsLeft(votingSeconds);
    const id = window.setInterval(() => {
      setVoteSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage, voterIdx, voteResult, votingSeconds]);

  // Dedicated 30-second countdown for Kepala Desa tie-breaker!
  useEffect(() => {
    if (!voteResult?.needsKepalaDesaTieBreak) return;
    setTieBreakSecondsLeft(30);
    setTieBreakChoice(null);
    const id = window.setInterval(() => {
      setTieBreakSecondsLeft((s) => {
        if (s <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [voteResult?.needsKepalaDesaTieBreak]);

  // Auto-resolve tie-break as mercy if Kepala Desa's 30s timer runs out
  useEffect(() => {
    if (voteResult?.needsKepalaDesaTieBreak && tieBreakSecondsLeft === 0) {
      onKepalaDesaTieBreak(null);
    }
  }, [voteResult?.needsKepalaDesaTieBreak, tieBreakSecondsLeft, onKepalaDesaTieBreak]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleBeginSecretVoting = () => {
    if (secondsLeft > 0) return;
    setVoterIdx(0);
    setSelectedChoice(null);
    setSecretVotes({});
    setKepalaChoiceId(null);
    setAbstainCount(0);
    setStage('handoff');
    narrator.speakEntry(GENERAL_SCRIPTS.votingSecretStart[0], {
      ...narratorOpts,
      cue: 'soft-chime',
    });
  };

  const handleLockSecretVote = () => {
    const currentVoter = alivePlayers[voterIdx];
    if (!currentVoter || selectedChoice === null) return;

    soundEngine.play('vote-lock', soundEnabled);

    const weight = currentVoter.role === 'kepala_desa' ? 2 : 1;
    const nextVotes: Record<string, number> = { ...secretVotes };
    let nextKepalaChoice = kepalaChoiceId;
    let nextAbstain = abstainCount;

    if (selectedChoice === 'abstain') {
      nextAbstain += 1;
    } else {
      nextVotes[selectedChoice] = (nextVotes[selectedChoice] ?? 0) + weight;
      if (currentVoter.role === 'kepala_desa') {
        nextKepalaChoice = selectedChoice;
      }
    }

    const nextIdx = voterIdx + 1;
    if (nextIdx >= alivePlayers.length) {
      // Last alive player finished! Now calculate and reveal final tally with Cincin Purnama animation.
      onSubmitVote({
        votesByTarget: nextVotes,
        kepalaDesaChoiceId: nextKepalaChoice,
        abstainCount: nextAbstain,
        totalVoters: alivePlayers.length,
      });
      return;
    }

    setSecretVotes(nextVotes);
    setKepalaChoiceId(nextKepalaChoice);
    setAbstainCount(nextAbstain);
    setSelectedChoice(null);
    setVoterIdx(nextIdx);
    setStage('handoff');
  };

  // =========================================================================
  // STAGE 3.5: DEDICATED KEPALA DESA TIE-BREAKER (30 SECONDS!)
  // =========================================================================
  if (voteResult && voteResult.needsKepalaDesaTieBreak) {
    const tiedPlayers = voteResult.tiedCandidateIds
      .map((id) => gameState.players.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    return (
      <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        <div className="flex items-center justify-between text-xs text-[#e9e6f4]/75">
          <span className="px-3 py-1 rounded-full border border-[#f0b45a]/50 bg-[#2a1650]/80 text-[#fde68a] font-semibold">
            Voting Seri • Penentuan Kepala Desa
          </span>
          <span
            className={`px-3 py-1 rounded-full border font-mono font-bold tabular-nums inline-flex items-center gap-1 ${
              tieBreakSecondsLeft <= 10
                ? 'border-[#c2284b] bg-[#c2284b]/25 text-[#fecdd3]'
                : 'border-[#f0b45a]/45 bg-[#0b0a1a]/75 text-[#f0b45a]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {tieBreakSecondsLeft}d
          </span>
        </div>

        <main className="my-auto py-5 space-y-4">
          <section className="rounded-3xl border-2 border-[#f0b45a]/70 bg-[#0b0a1a]/90 backdrop-blur-md p-6 text-center space-y-4 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#f0b45a]/20 border border-[#f0b45a]/60 flex items-center justify-center text-[#f0b45a]">
              <Crown className="w-8 h-8" />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-[0.22em] text-[#f0b45a] font-semibold">
                Suara Desa Seri!
              </p>
              <h2 className="font-storybook text-4xl text-[#e9e6f4]">
                Keputusan {kepalaDesa?.name ?? 'Kepala Desa'}
              </h2>
              <p className="text-sm text-[#e9e6f4]/80 leading-relaxed">
                Perolehan suara teratas imbang. Sebagai <strong>Kepala Desa</strong>, kamu punya{' '}
                <strong>{tieBreakSecondsLeft} detik</strong> untuk menentukan siapa yang dieksekusi di antara kandidat seri berikut:
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1 text-left">
              {tiedPlayers.map((p) => {
                const active = tieBreakChoice === p.id;
                const votes = voteSummary?.votesByTarget[p.id] ?? 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setTieBreakChoice(p.id)}
                    className={`min-h-[60px] px-3.5 py-3 rounded-2xl border transition flex flex-col justify-between gap-1 cursor-pointer ${
                      active
                        ? 'border-[#c2284b] bg-[#c2284b]/30 text-[#fecdd3] ring-1 ring-[#c2284b]'
                        : 'border-[#e9e6f4]/18 bg-[#2a1650]/55 text-[#e9e6f4] hover:border-[#f0b45a]/55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-semibold truncate">{p.name}</span>
                      {active && <Check className="w-4 h-4 shrink-0" />}
                    </div>
                    <span className="text-[11px] text-[#f0b45a]">{votes} suara (Seri)</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setTieBreakChoice('mercy')}
              className={`w-full min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                tieBreakChoice === 'mercy'
                  ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#fde68a]'
                  : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
              }`}
            >
              Bebaskan Semua (Tidak Ada Eksekusi)
            </button>

            <button
              type="button"
              disabled={tieBreakChoice === null}
              onClick={() => {
                soundEngine.play('vote-reveal', soundEnabled);
                onKepalaDesaTieBreak(tieBreakChoice === 'mercy' ? null : tieBreakChoice);
              }}
              className="w-full min-h-[52px] rounded-2xl font-semibold text-base text-[#0b0a1a] disabled:opacity-40 cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
            >
              Tetapkan Keputusan Kepala Desa
            </button>
          </section>
        </main>
      </div>
    );
  }

  // =========================================================================
  // STAGE 4: FINAL VOTE LEADERBOARD & EXECUTION REVEAL
  // =========================================================================
  if (voteResult) {
    const executed = voteResult.executedPlayerId
      ? gameState.players.find((p) => p.id === voteResult.executedPlayerId)
      : null;
    const pendingHunter = pendingHunterId
      ? gameState.players.find((p) => p.id === pendingHunterId)
      : null;

    const leaderboard = Object.entries(voteSummary?.votesByTarget ?? {})
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
    const maxVoteCount = leaderboard[0]?.[1] ?? 1;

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
        <div className="flex items-center justify-between text-xs text-[#e9e6f4]/75">
          <span className="px-3 py-1 rounded-full border border-[#e9e6f4]/20 bg-[#0b0a1a]/65">
            Hasil Voting Rahasia • Hari ke-{gameState.round}
          </span>
          {voteSummary && (
            <span className="text-[#e9e6f4]/65">
              {voteSummary.totalVoters} pemilih selesai
            </span>
          )}
        </div>

        <main className="my-auto py-5 space-y-4">
          {/* Primary Verdict Card */}
          <section className="anim-victim-reveal rounded-3xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/88 backdrop-blur-md p-6 text-center space-y-4 shadow-2xl">
            <div
              className={`w-16 h-16 mx-auto rounded-2xl border flex items-center justify-center ${
                executed
                  ? 'border-[#c2284b]/70 bg-[#c2284b]/20 text-[#fda4af]'
                  : 'border-[#f0b45a]/45 bg-[#2a1650]/80 text-[#f0b45a]'
              }`}
            >
              {executed ? <Skull className="w-8 h-8" /> : <Gavel className="w-8 h-8" />}
            </div>

            {executed ? (
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-widest text-[#fda4af]">
                  Suara Terbanyak — Dieksekusi
                </p>
                <h2 className="font-storybook text-4xl text-[#e9e6f4]">{executed.name}</h2>
                <div className="pt-1 space-y-1.5">
                  {hideDeadRoles ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#e9e6f4]/75">
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Fraksi &amp; Peran Dirahasiakan</span>
                    </span>
                  ) : (
                    <>
                      <div>
                        <TeamFactionBadge team={executed.team} />
                      </div>
                      <p className="text-[11px] text-[#e9e6f4]/55">
                        Peran asli dirahasiakan hingga akhir permainan
                      </p>
                    </>
                  )}
                </div>
                {voteResult.decidedByKepalaDesa && (
                  <p className="text-xs text-[#fde68a] pt-1">
                    Suara seri ditentukan otomatis oleh pilihan Kepala Desa.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <h2 className="font-storybook text-3xl text-[#f0b45a]">
                  {voteResult.isTie ? 'Voting Seri!' : 'Tidak Ada Eksekusi'}
                </h2>
                <p className="text-sm text-[#e9e6f4]/80">
                  Tidak ada warga yang dieksekusi siang ini. Desa bersiap menyambut malam berikutnya.
                </p>
              </div>
            )}

            {/* Chain deaths (e.g., lover heartbreak) */}
            {voteResult.deaths.length > 1 && (
              <div className="space-y-2 pt-2 text-left">
                {voteResult.deaths
                  .filter((d) => d.playerId !== executed?.id)
                  .map((d) => {
                    const p = gameState.players.find((pl) => pl.id === d.playerId);
                    if (!p) return null;
                    return (
                      <div
                        key={d.playerId}
                        className="rounded-2xl border border-[#f472b6]/45 bg-[#f472b6]/14 p-3 flex items-center justify-between text-xs"
                      >
                        <span className="text-[#fbcfe8]">
                          <strong>{p.name}</strong> ikut gugur (
                          {d.cause === 'patah_hati' ? 'patah hati' : d.cause})
                        </span>
                        {hideDeadRoles ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#e9e6f4]/70">
                            <EyeOff className="w-3 h-3" />
                            <span>Dirahasiakan</span>
                          </span>
                        ) : (
                          <TeamFactionBadge team={p.team} />
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </section>

          {/* Rekapitulasi Suara Terbanyak (revealed ONLY now at the end!) */}
          <section className="rounded-3xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/78 backdrop-blur-md p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-storybook text-xl text-[#e9e6f4]">
                Rekap Perolehan Suara
              </h3>
              {voteSummary && voteSummary.abstainCount > 0 && (
                <span className="text-xs text-[#e9e6f4]/60">
                  Abstain: {voteSummary.abstainCount}
                </span>
              )}
            </div>

            {leaderboard.length === 0 ? (
              <p className="text-xs text-[#e9e6f4]/65">
                Semua pemain memilih abstain pada sesi voting ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {leaderboard.map(([playerId, count], idx) => {
                  const player = gameState.players.find((p) => p.id === playerId);
                  if (!player) return null;
                  const pct = Math.max(12, Math.round((count / maxVoteCount) * 100));
                  const isTop = executed?.id === playerId || (idx === 0 && count === maxVoteCount);

                  return (
                    <div key={playerId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`font-semibold ${
                            isTop ? 'text-[#fda4af]' : 'text-[#e9e6f4]/85'
                          }`}
                        >
                          {idx + 1}. {player.name}
                        </span>
                        <span className="font-bold tabular-nums text-[#f0b45a]">
                          {count} suara
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#2a1650]/75 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${pct}%`,
                            background: isTop
                              ? 'linear-gradient(90deg, #c2284b, #f0b45a)'
                              : 'linear-gradient(90deg, #5a1d4e, #8b5cf6)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Pemburu shot if Pemburu got voted out */}
          {pendingHunter && alivePlayers.length > 0 && (
            <section className="rounded-3xl border-2 border-[#fb923c] bg-[#1a0d18]/92 p-5 space-y-4 shadow-2xl">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#fb923c]/20 border border-[#fb923c]/60 flex items-center justify-center text-[#fb923c]">
                  <Target className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-storybook text-2xl text-[#fdba74]">
                    Tembakan Terakhir Pemburu!
                  </h3>
                  <p className="text-xs text-[#e9e6f4]/80">
                    <strong>{pendingHunter.name}</strong> dieksekusi dan menembak satu pemain hidup sebelum tumbang.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {alivePlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setHunterTargetId(p.id)}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-sm font-medium text-left transition cursor-pointer ${
                      hunterTargetId === p.id
                        ? 'border-[#fb923c] bg-[#fb923c]/25 text-[#ffedd5]'
                        : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/70 text-[#e9e6f4]'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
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
                      subtitle: `${pendingHunter.name} melepaskan tembakan balasannya.`,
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
                onClick={onNextNight}
                className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#e9e6f4] bg-[#c2284b] shadow-xl hover:brightness-110 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Moon className="w-5 h-5" />
                <span>Masuk Malam ke-{gameState.round + 1}</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // STAGE 1: DISCUSSION SCREEN BEFORE SECRET PER-PLAYER VOTING
  // =========================================================================
  if (stage === 'discussion') {
    return (
      <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        <header className="flex items-center justify-between gap-2">
          <span className="text-xs uppercase tracking-widest text-[#f0b45a] font-semibold">
            Diskusi Siang • Hari ke-{gameState.round}
          </span>
          <button
            type="button"
            onClick={() =>
              narrator.speakEntry(
                pickScriptEntry(GENERAL_SCRIPTS.votingStart, gameState.round),
                { ...narratorOpts, cue: 'soft-chime' }
              )
            }
            className="min-h-[40px] px-3 rounded-xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/65 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-[#f0b45a]" />
            <span>Ulangi Suara</span>
          </button>
        </header>

        <main className="my-auto py-5 space-y-4">
          {/* Timer & Prompt Card */}
          <section className="rounded-3xl border border-[#e9e6f4]/16 bg-[#0b0a1a]/82 backdrop-blur-md p-6 text-center space-y-5 shadow-2xl">
            <div className="space-y-1.5">
              <h2 className="font-storybook text-4xl text-[#e9e6f4]">
                Waktunya Berdiskusi
              </h2>
              <p className="text-sm text-[#e9e6f4]/80 leading-relaxed">
                Saling tanya, cari kejanggalan, lalu mulai voting rahasia satu per satu. Pilihan tiap pemain tidak akan ditampilkan sampai semua selesai.
              </p>
            </div>

            {/* Discussion Timer (auto-running, anti-skip!) */}
            <div className="rounded-2xl border border-[#f0b45a]/30 bg-[#2a1650]/55 p-4 space-y-2">
              <div className="flex items-center justify-center gap-2">
                <Clock className="w-5 h-5 text-[#f0b45a]" />
                <span
                  className={`font-mono text-4xl font-bold tabular-nums ${
                    secondsLeft <= 15 ? 'text-[#fda4af]' : 'text-[#e9e6f4]'
                  }`}
                >
                  {formatTime(secondsLeft)}
                </span>
              </div>
              <p className="text-xs text-[#e9e6f4]/75">
                {secondsLeft > 0
                  ? 'Gunakan seluruh waktu diskusi sebelum sesi voting dibuka.'
                  : 'Waktu diskusi selesai! Silakan mulai voting rahasia.'}
              </p>
            </div>

            {kepalaDesa && (
              <div className="rounded-xl border border-[#f0b45a]/35 bg-[#f0b45a]/12 px-3 py-2.5 text-xs text-[#fde68a] flex items-center justify-center gap-2">
                <Crown className="w-4 h-4 shrink-0" />
                <span>
                  Suara <strong>{kepalaDesa.name}</strong> (Kepala Desa) otomatis bernilai 2 &amp; penentu seri.
                </span>
              </div>
            )}
          </section>

          {/* Alive Players List */}
          <section className="rounded-2xl border border-[#e9e6f4]/14 bg-[#0b0a1a]/72 p-4 space-y-2.5">
            <div className="text-xs text-[#e9e6f4]/75 font-semibold inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#f0b45a]" />
              <span>Peserta Voting ({alivePlayers.length} warga hidup)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {alivePlayers.map((p) => (
                <span
                  key={p.id}
                  className="text-xs px-2.5 py-1 rounded-full border border-[#e9e6f4]/15 bg-[#2a1650]/65 text-[#e9e6f4] inline-flex items-center gap-1"
                >
                  {p.role === 'kepala_desa' && <Crown className="w-3 h-3 text-[#f0b45a]" />}
                  <span>{p.name}</span>
                </span>
              ))}
            </div>
          </section>
        </main>

        <div className="pt-2">
          <button
            type="button"
            disabled={secondsLeft > 0}
            onClick={handleBeginSecretVoting}
            className="w-full min-h-[54px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-xl hover:brightness-105 active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed transition flex items-center justify-center gap-2 cursor-pointer"
            style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
          >
            <Lock className="w-5 h-5" />
            <span>
              {secondsLeft > 0
                ? `Diskusi Berlangsung (${formatTime(secondsLeft)})`
                : `Mulai Voting Rahasia (${alivePlayers.length} Pemain)`}
            </span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STAGE 2 & 3: PER-PLAYER SECRET HANDOFF & BALLOT PICK
  // =========================================================================
  const currentVoter = alivePlayers[voterIdx];
  if (!currentVoter) return null;

  const isLastVoter = voterIdx + 1 >= alivePlayers.length;
  const candidates = alivePlayers.filter((p) => p.id !== currentVoter.id);

  if (stage === 'handoff') {
    return (
      <div
        key={`vote-handoff-${voterIdx}`}
        className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col justify-between anim-mist-wipe"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[#e9e6f4]/75">
            <span className="uppercase tracking-widest text-[#f0b45a] font-semibold">
              Voting Rahasia • Hari ke-{gameState.round}
            </span>
            <span>
              Pemilih {voterIdx + 1} dari {alivePlayers.length}
            </span>
          </div>
          <WaitingMoonPips
            readyCount={voterIdx}
            totalCount={alivePlayers.length}
            label={`${voterIdx} dari ${alivePlayers.length} suara sudah dikunci secara rahasia`}
          />
        </div>

        <main className="my-auto py-6">
          <div className="rounded-3xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/86 backdrop-blur-md p-7 text-center space-y-6 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2a1650]/90 border border-[#f0b45a]/45 flex items-center justify-center text-[#f0b45a]">
              <EyeOff className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.22em] text-[#e9e6f4]/60">
                Oper Perangkat Ke
              </p>
              <h2 className="font-storybook text-4xl text-[#f0b45a] break-words">
                {currentVoter.name}
              </h2>
              <p className="text-sm text-[#e9e6f4]/78 max-w-xs mx-auto leading-relaxed">
                Pastikan pemain lain tidak mengintip layar. Pilihanmu tetap rahasia hingga pemain terakhir selesai memilih.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStage('pick')}
              className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-lg hover:brightness-105 transition cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
            >
              Saya {currentVoter.name}, Pilih Suara
            </button>
          </div>
        </main>

        <p className="text-center text-xs text-[#e9e6f4]/50">
          Jangan sebutkan pilihanmu sebelum hasil akhir diumumkan.
        </p>
      </div>
    );
  }

  // Stage 3: Secret Ballot Pick
  return (
    <div
      key={`vote-pick-${voterIdx}`}
      className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col anim-mist-wipe"
    >
      <header className="space-y-2 pb-4">
        <div className="flex items-center justify-between text-xs text-[#e9e6f4]/75">
          <span className="uppercase tracking-widest text-[#f0b45a] font-semibold">
            Suara Rahasia ({voterIdx + 1}/{alivePlayers.length})
          </span>
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded-lg border font-mono text-xs tabular-nums inline-flex items-center gap-1 ${
                voteSecondsLeft <= 10
                  ? 'border-[#c2284b] bg-[#c2284b]/25 text-[#fecdd3]'
                  : 'border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#fde68a]'
              }`}
            >
              <Clock className="w-3 h-3" />
              {voteSecondsLeft}d
            </span>
            <span className="inline-flex items-center gap-1 text-[#e9e6f4]/65">
              <Lock className="w-3.5 h-3.5" /> Privat
            </span>
          </div>
        </div>

        <h2 className="font-storybook text-3xl text-[#e9e6f4]">
          Giliran {currentVoter.name}
        </h2>
        <p className="text-xs text-[#e9e6f4]/75">
          Siapa yang ingin kamu eksekusi hari ini? Jangan beri tahu siapa pun.
        </p>

        {currentVoter.role === 'kepala_desa' && (
          <div className="rounded-xl border border-[#f0b45a]/45 bg-[#f0b45a]/15 px-3 py-2 text-xs text-[#fde68a] flex items-center gap-2">
            <Crown className="w-4 h-4 shrink-0" />
            <span>Suaramu sebagai Kepala Desa bernilai 2 dan menjadi penentu jika seri.</span>
          </div>
        )}
      </header>

      <main className="flex-1 pb-6 space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          {candidates.map((p) => {
            const active = selectedChoice === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedChoice(p.id)}
                className={`min-h-[54px] px-3.5 py-3 rounded-2xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                  active
                    ? 'border-[#c2284b] bg-[#c2284b]/30 text-[#fecdd3] ring-1 ring-[#c2284b]'
                    : 'border-[#e9e6f4]/16 bg-[#0b0a1a]/78 text-[#e9e6f4] hover:border-[#f0b45a]/50'
                }`}
              >
                <div className="text-sm font-semibold truncate flex items-center gap-1.5">
                  {p.role === 'kepala_desa' && (
                    <Crown className="w-3.5 h-3.5 text-[#f0b45a] shrink-0" />
                  )}
                  <span className="truncate">{p.name}</span>
                </div>
                {active && <Check className="w-4 h-4 shrink-0 text-[#fda4af]" />}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setSelectedChoice('abstain')}
          className={`w-full min-h-[48px] px-4 py-2.5 rounded-2xl border text-xs font-semibold transition flex items-center justify-center gap-2 cursor-pointer ${
            selectedChoice === 'abstain'
              ? 'border-[#f0b45a] bg-[#f0b45a]/22 text-[#fde68a]'
              : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/65 text-[#e9e6f4]/75 hover:border-[#e9e6f4]/35'
          }`}
        >
          <span>Abstain / Tidak Memilih Siapa Pun</span>
          {selectedChoice === 'abstain' && <Check className="w-4 h-4" />}
        </button>
      </main>

      <div className="sticky bottom-3 pt-2">
        <button
          type="button"
          onClick={handleLockSecretVote}
          disabled={selectedChoice === null}
          className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-xl hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center justify-center gap-2 cursor-pointer"
          style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
        >
          {isLastVoter ? (
            <>
              <Gavel className="w-5 h-5" />
              <span>Kunci Suara &amp; Hitung Hasil</span>
            </>
          ) : (
            <>
              <EyeOff className="w-5 h-5" />
              <span>Kunci Suara &amp; Oper ke Pemain Berikutnya</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
