import { isWolfPackRole, ROLES } from './roles';
import type {
  DeathCause,
  DeathRecord,
  GameState,
  NightActions,
  NightEventLog,
  NightResolutionResult,
  NightStepId,
  Player,
  RoleId,
  VoteResolutionResult,
  WinnerInfo,
} from './types';

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function createInitialGameState(
  playerNames: string[],
  assignedRoles: RoleId[]
): GameState {
  if (playerNames.length !== assignedRoles.length) {
    throw new Error('Jumlah nama pemain harus sama dengan jumlah kartu peran.');
  }

  const players: Player[] = playerNames.map((name, idx) => {
    const role = assignedRoles[idx];
    return {
      id: `p_${idx + 1}`,
      name: name.trim(),
      role,
      originalRole: role,
      team: ROLES[role].team,
      alive: true,
      enchanted: false,
    };
  });

  return {
    round: 1,
    players,
    lovers: null,
    wildChildIdolId: null,
    copycatTargetId: null,
    lastDoctorTargetId: null,
    alfaUsedConvert: false,
    witchHealUsed: false,
    witchPoisonUsed: false,
    wolfDoubleKillTonight: false,
    wolfDoubleKillNextNight: false,
    pendingHunterIds: [],
    winner: null,
    history: [],
  };
}

export function getAlivePlayers(state: GameState): Player[] {
  return state.players.filter((p) => p.alive);
}

export function getPlayerById(state: GameState, id: string | undefined): Player | undefined {
  if (!id) return undefined;
  return state.players.find((p) => p.id === id);
}

export function getAliveWolves(state: GameState): Player[] {
  return state.players.filter((p) => p.alive && isWolfPackRole(p.role));
}

export function getWerewolfTargetCount(state: GameState): number {
  return state.wolfDoubleKillTonight ? 2 : 1;
}

/**
 * Returns the ordered active night steps for the current round per PRD 7.3.
 * Dead roles are skipped automatically.
 */
export function getActiveNightSteps(state: GameState): NightStepId[] {
  const alive = getAlivePlayers(state);
  const hasAlive = (role: RoleId) => alive.some((p) => p.role === role);
  const steps: NightStepId[] = [];

  if (state.round === 1) {
    if (hasAlive('peniru')) steps.push('peniru');
    if (hasAlive('cupid')) steps.push('cupid');
    if (hasAlive('anak_liar')) steps.push('anak_liar');
    if (alive.filter((p) => p.role === 'tukang').length >= 2) steps.push('tukang');
    if (hasAlive('antek')) steps.push('antek');
  }

  if (hasAlive('peramal')) steps.push('peramal');
  if (hasAlive('dokter')) steps.push('dokter');
  if (hasAlive('pengawal')) steps.push('pengawal');
  if (getAliveWolves(state).length > 0) steps.push('werewolf_pack');
  if (state.round % 2 === 0 && hasAlive('serigala_putih')) steps.push('serigala_putih');
  if (hasAlive('pembunuh_berantai')) steps.push('pembunuh_berantai');
  if (hasAlive('penyihir') && (!state.witchHealUsed || !state.witchPoisonUsed)) {
    steps.push('penyihir');
  }
  if (hasAlive('peniup_seruling')) steps.push('peniup_seruling');

  return steps;
}

/**
 * Inspects a player as Peramal — reveals their exact current RoleId.
 */
export function inspectRoleAsPeramal(state: GameState, targetId: string): RoleId | null {
  const target = getPlayerById(state, targetId);
  if (!target) return null;
  return target.role;
}

/**
 * Helper to check if inspected player belongs to the werewolf pack.
 */
export function inspectAsPeramal(state: GameState, targetId: string): boolean {
  const target = getPlayerById(state, targetId);
  if (!target) return false;
  return isWolfPackRole(target.role);
}

/**
 * Computes which player(s) are currently doomed to die from werewolf attack
 * before Penyihir makes their choice (accounting for Doctor & Pengawal so heal does not stack per PRD 7.2).
 */
export function getUnprotectedWolfVictims(state: GameState, actions: NightActions): string[] {
  if (actions.alfaConvert) return [];
  const targets = actions.werewolfTargetIds ?? [];
  const alivePengawal = state.players.find((p) => p.alive && p.role === 'pengawal');

  return targets.filter((tid) => {
    const target = getPlayerById(state, tid);
    if (!target || !target.alive) return false;
    if (actions.dokterTargetId === tid) return false;
    if (alivePengawal && actions.pengawalTargetId === tid) return false;
    return true;
  });
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    players: state.players.map((p) => ({ ...p })),
    lovers: state.lovers ? [...state.lovers] as [string, string] : null,
    pendingHunterIds: [...state.pendingHunterIds],
    history: [...state.history],
  };
}

function getDeathCauseLabel(cause: DeathCause): string {
  switch (cause) {
    case 'werewolf':
      return 'diterkam di kegelapan malam';
    case 'serigala_putih':
      return 'tercabik oleh sesama serigala';
    case 'pembunuh_berantai':
      return 'menjadi korban Pembunuh Berantai';
    case 'racun_penyihir':
      return 'tewas terkena racun Penyihir';
    case 'pengawal_korban':
      return 'gugur mengorbankan diri sebagai Pengawal';
    case 'voting':
      return 'dieksekusi oleh keputusan warga';
    case 'pemburu':
      return 'terkena tembakan terakhir Pemburu';
    case 'patah_hati':
      return 'ikut menyusul kekasihnya';
  }
}

/**
 * Applies a set of deaths and resolves ALL automatic chain triggers (Lovers, Anak Serigala,
 * Anak Liar, Peniru) iteratively until no new automatic trigger fires.
 * Pemburu deaths are queued into state.pendingHunterIds so the UI lets the Pemburu shoot.
 */
function applyDeathsAndChainTriggers(
  state: GameState,
  initialDeaths: DeathRecord[],
  events: NightEventLog[]
): DeathRecord[] {
  const appliedDeaths: DeathRecord[] = [];
  const queue: DeathRecord[] = [...initialDeaths];

  while (queue.length > 0) {
    const next = queue.shift()!;
    const player = state.players.find((p) => p.id === next.playerId);
    if (!player || !player.alive) continue;

    player.alive = false;
    player.deathCause = next.cause;
    player.diedOnRound = state.round;
    appliedDeaths.push(next);

    events.push({
      type: 'death',
      playerId: player.id,
      message: `${player.name} (${ROLES[player.role].name}) ${getDeathCauseLabel(next.cause)}.`,
    });

    // Trigger 1: Pemburu queues a manual shot
    if (player.role === 'pemburu' && !state.pendingHunterIds.includes(player.id)) {
      state.pendingHunterIds.push(player.id);
    }

    // Trigger 2: Anak Serigala triggers double kill next night
    if (player.role === 'anak_serigala') {
      state.wolfDoubleKillNextNight = true;
      events.push({
        type: 'info',
        playerId: player.id,
        message: 'Anak Serigala gugur! Kawanan Werewolf akan memburu dua korban pada malam berikutnya.',
      });
    }

    // Trigger 3: Cupid Lovers heartbreak
    if (state.lovers && state.lovers.includes(player.id)) {
      const otherId = state.lovers[0] === player.id ? state.lovers[1] : state.lovers[0];
      const other = state.players.find((p) => p.id === otherId);
      if (other && other.alive) {
        queue.push({ playerId: other.id, cause: 'patah_hati' });
      }
    }

    // Trigger 4: Anak Liar's idol died -> transforms into Werewolf
    if (state.wildChildIdolId === player.id) {
      const wildChild = state.players.find((p) => p.alive && p.role === 'anak_liar');
      if (wildChild) {
        wildChild.role = 'werewolf';
        wildChild.team = 'werewolf';
        wildChild.convertedToWolf = true;
        events.push({
          type: 'transformed',
          playerId: wildChild.id,
          message: `Panutan telah gugur — Anak Liar berubah menjadi Werewolf!`,
        });
      }
    }

    // Trigger 5: Peniru's copied target died -> takes over target's role
    if (state.copycatTargetId === player.id) {
      const peniru = state.players.find((p) => p.alive && p.role === 'peniru');
      if (peniru) {
        peniru.role = player.role;
        peniru.team = ROLES[player.role].team;
        if (isWolfPackRole(player.role)) {
          peniru.convertedToWolf = true;
        }
        events.push({
          type: 'transformed',
          playerId: peniru.id,
          message: `Peniru mengambil alih peran ${ROLES[player.role].name}!`,
        });
      }
    }
  }

  return appliedDeaths;
}

/**
 * Checks all win conditions per PRD 7.2 & 7.5.
 */
export function checkWinCondition(state: GameState): WinnerInfo | null {
  const alive = getAlivePlayers(state);

  // 1. Cross-team Lovers (Cupid): win if they are the exact last 2 alive
  if (state.lovers && alive.length === 2) {
    const [aId, bId] = state.lovers;
    const pA = alive.find((p) => p.id === aId);
    const pB = alive.find((p) => p.id === bId);
    if (pA && pB && pA.team !== pB.team) {
      return {
        winner: 'kekasih',
        title: 'Sepasang Kekasih Menang!',
        subtitle: `${pA.name} dan ${pB.name} bertahan hingga akhir menentang seluruh desa.`,
        winningPlayerIds: [pA.id, pB.id],
      };
    }
  }

  // 2. Solo neutral survivors (Pembunuh Berantai / Serigala Putih)
  if (alive.length === 1) {
    const sole = alive[0];
    if (sole.role === 'pembunuh_berantai') {
      return {
        winner: 'pembunuh_berantai',
        title: 'Pembunuh Berantai Menang!',
        subtitle: `${sole.name} adalah satu-satunya yang tersisa di Desa Kabut.`,
        winningPlayerIds: [sole.id],
      };
    }
    if (sole.role === 'serigala_putih') {
      return {
        winner: 'serigala_putih',
        title: 'Serigala Putih Menang!',
        subtitle: `${sole.name} mengkhianati kawanan dan menguasai Desa Kabut sendirian.`,
        winningPlayerIds: [sole.id],
      };
    }
  }

  // 3. Peniup Seruling: alive and all other alive players are enchanted
  const piper = alive.find((p) => p.role === 'peniup_seruling');
  if (piper) {
    const others = alive.filter((p) => p.id !== piper.id);
    if (others.length > 0 && others.every((p) => p.enchanted)) {
      return {
        winner: 'peniup_seruling',
        title: 'Peniup Seruling Menang!',
        subtitle: `Seluruh warga yang tersisa telah terpesona oleh alunan seruling ${piper.name}.`,
        winningPlayerIds: [piper.id],
      };
    }
  }

  const aliveWolves = alive.filter((p) => isWolfPackRole(p.role));
  const aliveSerialKiller = alive.some((p) => p.role === 'pembunuh_berantai');
  const alivePiper = Boolean(piper);

  // 4. Tim Warga: all wolves and active neutral threats eliminated
  if (aliveWolves.length === 0 && !aliveSerialKiller && !alivePiper) {
    return {
      winner: 'warga',
      title: 'Tim Warga Menang!',
      subtitle: 'Kabut mulai menyingkir. Semua pemangsa dan ancaman telah disingkirkan dari desa.',
      winningPlayerIds: state.players
        .filter((p) => p.team === 'warga')
        .map((p) => p.id),
    };
  }

  // 5. Tim Werewolf: werewolf count (including Antek) >= non-werewolf count
  // (Only if Pembunuh Berantai is not still competing at parity, or when wolves strictly dominate)
  const aliveWolfSide = alive.filter(
    (p) => (isWolfPackRole(p.role) && p.role !== 'serigala_putih') || p.role === 'antek'
  );
  // Note: Serigala Putih counts with wolves for village parity while alive unless solo
  const totalWolfSideForParity = alive.filter(
    (p) => isWolfPackRole(p.role) || p.role === 'antek'
  );
  const nonWolfCount = alive.length - totalWolfSideForParity.length;

  if (
    totalWolfSideForParity.length > 0 &&
    !aliveSerialKiller &&
    totalWolfSideForParity.length >= nonWolfCount
  ) {
    // If ONLY Serigala Putih remains among wolves, keep playing until solo if others still exist
    if (aliveWolfSide.length === 0 && alive.some((p) => p.role === 'serigala_putih')) {
      return null;
    }
    return {
      winner: 'werewolf',
      title: 'Tim Werewolf Menang!',
      subtitle: 'Bulan merah menguasai Desa Kabut. Warga tak lagi mampu melawan kawanan.',
      winningPlayerIds: state.players
        .filter((p) => p.team === 'werewolf')
        .map((p) => p.id),
    };
  }

  // Edge case: everyone died simultaneously (e.g. lovers + hunter + poison)
  if (alive.length === 0) {
    return {
      winner: 'warga',
      title: 'Desa Kosong Tanpa Sisa',
      subtitle: 'Semua pemain gugur bersama. Tidak ada yang tersisa di Desa Kabut.',
      winningPlayerIds: [],
    };
  }

  return null;
}

/**
 * Resolves all actions of the current night in the exact PRD 7.4 order:
 * 1. Collect actions (night 1 setups too)
 * 2. Protections (Dokter, Pengawal)
 * 3. Attacks (Werewolf / Alfa convert, Serigala Putih, Pembunuh Berantai)
 * 4. Penyihir potions (heal, then poison)
 * 5. Deaths & chain triggers
 * 6. Win check (only if no pending Pemburu shot)
 */
export function resolveNight(
  currentState: GameState,
  actions: NightActions,
  rng: () => number = Math.random
): NightResolutionResult {
  const state = cloneState(currentState);
  const events: NightEventLog[] = [];
  let convertedPlayerId: string | null = null;

  // Step 1: Apply Night 1 setup selections
  if (state.round === 1) {
    if (actions.peniruTargetId) {
      state.copycatTargetId = actions.peniruTargetId;
    }
    if (actions.cupidLoverIds && actions.cupidLoverIds[0] !== actions.cupidLoverIds[1]) {
      state.lovers = [actions.cupidLoverIds[0], actions.cupidLoverIds[1]];
    }
    if (actions.anakLiarIdolId) {
      state.wildChildIdolId = actions.anakLiarIdolId;
    }
  }

  // Step 2: Protections
  const doctorProtectedId = actions.dokterTargetId ?? null;
  state.lastDoctorTargetId = doctorProtectedId;

  const pengawalPlayer = state.players.find((p) => p.alive && p.role === 'pengawal');
  const pengawalProtectedId = pengawalPlayer ? actions.pengawalTargetId ?? null : null;

  // Step 3: Attacks
  const doomed = new Map<string, DeathCause>();
  const wolfTargets = actions.werewolfTargetIds ?? [];

  if (actions.alfaConvert && !state.alfaUsedConvert && wolfTargets.length > 0) {
    const convertTargetId = wolfTargets[0];
    const target = state.players.find((p) => p.id === convertTargetId && p.alive);
    if (target) {
      const blockedByDoctor = doctorProtectedId === target.id;
      const blockedByPengawal = pengawalProtectedId === target.id;
      state.alfaUsedConvert = true;
      if (!blockedByDoctor && !blockedByPengawal && !isWolfPackRole(target.role)) {
        target.role = 'werewolf';
        target.team = 'werewolf';
        target.convertedToWolf = true;
        convertedPlayerId = target.id;
        events.push({
          type: 'converted',
          playerId: target.id,
          message: 'Serigala Alfa mengubah satu warga menjadi bagian dari kawanan dalam diam.',
        });
      } else {
        events.push({
          type: 'saved',
          message: 'Upaya perubahan Serigala Alfa terhalang perlindungan malam.',
        });
      }
    }
  } else {
    let pengawalSacrificed = false;
    for (const targetId of wolfTargets) {
      const target = state.players.find((p) => p.id === targetId && p.alive);
      if (!target) continue;

      if (doctorProtectedId === target.id) {
        events.push({
          type: 'saved',
          playerId: target.id,
          message: 'Seseorang berhasil diselamatkan oleh Dokter semalam.',
        });
      } else if (pengawalPlayer && pengawalProtectedId === target.id && !pengawalSacrificed) {
        pengawalSacrificed = true;
        doomed.set(pengawalPlayer.id, 'pengawal_korban');
      } else {
        doomed.set(target.id, 'werewolf');
      }
    }
  }

  // Serigala Putih attack (even nights)
  if (state.round % 2 === 0 && actions.serigalaPutihTargetId) {
    const target = state.players.find((p) => p.id === actions.serigalaPutihTargetId && p.alive);
    if (target) {
      if (doctorProtectedId === target.id) {
        events.push({
          type: 'saved',
          playerId: target.id,
          message: 'Serangan di tengah malam berhasil digagalkan Dokter.',
        });
      } else if (!doomed.has(target.id)) {
        doomed.set(target.id, 'serigala_putih');
      }
    }
  }

  // Pembunuh Berantai attack
  if (actions.pembunuhBerantaiTargetId) {
    const target = state.players.find((p) => p.id === actions.pembunuhBerantaiTargetId && p.alive);
    if (target) {
      if (doctorProtectedId === target.id) {
        events.push({
          type: 'saved',
          playerId: target.id,
          message: 'Dokter mencegah serangan fatal semalam.',
        });
      } else if (!doomed.has(target.id)) {
        doomed.set(target.id, 'pembunuh_berantai');
      }
    }
  }

  // Step 4: Penyihir potions (Heal first, then Poison; heal does not stack with Doctor)
  if (actions.penyihirHealTargetId && !state.witchHealUsed) {
    const healId = actions.penyihirHealTargetId;
    if (doomed.get(healId) === 'werewolf') {
      doomed.delete(healId);
      state.witchHealUsed = true;
      events.push({
        type: 'saved',
        playerId: healId,
        message: 'Ramuan penyembuh Penyihir menyelamatkan satu nyawa semalam.',
      });
    }
  }

  if (actions.penyihirPoisonTargetId && !state.witchPoisonUsed) {
    const poisonTarget = state.players.find(
      (p) => p.id === actions.penyihirPoisonTargetId && p.alive
    );
    if (poisonTarget) {
      // Racun Penyihir tidak bisa dicegah Dokter (PRD 7.2)
      doomed.set(poisonTarget.id, 'racun_penyihir');
      state.witchPoisonUsed = true;
    }
  }

  // Peniup Seruling enchantments
  if (actions.peniupSerulingTargetIds) {
    for (const eid of actions.peniupSerulingTargetIds) {
      const target = state.players.find((p) => p.id === eid && p.alive);
      if (target && target.role !== 'peniup_seruling') {
        target.enchanted = true;
      }
    }
  }

  // Gadis Kecil passive peek risk (~20% subtle hint if alive)
  const gadisKecilAlive = state.players.some((p) => p.alive && p.role === 'gadis_kecil');
  const gadisKecilSpotted = gadisKecilAlive && wolfTargets.length > 0 && rng() < 0.2;
  if (gadisKecilSpotted) {
    events.push({
      type: 'gadis_kecil',
      message: 'Semalam terdengar langkah kecil mengintip dari balik jendela...',
    });
  }

  // Reset double-kill flag consumed tonight
  state.wolfDoubleKillTonight = false;

  // Step 5: Apply deaths & chain triggers
  const initialDeathRecords: DeathRecord[] = Array.from(doomed.entries()).map(
    ([playerId, cause]) => ({ playerId, cause })
  );
  const deaths = applyDeathsAndChainTriggers(state, initialDeathRecords, events);

  // Step 6: Check win condition (defer if Pemburu still needs to shoot)
  const pendingHunterId = state.pendingHunterIds[0] ?? null;
  if (!pendingHunterId) {
    state.winner = checkWinCondition(state);
  }

  if (deaths.length === 0) {
    state.history.push(`Malam ${state.round}: Malam berlalu damai tanpa korban.`);
  } else {
    const names = deaths
      .map((d) => {
        const p = state.players.find((pl) => pl.id === d.playerId);
        return p ? `${p.name} (${ROLES[p.role].name})` : d.playerId;
      })
      .join(', ');
    state.history.push(`Malam ${state.round}: Gugur — ${names}.`);
  }

  return {
    nextState: state,
    deaths,
    events,
    convertedPlayerId,
    gadisKecilSpotted,
    pendingHunterId,
  };
}

/**
 * Resolves a pending Pemburu shot and re-runs chain triggers + win check.
 */
export function resolveHunterShot(
  currentState: GameState,
  hunterId: string,
  targetId: string
): {
  nextState: GameState;
  deaths: DeathRecord[];
  events: NightEventLog[];
  pendingHunterId: string | null;
} {
  const state = cloneState(currentState);
  const events: NightEventLog[] = [];

  state.pendingHunterIds = state.pendingHunterIds.filter((id) => id !== hunterId);

  const deaths = applyDeathsAndChainTriggers(
    state,
    [{ playerId: targetId, cause: 'pemburu' }],
    events
  );

  const pendingHunterId = state.pendingHunterIds[0] ?? null;
  if (!pendingHunterId) {
    state.winner = checkWinCondition(state);
  }

  const target = state.players.find((p) => p.id === targetId);
  if (target) {
    state.history.push(
      `Tembakan Pemburu: ${target.name} (${ROLES[target.role].name}) ikut gugur.`
    );
  }

  return {
    nextState: state,
    deaths,
    events,
    pendingHunterId,
  };
}

/**
 * Resolves daytime voting.
 * Supports either:
 * - Direct tally map (`votesByTarget: Record<playerId, number>` + optional `kepalaDesaChoiceId`), OR
 * - Single chosen suspect (one-device quick consensus mode).
 * Per PRD 7.2:
 * - Kepala Desa's vote counts as 2 and breaks ties.
 * - Tie without Kepala Desa tie-break -> no execution.
 * - Si Bodoh wins immediately upon voting execution.
 */
export function resolveVoting(
  currentState: GameState,
  votesByTarget: Record<string, number>,
  kepalaDesaChoiceId?: string | null
): VoteResolutionResult {
  const state = cloneState(currentState);
  const events: NightEventLog[] = [];

  const aliveKepalaDesa = state.players.find((p) => p.alive && p.role === 'kepala_desa');
  const adjustedCounts: Record<string, number> = {};

  for (const [tid, count] of Object.entries(votesByTarget)) {
    const p = state.players.find((pl) => pl.id === tid && pl.alive);
    if (p && count > 0) {
      adjustedCounts[tid] = count;
    }
  }

  // Find max votes
  let maxVotes = 0;
  for (const count of Object.values(adjustedCounts)) {
    if (count > maxVotes) maxVotes = count;
  }

  if (maxVotes === 0) {
    events.push({
      type: 'info',
      message: 'Warga memilih tidak mengeksekusi siapa pun hari ini.',
    });
    state.history.push(`Siang ${state.round}: Tidak ada eksekusi.`);
    return {
      nextState: state,
      executedPlayerId: null,
      deaths: [],
      isTie: false,
      decidedByKepalaDesa: false,
      tiedCandidateIds: [],
      needsKepalaDesaTieBreak: false,
      events,
      pendingHunterId: null,
    };
  }

  const topCandidates = Object.entries(adjustedCounts)
    .filter(([, count]) => count === maxVotes)
    .map(([tid]) => tid);

  let executedPlayerId: string | null = null;
  let isTie = topCandidates.length > 1;
  let decidedByKepalaDesa = false;

  if (topCandidates.length === 1) {
    executedPlayerId = topCandidates[0];
  } else if (
    isTie &&
    aliveKepalaDesa &&
    kepalaDesaChoiceId &&
    topCandidates.includes(kepalaDesaChoiceId)
  ) {
    executedPlayerId = kepalaDesaChoiceId;
    decidedByKepalaDesa = true;
    isTie = false;
  }

  if (!executedPlayerId) {
    const needsTieBreak = Boolean(isTie && aliveKepalaDesa);
    if (!needsTieBreak) {
      events.push({
        type: 'info',
        message: 'Hasil voting seri! Tidak ada warga yang dieksekusi hari ini.',
      });
      state.history.push(`Siang ${state.round}: Voting seri, tidak ada eksekusi.`);
    } else {
      events.push({
        type: 'info',
        message: `Hasil voting seri! ${aliveKepalaDesa!.name} (Kepala Desa) diberi waktu untuk menentukan siapa yang dieksekusi.`,
      });
    }
    return {
      nextState: state,
      executedPlayerId: null,
      deaths: [],
      isTie: true,
      decidedByKepalaDesa: false,
      tiedCandidateIds: topCandidates,
      needsKepalaDesaTieBreak: needsTieBreak,
      events,
      pendingHunterId: null,
    };
  }

  return executeVotedPlayer(
    state,
    executedPlayerId,
    decidedByKepalaDesa,
    topCandidates,
    events
  );
}

function executeVotedPlayer(
  state: GameState,
  executedPlayerId: string,
  decidedByKepalaDesa: boolean,
  tiedCandidateIds: string[],
  events: NightEventLog[]
): VoteResolutionResult {
  const executedPlayer = state.players.find((p) => p.id === executedPlayerId)!;

  // Apply execution + chain triggers
  const deaths = applyDeathsAndChainTriggers(
    state,
    [{ playerId: executedPlayerId, cause: 'voting' }],
    events
  );

  // Special PRD 7.1 rule: Si Bodoh wins immediately if executed by voting!
  if (executedPlayer.role === 'si_bodoh') {
    state.pendingHunterIds = [];
    state.winner = {
      winner: 'si_bodoh',
      title: 'Si Bodoh Menang!',
      subtitle: `${executedPlayer.name} berhasil mengecoh warga agar mengeksekusinya di siang hari!`,
      winningPlayerIds: [executedPlayer.id],
    };
    state.history.push(
      `Siang ${state.round}: ${executedPlayer.name} (Si Bodoh) dieksekusi dan langsung menang!`
    );
    return {
      nextState: state,
      executedPlayerId,
      deaths,
      isTie: false,
      decidedByKepalaDesa,
      tiedCandidateIds,
      needsKepalaDesaTieBreak: false,
      events,
      pendingHunterId: null,
    };
  }

  state.history.push(
    `Siang ${state.round}: ${executedPlayer.name} (${ROLES[executedPlayer.role].name}) dieksekusi${
      decidedByKepalaDesa ? ' (keputusan Kepala Desa)' : ''
    }.`
  );

  const pendingHunterId = state.pendingHunterIds[0] ?? null;
  if (!pendingHunterId) {
    state.winner = checkWinCondition(state);
  }

  return {
    nextState: state,
    executedPlayerId,
    deaths,
    isTie: false,
    decidedByKepalaDesa,
    tiedCandidateIds,
    needsKepalaDesaTieBreak: false,
    events,
    pendingHunterId,
  };
}

/**
 * Resolves the dedicated Kepala Desa tie-breaker vote among tied top candidates.
 * If `chosenPlayerId` is null (timeout or mercy), no one is executed.
 */
export function resolveKepalaDesaTieBreak(
  currentState: GameState,
  chosenPlayerId: string | null,
  tiedCandidateIds: string[]
): VoteResolutionResult {
  const state = cloneState(currentState);
  const events: NightEventLog[] = [];

  if (!chosenPlayerId || !tiedCandidateIds.includes(chosenPlayerId)) {
    events.push({
      type: 'info',
      message: 'Kepala Desa tidak memilih eksekusi. Tidak ada warga yang dieksekusi hari ini.',
    });
    state.history.push(`Siang ${state.round}: Voting seri, tidak ada eksekusi.`);
    return {
      nextState: state,
      executedPlayerId: null,
      deaths: [],
      isTie: true,
      decidedByKepalaDesa: false,
      tiedCandidateIds,
      needsKepalaDesaTieBreak: false,
      events,
      pendingHunterId: null,
    };
  }

  return executeVotedPlayer(state, chosenPlayerId, true, tiedCandidateIds, events);
}

/**
 * Advances game state to the next night round (transfers Anak Serigala's double-kill trigger).
 */
export function advanceToNextNight(currentState: GameState): GameState {
  const state = cloneState(currentState);
  state.round += 1;
  state.wolfDoubleKillTonight = state.wolfDoubleKillNextNight;
  state.wolfDoubleKillNextNight = false;
  return state;
}

