import { ConvexReactClient } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import type {
  OnlineNightPayload,
  OnlineRoomView,
  OnlineVoiceMode,
} from '../engine/onlineTypes';
import type { RoleComposition } from '../engine/types';

export const CONVEX_URL: string = (
  import.meta.env.VITE_CONVEX_URL ?? ''
).trim();

export const isConvexConfigured = CONVEX_URL.length > 0;

export const convexClient: ConvexReactClient | null = isConvexConfigured
  ? new ConvexReactClient(CONVEX_URL)
  : null;

const SESSION_KEY = 'desa_kabut_online_session_id';
const LAST_ROOM_KEY = 'desa_kabut_last_online_room';
const LAST_NAME_KEY = 'desa_kabut_last_online_name';

export function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'ssr-session';
  try {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `dk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return `dk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function getSavedOnlineRoom(): string {
  try {
    return localStorage.getItem(LAST_ROOM_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveOnlineRoom(code: string) {
  try {
    if (code) localStorage.setItem(LAST_ROOM_KEY, code);
    else localStorage.removeItem(LAST_ROOM_KEY);
  } catch {
    // Ignore storage issues
  }
}

export function getSavedOnlineName(): string {
  try {
    return localStorage.getItem(LAST_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveOnlineName(name: string) {
  try {
    if (name.trim()) localStorage.setItem(LAST_NAME_KEY, name.trim());
  } catch {
    // Ignore storage issues
  }
}

/**
 * Typed Convex function references using makeFunctionReference so
 * Vite + tsc build cleanly both before and after `npx convex dev`.
 */
export const convexApi = {
  rooms: {
    getRoomView: makeFunctionReference<
      'query',
      { code: string; sessionId: string },
      OnlineRoomView | null
    >('rooms:getRoomView'),

    createRoom: makeFunctionReference<
      'mutation',
      { sessionId: string; hostName: string },
      { code: string }
    >('rooms:createRoom'),

    joinRoom: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string; playerName: string },
      { code: string; reconnected: boolean }
    >('rooms:joinRoom'),

    leaveRoom: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string },
      void
    >('rooms:leaveRoom'),

    heartbeat: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string },
      void
    >('rooms:heartbeat'),

    toggleReady: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string },
      void
    >('rooms:toggleReady'),

    updateLobbySettings: makeFunctionReference<
      'mutation',
      {
        code: string;
        sessionId: string;
        composition?: RoleComposition;
        autoRecommend?: boolean;
        voiceMode?: OnlineVoiceMode;
        hideDeadRoles?: boolean;
        discussionSeconds?: number;
        nightActionSeconds?: number;
        votingSeconds?: number;
        tieBreakSeconds?: number;
      },
      void
    >('rooms:updateLobbySettings'),

    startGame: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string },
      void
    >('rooms:startGame'),

    pickCard: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string; slotIndex?: number },
      void
    >('rooms:pickCard'),

    beginNightFromPicking: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string },
      void
    >('rooms:beginNightFromPicking'),

    submitNightAction: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string; payload: OnlineNightPayload & { whiteWolfTargetId?: string } },
      void
    >('rooms:submitNightAction'),

    sendWolfMessage: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string; text: string },
      void
    >('rooms:sendWolfMessage'),

    resolveNightPhase: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string },
      void
    >('rooms:resolveNightPhase'),

    submitHunterShot: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string; targetPlayerId: string },
      void
    >('rooms:submitHunterShot'),

    startVoting: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string },
      void
    >('rooms:startVoting'),

    submitVote: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string; targetPlayerId?: string },
      void
    >('rooms:submitVote'),

    resolveVotePhase: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string },
      void
    >('rooms:resolveVotePhase'),

    submitKepalaDesaTieBreak: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string; chosenPlayerId?: string },
      void
    >('rooms:submitKepalaDesaTieBreak'),

    startNextNight: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string },
      void
    >('rooms:startNextNight'),

    restartLobby: makeFunctionReference<
      'mutation',
      { code: string; sessionId: string },
      void
    >('rooms:restartLobby'),
  },
};

