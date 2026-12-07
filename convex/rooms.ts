import {
  internalMutationGeneric,
  mutationGeneric,
  queryGeneric,
  type DataModelFromSchemaDefinition,
  type DocumentByName,
  type GenericDatabaseReader,
  type GenericDatabaseWriter,
  type MutationBuilder,
  type QueryBuilder,
} from 'convex/server';
import { ConvexError, v, type GenericId } from 'convex/values';
import schema from './schema';
import {
  clampCompositionToPlayerCount,
  compositionToDeck,
  getRecommendedComposition,
  MAX_PLAYERS,
  MIN_PLAYERS,
  validateComposition,
} from '../src/engine/composition';
import {
  advanceToNextNight,
  createInitialGameState,
  getAlivePlayers,
  getAliveWolves,
  getUnprotectedWolfVictims,
  getWerewolfTargetCount,
  inspectAsPeramal,
  resolveHunterShot,
  resolveKepalaDesaTieBreak,
  resolveNight,
  resolveVoting,
  shuffleArray,
} from '../src/engine/gameEngine';
import type {
  OnlineMorningPublic,
  OnlineNightPayload,
  OnlinePlayerPublic,
  OnlinePrivateMe,
  OnlineRoomStatus,
  OnlineRoomView,
  OnlineTakenCardSlot,
  OnlineTieBreakPublic,
  OnlineVoiceMode,
  OnlineVotePublic,
  OnlineWolfChatMessage,
  OnlineWolfVoteInfo,
} from '../src/engine/onlineTypes';
import { isWolfPackRole, ROLES } from '../src/engine/roles';
import type {
  GameState,
  NightActions,
  Player,
  RoleComposition,
  RoleId,
} from '../src/engine/types';

// Excludes confusing letters I and O per PRD 6.2
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DISCONNECT_THRESHOLD_MS = 35_000;
const ROOM_EXPIRE_MS = 6 * 60 * 60 * 1000;

type DataModel = DataModelFromSchemaDefinition<typeof schema>;
type RoomDoc = DocumentByName<DataModel, 'rooms'>;
type RoomPlayerDoc = DocumentByName<DataModel, 'roomPlayers'>;
type NightSubDoc = DocumentByName<DataModel, 'nightSubmissions'>;
type DbReader = GenericDatabaseReader<DataModel>;
type DbWriter = GenericDatabaseWriter<DataModel>;

const query = queryGeneric as QueryBuilder<DataModel, 'public'>;
const mutation = mutationGeneric as MutationBuilder<DataModel, 'public'>;
const internalMutation = internalMutationGeneric as MutationBuilder<DataModel, 'internal'>;

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
}

function parseGameState(room: RoomDoc): GameState | null {
  if (!room.gameStateJson || typeof room.gameStateJson !== 'string') return null;
  try {
    return JSON.parse(room.gameStateJson) as GameState;
  } catch {
    return null;
  }
}

async function getRoomByCode(db: DbReader, rawCode: string): Promise<RoomDoc | null> {
  const code = normalizeCode(rawCode);
  if (code.length !== 4) return null;
  return await db
    .query('rooms')
    .withIndex('by_code', (q) => q.eq('code', code))
    .first();
}

async function getRoomPlayers(
  db: DbReader,
  roomId: GenericId<'rooms'>
): Promise<RoomPlayerDoc[]> {
  const list = await db
    .query('roomPlayers')
    .withIndex('by_room', (q) => q.eq('roomId', roomId))
    .collect();
  return list.sort((a, b) => Number(a.joinedAt) - Number(b.joinedAt));
}

function getNightActionKindForPlayer(
  state: GameState,
  player: Player
): OnlinePrivateMe['nightRoleActionKind'] {
  if (!player.alive) return 'none';

  if (isWolfPackRole(player.role)) {
    // Serigala Putih also participates in wolf pack; on even nights can additionally pick a wolf target
    if (player.role === 'serigala_putih' && state.round % 2 === 0) {
      return 'serigala_putih';
    }
    return 'werewolf_pack';
  }

  switch (player.role) {
    case 'peniru':
      return state.round === 1 ? 'peniru' : 'none';
    case 'cupid':
      return state.round === 1 ? 'cupid' : 'none';
    case 'anak_liar':
      return state.round === 1 ? 'anak_liar' : 'none';
    case 'tukang':
      return state.round === 1 ? 'info_only' : 'none';
    case 'antek':
      return state.round === 1 ? 'info_only' : 'none';
    case 'peramal':
      return 'peramal';
    case 'dokter':
      return 'dokter';
    case 'pengawal':
      return 'pengawal';
    case 'pembunuh_berantai':
      return 'pembunuh_berantai';
    case 'penyihir':
      return !state.witchHealUsed || !state.witchPoisonUsed ? 'penyihir' : 'none';
    case 'peniup_seruling':
      return 'peniup_seruling';
    default:
      return 'none';
  }
}

function computeWolfConsensusTargets(
  state: GameState,
  submissions: NightSubDoc[]
): { targetIds: string[]; alfaConvert: boolean; wolfVotes: OnlineWolfVoteInfo[] } {
  const aliveWolves = getAliveWolves(state);
  const wolfSessionMap = new Map<string, Player>();
  for (const w of aliveWolves) {
    wolfSessionMap.set(w.id, w);
  }

  const voteCounts = new Map<string, number>();
  let alfaConvert = false;
  const wolfVotes: OnlineWolfVoteInfo[] = [];

  for (const sub of submissions) {
    const role = String(sub.role) as RoleId;
    if (!isWolfPackRole(role)) continue;
    const payload = (sub.payload ?? {}) as OnlineNightPayload;
    const targets = (payload.targetIds ?? []).filter((id) =>
      state.players.some((p) => p.id === id && p.alive && !isWolfPackRole(p.role))
    );

    const playerName =
      typeof (sub.payload as { voterName?: string })?.voterName === 'string'
        ? (sub.payload as { voterName?: string }).voterName!
        : ROLES[role].name;

    wolfVotes.push({
      wolfSessionId: String(sub.sessionId),
      wolfName: playerName,
      targetIds: targets,
      alfaConvert: Boolean(payload.alfaConvert),
      locked: payload.locked !== false,
    });

    if (role === 'serigala_alfa' && payload.alfaConvert && !state.alfaUsedConvert) {
      alfaConvert = true;
    }

    for (const tid of targets) {
      voteCounts.set(tid, (voteCounts.get(tid) ?? 0) + 1);
    }
  }

  const needed = alfaConvert ? 1 : getWerewolfTargetCount(state);
  const entries = Array.from(voteCounts.entries());
  if (entries.length === 0) {
    return { targetIds: [], alfaConvert: false, wolfVotes };
  }

  // Group by vote count descending; randomly tie-break equal top counts (PRD 6.2)
  const grouped = new Map<number, string[]>();
  for (const [tid, count] of entries) {
    const arr = grouped.get(count) ?? [];
    arr.push(tid);
    grouped.set(count, arr);
  }

  const sortedCounts = Array.from(grouped.keys()).sort((a, b) => b - a);
  const chosen: string[] = [];

  for (const count of sortedCounts) {
    const candidates = shuffleArray(grouped.get(count) ?? []);
    for (const c of candidates) {
      if (chosen.length < needed) {
        chosen.push(c);
      }
    }
    if (chosen.length >= needed) break;
  }

  return { targetIds: chosen, alfaConvert, wolfVotes };
}

function buildNightActionsFromSubmissions(
  state: GameState,
  roomPlayers: RoomPlayerDoc[],
  submissions: NightSubDoc[]
): NightActions {
  const actions: NightActions = {};
  const sessionToEngineId = new Map<string, string>();
  for (const rp of roomPlayers) {
    if (rp.playerEngineId) {
      sessionToEngineId.set(String(rp.sessionId), String(rp.playerEngineId));
    }
  }

  // First compute werewolf consensus
  const wolfConsensus = computeWolfConsensusTargets(state, submissions);
  if (wolfConsensus.targetIds.length > 0) {
    actions.werewolfTargetIds = wolfConsensus.targetIds;
    actions.alfaConvert = wolfConsensus.alfaConvert;
  }

  for (const sub of submissions) {
    const payload = (sub.payload ?? {}) as OnlineNightPayload;
    const role = String(sub.role) as RoleId;
    const engineId = sessionToEngineId.get(String(sub.sessionId));
    const actor = state.players.find((p) => p.id === engineId);
    if (!actor || !actor.alive) continue;

    switch (role) {
      case 'peniru':
        if (payload.targetIds?.[0]) actions.peniruTargetId = payload.targetIds[0];
        break;
      case 'cupid':
        if (payload.targetIds && payload.targetIds.length >= 2) {
          actions.cupidLoverIds = [payload.targetIds[0], payload.targetIds[1]];
        }
        break;
      case 'anak_liar':
        if (payload.targetIds?.[0]) actions.anakLiarIdolId = payload.targetIds[0];
        break;
      case 'peramal':
        if (payload.targetIds?.[0]) actions.peramalTargetId = payload.targetIds[0];
        break;
      case 'dokter':
        if (payload.targetIds?.[0] && payload.targetIds[0] !== state.lastDoctorTargetId) {
          actions.dokterTargetId = payload.targetIds[0];
        }
        break;
      case 'pengawal':
        if (payload.targetIds?.[0] && payload.targetIds[0] !== actor.id) {
          actions.pengawalTargetId = payload.targetIds[0];
        }
        break;
      case 'serigala_putih': {
        // Optional secondary wolf kill on even nights
        const whiteTarget = (payload as { whiteWolfTargetId?: string }).whiteWolfTargetId;
        if (state.round % 2 === 0 && whiteTarget) {
          actions.serigalaPutihTargetId = whiteTarget;
        }
        break;
      }
      case 'pembunuh_berantai':
        if (payload.targetIds?.[0]) actions.pembunuhBerantaiTargetId = payload.targetIds[0];
        break;
      case 'penyihir':
        if (payload.healTargetId && !state.witchHealUsed) {
          actions.penyihirHealTargetId = payload.healTargetId;
        }
        if (payload.poisonTargetId && !state.witchPoisonUsed) {
          actions.penyihirPoisonTargetId = payload.poisonTargetId;
        }
        break;
      case 'peniup_seruling':
        if (payload.targetIds && payload.targetIds.length > 0) {
          actions.peniupSerulingTargetIds = payload.targetIds.slice(0, 2);
        }
        break;
      default:
        break;
    }
  }

  return actions;
}

async function finalizePickingAndStartNight(
  db: DbWriter,
  room: RoomDoc
): Promise<void> {
  const players = await getRoomPlayers(db, room._id);
  const remaining = [...(room.remainingDeck as string[])];

  // Assign any unpicked cards automatically
  const assignedRoles: RoleId[] = [];
  const playerNames: string[] = [];

  for (let i = 0; i < players.length; i++) {
    const rp = players[i];
    let role = rp.assignedRole as RoleId | undefined;
    if (!role) {
      role = (remaining.pop() as RoleId | undefined) ?? 'warga';
    }
    const engineId = `p_${i + 1}`;
    await db.patch(rp._id, {
      pickedCard: true,
      assignedRole: role,
      playerEngineId: engineId,
    });
    assignedRoles.push(role);
    playerNames.push(String(rp.name));
  }

  const initialState = createInitialGameState(playerNames, assignedRoles);
  const now = Date.now();
  const nightSeconds = Number(room.nightActionSeconds) || 45;

  await db.patch(room._id, {
    status: 'night',
    round: 1,
    remainingDeck: [],
    gameStateJson: JSON.stringify(initialState),
    publicMorningSummary: null,
    publicVoteSummary: null,
    phaseEndsAt: now + nightSeconds * 1000,
    lastActivityAt: now,
  });
}

async function finalizeNight(db: DbWriter, room: RoomDoc): Promise<void> {
  const state = parseGameState(room);
  if (!state) return;

  const players = await getRoomPlayers(db, room._id);
  const submissions = await db
    .query('nightSubmissions')
    .withIndex('by_room_round', (q) => q.eq('roomId', room._id).eq('round', state.round))
    .collect();

  const nightActions = buildNightActionsFromSubmissions(state, players, submissions);
  const res = resolveNight(state, nightActions);

  const publicNotices: string[] = [];
  if (state.round === 1 && res.nextState.lovers) {
    publicNotices.push('Cupid telah menyatukan sepasang kekasih rahasia semalam.');
  }
  for (const ev of res.events) {
    if (
      ev.type === 'gadis_kecil' ||
      (ev.type === 'info' && ev.message.includes('Anak Serigala'))
    ) {
      publicNotices.push(ev.message);
    }
  }

  const pendingHunter = res.pendingHunterId
    ? res.nextState.players.find((p) => p.id === res.pendingHunterId) ?? null
    : null;

  const summary: OnlineMorningPublic = {
    round: state.round,
    deaths: res.deaths,
    publicNotices,
    pendingHunterPlayerId: pendingHunter?.id ?? null,
    pendingHunterName: pendingHunter?.name ?? null,
  };

  const now = Date.now();
  const discussionSeconds = Number(room.discussionSeconds) || 60;

  await db.patch(room._id, {
    status: 'morning',
    gameStateJson: JSON.stringify(res.nextState),
    publicMorningSummary: summary,
    // Pause discussion countdown while a dead Pemburu is still aiming (or if game already ended)
    phaseEndsAt:
      pendingHunter || res.nextState.winner ? undefined : now + discussionSeconds * 1000,
    lastActivityAt: now,
  });
}

async function finalizeVoting(db: DbWriter, room: RoomDoc): Promise<void> {
  const state = parseGameState(room);
  if (!state) return;

  const players = await getRoomPlayers(db, room._id);
  const ballots = await db
    .query('voteBallots')
    .withIndex('by_room_round', (q) => q.eq('roomId', room._id).eq('round', state.round))
    .collect();

  const sessionToEngine = new Map<string, string>();
  for (const rp of players) {
    if (rp.playerEngineId) {
      sessionToEngine.set(String(rp.sessionId), String(rp.playerEngineId));
    }
  }

  const votesByTarget: Record<string, number> = {};
  let abstainCount = 0;

  for (const b of ballots) {
    const voterEngineId = sessionToEngine.get(String(b.sessionId));
    const voter = state.players.find((p) => p.id === voterEngineId && p.alive);
    if (!voter) continue;

    const targetId = b.targetPlayerId ? String(b.targetPlayerId) : null;
    if (!targetId) {
      abstainCount += 1;
      continue;
    }

    const weight = voter.role === 'kepala_desa' ? 2 : 1;
    votesByTarget[targetId] = (votesByTarget[targetId] ?? 0) + weight;
  }

  // Pass null for kepalaDesaChoiceId so any tie with an alive Kepala Desa opens the dedicated tie-break phase!
  const res = resolveVoting(state, votesByTarget, null);

  const leaderboard = Object.entries(votesByTarget)
    .filter(([, count]) => count > 0)
    .map(([playerId, votes]) => {
      const p = res.nextState.players.find((pl) => pl.id === playerId);
      return { playerId, name: p?.name ?? playerId, votes };
    })
    .sort((a, b) => b.votes - a.votes);

  if (res.needsKepalaDesaTieBreak) {
    const kepala = res.nextState.players.find((p) => p.alive && p.role === 'kepala_desa');
    if (kepala) {
      const tiedCandidates = res.tiedCandidateIds.map((tid) => {
        const p = res.nextState.players.find((pl) => pl.id === tid);
        return {
          playerId: tid,
          name: p?.name ?? tid,
          votes: votesByTarget[tid] ?? 0,
        };
      });

      const tieBreakData: OnlineTieBreakPublic = {
        round: state.round,
        kepalaDesaPlayerId: kepala.id,
        kepalaDesaName: kepala.name,
        tiedCandidates,
        leaderboard,
        abstainCount,
        totalVoters: ballots.length,
      };

      const now = Date.now();
      const tieSec = Number(room.tieBreakSeconds) || 30;
      await db.patch(room._id, {
        status: 'tiebreak',
        tieBreakData,
        publicVoteSummary: undefined,
        phaseEndsAt: now + tieSec * 1000,
        lastActivityAt: now,
      });
      return;
    }
  }

  const executed = res.executedPlayerId
    ? res.nextState.players.find((p) => p.id === res.executedPlayerId) ?? null
    : null;
  const pendingHunter = res.pendingHunterId
    ? res.nextState.players.find((p) => p.id === res.pendingHunterId) ?? null
    : null;

  const summary: OnlineVotePublic = {
    round: state.round,
    executedPlayerId: executed?.id ?? null,
    executedName: executed?.name ?? null,
    executedRole: executed?.role ?? null,
    executedTeam: executed?.team ?? null,
    isTie: res.isTie,
    decidedByKepalaDesa: res.decidedByKepalaDesa,
    deaths: res.deaths,
    leaderboard,
    abstainCount,
    totalVoters: ballots.length,
    pendingHunterPlayerId: pendingHunter?.id ?? null,
    pendingHunterName: pendingHunter?.name ?? null,
  };

  await db.patch(room._id, {
    status: 'vote_result',
    gameStateJson: JSON.stringify(res.nextState),
    publicVoteSummary: summary,
    tieBreakData: undefined,
    phaseEndsAt: undefined,
    lastActivityAt: Date.now(),
  });
}

/* ============================================================================
 * MUTATIONS
 * ========================================================================== */

export const createRoom = mutation({
  args: {
    sessionId: v.string(),
    hostName: v.string(),
  },
  handler: async (ctx, args) => {
    const cleanName = args.hostName.trim().slice(0, 24);
    if (!cleanName) throw new ConvexError('Nama tidak boleh kosong.');

    let code = generateRoomCode();
    for (let attempt = 0; attempt < 10; attempt++) {
      const existing = await getRoomByCode(ctx.db, code);
      if (!existing) break;
      code = generateRoomCode();
    }

    const now = Date.now();
    const roomId = await ctx.db.insert('rooms', {
      code,
      hostSessionId: args.sessionId,
      status: 'lobby',
      round: 1,
      composition: getRecommendedComposition(MIN_PLAYERS),
      voiceMode: 'all',
      hideDeadRoles: false,
      discussionSeconds: 60,
      nightActionSeconds: 45,
      votingSeconds: 45,
      tieBreakSeconds: 30,
      remainingDeck: [],
      lastActivityAt: now,
    });

    await ctx.db.insert('roomPlayers', {
      roomId,
      sessionId: args.sessionId,
      name: cleanName,
      ready: true,
      pickedCard: false,
      lastSeenAt: now,
      joinedAt: now,
    });

    return { code };
  },
});

export const joinRoom = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
    playerName: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room) {
      throw new ConvexError('Room tidak ditemukan. Periksa kembali kode 4 huruf.');
    }

    const cleanName = args.playerName.trim().slice(0, 24);
    if (!cleanName) throw new ConvexError('Nama tidak boleh kosong.');

    const players = await getRoomPlayers(ctx.db, room._id);
    const now = Date.now();

    // 1. Direct reconnect via same sessionId
    const bySession = players.find((p) => p.sessionId === args.sessionId);
    if (bySession) {
      await ctx.db.patch(bySession._id, { lastSeenAt: now });
      await ctx.db.patch(room._id, { lastActivityAt: now });
      return { code: String(room.code), reconnected: true };
    }

    // 2. Reconnect via same name (PRD 6.2)
    const lowerName = cleanName.toLowerCase();
    const byName = players.find((p) => String(p.name).toLowerCase() === lowerName);
    if (byName) {
      const isDisconnected = now - Number(byName.lastSeenAt) > 15_000;
      if (room.status !== 'lobby' || isDisconnected) {
        const oldSession = String(byName.sessionId);
        await ctx.db.patch(byName._id, {
          sessionId: args.sessionId,
          lastSeenAt: now,
        });
        if (room.hostSessionId === oldSession) {
          await ctx.db.patch(room._id, {
            hostSessionId: args.sessionId,
            lastActivityAt: now,
          });
        }
        // Also migrate current-round submissions/ballots to new sessionId
        const subs = await ctx.db
          .query('nightSubmissions')
          .withIndex('by_room_round_session', (q) =>
            q.eq('roomId', room._id).eq('round', room.round).eq('sessionId', oldSession)
          )
          .collect();
        for (const s of subs) {
          await ctx.db.patch(s._id, { sessionId: args.sessionId });
        }
        const bals = await ctx.db
          .query('voteBallots')
          .withIndex('by_room_round_session', (q) =>
            q.eq('roomId', room._id).eq('round', room.round).eq('sessionId', oldSession)
          )
          .collect();
        for (const b of bals) {
          await ctx.db.patch(b._id, { sessionId: args.sessionId });
        }
        return { code: String(room.code), reconnected: true };
      }
      throw new ConvexError('Nama tersebut sudah digunakan pemain lain di room ini.');
    }

    if (room.status !== 'lobby') {
      throw new ConvexError(
        'Permainan sudah berjalan. Masukkan nama persis seperti sebelumnya untuk menyambung kembali.'
      );
    }

    if (players.length >= MAX_PLAYERS) {
      throw new ConvexError(`Room sudah penuh (maksimal ${MAX_PLAYERS} pemain).`);
    }

    await ctx.db.insert('roomPlayers', {
      roomId: room._id,
      sessionId: args.sessionId,
      name: cleanName,
      ready: false,
      pickedCard: false,
      lastSeenAt: now,
      joinedAt: now,
    });

    const newCount = Math.max(MIN_PLAYERS, players.length + 1);
    const nextComp = clampCompositionToPlayerCount(
      room.composition as RoleComposition,
      newCount
    );
    await ctx.db.patch(room._id, {
      composition: nextComp,
      lastActivityAt: now,
    });

    return { code: String(room.code), reconnected: false };
  },
});

export const leaveRoom = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room) return;

    const players = await getRoomPlayers(ctx.db, room._id);
    const me = players.find((p) => p.sessionId === args.sessionId);
    if (!me) return;

    const others = players.filter((p) => p.sessionId !== args.sessionId);

    if (room.status === 'lobby') {
      await ctx.db.delete(me._id);
      if (others.length === 0) {
        await ctx.db.delete(room._id);
        return;
      }
      const nextCount = Math.max(MIN_PLAYERS, others.length);
      const nextComp = clampCompositionToPlayerCount(
        room.composition as RoleComposition,
        nextCount
      );
      await ctx.db.patch(room._id, {
        hostSessionId:
          room.hostSessionId === args.sessionId
            ? String(others[0].sessionId)
            : String(room.hostSessionId),
        composition: nextComp,
        lastActivityAt: Date.now(),
      });
    } else {
      await ctx.db.patch(me._id, { lastSeenAt: 0 });
      if (room.hostSessionId === args.sessionId && others.length > 0) {
        const activeOther =
          others.find((p) => Date.now() - Number(p.lastSeenAt) < DISCONNECT_THRESHOLD_MS) ??
          others[0];
        await ctx.db.patch(room._id, {
          hostSessionId: String(activeOther.sessionId),
          lastActivityAt: Date.now(),
        });
      }
    }
  },
});

export const heartbeat = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room) return;

    const players = await getRoomPlayers(ctx.db, room._id);
    const now = Date.now();
    const me = players.find((p) => p.sessionId === args.sessionId);
    if (!me) return;

    await ctx.db.patch(me._id, { lastSeenAt: now });

    // Auto host failover if current host disconnected > 35s (PRD 6.2)
    const host = players.find((p) => p.sessionId === room.hostSessionId);
    if (!host || now - Number(host.lastSeenAt) > DISCONNECT_THRESHOLD_MS) {
      await ctx.db.patch(room._id, {
        hostSessionId: args.sessionId,
        lastActivityAt: now,
      });
    } else {
      await ctx.db.patch(room._id, { lastActivityAt: now });
    }
  },
});

export const toggleReady = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'lobby') return;

    const me = await ctx.db
      .query('roomPlayers')
      .withIndex('by_room_session', (q) =>
        q.eq('roomId', room._id).eq('sessionId', args.sessionId)
      )
      .first();
    if (!me) return;

    await ctx.db.patch(me._id, {
      ready: !me.ready,
      lastSeenAt: Date.now(),
    });
  },
});

export const updateLobbySettings = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
    composition: v.optional(v.any()),
    autoRecommend: v.optional(v.boolean()),
    voiceMode: v.optional(
      v.union(v.literal('all'), v.literal('host_only'), v.literal('off'))
    ),
    hideDeadRoles: v.optional(v.boolean()),
    discussionSeconds: v.optional(v.number()),
    nightActionSeconds: v.optional(v.number()),
    votingSeconds: v.optional(v.number()),
    tieBreakSeconds: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'lobby') return;
    if (room.hostSessionId !== args.sessionId) {
      throw new ConvexError('Hanya host yang dapat mengubah setelan lobi.');
    }

    const players = await getRoomPlayers(ctx.db, room._id);
    const effectiveCount = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, players.length));

    const patch: Record<string, unknown> = { lastActivityAt: Date.now() };

    if (args.autoRecommend) {
      patch.composition = getRecommendedComposition(effectiveCount);
    } else if (args.composition) {
      patch.composition = clampCompositionToPlayerCount(
        args.composition as RoleComposition,
        effectiveCount
      );
    }

    if (args.voiceMode) patch.voiceMode = args.voiceMode;
    if (args.hideDeadRoles !== undefined) patch.hideDeadRoles = args.hideDeadRoles;
    if (args.discussionSeconds) {
      patch.discussionSeconds = Math.min(300, Math.max(30, args.discussionSeconds));
    }
    if (args.nightActionSeconds) {
      patch.nightActionSeconds = Math.min(180, Math.max(20, args.nightActionSeconds));
    }
    if (args.votingSeconds) {
      patch.votingSeconds = Math.min(180, Math.max(20, args.votingSeconds));
    }
    if (args.tieBreakSeconds) {
      patch.tieBreakSeconds = Math.min(60, Math.max(15, args.tieBreakSeconds));
    }

    await ctx.db.patch(room._id, patch);
  },
});

export const startGame = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'lobby') return;
    if (room.hostSessionId !== args.sessionId) {
      throw new ConvexError('Hanya host yang dapat memulai permainan.');
    }

    const players = await getRoomPlayers(ctx.db, room._id);
    if (players.length < MIN_PLAYERS) {
      throw new ConvexError(`Minimal ${MIN_PLAYERS} pemain untuk memulai permainan.`);
    }

    const comp = clampCompositionToPlayerCount(
      room.composition as RoleComposition,
      players.length
    );
    const check = validateComposition(comp, players.length);
    if (!check.valid) {
      throw new ConvexError(check.errors[0] ?? 'Komposisi peran tidak valid.');
    }

    const deck = shuffleArray(compositionToDeck(comp));
    for (const p of players) {
      await ctx.db.patch(p._id, {
        pickedCard: false,
        pickedCardSlot: undefined,
        assignedRole: undefined,
        playerEngineId: undefined,
      });
    }

    const now = Date.now();
    await ctx.db.patch(room._id, {
      status: 'picking',
      round: 1,
      composition: comp,
      remainingDeck: deck,
      gameStateJson: undefined,
      publicMorningSummary: undefined,
      publicVoteSummary: undefined,
      phaseEndsAt: now + 60_000,
      lastActivityAt: now,
    });
  },
});

export const pickCard = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
    slotIndex: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'picking') return;

    const players = await getRoomPlayers(ctx.db, room._id);
    const me = players.find((p) => p.sessionId === args.sessionId);
    if (!me) return;
    if (me.pickedCard) {
      throw new ConvexError('Kamu sudah mengambil kartu peranmu.');
    }

    const takenSlots = new Set(
      players
        .filter((p) => p.pickedCard && typeof p.pickedCardSlot === 'number')
        .map((p) => Number(p.pickedCardSlot))
    );

    let resolvedSlot: number;
    if (typeof args.slotIndex === 'number') {
      if (args.slotIndex < 0 || args.slotIndex >= players.length) {
        throw new ConvexError('Posisi kartu tidak valid.');
      }
      // Competitive card-grab check (serializable transaction prevents duplicate picks!)
      const alreadyTaken = players.find(
        (p) => p.pickedCard && p.pickedCardSlot === args.slotIndex
      );
      if (alreadyTaken) {
        throw new ConvexError(
          `Telat! Kartu itu baru saja direbut oleh ${alreadyTaken.name}. Cepat pilih kartu lain!`
        );
      }
      resolvedSlot = args.slotIndex;
    } else {
      // Backward compatibility if a player still has an older cached tab open
      let freeSlot = 0;
      while (freeSlot < players.length && takenSlots.has(freeSlot)) {
        freeSlot += 1;
      }
      resolvedSlot = Math.min(freeSlot, Math.max(0, players.length - 1));
    }

    const remaining = [...(room.remainingDeck as string[])];
    const drawnRole = (remaining.pop() as RoleId | undefined) ?? 'warga';

    await ctx.db.patch(me._id, {
      pickedCard: true,
      pickedCardSlot: resolvedSlot,
      assignedRole: drawnRole,
      lastSeenAt: Date.now(),
    });

    await ctx.db.patch(room._id, {
      remainingDeck: remaining,
      lastActivityAt: Date.now(),
    });
  },
});

export const beginNightFromPicking = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'picking') return;
    if (room.hostSessionId !== args.sessionId) {
      throw new ConvexError('Menunggu host memulai Malam 1.');
    }

    const players = await getRoomPlayers(ctx.db, room._id);
    const now = Date.now();
    const unpickedConnected = players.filter(
      (p) => !p.pickedCard && now - Number(p.lastSeenAt) < DISCONNECT_THRESHOLD_MS
    );
    if (unpickedConnected.length > 0) {
      throw new ConvexError(
        `Belum semua pemain memilih kartu! Masih menunggu ${unpickedConnected.length} pemain lagi.`
      );
    }

    await finalizePickingAndStartNight(ctx.db, room);
  },
});

export const submitNightAction = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
    payload: v.any(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'night') return;

    const state = parseGameState(room);
    if (!state) return;

    const players = await getRoomPlayers(ctx.db, room._id);
    const meRow = players.find((p) => p.sessionId === args.sessionId);
    if (!meRow || !meRow.playerEngineId) return;

    const actor = state.players.find((p) => p.id === meRow.playerEngineId);
    if (!actor || !actor.alive) return;

    const actionKind = getNightActionKindForPlayer(state, actor);
    if (actionKind === 'none') return;

    const now = Date.now();
    const rawPayload = (args.payload ?? {}) as OnlineNightPayload;
    const isLocked = rawPayload.locked !== false;
    const enrichedPayload = {
      ...rawPayload,
      locked: isLocked,
      voterName: actor.name,
    };

    const existing = await ctx.db
      .query('nightSubmissions')
      .withIndex('by_room_round_session', (q) =>
        q.eq('roomId', room._id).eq('round', state.round).eq('sessionId', args.sessionId)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        role: actor.role,
        payload: enrichedPayload,
        submittedAt: now,
      });
    } else {
      await ctx.db.insert('nightSubmissions', {
        roomId: room._id,
        round: state.round,
        sessionId: args.sessionId,
        role: actor.role,
        payload: enrichedPayload,
        submittedAt: now,
      });
    }

    await ctx.db.patch(meRow._id, { lastSeenAt: now });
    await ctx.db.patch(room._id, { lastActivityAt: now });

    // Only check auto-resolve when this submission is locked!
    if (!isLocked) return;

    // Check if ALL expected actors for tonight have LOCKED their action
    const allSubs = await ctx.db
      .query('nightSubmissions')
      .withIndex('by_room_round', (q) => q.eq('roomId', room._id).eq('round', state.round))
      .collect();
    const lockedSessions = new Set(
      allSubs
        .filter((s) => (s.payload as OnlineNightPayload | undefined)?.locked !== false)
        .map((s) => String(s.sessionId))
    );

    const expectedActors = players.filter((rp) => {
      if (!rp.playerEngineId) return false;
      const pl = state.players.find((p) => p.id === rp.playerEngineId);
      if (!pl || !pl.alive) return false;
      return getNightActionKindForPlayer(state, pl) !== 'none';
    });

    if (
      expectedActors.length > 0 &&
      expectedActors.every((rp) => lockedSessions.has(String(rp.sessionId)))
    ) {
      await finalizeNight(ctx.db, room);
    }
  },
});

/**
 * Private Werewolf Pack Night Discussion Chat (strictly verified wolf-only!).
 */
export const sendWolfMessage = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'night') return;

    const state = parseGameState(room);
    if (!state) return;

    const players = await getRoomPlayers(ctx.db, room._id);
    const meRow = players.find((p) => p.sessionId === args.sessionId);
    if (!meRow || !meRow.playerEngineId) return;

    const actor = state.players.find((p) => p.id === meRow.playerEngineId);
    if (!actor || !actor.alive || !isWolfPackRole(actor.role)) {
      throw new ConvexError('Hanya kawanan Werewolf yang hidup yang bisa berdiskusi di sini.');
    }

    const clean = args.text.trim().slice(0, 160);
    if (!clean) return;

    const now = Date.now();
    await ctx.db.insert('wolfMessages', {
      roomId: room._id,
      round: state.round,
      senderSessionId: args.sessionId,
      senderName: actor.name,
      text: clean,
      createdAt: now,
    });
    await ctx.db.patch(meRow._id, { lastSeenAt: now });
    await ctx.db.patch(room._id, { lastActivityAt: now });
  },
});

export const resolveNightPhase = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'night') return;

    // Anti-skip: nobody (including host) can force-skip night before timer expires!
    const timerExpired = room.phaseEndsAt ? Date.now() >= Number(room.phaseEndsAt) : true;
    if (!timerExpired) {
      throw new ConvexError('Tidak dapat melewati waktu malam sebelum semua peran selesai atau timer habis.');
    }

    await finalizeNight(ctx.db, room);
  },
});

export const submitHunterShot = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
    targetPlayerId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || (room.status !== 'morning' && room.status !== 'vote_result')) return;

    const state = parseGameState(room);
    if (!state || state.pendingHunterIds.length === 0) return;

    const hunterId = state.pendingHunterIds[0];
    const players = await getRoomPlayers(ctx.db, room._id);
    const meRow = players.find((p) => p.sessionId === args.sessionId);
    const isHunter = meRow?.playerEngineId === hunterId;
    const isHost = room.hostSessionId === args.sessionId;

    if (!isHunter && !isHost) {
      throw new ConvexError('Hanya Pemburu yang gugur yang dapat menembak.');
    }

    const res = resolveHunterShot(state, hunterId, args.targetPlayerId);
    const nextHunter = res.pendingHunterId
      ? res.nextState.players.find((p) => p.id === res.pendingHunterId) ?? null
      : null;

    const patch: Record<string, unknown> = {
      gameStateJson: JSON.stringify(res.nextState),
      lastActivityAt: Date.now(),
    };

    if (room.status === 'morning' && room.publicMorningSummary) {
      const prev = room.publicMorningSummary as OnlineMorningPublic;
      patch.publicMorningSummary = {
        ...prev,
        deaths: [...prev.deaths, ...res.deaths],
        pendingHunterPlayerId: nextHunter?.id ?? null,
        pendingHunterName: nextHunter?.name ?? null,
      };
      // Once all morning hunter shots finish (and nobody won yet), start the full discussion timer
      if (!nextHunter && !res.nextState.winner) {
        const discussionSeconds = Number(room.discussionSeconds) || 60;
        patch.phaseEndsAt = Date.now() + discussionSeconds * 1000;
      } else {
        patch.phaseEndsAt = undefined;
      }
    }

    if (room.status === 'vote_result' && room.publicVoteSummary) {
      const prev = room.publicVoteSummary as OnlineVotePublic;
      patch.publicVoteSummary = {
        ...prev,
        deaths: [...prev.deaths, ...res.deaths],
        pendingHunterPlayerId: nextHunter?.id ?? null,
        pendingHunterName: nextHunter?.name ?? null,
      };
    }

    await ctx.db.patch(room._id, patch);
  },
});

export const startVoting = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'morning') return;

    const state = parseGameState(room);
    if (!state) return;
    if (state.pendingHunterIds.length > 0) {
      throw new ConvexError('Tunggu Pemburu melepaskan tembakan terakhirnya.');
    }

    if (state.winner) {
      if (room.hostSessionId !== args.sessionId) {
        throw new ConvexError('Menunggu host membuka layar pemenang.');
      }
      await ctx.db.patch(room._id, {
        status: 'ended',
        phaseEndsAt: undefined,
        lastActivityAt: Date.now(),
      });
      return;
    }

    // Anti-skip: discussion timer must finish before voting opens!
    const timerExpired = room.phaseEndsAt ? Date.now() >= Number(room.phaseEndsAt) : true;
    if (!timerExpired) {
      throw new ConvexError('Waktu diskusi masih berjalan. Tunggu sampai timer diskusi selesai!');
    }

    const now = Date.now();
    const votingSeconds = Number(room.votingSeconds) || 45;
    await ctx.db.patch(room._id, {
      status: 'voting',
      publicVoteSummary: undefined,
      tieBreakData: undefined,
      phaseEndsAt: now + votingSeconds * 1000,
      lastActivityAt: now,
    });
  },
});

export const submitVote = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
    targetPlayerId: v.optional(v.string()), // undefined = abstain
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'voting') return;

    const state = parseGameState(room);
    if (!state) return;

    const players = await getRoomPlayers(ctx.db, room._id);
    const meRow = players.find((p) => p.sessionId === args.sessionId);
    if (!meRow || !meRow.playerEngineId) return;

    const voter = state.players.find((p) => p.id === meRow.playerEngineId);
    if (!voter || !voter.alive) return;
    if (args.targetPlayerId && args.targetPlayerId === voter.id) {
      throw new ConvexError('Tidak dapat memilih diri sendiri.');
    }

    const now = Date.now();
    const existing = await ctx.db
      .query('voteBallots')
      .withIndex('by_room_round_session', (q) =>
        q.eq('roomId', room._id).eq('round', state.round).eq('sessionId', args.sessionId)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        targetPlayerId: args.targetPlayerId,
        submittedAt: now,
      });
    } else {
      await ctx.db.insert('voteBallots', {
        roomId: room._id,
        round: state.round,
        sessionId: args.sessionId,
        targetPlayerId: args.targetPlayerId,
        submittedAt: now,
      });
    }

    await ctx.db.patch(meRow._id, { lastSeenAt: now });
    await ctx.db.patch(room._id, { lastActivityAt: now });

    // Auto-tally once ALL alive players have voted
    const allBallots = await ctx.db
      .query('voteBallots')
      .withIndex('by_room_round', (q) => q.eq('roomId', room._id).eq('round', state.round))
      .collect();
    const votedSessions = new Set(allBallots.map((b) => String(b.sessionId)));

    const aliveSessionIds = players
      .filter((rp) => {
        if (!rp.playerEngineId) return false;
        return state.players.some((p) => p.id === rp.playerEngineId && p.alive);
      })
      .map((rp) => String(rp.sessionId));

    if (
      aliveSessionIds.length > 0 &&
      aliveSessionIds.every((sid) => votedSessions.has(sid))
    ) {
      await finalizeVoting(ctx.db, room);
    }
  },
});

export const resolveVotePhase = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'voting') return;

    // Anti-skip: nobody (including host) can cut off voting early before timer expires!
    const timerExpired = room.phaseEndsAt ? Date.now() >= Number(room.phaseEndsAt) : true;
    if (!timerExpired) {
      throw new ConvexError('Waktu voting masih berjalan. Tunggu sampai semua warga memilih atau timer habis.');
    }

    await finalizeVoting(ctx.db, room);
  },
});

export const submitKepalaDesaTieBreak = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
    chosenPlayerId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'tiebreak') return;

    const state = parseGameState(room);
    const tieData = room.tieBreakData as OnlineTieBreakPublic | undefined;
    if (!state || !tieData) return;

    const players = await getRoomPlayers(ctx.db, room._id);
    const meRow = players.find((p) => p.sessionId === args.sessionId);
    const isKepalaDesa = meRow?.playerEngineId === tieData.kepalaDesaPlayerId;
    const timerExpired = room.phaseEndsAt ? Date.now() >= Number(room.phaseEndsAt) : false;

    if (!isKepalaDesa && !timerExpired) {
      throw new ConvexError('Hanya Kepala Desa yang dapat menentukan hasil seri ini.');
    }

    const tiedIds = tieData.tiedCandidates.map((c) => c.playerId);
    const finalPick = isKepalaDesa ? args.chosenPlayerId ?? null : null;
    const res = resolveKepalaDesaTieBreak(state, finalPick, tiedIds);

    const executed = res.executedPlayerId
      ? res.nextState.players.find((p) => p.id === res.executedPlayerId) ?? null
      : null;
    const pendingHunter = res.pendingHunterId
      ? res.nextState.players.find((p) => p.id === res.pendingHunterId) ?? null
      : null;

    const summary: OnlineVotePublic = {
      round: state.round,
      executedPlayerId: executed?.id ?? null,
      executedName: executed?.name ?? null,
      executedRole: executed?.role ?? null,
      executedTeam: executed?.team ?? null,
      isTie: res.isTie,
      decidedByKepalaDesa: res.decidedByKepalaDesa,
      deaths: res.deaths,
      leaderboard: tieData.leaderboard,
      abstainCount: tieData.abstainCount,
      totalVoters: tieData.totalVoters,
      pendingHunterPlayerId: pendingHunter?.id ?? null,
      pendingHunterName: pendingHunter?.name ?? null,
    };

    await ctx.db.patch(room._id, {
      status: 'vote_result',
      gameStateJson: JSON.stringify(res.nextState),
      publicVoteSummary: summary,
      tieBreakData: undefined,
      phaseEndsAt: undefined,
      lastActivityAt: Date.now(),
    });
  },
});

export const startNextNight = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room || room.status !== 'vote_result') return;
    if (room.hostSessionId !== args.sessionId) {
      throw new ConvexError('Hanya host yang dapat melanjutkan ke malam berikutnya.');
    }

    const state = parseGameState(room);
    if (!state) return;
    if (state.pendingHunterIds.length > 0) {
      throw new ConvexError('Tunggu Pemburu melepaskan tembakan terakhirnya.');
    }

    if (state.winner) {
      await ctx.db.patch(room._id, {
        status: 'ended',
        phaseEndsAt: undefined,
        lastActivityAt: Date.now(),
      });
      return;
    }

    const nextState = advanceToNextNight(state);
    const now = Date.now();
    const nightSeconds = Number(room.nightActionSeconds) || 45;

    await ctx.db.patch(room._id, {
      status: 'night',
      round: nextState.round,
      gameStateJson: JSON.stringify(nextState),
      publicMorningSummary: undefined,
      publicVoteSummary: undefined,
      phaseEndsAt: now + nightSeconds * 1000,
      lastActivityAt: now,
    });
  },
});

export const restartLobby = mutation({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room) return;
    if (room.hostSessionId !== args.sessionId) {
      throw new ConvexError('Hanya host yang dapat mengulang permainan.');
    }

    const players = await getRoomPlayers(ctx.db, room._id);
    for (const p of players) {
      await ctx.db.patch(p._id, {
        ready: p.sessionId === room.hostSessionId,
        pickedCard: false,
        pickedCardSlot: undefined,
        assignedRole: undefined,
        playerEngineId: undefined,
      });
    }

    // Clear old night submissions & vote ballots for cleanliness
    for (let r = 1; r <= Number(room.round) + 1; r++) {
      const subs = await ctx.db
        .query('nightSubmissions')
        .withIndex('by_room_round', (q) => q.eq('roomId', room._id).eq('round', r))
        .collect();
      for (const s of subs) await ctx.db.delete(s._id);

      const bals = await ctx.db
        .query('voteBallots')
        .withIndex('by_room_round', (q) => q.eq('roomId', room._id).eq('round', r))
        .collect();
      for (const b of bals) await ctx.db.delete(b._id);

      const wmsgs = await ctx.db
        .query('wolfMessages')
        .withIndex('by_room_round', (q) => q.eq('roomId', room._id).eq('round', r))
        .collect();
      for (const m of wmsgs) await ctx.db.delete(m._id);
    }

    const count = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, players.length));
    await ctx.db.patch(room._id, {
      status: 'lobby',
      round: 1,
      composition: clampCompositionToPlayerCount(room.composition as RoleComposition, count),
      remainingDeck: [],
      gameStateJson: undefined,
      publicMorningSummary: undefined,
      publicVoteSummary: undefined,
      tieBreakData: undefined,
      phaseEndsAt: undefined,
      lastActivityAt: Date.now(),
    });
  },
});

export const cleanupExpiredRooms = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - ROOM_EXPIRE_MS;
    const rooms = await ctx.db.query('rooms').collect();
    let deleted = 0;

    for (const room of rooms) {
      if (Number(room.lastActivityAt) >= cutoff) continue;

      const players = await getRoomPlayers(ctx.db, room._id);
      for (const p of players) await ctx.db.delete(p._id);

      for (let r = 1; r <= Math.max(1, Number(room.round) + 1); r++) {
        const subs = await ctx.db
          .query('nightSubmissions')
          .withIndex('by_room_round', (q) => q.eq('roomId', room._id).eq('round', r))
          .collect();
        for (const s of subs) await ctx.db.delete(s._id);

        const bals = await ctx.db
          .query('voteBallots')
          .withIndex('by_room_round', (q) => q.eq('roomId', room._id).eq('round', r))
          .collect();
        for (const b of bals) await ctx.db.delete(b._id);

        const wmsgs = await ctx.db
          .query('wolfMessages')
          .withIndex('by_room_round', (q) => q.eq('roomId', room._id).eq('round', r))
          .collect();
        for (const m of wmsgs) await ctx.db.delete(m._id);
      }

      await ctx.db.delete(room._id);
      deleted += 1;
    }

    return deleted;
  },
});

/* ============================================================================
 * SANITIZED REALTIME QUERY (ZERO ROLE LEAKAGE!)
 * ========================================================================== */

export const getRoomView = query({
  args: {
    code: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args): Promise<OnlineRoomView | null> => {
    const room = await getRoomByCode(ctx.db, args.code);
    if (!room) return null;

    const now = Date.now();
    const roomPlayers = await getRoomPlayers(ctx.db, room._id);
    const state = parseGameState(room);
    const status = room.status as OnlineRoomStatus;

    const roundSubs =
      status === 'night'
        ? await ctx.db
            .query('nightSubmissions')
            .withIndex('by_room_round', (q) =>
              q.eq('roomId', room._id).eq('round', room.round)
            )
            .collect()
        : [];

    const roundBallots =
      status === 'voting'
        ? await ctx.db
            .query('voteBallots')
            .withIndex('by_room_round', (q) =>
              q.eq('roomId', room._id).eq('round', room.round)
            )
            .collect()
        : [];

    const votedSet = new Set(roundBallots.map((b) => String(b.sessionId)));

    const hideDeadRoles = Boolean(room.hideDeadRoles);

    // Public player list — NEVER leaks exact secret roles mid-game!
    // Dead players reveal ONLY their faction (revealedTeam) unless hideDeadRoles hides faction too.
    const publicPlayers: OnlinePlayerPublic[] = roomPlayers.map((rp) => {
      const enginePlayer = state?.players.find((p) => p.id === rp.playerEngineId) ?? null;
      const alive = enginePlayer ? enginePlayer.alive : true;
      const isExactRoleRevealed =
        status === 'ended' ||
        (enginePlayer !== null && ROLES[enginePlayer.role].publicFromStart === true);
      const isTeamRevealed =
        isExactRoleRevealed ||
        (enginePlayer !== null && !enginePlayer.alive && !hideDeadRoles);

      return {
        sessionId: String(rp.sessionId),
        playerId: enginePlayer?.id ?? null,
        name: String(rp.name),
        isHost: rp.sessionId === room.hostSessionId,
        ready: Boolean(rp.ready),
        pickedCard: Boolean(rp.pickedCard),
        connected: now - Number(rp.lastSeenAt) < DISCONNECT_THRESHOLD_MS,
        alive,
        revealedRole: isExactRoleRevealed && enginePlayer ? enginePlayer.role : null,
        revealedTeam: isTeamRevealed && enginePlayer ? enginePlayer.team : null,
        originalRole:
          status === 'ended' && enginePlayer ? enginePlayer.originalRole : null,
        diedOnRound: enginePlayer?.diedOnRound ?? null,
        hasVoted: votedSet.has(String(rp.sessionId)),
      };
    });

    // Night progress counts (aggregate numbers only — NEVER leaks which role acted!)
    let expectedNightActors = 0;
    if (status === 'night' && state) {
      expectedNightActors = roomPlayers.filter((rp) => {
        const pl = state.players.find((p) => p.id === rp.playerEngineId);
        return Boolean(pl && pl.alive && getNightActionKindForPlayer(state, pl) !== 'none');
      }).length;
    }

    // Build STRICTLY PRIVATE `me` object for caller sessionId
    const myRow = roomPlayers.find((rp) => rp.sessionId === args.sessionId) ?? null;
    let me: OnlinePrivateMe | null = null;

    if (myRow) {
      const myEnginePlayer = state?.players.find((p) => p.id === myRow.playerEngineId) ?? null;
      const myRole =
        myEnginePlayer?.role ?? ((myRow.assignedRole as RoleId | undefined) ?? null);
      const mySub = roundSubs.find((s) => s.sessionId === args.sessionId) ?? null;
      const myBallot = roundBallots.find((b) => b.sessionId === args.sessionId) ?? null;

      // Teammate visibility strictly gated by caller's role
      const canSeeWolves = Boolean(
        state && myRole && (isWolfPackRole(myRole) || myRole === 'antek')
      );
      const wolfTeammates =
        canSeeWolves && state
          ? state.players
              .filter((p) => isWolfPackRole(p.role))
              .map((p) => ({
                playerId: p.id,
                name: p.name,
                role: p.role,
                alive: p.alive,
              }))
          : [];

      const tukangTeammates =
        state && myRole === 'tukang'
          ? state.players
              .filter((p) => p.role === 'tukang')
              .map((p) => ({ playerId: p.id, name: p.name, alive: p.alive }))
          : [];

      // Lover name (ONLY visible to the two paired lovers)
      let loverName: string | null = null;
      if (state?.lovers && myEnginePlayer && state.lovers.includes(myEnginePlayer.id)) {
        const otherId =
          state.lovers[0] === myEnginePlayer.id ? state.lovers[1] : state.lovers[0];
        loverName = state.players.find((p) => p.id === otherId)?.name ?? null;
      }

      const nightRoleActionKind =
        status === 'night' && state && myEnginePlayer
          ? getNightActionKindForPlayer(state, myEnginePlayer)
          : 'none';

      // Peramal private inspection result (persists through Morning/Voting of the same round so
      // Peramal never misses the exact role even if they locked their action last at night!)
      let peramalResult: OnlinePrivateMe['peramalResult'] = null;
      if (
        state &&
        myRole === 'peramal' &&
        (status === 'night' ||
          status === 'morning' ||
          status === 'voting' ||
          status === 'tiebreak' ||
          status === 'vote_result')
      ) {
        const peramalSub =
          status === 'night'
            ? mySub
            : await ctx.db
                .query('nightSubmissions')
                .withIndex('by_room_round_session', (q) =>
                  q
                    .eq('roomId', room._id)
                    .eq('round', state.round)
                    .eq('sessionId', args.sessionId)
                )
                .first();
        const tid = (peramalSub?.payload as OnlineNightPayload | undefined)?.targetIds?.[0];
        if (tid) {
          const target = state.players.find((p) => p.id === tid);
          if (target) {
            peramalResult = {
              targetName: target.name,
              role: target.role,
              team: target.team,
              isWolf: inspectAsPeramal(state, tid),
            };
          }
        }
      }

      // Wolf pack live vote consensus & private wolf chat (STRICTLY wolf-only!)
      const isCallerWolf = Boolean(myRole && isWolfPackRole(myRole));
      const wolfConsensus =
        status === 'night' && state && isCallerWolf
          ? computeWolfConsensusTargets(state, roundSubs)
          : null;

      let wolfChat: OnlineWolfChatMessage[] = [];
      if (status === 'night' && state && isCallerWolf) {
        const rawMsgs = await ctx.db
          .query('wolfMessages')
          .withIndex('by_room_round', (q) =>
            q.eq('roomId', room._id).eq('round', state.round)
          )
          .collect();
        wolfChat = rawMsgs
          .sort((a, b) => Number(a.createdAt) - Number(b.createdAt))
          .slice(-40)
          .map((m) => ({
            id: String(m._id),
            senderName: String(m.senderName),
            text: String(m.text),
            createdAt: Number(m.createdAt),
            isMine: m.senderSessionId === args.sessionId,
          }));
      }

      const mySubPayload = (mySub?.payload ?? {}) as OnlineNightPayload;
      const myHasLockedAction = Boolean(mySub && mySubPayload.locked !== false);

      // Penyihir threatened victims (ONLY visible to Penyihir once wolves pick!)
      let witchThreatenedVictims: Array<{ playerId: string; name: string }> = [];
      if (status === 'night' && state && myRole === 'penyihir') {
        const provisionalActions = buildNightActionsFromSubmissions(
          state,
          roomPlayers,
          roundSubs
        );
        const unprotected = getUnprotectedWolfVictims(state, provisionalActions);
        witchThreatenedVictims = unprotected
          .map((id) => state.players.find((p) => p.id === id))
          .filter((p): p is Player => Boolean(p))
          .map((p) => ({ playerId: p.id, name: p.name }));
      }

      const mustShootAsHunter = Boolean(
        state &&
          myEnginePlayer &&
          (status === 'morning' || status === 'vote_result') &&
          state.pendingHunterIds[0] === myEnginePlayer.id
      );

      const tieData = (room.tieBreakData as OnlineTieBreakPublic | undefined) ?? null;
      const mustDecideTieBreak = Boolean(
        status === 'tiebreak' &&
          tieData &&
          myEnginePlayer &&
          myEnginePlayer.alive &&
          myEnginePlayer.id === tieData.kepalaDesaPlayerId
      );

      me = {
        sessionId: args.sessionId,
        playerId: myEnginePlayer?.id ?? null,
        name: String(myRow.name),
        isHost: myRow.sessionId === room.hostSessionId,
        ready: Boolean(myRow.ready),
        pickedCard: Boolean(myRow.pickedCard),
        alive: myEnginePlayer ? myEnginePlayer.alive : true,
        role: myRole,
        originalRole: myEnginePlayer?.originalRole ?? myRole,
        team: myRole ? ROLES[myRole].team : null,
        enchanted: myEnginePlayer?.enchanted ?? false,
        convertedToWolf: Boolean(myEnginePlayer?.convertedToWolf),
        loverName,
        wolfTeammates,
        tukangTeammates,
        canActTonight: nightRoleActionKind !== 'none',
        hasActedTonight: myHasLockedAction,
        nightRoleActionKind,
        lastDoctorTargetId:
          myRole === 'dokter' && state ? state.lastDoctorTargetId : null,
        wolfRequiredTargets:
          myRole && isWolfPackRole(myRole) && state ? getWerewolfTargetCount(state) : 1,
        canAlfaConvert: Boolean(
          myRole === 'serigala_alfa' &&
            state &&
            !state.alfaUsedConvert &&
            getWerewolfTargetCount(state) === 1
        ),
        wolfPackVotes: wolfConsensus?.wolfVotes ?? [],
        wolfChat,
        myWolfDraftTargets: isCallerWolf ? mySubPayload.targetIds ?? [] : [],
        myWolfDraftAlfaConvert: isCallerWolf ? Boolean(mySubPayload.alfaConvert) : false,
        peramalResult,
        witchHealUsed: myRole === 'penyihir' && state ? state.witchHealUsed : false,
        witchPoisonUsed: myRole === 'penyihir' && state ? state.witchPoisonUsed : false,
        witchThreatenedVictims,
        hasVoted: Boolean(myBallot),
        myVoteTargetId: myBallot
          ? myBallot.targetPlayerId
            ? String(myBallot.targetPlayerId)
            : 'abstain'
          : null,
        mustShootAsHunter,
        mustDecideTieBreak,
      };
    }

    const hostRow = roomPlayers.find((p) => p.sessionId === room.hostSessionId);
    const hostDisconnected = Boolean(
      hostRow && now - Number(hostRow.lastSeenAt) > DISCONNECT_THRESHOLD_MS
    );

    const aliveCount = state ? getAlivePlayers(state).length : roomPlayers.length;
    const lockedNightCount = roundSubs.filter(
      (s) => (s.payload as OnlineNightPayload | undefined)?.locked !== false
    ).length;

    const takenCardSlots: OnlineTakenCardSlot[] = roomPlayers
      .filter((rp) => rp.pickedCard && typeof rp.pickedCardSlot === 'number')
      .map((rp) => ({
        slotIndex: Number(rp.pickedCardSlot),
        takerName: String(rp.name),
        isMine: rp.sessionId === args.sessionId,
      }));

    const rawVoteSummary = (room.publicVoteSummary as OnlineVotePublic | null) ?? null;
    const derivedExecutedTeam =
      rawVoteSummary?.executedTeam ??
      (rawVoteSummary?.executedRole ? ROLES[rawVoteSummary.executedRole].team : null);
    const sanitizedVoteSummary: OnlineVotePublic | null = rawVoteSummary
      ? status === 'ended'
        ? { ...rawVoteSummary, executedTeam: derivedExecutedTeam }
        : {
            ...rawVoteSummary,
            // Mid-game: NEVER reveal exact secret role of executed player — show ONLY faction!
            executedRole: null,
            executedTeam: hideDeadRoles ? null : derivedExecutedTeam,
          }
      : null;

    return {
      code: String(room.code),
      status,
      round: Number(room.round),
      composition: room.composition as RoleComposition,
      voiceMode: room.voiceMode as OnlineVoiceMode,
      hideDeadRoles,
      discussionSeconds: Number(room.discussionSeconds) || 60,
      nightActionSeconds: Number(room.nightActionSeconds) || 45,
      votingSeconds: Number(room.votingSeconds) || 45,
      tieBreakSeconds: Number(room.tieBreakSeconds) || 30,
      phaseEndsAt: room.phaseEndsAt ? Number(room.phaseEndsAt) : null,
      serverNow: now,
      hostDisconnected,
      players: publicPlayers,
      pickedCount: roomPlayers.filter((p) => Boolean(p.pickedCard)).length,
      remainingCardsCount: (room.remainingDeck as string[]).length,
      takenCardSlots,
      nightProgress: {
        submittedCount: lockedNightCount,
        expectedCount: expectedNightActors,
      },
      voteProgress: {
        votedCount: roundBallots.length,
        totalAlive: aliveCount,
      },
      morningSummary: (room.publicMorningSummary as OnlineMorningPublic | null) ?? null,
      tieBreakSummary:
        status === 'tiebreak'
          ? ((room.tieBreakData as OnlineTieBreakPublic | null) ?? null)
          : null,
      voteSummary: sanitizedVoteSummary,
      winner: state?.winner ?? null,
      history: status === 'ended' && state ? state.history : [],
      loversRevealed: status === 'ended' && state ? state.lovers : null,
      me,
    };
  },
});
