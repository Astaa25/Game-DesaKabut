import React, { useEffect, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { ALL_ROLE_IDS, ROLES } from '../engine/roles';
import type { Team } from '../engine/types';
import { getTeamBadgeClass, getTeamLabel, RoleIcon } from '../components/RoleVisuals';
import { TwilightSkeletonList } from '../components/LoadingOverlays';

interface RoleGuideScreenProps {
  fastMode: boolean;
  onBack: () => void;
}

export const RoleGuideScreen: React.FC<RoleGuideScreenProps> = ({ fastMode, onBack }) => {
  const [filter, setFilter] = useState<'all' | Team>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Brief Skeleton Senja shimmer on open/filter switch (PRD 8.3)
  useEffect(() => {
    setLoading(true);
    const id = window.setTimeout(() => setLoading(false), fastMode ? 160 : 380);
    return () => window.clearTimeout(id);
  }, [filter, fastMode]);

  const filteredRoles = ALL_ROLE_IDS.filter((id) => {
    const def = ROLES[id];
    if (filter !== 'all' && def.team !== filter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        def.name.toLowerCase().includes(q) ||
        def.ability.toLowerCase().includes(q) ||
        def.shortDesc.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const tabs: Array<{ key: 'all' | Team; label: string }> = [
    { key: 'all', label: 'Semua (20)' },
    { key: 'warga', label: 'Warga (10)' },
    { key: 'werewolf', label: 'Werewolf (4)' },
    { key: 'netral', label: 'Netral (6)' },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 min-h-dvh space-y-5 anim-mist-wipe">
      <header className="space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#e9e6f4]/20 bg-[#0b0a1a]/70 text-sm text-[#e9e6f4] hover:border-[#f0b45a]/50 transition inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
        </button>

        <div>
          <p className="text-xs uppercase tracking-widest text-[#f0b45a] font-semibold">
            Katalog Lengkap Desa Kabut
          </p>
          <h1 className="font-storybook text-4xl text-[#e9e6f4]">Panduan 20 Peran</h1>
          <p className="text-sm text-[#e9e6f4]/75 mt-1">
            Ringkasan kemampuan, waktu aktif, dan syarat menang setiap peran.
          </p>
        </div>

        {/* Search + Team Tabs */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 rounded-2xl border border-[#e9e6f4]/18 bg-[#0b0a1a]/75 px-3.5 py-1.5">
            <Search className="w-4 h-4 text-[#e9e6f4]/50 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari peran (misal Peramal, Alfa, Cupid...)"
              className="w-full min-h-[38px] bg-transparent text-sm text-[#e9e6f4] placeholder:text-[#e9e6f4]/40 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilter(t.key)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  filter === t.key
                    ? 'border-[#f0b45a] bg-[#f0b45a]/20 text-[#f0b45a]'
                    : 'border-[#e9e6f4]/15 bg-[#0b0a1a]/65 text-[#e9e6f4]/75 hover:border-[#e9e6f4]/35'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {loading ? (
        <TwilightSkeletonList count={6} />
      ) : (
        <main className="grid grid-cols-2 gap-2.5 sm:gap-3.5 pb-8 anim-mist-wipe">
          {filteredRoles.map((id) => {
            const def = ROLES[id];
            return (
              <article
                key={id}
                className="rounded-2xl border border-[#e9e6f4]/14 bg-[#0b0a1a]/80 backdrop-blur-md p-3 sm:p-4 flex flex-col justify-between gap-2.5 min-w-0"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: def.badgeBg,
                          borderColor: `${def.accentHex}55`,
                          color: def.accentHex,
                        }}
                      >
                        <RoleIcon roleId={id} className="w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-storybook text-base sm:text-xl text-[#e9e6f4] leading-tight truncate">
                          {def.name}
                        </h2>
                        <span className="text-[10px] sm:text-[11px] text-[#e9e6f4]/60 block truncate">
                          {def.active}
                          {def.minPlayers ? ` • ${def.minPlayers}+` : ''}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full border font-medium shrink-0 ${getTeamBadgeClass(
                        def.team
                      )}`}
                    >
                      {getTeamLabel(def.team)}
                    </span>
                  </div>

                  <p className="text-[11px] sm:text-xs text-[#e9e6f4]/85 leading-relaxed">
                    {def.ability}
                  </p>
                </div>

                <p className="text-[10px] sm:text-[11px] text-[#f0b45a]/85 pt-1.5 border-t border-[#e9e6f4]/10">
                  {def.winCondition}
                </p>
              </article>
            );
          })}
        </main>
      )}
    </div>
  );
};

