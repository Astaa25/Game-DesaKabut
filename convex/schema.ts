import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  rooms: defineTable({
    code: v.string(),
    hostSessionId: v.string(),
    status: v.union(
      v.literal('lobby'),
      v.literal('picking'),
      v.literal('night'),
      v.literal('morning'),
      v.literal('voting'),
      v.literal('tiebreak'),
      v.literal('vote_result'),
      v.literal('ended')
    ),
    round: v.number(),
    composition: v.any(),
    voiceMode: v.union(
      v.literal('all'),
      v.literal('host_only'),
      v.literal('off')
    ),
    hideDeadRoles: v.optional(v.boolean()),
    discussionSeconds: v.number(),
    nightActionSeconds: v.number(),
    votingSeconds: v.number(),
    tieBreakSeconds: v.optional(v.number()),
    phaseEndsAt: v.optional(v.number()),
    // Private server-only fields (never sent raw to clients!)
    remainingDeck: v.array(v.string()),
    gameStateJson: v.optional(v.string()),
    // Sanitized public summaries
    publicMorningSummary: v.optional(v.any()),
    publicVoteSummary: v.optional(v.any()),
    tieBreakData: v.optional(v.any()),
    lastActivityAt: v.number(),
  }).index('by_code', ['code']),

  roomPlayers: defineTable({
    roomId: v.id('rooms'),
    sessionId: v.string(),
    name: v.string(),
    ready: v.boolean(),
    pickedCard: v.boolean(),
    pickedCardSlot: v.optional(v.number()),
    assignedRole: v.optional(v.string()), // Private server-only during picking
    playerEngineId: v.optional(v.string()), // Maps to p_1, p_2... in GameState
    lastSeenAt: v.number(),
    joinedAt: v.number(),
  })
    .index('by_room', ['roomId'])
    .index('by_room_session', ['roomId', 'sessionId']),

  nightSubmissions: defineTable({
    roomId: v.id('rooms'),
    round: v.number(),
    sessionId: v.string(),
    role: v.string(),
    payload: v.any(),
    submittedAt: v.number(),
  })
    .index('by_room_round', ['roomId', 'round'])
    .index('by_room_round_session', ['roomId', 'round', 'sessionId']),

  voteBallots: defineTable({
    roomId: v.id('rooms'),
    round: v.number(),
    sessionId: v.string(),
    targetPlayerId: v.optional(v.string()), // undefined = abstain
    submittedAt: v.number(),
  })
    .index('by_room_round', ['roomId', 'round'])
    .index('by_room_round_session', ['roomId', 'round', 'sessionId']),

  wolfMessages: defineTable({
    roomId: v.id('rooms'),
    round: v.number(),
    senderSessionId: v.string(),
    senderName: v.string(),
    text: v.string(),
    createdAt: v.number(),
  }).index('by_room_round', ['roomId', 'round']),
});

