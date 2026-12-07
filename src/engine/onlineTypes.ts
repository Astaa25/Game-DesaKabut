import type {
  DeathRecord,
  NightEventLog,
  RoleComposition,
  RoleId,
  Team,
  WinnerInfo,
} from './types';

export type OnlineRoomStatus =
  | 'lobby'
  | 'picking'
  | 'night'
  | 'morning'
  | 'voting'
  | 'tiebreak'
  | 'vote_result'
  | 'ended';

export type OnlineVoiceMode = 'all' | 'host_only' | 'off';

export interface OnlinePlayerPublic {
  sessionId: string;
  playerId: string | null;
  name: string;
  isHost: boolean;
  ready: boolean;
  pickedCard: boolean;
  connected: boolean;
  alive: boolean;
  /** Only populated for public-from-start roles (Kepala Desa) or when game has ended! */
  revealedRole: RoleId | null;
  /** Faction shown when a player dies mid-game (unless hideDeadRoles hides faction too) or at game end */
  revealedTeam: Team | null;
  originalRole: RoleId | null;
  diedOnRound: number | null;
  hasVoted: boolean;
}

export interface OnlineWolfVoteInfo {
  wolfSessionId: string;
  wolfName: string;
  targetIds: string[];
  alfaConvert: boolean;
  locked: boolean;
}

export interface OnlineWolfChatMessage {
  id: string;
  senderName: string;
  text: string;
  createdAt: number;
  isMine: boolean;
}

export interface OnlineTakenCardSlot {
  slotIndex: number;
  takerName: string;
  isMine: boolean;
}

export interface OnlinePrivateMe {
  sessionId: string;
  playerId: string | null;
  name: string;
  isHost: boolean;
  ready: boolean;
  pickedCard: boolean;
  alive: boolean;
  role: RoleId | null;
  originalRole: RoleId | null;
  team: Team | null;
  enchanted: boolean;
  convertedToWolf: boolean;
  loverName: string | null;
  /** Visible ONLY to wolf pack & Antek */
  wolfTeammates: Array<{ playerId: string; name: string; role: RoleId; alive: boolean }>;
  /** Visible ONLY to Tukang */
  tukangTeammates: Array<{ playerId: string; name: string; alive: boolean }>;
  /** Night action state (private) */
  canActTonight: boolean;
  hasActedTonight: boolean;
  nightRoleActionKind:
    | 'none'
    | 'info_only'
    | 'peniru'
    | 'cupid'
    | 'anak_liar'
    | 'peramal'
    | 'dokter'
    | 'pengawal'
    | 'werewolf_pack'
    | 'serigala_putih'
    | 'pembunuh_berantai'
    | 'penyihir'
    | 'peniup_seruling';
  lastDoctorTargetId: string | null;
  wolfRequiredTargets: number;
  canAlfaConvert: boolean;
  wolfPackVotes: OnlineWolfVoteInfo[];
  wolfChat: OnlineWolfChatMessage[];
  myWolfDraftTargets: string[];
  myWolfDraftAlfaConvert: boolean;
  peramalResult: { targetName: string; role: RoleId; team: Team; isWolf: boolean } | null;
  witchHealUsed: boolean;
  witchPoisonUsed: boolean;
  witchThreatenedVictims: Array<{ playerId: string; name: string }>;
  /** Voting state (private) */
  hasVoted: boolean;
  myVoteTargetId: string | 'abstain' | null;
  /** Pemburu final shot (ONLY true for the dead Pemburu who needs to shoot!) */
  mustShootAsHunter: boolean;
  /** Kepala Desa tie-break choice (ONLY true during 'tiebreak' for the alive Kepala Desa!) */
  mustDecideTieBreak: boolean;
}

export interface OnlineTieBreakPublic {
  round: number;
  kepalaDesaPlayerId: string;
  kepalaDesaName: string;
  tiedCandidates: Array<{ playerId: string; name: string; votes: number }>;
  leaderboard: Array<{ playerId: string; name: string; votes: number }>;
  abstainCount: number;
  totalVoters: number;
}

export interface OnlineMorningPublic {
  round: number;
  deaths: DeathRecord[];
  publicNotices: string[];
  pendingHunterPlayerId: string | null;
  pendingHunterName: string | null;
}

export interface OnlineVotePublic {
  round: number;
  executedPlayerId: string | null;
  executedName: string | null;
  /** Always null mid-game (exact role is hidden); revealed only at game end */
  executedRole: RoleId | null;
  /** Faction of the executed player (null if hideDeadRoles hides faction too) */
  executedTeam: Team | null;
  isTie: boolean;
  decidedByKepalaDesa: boolean;
  deaths: DeathRecord[];
  leaderboard: Array<{ playerId: string; name: string; votes: number }>;
  abstainCount: number;
  totalVoters: number;
  pendingHunterPlayerId: string | null;
  pendingHunterName: string | null;
}

export interface OnlineRoomView {
  code: string;
  status: OnlineRoomStatus;
  round: number;
  composition: RoleComposition;
  voiceMode: OnlineVoiceMode;
  hideDeadRoles: boolean;
  discussionSeconds: number;
  nightActionSeconds: number;
  votingSeconds: number;
  tieBreakSeconds: number;
  phaseEndsAt: number | null;
  serverNow: number;
  hostDisconnected: boolean;
  players: OnlinePlayerPublic[];
  pickedCount: number;
  remainingCardsCount: number;
  takenCardSlots: OnlineTakenCardSlot[];
  nightProgress: {
    submittedCount: number;
    expectedCount: number;
  };
  voteProgress: {
    votedCount: number;
    totalAlive: number;
  };
  morningSummary: OnlineMorningPublic | null;
  tieBreakSummary: OnlineTieBreakPublic | null;
  voteSummary: OnlineVotePublic | null;
  winner: WinnerInfo | null;
  history: string[];
  loversRevealed: [string, string] | null; // Only revealed when status === 'ended'
  me: OnlinePrivateMe | null;
}

export interface OnlineNightPayload {
  targetIds?: string[];
  alfaConvert?: boolean;
  healTargetId?: string | null;
  poisonTargetId?: string | null;
  skip?: boolean;
  /** For Werewolf live discussion voting: false = draft vote (can change), true = locked final choice */
  locked?: boolean;
}

export type OnlineGameEvent = NightEventLog;

