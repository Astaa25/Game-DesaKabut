import React from 'react';
import {
  Crown,
  Eye,
  Flame,
  Footprints,
  Hammer,
  Heart,
  HelpCircle,
  Moon,
  Music,
  Shield,
  Skull,
  Sparkles,
  Stethoscope,
  Swords,
  Target,
  User,
  Users,
  Wand2,
} from 'lucide-react';
import { ROLES } from '../engine/roles';
import type { RoleId, Team } from '../engine/types';

export function getTeamLabel(team: Team): string {
  if (team === 'werewolf') return 'Tim Werewolf';
  if (team === 'netral') return 'Tim Netral';
  return 'Tim Warga';
}

export function getTeamBadgeClass(team: Team): string {
  if (team === 'werewolf') {
    return 'border-[#c2284b]/60 bg-[#c2284b]/20 text-[#fda4af]';
  }
  if (team === 'netral') {
    return 'border-[#f0b45a]/60 bg-[#f0b45a]/20 text-[#fde68a]';
  }
  return 'border-[#e9e6f4]/30 bg-[#2a1650]/80 text-[#e9e6f4]';
}

export const RoleIcon: React.FC<{ roleId: RoleId; className?: string }> = ({
  roleId,
  className = 'w-5 h-5',
}) => {
  switch (roleId) {
    case 'warga':
      return <User className={className} />;
    case 'peramal':
      return <Eye className={className} />;
    case 'dokter':
      return <Stethoscope className={className} />;
    case 'pemburu':
      return <Target className={className} />;
    case 'penyihir':
      return <Wand2 className={className} />;
    case 'cupid':
      return <Heart className={className} />;
    case 'pengawal':
      return <Shield className={className} />;
    case 'gadis_kecil':
      return <Sparkles className={className} />;
    case 'kepala_desa':
      return <Crown className={className} />;
    case 'tukang':
      return <Hammer className={className} />;
    case 'werewolf':
      return <Moon className={className} />;
    case 'serigala_alfa':
      return <Flame className={className} />;
    case 'anak_serigala':
      return <Footprints className={className} />;
    case 'antek':
      return <Users className={className} />;
    case 'si_bodoh':
      return <HelpCircle className={className} />;
    case 'pembunuh_berantai':
      return <Skull className={className} />;
    case 'serigala_putih':
      return <Swords className={className} />;
    case 'anak_liar':
      return <Footprints className={className} />;
    case 'peniup_seruling':
      return <Music className={className} />;
    case 'peniru':
      return <Sparkles className={className} />;
  }
};

/**
 * Moon-and-claw card back SVG matching PRD 8.1.
 */
export const CardBackArt: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <svg
    viewBox="0 0 80 112"
    className={compact ? 'w-7 h-10' : 'w-20 h-28'}
    aria-hidden="true"
  >
    <rect
      x="4"
      y="4"
      width="72"
      height="104"
      rx="9"
      fill="none"
      stroke="#f0b45a"
      strokeOpacity="0.4"
      strokeWidth="1.2"
    />
    {/* Crescent Moon */}
    <path
      d="M46 25 A15 15 0 1 0 46 53 A11.5 11.5 0 1 1 46 25 Z"
      fill="#e9e6f4"
      opacity="0.92"
    />
    {/* Three subtle claw marks */}
    <path
      d="M24 68 Q40 76 58 64"
      fill="none"
      stroke="#c2284b"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M22 77 Q40 85 60 73"
      fill="none"
      stroke="#c2284b"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <path
      d="M26 86 Q41 93 56 83"
      fill="none"
      stroke="#c2284b"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const RoleSummaryBadge: React.FC<{ roleId: RoleId }> = ({ roleId }) => {
  const def = ROLES[roleId];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border"
      style={{
        backgroundColor: def.badgeBg,
        borderColor: `${def.accentHex}55`,
        color: def.accentHex,
      }}
    >
      <RoleIcon roleId={roleId} className="w-3.5 h-3.5" />
      <span>{def.name}</span>
    </span>
  );
};

/**
 * Displays ONLY a player's faction (Tim Warga / Tim Werewolf / Tim Netral)
 * while keeping their exact secret role hidden when they die mid-game.
 */
export const TeamFactionBadge: React.FC<{ team: Team }> = ({ team }) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border shrink-0 ${getTeamBadgeClass(
      team
    )}`}
  >
    {team === 'werewolf' ? (
      <Flame className="w-3.5 h-3.5" />
    ) : team === 'netral' ? (
      <Sparkles className="w-3.5 h-3.5" />
    ) : (
      <Shield className="w-3.5 h-3.5" />
    )}
    <span>{getTeamLabel(team)}</span>
  </span>
);

