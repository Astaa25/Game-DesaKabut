import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones, Home, Volume2, VolumeX } from 'lucide-react';
import {
  AtmosphereBackground,
  type AtmosphereMood,
} from './components/AtmosphereBackground';
import {
  LoadingOverlay,
  type LoadingOverlayKind,
} from './components/LoadingOverlays';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { SplashScreen } from './components/SplashScreen';
import { VoiceSettingsModal } from './components/VoiceSettingsModal';
import {
  clampCompositionToPlayerCount,
  compositionToDeck,
  getRecommendedComposition,
} from './engine/composition';
import {
  advanceToNextNight,
  createInitialGameState,
  resolveHunterShot,
  resolveKepalaDesaTieBreak,
  resolveNight,
  resolveVoting,
  shuffleArray,
} from './engine/gameEngine';
import { narrator, type VoiceProfile } from './engine/narrator';
import type {
  DeathRecord,
  GameState,
  NightActions,
  NightEventLog,
  RoleComposition,
  RoleId,
  VoteResolutionResult,
} from './engine/types';
import { useReducedMotion } from './hooks/useReducedMotion';
import { CardPickerScreen } from './screens/CardPickerScreen';
import { EndScreen } from './screens/EndScreen';
import { HomeScreen } from './screens/HomeScreen';
import { MorningScreen } from './screens/MorningScreen';
import { NightScreen } from './screens/NightScreen';
import { OnlineModeScreen } from './screens/OnlineModeScreen';
import { RoleGuideScreen } from './screens/RoleGuideScreen';
import {
  SetupCountScreen,
  SetupNamesScreen,
  SetupRolesScreen,
} from './screens/SetupWizard';
import {
  VotingScreen,
  type SecretVoteSummary,
} from './screens/VotingScreen';

type Screen =
  | 'home'
  | 'setup-count'
  | 'setup-roles'
  | 'setup-names'
  | 'card-picker'
  | 'night'
  | 'morning'
  | 'voting'
  | 'end'
  | 'guide'
  | 'online';

const SPLASH_SESSION_KEY = 'desa_kabut_splash_seen';

interface ActiveLoader {
  kind: LoadingOverlayKind;
  title?: string;
  subtitle?: string;
}

function getInitialInviteRoomCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room') ?? '';
    return raw.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  } catch {
    return '';
  }
}

export const App: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const [inviteRoomCode] = useState<string>(() => getInitialInviteRoomCode());

  // Splash & Boot state
  const [booting, setBooting] = useState(true);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem(SPLASH_SESSION_KEY);
    } catch {
      return true;
    }
  });

  // Global user settings
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [humanNarrator, setHumanNarrator] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [hideDeadRoles, setHideDeadRoles] = useState(false);
  const [discussionSeconds, setDiscussionSeconds] = useState(60);
  const [votingSeconds, setVotingSeconds] = useState(45);
  const [voiceProfile, setVoiceProfile] = useState<VoiceProfile>(() => narrator.getProfile());
  const [browserVoiceURI, setBrowserVoiceURI] = useState<string>(() =>
    narrator.getBrowserVoiceURI()
  );
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

  // Navigation & visual mood (auto-open Online screen if opened via ?room=XXXX invite link!)
  const [screen, setScreen] = useState<Screen>(() =>
    getInitialInviteRoomCode().length === 4 ? 'online' : 'home'
  );
  const [mood, setMood] = useState<AtmosphereMood>('night');
  const [loader, setLoader] = useState<ActiveLoader | null>(null);
  const loaderTimerRef = useRef<number | null>(null);

  // Wizard setup state
  const [playerCount, setPlayerCount] = useState<number>(8);
  const [composition, setComposition] = useState<RoleComposition>(() =>
    getRecommendedComposition(8)
  );
  const [names, setNames] = useState<string[]>(() =>
    Array.from({ length: 8 }, () => '')
  );
  const [randomizeOrder, setRandomizeOrder] = useState(false);

  // Active game state
  const [turnOrderNames, setTurnOrderNames] = useState<string[]>([]);
  const [assignedRoles, setAssignedRoles] = useState<RoleId[]>([]);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [nightDeaths, setNightDeaths] = useState<DeathRecord[]>([]);
  const [nightEvents, setNightEvents] = useState<NightEventLog[]>([]);
  const [voteResult, setVoteResult] = useState<VoteResolutionResult | null>(null);
  const [voteSummary, setVoteSummary] = useState<SecretVoteSummary | null>(null);
  const [pendingHunterId, setPendingHunterId] = useState<string | null>(null);

  // App boot sequence (Siklus Fase Bulan while fonts settle, max 500ms)
  useEffect(() => {
    let active = true;
    const minTimer = new Promise<void>((res) =>
      window.setTimeout(res, reducedMotion ? 120 : 420)
    );
    const fontReady =
      typeof document !== 'undefined' && 'fonts' in document
        ? Promise.race([
            document.fonts.ready,
            new Promise<void>((res) => window.setTimeout(res, 700)),
          ])
        : Promise.resolve();

    Promise.all([minTimer, fontReady]).then(() => {
      if (active) setBooting(false);
    });

    return () => {
      active = false;
    };
  }, [reducedMotion]);

  // Helper to run a timed thematic loading overlay cleanly
  const runTimedLoader = useCallback(
    (
      config: ActiveLoader,
      normalDurationMs: number,
      onComplete: () => void
    ) => {
      if (loaderTimerRef.current) {
        window.clearTimeout(loaderTimerRef.current);
      }
      const duration = reducedMotion
        ? 140
        : fastMode
          ? Math.max(220, Math.round(normalDurationMs * 0.42))
          : normalDurationMs;

      setLoader(config);
      loaderTimerRef.current = window.setTimeout(() => {
        setLoader(null);
        onComplete();
      }, duration);
    },
    [fastMode, reducedMotion]
  );

  // Sync atmosphere mood with current screen
  useEffect(() => {
    if (screen === 'morning') {
      setMood('morning');
    } else if (screen === 'voting' || screen === 'setup-roles' || screen === 'setup-names') {
      setMood('dusk');
    } else if (screen === 'end') {
      setMood(gameState?.winner?.winner === 'werewolf' ? 'blood' : 'morning');
    } else if (screen !== 'night' && screen !== 'online') {
      setMood('night');
    }
  }, [screen, gameState]);

  const handleFinishSplash = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // Ignore private mode storage limits
    }
    setShowSplash(false);
  }, []);

  const handleChangeCount = (nextCount: number) => {
    setPlayerCount(nextCount);
    setComposition((prev) => clampCompositionToPlayerCount(prev, nextCount));
    setNames((prev) => {
      if (nextCount === prev.length) return prev;
      if (nextCount < prev.length) return prev.slice(0, nextCount);
      return [...prev, ...Array.from({ length: nextCount - prev.length }, () => '')];
    });
  };

  const handleStartCardPicking = () => {
    const cleanNames = names.map((n, i) => n.trim() || `Pemain ${i + 1}`);
    const orderedNames = randomizeOrder ? shuffleArray(cleanNames) : cleanNames;
    const shuffledDeck = shuffleArray(compositionToDeck(composition));

    runTimedLoader(
      {
        kind: 'deck-shuffle',
        title: 'Mengacak Kartu Peran...',
        subtitle: `Menyiapkan ${orderedNames.length} kartu tertutup di meja`,
      },
      750,
      () => {
        setTurnOrderNames(orderedNames);
        setAssignedRoles(shuffledDeck);
        setScreen('card-picker');
      }
    );
  };

  const handleReshuffleBetweenTurns = useCallback(
    (onDone: () => void) => {
      runTimedLoader(
        {
          kind: 'deck-shuffle',
          title: 'Mengacak Ulang Posisi Kartu...',
          subtitle: 'Susunan meja diacak agar tak terbaca pemain berikutnya',
        },
        480,
        onDone
      );
    },
    [runTimedLoader]
  );

  const handleCompleteCardPicking = () => {
    const initialState = createInitialGameState(turnOrderNames, assignedRoles);
    runTimedLoader(
      {
        kind: 'night-fall',
        title: 'Malam Pertama Tiba',
        subtitle: 'Semua pemain tutup mata. Desa Kabut terlelap...',
      },
      750,
      () => {
        setGameState(initialState);
        setNightDeaths([]);
        setNightEvents([]);
        setVoteResult(null);
        setVoteSummary(null);
        setPendingHunterId(null);
        setScreen('night');
      }
    );
  };

  const handleFinishNight = (actions: NightActions) => {
    if (!gameState) return;
    runTimedLoader(
      {
        kind: 'dawn-rising',
        title: 'Fajar Menyingsing...',
        subtitle: 'Menentukan siapa yang selamat melewati kabut semalam',
      },
      1150,
      () => {
        const res = resolveNight(gameState, actions);
        setGameState(res.nextState);
        setNightDeaths(res.deaths);
        setNightEvents(res.events);
        setPendingHunterId(res.pendingHunterId);
        setScreen('morning');
      }
    );
  };

  const handleMorningHunterShot = (hunterId: string, targetId: string) => {
    if (!gameState) return;
    const res = resolveHunterShot(gameState, hunterId, targetId);
    setGameState(res.nextState);
    setNightDeaths((prev) => [...prev, ...res.deaths]);
    setNightEvents((prev) => [...prev, ...res.events]);
    setPendingHunterId(res.pendingHunterId);
  };

  const handleSubmitVote = (summary: SecretVoteSummary) => {
    if (!gameState) return;
    runTimedLoader(
      {
        kind: 'vote-tally',
        title: 'Menghitung Suara Rahasia...',
        subtitle: `Semua ${summary.totalVoters} warga selesai memilih. Membuka hasil suara terbanyak...`,
      },
      900,
      () => {
        // Pass null for kepalaDesaChoiceId so ties with an alive Kepala Desa open the dedicated tie-break screen!
        const res = resolveVoting(gameState, summary.votesByTarget, null);
        setGameState(res.nextState);
        setVoteSummary(summary);
        setVoteResult(res);
        setPendingHunterId(res.pendingHunterId);
      }
    );
  };

  const handleKepalaDesaTieBreak = (chosenPlayerId: string | null) => {
    if (!gameState || !voteResult) return;
    const res = resolveKepalaDesaTieBreak(
      gameState,
      chosenPlayerId,
      voteResult.tiedCandidateIds
    );
    setGameState(res.nextState);
    setVoteResult(res);
    setPendingHunterId(res.pendingHunterId);
  };

  const handleVotingHunterShot = (hunterId: string, targetId: string) => {
    if (!gameState || !voteResult) return;
    const res = resolveHunterShot(gameState, hunterId, targetId);
    setGameState(res.nextState);
    setVoteResult({
      ...voteResult,
      nextState: res.nextState,
      deaths: [...voteResult.deaths, ...res.deaths],
      events: [...voteResult.events, ...res.events],
      pendingHunterId: res.pendingHunterId,
    });
    setPendingHunterId(res.pendingHunterId);
  };

  const handleAdvanceToNextNight = () => {
    if (!gameState) return;
    const nextRoundNum = gameState.round + 1;
    runTimedLoader(
      {
        kind: 'night-fall',
        title: `Malam ke-${nextRoundNum} Tiba`,
        subtitle: 'Semua warga tutup mata kembali...',
      },
      700,
      () => {
        const nextState = advanceToNextNight(gameState);
        setGameState(nextState);
        setNightDeaths([]);
        setNightEvents([]);
        setVoteResult(null);
        setVoteSummary(null);
        setPendingHunterId(null);
        setScreen('night');
      }
    );
  };

  const handlePlayAgainSameSetup = () => {
    narrator.stop();
    handleStartCardPicking();
  };

  const handleReturnHome = () => {
    narrator.stop();
    setGameState(null);
    setVoteResult(null);
    setVoteSummary(null);
    setPendingHunterId(null);
    setScreen('home');
  };

  const handleSelectVoiceProfile = (next: VoiceProfile) => {
    setVoiceProfile(next);
    narrator.setProfile(next);
  };

  const handleSelectBrowserVoice = (uri: string) => {
    setBrowserVoiceURI(uri);
    narrator.setBrowserVoiceURI(uri);
  };

  const inActiveMatch =
    screen === 'night' || screen === 'morning' || screen === 'voting';

  // Sync dynamic scrollbar mood tokens on documentElement
  useEffect(() => {
    document.documentElement.setAttribute('data-mood', mood);
    return () => {
      document.documentElement.removeAttribute('data-mood');
    };
  }, [mood]);

  return (
    <div data-mood={mood} className={reducedMotion ? 'reduced-motion' : ''}>
      <ScrollProgressBar mood={mood} />
      <AtmosphereBackground mood={mood} />

      {/* App Boot Loader (Siklus Fase Bulan) */}
      {booting && <LoadingOverlay kind="boot" />}

      {/* Splash Screen (once per session, or manual replay) */}
      {!booting && showSplash && (
        <SplashScreen
          reducedMotion={reducedMotion}
          fastMode={fastMode}
          onFinish={handleFinishSplash}
        />
      )}

      {/* Persistent Active Loading Overlay */}
      {loader && (
        <LoadingOverlay
          kind={loader.kind}
          title={loader.title}
          subtitle={loader.subtitle}
        />
      )}

      {/* Floating Subtle Utility Bar during active gameplay */}
      {inActiveMatch && (
        <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceModalOpen(true)}
            aria-label="Pilih karakter suara narator"
            title="Pilih suara narator"
            className="w-11 h-11 rounded-full border border-[#f0b45a]/35 bg-[#0b0a1a]/80 backdrop-blur-md flex items-center justify-center text-[#f0b45a] shadow-lg hover:border-[#f0b45a] transition cursor-pointer"
          >
            <Headphones className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (soundEnabled) narrator.stop();
              setSoundEnabled((s) => !s);
            }}
            aria-label={soundEnabled ? 'Matikan suara narator' : 'Nyalakan suara narator'}
            className="w-11 h-11 rounded-full border border-[#e9e6f4]/20 bg-[#0b0a1a]/80 backdrop-blur-md flex items-center justify-center text-[#e9e6f4] shadow-lg hover:border-[#f0b45a]/60 transition cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#fda4af]" />}
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Keluar dari permainan dan kembali ke Beranda?')) {
                handleReturnHome();
              }
            }}
            aria-label="Kembali ke Beranda"
            className="w-11 h-11 rounded-full border border-[#e9e6f4]/20 bg-[#0b0a1a]/80 backdrop-blur-md flex items-center justify-center text-[#e9e6f4] shadow-lg hover:border-[#c2284b]/70 transition cursor-pointer"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Voice Settings Modal */}
      <VoiceSettingsModal
        open={voiceModalOpen}
        voiceProfile={voiceProfile}
        browserVoiceURI={browserVoiceURI}
        onSelectProfile={handleSelectVoiceProfile}
        onSelectBrowserVoice={handleSelectBrowserVoice}
        onClose={() => setVoiceModalOpen(false)}
      />

      {/* Main Screen Router */}
      <div className="relative z-10">
        {screen === 'home' && (
          <HomeScreen
            soundEnabled={soundEnabled}
            fastMode={fastMode}
            voiceProfile={voiceProfile}
            browserVoiceURI={browserVoiceURI}
            onToggleSound={() => {
              if (soundEnabled) narrator.stop();
              setSoundEnabled((v) => !v);
            }}
            onToggleFastMode={() => setFastMode((v) => !v)}
            onOpenVoiceSettings={() => setVoiceModalOpen(true)}
            onReplaySplash={() => setShowSplash(true)}
            onStartLocal={() => setScreen('setup-count')}
            onOpenOnlinePreview={() => setScreen('online')}
            onOpenRoleGuide={() => setScreen('guide')}
          />
        )}

        {screen === 'setup-count' && (
          <SetupCountScreen
            playerCount={playerCount}
            humanNarrator={humanNarrator}
            fastMode={fastMode}
            hideDeadRoles={hideDeadRoles}
            discussionSeconds={discussionSeconds}
            votingSeconds={votingSeconds}
            voiceProfile={voiceProfile}
            onChangeCount={handleChangeCount}
            onChangeDiscussionSeconds={setDiscussionSeconds}
            onChangeVotingSeconds={setVotingSeconds}
            onToggleHumanNarrator={() => setHumanNarrator((v) => !v)}
            onToggleFastMode={() => setFastMode((v) => !v)}
            onToggleHideDeadRoles={() => setHideDeadRoles((v) => !v)}
            onOpenVoiceSettings={() => setVoiceModalOpen(true)}
            onBack={() => setScreen('home')}
            onNext={() => setScreen('setup-roles')}
          />
        )}

        {screen === 'setup-roles' && (
          <SetupRolesScreen
            playerCount={playerCount}
            composition={composition}
            onChangeComposition={setComposition}
            onBack={() => setScreen('setup-count')}
            onNext={() => setScreen('setup-names')}
          />
        )}

        {screen === 'setup-names' && (
          <SetupNamesScreen
            names={names}
            randomizeOrder={randomizeOrder}
            onChangeNames={setNames}
            onToggleRandomizeOrder={() => setRandomizeOrder((v) => !v)}
            onBack={() => setScreen('setup-roles')}
            onStartCardPick={handleStartCardPicking}
          />
        )}

        {screen === 'card-picker' && (
          <CardPickerScreen
            playerNames={turnOrderNames}
            assignedRoles={assignedRoles}
            fastMode={fastMode}
            onBackToNames={() => setScreen('setup-names')}
            onTriggerReshuffleAnim={handleReshuffleBetweenTurns}
            onCompletePicking={handleCompleteCardPicking}
          />
        )}

        {screen === 'night' && gameState && (
          <NightScreen
            key={`night-${gameState.round}`}
            gameState={gameState}
            soundEnabled={soundEnabled}
            humanNarrator={humanNarrator}
            fastMode={fastMode}
            voiceProfile={voiceProfile}
            browserVoiceURI={browserVoiceURI}
            onMoodChange={setMood}
            onFinishNight={handleFinishNight}
          />
        )}

        {screen === 'morning' && gameState && (
          <MorningScreen
            key={`morning-${gameState.round}`}
            gameState={gameState}
            nightDeaths={nightDeaths}
            nightEvents={nightEvents}
            pendingHunterId={pendingHunterId}
            soundEnabled={soundEnabled}
            humanNarrator={humanNarrator}
            fastMode={fastMode}
            hideDeadRoles={hideDeadRoles}
            voiceProfile={voiceProfile}
            browserVoiceURI={browserVoiceURI}
            onHunterShoot={handleMorningHunterShot}
            onGoToVoting={() => {
              setVoteResult(null);
              setVoteSummary(null);
              setScreen('voting');
            }}
            onGoToEnd={() => setScreen('end')}
          />
        )}

        {screen === 'voting' && gameState && (
          <VotingScreen
            key={`voting-${gameState.round}`}
            gameState={gameState}
            voteResult={voteResult}
            voteSummary={voteSummary}
            pendingHunterId={pendingHunterId}
            soundEnabled={soundEnabled}
            humanNarrator={humanNarrator}
            fastMode={fastMode}
            hideDeadRoles={hideDeadRoles}
            discussionSeconds={discussionSeconds}
            votingSeconds={votingSeconds}
            voiceProfile={voiceProfile}
            browserVoiceURI={browserVoiceURI}
            onSubmitVote={handleSubmitVote}
            onKepalaDesaTieBreak={handleKepalaDesaTieBreak}
            onHunterShoot={handleVotingHunterShot}
            onNextNight={handleAdvanceToNextNight}
            onGoToEnd={() => setScreen('end')}
          />
        )}

        {screen === 'end' && gameState && (
          <EndScreen
            gameState={gameState}
            onPlayAgainSameSetup={handlePlayAgainSameSetup}
            onBackHome={handleReturnHome}
          />
        )}

        {screen === 'guide' && (
          <RoleGuideScreen fastMode={fastMode} onBack={() => setScreen('home')} />
        )}

        {screen === 'online' && (
          <OnlineModeScreen
            initialRoomCode={inviteRoomCode}
            soundEnabled={soundEnabled}
            fastMode={fastMode}
            voiceProfile={voiceProfile}
            browserVoiceURI={browserVoiceURI}
            onMoodChange={setMood}
            onBackHome={() => {
              if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
                window.history.replaceState({}, '', window.location.pathname);
              }
              setScreen('home');
            }}
          />
        )}
      </div>
    </div>
  );
};

export default App;

