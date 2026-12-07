export type Team = 'warga' | 'werewolf' | 'netral';

export type RoleId =
  // Tim Warga
  | 'warga'
  | 'peramal'
  | 'dokter'
  | 'pemburu'
  | 'penyihir'
  | 'cupid'
  | 'pengawal'
  | 'gadis_kecil'
  | 'kepala_desa'
  | 'tukang'
  // Tim Werewolf
  | 'werewolf'
  | 'serigala_alfa'
  | 'anak_serigala'
  | 'antek'
  // Tim Netral
  | 'si_bodoh'
  | 'pembunuh_berantai'
  | 'serigala_putih'
  | 'anak_liar'
  | 'peniup_seruling'
  | 'peniru';

export type RoleActivePhase = 'Siang' | 'Tiap malam' | 'Malam 1' | 'Malam genap' | 'Saat mati' | 'Pasif';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  team: Team;
  active: RoleActivePhase;
  shortDesc: string;
  ability: string;
  winCondition: string;
  accentHex: string;
  badgeBg: string;
  usesWolfQuota?: boolean;
  isWolfPack?: boolean;
  minPlayers?: number;
  maxCount?: number;
  allowedCounts?: number[]; // e.g., [0, 2, 3] for Tukang
  publicFromStart?: boolean;
  coreV1?: boolean;
}

export type RoleComposition = Record<RoleId, number>;

export interface Player {
  id: string;
  name: string;
  role: RoleId;
  originalRole: RoleId;
  team: Team;
  alive: boolean;
  enchanted: boolean;
  convertedToWolf?: boolean;
  deathCause?: DeathCause;
  diedOnRound?: number;
}

export type DeathCause =
  | 'werewolf'
  | 'serigala_putih'
  | 'pembunuh_berantai'
  | 'racun_penyihir'
  | 'pengawal_korban'
  | 'voting'
  | 'pemburu'
  | 'patah_hati';

export interface NightActions {
  peniruTargetId?: string;
  cupidLoverIds?: [string, string];
  anakLiarIdolId?: string;
  peramalTargetId?: string;
  dokterTargetId?: string;
  pengawalTargetId?: string;
  werewolfTargetIds?: string[];
  alfaConvert?: boolean;
  serigalaPutihTargetId?: string;
  pembunuhBerantaiTargetId?: string;
  penyihirHealTargetId?: string;
  penyihirPoisonTargetId?: string;
  peniupSerulingTargetIds?: string[];
}

export type NightStepId =
  | 'peniru'
  | 'cupid'
  | 'anak_liar'
  | 'tukang'
  | 'antek'
  | 'peramal'
  | 'dokter'
  | 'pengawal'
  | 'werewolf_pack'
  | 'serigala_putih'
  | 'pembunuh_berantai'
  | 'penyihir'
  | 'peniup_seruling';

export interface NightEventLog {
  type: 'death' | 'saved' | 'converted' | 'transformed' | 'info' | 'gadis_kecil';
  message: string;
  playerId?: string;
}

export interface WinnerInfo {
  winner: 'warga' | 'werewolf' | 'si_bodoh' | 'pembunuh_berantai' | 'serigala_putih' | 'peniup_seruling' | 'kekasih';
  title: string;
  subtitle: string;
  winningPlayerIds: string[];
}

export interface GameState {
  round: number;
  players: Player[];
  lovers: [string, string] | null;
  wildChildIdolId: string | null;
  copycatTargetId: string | null;
  lastDoctorTargetId: string | null;
  alfaUsedConvert: boolean;
  witchHealUsed: boolean;
  witchPoisonUsed: boolean;
  wolfDoubleKillTonight: boolean;
  wolfDoubleKillNextNight: boolean;
  pendingHunterIds: string[];
  winner: WinnerInfo | null;
  history: string[];
}

export interface DeathRecord {
  playerId: string;
  cause: DeathCause;
}

export interface NightResolutionResult {
  nextState: GameState;
  deaths: DeathRecord[];
  events: NightEventLog[];
  convertedPlayerId: string | null;
  gadisKecilSpotted: boolean;
  pendingHunterId: string | null;
}

export interface VoteResolutionResult {
  nextState: GameState;
  executedPlayerId: string | null;
  deaths: DeathRecord[];
  isTie: boolean;
  decidedByKepalaDesa: boolean;
  tiedCandidateIds: string[];
  needsKepalaDesaTieBreak: boolean;
  events: NightEventLog[];
  pendingHunterId: string | null;
}

