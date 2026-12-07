import React, { useMemo, useRef } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  EyeOff,
  Headphones,
  Mic,
  Minus,
  Plus,
  Shuffle,
  Sparkles,
  UserPlus,
  Wand2,
  Zap,
} from 'lucide-react';
import type { VoiceProfile } from '../engine/narrator';
import {
  getRecommendedComposition,
  getRoleControlStatus,
  getSpecialCardsCount,
  getUsedWolfQuota,
  getWolfQuota,
  MAX_PLAYERS,
  MIN_PLAYERS,
  updateRoleCount,
  validateComposition,
} from '../engine/composition';
import { ROLE_ORDER_BY_TEAM, ROLES } from '../engine/roles';
import type { RoleComposition, RoleId } from '../engine/types';
import { RoleIcon } from '../components/RoleVisuals';

/* ============================================================================
 * Shared Wizard Header
 * ========================================================================== */
const WizardHeader: React.FC<{
  step: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  onBack: () => void;
}> = ({ step, title, subtitle, onBack }) => (
  <header className="space-y-3 pb-4">
    <div className="flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 backdrop-blur-md text-sm text-[#e9e6f4] hover:border-[#f0b45a]/50 transition inline-flex items-center gap-1.5 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali</span>
      </button>
      <div className="flex items-center gap-1.5" aria-label={`Langkah ${step} dari 4`}>
        {[1, 2, 3, 4].map((s) => (
          <span
            key={s}
            className={`h-2 rounded-full transition-all ${
              s === step
                ? 'w-7 bg-[#f0b45a]'
                : s < step
                  ? 'w-2.5 bg-[#c2284b]'
                  : 'w-2.5 bg-[#e9e6f4]/20'
            }`}
          />
        ))}
      </div>
    </div>

    <div>
      <p className="text-xs uppercase tracking-widest text-[#f0b45a] font-semibold">
        Langkah {step} dari 4
      </p>
      <h2 className="font-storybook text-3xl text-[#e9e6f4] mt-0.5">{title}</h2>
      <p className="text-sm text-[#e9e6f4]/75 mt-1">{subtitle}</p>
    </div>
  </header>
);

/* ============================================================================
 * Langkah 1: Jumlah Peserta & Setelan Narator (PRD 6.1)
 * ========================================================================== */
interface SetupCountScreenProps {
  playerCount: number;
  humanNarrator: boolean;
  fastMode: boolean;
  hideDeadRoles: boolean;
  discussionSeconds: number;
  votingSeconds: number;
  voiceProfile: VoiceProfile;
  onChangeCount: (count: number) => void;
  onChangeDiscussionSeconds: (sec: number) => void;
  onChangeVotingSeconds: (sec: number) => void;
  onToggleHumanNarrator: () => void;
  onToggleFastMode: () => void;
  onToggleHideDeadRoles: () => void;
  onOpenVoiceSettings: () => void;
  onBack: () => void;
  onNext: () => void;
}

export const SetupCountScreen: React.FC<SetupCountScreenProps> = ({
  playerCount,
  humanNarrator,
  fastMode,
  hideDeadRoles,
  discussionSeconds,
  votingSeconds,
  voiceProfile,
  onChangeCount,
  onChangeDiscussionSeconds,
  onChangeVotingSeconds,
  onToggleHumanNarrator,
  onToggleFastMode,
  onToggleHideDeadRoles,
  onOpenVoiceSettings,
  onBack,
  onNext,
}) => {
  const wolfQuota = getWolfQuota(playerCount);
  const voiceProfileName =
    voiceProfile === 'studio-gadis'
      ? 'Gadis (Lembut & Natural)'
      : voiceProfile === 'studio-ardi'
        ? 'Ardi (Tenang & Hangat)'
        : 'Suara Browser';

  return (
    <div className="max-w-lg mx-auto px-4 py-6 min-h-dvh flex flex-col anim-mist-wipe">
      <WizardHeader
        step={1}
        title="Jumlah Peserta"
        subtitle="Atur berapa orang yang ikut bermain (5 sampai 25 pemain)."
        onBack={onBack}
      />

      <main className="flex-1 space-y-5 my-auto py-4">
        {/* Stepper Card */}
        <section className="rounded-3xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/75 backdrop-blur-md p-6 text-center space-y-5 shadow-2xl">
          <div className="flex items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => onChangeCount(Math.max(MIN_PLAYERS, playerCount - 1))}
              disabled={playerCount <= MIN_PLAYERS}
              aria-label="Kurangi jumlah peserta"
              className="w-14 h-14 rounded-2xl border border-[#e9e6f4]/20 bg-[#2a1650]/80 text-[#e9e6f4] flex items-center justify-center hover:border-[#f0b45a] disabled:opacity-35 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer"
            >
              <Minus className="w-6 h-6" />
            </button>

            <div className="min-w-[110px]">
              <div className="font-storybook text-6xl text-[#f0b45a] leading-none tabular-nums">
                {playerCount}
              </div>
              <div className="text-xs text-[#e9e6f4]/70 mt-1.5">Peserta</div>
            </div>

            <button
              type="button"
              onClick={() => onChangeCount(Math.min(MAX_PLAYERS, playerCount + 1))}
              disabled={playerCount >= MAX_PLAYERS}
              aria-label="Tambah jumlah peserta"
              className="w-14 h-14 rounded-2xl border border-[#e9e6f4]/20 bg-[#2a1650]/80 text-[#e9e6f4] flex items-center justify-center hover:border-[#f0b45a] disabled:opacity-35 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>

          {/* Quick presets */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {[6, 8, 10, 12, 16, 20, 25].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeCount(preset)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                  playerCount === preset
                    ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                    : 'border-[#e9e6f4]/15 bg-[#2a1650]/45 text-[#e9e6f4]/80 hover:border-[#e9e6f4]/35'
                }`}
              >
                {preset} org
              </button>
            ))}
          </div>

          {/* Dynamic info strip */}
          <div className="grid grid-cols-2 gap-2.5 pt-2 text-xs text-left">
            <div className="p-3 rounded-2xl bg-[#2a1650]/55 border border-[#e9e6f4]/10">
              <div className="text-[#e9e6f4]/65">Kuota Serigala</div>
              <div className="text-sm font-semibold text-[#fda4af] mt-0.5">
                Maks. {wolfQuota} kartu
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-[#2a1650]/55 border border-[#e9e6f4]/10">
              <div className="text-[#e9e6f4]/65">Peran Netral</div>
              <div className="text-sm font-semibold text-[#f0b45a] mt-0.5">
                {playerCount >= 8 ? 'Terbuka (6 peran)' : 'Mulai 8 pemain'}
              </div>
            </div>
          </div>
        </section>

        {/* Upfront Timer Settings (Diskusi & Voting) */}
        <section className="rounded-2xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/70 backdrop-blur-md p-4 space-y-3">
          <div className="text-xs uppercase tracking-widest text-[#f0b45a] font-semibold">
            Setelan Waktu (Tidak Bisa Di-skip Saat Main)
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-[#e9e6f4]/12 bg-[#2a1650]/45 p-3 space-y-2">
              <div className="text-[#e9e6f4]/75 font-medium">Waktu Diskusi</div>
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
                    onClick={() => onChangeDiscussionSeconds(Number(sec))}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      discussionSeconds === Number(sec)
                        ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                        : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#e9e6f4]/12 bg-[#2a1650]/45 p-3 space-y-2">
              <div className="text-[#e9e6f4]/75 font-medium">Waktu Voting</div>
              <div className="flex flex-wrap gap-1">
                {[30, 45, 60, 90].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onChangeVotingSeconds(sec)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      votingSeconds === sec
                        ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                        : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/70 text-[#e9e6f4]/75'
                    }`}
                  >
                    {sec}d
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Narrator & Fast Mode Toggles */}
        <section className="rounded-2xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/70 backdrop-blur-md divide-y divide-[#e9e6f4]/10">
          {!humanNarrator && (
            <button
              type="button"
              onClick={onOpenVoiceSettings}
              className="w-full min-h-[64px] p-4 flex items-center justify-between gap-3 text-left hover:bg-[#2a1650]/45 transition cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#2a1650]/80 border border-[#f0b45a]/35 flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5 text-[#f0b45a]" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#e9e6f4]">
                    Suara Narator (Voice Over)
                  </div>
                  <div className="text-xs text-[#fde68a]">{voiceProfileName}</div>
                </div>
              </div>
              <span className="text-xs px-3 py-1.5 rounded-xl border border-[#f0b45a]/45 bg-[#2a1650] text-[#f0b45a] font-semibold shrink-0">
                Ubah / Tes
              </span>
            </button>
          )}

          <button
            type="button"
            role="switch"
            aria-checked={humanNarrator}
            onClick={onToggleHumanNarrator}
            className="w-full min-h-[64px] p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#2a1650]/80 border border-[#e9e6f4]/15 flex items-center justify-center shrink-0">
                <Mic className="w-5 h-5 text-[#f0b45a]" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#e9e6f4]">
                  Narator Manusia
                </div>
                <div className="text-xs text-[#e9e6f4]/70">
                  {humanNarrator
                    ? 'Aktif — naskah tampil di layar untuk dibacakan sendiri'
                    : 'Mati (default) — narator suara otomatis membacakan malam'}
                </div>
              </div>
            </div>
            <span
              className={`w-12 h-7 rounded-full p-1 transition shrink-0 ${
                humanNarrator ? 'bg-[#f0b45a]' : 'bg-[#2a1650] border border-[#e9e6f4]/25'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-[#0b0a1a] transition-transform ${
                  humanNarrator ? 'translate-x-5' : 'translate-x-0 bg-[#e9e6f4]'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={hideDeadRoles}
            onClick={onToggleHideDeadRoles}
            className="w-full min-h-[64px] p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#2a1650]/80 border border-[#e9e6f4]/15 flex items-center justify-center shrink-0">
                <EyeOff className="w-5 h-5 text-[#f0b45a]" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#e9e6f4]">
                  Sembunyikan Fraksi Pemain Mati
                </div>
                <div className="text-xs text-[#e9e6f4]/70">
                  {hideDeadRoles
                    ? 'Aktif — peran maupun fraksi korban dirahasiakan sampai game berakhir'
                    : 'Mati (default) — hanya fraksi (Warga/Werewolf/Netral) yang tampil, peran asli tetap rahasia'}
                </div>
              </div>
            </div>
            <span
              className={`w-12 h-7 rounded-full p-1 transition shrink-0 ${
                hideDeadRoles ? 'bg-[#f0b45a]' : 'bg-[#2a1650] border border-[#e9e6f4]/25'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-[#0b0a1a] transition-transform ${
                  hideDeadRoles ? 'translate-x-5' : 'translate-x-0 bg-[#e9e6f4]'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={fastMode}
            onClick={onToggleFastMode}
            className="w-full min-h-[64px] p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#2a1650]/80 border border-[#e9e6f4]/15 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5 text-[#f0b45a]" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#e9e6f4]">Mode Cepat</div>
                <div className="text-xs text-[#e9e6f4]/70">
                  Persingkat jeda animasi kocok kartu, fajar, dan hitung voting
                </div>
              </div>
            </div>
            <span
              className={`w-12 h-7 rounded-full p-1 transition shrink-0 ${
                fastMode ? 'bg-[#f0b45a]' : 'bg-[#2a1650] border border-[#e9e6f4]/25'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-[#0b0a1a] transition-transform ${
                  fastMode ? 'translate-x-5' : 'translate-x-0 bg-[#e9e6f4]'
                }`}
              />
            </span>
          </button>
        </section>
      </main>

      <div className="pt-4">
        <button
          type="button"
          onClick={onNext}
          className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-lg hover:brightness-105 active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer"
          style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
        >
          <span>Lanjut ke Komposisi Peran</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * Langkah 2: Komposisi Peran Dinamis (PRD 6.1 & 7.6)
 * ========================================================================== */
interface SetupRolesScreenProps {
  playerCount: number;
  composition: RoleComposition;
  onChangeComposition: (next: RoleComposition) => void;
  onBack: () => void;
  onNext: () => void;
}

export const SetupRolesScreen: React.FC<SetupRolesScreenProps> = ({
  playerCount,
  composition,
  onChangeComposition,
  onBack,
  onNext,
}) => {
  const wolfQuota = getWolfQuota(playerCount);
  const usedWolf = getUsedWolfQuota(composition);
  const usedSpecial = getSpecialCardsCount(composition);
  const validation = useMemo(
    () => validateComposition(composition, playerCount),
    [composition, playerCount]
  );

  const handleAdjust = (roleId: RoleId, dir: 'inc' | 'dec') => {
    onChangeComposition(updateRoleCount(composition, roleId, dir, playerCount));
  };

  const handleAuto = () => {
    onChangeComposition(getRecommendedComposition(playerCount));
  };

  const groups: Array<{
    key: 'werewolf' | 'warga' | 'netral';
    label: string;
    note: string;
    roles: RoleId[];
  }> = [
    {
      key: 'werewolf',
      label: 'Tim Werewolf',
      note: `Kuota serigala: ${usedWolf} / ${wolfQuota} (Antek di luar kuota)`,
      roles: ROLE_ORDER_BY_TEAM.werewolf,
    },
    {
      key: 'warga',
      label: 'Tim Warga',
      note: `Sisa Warga otomatis: ${composition.warga} kartu`,
      roles: ROLE_ORDER_BY_TEAM.warga.filter((id) => id !== 'warga'),
    },
    {
      key: 'netral',
      label: 'Tim Netral',
      note: playerCount >= 8 ? 'Tujuan sendiri, aktif mulai 8 pemain' : 'Terkunci — tersedia mulai 8 pemain',
      roles: ROLE_ORDER_BY_TEAM.netral,
    },
  ];

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 min-h-dvh flex flex-col anim-mist-wipe">
      <WizardHeader
        step={2}
        title="Komposisi Peran"
        subtitle="Pilih peran khusus dengan tombol plus/minus. Warga mengisi sisa kartu otomatis."
        onBack={onBack}
      />

      {/* Sticky Counter Bar */}
      <div className="sticky top-2 z-20 mb-4 rounded-2xl border border-[#f0b45a]/35 bg-[#0b0a1a]/90 backdrop-blur-md p-3.5 shadow-xl flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold text-[#e9e6f4]">
            Kartu terpakai{' '}
            <span className={usedSpecial >= playerCount ? 'text-[#f0b45a]' : 'text-[#e9e6f4]'}>
              {usedSpecial} dari {playerCount}
            </span>
          </div>
          <div className="text-xs text-[#e9e6f4]/70">
            Warga otomatis: <strong className="text-[#e9e6f4]">{composition.warga}</strong> •
            Serigala: <strong className="text-[#fda4af]">{usedWolf}/{wolfQuota}</strong>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAuto}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#f0b45a]/45 bg-[#2a1650]/85 text-xs font-semibold text-[#f0b45a] hover:bg-[#5a1d4e]/80 transition inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>Atur Otomatis</span>
        </button>
      </div>

      {/* Role Groups in Compact 2-Column Grid */}
      <main className="flex-1 space-y-5 pb-6">
        {groups.map((group) => (
          <section key={group.key} className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
              <h3 className="font-storybook text-xl text-[#e9e6f4]">{group.label}</h3>
              <span className="text-xs text-[#e9e6f4]/65">{group.note}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {group.roles.map((roleId) => {
                const def = ROLES[roleId];
                const count = composition[roleId];
                const status = getRoleControlStatus(composition, roleId, playerCount);
                const lockedByCount = Boolean(def.minPlayers && playerCount < def.minPlayers);

                return (
                  <div
                    key={roleId}
                    className={`rounded-2xl border p-2.5 sm:p-3.5 flex flex-col justify-between gap-2 min-w-0 transition ${
                      count > 0
                        ? 'border-[#f0b45a]/50 bg-[#2a1650]/70 shadow-[0_0_16px_rgba(240,180,90,0.12)]'
                        : lockedByCount
                          ? 'border-[#e9e6f4]/10 bg-[#0b0a1a]/55 opacity-60'
                          : 'border-[#e9e6f4]/14 bg-[#0b0a1a]/72'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 border"
                          style={{
                            backgroundColor: def.badgeBg,
                            borderColor: `${def.accentHex}44`,
                            color: def.accentHex,
                          }}
                        >
                          <RoleIcon roleId={roleId} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-[#e9e6f4] truncate">
                            {def.name}
                          </div>
                          <div className="text-[10px] sm:text-[11px] text-[#e9e6f4]/65 truncate">
                            {def.active}
                            {def.allowedCounts ? ' • 0/2/3' : ''}
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] sm:text-xs text-[#e9e6f4]/72 leading-snug line-clamp-2">
                        {def.shortDesc}
                      </p>

                      {!status.canIncrement && status.incrementReason && (
                        <p className="text-[10px] sm:text-[11px] text-[#f0b45a]/90 leading-snug">
                          {status.incrementReason}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#e9e6f4]/10">
                      <button
                        type="button"
                        onClick={() => handleAdjust(roleId, 'dec')}
                        disabled={!status.canDecrement}
                        aria-label={`Kurangi ${def.name}`}
                        title={status.decrementReason}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/75 text-[#e9e6f4] flex items-center justify-center hover:border-[#f0b45a] disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-sm sm:text-base font-bold tabular-nums text-[#e9e6f4]">
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdjust(roleId, 'inc')}
                        disabled={!status.canIncrement}
                        aria-label={`Tambah ${def.name}`}
                        title={status.incrementReason}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/75 text-[#e9e6f4] flex items-center justify-center hover:border-[#f0b45a] disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        {/* Auto Warga summary card */}
        <div className="rounded-2xl border border-[#e9e6f4]/15 bg-[#0b0a1a]/70 p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#e9e6f4]/12 border border-[#e9e6f4]/25 flex items-center justify-center text-[#e9e6f4]">
              <RoleIcon roleId="warga" className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#e9e6f4]">Warga (Otomatis)</div>
              <div className="text-xs text-[#e9e6f4]/65">
                Mengisi sisa kartu yang tidak dipakai peran khusus
              </div>
            </div>
          </div>
          <span className="text-lg font-bold tabular-nums text-[#f0b45a] px-2">
            {composition.warga}
          </span>
        </div>

        {/* Validation Errors */}
        {!validation.valid && (
          <div
            role="alert"
            className="rounded-2xl border border-[#c2284b]/70 bg-[#c2284b]/18 p-3.5 space-y-1 text-xs text-[#fecdd3]"
          >
            {validation.errors.map((err, i) => (
              <div key={i} className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#f43f5e]" />
                <span>{err}</span>
              </div>
            ))}
          </div>
        )}
      </main>

      <div className="sticky bottom-3 pt-2">
        <button
          type="button"
          onClick={onNext}
          disabled={!validation.valid}
          className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-xl hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed transition flex items-center justify-center gap-2 cursor-pointer"
          style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
        >
          <span>Lanjut ke Nama Peserta</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * Langkah 3: Nama Peserta (PRD 6.1)
 * ========================================================================== */
interface SetupNamesScreenProps {
  names: string[];
  randomizeOrder: boolean;
  onChangeNames: (names: string[]) => void;
  onToggleRandomizeOrder: () => void;
  onBack: () => void;
  onStartCardPick: () => void;
}

export const SetupNamesScreen: React.FC<SetupNamesScreenProps> = ({
  names,
  randomizeOrder,
  onChangeNames,
  onToggleRandomizeOrder,
  onBack,
  onStartCardPick,
}) => {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const { duplicateIndices, emptyIndices, isValid } = useMemo(() => {
    const seen = new Map<string, number[]>();
    const empty = new Set<number>();

    names.forEach((raw, idx) => {
      const normalized = raw.trim().toLowerCase();
      if (!normalized) {
        empty.add(idx);
        return;
      }
      const list = seen.get(normalized) ?? [];
      list.push(idx);
      seen.set(normalized, list);
    });

    const dupes = new Set<number>();
    for (const idxs of seen.values()) {
      if (idxs.length > 1) {
        idxs.forEach((i) => dupes.add(i));
      }
    }

    return {
      duplicateIndices: dupes,
      emptyIndices: empty,
      isValid: empty.size === 0 && dupes.size === 0,
    };
  }, [names]);

  const handleAutoFill = () => {
    const filled = names.map((current, i) =>
      current.trim() ? current.trim() : `Pemain ${i + 1}`
    );
    onChangeNames(filled);
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const nextInput = inputRefs.current[idx + 1];
      if (nextInput) {
        nextInput.focus();
      } else if (isValid) {
        onStartCardPick();
      }
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 min-h-dvh flex flex-col anim-mist-wipe">
      <WizardHeader
        step={3}
        title="Nama Peserta"
        subtitle="Isi nama unik tiap peserta. Tekan Enter untuk langsung pindah ke kolom berikutnya."
        onBack={onBack}
      />

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <button
          type="button"
          onClick={handleAutoFill}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#f0b45a]/40 bg-[#2a1650]/75 text-xs font-semibold text-[#f0b45a] hover:bg-[#5a1d4e]/80 transition inline-flex items-center gap-1.5 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Isi Otomatis</span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={randomizeOrder}
          onClick={onToggleRandomizeOrder}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium transition inline-flex items-center gap-2 cursor-pointer ${
            randomizeOrder
              ? 'border-[#f0b45a]/60 bg-[#f0b45a]/20 text-[#f0b45a]'
              : 'border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-[#e9e6f4]/80'
          }`}
        >
          <Shuffle className="w-4 h-4" />
          <span>Acak urutan giliran: {randomizeOrder ? 'Ya' : 'Tidak'}</span>
        </button>
      </div>

      {/* 2-Column Numbered Inputs (always 2 per row) */}
      <main className="flex-1 pb-6">
        <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
          {names.map((name, idx) => {
            const isDupe = duplicateIndices.has(idx);
            const isEmpty = emptyIndices.has(idx);

            return (
              <div
                key={idx}
                className={`flex items-center gap-1.5 sm:gap-2 rounded-xl border px-2 sm:px-3 py-1.5 bg-[#0b0a1a]/75 backdrop-blur-sm min-w-0 transition ${
                  isDupe
                    ? 'border-[#c2284b] ring-1 ring-[#c2284b]/60'
                    : 'border-[#e9e6f4]/18 focus-within:border-[#f0b45a]'
                }`}
              >
                <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#2a1650] text-[11px] sm:text-xs font-bold text-[#f0b45a] flex items-center justify-center shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <input
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  value={name}
                  maxLength={24}
                  placeholder={`Pemain ${idx + 1}`}
                  aria-label={`Nama peserta ${idx + 1}`}
                  onChange={(e) => {
                    const copy = [...names];
                    copy[idx] = e.target.value;
                    onChangeNames(copy);
                  }}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className="w-full min-w-0 min-h-[38px] sm:min-h-[40px] bg-transparent text-xs sm:text-sm text-[#e9e6f4] placeholder:text-[#e9e6f4]/35 focus:outline-none"
                />
                {isDupe && (
                  <span className="text-[10px] font-medium text-[#fda4af] shrink-0">Sama</span>
                )}
                {!isDupe && isEmpty && (
                  <span className="hidden sm:inline text-[11px] text-[#e9e6f4]/35 shrink-0">
                    Kosong
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {(duplicateIndices.size > 0 || emptyIndices.size > 0) && (
          <p className="text-xs text-[#fda4af] mt-3 flex items-center gap-1.5" role="status">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {duplicateIndices.size > 0
                ? 'Terdapat nama yang sama. Pastikan setiap peserta memakai nama unik.'
                : `Masih ada ${emptyIndices.size} kolom nama yang kosong. Tekan "Isi Otomatis" jika ingin cepat.`}
            </span>
          </p>
        )}
      </main>

      <div className="sticky bottom-3 pt-2">
        <button
          type="button"
          onClick={onStartCardPick}
          disabled={!isValid}
          className="w-full min-h-[52px] px-5 py-3.5 rounded-2xl font-semibold text-base text-[#0b0a1a] shadow-xl hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed transition flex items-center justify-center gap-2 cursor-pointer"
          style={{ background: 'linear-gradient(135deg, #f0b45a, #e0963e)' }}
        >
          <Sparkles className="w-5 h-5" />
          <span>Bagikan &amp; Pilih Kartu</span>
        </button>
      </div>
    </div>
  );
};

