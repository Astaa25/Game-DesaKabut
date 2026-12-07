import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  Flame,
  Gavel,
  Globe,
  Heart,
  Lock,
  LogOut,
  Minus,
  Moon,
  Play,
  Plus,
  RotateCcw,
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
} from 'lucide-react';
import type { AtmosphereMood } from '../components/AtmosphereBackground';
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

function usePhaseCountdown(phaseEndsAt: number | null): number | null {
  const [secLeft, setSecLeft] = useState<number | null>(() =>
    phaseEndsAt ? Math.max(0, Math.ceil((phaseEndsAt - Date.now()) / 1000)) : null
  );

  useEffect(() => {
    if (!phaseEndsAt) {
      setSecLeft(null);
      return;
    }
    const tick = () => {
      setSecLeft(Math.max(0, Math.ceil((phaseEndsAt - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [phaseEndsAt]);

  return secLeft;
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
  const resolveNightMut = useMutation(convexApi.rooms.resolveNightPhase);
  const submitHunterMut = useMutation(convexApi.rooms.submitHunterShot);
  const startVotingMut = useMutation(convexApi.rooms.startVoting);
  const submitVoteMut = useMutation(convexApi.rooms.submitVote);
  const resolveVoteMut = useMutation(convexApi.rooms.resolveVotePhase);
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

  // Picking card local UI state
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [cardFlipped, setCardFlipped] = useState(false);

  // Night action local selection state
  const [nightTargets, setNightTargets] = useState<string[]>([]);
  const [alfaConvert, setAlfaConvert] = useState(false);
  const [whiteWolfTarget, setWhiteWolfTarget] = useState<string | null>(null);
  const [witchHealId, setWitchHealId] = useState<string | null>(null);
  const [witchPoisonId, setWitchPoisonId] = useState<string | null>(null);

  // Voting & hunter local selection
  const [voteChoice, setVoteChoice] = useState<string | 'abstain' | null>(null);
  const [hunterChoice, setHunterChoice] = useState<string | null>(null);

  const prevStatusRef = useRef<string | null>(null);
  const secLeft = usePhaseCountdown(room?.phaseEndsAt ?? null);

  // Keep player alive / detect host failover via heartbeat every 12s
  useEffect(() => {
    heartbeatMut({ code, sessionId }).catch(() => {});
    const id = window.setInterval(() => {
      heartbeatMut({ code, sessionId }).catch(() => {});
    }, 12_000);
    return () => window.clearInterval(id);
  }, [code, sessionId, heartbeatMut]);

  // Helper: should this device play general Voice Over according to PRD 6.3 voiceMode?
  const shouldSpeakOnThisDevice = (r: OnlineRoomView): boolean => {
    if (!soundEnabled) return false;
    if (r.voiceMode === 'off') return false;
    if (r.voiceMode === 'host_only') return Boolean(r.me?.isHost);
    return true;
  };

  // Phase transition animations, atmosphere mood & general public Voice Over (never leaks private roles!)
  useEffect(() => {
    if (!room) return;
    const prev = prevStatusRef.current;
    prevStatusRef.current = room.status;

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
    } else if (room.status === 'voting' || room.status === 'vote_result') {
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
      setHunterChoice(null);
      if (room.status === 'picking') {
        setSelectedSlot(null);
        setCardFlipped(false);
      }

      const dur = (ms: number) => (fastMode ? Math.round(ms * 0.45) : ms);
      const triggerBrief = (
        kind: LoadingOverlayKind,
        ms: number,
        title?: string,
        subtitle?: string
      ) => {
        setTransitionLoader({ kind, title, subtitle });
        window.setTimeout(() => setTransitionLoader(null), dur(ms));
      };

      const canSpeak = shouldSpeakOnThisDevice(room);
      const voOpts = {
        enabled: canSpeak,
        humanNarrator: false,
        profile: voiceProfile,
        browserVoiceURI,
      };

      if (room.status === 'picking') {
        triggerBrief('deck-shuffle', 700, 'Mengacak Kartu di Server...', 'Pilih satu kartu tertutup di layarmu');
      } else if (room.status === 'night') {
        triggerBrief('night-fall', 700, `Malam ke-${room.round} Tiba`, 'Perhatikan layar masing-masing secara diam-diam');
        narrator.speakEntry(pickScriptEntry(GENERAL_SCRIPTS.nightFall, room.round), {
          ...voOpts,
          cue: 'night-swell',
        });
      } else if (room.status === 'morning') {
        triggerBrief('dawn-rising', 1000, 'Fajar Menyingsing...', 'Server menyelesaikan seluruh peristiwa semalam');
        const dawn = pickScriptEntry(GENERAL_SCRIPTS.dawnBreak, room.round);
        const deaths = room.morningSummary?.deaths ?? [];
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
      } else if (room.status === 'vote_result') {
        triggerBrief('vote-tally', 800, 'Menghitung Suara Desa...', 'Membuka hasil voting rahasia');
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
      const msg = err instanceof Error ? err.message : 'Terjadi kendala koneksi.';
      setErrorBanner(msg);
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

  const renderTopBar = () => (
    <header className="flex items-center justify-between gap-2 pb-3">
      <div className="flex items-center gap-2">
        <span className="px-3 py-1.5 rounded-xl border border-[#f0b45a]/45 bg-[#2a1650]/80 font-mono text-xs font-bold tracking-[0.22em] text-[#f0b45a]">
          {room.code}
        </span>
        {secLeft !== null && (room.status === 'night' || room.status === 'voting' || room.status === 'morning') && (
          <span
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-mono font-semibold inline-flex items-center gap-1 tabular-nums ${
              secLeft <= 10
                ? 'border-[#c2284b] bg-[#c2284b]/25 text-[#fecdd3]'
                : 'border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#e9e6f4]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-[#f0b45a]" />
            {secLeft}d
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {me.role && room.status !== 'lobby' && (
          <RoleSummaryBadge roleId={me.role} />
        )}
        <button
          type="button"
          onClick={() => {
            if (room.status === 'lobby' || window.confirm('Keluar dari room online ini?')) {
              handleLeave();
            }
          }}
          aria-label="Keluar dari room"
          className="min-h-[40px] px-3 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/75 text-xs text-[#e9e6f4]/85 hover:border-[#c2284b]/70 inline-flex items-center gap-1.5 cursor-pointer"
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
        className="mb-3 rounded-2xl border border-[#c2284b]/70 bg-[#c2284b]/20 px-4 py-3 text-xs text-[#fecdd3] flex items-center gap-2"
      >
        <AlertCircle className="w-4 h-4 shrink-0 text-[#f43f5e]" />
        <span>{errorBanner}</span>
      </div>
    ) : null;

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
        {transitionLoader && <LoadingOverlay {...transitionLoader} />}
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

        {/* Online Settings (Voice Mode & Timers — Host Editable) */}
        <section className="rounded-3xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/78 backdrop-blur-md p-4 sm:p-5 space-y-3">
          <h3 className="font-storybook text-xl text-[#e9e6f4]">Setelan Suara &amp; Timer</h3>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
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
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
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
                      ? 'Hanya Perangkat Host'
                      : 'Mati'}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#e9e6f4]/12 bg-[#2a1650]/45 p-3 space-y-1.5">
              <div className="text-[#e9e6f4]/70 font-medium">Batas Waktu Aksi Malam / Voting</div>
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
                            votingSeconds: sec,
                          })
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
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
                  {room.nightActionSeconds} detik / fase
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Dynamic Role Composition (2 Columns — Host Editable, Others View Live) */}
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
                  : `Mulai Permainan (${room.players.length} Pemain)`}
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
   * PHASE 2: SIMULTANEOUS CARD PICKING (3D Flip on Each Player's Own Device)
   * ======================================================================== */
  if (room.status === 'picking') {
    const total = room.players.length;
    const visualSlots = Array.from({ length: Math.max(5, Math.min(total, 12)) }, (_, i) => i + 1);
    const allPicked = room.pickedCount >= total;
    const myRoleDef = me.role ? ROLES[me.role] : null;

    return (
      <div className="max-w-lg mx-auto px-4 py-5 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        {transitionLoader && <LoadingOverlay {...transitionLoader} />}
        <div>
          {renderTopBar()}
          {renderError()}
          <WaitingMoonPips
            readyCount={room.pickedCount}
            totalCount={total}
            label={`${room.pickedCount} dari ${total} pemain sudah membuka kartu`}
          />
        </div>

        <main className="my-auto py-4 space-y-5">
          {!me.pickedCard ? (
            <>
              <div className="text-center space-y-1">
                <h2 className="font-storybook text-3xl text-[#e9e6f4]">
                  Pilih Satu Kartu Rahasia
                </h2>
                <p className="text-xs text-[#e9e6f4]/75">
                  Peran diundi acak oleh server saat kamu membuka kartu, dan hanya terlihat di layarmu.
                </p>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {visualSlots.map((slot) => {
                  const active = selectedSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`min-h-[82px] aspect-[5/7] rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                        active
                          ? 'border-[#f0b45a] ring-2 ring-[#f0b45a]/75 -translate-y-1 scale-[1.04] shadow-[0_0_22px_rgba(240,180,90,0.4)]'
                          : 'border-[#e9e6f4]/18 hover:border-[#f0b45a]/50'
                      }`}
                      style={{
                        background: active
                          ? 'linear-gradient(155deg, #3c1e6e, #742258)'
                          : 'linear-gradient(155deg, #2a1650, #5a1d4e)',
                      }}
                    >
                      <CardBackArt compact />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={selectedSlot === null}
                onClick={() =>
                  selectedSlot !== null &&
                  safeRun(() => pickCardMut({ code, sessionId, slotIndex: selectedSlot }))
                }
                className="w-full min-h-[52px] rounded-2xl font-semibold text-base text-[#0b0a1a] disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
              >
                <Eye className="w-5 h-5" />
                <span>Buka Kartu Saya</span>
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center space-y-5">
              <div className="perspective-1000 w-full max-w-xs">
                <div
                  className={`relative w-full min-h-[340px] preserve-3d transition-transform duration-500 ${
                    cardFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  <div
                    className="backface-hidden absolute inset-0 rounded-3xl border-2 border-[#f0b45a]/60 flex flex-col items-center justify-center gap-3"
                    style={{ background: 'linear-gradient(155deg, #2a1650, #5a1d4e)' }}
                  >
                    <CardBackArt />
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
                        Jaga layar HP-mu tetap rahasia dari pemain lain.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {me.isHost ? (
                <button
                  type="button"
                  onClick={() => safeRun(() => beginNightMut({ code, sessionId }))}
                  className="w-full max-w-xs min-h-[52px] rounded-2xl font-semibold text-sm text-[#0b0a1a] flex items-center justify-center gap-2 cursor-pointer"
                  style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
                >
                  <Moon className="w-4 h-4" />
                  <span>
                    {allPicked
                      ? 'Semua Siap — Mulai Malam 1'
                      : `Mulai Malam 1 (${room.pickedCount}/${total} pilih)`}
                  </span>
                </button>
              ) : (
                <p className="text-xs text-[#e9e6f4]/75 text-center">
                  {allPicked
                    ? 'Semua pemain sudah melihat peran. Menunggu host memulai Malam 1...'
                    : 'Menunggu pemain lain selesai memilih kartu...'}
                </p>
              )}
            </div>
          )}
        </main>
      </div>
    );
  }

  /* ==========================================================================
   * PHASE 3: SIMULTANEOUS PRIVATE NIGHT (Private Action OR Layar Tidur Desa)
   * ======================================================================== */
  if (room.status === 'night') {
    const aliveList = room.players.filter((p) => p.alive);
    const kind = me.nightRoleActionKind;
    const canForceEnd = me.isHost || (secLeft !== null && secLeft <= 0);

    const toggleNightTarget = (id: string, maxSelect: number) => {
      setNightTargets((prev) => {
        if (prev.includes(id)) return prev.filter((x) => x !== id);
        if (maxSelect === 1) return [id];
        if (prev.length >= maxSelect) return [...prev.slice(1), id];
        return [...prev, id];
      });
    };

    const renderNightPrivateCard = () => {
      if (!me.alive || !me.canActTonight || me.hasActedTonight) {
        return (
          <section className="rounded-3xl border border-[#5a1d4e]/60 bg-[#0b0a1a]/86 backdrop-blur-md p-7 text-center space-y-5 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2a1650]/85 border border-[#f0b45a]/35 flex items-center justify-center text-[#f0b45a]">
              <Moon className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.22em] text-[#f0b45a]">
                Malam ke-{room.round}
              </p>
              <h2 className="font-storybook text-3xl text-[#e9e6f4]">
                {!me.alive
                  ? 'Kamu Telah Gugur...'
                  : me.hasActedTonight
                    ? 'Aksimu Sudah Terkunci'
                    : 'Desa sedang terlelap di balik kabut...'}
              </h2>
              <p className="text-xs sm:text-sm text-[#e9e6f4]/75 max-w-xs mx-auto leading-relaxed">
                {me.peramalResult
                  ? `Hasil terawanganmu: ${me.peramalResult.targetName} adalah ${
                      me.peramalResult.isWolf ? 'WEREWOLF!' : 'BUKAN WEREWOLF.'
                    }`
                  : 'Tetap tenang di layarmu agar tidak membocorkan siapa yang sedang beraksi malam ini.'}
              </p>
            </div>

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
                safeRun(() => submitNightMut({ code, sessionId, payload: { skip: true } }))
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
                  Belum ada korban werewolf yang terdeteksi (tunggu beberapa detik atau lewati).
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
                          onClick={() =>
                            setWitchPoisonId(active ? null : p.playerId!)
                          }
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

      // Target-picking roles (Werewolf, Serigala Putih, Peramal, Dokter, Pengawal, Cupid, Peniru, Anak Liar, Pembunuh Berantai, Peniup Seruling)
      const isWolfAction = kind === 'werewolf_pack' || kind === 'serigala_putih';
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

      return (
        <section
          className={`rounded-3xl border p-5 space-y-4 backdrop-blur-md shadow-2xl ${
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
              <h2 className="font-storybook text-3xl text-[#e9e6f4] mt-0.5">
                {kind === 'cupid'
                  ? 'Pilih 2 Sepasang Kekasih'
                  : kind === 'peniup_seruling'
                    ? 'Pesona 2 Warga'
                    : isWolfAction
                      ? `Pilih ${maxSelect} Korban Malam Ini`
                      : 'Pilih 1 Target'}
              </h2>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-[#2a1650]/80 border border-[#e9e6f4]/15 tabular-nums">
              {nightTargets.length}/{maxSelect}
            </span>
          </div>

          {isWolfAction && me.wolfTeammates.length > 0 && (
            <div className="rounded-2xl border border-[#c2284b]/45 bg-[#c2284b]/15 p-3 space-y-1.5 text-xs">
              <div className="font-semibold text-[#fda4af]">Sesama Kawanan Werewolf:</div>
              <div className="flex flex-wrap gap-1.5">
                {me.wolfTeammates.map((w) => (
                  <span
                    key={w.playerId}
                    className="px-2.5 py-0.5 rounded-full bg-[#0b0a1a]/75 border border-[#c2284b]/50 text-[#fecdd3]"
                  >
                    {w.name} ({ROLES[w.role].name})
                  </span>
                ))}
              </div>
              {me.wolfPackVotes.length > 0 && (
                <div className="text-[11px] text-[#fde68a] pt-1">
                  Pilihan kawanan:{' '}
                  {me.wolfPackVotes
                    .map((v) => {
                      const tNames = v.targetIds
                        .map((id) => room.players.find((pl) => pl.playerId === id)?.name ?? id)
                        .join(', ');
                      return `${v.wolfName} → ${tNames || '-'}`;
                    })
                    .join(' • ')}
                </div>
              )}
            </div>
          )}

          {me.canAlfaConvert && (
            <button
              type="button"
              onClick={() => {
                setAlfaConvert((v) => !v);
                setNightTargets((prev) => prev.slice(0, 1));
              }}
              className={`w-full min-h-[46px] px-3.5 py-2 rounded-2xl border text-xs font-semibold flex items-center justify-between cursor-pointer ${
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

          <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-0.5">
            {candidates.map((p) => {
              const pid = p.playerId!;
              const selected = nightTargets.includes(pid);
              const blockedDoctor = kind === 'dokter' && me.lastDoctorTargetId === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  disabled={blockedDoctor}
                  onClick={() => toggleNightTarget(pid, maxSelect)}
                  className={`min-h-[50px] px-3 py-2 rounded-2xl border text-left transition flex items-center justify-between gap-2 cursor-pointer disabled:opacity-35 ${
                    selected
                      ? isWolfAction
                        ? 'border-[#c2284b] bg-[#c2284b]/30 text-[#fecdd3]'
                        : 'border-[#f0b45a] bg-[#f0b45a]/22 text-[#fde68a]'
                      : 'border-[#e9e6f4]/16 bg-[#2a1650]/45 text-[#e9e6f4]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold truncate">{p.name}</div>
                    {blockedDoctor && (
                      <div className="text-[10px] text-[#fda4af]">Malam lalu</div>
                    )}
                  </div>
                  {selected &&
                    (kind === 'dokter' || kind === 'pengawal' ? (
                      <Shield className="w-4 h-4 text-[#2dd4bf] shrink-0" />
                    ) : (
                      <Check className="w-4 h-4 shrink-0" />
                    ))}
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

          <button
            type="button"
            disabled={nightTargets.length < Math.min(maxSelect, candidates.length)}
            onClick={() => {
              soundEngine.play('vote-lock', soundEnabled);
              safeRun(() =>
                submitNightMut({
                  code,
                  sessionId,
                  payload: {
                    targetIds: nightTargets,
                    alfaConvert,
                    whiteWolfTargetId: whiteWolfTarget ?? undefined,
                  },
                })
              );
            }}
            className={`w-full min-h-[52px] rounded-2xl font-semibold text-sm disabled:opacity-40 cursor-pointer ${
              isWolfAction ? 'bg-[#c2284b] text-[#e9e6f4]' : 'bg-[#f0b45a] text-[#0b0a1a]'
            }`}
          >
            Kunci Aksi Malam
          </button>
        </section>
      );
    };

    return (
      <div className="max-w-lg mx-auto px-4 py-5 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        {transitionLoader && <LoadingOverlay {...transitionLoader} />}
        <div>
          {renderTopBar()}
          {renderError()}
        </div>

        <main className="my-auto py-4 space-y-4">{renderNightPrivateCard()}</main>

        {canForceEnd && (
          <button
            type="button"
            onClick={() => safeRun(() => resolveNightMut({ code, sessionId }))}
            className="w-full min-h-[46px] rounded-2xl border border-[#f0b45a]/45 bg-[#2a1650]/75 text-xs font-semibold text-[#fde68a] cursor-pointer"
          >
            {secLeft === 0
              ? 'Waktu Habis — Selesaikan Fase Malam Sekarang'
              : 'Selesaikan Malam (Host)'}
          </button>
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
        {transitionLoader && <LoadingOverlay {...transitionLoader} />}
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
            <p className="text-sm text-[#e9e6f4]/80">
              {deaths.length === 0
                ? 'Semalam berlalu dengan tenang. Tidak ada warga yang gugur.'
                : 'Berikut warga Desa Kabut yang gugur semalam beserta perannya:'}
            </p>

            {deaths.length > 0 && (
              <div className="space-y-2 text-left">
                {deaths.map((d) => {
                  const p = room.players.find((pl) => pl.playerId === d.playerId);
                  if (!p) return null;
                  return (
                    <div
                      key={`${d.playerId}-${d.cause}`}
                      className="rounded-2xl border border-[#c2284b]/55 bg-[#c2284b]/15 p-3.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Skull className="w-4 h-4 text-[#fda4af] shrink-0" />
                        <span className="font-semibold text-sm text-[#e9e6f4] truncate">
                          {p.name}
                        </span>
                      </div>
                      {p.revealedRole && <RoleSummaryBadge roleId={p.revealedRole} />}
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

          {/* Pemburu shot (visible to Pemburu or Host if needed) */}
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
          <div>
            {me.isHost ? (
              <button
                type="button"
                onClick={() => safeRun(() => startVotingMut({ code, sessionId }))}
                className="w-full min-h-[52px] rounded-2xl font-semibold text-base text-[#0b0a1a] flex items-center justify-center gap-2 cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
              >
                {room.winner ? (
                  <>
                    <Trophy className="w-5 h-5" />
                    <span>Umumkan Pemenang!</span>
                  </>
                ) : (
                  <>
                    <Gavel className="w-5 h-5" />
                    <span>Buka Voting Rahasia</span>
                  </>
                )}
              </button>
            ) : (
              <p className="text-center text-xs text-[#e9e6f4]/70">
                Berdiskusilah sekarang — menunggu host membuka sesi voting...
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  /* ==========================================================================
   * PHASE 5: SIMULTANEOUS SECRET VOTING (Each Device Votes Privately)
   * ======================================================================== */
  if (room.status === 'voting') {
    const aliveList = room.players.filter((p) => p.alive);
    const candidates = aliveList.filter((p) => p.playerId && p.playerId !== me.playerId);
    const canForceTally = me.isHost || (secLeft !== null && secLeft <= 0);

    return (
      <div className="max-w-lg mx-auto px-4 py-5 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        {transitionLoader && <LoadingOverlay {...transitionLoader} />}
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

        {canForceTally && (
          <button
            type="button"
            onClick={() => safeRun(() => resolveVoteMut({ code, sessionId }))}
            className="w-full min-h-[46px] rounded-2xl border border-[#f0b45a]/45 bg-[#2a1650]/75 text-xs font-semibold text-[#fde68a] cursor-pointer"
          >
            {secLeft === 0 ? 'Waktu Habis — Hitung Hasil Voting' : 'Tutup & Hitung Voting (Host)'}
          </button>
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
        {transitionLoader && <LoadingOverlay {...transitionLoader} />}
        <div>
          {renderTopBar()}
          {renderError()}
        </div>

        <main className="my-auto py-4 space-y-4">
          <section className="rounded-3xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/88 p-6 text-center space-y-3 shadow-2xl">
            {vs?.executedName ? (
              <>
                <Skull className="w-9 h-9 mx-auto text-[#fda4af]" />
                <p className="text-xs uppercase tracking-widest text-[#fda4af]">
                  Suara Terbanyak — Dieksekusi
                </p>
                <h2 className="font-storybook text-4xl text-[#e9e6f4]">{vs.executedName}</h2>
                {vs.executedRole && <RoleSummaryBadge roleId={vs.executedRole} />}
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
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat room.');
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
      setErrorMsg(err instanceof Error ? err.message : 'Gagal bergabung ke room.');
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

