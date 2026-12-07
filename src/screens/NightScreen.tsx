import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Heart,
  Moon,
  Shield,
  Sparkles,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  getActiveNightSteps,
  getAlivePlayers,
  getAliveWolves,
  getUnprotectedWolfVictims,
  getWerewolfTargetCount,
  inspectRoleAsPeramal,
} from '../engine/gameEngine';
import { narrator, type VoiceProfile } from '../engine/narrator';
import {
  GENERAL_SCRIPTS,
  NIGHT_STEP_SCRIPTS,
  pickScriptEntry,
} from '../engine/narratorScripts';
import { isWolfPackRole, ROLES } from '../engine/roles';
import type { GameState, NightActions, NightStepId } from '../engine/types';
import type { AtmosphereMood } from '../components/AtmosphereBackground';
import {
  getTeamBadgeClass,
  getTeamLabel,
  RoleIcon,
  RoleSummaryBadge,
} from '../components/RoleVisuals';

interface NightScreenProps {
  gameState: GameState;
  soundEnabled: boolean;
  humanNarrator: boolean;
  fastMode: boolean;
  voiceProfile: VoiceProfile;
  browserVoiceURI: string;
  onMoodChange: (mood: AtmosphereMood) => void;
  onFinishNight: (actions: NightActions) => void;
}

const STEP_TITLE: Record<NightStepId, string> = {
  peniru: 'Peniru',
  cupid: 'Cupid',
  anak_liar: 'Anak Liar',
  tukang: 'Para Tukang',
  antek: 'Antek',
  peramal: 'Peramal',
  dokter: 'Dokter',
  pengawal: 'Pengawal',
  werewolf_pack: 'Kawanan Werewolf',
  serigala_putih: 'Serigala Putih',
  pembunuh_berantai: 'Pembunuh Berantai',
  penyihir: 'Penyihir',
  peniup_seruling: 'Peniup Seruling',
};

export const NightScreen: React.FC<NightScreenProps> = ({
  gameState,
  soundEnabled,
  humanNarrator,
  fastMode,
  voiceProfile,
  browserVoiceURI,
  onMoodChange,
  onFinishNight,
}) => {
  const steps = useMemo(() => getActiveNightSteps(gameState), [gameState]);
  const alivePlayers = useMemo(() => getAlivePlayers(gameState), [gameState]);
  const aliveWolves = useMemo(() => getAliveWolves(gameState), [gameState]);
  const kepalaDesa = useMemo(
    () => alivePlayers.find((p) => p.role === 'kepala_desa') ?? null,
    [alivePlayers]
  );

  // stepIndex === -1 means Intro "Semua tutup mata"
  const [stepIndex, setStepIndex] = useState(-1);
  const [subPhase, setSubPhase] = useState<
    'call' | 'action' | 'seer-result' | 'intro-settle' | 'sleeping'
  >('call');
  const [actions, setActions] = useState<NightActions>({});
  const [sleepText, setSleepText] = useState('');
  const [sleepCountdown, setSleepCountdown] = useState<number>(3);
  const pendingNextActionsRef = useRef<NightActions>({});
  const sleepTimersRef = useRef<number[]>([]);

  // Local temporary selection per step
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [alfaConvert, setAlfaConvert] = useState(false);
  const [witchHealId, setWitchHealId] = useState<string | null>(null);
  const [witchPoisonId, setWitchPoisonId] = useState<string | null>(null);
  const [seerCheckedId, setSeerCheckedId] = useState<string | null>(null);

  const currentStep: NightStepId | null = stepIndex >= 0 ? steps[stepIndex] ?? null : null;

  const narratorOpts = useMemo(
    () => ({
      enabled: soundEnabled,
      humanNarrator,
      profile: voiceProfile,
      browserVoiceURI,
    }),
    [soundEnabled, humanNarrator, voiceProfile, browserVoiceURI]
  );

  const clearSleepTimers = () => {
    for (const id of sleepTimersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    sleepTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearSleepTimers();
      narrator.stop();
    };
  }, []);

  // Sync atmosphere mood (blood red moon when Werewolf or Serigala Putih is awake, calm back to night while closing eyes!)
  useEffect(() => {
    if (
      subPhase !== 'sleeping' &&
      subPhase !== 'intro-settle' &&
      (currentStep === 'werewolf_pack' || currentStep === 'serigala_putih')
    ) {
      onMoodChange('blood');
    } else {
      onMoodChange('night');
    }
  }, [currentStep, subPhase, onMoodChange]);

  // Current narrator script entry (with clip ID for soft studio neural audio!)
  const currentEntry = useMemo(() => {
    if (stepIndex === -1) {
      return pickScriptEntry(GENERAL_SCRIPTS.nightFall, gameState.round);
    }
    if (!currentStep) return { id: '', text: '' };
    return pickScriptEntry(NIGHT_STEP_SCRIPTS[currentStep].wake, gameState.round + stepIndex);
  }, [stepIndex, currentStep, gameState.round]);

  // Auto-speak on intro & whenever a new role is called
  useEffect(() => {
    if (stepIndex === -1 && subPhase !== 'intro-settle') {
      narrator.speakEntry(currentEntry, { ...narratorOpts, cue: 'night-swell' });
    } else if (stepIndex >= 0 && subPhase === 'call' && currentStep) {
      const cue =
        currentStep === 'werewolf_pack' || currentStep === 'serigala_putih'
          ? 'blood-pulse'
          : 'soft-chime';
      narrator.speakEntry(currentEntry, { ...narratorOpts, cue });
    }
  }, [stepIndex, subPhase, currentStep, currentEntry, narratorOpts]);

  const resetLocalInputs = () => {
    setSelectedIds([]);
    setAlfaConvert(false);
    setWitchHealId(null);
    setWitchPoisonId(null);
    setSeerCheckedId(null);
  };

  const proceedAfterSleep = () => {
    clearSleepTimers();
    narrator.stop();

    if (subPhase === 'intro-settle') {
      if (steps.length === 0) {
        onFinishNight({});
      } else {
        setStepIndex(0);
        setSubPhase('call');
      }
      return;
    }

    const nextIdx = stepIndex + 1;
    if (nextIdx >= steps.length) {
      onFinishNight(pendingNextActionsRef.current);
    } else {
      setStepIndex(nextIdx);
      setSubPhase('call');
    }
  };

  const startPauseCountdown = (ms: number, onDone: () => void) => {
    const startTime = Date.now();
    setSleepCountdown(Math.max(1, Math.ceil(ms / 1000)));

    const intervalId = window.setInterval(() => {
      const remaining = Math.max(0, ms - (Date.now() - startTime));
      setSleepCountdown(Math.ceil(remaining / 1000));
    }, 200);
    const timeoutId = window.setTimeout(() => {
      clearSleepTimers();
      onDone();
    }, ms);
    sleepTimersRef.current.push(intervalId, timeoutId);
  };

  const handleStartCallingRoles = () => {
    clearSleepTimers();
    if (steps.length === 0) {
      onFinishNight({});
      return;
    }

    const settleMs = fastMode ? 1200 : 2800;
    setSleepText('Pastikan semua pemain sudah meletakkan perangkat dan menutup mata...');
    setSubPhase('intro-settle');
    startPauseCountdown(settleMs, () => {
      setStepIndex(0);
      setSubPhase('call');
    });
  };

  const advanceToNextStep = (updatedActions: NightActions) => {
    clearSleepTimers();
    pendingNextActionsRef.current = updatedActions;
    const sleepEntry = currentStep
      ? pickScriptEntry(NIGHT_STEP_SCRIPTS[currentStep].sleep, gameState.round)
      : { id: '', text: 'Silakan tutup kembali matamu.' };

    resetLocalInputs();
    setSleepText(sleepEntry.text);
    setSubPhase('sleeping');

    const postVoicePauseMs = fastMode ? 900 : 2200;
    const silentPauseMs = fastMode ? 1400 : 3400;

    const finishSleep = () => {
      const nextIdx = stepIndex + 1;
      if (nextIdx >= steps.length) {
        onFinishNight(updatedActions);
      } else {
        setStepIndex(nextIdx);
        setSubPhase('call');
      }
    };

    if (soundEnabled && !humanNarrator) {
      // Wait until the soft "silakan tutup matamu kembali" VO finishes, THEN wait postVoicePauseMs!
      setSleepCountdown(fastMode ? 2 : 4);
      // Safety fallback in case audio playback is blocked by browser autoplay policy
      const safetyTimer = window.setTimeout(() => {
        clearSleepTimers();
        finishSleep();
      }, fastMode ? 5500 : 9500);
      sleepTimersRef.current.push(safetyTimer);

      narrator.speakSequence([sleepEntry], {
        ...narratorOpts,
        cue: 'soft-chime',
        onComplete: () => {
          clearSleepTimers();
          startPauseCountdown(postVoicePauseMs, finishSleep);
        },
      });
    } else {
      startPauseCountdown(silentPauseMs, finishSleep);
    }
  };

  const toggleSelect = (id: string, maxSelect: number) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (maxSelect === 1) return [id];
      if (prev.length >= maxSelect) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleConfirmStep = () => {
    if (!currentStep) return;

    if (currentStep === 'peramal' && subPhase === 'action') {
      if (selectedIds.length !== 1) return;
      setSeerCheckedId(selectedIds[0]);
      setSubPhase('seer-result');
      return;
    }

    const nextActions: NightActions = { ...actions };

    switch (currentStep) {
      case 'peniru':
        if (selectedIds[0]) nextActions.peniruTargetId = selectedIds[0];
        break;
      case 'cupid':
        if (selectedIds.length === 2) {
          nextActions.cupidLoverIds = [selectedIds[0], selectedIds[1]];
        }
        break;
      case 'anak_liar':
        if (selectedIds[0]) nextActions.anakLiarIdolId = selectedIds[0];
        break;
      case 'peramal':
        if (seerCheckedId) nextActions.peramalTargetId = seerCheckedId;
        break;
      case 'dokter':
        if (selectedIds[0]) nextActions.dokterTargetId = selectedIds[0];
        break;
      case 'pengawal':
        if (selectedIds[0]) nextActions.pengawalTargetId = selectedIds[0];
        break;
      case 'werewolf_pack':
        nextActions.werewolfTargetIds = selectedIds;
        nextActions.alfaConvert = alfaConvert;
        break;
      case 'serigala_putih':
        if (selectedIds[0]) nextActions.serigalaPutihTargetId = selectedIds[0];
        break;
      case 'pembunuh_berantai':
        if (selectedIds[0]) nextActions.pembunuhBerantaiTargetId = selectedIds[0];
        break;
      case 'penyihir':
        if (witchHealId) nextActions.penyihirHealTargetId = witchHealId;
        if (witchPoisonId) nextActions.penyihirPoisonTargetId = witchPoisonId;
        break;
      case 'peniup_seruling':
        nextActions.peniupSerulingTargetIds = selectedIds;
        break;
      default:
        break;
    }

    setActions(nextActions);
    advanceToNextStep(nextActions);
  };

  // Closing-eyes calm pause screen (after intro OR right after any role clicks "Tutup Mata")
  if (subPhase === 'intro-settle' || subPhase === 'sleeping') {
    const isLastRole = subPhase === 'sleeping' && stepIndex + 1 >= steps.length;
    return (
      <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        <div className="flex items-center justify-between text-xs text-[#e9e6f4]/70">
          <span className="px-3 py-1 rounded-full border border-[#e9e6f4]/15 bg-[#0b0a1a]/65">
            Malam ke-{gameState.round} • Jeda Tutup Mata
          </span>
          <span className="font-mono text-[#f0b45a] tabular-nums">
            {sleepCountdown > 0 ? `${sleepCountdown} dtk` : 'Sebentar...'}
          </span>
        </div>

        <main className="my-auto py-8">
          <div className="rounded-3xl border border-[#f0b45a]/28 bg-[#0b0a1a]/86 backdrop-blur-md p-7 text-center space-y-6 shadow-2xl">
            <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
              <div
                className="absolute -inset-3 rounded-full blur-xl opacity-55"
                style={{
                  background:
                    'radial-gradient(circle, rgba(240,180,90,0.4) 0%, rgba(90,29,78,0) 70%)',
                }}
              />
              <div className="relative w-16 h-16 rounded-2xl bg-[#2a1650]/90 border border-[#f0b45a]/45 flex items-center justify-center text-[#f0b45a]">
                <EyeOff className="w-8 h-8" />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.22em] text-[#f0b45a]">
                {subPhase === 'intro-settle'
                  ? 'Semua Warga Bersiap'
                  : 'Silakan Tutup Mata'}
              </p>
              <h2 className="font-storybook text-3xl sm:text-4xl text-[#e9e6f4]">
                {subPhase === 'intro-settle'
                  ? 'Pejamkan Mata Kalian'
                  : 'Kembali Terlelap...'}
              </h2>
              <p className="text-sm sm:text-base text-[#e9e6f4]/85 leading-relaxed pt-1">
                “{sleepText}”
              </p>
            </div>

            <p className="text-xs text-[#e9e6f4]/60">
              {isLastRole
                ? 'Menunggu fajar menyingsing setelah mata ditutup...'
                : 'Letakkan perangkat dan tutup mata — giliran berikutnya segera dipanggil.'}
            </p>

            <button
              type="button"
              onClick={proceedAfterSleep}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#e9e6f4]/20 bg-[#2a1650]/65 text-xs font-medium text-[#e9e6f4]/85 hover:border-[#f0b45a]/55 hover:text-[#f0b45a] transition cursor-pointer"
            >
              Lanjut Sekarang
            </button>
          </div>
        </main>

        <div className="text-center text-xs text-[#e9e6f4]/45">
          Jeda otomatis agar pemain sempat menutup mata tanpa terburu-buru
        </div>
      </div>
    );
  }

  // Intro Screen
  if (stepIndex === -1) {
    return (
      <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        <div className="flex items-center justify-between text-xs text-[#e9e6f4]/70">
          <span className="px-3 py-1 rounded-full border border-[#e9e6f4]/15 bg-[#0b0a1a]/65">
            Malam ke-{gameState.round}
          </span>
          <button
            type="button"
            onClick={() =>
              narrator.speakEntry(currentEntry, { ...narratorOpts, cue: 'night-swell' })
            }
            className="min-h-[40px] px-3 rounded-xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/65 inline-flex items-center gap-1.5 hover:border-[#f0b45a]/50 transition cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-[#f0b45a]" />
            <span>Ulangi Suara</span>
          </button>
        </div>

        <main className="my-auto py-8 text-center space-y-6">
          <div className="rounded-3xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/78 backdrop-blur-md p-7 space-y-5 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2a1650]/85 border border-[#f0b45a]/40 flex items-center justify-center text-[#f0b45a]">
              <Moon className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.22em] text-[#f0b45a]">
                {humanNarrator ? 'Naskah Narator Manusia' : 'Narator Suara Desa Kabut'}
              </p>
              <h2 className="font-storybook text-4xl text-[#e9e6f4]">
                Malam ke-{gameState.round}
              </h2>
              <p className="text-base text-[#e9e6f4]/85 leading-relaxed pt-1">
                “{currentEntry.text}”
              </p>
            </div>

            {gameState.round === 1 && kepalaDesa && (
              <div className="rounded-2xl border border-[#f0b45a]/40 bg-[#f0b45a]/12 p-3.5 text-xs text-[#fde68a] flex items-center justify-center gap-2">
                <Crown className="w-4 h-4 shrink-0" />
                <span>
                  <strong>{kepalaDesa.name}</strong> adalah <strong>Kepala Desa</strong> (terbuka sejak awal, suara bernilai 2).
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleStartCallingRoles}
              className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-lg hover:brightness-105 transition cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
            >
              Mulai Panggil Peran ({steps.length} Giliran)
            </button>
          </div>
        </main>

        <div className="text-center text-xs text-[#e9e6f4]/50">
          Pemain hidup: {alivePlayers.length} orang
        </div>
      </div>
    );
  }

  if (!currentStep) return null;

  const isWolfStep = currentStep === 'werewolf_pack' || currentStep === 'serigala_putih';

  // Sub-phase A: Privacy Call Screen before role opens their action UI
  if (subPhase === 'call') {
    return (
      <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col justify-between anim-mist-wipe">
        <div className="flex items-center justify-between text-xs text-[#e9e6f4]/70">
          <span className="px-3 py-1 rounded-full border border-[#e9e6f4]/15 bg-[#0b0a1a]/65">
            Malam {gameState.round} • Giliran {stepIndex + 1}/{steps.length}
          </span>
          <button
            type="button"
            onClick={() =>
              narrator.speakEntry(currentEntry, {
                ...narratorOpts,
                cue: isWolfStep ? 'blood-pulse' : 'soft-chime',
              })
            }
            className="min-h-[40px] px-3 rounded-xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/65 inline-flex items-center gap-1.5 hover:border-[#f0b45a]/50 transition cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-[#f0b45a]" />
            <span>Bacakan</span>
          </button>
        </div>

        <main className="my-auto py-6">
          <div
            className={`rounded-3xl border p-7 text-center space-y-5 backdrop-blur-md shadow-2xl ${
              isWolfStep
                ? 'border-[#c2284b]/65 bg-[#190916]/85 shadow-[0_0_40px_rgba(194,40,75,0.28)]'
                : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/82'
            }`}
          >
            <div
              className={`w-16 h-16 mx-auto rounded-2xl border flex items-center justify-center ${
                isWolfStep
                  ? 'border-[#c2284b]/70 bg-[#c2284b]/25 text-[#fda4af]'
                  : 'border-[#f0b45a]/40 bg-[#2a1650]/85 text-[#f0b45a]'
              }`}
            >
              <RoleIcon
                roleId={currentStep === 'werewolf_pack' ? 'werewolf' : currentStep}
                className="w-8 h-8"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.22em] text-[#f0b45a]">
                Panggilan Malam
              </p>
              <h2 className="font-storybook text-4xl text-[#e9e6f4]">
                {STEP_TITLE[currentStep]}
              </h2>
              <p className="text-sm sm:text-base text-[#e9e6f4]/85 leading-relaxed pt-1">
                “{currentEntry.text}”
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSubPhase('action')}
              className={`w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base shadow-lg hover:brightness-105 transition cursor-pointer ${
                isWolfStep ? 'bg-[#c2284b] text-[#e9e6f4]' : 'text-[#0b0a1a]'
              }`}
              style={
                isWolfStep
                  ? undefined
                  : { background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }
              }
            >
              Buka Aksi {STEP_TITLE[currentStep]}
            </button>
          </div>
        </main>

        <p className="text-center text-xs text-[#e9e6f4]/55">
          Pastikan hanya pemilik peran ini yang membuka mata.
        </p>
      </div>
    );
  }

  // Sub-phase C: Seer inspection result screen (exact role!)
  if (subPhase === 'seer-result' && seerCheckedId) {
    const inspected = alivePlayers.find((p) => p.id === seerCheckedId);
    const exactRoleId = inspectRoleAsPeramal(gameState, seerCheckedId);
    const roleDef = exactRoleId ? ROLES[exactRoleId] : null;

    return (
      <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col justify-center anim-mist-wipe">
        <div
          className="rounded-3xl border-2 p-7 text-center space-y-5 bg-[#0b0a1a]/92 backdrop-blur-md shadow-2xl"
          style={{
            borderColor: roleDef ? `${roleDef.accentHex}cc` : '#a78bfa',
            boxShadow: roleDef ? `0 0 36px ${roleDef.accentHex}33` : undefined,
          }}
        >
          <div
            className="w-16 h-16 mx-auto rounded-2xl border-2 flex items-center justify-center"
            style={
              roleDef
                ? {
                    backgroundColor: roleDef.badgeBg,
                    borderColor: `${roleDef.accentHex}88`,
                    color: roleDef.accentHex,
                  }
                : undefined
            }
          >
            {exactRoleId ? (
              <RoleIcon roleId={exactRoleId} className="w-8 h-8" />
            ) : (
              <Eye className="w-8 h-8" />
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs uppercase tracking-widest text-[#e9e6f4]/65">
              Hasil Terawangan Peramal
            </p>
            <h3 className="font-storybook text-3xl text-[#e9e6f4]">{inspected?.name}</h3>
            {roleDef && (
              <>
                <div className="pt-1 flex flex-col items-center gap-2">
                  <span
                    className="font-storybook text-4xl tracking-wide"
                    style={{ color: roleDef.accentHex }}
                  >
                    {roleDef.name}
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold border ${getTeamBadgeClass(
                      roleDef.team
                    )}`}
                  >
                    {getTeamLabel(roleDef.team)}
                  </span>
                </div>
                <p className="text-xs text-[#e9e6f4]/80 pt-1">{roleDef.shortDesc}</p>
              </>
            )}
          </div>

          <p className="text-xs text-[#e9e6f4]/65">
            Ingat peran pastinya baik-baik, lalu tutup matamu sebelum menekan tombol di bawah.
          </p>

          <button
            type="button"
            onClick={handleConfirmStep}
            className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] cursor-pointer"
            style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
          >
            Sembunyikan &amp; Lanjut
          </button>
        </div>
      </div>
    );
  }

  // Sub-phase B: Role-Specific Action UI
  const actorPlayer = alivePlayers.find((p) => p.role === currentStep);
  const wolfRequiredTargets = getWerewolfTargetCount(gameState);
  const hasAliveAlfa = alivePlayers.some((p) => p.role === 'serigala_alfa');
  const canAlfaConvert =
    currentStep === 'werewolf_pack' &&
    hasAliveAlfa &&
    !gameState.alfaUsedConvert &&
    wolfRequiredTargets === 1;
  const gadisKecilAlive = alivePlayers.some((p) => p.role === 'gadis_kecil');

  const getTargetCandidates = () => {
    switch (currentStep) {
      case 'peniru':
      case 'anak_liar':
      case 'pengawal':
      case 'pembunuh_berantai':
      case 'peramal':
        return alivePlayers.filter((p) => p.id !== actorPlayer?.id);
      case 'dokter':
      case 'cupid':
        return alivePlayers;
      case 'werewolf_pack':
        return alivePlayers.filter((p) => !isWolfPackRole(p.role));
      case 'serigala_putih':
        return aliveWolves.filter((p) => p.role !== 'serigala_putih');
      case 'peniup_seruling':
        return alivePlayers.filter((p) => p.role !== 'peniup_seruling' && !p.enchanted);
      default:
        return [];
    }
  };

  if (currentStep === 'tukang' || currentStep === 'antek') {
    const shownPlayers =
      currentStep === 'tukang'
        ? alivePlayers.filter((p) => p.role === 'tukang')
        : aliveWolves;

    return (
      <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col justify-center anim-mist-wipe">
        <div className="rounded-3xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/88 backdrop-blur-md p-6 space-y-5 shadow-2xl">
          <div className="text-center space-y-1">
            <h3 className="font-storybook text-3xl text-[#f0b45a]">
              {currentStep === 'tukang' ? 'Daftar Sesama Tukang' : 'Daftar Para Werewolf'}
            </h3>
            <p className="text-xs text-[#e9e6f4]/75">
              {currentStep === 'tukang'
                ? 'Kalian adalah warga sejati yang saling mengenal sejak malam pertama.'
                : 'Bantu mereka menang di siang hari tanpa ketahuan. Mereka tidak mengenalmu.'}
            </p>
          </div>

          <div className="space-y-2">
            {shownPlayers.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-2xl border border-[#e9e6f4]/15 bg-[#2a1650]/65 flex items-center justify-between"
              >
                <span className="font-semibold text-sm text-[#e9e6f4]">{p.name}</span>
                <RoleSummaryBadge roleId={p.role} />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleConfirmStep}
            className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] cursor-pointer"
            style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
          >
            Selesai &amp; Tutup Mata
          </button>
        </div>
      </div>
    );
  }

  if (currentStep === 'penyihir') {
    const unprotectedVictims = getUnprotectedWolfVictims(gameState, actions);
    const victimPlayers = unprotectedVictims
      .map((id) => alivePlayers.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    return (
      <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col anim-mist-wipe">
        <div className="rounded-3xl border border-[#c084fc]/45 bg-[#0b0a1a]/88 backdrop-blur-md p-5 space-y-5 my-auto shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#c084fc]/20 border border-[#c084fc]/50 flex items-center justify-center text-[#c084fc]">
              <Wand2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-storybook text-2xl text-[#e9e6f4]">Giliran Penyihir</h3>
              <p className="text-xs text-[#e9e6f4]/70">
                Gunakan ramuan dengan bijak — masing-masing hanya sekali pakai.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#2dd4bf]/35 bg-[#2a1650]/45 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#5eead4]">Ramuan Penyembuh</span>
              <span className="text-xs text-[#e9e6f4]/70">
                {gameState.witchHealUsed ? 'Sudah terpakai' : 'Tersedia (1x)'}
              </span>
            </div>

            {victimPlayers.length === 0 ? (
              <p className="text-xs text-[#e9e6f4]/70">
                Tidak ada korban werewolf yang perlu disembuhkan malam ini (atau sudah terlindungi).
              </p>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-[#fda4af]">
                  Korban werewolf malam ini:{' '}
                  <strong>{victimPlayers.map((v) => v.name).join(', ')}</strong>
                </p>
                {!gameState.witchHealUsed &&
                  victimPlayers.map((v) => {
                    const active = witchHealId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setWitchHealId(active ? null : v.id)}
                        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium transition flex items-center justify-between cursor-pointer ${
                          active
                            ? 'border-[#2dd4bf] bg-[#2dd4bf]/25 text-[#ccfbf1]'
                            : 'border-[#e9e6f4]/20 bg-[#0b0a1a]/65 text-[#e9e6f4]'
                        }`}
                      >
                        <span>Sembuhkan {v.name}</span>
                        {active && <Check className="w-4 h-4" />}
                      </button>
                    );
                  })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#c2284b]/45 bg-[#2a1650]/45 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#fda4af]">Ramuan Racun</span>
              <span className="text-xs text-[#e9e6f4]/70">
                {gameState.witchPoisonUsed ? 'Sudah terpakai' : 'Tersedia (1x)'}
              </span>
            </div>

            {gameState.witchPoisonUsed ? (
              <p className="text-xs text-[#e9e6f4]/65">
                Ramuan racun sudah digunakan di malam sebelumnya.
              </p>
            ) : (
              <>
                <p className="text-xs text-[#e9e6f4]/70">
                  Opsional — racun menembus perlindungan Dokter. Ketuk pemain untuk meracuni:
                </p>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {alivePlayers
                    .filter((p) => p.role !== 'penyihir')
                    .map((p) => {
                      const active = witchPoisonId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setWitchPoisonId(active ? null : p.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition flex items-center justify-between cursor-pointer ${
                            active
                              ? 'border-[#c2284b] bg-[#c2284b]/30 text-[#fecdd3]'
                              : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-[#e9e6f4]'
                          }`}
                        >
                          <span className="truncate">{p.name}</span>
                          {active && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleConfirmStep}
            className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] cursor-pointer"
            style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
          >
            {witchHealId || witchPoisonId
              ? 'Gunakan Ramuan & Tutup Mata'
              : 'Simpan Ramuan & Tutup Mata'}
          </button>
        </div>
      </div>
    );
  }

  const candidates = getTargetCandidates();
  const maxSelect =
    currentStep === 'cupid'
      ? 2
      : currentStep === 'peniup_seruling'
        ? Math.min(2, candidates.length)
        : currentStep === 'werewolf_pack'
          ? Math.min(alfaConvert ? 1 : wolfRequiredTargets, candidates.length)
          : 1;

  const isOptionalStep = currentStep === 'serigala_putih' || candidates.length === 0;
  const canConfirm =
    isOptionalStep ||
    (currentStep === 'cupid' ? selectedIds.length === 2 : selectedIds.length === maxSelect);

  return (
    <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col anim-mist-wipe">
      <div
        className={`rounded-3xl border p-5 space-y-4 my-auto backdrop-blur-md shadow-2xl ${
          isWolfStep
            ? 'border-[#c2284b]/65 bg-[#160814]/90'
            : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/88'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#f0b45a]">
              Malam {gameState.round} • {STEP_TITLE[currentStep]}
            </p>
            <h3 className="font-storybook text-3xl text-[#e9e6f4] mt-0.5">
              {currentStep === 'cupid'
                ? 'Pilih 2 Sepasang Kekasih'
                : currentStep === 'peniup_seruling'
                  ? `Pesona ${maxSelect} Warga`
                  : currentStep === 'werewolf_pack'
                    ? wolfRequiredTargets === 2
                      ? 'Pilih 2 Korban (Amarah Anak Serigala!)'
                      : 'Sepakati 1 Korban Malam Ini'
                    : currentStep === 'serigala_putih'
                      ? 'Buru Sesama Serigala? (Opsional)'
                      : 'Pilih 1 Target'}
            </h3>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full bg-[#2a1650]/80 border border-[#e9e6f4]/15 text-[#e9e6f4]/80 tabular-nums">
            {selectedIds.length}/{maxSelect}
          </span>
        </div>

        {currentStep === 'werewolf_pack' && (
          <div className="rounded-2xl border border-[#c2284b]/45 bg-[#c2284b]/14 p-3 space-y-1.5">
            <div className="text-xs font-semibold text-[#fda4af]">
              Anggota Kawanan Malam Ini:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {aliveWolves.map((w) => (
                <span
                  key={w.id}
                  className="text-xs px-2.5 py-1 rounded-full bg-[#0b0a1a]/75 border border-[#c2284b]/50 text-[#fecdd3]"
                >
                  {w.name} ({ROLES[w.role].name})
                </span>
              ))}
            </div>
            {gadisKecilAlive && (
              <p className="text-[11px] text-[#fde68a]/85 pt-1 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Hati-hati, Gadis Kecil mungkin sedang mengintip di balik kabut...</span>
              </p>
            )}
          </div>
        )}

        {canAlfaConvert && (
          <button
            type="button"
            onClick={() => setAlfaConvert((v) => !v)}
            className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border text-xs font-semibold transition flex items-center justify-between cursor-pointer ${
              alfaConvert
                ? 'border-[#f0b45a] bg-[#f0b45a]/22 text-[#fde68a]'
                : 'border-[#c2284b]/45 bg-[#0b0a1a]/70 text-[#fda4af]'
            }`}
          >
            <span className="flex items-center gap-2 text-left">
              <Flame className="w-4 h-4 shrink-0" />
              <span>Kuasa Serigala Alfa: Ubah target jadi Werewolf (1x)</span>
            </span>
            <span className="px-2 py-0.5 rounded bg-[#0b0a1a]/70">
              {alfaConvert ? 'Aktif' : 'Mati'}
            </span>
          </button>
        )}

        {candidates.length === 0 ? (
          <p className="text-sm text-[#e9e6f4]/70 py-4 text-center">
            Tidak ada target yang memenuhi syarat malam ini.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 max-h-[44dvh] overflow-y-auto pr-1">
            {candidates.map((p) => {
              const isSelected = selectedIds.includes(p.id);
              const blockedDoctor =
                currentStep === 'dokter' && gameState.lastDoctorTargetId === p.id;

              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={blockedDoctor}
                  onClick={() => toggleSelect(p.id, maxSelect)}
                  className={`min-h-[52px] px-3 py-2.5 rounded-2xl border text-left transition flex items-center justify-between gap-2 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    isSelected
                      ? isWolfStep
                        ? 'border-[#c2284b] bg-[#c2284b]/30 text-[#fecdd3] ring-1 ring-[#c2284b]'
                        : 'border-[#f0b45a] bg-[#f0b45a]/22 text-[#fde68a] ring-1 ring-[#f0b45a]'
                      : 'border-[#e9e6f4]/16 bg-[#2a1650]/45 text-[#e9e6f4] hover:border-[#e9e6f4]/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{p.name}</div>
                    {blockedDoctor && (
                      <div className="text-[11px] text-[#fda4af]">Malam lalu</div>
                    )}
                    {currentStep === 'dokter' && p.role === 'dokter' && !blockedDoctor && (
                      <div className="text-[11px] text-[#5eead4]">Diri sendiri</div>
                    )}
                  </div>
                  {isSelected && (
                    <span className="shrink-0">
                      {currentStep === 'cupid' ? (
                        <Heart className="w-4 h-4 fill-current text-[#f472b6]" />
                      ) : currentStep === 'dokter' || currentStep === 'pengawal' ? (
                        <Shield className="w-4 h-4 text-[#2dd4bf]" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex gap-2 pt-2">
          {isOptionalStep && candidates.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                advanceToNextStep(actions);
              }}
              className="min-h-[52px] px-4 rounded-2xl border border-[#e9e6f4]/25 bg-[#0b0a1a]/75 text-sm font-medium text-[#e9e6f4] cursor-pointer"
            >
              Lewati
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirmStep}
            disabled={!canConfirm}
            className={`flex-1 min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base shadow-lg hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center justify-center gap-2 cursor-pointer ${
              isWolfStep ? 'bg-[#c2284b] text-[#e9e6f4]' : 'text-[#0b0a1a]'
            }`}
            style={
              isWolfStep
                ? undefined
                : { background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }
            }
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {currentStep === 'peramal'
                ? 'Terawang Pemain'
                : alfaConvert
                  ? 'Ubah Jadi Werewolf & Tutup Mata'
                  : 'Konfirmasi & Tutup Mata'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
