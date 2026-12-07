import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Eye,
  Flame,
  Globe,
  GraduationCap,
  Headphones,
  Layers,
  Lock,
  Moon,
  Play,
  Shield,
  Smartphone,
  Sparkles,
  Square,
  Sun,
  Trophy,
  Users,
  Vote,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { narrator, type VoiceProfile } from '../engine/narrator';
import { TUTORIAL_SCRIPTS } from '../engine/narratorScripts';

interface HomeScreenProps {
  soundEnabled: boolean;
  fastMode: boolean;
  voiceProfile: VoiceProfile;
  browserVoiceURI: string;
  onToggleSound: () => void;
  onToggleFastMode: () => void;
  onOpenVoiceSettings: () => void;
  onReplaySplash: () => void;
  onStartLocal: () => void;
  onOpenOnlinePreview: () => void;
  onOpenRoleGuide: () => void;
}

const VOICE_LABEL: Record<VoiceProfile, string> = {
  'studio-gadis': 'Gadis',
  'studio-ardi': 'Ardi',
  browser: 'Browser',
};

const STEP_ICONS = [Compass, Layers, Moon, Sun, Vote, Trophy];

const VoiceWaveBars: React.FC = () => (
  <span className="inline-flex items-end gap-[2.5px] h-3.5" aria-hidden="true">
    <span className="w-[2.5px] h-full rounded-full bg-[#f0b45a] origin-bottom anim-voice-bar-1" />
    <span className="w-[2.5px] h-full rounded-full bg-[#f0b45a] origin-bottom anim-voice-bar-2" />
    <span className="w-[2.5px] h-full rounded-full bg-[#f0b45a] origin-bottom anim-voice-bar-3" />
    <span className="w-[2.5px] h-full rounded-full bg-[#f0b45a] origin-bottom anim-voice-bar-4" />
  </span>
);

export const HomeScreen: React.FC<HomeScreenProps> = ({
  soundEnabled,
  fastMode,
  voiceProfile,
  browserVoiceURI,
  onToggleSound,
  onToggleFastMode,
  onOpenVoiceSettings,
  onReplaySplash,
  onStartLocal,
  onOpenOnlinePreview,
  onOpenRoleGuide,
}) => {
  const [tutorTab, setTutorTab] = useState<'guide' | 'voice'>('guide');
  const [activeTutorIdx, setActiveTutorIdx] = useState<number>(0);
  const [isPlayingTutor, setIsPlayingTutor] = useState<boolean>(false);
  const [playingMode, setPlayingMode] = useState<'all' | 'single' | null>(null);

  // Clean up audio if user navigates away from Home
  useEffect(() => {
    return () => {
      narrator.stop();
    };
  }, []);

  const stopTutorialVoice = () => {
    narrator.stop();
    setIsPlayingTutor(false);
    setPlayingMode(null);
  };

  const playFullTutorial = (startIndex = 0) => {
    const slice = TUTORIAL_SCRIPTS.slice(startIndex);
    setIsPlayingTutor(true);
    setPlayingMode('all');
    setActiveTutorIdx(startIndex);

    narrator.speakSequence(slice, {
      enabled: true, // Explicit user tap always plays voice tutor
      humanNarrator: false,
      profile: voiceProfile,
      browserVoiceURI,
      cue: 'soft-chime',
      onEntryStart: (relIdx) => {
        setActiveTutorIdx(startIndex + relIdx);
      },
      onComplete: () => {
        setIsPlayingTutor(false);
        setPlayingMode(null);
      },
    });
  };

  const playSingleStep = (idx: number) => {
    const step = TUTORIAL_SCRIPTS[idx];
    if (!step) return;

    if (isPlayingTutor && playingMode === 'single' && activeTutorIdx === idx) {
      stopTutorialVoice();
      return;
    }

    setActiveTutorIdx(idx);
    setIsPlayingTutor(true);
    setPlayingMode('single');

    narrator.speakSequence([step], {
      enabled: true,
      humanNarrator: false,
      profile: voiceProfile,
      browserVoiceURI,
      cue: 'soft-chime',
      onComplete: () => {
        setIsPlayingTutor(false);
        setPlayingMode(null);
      },
    });
  };

  const handleActionWithStop = (cb: () => void) => {
    stopTutorialVoice();
    cb();
  };

  const activeStep = TUTORIAL_SCRIPTS[activeTutorIdx] ?? TUTORIAL_SCRIPTS[0];
  const ActiveStepIcon = STEP_ICONS[activeTutorIdx] ?? GraduationCap;

  return (
    <div className="min-h-dvh flex flex-col max-w-3xl mx-auto px-4 sm:px-6 py-5 sm:py-7 gap-6 anim-mist-wipe">
      {/* Top Quick Controls */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => handleActionWithStop(onReplaySplash)}
          className="min-h-[42px] px-3 py-2 rounded-xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/65 backdrop-blur-md text-xs text-[#e9e6f4]/85 hover:text-[#f0b45a] hover:border-[#f0b45a]/45 transition flex items-center gap-1.5 cursor-pointer"
          title="Putar ulang animasi splash screen"
        >
          <Sparkles className="w-4 h-4 text-[#f0b45a]" />
          <span>Splash</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenVoiceSettings}
            className="min-h-[42px] px-3 py-2 rounded-xl border border-[#f0b45a]/40 bg-[#2a1650]/75 text-xs font-medium text-[#fde68a] backdrop-blur-md hover:border-[#f0b45a] transition flex items-center gap-1.5 cursor-pointer"
            title="Pilih karakter & tes suara narator"
          >
            <Headphones className="w-4 h-4 text-[#f0b45a]" />
            <span>VO: {VOICE_LABEL[voiceProfile]}</span>
          </button>

          <button
            type="button"
            onClick={onToggleFastMode}
            aria-pressed={fastMode}
            className={`min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-medium backdrop-blur-md transition flex items-center gap-1 cursor-pointer ${
              fastMode
                ? 'border-[#f0b45a]/60 bg-[#f0b45a]/20 text-[#f0b45a]'
                : 'border-[#e9e6f4]/18 bg-[#0b0a1a]/65 text-[#e9e6f4]/80 hover:border-[#e9e6f4]/35'
            }`}
            title="Persingkat jeda animasi transisi"
          >
            <Zap className="w-4 h-4" />
            <span className="hidden sm:inline">{fastMode ? 'Cepat' : 'Normal'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Matikan narator suara' : 'Nyalakan narator suara'}
            className={`min-h-[42px] min-w-[42px] px-2.5 py-2 rounded-xl border text-xs backdrop-blur-md transition flex items-center justify-center cursor-pointer ${
              soundEnabled
                ? 'border-[#e9e6f4]/25 bg-[#2a1650]/75 text-[#e9e6f4]'
                : 'border-[#c2284b]/45 bg-[#0b0a1a]/70 text-[#fda4af]'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Hero Brand + Primary CTAs */}
      <section className="pt-4 sm:pt-8 text-center space-y-5">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-[#f0b45a]/30 bg-[#0b0a1a]/60 backdrop-blur-md text-[11px] uppercase tracking-[0.22em] text-[#f0b45a] font-semibold">
            <span>Werewolf Sosial Deduksi</span>
          </div>

          <h1 className="font-storybook text-5xl sm:text-7xl text-[#e9e6f4] tracking-wide drop-shadow-[0_6px_28px_rgba(194,40,75,0.45)]">
            Desa Kabut
          </h1>

          <div
            className="mx-auto h-[1.5px] w-32"
            style={{
              background: 'linear-gradient(90deg, transparent, #f0b45a, transparent)',
            }}
          />

          <p className="text-sm sm:text-base text-[#e9e6f4]/88 max-w-md mx-auto leading-relaxed">
            “Di balik kabut, yang paling ramah bisa jadi pemangsa.”
          </p>
        </div>

        {/* Action Panel */}
        <div className="max-w-xl mx-auto space-y-3 pt-2">
          <button
            type="button"
            onClick={() => handleActionWithStop(onStartLocal)}
            className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-[0_10px_34px_rgba(240,180,90,0.34)] hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2.5 cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, #f0b45a 0%, #e0963e 100%)',
            }}
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Main Satu Device (5–25 Pemain)</span>
          </button>

          {/* 2-Column Secondary Action Cards (always 2 cards per row) */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => handleActionWithStop(onOpenOnlinePreview)}
              className="min-h-[72px] p-3 sm:p-4 rounded-2xl border border-[#e9e6f4]/20 bg-[#2a1650]/72 backdrop-blur-md text-left hover:border-[#f0b45a]/55 hover:bg-[#2a1650]/90 transition flex flex-col justify-between gap-1.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1">
                <Globe className="w-4 h-4 text-[#f0b45a] shrink-0" />
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#5a1d4e] text-[#fde68a] border border-[#f0b45a]/35 font-semibold">
                  Convex
                </span>
              </div>
              <div>
                <div className="text-xs sm:text-sm font-semibold text-[#e9e6f4]">Mode Online</div>
                <div className="text-[11px] text-[#e9e6f4]/68 truncate">Kode room 4 huruf</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleActionWithStop(onOpenRoleGuide)}
              className="min-h-[72px] p-3 sm:p-4 rounded-2xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/70 backdrop-blur-md text-left hover:border-[#f0b45a]/50 hover:bg-[#2a1650]/60 transition flex flex-col justify-between gap-1.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1">
                <BookOpen className="w-4 h-4 text-[#f0b45a] shrink-0" />
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#2a1650] text-[#e9e6f4]/80 border border-[#e9e6f4]/15 font-medium">
                  20 Peran
                </span>
              </div>
              <div>
                <div className="text-xs sm:text-sm font-semibold text-[#e9e6f4]">Panduan Peran</div>
                <div className="text-[11px] text-[#e9e6f4]/68 truncate">Warga, Werewolf, Netral</div>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Tutorial: Penjelasan Game & Alur Main (Visual 2 Kolom + Voice Tutor) */}
      <section
        id="tutorial-section"
        aria-label="Penjelasan Game dan Cara Bermain Desa Kabut"
        className="rounded-3xl border border-[#f0b45a]/25 bg-[#0b0a1a]/76 backdrop-blur-md p-4 sm:p-6 space-y-4 shadow-2xl"
      >
        {/* Tutorial Header + Mode Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#2a1650]/90 border border-[#f0b45a]/40 flex items-center justify-center text-[#f0b45a] shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-storybook text-2xl sm:text-3xl text-[#e9e6f4] leading-tight">
                Mengenal &amp; Cara Main Desa Kabut
              </h2>
              <p className="text-xs text-[#e9e6f4]/72 mt-0.5">
                Penjelasan lengkap konsep permainan, kubu tim, alur ronde, dan aturan penting.
              </p>
            </div>
          </div>

          {/* Panduan vs Voice Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#160f2e]/90 border border-[#e9e6f4]/15 shrink-0">
            <button
              type="button"
              onClick={() => setTutorTab('guide')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                tutorTab === 'guide'
                  ? 'bg-[#2a1650] text-[#f0b45a] border border-[#f0b45a]/40'
                  : 'text-[#e9e6f4]/70 hover:text-[#e9e6f4]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Penjelasan</span>
            </button>
            <button
              type="button"
              onClick={() => setTutorTab('voice')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                tutorTab === 'voice'
                  ? 'bg-[#2a1650] text-[#f0b45a] border border-[#f0b45a]/40'
                  : 'text-[#e9e6f4]/70 hover:text-[#e9e6f4]'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Voice Tutor</span>
            </button>
          </div>
        </div>

        {/* Audio Tutor Quick Player Bar (always visible in both tabs!) */}
        <div className="rounded-2xl border border-[#f0b45a]/30 bg-gradient-to-r from-[#2a1650]/85 via-[#3d174c]/80 to-[#2a1650]/85 p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => (isPlayingTutor ? stopTutorialVoice() : playFullTutorial(0))}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition inline-flex items-center gap-2 shrink-0 cursor-pointer ${
                isPlayingTutor
                  ? 'bg-[#c2284b] text-[#e9e6f4] shadow-[0_0_20px_rgba(194,40,75,0.45)]'
                  : 'bg-[#f0b45a] text-[#0b0a1a] hover:brightness-105'
              }`}
            >
              {isPlayingTutor ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Hentikan Suara</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>Dengarkan Penjelasan</span>
                </>
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#e9e6f4]">
                {isPlayingTutor && <VoiceWaveBars />}
                <span className="truncate">
                  {isPlayingTutor
                    ? `Bagian ${activeStep.stepNumber}/6: ${activeStep.title}`
                    : `Narator ${VOICE_LABEL[voiceProfile]} siap menjelaskan game ini`}
                </span>
              </div>
              <p className="text-[11px] text-[#e9e6f4]/70 truncate">
                {isPlayingTutor
                  ? 'Kartu yang sedang dibacakan otomatis disorot'
                  : 'Putar bareng teman sebelum main agar semua paham aturannya'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenVoiceSettings}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/60 text-[11px] font-medium text-[#fde68a] hover:border-[#f0b45a]/60 transition cursor-pointer shrink-0"
          >
            Ganti Suara
          </button>
        </div>

        {/* TAB 1: Penjelasan Game Lengkap + Alur Ronde 2 Kolom */}
        {tutorTab === 'guide' ? (
          <div className="space-y-4">
            {/* Gambaran Umum Game + 3 Kubu Tim */}
            <div className="rounded-2xl border border-[#e9e6f4]/14 bg-[#120d26]/85 p-3.5 sm:p-4 space-y-3">
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#f0b45a] font-semibold">
                  Gambaran Permainan
                </p>
                <p className="text-xs sm:text-sm text-[#e9e6f4]/88 leading-relaxed">
                  <strong>Desa Kabut</strong> adalah game <em>social deduction</em> (Werewolf)
                  tentang menyamar, membaca gelagat teman, dan adu argumen. Setiap pemain mendapat{' '}
                  <strong>peran rahasia</strong>. Di <strong>Malam Hari</strong> para pemangsa dan
                  peran khusus beraksi diam-diam; di <strong>Siang Hari</strong> seluruh desa
                  berdiskusi lalu voting untuk menyingkirkan tersangka!
                </p>
              </div>

              {/* 3 Kubu Utama */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="rounded-xl border border-[#2dd4bf]/35 bg-[#2dd4bf]/10 p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#5eead4]">
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span>Tim Warga</span>
                  </div>
                  <p className="text-[11px] text-[#e9e6f4]/80 leading-relaxed">
                    Mayoritas warga (dibantu Peramal, Dokter, Pemburu, Kepala Desa). Menang jika{' '}
                    <strong>semua ancaman tersingkir</strong>.
                  </p>
                </div>

                <div className="rounded-xl border border-[#c2284b]/45 bg-[#c2284b]/14 p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#fda4af]">
                    <Flame className="w-3.5 h-3.5 shrink-0" />
                    <span>Tim Werewolf</span>
                  </div>
                  <p className="text-[11px] text-[#e9e6f4]/80 leading-relaxed">
                    Pemangsa yang saling mengenal, berburu tiap malam, dan berpura-pura jadi warga.
                    Menang saat <strong>jumlahnya menyamai/melebihi warga</strong>.
                  </p>
                </div>

                <div className="rounded-xl border border-[#c084fc]/40 bg-[#c084fc]/12 p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#e9d5ff]">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Tim Netral</span>
                  </div>
                  <p className="text-[11px] text-[#e9e6f4]/80 leading-relaxed">
                    Punya misi rahasia sendiri (misal Si Bodoh ingin divoting mati, atau Pembunuh
                    Berantai bertahan jadi satu-satunya yang hidup).
                  </p>
                </div>
              </div>

              {/* 2 Cara Main (2 Kolom) */}
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <div className="rounded-xl border border-[#e9e6f4]/14 bg-[#0b0a1a]/70 p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#fde68a]">
                    <Smartphone className="w-3.5 h-3.5 text-[#f0b45a] shrink-0" />
                    <span>Satu Device (Offline)</span>
                  </div>
                  <p className="text-[11px] text-[#e9e6f4]/72 leading-snug">
                    1 HP dioper bergantian buat nongkrong bareng, dipandu narator suara otomatis.
                  </p>
                </div>

                <div className="rounded-xl border border-[#e9e6f4]/14 bg-[#0b0a1a]/70 p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#fde68a]">
                    <Globe className="w-3.5 h-3.5 text-[#f0b45a] shrink-0" />
                    <span>Mode Online (HP Sendiri)</span>
                  </div>
                  <p className="text-[11px] text-[#e9e6f4]/72 leading-snug">
                    Gabung kode room 4 huruf, rebutan kartu live, &amp; chat rahasia sesama
                    Werewolf.
                  </p>
                </div>
              </div>
            </div>

            {/* 6 Alur Permainan (2 Kolom) */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
              {TUTORIAL_SCRIPTS.map((step, idx) => {
                const Icon = STEP_ICONS[idx] ?? Sparkles;
                const isCurrent = isPlayingTutor && activeTutorIdx === idx;

                return (
                  <article
                    key={step.id}
                    className={`rounded-2xl border p-3 sm:p-4 flex flex-col justify-between gap-2.5 transition-all min-w-0 ${
                      isCurrent
                        ? 'border-[#f0b45a] bg-[#2a1650]/85 ring-1 ring-[#f0b45a]/70 shadow-[0_0_24px_rgba(240,180,90,0.22)]'
                        : 'border-[#e9e6f4]/14 bg-[#120d26]/80 hover:border-[#f0b45a]/40'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#2a1650] border border-[#f0b45a]/40 flex items-center justify-center text-[#f0b45a] shrink-0">
                            <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </span>
                          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#f0b45a] truncate">
                            0{step.stepNumber} • {step.badge}
                          </span>
                        </div>
                        {isCurrent && <VoiceWaveBars />}
                      </div>

                      <h3 className="font-storybook text-base sm:text-xl text-[#e9e6f4] leading-snug">
                        {step.title}
                      </h3>

                      <p className="text-[11px] sm:text-xs text-[#e9e6f4]/78 leading-relaxed">
                        {step.shortGuide}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => playSingleStep(idx)}
                      className={`w-full min-h-[36px] px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        isCurrent
                          ? 'border-[#c2284b] bg-[#c2284b]/25 text-[#fecdd3]'
                          : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/65 text-[#fde68a] hover:border-[#f0b45a]/50'
                      }`}
                    >
                      {isCurrent ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          <span>Berhenti</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Dengarkan</span>
                        </>
                      )}
                    </button>
                  </article>
                );
              })}
            </div>

            {/* Fitur & Aturan Penting */}
            <div className="rounded-2xl border border-[#f0b45a]/22 bg-[#2a1650]/40 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-wrap gap-1.5 text-[11px] text-[#e9e6f4]/82">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0b0a1a]/70 border border-[#e9e6f4]/14">
                  <Eye className="w-3 h-3 text-[#f0b45a]" />
                  Ikon mata = intip/tutup peran
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0b0a1a]/70 border border-[#e9e6f4]/14">
                  <Lock className="w-3 h-3 text-[#f0b45a]" />
                  Timer diatur di awal &amp; anti-skip
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0b0a1a]/70 border border-[#e9e6f4]/14">
                  <Crown className="w-3 h-3 text-[#f0b45a]" />
                  Kepala Desa penentu saat seri
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleActionWithStop(onOpenRoleGuide)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#f0b45a]/50 bg-[#2a1650]/90 text-xs font-semibold text-[#fde68a] hover:border-[#f0b45a] transition inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#f0b45a]" />
                <span>Lihat Detail 20 Peran</span>
              </button>
            </div>
          </div>
        ) : (
          /* TAB 2: Fokus Mode Voice Tutor Interaktif */
          <div className="rounded-2xl border border-[#e9e6f4]/15 bg-[#120d26]/85 p-5 sm:p-6 text-center space-y-5 anim-mist-wipe">
            <div className="flex items-center justify-center gap-2">
              {TUTORIAL_SCRIPTS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => playSingleStep(idx)}
                  aria-label={`Putar langkah ${s.stepNumber}: ${s.title}`}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    idx === activeTutorIdx
                      ? 'w-8 bg-[#f0b45a]'
                      : idx < activeTutorIdx
                        ? 'w-3 bg-[#c2284b]'
                        : 'w-3 bg-[#e9e6f4]/25 hover:bg-[#e9e6f4]/45'
                  }`}
                />
              ))}
            </div>

            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2a1650] border border-[#f0b45a]/50 flex items-center justify-center text-[#f0b45a] shadow-[0_0_24px_rgba(240,180,90,0.2)]">
              <ActiveStepIcon className="w-8 h-8" />
            </div>

            <div className="space-y-2 max-w-lg mx-auto">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#f0b45a]">
                <span>
                  Langkah {activeStep.stepNumber} dari {TUTORIAL_SCRIPTS.length} • {activeStep.badge}
                </span>
                {isPlayingTutor && <VoiceWaveBars />}
              </div>
              <h3 className="font-storybook text-3xl text-[#e9e6f4]">{activeStep.title}</h3>
              <p className="text-sm text-[#e9e6f4]/88 leading-relaxed pt-1">
                “{activeStep.text}”
              </p>
            </div>

            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={activeTutorIdx <= 0}
                onClick={() => playSingleStep(Math.max(0, activeTutorIdx - 1))}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-xs font-medium text-[#e9e6f4] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  isPlayingTutor ? stopTutorialVoice() : playFullTutorial(activeTutorIdx)
                }
                className="min-h-[44px] px-5 rounded-xl bg-[#f0b45a] text-[#0b0a1a] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isPlayingTutor ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Berhenti</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Lanjutkan Suara</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={activeTutorIdx >= TUTORIAL_SCRIPTS.length - 1}
                onClick={() =>
                  playSingleStep(Math.min(TUTORIAL_SCRIPTS.length - 1, activeTutorIdx + 1))
                }
                className="min-h-[44px] px-3.5 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-xs font-medium text-[#e9e6f4] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Highlights & Footer */}
      <footer className="pb-4 text-center space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#e9e6f4]/75">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0b0a1a]/65 border border-[#e9e6f4]/12 backdrop-blur-sm">
            <Users className="w-3.5 h-3.5 text-[#f0b45a]" /> 5–25 Pemain
          </span>
          <span className="px-3 py-1 rounded-full bg-[#0b0a1a]/65 border border-[#e9e6f4]/12 backdrop-blur-sm">
            Voice Over Studio Lembut
          </span>
          <span className="px-3 py-1 rounded-full bg-[#0b0a1a]/65 border border-[#e9e6f4]/12 backdrop-blur-sm">
            Voting Rahasia Per Orang
          </span>
        </div>
        <p className="text-xs text-[#e9e6f4]/50">
          Desa Kabut v1.2 • Mode Satu Device Offline &amp; Mode Online Realtime
        </p>
      </footer>
    </div>
  );
};
