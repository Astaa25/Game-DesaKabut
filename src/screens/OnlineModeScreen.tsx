import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Gavel,
  Globe,
  Heart,
  Lock,
  LogOut,
  MessageCircle,
  Minus,
  Moon,
  Play,
  Plus,
  RotateCcw,
  Send,
  Share2,
  Shield,
  Skull,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Users,
  Volume2,
  Wand2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { AtmosphereMood } from '../components/AtmosphereBackground';
import {
  KillDeathOverlay,
  type KillDeathKind,
} from '../components/KillDeathEffects';
import {
  LoadingOverlay,
  type LoadingOverlayKind,
  TwilightSkeletonList,
  WaitingMoonPips,
} from '../components/LoadingOverlays';
import {
  CardBackArt,
  getTeamBadgeClass,
  getTeamLabel,
  RoleIcon,
  RoleSummaryBadge,
  TeamFactionBadge,
} from '../components/RoleVisuals';
import {
  getRoleControlStatus,
  getSpecialCardsCount,
  getUsedWolfQuota,
  getWolfQuota,
  MIN_PLAYERS,
  updateRoleCount,
  validateComposition,
} from '../engine/composition';
import { narrator, type VoiceProfile } from '../engine/narrator';
import { GENERAL_SCRIPTS, pickScriptEntry } from '../engine/narratorScripts';
import type { OnlineRoomView, OnlineVoiceMode } from '../engine/onlineTypes';
import { isWolfPackRole, ROLE_ORDER_BY_TEAM, ROLES } from '../engine/roles';
import { soundEngine } from '../engine/soundEffects';
import type { RoleId } from '../engine/types';
import {
  convexApi,
  getOrCreateSessionId,
  getSavedOnlineName,
  getSavedOnlineRoom,
  isConvexConfigured,
  saveOnlineName,
  saveOnlineRoom,
} from '../lib/convexApi';

interface OnlineModeScreenProps {
  initialRoomCode?: string;
  soundEnabled: boolean;
  fastMode: boolean;
  voiceProfile: VoiceProfile;
  browserVoiceURI: string;
  onMoodChange: (mood: AtmosphereMood) => void;
  onBackHome: () => void;
}

const WOLF_QUICK_PHRASES = [
  'Incar ini!',
  'Setuju!',
  'Ganti target?',
  'Hati-hati Dokter',
];

function formatConvexError(err: unknown, fallback: string): string {
  if (err instanceof ConvexError) {
    if (typeof err.data === 'string' && err.data.trim()) return err.data;
    if (err.data && typeof err.data === 'object' && 'message' in err.data) {
      return String((err.data as { message: unknown }).message);
    }
  }
  if (err instanceof Error && err.message) {
    const cleaned = err.message
      .replace(/^\[CONVEX [^\]]+\]\s*/i, '')
      .replace(/^\[Request ID: [^\]]+\]\s*/i, '')
      .replace(/^Uncaught (Convex)?Error:\s*/i, '')
      .trim();
    if (cleaned && !cleaned.toLowerCase().includes('server error called by client')) {
      return cleaned;
    }
  }
  return fallback;
}

function usePhaseCountdown(
  phaseEndsAt: number | null,
  serverNow: number | null
): number | null {
  const offsetRef = useRef(0);

  useEffect(() => {
    if (serverNow) {
      offsetRef.current = serverNow - Date.now();
    }
  }, [serverNow]);

  const [secLeft, setSecLeft] = useState<number | null>(() => {
    if (!phaseEndsAt) return null;
    const nowEst = serverNow ?? Date.now();
    return Math.max(0, Math.ceil((phaseEndsAt - nowEst) / 1000));
  });

  useEffect(() => {
    if (!phaseEndsAt) {
      setSecLeft(null);
      return;
    }
    const tick = () => {
      const syncedNow = Date.now() + offsetRef.current;
      setSecLeft(Math.max(0, Math.ceil((phaseEndsAt - syncedNow) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 400);
    return () => window.clearInterval(id);
  }, [phaseEndsAt, serverNow]);

  return secLeft;
}

function formatTimerMMSS(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Fallback setup guide if VITE_CONVEX_URL is not configured yet in .env.local / Vercel.
 */
const ConvexNotConfiguredView: React.FC<{ onBackHome: () => void }> = ({
  onBackHome,
}) => {
  const [demoState, setDemoState] = useState<'idle' | 'connecting' | 'sleep'>('idle');
  const [copiedCmd, setCopiedCmd] = useState(false);

  const runDemo = () => {
    setDemoState('connecting');
    window.setTimeout(() => setDemoState('idle'), 2000);
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-6 min-h-dvh flex flex-col space-y-5 anim-mist-wipe">
      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/75 text-sm text-[#e9e6f4] hover:border-[#f0b45a]/50 transition inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Beranda</span>
        </button>
        <span className="text-xs px-3 py-1 rounded-full bg-[#5a1d4e] border border-[#f0b45a]/40 text-[#fde68a] font-semibold">
          Convex Backend Siap
        </span>
      </header>

      <main className="my-auto space-y-4">
        <section className="rounded-3xl border border-[#f0b45a]/35 bg-[#0b0a1a]/84 backdrop-blur-md p-6 space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-[#2a1650]/90 border border-[#f0b45a]/45 flex items-center justify-center text-[#f0b45a]">
            <Globe className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-storybook text-3xl text-[#e9e6f4]">
              Aktifkan Mode Online (Convex)
            </h1>
            <p className="text-sm text-[#e9e6f4]/80 leading-relaxed">
              Seluruh kode server Mode Online (<code>convex/schema.ts</code>,{' '}
              <code>convex/rooms.ts</code>, dan <code>convex/crons.ts</code>) sudah terpasang.
              Tinggal hubungkan ke proyek Convex gratis milikmu:
            </p>
          </div>

          <ol className="space-y-2.5 text-xs text-[#e9e6f4]/85 bg-[#2a1650]/45 border border-[#e9e6f4]/14 rounded-2xl p-4">
            <li>
              <strong className="text-[#f0b45a]">1. Jalankan di terminal:</strong>{' '}
              <code className="px-2 py-0.5 rounded bg-[#0b0a1a] text-[#fde68a]">
                npx convex dev
              </code>{' '}
              (login gratis via GitHub, otomatis mengisi <code>VITE_CONVEX_URL</code> di{' '}
              <code>.env.local</code>).
            </li>
            <li>
              <strong className="text-[#f0b45a]">2. Deploy ke Vercel:</strong> Jalankan{' '}
              <code className="px-2 py-0.5 rounded bg-[#0b0a1a] text-[#fde68a]">
                npx convex deploy
              </code>{' '}
              lalu masukkan <code>VITE_CONVEX_URL</code> ke Environment Variables di dashboard
              Vercel.
            </li>
            <li>
              <strong className="text-[#f0b45a]">3. Muat ulang halaman ini</strong> — tombol Buat
              Room &amp; Gabung Room 4 huruf langsung aktif secara realtime!
            </li>
          </ol>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText('npx convex dev');
                setCopiedCmd(true);
                window.setTimeout(() => setCopiedCmd(false), 1800);
              }}
              className="min-h-[46px] px-3 py-2 rounded-2xl font-semibold text-xs text-[#0b0a1a] flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
            >
              {copiedCmd ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCmd ? 'Disalin!' : 'Salin npx convex dev'}</span>
            </button>

            <button
              type="button"
              onClick={runDemo}
              className="min-h-[46px] px-3 py-2 rounded-2xl border border-[#e9e6f4]/25 bg-[#2a1650]/75 text-xs font-semibold text-[#e9e6f4] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wifi className="w-4 h-4 text-[#f0b45a]" />
              <span>Tes Animasi Loading</span>
            </button>
          </div>
        </section>

        <button
          type="button"
          onClick={() => setDemoState((s) => (s === 'sleep' ? 'idle' : 'sleep'))}
          className="w-full min-h-[44px] rounded-2xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-xs text-[#e9e6f4]/80 hover:border-[#f0b45a]/40 transition cursor-pointer"
        >
          {demoState === 'sleep'
            ? 'Tutup Pratinjau Layar Tidur Malam'
            : 'Lihat Pratinjau Layar Tidur Desa (Anti-Bocor)'}
        </button>

        {demoState === 'sleep' && (
          <section className="rounded-3xl border border-[#5a1d4e]/60 bg-[#0b0a1a]/88 p-6 text-center space-y-4 anim-mist-wipe">
            <Sparkles className="w-6 h-6 mx-auto text-[#f0b45a]" />
            <div className="space-y-1">
              <h2 className="font-storybook text-2xl text-[#e9e6f4]">
                Desa sedang terlelap di balik kabut...
              </h2>
              <p className="text-xs text-[#e9e6f4]/70">
                Pemain yang tidak beraksi melihat layar ini agar peran aktif tidak bocor.
              </p>
            </div>
            <WaitingMoonPips readyCount={4} totalCount={7} label="4 dari 7 aksi selesai" />
          </section>
        )}
      </main>

      {demoState === 'connecting' && (
        <LoadingOverlay
          kind="online-connect"
          roomCode="K L R M"
          title="Membuka gerbang Desa Kabut..."
          subtitle="Pratinjau animasi koneksi room Convex"
        />
      )}
    </div>
  );
};

/* ============================================================================
 * ACTIVE CONVEX ROOM VIEWER (rendered only inside ConvexProvider!)
 * ========================================================================== */
interface ConnectedRoomProps {
  code: string;
  sessionId: string;
  soundEnabled: boolean;
  fastMode: boolean;
  voiceProfile: VoiceProfile;
  browserVoiceURI: string;
  onMoodChange: (mood: AtmosphereMood) => void;
  onLeaveToEntry: () => void;
}

const ConnectedRoomView: React.FC<ConnectedRoomProps> = ({
  code,
  sessionId,
  soundEnabled,
  fastMode,
  voiceProfile,
  browserVoiceURI,
  onMoodChange,
  onLeaveToEntry,
}) => {
  const room = useQuery(convexApi.rooms.getRoomView, { code, sessionId });

  const heartbeatMut = useMutation(convexApi.rooms.heartbeat);
  const leaveRoomMut = useMutation(convexApi.rooms.leaveRoom);
  const toggleReadyMut = useMutation(convexApi.rooms.toggleReady);
  const updateSettingsMut = useMutation(convexApi.rooms.updateLobbySettings);
  const startGameMut = useMutation(convexApi.rooms.startGame);
  const pickCardMut = useMutation(convexApi.rooms.pickCard);
  const beginNightMut = useMutation(convexApi.rooms.beginNightFromPicking);
  const submitNightMut = useMutation(convexApi.rooms.submitNightAction);
  const sendWolfMsgMut = useMutation(convexApi.rooms.sendWolfMessage);
  const resolveNightMut = useMutation(convexApi.rooms.resolveNightPhase);
  const submitHunterMut = useMutation(convexApi.rooms.submitHunterShot);
  const startVotingMut = useMutation(convexApi.rooms.startVoting);
  const submitVoteMut = useMutation(convexApi.rooms.submitVote);
  const resolveVoteMut = useMutation(convexApi.rooms.resolveVotePhase);
  const submitTieBreakMut = useMutation(convexApi.rooms.submitKepalaDesaTieBreak);
  const startNextNightMut = useMutation(convexApi.rooms.startNextNight);
  const restartLobbyMut = useMutation(convexApi.rooms.restartLobby);

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [transitionLoader, setTransitionLoader] = useState<{
    kind: LoadingOverlayKind;
    title?: string;
    subtitle?: string;
  } | null>(null);
  const [killCinematic, setKillCinematic] = useState<{
    kind: KillDeathKind;
    title: string;
    subtitle?: string;
    victimNames?: string[];
  } | null>(null);

  // Privacy Eye Toggle (DEFAULT HIDDEN so nobody peeking sees your role!)
  const [roleVisible, setRoleVisible] = useState(false);
  const [roleSheetOpen, setRoleSheetOpen] = useState(false);
  const [morningPeramalOpen, setMorningPeramalOpen] = useState(false);

  // Picking card local UI state
  const [cardFlipped, setCardFlipped] = useState(false);
  const [hidePickedCard, setHidePickedCard] = useState(false);
  const [grabbingSlot, setGrabbingSlot] = useState<number | null>(null);

  // Night action local selection state
  const [nightTargets, setNightTargets] = useState<string[]>([]);
  const [alfaConvert, setAlfaConvert] = useState(false);
  const [whiteWolfTarget, setWhiteWolfTarget] = useState<string | null>(null);
  const [witchHealId, setWitchHealId] = useState<string | null>(null);
  const [witchPoisonId, setWitchPoisonId] = useState<string | null>(null);

  // Werewolf private chat input
  const [wolfMsgInput, setWolfMsgInput] = useState('');
  const wolfChatEndRef = useRef<HTMLDivElement | null>(null);

  // Voting, tie-break & hunter local selection
  const [voteChoice, setVoteChoice] = useState<string | 'abstain' | null>(null);
  const [tieBreakChoice, setTieBreakChoice] = useState<string | 'mercy' | null>(null);
  const [hunterChoice, setHunterChoice] = useState<string | null>(null);

  const prevStatusRef = useRef<string | null>(null);
  const prevAliveRef = useRef<boolean>(true);
  const prevDeathCountRef = useRef<number>(0);
  const secLeft = usePhaseCountdown(room?.phaseEndsAt ?? null, room?.serverNow ?? null);

  // Keep player alive / detect host failover via heartbeat every 12s
  useEffect(() => {
    heartbeatMut({ code, sessionId }).catch(() => {});
    const id = window.setInterval(() => {
      heartbeatMut({ code, sessionId }).catch(() => {});
    }, 12_000);
    return () => window.clearInterval(id);
  }, [code, sessionId, heartbeatMut]);

  // Auto-scroll wolf chat to newest message
  useEffect(() => {
    wolfChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room?.me?.wolfChat?.length]);

  // Hydrate wolf draft selections when reconnecting into Night phase
  useEffect(() => {
    if (
      room?.status === 'night' &&
      room.me &&
      room.me.myWolfDraftTargets.length > 0 &&
      nightTargets.length === 0
    ) {
      setNightTargets(room.me.myWolfDraftTargets);
      setAlfaConvert(room.me.myWolfDraftAlfaConvert);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.status, room?.round]);

  // Auto-advance phases cleanly once server countdown hits 0 (anti-skip: no manual early skip!)
  useEffect(() => {
    if (!room || !room.me || secLeft !== 0 || !room.phaseEndsAt) return;
    if (room.status === 'morning' && (room.winner || room.morningSummary?.pendingHunterPlayerId)) {
      return;
    }

    const triggerAdvance = () => {
      if (room.status === 'night') {
        resolveNightMut({ code, sessionId }).catch(() => {});
      } else if (room.status === 'morning') {
        startVotingMut({ code, sessionId }).catch(() => {});
      } else if (room.status === 'voting') {
        resolveVoteMut({ code, sessionId }).catch(() => {});
      } else if (room.status === 'tiebreak') {
        submitTieBreakMut({ code, sessionId }).catch(() => {});
      }
    };

    // Stagger host vs non-host to avoid duplicate race storms while still surviving host lag
    const initialDelay = room.me.isHost ? 450 : 1650;
    const t1 = window.setTimeout(triggerAdvance, initialDelay);
    const t2 = window.setTimeout(triggerAdvance, initialDelay + 2200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [
    room?.status,
    room?.round,
    room?.phaseEndsAt,
    room?.winner,
    room?.morningSummary?.pendingHunterPlayerId,
    room?.me?.isHost,
    secLeft,
    code,
    sessionId,
    resolveNightMut,
    startVotingMut,
    resolveVoteMut,
    submitTieBreakMut,
  ]);

  // Helper: should this device play general Voice Over according to PRD 6.3 voiceMode?
  const shouldSpeakOnThisDevice = (r: OnlineRoomView): boolean => {
    if (!soundEnabled) return false;
    if (r.voiceMode === 'off') return false;
    if (r.voiceMode === 'host_only') return Boolean(r.me?.isHost);
    return true;
  };

  // Detect hunter mid-phase kills (when death count increases within morning or vote_result)
  useEffect(() => {
    if (!room) return;
    const currentDeaths =
      room.status === 'morning'
        ? room.morningSummary?.deaths ?? []
        : room.status === 'vote_result'
          ? room.voteSummary?.deaths ?? []
          : [];

    if (
      prevStatusRef.current === room.status &&
      currentDeaths.length > prevDeathCountRef.current
    ) {
      const newlyDead = currentDeaths.slice(prevDeathCountRef.current);
      const hunterDeath = newlyDead.find((d) => d.cause === 'pemburu');
      if (hunterDeath) {
        const names = newlyDead
          .map((d) => room.players.find((p) => p.playerId === d.playerId)?.name)
          .filter((n): n is string => Boolean(n));
        const iDiedJustNow = Boolean(
          room.me?.playerId && newlyDead.some((d) => d.playerId === room.me?.playerId)
        );
        setKillCinematic({
          kind: iDiedJustNow ? 'you-died' : 'hunter-shot',
          title: iDiedJustNow ? 'Kamu Terkena Tembakan!' : 'Tembakan Terakhir Pemburu!',
          subtitle: iDiedJustNow
            ? 'Pemburu menarikmu gugur bersamanya. Kamu kini di Mode Penonton.'
            : 'Sebelum tumbang, Pemburu melepaskan tembakan balasannya.',
          victimNames: names,
        });
      }
    }
    prevDeathCountRef.current = currentDeaths.length;
  }, [room]);

  // Phase transition animations, kill/death cinematics, atmosphere mood & Voice Over
  useEffect(() => {
    if (!room) return;
    const prev = prevStatusRef.current;
    const wasAlive = prevAliveRef.current;
    prevStatusRef.current = room.status;
    if (room.me) {
      prevAliveRef.current = room.me.alive;
    }

    // Atmosphere mood sync
    if (room.status === 'night') {
      const isWolfAwake = Boolean(
        room.me?.alive &&
          room.me?.role &&
          isWolfPackRole(room.me.role) &&
          !room.me.hasActedTonight
      );
      onMoodChange(isWolfAwake ? 'blood' : 'night');
    } else if (room.status === 'morning') {
      onMoodChange('morning');
    } else if (
      room.status === 'voting' ||
      room.status === 'tiebreak' ||
      room.status === 'vote_result'
    ) {
      onMoodChange('dusk');
    } else if (room.status === 'ended') {
      onMoodChange(room.winner?.winner === 'werewolf' ? 'blood' : 'morning');
    } else {
      onMoodChange('night');
    }

    if (prev && prev !== room.status) {
      // Reset local form selections on phase transitions
      setNightTargets([]);
      setAlfaConvert(false);
      setWhiteWolfTarget(null);
      setWitchHealId(null);
      setWitchPoisonId(null);
      setVoteChoice(null);
      setTieBreakChoice(null);
      setHunterChoice(null);
      setWolfMsgInput('');
      setRoleSheetOpen(false);
      setMorningPeramalOpen(false);
      if (room.status === 'picking') {
        setCardFlipped(false);
        setHidePickedCard(false);
        setGrabbingSlot(null);
        setRoleVisible(false);
      }

      const dur = (ms: number) => (fastMode ? Math.round(ms * 0.45) : ms);
      const triggerBrief = (
        kind: LoadingOverlayKind,
        ms: number,
        title?: string,
        subtitle?: string,
        after?: () => void
      ) => {
        setTransitionLoader({ kind, title, subtitle });
        window.setTimeout(() => {
          setTransitionLoader(null);
          after?.();
        }, dur(ms));
      };

      const canSpeak = shouldSpeakOnThisDevice(room);
      const voOpts = {
        enabled: canSpeak,
        humanNarrator: false,
        profile: voiceProfile,
        browserVoiceURI,
      };

      const justDied = Boolean(wasAlive && room.me && !room.me.alive);

      if (room.status === 'picking') {
        triggerBrief(
          'deck-shuffle',
          700,
          'Menggelar Kartu di Meja...',
          'Cepat rebut satu kartu tertutup sebelum habis!'
        );
      } else if (room.status === 'night') {
        triggerBrief(
          'night-fall',
          700,
          `Malam ke-${room.round} Tiba`,
          'Perhatikan layar masing-masing secara diam-diam'
        );
        narrator.speakEntry(pickScriptEntry(GENERAL_SCRIPTS.nightFall, room.round), {
          ...voOpts,
          cue: 'night-swell',
        });
      } else if (room.status === 'morning') {
        const deaths = room.morningSummary?.deaths ?? [];
        const victimNames = deaths
          .map((d) => room.players.find((p) => p.playerId === d.playerId)?.name)
          .filter((n): n is string => Boolean(n));

        triggerBrief(
          'dawn-rising',
          950,
          'Fajar Menyingsing...',
          'Server menyelesaikan seluruh peristiwa semalam',
          () => {
            if (justDied) {
              setKillCinematic({
                kind: 'you-died',
                title: 'Kamu Telah Gugur...',
                subtitle:
                  'Kegelapan malam merenggut nyawamu. Sekarang kamu memasuki Mode Penonton.',
                victimNames,
              });
            } else if (deaths.length > 0) {
              setKillCinematic({
                kind: 'wolf-kill',
                title: 'Serangan Semalam!',
                subtitle: `${deaths.length} warga Desa Kabut ditemukan gugur saat fajar tiba.`,
                victimNames,
              });
            }
          }
        );

        const dawn = pickScriptEntry(GENERAL_SCRIPTS.dawnBreak, room.round);
        if (deaths.length === 0) {
          narrator.speakSequence(
            [dawn, pickScriptEntry(GENERAL_SCRIPTS.peacefulMorning, room.round)],
            { ...voOpts, cue: 'dawn-chime' }
          );
        } else {
          narrator.speakSequence([dawn, GENERAL_SCRIPTS.tragicMorningIntro[0]], {
            ...voOpts,
            cue: 'dawn-chime',
          });
        }
      } else if (room.status === 'voting') {
        narrator.speakEntry(pickScriptEntry(GENERAL_SCRIPTS.votingStart, room.round), {
          ...voOpts,
          cue: 'soft-chime',
        });
      } else if (room.status === 'tiebreak') {
        triggerBrief(
          'vote-tally',
          750,
          'Suara Terbelah Seri!',
          'Kepala Desa memegang kuasa penentuan terakhir...'
        );
        soundEngine.play('vote-reveal', soundEnabled);
      } else if (room.status === 'vote_result') {
        const executedName = room.voteSummary?.executedName ?? null;
        triggerBrief(
          'vote-tally',
          750,
          'Menghitung Suara Desa...',
          'Membuka hasil voting rahasia',
          () => {
            if (justDied && executedName) {
              setKillCinematic({
                kind: 'you-died',
                title: 'Kamu Dieksekusi!',
                subtitle:
                  'Warga Desa Kabut memutuskan nasibmu hari ini. Kamu kini di Mode Penonton.',
                victimNames: [executedName],
              });
            } else if (executedName) {
              setKillCinematic({
                kind: 'execution',
                title: `${executedName} Dieksekusi!`,
                subtitle: 'Suara terbanyak telah menentukan hukuman siang ini.',
                victimNames: [executedName],
              });
            }
          }
        );

        if (room.voteSummary?.executedPlayerId) {
          narrator.speakEntry(GENERAL_SCRIPTS.votingExecutedIntro[0], {
            ...voOpts,
            cue: 'vote-reveal',
          });
        } else if (room.voteSummary?.isTie) {
          narrator.speakEntry(pickScriptEntry(GENERAL_SCRIPTS.votingTie, room.round), {
            ...voOpts,
            cue: 'vote-reveal',
          });
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.status, room?.round, room?.me?.hasActedTonight]);

  // Flip picked card smoothly once server confirms assignment
  useEffect(() => {
    if (room?.status === 'picking' && room.me?.pickedCard && room.me.role) {
      const id = window.setTimeout(() => setCardFlipped(true), 60);
      return () => window.clearTimeout(id);
    }
  }, [room?.status, room?.me?.pickedCard, room?.me?.role]);

  const safeRun = async (fn: () => Promise<unknown>) => {
    setErrorBanner(null);
    try {
      await fn();
    } catch (err) {
      setErrorBanner(
        formatConvexError(err, 'Terjadi kendala koneksi. Muat ulang halaman lalu coba lagi.')
      );
    }
  };

  const handleLeave = async () => {
    await leaveRoomMut({ code, sessionId }).catch(() => {});
    saveOnlineRoom('');
    onLeaveToEntry();
  };

  // Loading initial room query -> Jejak Cakar / Skeleton Senja
  if (room === undefined) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6 min-h-dvh space-y-5">
        <LoadingOverlay
          kind="online-connect"
          roomCode={code.split('').join(' ')}
          title="Menyambungkan ke Room..."
          subtitle="Sinkronisasi realtime Desa Kabut"
        />
        <TwilightSkeletonList count={4} />
      </div>
    );
  }

  // Room expired or deleted
  if (room === null || !room.me) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 min-h-dvh flex flex-col justify-center text-center space-y-4 anim-mist-wipe">
        <div className="rounded-3xl border border-[#c2284b]/55 bg-[#0b0a1a]/88 p-7 space-y-4">
          <WifiOff className="w-10 h-10 mx-auto text-[#fda4af]" />
          <h2 className="font-storybook text-3xl text-[#e9e6f4]">Room Tidak Tersedia</h2>
          <p className="text-sm text-[#e9e6f4]/75">
            Room <strong>{code}</strong> sudah berakhir atau kamu belum terdaftar di room ini.
          </p>
          <button
            type="button"
            onClick={() => {
              saveOnlineRoom('');
              onLeaveToEntry();
            }}
            className="w-full min-h-[48px] rounded-2xl bg-[#f0b45a] text-[#0b0a1a] font-semibold text-sm cursor-pointer"
          >
            Kembali ke Menu Room
          </button>
        </div>
      </div>
    );
  }

  const me = room.me;
  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${room.code}`
      : `?room=${room.code}`;

  // Role Peek Drawer (toggled via Eye icon in top bar!)
  const renderRoleSheet = () => {
    if (!roleSheetOpen || !me.role) return null;
    const def = ROLES[me.role];
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Kartu Peran Saya"
        className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0b0a1a]/82 backdrop-blur-md anim-mist-wipe"
        onClick={() => {
          setRoleSheetOpen(false);
          setRoleVisible(false);
        }}
      >
        <div
          className="w-full max-w-sm rounded-3xl border-2 p-6 text-center space-y-4 bg-[#0f0a21] shadow-2xl"
          style={{
            borderColor: `${def.accentHex}aa`,
            boxShadow: `0 0 38px ${def.accentHex}33`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${getTeamBadgeClass(
                def.team
              )}`}
            >
              {getTeamLabel(def.team)}
            </span>
            <button
              type="button"
              onClick={() => {
                setRoleSheetOpen(false);
                setRoleVisible(false);
              }}
              aria-label="Tutup kartu peran"
              className="w-9 h-9 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 flex items-center justify-center text-[#e9e6f4]/80 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="w-18 h-18 mx-auto rounded-2xl border-2 flex items-center justify-center"
            style={{
              backgroundColor: def.badgeBg,
              borderColor: `${def.accentHex}88`,
              color: def.accentHex,
            }}
          >
            <RoleIcon roleId={me.role} className="w-9 h-9" />
          </div>

          <div className="space-y-1.5">
            <h3 className="font-storybook text-4xl" style={{ color: def.accentHex }}>
              {def.name}
            </h3>
            <p className="text-xs text-[#e9e6f4]/85 leading-relaxed">{def.ability}</p>
            <p className="text-[11px] text-[#f0b45a]/90 pt-1">{def.winCondition}</p>
          </div>

          {me.peramalResult && (
            <div
              className="rounded-xl border p-3 space-y-1.5 text-center bg-[#180f33]"
              style={{ borderColor: `${ROLES[me.peramalResult.role].accentHex}88` }}
            >
              <div className="text-[11px] uppercase tracking-wider text-[#e9e6f4]/70">
                Terawangan Malam {room.round}: {me.peramalResult.targetName}
              </div>
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                <RoleSummaryBadge roleId={me.peramalResult.role} />
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getTeamBadgeClass(
                    me.peramalResult.team
                  )}`}
                >
                  {getTeamLabel(me.peramalResult.team)}
                </span>
              </div>
            </div>
          )}

          {me.loverName && (
            <div className="rounded-xl border border-[#f472b6]/45 bg-[#f472b6]/15 p-2.5 text-xs text-[#fbcfe8] inline-flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 fill-current" />
              <span>Kekasihmu: {me.loverName}</span>
            </div>
          )}

          {me.wolfTeammates.length > 0 && (
            <div className="rounded-xl border border-[#c2284b]/45 bg-[#c2284b]/14 p-2.5 text-xs text-[#fda4af]">
              Kawanan Werewolf:{' '}
              <strong>{me.wolfTeammates.map((w) => w.name).join(', ')}</strong>
            </div>
          )}

          {me.tukangTeammates.length > 0 && (
            <div className="rounded-xl border border-[#60a5fa]/45 bg-[#60a5fa]/14 p-2.5 text-xs text-[#bfdbfe]">
              Sesama Tukang:{' '}
              <strong>{me.tukangTeammates.map((t) => t.name).join(', ')}</strong>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setRoleSheetOpen(false);
              setRoleVisible(false);
            }}
            className="w-full min-h-[46px] rounded-2xl bg-[#2a1650] border border-[#f0b45a]/45 text-xs font-semibold text-[#fde68a] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <EyeOff className="w-4 h-4" />
            <span>Tutup Peran (Sembunyikan)</span>
          </button>
        </div>
      </div>
    );
  };

  const renderTopBar = () => (
    <header className="flex items-center justify-between gap-2 pb-3">
      <div className="flex items-center gap-1.5">
        <span className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#f0b45a]/45 bg-[#2a1650]/80 font-mono text-xs font-bold tracking-[0.2em] text-[#f0b45a]">
          {room.code}
        </span>
        {secLeft !== null &&
          (room.status === 'night' ||
            room.status === 'voting' ||
            room.status === 'morning' ||
            room.status === 'tiebreak') && (
            <span
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-mono font-semibold inline-flex items-center gap-1 tabular-nums ${
                secLeft <= 10
                  ? 'border-[#c2284b] bg-[#c2284b]/25 text-[#fecdd3]'
                  : 'border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#e9e6f4]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-[#f0b45a]" />
              {secLeft >= 60 ? formatTimerMMSS(secLeft) : `${secLeft}d`}
            </span>
          )}
      </div>

      <div className="flex items-center gap-1.5">
        {/* Eye / EyeOff Privacy Toggle for Own Role */}
        {me.role && room.status !== 'lobby' && (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                if (roleVisible) {
                  setRoleVisible(false);
                  setRoleSheetOpen(false);
                } else {
                  setRoleVisible(true);
                  setRoleSheetOpen(true);
                }
              }}
              aria-pressed={roleVisible}
              title={roleVisible ? 'Sembunyikan peran' : 'Intip peran saya'}
              className={`min-h-[40px] px-2.5 sm:px-3 rounded-xl border text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer ${
                roleVisible
                  ? 'border-[#f0b45a] bg-[#2a1650]/90 text-[#fde68a]'
                  : 'border-[#e9e6f4]/22 bg-[#0b0a1a]/80 text-[#e9e6f4]/80 hover:border-[#f0b45a]/55'
              }`}
            >
              {roleVisible ? (
                <>
                  <Eye className="w-4 h-4 text-[#f0b45a]" />
                  <span>{ROLES[me.role].name}</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-4 h-4 text-[#e9e6f4]/70" />
                  <span>Lihat Peran</span>
                </>
              )}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            if (room.status === 'lobby' || window.confirm('Keluar dari room online ini?')) {
              handleLeave();
            }
          }}
          aria-label="Keluar dari room"
          className="min-h-[40px] px-2.5 sm:px-3 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/75 text-xs text-[#e9e6f4]/85 hover:border-[#c2284b]/70 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </div>
    </header>
  );

  const renderError = () =>
    errorBanner ? (
      <div
        role="alert"
        className="mb-3 rounded-2xl border border-[#c2284b]/70 bg-[#c2284b]/20 px-4 py-3 text-xs text-[#fecdd3] flex items-center justify-between gap-2"
      >
        <span className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#f43f5e]" />
          <span>{errorBanner}</span>
        </span>
        <button
          type="button"
          onClick={() => setErrorBanner(null)}
          aria-label="Tutup peringatan"
          className="p-1 text-[#fecdd3]/80 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    ) : null;

  const renderOverlays = () => (
    <>
      {transitionLoader && <LoadingOverlay {...transitionLoader} />}
      {killCinematic && (
        <KillDeathOverlay
          kind={killCinematic.kind}
          title={killCinematic.title}
          subtitle={killCinematic.subtitle}
          victimNames={killCinematic.victimNames}
          soundEnabled={soundEnabled}
          fastMode={fastMode}
          onFinish={() => setKillCinematic(null)}
        />
      )}
      {renderRoleSheet()}
    </>
  );

  /* ==========================================================================
   * PHASE 1: LOBBY REALTIME
   * ======================================================================== */
  if (room.status === 'lobby') {
    const effectiveCount = Math.max(MIN_PLAYERS, room.players.length);
    const wolfQuota = getWolfQuota(effectiveCount);
    const usedWolf = getUsedWolfQuota(room.composition);
    const usedSpecial = getSpecialCardsCount(room.composition);
    const validation = validateComposition(room.composition, effectiveCount);
    const readyCount = room.players.filter((p) => p.ready).length;

    const groups: Array<{ key: 'werewolf' | 'warga' | 'netral'; label: string; roles: RoleId[] }> = [
      { key: 'werewolf', label: 'Tim Werewolf', roles: ROLE_ORDER_BY_TEAM.werewolf },
      {
        key: 'warga',
        label: 'Tim Warga',
        roles: ROLE_ORDER_BY_TEAM.warga.filter((id) => id !== 'warga'),
      },
      { key: 'netral', label: 'Tim Netral', roles: ROLE_ORDER_BY_TEAM.netral },
    ];

    return (
      <div className="max-w-3xl mx-auto px-4 py-5 min-h-dvh flex flex-col space-y-4 anim-mist-wipe">
        {renderOverlays()}
        {renderTopBar()}
        {renderError()}

        {/* Share Invite Hero */}
        <section className="rounded-3xl border border-[#f0b45a]/35 bg-[#0b0a1a]/82 backdrop-blur-md p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-2xl">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-widest text-[#f0b45a] font-semibold">
              Lobi Online • Kode Room
            </p>
            <div className="font-mono text-4xl font-bold tracking-[0.28em] text-[#e9e6f4]">
              {room.code}
            </div>
            <p className="text-xs text-[#e9e6f4]/70">
              Bagikan kode atau tautan ini ke teman (5–25 pemain, tanpa login).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(room.code);
                setCopiedCode(true);
                window.setTimeout(() => setCopiedCode(false), 1800);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#f0b45a]/45 bg-[#2a1650]/85 text-xs font-semibold text-[#fde68a] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCode ? 'Disalin' : 'Salin Kode'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(inviteUrl);
                setCopiedLink(true);
                window.setTimeout(() => setCopiedLink(false), 1800);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#f0b45a] text-[#0b0a1a] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span>{copiedLink ? 'Tersalin!' : 'Salin Link'}</span>
            </button>
          </div>
        </section>

        {/* Realtime Player Roster (2 Columns!) */}
        <section className="rounded-3xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/78 backdrop-blur-md p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#f0b45a]" />
              <h2 className="font-storybook text-2xl text-[#e9e6f4]">
                Pemain di Room ({room.players.length}/25)
              </h2>
            </div>
            <WaitingMoonPips
              readyCount={readyCount}
              totalCount={room.players.length}
              label={`${readyCount}/${room.players.length} siap`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
            {room.players.map((p) => (
              <div
                key={p.sessionId}
                className={`rounded-2xl border p-3 flex items-center justify-between gap-2 min-w-0 ${
                  p.ready
                    ? 'border-[#f0b45a]/45 bg-[#2a1650]/70'
                    : 'border-[#e9e6f4]/14 bg-[#0b0a1a]/75'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#e9e6f4]">
                    {p.isHost && <Crown className="w-3.5 h-3.5 text-[#f0b45a] shrink-0" />}
                    <span className="truncate">
                      {p.name}
                      {p.sessionId === sessionId ? ' (Kamu)' : ''}
                    </span>
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#e9e6f4]/60 flex items-center gap-1 mt-0.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        p.connected ? 'bg-[#34d399]' : 'bg-[#f43f5e]'
                      }`}
                    />
                    <span>{p.connected ? (p.ready ? 'Siap main' : 'Menunggu') : 'Terputus'}</span>
                  </div>
                </div>
                {p.ready && <Check className="w-4 h-4 text-[#f0b45a] shrink-0" />}
              </div>
            ))}
          </div>

          {!me.isHost && (
            <button
              type="button"
              onClick={() => safeRun(() => toggleReadyMut({ code, sessionId }))}
              className={`w-full min-h-[48px] rounded-2xl font-semibold text-sm transition cursor-pointer ${
                me.ready
                  ? 'border border-[#f0b45a]/50 bg-[#2a1650]/80 text-[#fde68a]'
                  : 'bg-[#f0b45a] text-[#0b0a1a]'
              }`}
            >
              {me.ready ? '✓ Kamu Sudah Siap (Ketuk untuk Batal)' : 'Tandai Siap Bermain'}
            </button>
          )}
        </section>

        {/* Online Settings (2x3 Grid: Voice, Hide Dead Roles, Night, Discussion, Voting, Kepala Desa Tie-Break) */}
        <section className="rounded-3xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/78 backdrop-blur-md p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="font-storybook text-xl text-[#e9e6f4]">
              Setelan Permainan, Suara &amp; Waktu
            </h3>
            <p className="text-[11px] text-[#e9e6f4]/65">
              Durasi setiap fase disetel di awal — tidak bisa di-skip host saat permainan berjalan.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {/* Voice Mode */}
            <div className="rounded-2xl border border-[#e9e6f4]/12 bg-[#2a1650]/45 p-3 space-y-1.5">
              <div className="text-[#e9e6f4]/70 font-medium">Narator Suara Online</div>
              {me.isHost ? (
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['all', 'Semua HP'],
                      ['host_only', 'Host Saja'],
                      ['off', 'Mati'],
                    ] as Array<[OnlineVoiceMode, string]>
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        safeRun(() =>
                          updateSettingsMut({ code, sessionId, voiceMode: val })
                        )
                      }
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        room.voiceMode === val
                          ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                          : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-sm font-semibold text-[#f0b45a]">
                  {room.voiceMode === 'all'
                    ? 'Semua Perangkat'
                    : room.voiceMode === 'host_only'
                      ? 'Hanya Host'
                      : 'Mati'}
                </div>
              )}
            </div>

            {/* Dead Player Info (Default: Fraksi Saja, exact role hidden!) */}
            <div className="rounded-2xl border border-[#e9e6f4]/12 bg-[#2a1650]/45 p-3 space-y-1.5">
              <div className="text-[#e9e6f4]/70 font-medium">Info Pemain Mati</div>
              {me.isHost ? (
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      safeRun(() =>
                        updateSettingsMut({ code, sessionId, hideDeadRoles: false })
                      )
                    }
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      !room.hideDeadRoles
                        ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                        : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
                    }`}
                  >
                    Fraksi Saja
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      safeRun(() =>
                        updateSettingsMut({ code, sessionId, hideDeadRoles: true })
                      )
                    }
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      room.hideDeadRoles
                        ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                        : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
                    }`}
                  >
                    <EyeOff className="w-3 h-3" />
                    <span>Sembunyikan</span>
                  </button>
                </div>
              ) : (
                <div className="text-sm font-semibold text-[#f0b45a]">
                  {room.hideDeadRoles ? 'Dirahasiakan Penuh' : 'Fraksi Saja'}
                </div>
              )}
            </div>

            {/* Night Action Timer */}
            <div className="rounded-2xl border border-[#e9e6f4]/12 bg-[#2a1650]/45 p-3 space-y-1.5">
              <div className="text-[#e9e6f4]/70 font-medium">Waktu Malam</div>
              {me.isHost ? (
                <div className="flex flex-wrap gap-1">
                  {[30, 45, 60, 90].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() =>
                        safeRun(() =>
                          updateSettingsMut({
                            code,
                            sessionId,
                            nightActionSeconds: sec,
                          })
                        )
                      }
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        room.nightActionSeconds === sec
                          ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                          : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
                      }`}
                    >
                      {sec}d
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-sm font-semibold text-[#e9e6f4]">
                  {room.nightActionSeconds} detik
                </div>
              )}
            </div>

            {/* Discussion Timer (Default 60s = 1 menit) */}
            <div className="rounded-2xl border border-[#e9e6f4]/12 bg-[#2a1650]/45 p-3 space-y-1.5">
              <div className="text-[#e9e6f4]/70 font-medium">Waktu Diskusi</div>
              {me.isHost ? (
                <div className="flex flex-wrap gap-1">
                  {[
                    [30, '30d'],
                    [45, '45d'],
                    [60, '1 mnt'],
                    [90, '90d'],
                    [120, '2 mnt'],
                  ].map(([sec, lbl]) => (
                    <button
                      key={String(sec)}
                      type="button"
                      onClick={() =>
                        safeRun(() =>
                          updateSettingsMut({
                            code,
                            sessionId,
                            discussionSeconds: Number(sec),
                          })
                        )
                      }
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        room.discussionSeconds === Number(sec)
                          ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                          : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-sm font-semibold text-[#e9e6f4]">
                  {room.discussionSeconds === 60
                    ? '1 menit'
                    : `${room.discussionSeconds} detik`}
                </div>
              )}
            </div>

            {/* Voting Timer (Default 45s) */}
            <div className="rounded-2xl border border-[#e9e6f4]/12 bg-[#2a1650]/45 p-3 space-y-1.5">
              <div className="text-[#e9e6f4]/70 font-medium">Waktu Voting</div>
              {me.isHost ? (
                <div className="flex flex-wrap gap-1">
                  {[30, 45, 60, 90].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() =>
                        safeRun(() =>
                          updateSettingsMut({
                            code,
                            sessionId,
                            votingSeconds: sec,
                          })
                        )
                      }
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        room.votingSeconds === sec
                          ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                          : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
                      }`}
                    >
                      {sec}d
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-sm font-semibold text-[#e9e6f4]">
                  {room.votingSeconds} detik
                </div>
              )}
            </div>

            {/* Kepala Desa Tie-Break Timer (Default 30s) */}
            <div className="rounded-2xl border border-[#e9e6f4]/12 bg-[#2a1650]/45 p-3 space-y-1.5">
              <div className="text-[#e9e6f4]/70 font-medium flex items-center gap-1">
                <Crown className="w-3 h-3 text-[#f0b45a] shrink-0" />
                <span>Seri Kepala Desa</span>
              </div>
              {me.isHost ? (
                <div className="flex flex-wrap gap-1">
                  {[20, 30, 45].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() =>
                        safeRun(() =>
                          updateSettingsMut({
                            code,
                            sessionId,
                            tieBreakSeconds: sec,
                          })
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        room.tieBreakSeconds === sec
                          ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                          : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
                      }`}
                    >
                      {sec}d
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-sm font-semibold text-[#e9e6f4]">
                  {room.tieBreakSeconds} detik
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Dynamic Role Composition (2 Columns) */}
        <section className="rounded-3xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/78 backdrop-blur-md p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-storybook text-2xl text-[#e9e6f4]">Komposisi Peran</h3>
              <p className="text-xs text-[#e9e6f4]/70">
                Terpakai {usedSpecial}/{effectiveCount} • Warga: {room.composition.warga} • Serigala:{' '}
                {usedWolf}/{wolfQuota}
              </p>
            </div>
            {me.isHost && (
              <button
                type="button"
                onClick={() =>
                  safeRun(() =>
                    updateSettingsMut({ code, sessionId, autoRecommend: true })
                  )
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#f0b45a]/45 bg-[#2a1650]/85 text-xs font-semibold text-[#f0b45a] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Atur Otomatis</span>
              </button>
            )}
          </div>

          {me.isHost ? (
            <div className="space-y-4">
              {groups.map((g) => (
                <div key={g.key} className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#f0b45a]">
                    {g.label}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {g.roles.map((roleId) => {
                      const def = ROLES[roleId];
                      const count = room.composition[roleId] ?? 0;
                      const ctrl = getRoleControlStatus(room.composition, roleId, effectiveCount);
                      return (
                        <div
                          key={roleId}
                          className={`rounded-2xl border p-2.5 flex flex-col justify-between gap-2 min-w-0 ${
                            count > 0
                              ? 'border-[#f0b45a]/45 bg-[#2a1650]/65'
                              : 'border-[#e9e6f4]/12 bg-[#0b0a1a]/70'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: def.badgeBg,
                                borderColor: `${def.accentHex}44`,
                                color: def.accentHex,
                              }}
                            >
                              <RoleIcon roleId={roleId} className="w-3.5 h-3.5" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#e9e6f4] truncate">
                                {def.name}
                              </div>
                              <div className="text-[10px] text-[#e9e6f4]/60 truncate">
                                {def.active}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1 border-t border-[#e9e6f4]/10">
                            <button
                              type="button"
                              disabled={!ctrl.canDecrement}
                              onClick={() =>
                                safeRun(() =>
                                  updateSettingsMut({
                                    code,
                                    sessionId,
                                    composition: updateRoleCount(
                                      room.composition,
                                      roleId,
                                      'dec',
                                      effectiveCount
                                    ),
                                  })
                                )
                              }
                              className="w-8 h-8 rounded-lg border border-[#e9e6f4]/20 bg-[#0b0a1a]/80 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-sm font-bold tabular-nums">{count}</span>
                            <button
                              type="button"
                              disabled={!ctrl.canIncrement}
                              title={ctrl.incrementReason}
                              onClick={() =>
                                safeRun(() =>
                                  updateSettingsMut({
                                    code,
                                    sessionId,
                                    composition: updateRoleCount(
                                      room.composition,
                                      roleId,
                                      'inc',
                                      effectiveCount
                                    ),
                                  })
                                )
                              }
                              className="w-8 h-8 rounded-lg border border-[#e9e6f4]/20 bg-[#0b0a1a]/80 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(Object.entries(room.composition) as Array<[RoleId, number]>)
                .filter(([, count]) => count > 0)
                .map(([roleId, count]) => (
                  <span
                    key={roleId}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#e9e6f4]/15 bg-[#2a1650]/60 text-xs font-medium text-[#e9e6f4]"
                  >
                    <RoleIcon roleId={roleId} className="w-3.5 h-3.5 text-[#f0b45a]" />
                    <span>
                      {ROLES[roleId].name} ×{count}
                    </span>
                  </span>
                ))}
            </div>
          )}
        </section>

        {/* Host Start CTA */}
        {me.isHost ? (
          <div className="sticky bottom-3 pt-1">
            <button
              type="button"
              disabled={room.players.length < MIN_PLAYERS || !validation.valid}
              onClick={() => safeRun(() => startGameMut({ code, sessionId }))}
              className="w-full min-h-[54px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-xl disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
            >
              <Play className="w-5 h-5 fill-current" />
              <span>
                {room.players.length < MIN_PLAYERS
                  ? `Butuh ${MIN_PLAYERS - room.players.length} Pemain Lagi (Min. ${MIN_PLAYERS})`
                  : `Mulai Rebutan Kartu (${room.players.length} Pemain)`}
              </span>
            </button>
          </div>
        ) : (
          <p className="text-center text-xs text-[#e9e6f4]/65 pb-4">
            Menunggu host memulai permainan...
          </p>
        )}
      </div>
    );
  }

  /* ==========================================================================
   * PHASE 2: LIVE COMPETITIVE CARD GRAB ("REBUTAN KARTU" REALTIME!)
   * ======================================================================== */
  if (room.status === 'picking') {
    const total = room.players.length;
    const gridCols = Math.min(5, Math.max(2, Math.ceil(Math.sqrt(total))));
    const takenMap = new Map(room.takenCardSlots.map((t) => [t.slotIndex, t]));
    const remainingOpen = Math.max(0, total - room.pickedCount);
    const unpickedConnectedCount = room.players.filter(
      (p) => !p.pickedCard && p.connected
    ).length;
    const allReadyToStart = unpickedConnectedCount === 0;
    const myRoleDef = me.role ? ROLES[me.role] : null;

    const handleGrabCard = async (slotIndex: number) => {
      if (me.pickedCard || takenMap.has(slotIndex) || grabbingSlot !== null) return;
      setGrabbingSlot(slotIndex);
      soundEngine.play('card-grab', soundEnabled);
      await safeRun(() => pickCardMut({ code, sessionId, slotIndex }));
      setGrabbingSlot(null);
    };

    return (
      <div className="max-w-lg mx-auto px-4 py-5 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        {renderOverlays()}
        <div>
          {renderTopBar()}
          {renderError()}
          <WaitingMoonPips
            readyCount={room.pickedCount}
            totalCount={total}
            label={
              remainingOpen === 0
                ? 'Seluruh kartu sudah habis diambil! Siap memulai Malam 1.'
                : `Tersisa ${remainingOpen} dari ${total} kartu di meja — cepat rebut!`
            }
          />
        </div>

        <main className="my-auto py-4 space-y-5">
          {!me.pickedCard ? (
            <>
              <div className="text-center space-y-1">
                <p className="text-xs uppercase tracking-[0.2em] text-[#f0b45a] font-semibold">
                  Rebutan Kartu Realtime
                </p>
                <h2 className="font-storybook text-3xl text-[#e9e6f4]">
                  Cepat Ketuk 1 Kartu!
                </h2>
                <p className="text-xs text-[#e9e6f4]/75">
                  Kartu yang sudah direbut temanmu langsung berkurang dari meja secara live.
                </p>
              </div>

              <div
                className="grid gap-2 sm:gap-2.5"
                style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: total }, (_, slotIdx) => {
                  const taken = takenMap.get(slotIdx);
                  const isBusy = grabbingSlot === slotIdx;

                  if (taken) {
                    return (
                      <div
                        key={slotIdx}
                        aria-label={`Kartu ${slotIdx + 1} sudah diambil ${taken.takerName}`}
                        className="anim-card-taken min-h-[72px] aspect-[5/7] rounded-xl border border-dashed border-[#e9e6f4]/18 bg-[#0b0a1a]/35 flex flex-col items-center justify-center p-1.5 text-center select-none"
                      >
                        <Check className="w-4 h-4 text-[#f0b45a]/70 mb-0.5" />
                        <span className="text-[10px] text-[#e9e6f4]/60 truncate w-full">
                          {taken.takerName}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      disabled={grabbingSlot !== null}
                      onClick={() => handleGrabCard(slotIdx)}
                      aria-label={`Rebut kartu nomor ${slotIdx + 1}`}
                      className={`min-h-[72px] aspect-[5/7] rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 ${
                        isBusy
                          ? 'border-[#f0b45a] ring-2 ring-[#f0b45a] scale-105'
                          : 'border-[#f0b45a]/35 hover:border-[#f0b45a] hover:-translate-y-1 hover:shadow-[0_0_22px_rgba(240,180,90,0.4)]'
                      }`}
                      style={{
                        background: 'linear-gradient(155deg, #2a1650 0%, #5a1d4e 100%)',
                      }}
                    >
                      <CardBackArt compact={total > 9} />
                      <span className="text-[10px] font-semibold text-[#fde68a]/80">
                        #{slotIdx + 1}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center space-y-4">
              {/* 3D Flipped Own Card + Eye Hide Toggle */}
              <div className="perspective-1000 w-full max-w-xs">
                <div
                  className={`relative w-full min-h-[330px] preserve-3d transition-transform duration-500 ${
                    cardFlipped && !hidePickedCard ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Face-down Back (also shown when user clicks Tutup Peran!) */}
                  <div
                    className="backface-hidden absolute inset-0 rounded-3xl border-2 border-[#f0b45a]/60 flex flex-col items-center justify-center gap-3 p-6 text-center shadow-2xl"
                    style={{ background: 'linear-gradient(155deg, #2a1650, #5a1d4e)' }}
                  >
                    <CardBackArt />
                    <div className="space-y-1">
                      <p className="font-storybook text-2xl text-[#e9e6f4]">Peran Tertutup</p>
                      <p className="text-xs text-[#e9e6f4]/75">
                        Aman dari intipan. Ketuk ikon mata di bawah untuk melihat lagi.
                      </p>
                    </div>
                  </div>

                  {myRoleDef && me.role && (
                    <div
                      className="backface-hidden rotate-y-180 absolute inset-0 rounded-3xl border-2 p-6 flex flex-col items-center justify-between text-center bg-[#0b0a1a]/95 shadow-2xl"
                      style={{
                        borderColor: `${myRoleDef.accentHex}aa`,
                        boxShadow: `0 0 36px ${myRoleDef.accentHex}33`,
                      }}
                    >
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold border ${getTeamBadgeClass(
                          myRoleDef.team
                        )}`}
                      >
                        {getTeamLabel(myRoleDef.team)}
                      </span>

                      <div className="space-y-3 my-3">
                        <div
                          className="w-18 h-18 mx-auto rounded-2xl border-2 flex items-center justify-center"
                          style={{
                            backgroundColor: myRoleDef.badgeBg,
                            borderColor: `${myRoleDef.accentHex}88`,
                            color: myRoleDef.accentHex,
                          }}
                        >
                          <RoleIcon roleId={me.role} className="w-9 h-9" />
                        </div>
                        <h3
                          className="font-storybook text-4xl"
                          style={{ color: myRoleDef.accentHex }}
                        >
                          {myRoleDef.name}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#e9e6f4]/88 leading-relaxed">
                          {myRoleDef.ability}
                        </p>
                      </div>

                      <p className="text-[11px] text-[#e9e6f4]/60">
                        Klik tombol Tutup Peran di bawah begitu kamu hafal.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Eye / EyeOff Hide Card Button */}
              <button
                type="button"
                onClick={() => setHidePickedCard((h) => !h)}
                className="min-h-[44px] px-5 py-2 rounded-xl border border-[#f0b45a]/45 bg-[#2a1650]/80 text-xs font-semibold text-[#fde68a] inline-flex items-center gap-2 cursor-pointer"
              >
                {hidePickedCard ? (
                  <>
                    <Eye className="w-4 h-4 text-[#f0b45a]" />
                    <span>Intip Peran Saya</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-4 h-4 text-[#f0b45a]" />
                    <span>Tutup Peran (Sembunyikan)</span>
                  </>
                )}
              </button>

              {/* Live list of who still hasn't grabbed a card */}
              {!allReadyToStart && (
                <div className="w-full max-w-xs rounded-2xl border border-[#e9e6f4]/14 bg-[#0b0a1a]/75 p-3 text-center text-xs text-[#e9e6f4]/75">
                  Masih menunggu memilih kartu:{' '}
                  <strong className="text-[#f0b45a]">
                    {room.players
                      .filter((p) => !p.pickedCard && p.connected)
                      .map((p) => p.name)
                      .join(', ')}
                  </strong>
                </div>
              )}

              {/* Host Start Night 1 (strictly gated until all connected players picked!) */}
              {me.isHost ? (
                <button
                  type="button"
                  disabled={!allReadyToStart}
                  onClick={() => safeRun(() => beginNightMut({ code, sessionId }))}
                  className="w-full max-w-xs min-h-[52px] rounded-2xl font-semibold text-sm text-[#0b0a1a] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                  style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
                >
                  <Moon className="w-4 h-4" />
                  <span>
                    {allReadyToStart
                      ? 'Semua Sudah Pilih — Mulai Malam 1!'
                      : `Tunggu Semua Pilih Kartu (${room.pickedCount}/${total})`}
                  </span>
                </button>
              ) : (
                <p className="text-xs text-[#e9e6f4]/75 text-center">
                  {allReadyToStart
                    ? 'Semua pemain sudah mengambil kartu. Menunggu host memulai Malam 1...'
                    : `Menunggu ${unpickedConnectedCount} pemain lain merebut sisa kartu...`}
                </p>
              )}
            </div>
          )}
        </main>
      </div>
    );
  }

  /* ==========================================================================
   * PHASE 3: SIMULTANEOUS PRIVATE NIGHT (With Live Werewolf Voting + Secret Chat!)
   * ======================================================================== */
  if (room.status === 'night') {
    const aliveList = room.players.filter((p) => p.alive);
    const kind = me.nightRoleActionKind;
    const isWolfAction = kind === 'werewolf_pack' || kind === 'serigala_putih';
    const nightTimerExpired = secLeft !== null && secLeft <= 0;

    const pushWolfDraft = (nextIds: string[], nextAlfa: boolean) => {
      submitNightMut({
        code,
        sessionId,
        payload: {
          targetIds: nextIds,
          alfaConvert: nextAlfa,
          whiteWolfTargetId: whiteWolfTarget ?? undefined,
          locked: false,
        },
      }).catch(() => {});
    };

    const toggleNightTarget = (id: string, maxSelect: number) => {
      setNightTargets((prev) => {
        let next: string[];
        if (prev.includes(id)) next = prev.filter((x) => x !== id);
        else if (maxSelect === 1) next = [id];
        else if (prev.length >= maxSelect) next = [...prev.slice(1), id];
        else next = [...prev, id];

        // For Werewolf pack: immediately broadcast live draft vote to fellow wolves!
        if (isWolfAction) {
          pushWolfDraft(next, alfaConvert);
        }
        return next;
      });
    };

    const handleSendWolfChat = async (textOverride?: string) => {
      const msg = (textOverride ?? wolfMsgInput).trim();
      if (!msg) return;
      if (!textOverride) setWolfMsgInput('');
      await safeRun(() => sendWolfMsgMut({ code, sessionId, text: msg }));
    };

    const renderWolfChatBox = () => (
      <div className="rounded-2xl border border-[#c2284b]/45 bg-[#120611]/90 p-3 space-y-2.5 text-left">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#fda4af] inline-flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Diskusi Rahasia Werewolf</span>
          </span>
          <span className="text-[10px] text-[#e9e6f4]/55">Hanya terlihat kawanan</span>
        </div>

        <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1 text-xs">
          {me.wolfChat.length === 0 ? (
            <p className="text-[11px] text-[#e9e6f4]/45 italic py-2 text-center">
              Belum ada pesan. Sepakati korban malam ini bersama kawananmu!
            </p>
          ) : (
            me.wolfChat.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] px-2.5 py-1.5 rounded-xl leading-snug ${
                    m.isMine
                      ? 'bg-[#c2284b]/35 border border-[#c2284b]/55 text-[#fecdd3]'
                      : 'bg-[#2a1650]/80 border border-[#e9e6f4]/15 text-[#e9e6f4]'
                  }`}
                >
                  {!m.isMine && (
                    <span className="block text-[10px] font-semibold text-[#f0b45a]">
                      {m.senderName}
                    </span>
                  )}
                  <span>{m.text}</span>
                </div>
              </div>
            ))
          )}
          <div ref={wolfChatEndRef} />
        </div>

        {/* Quick tactical chat pills */}
        <div className="flex flex-wrap gap-1">
          {WOLF_QUICK_PHRASES.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => handleSendWolfChat(phrase)}
              className="px-2 py-1 rounded-lg border border-[#c2284b]/40 bg-[#2a1650]/65 text-[10px] font-medium text-[#fde68a] hover:bg-[#c2284b]/30 transition cursor-pointer"
            >
              {phrase}
            </button>
          ))}
        </div>

        {/* Chat Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendWolfChat();
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            maxLength={160}
            value={wolfMsgInput}
            onChange={(e) => setWolfMsgInput(e.target.value)}
            placeholder="Tulis pesan ke sesama Werewolf..."
            className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl border border-[#c2284b]/40 bg-[#0b0a1a] text-xs text-[#e9e6f4] placeholder:text-[#e9e6f4]/35 focus:border-[#f0b45a] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!wolfMsgInput.trim()}
            aria-label="Kirim pesan Werewolf"
            className="w-9 h-9 rounded-xl bg-[#c2284b] text-[#e9e6f4] flex items-center justify-center disabled:opacity-35 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    );

    const renderNightPrivateCard = () => {
      if (!me.alive || !me.canActTonight || me.hasActedTonight) {
        return (
          <div className="space-y-3">
            <section className="rounded-3xl border border-[#5a1d4e]/60 bg-[#0b0a1a]/86 backdrop-blur-md p-6 text-center space-y-4 shadow-2xl">
              <div className="w-15 h-15 mx-auto rounded-2xl bg-[#2a1650]/85 border border-[#f0b45a]/35 flex items-center justify-center text-[#f0b45a]">
                <Moon className="w-7 h-7" />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs uppercase tracking-[0.22em] text-[#f0b45a]">
                  Malam ke-{room.round}
                </p>
                <h2 className="font-storybook text-3xl text-[#e9e6f4]">
                  {!me.alive
                    ? 'Kamu Telah Gugur...'
                    : me.hasActedTonight
                      ? 'Pilihanmu Sudah Terkunci'
                      : 'Desa sedang terlelap di balik kabut...'}
                </h2>
                <p className="text-xs sm:text-sm text-[#e9e6f4]/75 max-w-xs mx-auto leading-relaxed">
                  {me.peramalResult
                    ? 'Hasil terawanganmu malam ini:'
                    : 'Tetap tenang di layarmu agar tidak membocorkan siapa yang sedang beraksi malam ini.'}
                </p>
              </div>

              {me.peramalResult && (
                <div
                  className="rounded-2xl border-2 p-4 space-y-2 bg-[#140d2a]/90"
                  style={{
                    borderColor: `${ROLES[me.peramalResult.role].accentHex}aa`,
                  }}
                >
                  <div className="text-xs uppercase tracking-widest text-[#e9e6f4]/65">
                    Peran Pasti {me.peramalResult.targetName}
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <RoleSummaryBadge roleId={me.peramalResult.role} />
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${getTeamBadgeClass(
                        me.peramalResult.team
                      )}`}
                    >
                      {getTeamLabel(me.peramalResult.team)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#e9e6f4]/75">
                    {ROLES[me.peramalResult.role].shortDesc}
                  </p>
                </div>
              )}

              {me.loverName && (
                <div className="rounded-2xl border border-[#f472b6]/40 bg-[#f472b6]/14 p-3 text-xs text-[#fbcfe8] inline-flex items-center gap-2">
                  <Heart className="w-4 h-4 fill-current shrink-0" />
                  <span>
                    Pasangan kekasihmu adalah <strong>{me.loverName}</strong>.
                  </span>
                </div>
              )}

              <WaitingMoonPips
                readyCount={room.nightProgress.submittedCount}
                totalCount={Math.max(1, room.nightProgress.expectedCount)}
                label="Menunggu malam berlalu..."
              />
            </section>

            {/* Keep Werewolf chat accessible even after locking your vote so you can still coordinate! */}
            {me.alive && isWolfAction && renderWolfChatBox()}
          </div>
        );
      }

      // Info-only roles (Night 1 Tukang & Antek)
      if (kind === 'info_only') {
        const isAntek = me.role === 'antek';
        const mates = isAntek ? me.wolfTeammates : me.tukangTeammates;
        return (
          <section className="rounded-3xl border border-[#f0b45a]/40 bg-[#0b0a1a]/90 p-5 space-y-4 shadow-2xl">
            <div className="text-center space-y-1">
              <p className="text-xs uppercase tracking-widest text-[#f0b45a]">
                Pengenalan Malam Pertama
              </p>
              <h2 className="font-storybook text-3xl text-[#e9e6f4]">
                {isAntek ? 'Daftar Para Werewolf' : 'Daftar Sesama Tukang'}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {mates.map((m) => (
                <div
                  key={m.playerId}
                  className="p-3 rounded-2xl border border-[#e9e6f4]/16 bg-[#2a1650]/70 text-xs font-semibold text-[#e9e6f4]"
                >
                  {m.name}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                safeRun(() =>
                  submitNightMut({ code, sessionId, payload: { skip: true, locked: true } })
                )
              }
              className="w-full min-h-[50px] rounded-2xl bg-[#f0b45a] text-[#0b0a1a] font-semibold text-sm cursor-pointer"
            >
              Saya Mengerti — Kembali Tidur
            </button>
          </section>
        );
      }

      // Penyihir private dual-potion panel
      if (kind === 'penyihir') {
        return (
          <section className="rounded-3xl border border-[#c084fc]/50 bg-[#0b0a1a]/92 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <Wand2 className="w-6 h-6 text-[#c084fc]" />
              <div>
                <h2 className="font-storybook text-2xl text-[#e9e6f4]">Aksi Penyihir</h2>
                <p className="text-xs text-[#e9e6f4]/70">
                  Pilih ramuan (opsional) lalu kunci pilihanmu.
                </p>
              </div>
            </div>

            {/* Heal */}
            <div className="rounded-2xl border border-[#2dd4bf]/35 bg-[#2a1650]/50 p-3.5 space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#5eead4]">Ramuan Penyembuh</span>
                <span className="text-[#e9e6f4]/65">
                  {me.witchHealUsed ? 'Habis' : '1x tersedia'}
                </span>
              </div>
              {me.witchThreatenedVictims.length === 0 ? (
                <p className="text-xs text-[#e9e6f4]/70">
                  Belum ada korban werewolf yang terdeteksi (tunggu sebentar atau lewati).
                </p>
              ) : (
                <div className="space-y-1.5">
                  {me.witchThreatenedVictims.map((v) => (
                    <button
                      key={v.playerId}
                      type="button"
                      disabled={me.witchHealUsed}
                      onClick={() =>
                        setWitchHealId(witchHealId === v.playerId ? null : v.playerId)
                      }
                      className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                        witchHealId === v.playerId
                          ? 'border-[#2dd4bf] bg-[#2dd4bf]/25 text-[#ccfbf1]'
                          : 'border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#fda4af]'
                      }`}
                    >
                      <span>Sembuhkan {v.name}</span>
                      {witchHealId === v.playerId && <Check className="w-4 h-4" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Poison */}
            {!me.witchPoisonUsed && (
              <div className="rounded-2xl border border-[#c2284b]/45 bg-[#2a1650]/50 p-3.5 space-y-2">
                <div className="text-xs font-semibold text-[#fda4af]">
                  Ramuan Racun (Opsional — menembus Dokter)
                </div>
                <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto">
                  {aliveList
                    .filter((p) => p.playerId && p.playerId !== me.playerId)
                    .map((p) => {
                      const active = witchPoisonId === p.playerId;
                      return (
                        <button
                          key={p.playerId}
                          type="button"
                          onClick={() => setWitchPoisonId(active ? null : p.playerId!)}
                          className={`min-h-[42px] px-3 rounded-xl border text-xs font-medium text-left flex items-center justify-between cursor-pointer ${
                            active
                              ? 'border-[#c2284b] bg-[#c2284b]/30 text-[#fecdd3]'
                              : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/75 text-[#e9e6f4]'
                          }`}
                        >
                          <span className="truncate">{p.name}</span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                safeRun(() =>
                  submitNightMut({
                    code,
                    sessionId,
                    payload: {
                      healTargetId: witchHealId,
                      poisonTargetId: witchPoisonId,
                      locked: true,
                    },
                  })
                )
              }
              className="w-full min-h-[50px] rounded-2xl bg-[#f0b45a] text-[#0b0a1a] font-semibold text-sm cursor-pointer"
            >
              Kunci Keputusan Penyihir
            </button>
          </section>
        );
      }

      // Target-picking roles (Werewolf Pack with live voting + chat, Peramal, Dokter, Pengawal, Cupid, etc.)
      const maxSelect =
        kind === 'cupid'
          ? 2
          : kind === 'peniup_seruling'
            ? 2
            : isWolfAction
              ? alfaConvert
                ? 1
                : me.wolfRequiredTargets
              : 1;

      const candidates = aliveList.filter((p) => {
        if (!p.playerId) return false;
        if (kind === 'dokter' || kind === 'cupid') return true;
        if (isWolfAction) {
          return !me.wolfTeammates.some((w) => w.playerId === p.playerId);
        }
        return p.playerId !== me.playerId;
      });

      // Compute live per-target wolf vote counts for display
      const wolfVotersByTarget = new Map<string, string[]>();
      if (isWolfAction) {
        for (const wv of me.wolfPackVotes) {
          for (const tid of wv.targetIds) {
            const list = wolfVotersByTarget.get(tid) ?? [];
            list.push(wv.wolfName);
            wolfVotersByTarget.set(tid, list);
          }
        }
      }

      return (
        <section
          className={`rounded-3xl border p-4 sm:p-5 space-y-3.5 backdrop-blur-md shadow-2xl ${
            isWolfAction
              ? 'border-[#c2284b]/70 bg-[#190916]/90'
              : 'border-[#f0b45a]/35 bg-[#0b0a1a]/90'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#f0b45a]">
                Aksi Privat • {me.role ? ROLES[me.role].name : ''}
              </p>
              <h2 className="font-storybook text-2xl sm:text-3xl text-[#e9e6f4] mt-0.5">
                {kind === 'cupid'
                  ? 'Pilih 2 Sepasang Kekasih'
                  : kind === 'peniup_seruling'
                    ? 'Pesona 2 Warga'
                    : isWolfAction
                      ? `Voting & Sepakati ${maxSelect} Korban`
                      : 'Pilih 1 Target'}
              </h2>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-[#2a1650]/80 border border-[#e9e6f4]/15 tabular-nums">
              {nightTargets.length}/{maxSelect}
            </span>
          </div>

          {/* Werewolf Pack Live Status & Teammates */}
          {isWolfAction && me.wolfTeammates.length > 0 && (
            <div className="rounded-2xl border border-[#c2284b]/45 bg-[#c2284b]/14 p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#fda4af] font-semibold">
                <span>Kawanan Werewolf (Voting Live):</span>
                <span className="text-[10px] text-[#fde68a]">Ketuk target untuk voting</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {me.wolfTeammates.map((w) => {
                  const voteInfo = me.wolfPackVotes.find((v) => v.wolfName === w.name);
                  return (
                    <span
                      key={w.playerId}
                      className={`px-2.5 py-1 rounded-full border text-[11px] inline-flex items-center gap-1 ${
                        voteInfo?.locked
                          ? 'bg-[#c2284b]/35 border-[#f0b45a]/70 text-[#fde68a]'
                          : 'bg-[#0b0a1a]/75 border-[#c2284b]/50 text-[#fecdd3]'
                      }`}
                    >
                      <span>{w.name}</span>
                      {voteInfo?.locked ? (
                        <Check className="w-3 h-3 text-[#f0b45a]" />
                      ) : voteInfo ? (
                        <span className="text-[10px] opacity-75">• voting</span>
                      ) : null}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {me.canAlfaConvert && (
            <button
              type="button"
              onClick={() => {
                const nextAlfa = !alfaConvert;
                const trimmed = nextAlfa ? nightTargets.slice(0, 1) : nightTargets;
                setAlfaConvert(nextAlfa);
                setNightTargets(trimmed);
                if (isWolfAction) pushWolfDraft(trimmed, nextAlfa);
              }}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-2xl border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                alfaConvert
                  ? 'border-[#f0b45a] bg-[#f0b45a]/22 text-[#fde68a]'
                  : 'border-[#c2284b]/45 bg-[#0b0a1a]/70 text-[#fda4af]'
              }`}
            >
              <span className="flex items-center gap-2">
                <Flame className="w-4 h-4" />
                <span>Kuasa Alfa: Ubah korban jadi Werewolf (1x)</span>
              </span>
              <span>{alfaConvert ? 'Aktif' : 'Mati'}</span>
            </button>
          )}

          {/* 2-Column Candidate Grid (with live wolf tally badges!) */}
          <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-0.5">
            {candidates.map((p) => {
              const pid = p.playerId!;
              const selected = nightTargets.includes(pid);
              const blockedDoctor = kind === 'dokter' && me.lastDoctorTargetId === pid;
              const wolfVoters = wolfVotersByTarget.get(pid) ?? [];

              return (
                <button
                  key={pid}
                  type="button"
                  disabled={blockedDoctor}
                  onClick={() => toggleNightTarget(pid, maxSelect)}
                  className={`min-h-[54px] px-3 py-2 rounded-2xl border text-left transition flex flex-col justify-between gap-1 cursor-pointer disabled:opacity-35 ${
                    selected
                      ? isWolfAction
                        ? 'border-[#c2284b] bg-[#c2284b]/32 text-[#fecdd3] ring-1 ring-[#c2284b]'
                        : 'border-[#f0b45a] bg-[#f0b45a]/22 text-[#fde68a] ring-1 ring-[#f0b45a]'
                      : wolfVoters.length > 0
                        ? 'border-[#f0b45a]/50 bg-[#2a1650]/70 text-[#e9e6f4]'
                        : 'border-[#e9e6f4]/16 bg-[#2a1650]/45 text-[#e9e6f4]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <span className="text-xs sm:text-sm font-semibold truncate">{p.name}</span>
                    {selected &&
                      (kind === 'dokter' || kind === 'pengawal' ? (
                        <Shield className="w-4 h-4 text-[#2dd4bf] shrink-0" />
                      ) : (
                        <Check className="w-4 h-4 shrink-0" />
                      ))}
                  </div>
                  {blockedDoctor && (
                    <span className="text-[10px] text-[#fda4af]">Baru dijaga malam lalu</span>
                  )}
                  {isWolfAction && wolfVoters.length > 0 && (
                    <span className="text-[10px] text-[#fde68a] truncate w-full">
                      {wolfVoters.length} suara: {wolfVoters.join(', ')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Optional extra target for Serigala Putih on even nights */}
          {kind === 'serigala_putih' && (
            <div className="rounded-2xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 p-3 space-y-2">
              <div className="text-xs font-semibold text-[#e9e6f4]">
                Malam Genap — Buru 1 Sesama Werewolf (Opsional):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {me.wolfTeammates
                  .filter((w) => w.alive && w.playerId !== me.playerId)
                  .map((w) => (
                    <button
                      key={w.playerId}
                      type="button"
                      onClick={() =>
                        setWhiteWolfTarget(
                          whiteWolfTarget === w.playerId ? null : w.playerId
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                        whiteWolfTarget === w.playerId
                          ? 'border-[#f0b45a] bg-[#f0b45a] text-[#0b0a1a]'
                          : 'border-[#e9e6f4]/20 bg-[#2a1650]/65 text-[#e9e6f4]'
                      }`}
                    >
                      {w.name}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Private Werewolf Pack Chat */}
          {isWolfAction && renderWolfChatBox()}

          <button
            type="button"
            disabled={nightTargets.length < Math.min(maxSelect, candidates.length)}
            onClick={() => {
              soundEngine.play(isWolfAction ? 'kill-slash' : 'vote-lock', soundEnabled);
              safeRun(() =>
                submitNightMut({
                  code,
                  sessionId,
                  payload: {
                    targetIds: nightTargets,
                    alfaConvert,
                    whiteWolfTargetId: whiteWolfTarget ?? undefined,
                    locked: true,
                  },
                })
              );
            }}
            className={`w-full min-h-[52px] rounded-2xl font-semibold text-sm disabled:opacity-40 cursor-pointer ${
              isWolfAction ? 'bg-[#c2284b] text-[#e9e6f4]' : 'bg-[#f0b45a] text-[#0b0a1a]'
            }`}
          >
            {isWolfAction ? 'Sepakat & Kunci Mangsa Malam Ini' : 'Kunci Aksi Malam'}
          </button>
        </section>
      );
    };

    return (
      <div className="max-w-lg mx-auto px-4 py-5 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        {renderOverlays()}
        <div>
          {renderTopBar()}
          {renderError()}
        </div>

        <main className="my-auto py-3 space-y-4">{renderNightPrivateCard()}</main>

        {nightTimerExpired ? (
          <button
            type="button"
            onClick={() => safeRun(() => resolveNightMut({ code, sessionId }))}
            className="w-full min-h-[46px] rounded-2xl border border-[#f0b45a]/55 bg-[#2a1650]/85 text-xs font-semibold text-[#fde68a] cursor-pointer"
          >
            Waktu Habis — Selesaikan Fase Malam Sekarang
          </button>
        ) : (
          <p className="text-center text-[11px] text-[#e9e6f4]/55 flex items-center justify-center gap-1.5">
            <Lock className="w-3 h-3 text-[#f0b45a]/75 shrink-0" />
            <span>Malam selesai otomatis saat semua peran mengunci aksi atau timer habis.</span>
          </p>
        )}
      </div>
    );
  }

  /* ==========================================================================
   * PHASE 4: MORNING ANNOUNCEMENT & HUNTER SHOT
   * ======================================================================== */
  if (room.status === 'morning') {
    const summary = room.morningSummary;
    const deaths = summary?.deaths ?? [];
    const aliveList = room.players.filter((p) => p.alive);

    return (
      <div className="max-w-lg mx-auto px-4 py-5 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        {renderOverlays()}
        <div>
          {renderTopBar()}
          {renderError()}
        </div>

        <main className="my-auto py-4 space-y-4">
          <section className="rounded-3xl border border-[#f0b45a]/35 bg-[#0b0a1a]/84 backdrop-blur-md p-6 text-center space-y-4 shadow-2xl">
            <Sun className="w-8 h-8 mx-auto text-[#f0b45a]" />
            <h2 className="font-storybook text-4xl text-[#f0b45a]">
              {deaths.length === 0 ? 'Pagi yang Damai' : `Kabar Duka • Hari ${room.round}`}
            </h2>
            {secLeft !== null && !room.winner && !summary?.pendingHunterPlayerId && (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#f0b45a]/40 bg-[#2a1650]/75 text-xs font-mono font-semibold text-[#fde68a]">
                <Clock className="w-3.5 h-3.5 text-[#f0b45a]" />
                <span>
                  {secLeft > 0
                    ? `Waktu Diskusi: ${Math.floor(secLeft / 60)}:${(secLeft % 60)
                        .toString()
                        .padStart(2, '0')}`
                    : 'Waktu Diskusi Habis — Siap Voting!'}
                </span>
              </div>
            )}
            <p className="text-sm text-[#e9e6f4]/80">
              {deaths.length === 0
                ? 'Semalam berlalu dengan tenang. Tidak ada warga yang gugur.'
                : room.hideDeadRoles
                  ? 'Berikut warga Desa Kabut yang gugur semalam (peran & fraksi dirahasiakan):'
                  : 'Berikut warga Desa Kabut yang gugur semalam (hanya fraksi yang ditampilkan, peran asli dirahasiakan):'}
            </p>

            {deaths.length > 0 && (
              <div className="space-y-2 text-left">
                {deaths.map((d, idx) => {
                  const p = room.players.find((pl) => pl.playerId === d.playerId);
                  if (!p) return null;
                  return (
                    <div
                      key={`${d.playerId}-${d.cause}`}
                      style={{ animationDelay: `${idx * 120}ms` }}
                      className="anim-victim-reveal rounded-2xl border border-[#c2284b]/60 bg-[#c2284b]/18 p-3.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Skull className="w-4 h-4 text-[#fda4af] shrink-0" />
                        <span className="font-semibold text-sm text-[#e9e6f4] truncate">
                          {p.name}
                        </span>
                      </div>
                      {p.revealedTeam ? (
                        <TeamFactionBadge team={p.revealedTeam} />
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#e9e6f4]/70 shrink-0">
                          <EyeOff className="w-3 h-3" />
                          <span>Dirahasiakan</span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {summary?.publicNotices.map((msg, i) => (
              <div
                key={i}
                className="rounded-2xl border border-[#f0b45a]/35 bg-[#2a1650]/70 p-3 text-xs text-[#fde68a]"
              >
                {msg}
              </div>
            ))}
          </section>

          {/* Private Peramal Exact Role Inspection Recap (tap Eye to peek safely!) */}
          {me.peramalResult && (
            <section className="rounded-2xl border border-[#c084fc]/45 bg-[#160d2d]/90 p-3.5 space-y-2.5">
              <button
                type="button"
                onClick={() => setMorningPeramalOpen((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {morningPeramalOpen ? (
                    <Eye className="w-4 h-4 text-[#c084fc] shrink-0" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-[#c084fc] shrink-0" />
                  )}
                  <span className="text-xs font-semibold text-[#e9d5ff] truncate">
                    Hasil Terawangan Peramal (Privat)
                  </span>
                </div>
                <span className="text-[11px] text-[#f0b45a] shrink-0">
                  {morningPeramalOpen ? 'Tutup' : 'Intip Peran'}
                </span>
              </button>

              {morningPeramalOpen && (
                <div
                  className="rounded-xl border p-3 text-center space-y-1.5 bg-[#0b0a1a]/80"
                  style={{ borderColor: `${ROLES[me.peramalResult.role].accentHex}88` }}
                >
                  <div className="text-[11px] text-[#e9e6f4]/70">
                    Peran Pasti <strong>{me.peramalResult.targetName}</strong>
                  </div>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <RoleSummaryBadge roleId={me.peramalResult.role} />
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getTeamBadgeClass(
                        me.peramalResult.team
                      )}`}
                    >
                      {getTeamLabel(me.peramalResult.team)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#e9e6f4]/75">
                    {ROLES[me.peramalResult.role].shortDesc}
                  </p>
                </div>
              )}
            </section>
          )}

          {summary?.pendingHunterPlayerId && (
            <section className="rounded-3xl border-2 border-[#fb923c] bg-[#1a0d18]/92 p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <Target className="w-6 h-6 text-[#fb923c]" />
                <div>
                  <h3 className="font-storybook text-2xl text-[#fdba74]">
                    Tembakan Terakhir Pemburu!
                  </h3>
                  <p className="text-xs text-[#e9e6f4]/80">
                    {me.mustShootAsHunter
                      ? 'Kamu gugur sebagai Pemburu! Pilih satu pemain untuk ditembak.'
                      : `Menunggu ${summary.pendingHunterName} memilih target tembakan terakhirnya...`}
                  </p>
                </div>
              </div>

              {(me.mustShootAsHunter || me.isHost) && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {aliveList.map((p) => (
                      <button
                        key={p.playerId}
                        type="button"
                        onClick={() => setHunterChoice(p.playerId)}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold text-left cursor-pointer ${
                          hunterChoice === p.playerId
                            ? 'border-[#fb923c] bg-[#fb923c]/25 text-[#ffedd5]'
                            : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/75 text-[#e9e6f4]'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!hunterChoice}
                    onClick={() =>
                      hunterChoice &&
                      safeRun(() =>
                        submitHunterMut({ code, sessionId, targetPlayerId: hunterChoice })
                      )
                    }
                    className="w-full min-h-[48px] rounded-2xl bg-[#fb923c] text-[#0b0a1a] font-semibold text-sm disabled:opacity-40 cursor-pointer"
                  >
                    Lepaskan Tembakan
                  </button>
                </>
              )}
            </section>
          )}
        </main>

        {!summary?.pendingHunterPlayerId && (
          <div className="space-y-1.5">
            {room.winner ? (
              me.isHost ? (
                <button
                  type="button"
                  onClick={() => safeRun(() => startVotingMut({ code, sessionId }))}
                  className="w-full min-h-[52px] rounded-2xl font-semibold text-base text-[#0b0a1a] flex items-center justify-center gap-2 cursor-pointer"
                  style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
                >
                  <Trophy className="w-5 h-5" />
                  <span>Umumkan Pemenang!</span>
                </button>
              ) : (
                <p className="text-center text-xs text-[#fde68a]">
                  Permainan telah berakhir — menunggu host mengumumkan pemenang...
                </p>
              )
            ) : secLeft !== null && secLeft > 0 ? (
              <div className="rounded-2xl border border-[#f0b45a]/30 bg-[#0b0a1a]/80 px-4 py-3 text-center space-y-1">
                <div className="text-xs font-semibold text-[#fde68a] inline-flex items-center justify-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#f0b45a]" />
                  <span>
                    Diskusi Berlangsung ({formatTimerMMSS(secLeft)}) — Tidak Bisa Di-skip
                  </span>
                </div>
                <p className="text-[11px] text-[#e9e6f4]/65">
                  Sesi voting rahasia terbuka otomatis begitu timer diskusi selesai.
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => safeRun(() => startVotingMut({ code, sessionId }))}
                className="w-full min-h-[52px] rounded-2xl font-semibold text-base text-[#0b0a1a] flex items-center justify-center gap-2 cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
              >
                <Gavel className="w-5 h-5" />
                <span>Waktu Diskusi Habis — Buka Voting Rahasia</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  /* ==========================================================================
   * PHASE 5: SIMULTANEOUS SECRET VOTING
   * ======================================================================== */
  if (room.status === 'voting') {
    const aliveList = room.players.filter((p) => p.alive);
    const candidates = aliveList.filter((p) => p.playerId && p.playerId !== me.playerId);
    const voteTimerExpired = secLeft !== null && secLeft <= 0;

    return (
      <div className="max-w-lg mx-auto px-4 py-5 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        {renderOverlays()}
        <div>
          {renderTopBar()}
          {renderError()}
          <WaitingMoonPips
            readyCount={room.voteProgress.votedCount}
            totalCount={Math.max(1, room.voteProgress.totalAlive)}
            label={`${room.voteProgress.votedCount} dari ${room.voteProgress.totalAlive} warga sudah mengunci suara`}
          />
        </div>

        <main className="my-auto py-4 space-y-4">
          {!me.alive ? (
            <section className="rounded-3xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/84 p-6 text-center space-y-2">
              <Skull className="w-8 h-8 mx-auto text-[#fda4af]" />
              <h2 className="font-storybook text-2xl text-[#e9e6f4]">Mode Penonton (Gugur)</h2>
              <p className="text-xs text-[#e9e6f4]/75">
                Menunggu warga yang masih hidup selesai melakukan voting rahasia...
              </p>
            </section>
          ) : me.hasVoted ? (
            <section className="rounded-3xl border border-[#f0b45a]/40 bg-[#0b0a1a]/86 p-6 text-center space-y-3">
              <Lock className="w-8 h-8 mx-auto text-[#f0b45a]" />
              <h2 className="font-storybook text-3xl text-[#e9e6f4]">Suaramu Sudah Terkunci</h2>
              <p className="text-xs text-[#e9e6f4]/75">
                Pilihanmu aman &amp; rahasia. Rekap suara terbanyak akan muncul otomatis setelah semua warga memilih.
              </p>
            </section>
          ) : (
            <section className="rounded-3xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/86 p-5 space-y-4">
              <div>
                <h2 className="font-storybook text-3xl text-[#e9e6f4]">Voting Rahasia</h2>
                <p className="text-xs text-[#e9e6f4]/75">
                  Pilih satu pemain untuk dieksekusi. Suaramu tetap rahasia sampai semua selesai.
                </p>
                {me.role === 'kepala_desa' && (
                  <p className="text-xs text-[#fde68a] mt-1.5 inline-flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5" /> Suaramu bernilai 2 &amp; penentu seri.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {candidates.map((p) => {
                  const active = voteChoice === p.playerId;
                  return (
                    <button
                      key={p.playerId}
                      type="button"
                      onClick={() => setVoteChoice(p.playerId!)}
                      className={`min-h-[52px] px-3 py-2.5 rounded-2xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                        active
                          ? 'border-[#c2284b] bg-[#c2284b]/30 text-[#fecdd3]'
                          : 'border-[#e9e6f4]/16 bg-[#2a1650]/45 text-[#e9e6f4]'
                      }`}
                    >
                      <span className="text-xs sm:text-sm font-semibold truncate">{p.name}</span>
                      {active && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setVoteChoice('abstain')}
                className={`w-full min-h-[46px] rounded-2xl border text-xs font-semibold cursor-pointer ${
                  voteChoice === 'abstain'
                    ? 'border-[#f0b45a] bg-[#f0b45a]/22 text-[#fde68a]'
                    : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
                }`}
              >
                Abstain / Tidak Memilih Siapa Pun
              </button>

              <button
                type="button"
                disabled={voteChoice === null}
                onClick={() => {
                  soundEngine.play('vote-lock', soundEnabled);
                  safeRun(() =>
                    submitVoteMut({
                      code,
                      sessionId,
                      targetPlayerId: voteChoice === 'abstain' ? undefined : voteChoice ?? undefined,
                    })
                  );
                }}
                className="w-full min-h-[52px] rounded-2xl bg-[#f0b45a] text-[#0b0a1a] font-semibold text-sm disabled:opacity-40 cursor-pointer"
              >
                Kunci Suara Rahasia
              </button>
            </section>
          )}
        </main>

        {voteTimerExpired ? (
          <button
            type="button"
            onClick={() => safeRun(() => resolveVoteMut({ code, sessionId }))}
            className="w-full min-h-[46px] rounded-2xl border border-[#f0b45a]/55 bg-[#2a1650]/85 text-xs font-semibold text-[#fde68a] cursor-pointer"
          >
            Waktu Habis — Hitung Hasil Voting Sekarang
          </button>
        ) : (
          <p className="text-center text-[11px] text-[#e9e6f4]/55 flex items-center justify-center gap-1.5">
            <Lock className="w-3 h-3 text-[#f0b45a]/75 shrink-0" />
            <span>Voting selesai otomatis saat semua warga memilih atau timer habis.</span>
          </p>
        )}
      </div>
    );
  }

  /* ==========================================================================
   * PHASE 5.5: KEPALA DESA TIE-BREAKER (Dedicated Timed Decision Phase!)
   * ======================================================================== */
  if (room.status === 'tiebreak' && room.tieBreakSummary) {
    const tb = room.tieBreakSummary;
    const maxVotes = tb.leaderboard[0]?.votes ?? 1;
    const tieSecondsDisplay = secLeft ?? room.tieBreakSeconds;
    const tieTimerExpired = secLeft !== null && secLeft <= 0;

    return (
      <div className="max-w-lg mx-auto px-4 py-5 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        {renderOverlays()}
        <div>
          {renderTopBar()}
          {renderError()}
        </div>

        <main className="my-auto py-4 space-y-4">
          {/* Dramatic Kepala Desa Crown Header */}
          <section className="rounded-3xl border-2 border-[#f0b45a]/70 bg-[#1a0d26]/92 backdrop-blur-md p-5 sm:p-6 text-center space-y-3 shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2a1650] border-2 border-[#f0b45a]/70 flex items-center justify-center text-[#f0b45a]">
              <Crown className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.22em] text-[#f0b45a] font-semibold">
                Suara Terbelah Seri • Hak Penentuan
              </p>
              <h2 className="font-storybook text-3xl sm:text-4xl text-[#e9e6f4]">
                Keputusan Kepala Desa
              </h2>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border font-mono text-sm font-bold tabular-nums ${
                tieSecondsDisplay <= 10
                  ? 'border-[#c2284b] bg-[#c2284b]/25 text-[#fecdd3]'
                  : 'border-[#f0b45a]/50 bg-[#2a1650]/85 text-[#fde68a]'
              }`}
            >
              <Clock className="w-4 h-4 text-[#f0b45a]" />
              <span>Sisa Waktu: {tieSecondsDisplay} detik</span>
            </div>

            {me.mustDecideTieBreak ? (
              <div className="space-y-3.5 pt-2 text-left">
                <p className="text-xs sm:text-sm text-[#e9e6f4]/85 text-center leading-relaxed">
                  Sebagai <strong className="text-[#fde68a]">Kepala Desa</strong>, pilih satu di
                  antara kandidat yang seri untuk dieksekusi, atau bebaskan semuanya sebelum waktu
                  habis.
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  {tb.tiedCandidates.map((cand) => {
                    const active = tieBreakChoice === cand.playerId;
                    return (
                      <button
                        key={cand.playerId}
                        type="button"
                        onClick={() => setTieBreakChoice(cand.playerId)}
                        className={`min-h-[60px] px-3.5 py-2.5 rounded-2xl border text-left transition flex flex-col justify-between gap-1 cursor-pointer ${
                          active
                            ? 'border-[#c2284b] bg-[#c2284b]/35 text-[#fecdd3] ring-2 ring-[#c2284b]/70'
                            : 'border-[#f0b45a]/35 bg-[#2a1650]/65 text-[#e9e6f4] hover:border-[#f0b45a]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5 w-full">
                          <span className="text-sm font-bold truncate">{cand.name}</span>
                          {active && <Check className="w-4 h-4 shrink-0 text-[#fecdd3]" />}
                        </div>
                        <span className="text-[11px] text-[#fde68a]/85">
                          {cand.votes} suara (seri)
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setTieBreakChoice('mercy')}
                  className={`w-full min-h-[46px] px-4 rounded-2xl border text-xs font-semibold transition cursor-pointer ${
                    tieBreakChoice === 'mercy'
                      ? 'border-[#f0b45a] bg-[#f0b45a]/22 text-[#fde68a]'
                      : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/75 text-[#e9e6f4]/80'
                  }`}
                >
                  Bebaskan Semua (Tidak Ada Eksekusi Hari Ini)
                </button>

                <button
                  type="button"
                  disabled={tieBreakChoice === null}
                  onClick={() => {
                    soundEngine.play('vote-lock', soundEnabled);
                    safeRun(() =>
                      submitTieBreakMut({
                        code,
                        sessionId,
                        chosenPlayerId:
                          tieBreakChoice === 'mercy' ? undefined : tieBreakChoice ?? undefined,
                      })
                    );
                  }}
                  className="w-full min-h-[52px] rounded-2xl font-semibold text-sm text-[#0b0a1a] disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
                  style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
                >
                  <Gavel className="w-4 h-4" />
                  <span>Tetapkan Keputusan Kepala Desa</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                <p className="text-xs sm:text-sm text-[#e9e6f4]/85 leading-relaxed">
                  Suara tertinggi seri! Menunggu{' '}
                  <strong className="text-[#fde68a]">{tb.kepalaDesaName}</strong> (Kepala Desa)
                  memilih siapa yang dieksekusi di antara kandidat berikut:
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {tb.tiedCandidates.map((cand) => (
                    <div
                      key={cand.playerId}
                      className="rounded-2xl border border-[#c2284b]/50 bg-[#c2284b]/18 px-3 py-2.5 text-center"
                    >
                      <div className="text-sm font-bold text-[#fecdd3] truncate">{cand.name}</div>
                      <div className="text-[11px] text-[#fde68a]">{cand.votes} suara</div>
                    </div>
                  ))}
                </div>

                <WaitingMoonPips
                  readyCount={0}
                  totalCount={1}
                  label="Menunggu keputusan Kepala Desa... (otomatis bebas jika waktu habis)"
                />
              </div>
            )}
          </section>

          {/* Vote tally transparency */}
          {tb.leaderboard.length > 0 && (
            <section className="rounded-3xl border border-[#e9e6f4]/14 bg-[#0b0a1a]/78 p-4 sm:p-5 space-y-2.5">
              <div className="flex justify-between text-xs">
                <h3 className="font-storybook text-xl text-[#e9e6f4]">Rekap Suara Sementara</h3>
                {tb.abstainCount > 0 && (
                  <span className="text-[#e9e6f4]/60">Abstain: {tb.abstainCount}</span>
                )}
              </div>
              {tb.leaderboard.map((row, idx) => (
                <div key={row.playerId} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-[#e9e6f4]">
                      {idx + 1}. {row.name}
                    </span>
                    <span className="font-bold text-[#f0b45a]">{row.votes} suara</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#2a1650]/75 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(12, Math.round((row.votes / maxVotes) * 100))}%`,
                        background:
                          row.votes === maxVotes
                            ? 'linear-gradient(90deg, #c2284b, #f0b45a)'
                            : 'linear-gradient(90deg, #5a1d4e, #8b5cf6)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </section>
          )}
        </main>

        {tieTimerExpired ? (
          <button
            type="button"
            onClick={() => safeRun(() => submitTieBreakMut({ code, sessionId }))}
            className="w-full min-h-[46px] rounded-2xl border border-[#f0b45a]/55 bg-[#2a1650]/85 text-xs font-semibold text-[#fde68a] cursor-pointer"
          >
            Waktu Habis — Selesaikan Tanpa Eksekusi
          </button>
        ) : (
          <p className="text-center text-[11px] text-[#e9e6f4]/55 flex items-center justify-center gap-1.5">
            <Lock className="w-3 h-3 text-[#f0b45a]/75 shrink-0" />
            <span>Hanya Kepala Desa yang dapat memutuskan sebelum timer habis.</span>
          </p>
        )}
      </div>
    );
  }

  /* ==========================================================================
   * PHASE 6: VOTE RESULT & LEADERBOARD
   * ======================================================================== */
  if (room.status === 'vote_result') {
    const vs = room.voteSummary;
    const maxVotes = vs?.leaderboard[0]?.votes ?? 1;
    const aliveList = room.players.filter((p) => p.alive);

    return (
      <div className="max-w-lg mx-auto px-4 py-5 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        {renderOverlays()}
        <div>
          {renderTopBar()}
          {renderError()}
        </div>

        <main className="my-auto py-4 space-y-4">
          <section className="anim-victim-reveal rounded-3xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/88 p-6 text-center space-y-3 shadow-2xl">
            {vs?.executedName ? (
              <>
                <Skull className="w-9 h-9 mx-auto text-[#fda4af]" />
                <p className="text-xs uppercase tracking-widest text-[#fda4af]">
                  Suara Terbanyak — Dieksekusi
                </p>
                <h2 className="font-storybook text-4xl text-[#e9e6f4]">{vs.executedName}</h2>
                {vs.executedTeam ? (
                  <div className="space-y-1.5">
                    <div>
                      <TeamFactionBadge team={vs.executedTeam} />
                    </div>
                    <p className="text-[11px] text-[#e9e6f4]/55">
                      Peran asli dirahasiakan hingga akhir permainan
                    </p>
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#e9e6f4]/75">
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Fraksi &amp; Peran Dirahasiakan</span>
                  </span>
                )}
                {vs.decidedByKepalaDesa && (
                  <p className="text-xs text-[#fde68a]">
                    Suara seri ditentukan oleh Kepala Desa.
                  </p>
                )}
              </>
            ) : (
              <>
                <Gavel className="w-9 h-9 mx-auto text-[#f0b45a]" />
                <h2 className="font-storybook text-3xl text-[#f0b45a]">
                  {vs?.isTie ? 'Voting Seri!' : 'Tidak Ada Eksekusi'}
                </h2>
                <p className="text-xs text-[#e9e6f4]/75">
                  Tidak ada warga yang dieksekusi pada hari ke-{room.round}.
                </p>
              </>
            )}

            {vs && vs.deaths.length > 1 && (
              <div className="space-y-2 pt-2 text-left">
                {vs.deaths
                  .filter((d) => d.playerId !== vs.executedPlayerId)
                  .map((d) => {
                    const p = room.players.find((pl) => pl.playerId === d.playerId);
                    if (!p) return null;
                    return (
                      <div
                        key={`${d.playerId}-${d.cause}`}
                        className="rounded-2xl border border-[#f472b6]/45 bg-[#f472b6]/14 p-3 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-[#fbcfe8] truncate">
                          <strong>{p.name}</strong> ikut gugur (
                          {d.cause === 'patah_hati'
                            ? 'patah hati'
                            : d.cause === 'pemburu'
                              ? 'tembakan Pemburu'
                              : d.cause}
                          )
                        </span>
                        {p.revealedTeam ? (
                          <TeamFactionBadge team={p.revealedTeam} />
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#e9e6f4]/70 shrink-0">
                            <EyeOff className="w-3 h-3" />
                            <span>Dirahasiakan</span>
                          </span>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </section>

          {vs && vs.leaderboard.length > 0 && (
            <section className="rounded-3xl border border-[#e9e6f4]/14 bg-[#0b0a1a]/78 p-5 space-y-2.5">
              <div className="flex justify-between text-xs">
                <h3 className="font-storybook text-xl text-[#e9e6f4]">Rekap Perolehan Suara</h3>
                {vs.abstainCount > 0 && (
                  <span className="text-[#e9e6f4]/60">Abstain: {vs.abstainCount}</span>
                )}
              </div>
              {vs.leaderboard.map((row, idx) => (
                <div key={row.playerId} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-[#e9e6f4]">
                      {idx + 1}. {row.name}
                    </span>
                    <span className="font-bold text-[#f0b45a]">{row.votes} suara</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#2a1650]/75 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(12, Math.round((row.votes / maxVotes) * 100))}%`,
                        background:
                          idx === 0
                            ? 'linear-gradient(90deg, #c2284b, #f0b45a)'
                            : 'linear-gradient(90deg, #5a1d4e, #8b5cf6)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </section>
          )}

          {vs?.pendingHunterPlayerId && (
            <section className="rounded-3xl border-2 border-[#fb923c] bg-[#1a0d18]/92 p-5 space-y-3">
              <h3 className="font-storybook text-2xl text-[#fdba74]">
                Tembakan Terakhir Pemburu!
              </h3>
              <p className="text-xs text-[#e9e6f4]/80">
                {me.mustShootAsHunter
                  ? 'Pilih satu warga hidup untuk ditembak.'
                  : `Menunggu ${vs.pendingHunterName} menembak...`}
              </p>
              {(me.mustShootAsHunter || me.isHost) && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {aliveList.map((p) => (
                      <button
                        key={p.playerId}
                        type="button"
                        onClick={() => setHunterChoice(p.playerId)}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold text-left cursor-pointer ${
                          hunterChoice === p.playerId
                            ? 'border-[#fb923c] bg-[#fb923c]/25 text-[#ffedd5]'
                            : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/75 text-[#e9e6f4]'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!hunterChoice}
                    onClick={() =>
                      hunterChoice &&
                      safeRun(() =>
                        submitHunterMut({ code, sessionId, targetPlayerId: hunterChoice })
                      )
                    }
                    className="w-full min-h-[48px] rounded-2xl bg-[#fb923c] text-[#0b0a1a] font-semibold text-sm disabled:opacity-40 cursor-pointer"
                  >
                    Lepaskan Tembakan
                  </button>
                </>
              )}
            </section>
          )}
        </main>

        {!vs?.pendingHunterPlayerId && (
          <div>
            {me.isHost ? (
              <button
                type="button"
                onClick={() => safeRun(() => startNextNightMut({ code, sessionId }))}
                className="w-full min-h-[52px] rounded-2xl font-semibold text-base text-[#e9e6f4] bg-[#c2284b] flex items-center justify-center gap-2 cursor-pointer"
              >
                {room.winner ? (
                  <>
                    <Trophy className="w-5 h-5 text-[#f0b45a]" />
                    <span>Lihat Layar Pemenang</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-5 h-5" />
                    <span>Masuk Malam ke-{room.round + 1}</span>
                  </>
                )}
              </button>
            ) : (
              <p className="text-center text-xs text-[#e9e6f4]/70">
                Menunggu host melanjutkan ke fase berikutnya...
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  /* ==========================================================================
   * PHASE 7: GAME ENDED (ALL ROLES REVEALED IN 2 COLUMNS)
   * ======================================================================== */
  return (
    <div className="max-w-2xl mx-auto px-4 py-5 min-h-dvh flex flex-col space-y-4 anim-mist-wipe">
      {renderOverlays()}
      {renderTopBar()}

      <section className="rounded-3xl border-2 border-[#f0b45a]/70 bg-[#0b0a1a]/88 p-6 text-center space-y-2.5 shadow-2xl">
        <Trophy className="w-10 h-10 mx-auto text-[#f0b45a]" />
        <p className="text-xs uppercase tracking-[0.2em] text-[#f0b45a]">
          Room {room.code} • {room.round} Ronde
        </p>
        <h1 className="font-storybook text-4xl text-[#e9e6f4]">
          {room.winner?.title ?? 'Permainan Selesai'}
        </h1>
        <p className="text-sm text-[#e9e6f4]/80">{room.winner?.subtitle}</p>
      </section>

      <section className="rounded-3xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/80 p-4 sm:p-5 space-y-3">
        <h2 className="font-storybook text-2xl text-[#e9e6f4]">Semua Peran Terbuka</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {room.players.map((p) => {
            const isLover = Boolean(
              p.playerId && room.loversRevealed?.includes(p.playerId)
            );
            return (
              <div
                key={p.sessionId}
                className="rounded-2xl border border-[#e9e6f4]/14 bg-[#2a1650]/45 p-3 flex flex-col justify-between gap-2 min-w-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-xs sm:text-sm font-semibold">
                    {!p.alive && <Skull className="w-3.5 h-3.5 text-[#fda4af] shrink-0" />}
                    {isLover && <Heart className="w-3.5 h-3.5 text-[#f472b6] fill-current shrink-0" />}
                    <span className={p.alive ? 'truncate' : 'truncate line-through opacity-60'}>
                      {p.name}
                    </span>
                  </div>
                </div>
                {p.revealedRole && (
                  <div className="self-start">
                    <RoleSummaryBadge roleId={p.revealedRole} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2.5 pb-6">
        {me.isHost ? (
          <button
            type="button"
            onClick={() => safeRun(() => restartLobbyMut({ code, sessionId }))}
            className="min-h-[50px] rounded-2xl bg-[#f0b45a] text-[#0b0a1a] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Kembali ke Lobi</span>
          </button>
        ) : (
          <div className="min-h-[50px] rounded-2xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/70 flex items-center justify-center text-xs text-[#e9e6f4]/70 px-3 text-center">
            Menunggu host mulai lagi
          </div>
        )}
        <button
          type="button"
          onClick={handleLeave}
          className="min-h-[50px] rounded-2xl border border-[#e9e6f4]/20 bg-[#2a1650]/75 text-xs sm:text-sm font-semibold text-[#e9e6f4] cursor-pointer"
        >
          Keluar Room
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * ENTRY SCREEN: CREATE OR JOIN 4-LETTER ROOM (Convex Enabled)
 * ========================================================================== */
const OnlineEntryAndRoom: React.FC<OnlineModeScreenProps> = (props) => {
  const sessionId = useMemo(() => getOrCreateSessionId(), []);
  const [activeCode, setActiveCode] = useState<string>(() => {
    if (props.initialRoomCode) return props.initialRoomCode.toUpperCase();
    return '';
  });
  const [savedRoom] = useState<string>(() => getSavedOnlineRoom());
  const [nameInput, setNameInput] = useState<string>(() => getSavedOnlineName());
  const [joinCodeInput, setJoinCodeInput] = useState<string>(
    () => props.initialRoomCode?.toUpperCase() ?? ''
  );
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createRoomMut = useMutation(convexApi.rooms.createRoom);
  const joinRoomMut = useMutation(convexApi.rooms.joinRoom);

  if (activeCode) {
    return (
      <ConnectedRoomView
        code={activeCode}
        sessionId={sessionId}
        soundEnabled={props.soundEnabled}
        fastMode={props.fastMode}
        voiceProfile={props.voiceProfile}
        browserVoiceURI={props.browserVoiceURI}
        onMoodChange={props.onMoodChange}
        onLeaveToEntry={() => setActiveCode('')}
      />
    );
  }

  const handleCreate = async () => {
    const clean = nameInput.trim();
    if (!clean) {
      setErrorMsg('Isi namamu terlebih dahulu.');
      return;
    }
    setErrorMsg(null);
    setBusyLabel('Membuka gerbang Desa Kabut...');
    try {
      saveOnlineName(clean);
      const res = await createRoomMut({ sessionId, hostName: clean });
      saveOnlineRoom(res.code);
      setActiveCode(res.code);
    } catch (err) {
      setErrorMsg(formatConvexError(err, 'Gagal membuat room.'));
    } finally {
      setBusyLabel(null);
    }
  };

  const handleJoin = async (targetCode = joinCodeInput) => {
    const cleanName = nameInput.trim();
    const cleanCode = targetCode.trim().toUpperCase();
    if (!cleanName) {
      setErrorMsg('Isi namamu terlebih dahulu.');
      return;
    }
    if (cleanCode.length !== 4) {
      setErrorMsg('Masukkan kode room 4 huruf.');
      return;
    }
    setErrorMsg(null);
    setBusyLabel(`Mencari room ${cleanCode}...`);
    try {
      saveOnlineName(cleanName);
      const res = await joinRoomMut({
        code: cleanCode,
        sessionId,
        playerName: cleanName,
      });
      saveOnlineRoom(res.code);
      setActiveCode(res.code);
    } catch (err) {
      setErrorMsg(formatConvexError(err, 'Gagal bergabung ke room.'));
    } finally {
      setBusyLabel(null);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-6 min-h-dvh flex flex-col space-y-5 anim-mist-wipe">
      {busyLabel && (
        <LoadingOverlay
          kind="online-connect"
          roomCode={joinCodeInput ? joinCodeInput.toUpperCase().split('').join(' ') : undefined}
          title={busyLabel}
          subtitle="Menyambungkan ke server Convex..."
        />
      )}

      <header className="flex items-center justify-between">
        <button
          type="button"
          onClick={props.onBackHome}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/75 text-sm text-[#e9e6f4] hover:border-[#f0b45a]/50 transition inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Beranda</span>
        </button>
        <span className="text-xs px-3 py-1 rounded-full bg-[#2a1650]/85 border border-[#34d399]/40 text-[#6ee7b7] font-semibold inline-flex items-center gap-1.5">
          <Wifi className="w-3.5 h-3.5" /> Convex Realtime Aktif
        </span>
      </header>

      <main className="my-auto space-y-4">
        <div className="text-center space-y-1.5">
          <h1 className="font-storybook text-4xl text-[#e9e6f4]">Mode Online Desa Kabut</h1>
          <p className="text-sm text-[#e9e6f4]/75">
            Main pakai HP masing-masing tanpa login. Peran rahasia aman di server.
          </p>
        </div>

        {/* Nickname Box */}
        <section className="rounded-3xl border border-[#e9e6f4]/16 bg-[#0b0a1a]/82 backdrop-blur-md p-5 space-y-4 shadow-2xl">
          <div className="space-y-1.5">
            <label htmlFor="onlineName" className="text-xs font-semibold text-[#f0b45a]">
              Namamu di Desa
            </label>
            <input
              id="onlineName"
              type="text"
              maxLength={24}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Contoh: Abrar"
              className="w-full min-h-[48px] px-4 rounded-2xl border border-[#e9e6f4]/20 bg-[#140e2b] text-sm text-[#e9e6f4] placeholder:text-[#e9e6f4]/35 focus:border-[#f0b45a] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#c2284b]/65 bg-[#c2284b]/18 px-3.5 py-2.5 text-xs text-[#fecdd3] flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 2-Column Create vs Join Cards */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-2xl border border-[#f0b45a]/35 bg-[#2a1650]/55 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <Crown className="w-5 h-5 text-[#f0b45a]" />
                <h2 className="font-storybook text-xl text-[#e9e6f4]">Buat Room</h2>
                <p className="text-[11px] text-[#e9e6f4]/72">
                  Jadi host, dapat kode 4 huruf, atur peran &amp; mulai bareng.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreate}
                className="w-full min-h-[44px] rounded-xl font-semibold text-xs text-[#0b0a1a] cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
              >
                Buat Room Baru
              </button>
            </div>

            <div className="rounded-2xl border border-[#e9e6f4]/18 bg-[#120d26]/85 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <Volume2 className="w-5 h-5 text-[#f0b45a]" />
                <h2 className="font-storybook text-xl text-[#e9e6f4]">Gabung Room</h2>
                <input
                  type="text"
                  maxLength={4}
                  value={joinCodeInput}
                  onChange={(e) =>
                    setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))
                  }
                  placeholder="KODE"
                  aria-label="Kode room 4 huruf"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a] font-mono text-center text-sm tracking-[0.25em] uppercase text-[#f0b45a] placeholder:text-[#e9e6f4]/30 focus:border-[#f0b45a] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => handleJoin()}
                className="w-full min-h-[44px] rounded-xl border border-[#f0b45a]/50 bg-[#2a1650]/85 font-semibold text-xs text-[#fde68a] hover:bg-[#5a1d4e]/85 transition cursor-pointer"
              >
                Gabung Room
              </button>
            </div>
          </div>

          {savedRoom && (
            <button
              type="button"
              onClick={() => handleJoin(savedRoom)}
              className="w-full min-h-[44px] rounded-xl border border-[#34d399]/40 bg-[#34d399]/10 text-xs font-semibold text-[#6ee7b7] hover:bg-[#34d399]/20 transition cursor-pointer"
            >
              Sambung Kembali ke Room Terakhir ({savedRoom})
            </button>
          )}
        </section>
      </main>
    </div>
  );
};

export const OnlineModeScreen: React.FC<OnlineModeScreenProps> = (props) => {
  if (!isConvexConfigured) {
    return <ConvexNotConfiguredView onBackHome={props.onBackHome} />;
  }
  return <OnlineEntryAndRoom {...props} />;
};
