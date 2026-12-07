import { ALL_ROLE_IDS, CONFIGURABLE_ROLE_IDS, ROLES } from './roles';
import type { RoleComposition, RoleId } from './types';

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 25;

export function getWolfQuota(playerCount: number): number {
  return Math.max(1, Math.floor(playerCount / 3));
}

export function createEmptyComposition(): RoleComposition {
  const comp = {} as RoleComposition;
  for (const id of ALL_ROLE_IDS) {
    comp[id] = 0;
  }
  return comp;
}

export function getUsedWolfQuota(comp: RoleComposition): number {
  return (
    comp.werewolf +
    comp.serigala_alfa +
    comp.anak_serigala +
    comp.serigala_putih
  );
}

export function getWolfTeamHuntersCount(comp: RoleComposition): number {
  return comp.werewolf + comp.serigala_alfa + comp.anak_serigala;
}

export function getSpecialCardsCount(comp: RoleComposition): number {
  let sum = 0;
  for (const id of CONFIGURABLE_ROLE_IDS) {
    sum += comp[id];
  }
  return sum;
}

export function withAutoWarga(comp: RoleComposition, playerCount: number): RoleComposition {
  const used = getSpecialCardsCount(comp);
  return {
    ...comp,
    warga: Math.max(0, playerCount - used),
  };
}

/**
 * Recommended composition per PRD 7.6 for any N from 5 to 25.
 */
export function getRecommendedComposition(playerCount: number): RoleComposition {
  const n = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, playerCount));
  const comp = createEmptyComposition();

  if (n === 5) {
    comp.werewolf = 1;
    comp.peramal = 1;
    comp.dokter = 1;
  } else if (n === 6) {
    comp.werewolf = 1;
    comp.peramal = 1;
    comp.dokter = 1;
    comp.pemburu = 1;
  } else if (n === 7) {
    comp.werewolf = 2;
    comp.peramal = 1;
    comp.dokter = 1;
  } else if (n === 8 || n === 9) {
    comp.werewolf = 2;
    comp.peramal = 1;
    comp.dokter = 1;
    comp.pemburu = 1;
    if (n === 9) comp.penyihir = 1;
  } else if (n === 10 || n === 11) {
    comp.werewolf = 3;
    comp.peramal = 1;
    comp.dokter = 1;
    comp.pemburu = 1;
    comp.penyihir = 1;
    if (n === 11) comp.cupid = 1;
  } else if (n === 12 || n === 13) {
    comp.werewolf = 3;
    comp.peramal = 1;
    comp.dokter = 1;
    comp.pemburu = 1;
    comp.penyihir = 1;
    comp.cupid = 1;
    if (n === 13) comp.kepala_desa = 1;
  } else if (n === 14 || n === 15) {
    comp.werewolf = 4;
    comp.peramal = 1;
    comp.dokter = 1;
    comp.pemburu = 1;
    comp.penyihir = 1;
    comp.cupid = 1;
    comp.kepala_desa = 1;
    if (n === 15) comp.si_bodoh = 1;
  } else if (n >= 16 && n <= 19) {
    comp.werewolf = 5;
    comp.peramal = 1;
    comp.dokter = 1;
    comp.pemburu = 1;
    comp.penyihir = 1;
    comp.cupid = 1;
    comp.kepala_desa = 1;
    comp.si_bodoh = 1;
    if (n >= 18) comp.pengawal = 1;
  } else if (n >= 20 && n <= 23) {
    comp.werewolf = 5;
    comp.peramal = 1;
    comp.dokter = 1;
    comp.pemburu = 1;
    comp.penyihir = 1;
    comp.cupid = 1;
    comp.kepala_desa = 1;
    comp.pengawal = 1;
    comp.tukang = 2;
    comp.si_bodoh = 1;
    if (n >= 22) comp.gadis_kecil = 1;
  } else {
    // 24 - 25 pemain (PRD 7.6: 6 kartu serigala termasuk 1 Serigala Alfa)
    comp.werewolf = 5;
    comp.serigala_alfa = 1;
    comp.peramal = 1;
    comp.dokter = 1;
    comp.pemburu = 1;
    comp.penyihir = 1;
    comp.cupid = 1;
    comp.kepala_desa = 1;
    comp.pengawal = 1;
    comp.gadis_kecil = 1;
    comp.tukang = 3;
    comp.si_bodoh = 1;
  }

  return withAutoWarga(comp, n);
}

export interface RoleControlStatus {
  canIncrement: boolean;
  canDecrement: boolean;
  nextIncrementValue: number;
  nextDecrementValue: number;
  incrementReason?: string;
  decrementReason?: string;
}

export function getRoleControlStatus(
  comp: RoleComposition,
  roleId: RoleId,
  playerCount: number
): RoleControlStatus {
  const def = ROLES[roleId];
  const current = comp[roleId];

  if (roleId === 'warga') {
    return {
      canIncrement: false,
      canDecrement: false,
      nextIncrementValue: current,
      nextDecrementValue: current,
      incrementReason: 'Warga mengisi sisa kartu secara otomatis.',
      decrementReason: 'Warga mengisi sisa kartu secara otomatis.',
    };
  }

  const wolfQuota = getWolfQuota(playerCount);
  const usedWolf = getUsedWolfQuota(comp);
  const usedCards = getSpecialCardsCount(comp);
  const remainingCards = playerCount - usedCards;

  // Compute next increment & decrement step
  let nextInc = current + 1;
  let nextDec = Math.max(0, current - 1);

  if (def.allowedCounts) {
    const idx = def.allowedCounts.indexOf(current);
    nextInc = idx >= 0 && idx < def.allowedCounts.length - 1 ? def.allowedCounts[idx + 1] : current;
    nextDec = idx > 0 ? def.allowedCounts[idx - 1] : current;
  }

  const deltaInc = nextInc - current;

  // Check increment availability
  let canIncrement = true;
  let incrementReason: string | undefined;

  if (def.minPlayers && playerCount < def.minPlayers) {
    canIncrement = false;
    incrementReason = `Tersedia mulai ${def.minPlayers} pemain.`;
  } else if (def.allowedCounts && nextInc === current) {
    canIncrement = false;
    incrementReason = `Maksimal ${def.allowedCounts[def.allowedCounts.length - 1]} kartu.`;
  } else if (def.maxCount !== undefined && current >= def.maxCount) {
    canIncrement = false;
    incrementReason = `Maksimal ${def.maxCount} kartu.`;
  } else if (def.usesWolfQuota && usedWolf + deltaInc > wolfQuota) {
    canIncrement = false;
    incrementReason = `Kuota serigala penuh (maks ${wolfQuota} untuk ${playerCount} pemain).`;
  } else if (remainingCards < deltaInc) {
    canIncrement = false;
    incrementReason =
      deltaInc > 1
        ? `Butuh ${deltaInc} slot kosong (sisa ${remainingCards}).`
        : `Semua ${playerCount} kartu sudah terpakai.`;
  }

  // Check decrement availability
  let canDecrement = current > 0;
  let decrementReason: string | undefined;

  if (!canDecrement) {
    decrementReason = 'Sudah 0.';
  } else if (
    (roleId === 'werewolf' || roleId === 'serigala_alfa' || roleId === 'anak_serigala') &&
    getWolfTeamHuntersCount(comp) - (current - nextDec) < 1
  ) {
    canDecrement = false;
    decrementReason = 'Minimal harus ada 1 kartu tim Werewolf (Werewolf, Alfa, atau Anak Serigala).';
  }

  return {
    canIncrement,
    canDecrement,
    nextIncrementValue: nextInc,
    nextDecrementValue: nextDec,
    incrementReason,
    decrementReason,
  };
}

export function updateRoleCount(
  comp: RoleComposition,
  roleId: RoleId,
  direction: 'inc' | 'dec',
  playerCount: number
): RoleComposition {
  const status = getRoleControlStatus(comp, roleId, playerCount);
  if (direction === 'inc' && !status.canIncrement) return comp;
  if (direction === 'dec' && !status.canDecrement) return comp;

  const nextVal = direction === 'inc' ? status.nextIncrementValue : status.nextDecrementValue;
  return withAutoWarga({ ...comp, [roleId]: nextVal }, playerCount);
}

/**
 * Re-clamp an existing composition safely whenever playerCount changes.
 */
export function clampCompositionToPlayerCount(
  comp: RoleComposition,
  playerCount: number
): RoleComposition {
  const next: RoleComposition = { ...comp };

  // 1. Remove roles whose minPlayers is no longer met
  for (const id of CONFIGURABLE_ROLE_IDS) {
    const minP = ROLES[id].minPlayers;
    if (minP && playerCount < minP) {
      next[id] = 0;
    }
  }

  // 2. Clamp wolf quota
  const quota = getWolfQuota(playerCount);
  const trimWolfOrder: RoleId[] = ['serigala_putih', 'anak_serigala', 'serigala_alfa', 'werewolf'];
  while (getUsedWolfQuota(next) > quota) {
    let trimmed = false;
    for (const id of trimWolfOrder) {
      if (next[id] > 0) {
        if (id === 'werewolf' && getWolfTeamHuntersCount(next) <= 1) continue;
        next[id] -= 1;
        trimmed = true;
        break;
      }
    }
    if (!trimmed) break;
  }

  // Ensure at least 1 wolf-team hunter exists
  if (getWolfTeamHuntersCount(next) < 1) {
    next.werewolf = 1;
    if (getUsedWolfQuota(next) > quota && next.serigala_putih > 0) {
      next.serigala_putih = 0;
    }
  }

  // 3. If total special cards exceed playerCount, trim non-essential roles cleanly
  const trimOrder: RoleId[] = [
    'peniru',
    'peniup_seruling',
    'anak_liar',
    'pembunuh_berantai',
    'si_bodoh',
    'gadis_kecil',
    'tukang',
    'pengawal',
    'kepala_desa',
    'cupid',
    'penyihir',
    'pemburu',
    'antek',
    'dokter',
    'peramal',
    'serigala_putih',
    'anak_serigala',
    'serigala_alfa',
    'werewolf',
  ];

  while (getSpecialCardsCount(next) > playerCount) {
    let trimmed = false;
    for (const id of trimOrder) {
      if (next[id] <= 0) continue;
      if (
        (id === 'werewolf' || id === 'serigala_alfa' || id === 'anak_serigala') &&
        getWolfTeamHuntersCount(next) <= 1
      ) {
        continue;
      }
      if (id === 'tukang') {
        next.tukang = next.tukang === 3 ? 2 : 0;
      } else {
        next[id] -= 1;
      }
      trimmed = true;
      break;
    }
    if (!trimmed) break;
  }

  return withAutoWarga(next, playerCount);
}

export interface CompositionValidation {
  valid: boolean;
  errors: string[];
}

export function validateComposition(
  comp: RoleComposition,
  playerCount: number
): CompositionValidation {
  const errors: string[] = [];

  if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    errors.push(`Jumlah peserta harus antara ${MIN_PLAYERS} sampai ${MAX_PLAYERS} orang.`);
  }

  const wolfQuota = getWolfQuota(playerCount);
  const usedWolf = getUsedWolfQuota(comp);
  const wolfHunters = getWolfTeamHuntersCount(comp);

  if (wolfHunters < 1) {
    errors.push('Minimal harus ada 1 kartu tim Werewolf (Werewolf, Serigala Alfa, atau Anak Serigala).');
  }
  if (usedWolf > wolfQuota) {
    errors.push(`Total kartu serigala (${usedWolf}) melebihi kuota maksimum (${wolfQuota}).`);
  }

  const specialCount = getSpecialCardsCount(comp);
  if (specialCount > playerCount) {
    errors.push(`Total peran khusus (${specialCount}) melebihi jumlah peserta (${playerCount}).`);
  }

  if (comp.tukang !== 0 && comp.tukang !== 2 && comp.tukang !== 3) {
    errors.push('Jumlah Tukang harus 0, 2, atau 3.');
  }

  for (const id of CONFIGURABLE_ROLE_IDS) {
    const def = ROLES[id];
    if (comp[id] > 0 && def.minPlayers && playerCount < def.minPlayers) {
      errors.push(`${def.name} baru dapat dimainkan mulai ${def.minPlayers} pemain.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function compositionToDeck(comp: RoleComposition): RoleId[] {
  const deck: RoleId[] = [];
  for (const id of ALL_ROLE_IDS) {
    const count = comp[id] || 0;
    for (let i = 0; i < count; i++) {
      deck.push(id);
    }
  }
  return deck;
}

