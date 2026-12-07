import { describe, expect, it } from 'vitest';
import {
  clampCompositionToPlayerCount,
  compositionToDeck,
  getRecommendedComposition,
  getRoleControlStatus,
  getSpecialCardsCount,
  getUsedWolfQuota,
  getWolfQuota,
  updateRoleCount,
  validateComposition,
} from './composition';
import {
  advanceToNextNight,
  createInitialGameState,
  getActiveNightSteps,
  getUnprotectedWolfVictims,
  inspectAsPeramal,
  inspectRoleAsPeramal,
  resolveHunterShot,
  resolveKepalaDesaTieBreak,
  resolveNight,
  resolveVoting,
} from './gameEngine';
import type { RoleId } from './types';

describe('Komposisi Peran Dinamis (PRD 7.6)', () => {
  it('menghitung kuota serigala sesuai floor(N / 3)', () => {
    expect(getWolfQuota(5)).toBe(1);
    expect(getWolfQuota(8)).toBe(2);
    expect(getWolfQuota(15)).toBe(5);
    expect(getWolfQuota(25)).toBe(8);
  });

  it('menghasilkan komposisi disarankan yang valid untuk 5 sampai 25 pemain', () => {
    for (let n = 5; n <= 25; n++) {
      const comp = getRecommendedComposition(n);
      const validation = validateComposition(comp, n);
      expect(validation.valid).toBe(true);
      expect(compositionToDeck(comp)).toHaveLength(n);
      expect(getUsedWolfQuota(comp)).toBeLessThanOrEqual(getWolfQuota(n));
    }

    const comp25 = getRecommendedComposition(25);
    expect(comp25.serigala_alfa).toBe(1);
    expect(comp25.werewolf).toBe(5);
    expect(comp25.tukang).toBe(3);
  });

  it('mengatur langkah Tukang (0 -> 2 -> 3) dan batas minimum pemain peran netral', () => {
    let comp7 = getRecommendedComposition(7);
    expect(getRoleControlStatus(comp7, 'si_bodoh', 7).canIncrement).toBe(false);
    expect(getRoleControlStatus(comp7, 'antek', 7).canIncrement).toBe(true);

    comp7 = updateRoleCount(comp7, 'tukang', 'inc', 7);
    expect(comp7.tukang).toBe(2);
    comp7 = updateRoleCount(comp7, 'tukang', 'inc', 7);
    expect(comp7.tukang).toBe(3);
    comp7 = updateRoleCount(comp7, 'tukang', 'dec', 7);
    expect(comp7.tukang).toBe(2);
    comp7 = updateRoleCount(comp7, 'tukang', 'dec', 7);
    expect(comp7.tukang).toBe(0);
  });

  it('menyesuaikan ulang komposisi saat jumlah pemain turun', () => {
    const comp25 = getRecommendedComposition(25);
    const clamped6 = clampCompositionToPlayerCount(comp25, 6);
    expect(validateComposition(clamped6, 6).valid).toBe(true);
    expect(getUsedWolfQuota(clamped6)).toBeLessThanOrEqual(getWolfQuota(6));
    expect(getSpecialCardsCount(clamped6)).toBeLessThanOrEqual(6);
    expect(clamped6.si_bodoh).toBe(0);
  });
});

describe('Urutan Malam & Resolusi Aksi (PRD 7.3 & 7.4)', () => {
  it('menyusun urutan malam secara akurat dan melewatkan peran malam 1 di malam 2', () => {
    const roles: RoleId[] = [
      'peniru',
      'cupid',
      'anak_liar',
      'tukang',
      'tukang',
      'antek',
      'peramal',
      'dokter',
      'pengawal',
      'werewolf',
      'serigala_putih',
      'pembunuh_berantai',
      'penyihir',
      'peniup_seruling',
    ];
    const names = roles.map((_, i) => `P${i + 1}`);
    const state1 = createInitialGameState(names, roles);

    expect(getActiveNightSteps(state1)).toEqual([
      'peniru',
      'cupid',
      'anak_liar',
      'tukang',
      'antek',
      'peramal',
      'dokter',
      'pengawal',
      'werewolf_pack',
      'pembunuh_berantai',
      'penyihir',
      'peniup_seruling',
    ]);

    const state2 = advanceToNextNight(state1);
    expect(getActiveNightSteps(state2)).toEqual([
      'peramal',
      'dokter',
      'pengawal',
      'werewolf_pack',
      'serigala_putih',
      'pembunuh_berantai',
      'penyihir',
      'peniup_seruling',
    ]);
  });

  it('Dokter menyelamatkan korban werewolf, sedangkan racun Penyihir menembus perlindungan Dokter', () => {
    const state = createInitialGameState(
      ['A', 'B', 'C', 'D', 'E'],
      ['werewolf', 'dokter', 'penyihir', 'warga', 'warga']
    );

    const unprotected = getUnprotectedWolfVictims(state, {
      dokterTargetId: 'p_4',
      werewolfTargetIds: ['p_4'],
    });
    expect(unprotected).toEqual([]);

    const res = resolveNight(state, {
      dokterTargetId: 'p_4',
      werewolfTargetIds: ['p_4'],
      penyihirPoisonTargetId: 'p_4',
    });

    expect(res.deaths).toEqual([{ playerId: 'p_4', cause: 'racun_penyihir' }]);
    expect(res.nextState.witchPoisonUsed).toBe(true);
    expect(res.nextState.lastDoctorTargetId).toBe('p_4');
  });

  it('Pengawal berkorban menggantikan target yang diserang werewolf', () => {
    const state = createInitialGameState(
      ['Wolf', 'Guard', 'Seer', 'Warga1', 'Warga2'],
      ['werewolf', 'pengawal', 'peramal', 'warga', 'warga']
    );

    expect(inspectAsPeramal(state, 'p_1')).toBe(true);
    expect(inspectAsPeramal(state, 'p_2')).toBe(false);
    expect(inspectRoleAsPeramal(state, 'p_1')).toBe('werewolf');
    expect(inspectRoleAsPeramal(state, 'p_2')).toBe('pengawal');
    expect(inspectRoleAsPeramal(state, 'p_3')).toBe('peramal');

    const res = resolveNight(state, {
      pengawalTargetId: 'p_3',
      werewolfTargetIds: ['p_3'],
    });

    expect(res.deaths).toEqual([{ playerId: 'p_2', cause: 'pengawal_korban' }]);
    expect(res.nextState.players.find((p) => p.id === 'p_3')?.alive).toBe(true);
    expect(res.nextState.players.find((p) => p.id === 'p_2')?.alive).toBe(false);
  });

  it('Serigala Alfa mengubah target menjadi Werewolf alih-alih membunuh (sekali pakai)', () => {
    const state = createInitialGameState(
      ['Alfa', 'Dokter', 'Warga1', 'Warga2', 'Warga3'],
      ['serigala_alfa', 'dokter', 'warga', 'warga', 'warga']
    );

    const res = resolveNight(state, {
      dokterTargetId: 'p_2',
      werewolfTargetIds: ['p_3'],
      alfaConvert: true,
    });

    expect(res.deaths).toHaveLength(0);
    expect(res.convertedPlayerId).toBe('p_3');
    expect(res.nextState.alfaUsedConvert).toBe(true);
    const converted = res.nextState.players.find((p) => p.id === 'p_3');
    expect(converted?.role).toBe('werewolf');
    expect(converted?.team).toBe('werewolf');
  });

  it('Memicu rantai kematian: Pemburu -> Kekasih patah hati -> Anak Liar berubah & Anak Serigala double kill', () => {
    const state = createInitialGameState(
      ['Wolf', 'Pemburu', 'Cupid', 'AnakSerigala', 'AnakLiar', 'Peniru', 'Warga1', 'Warga2'],
      ['werewolf', 'pemburu', 'cupid', 'anak_serigala', 'anak_liar', 'peniru', 'warga', 'warga']
    );

    // Night 1: Cupid links Pemburu (p_2) & AnakSerigala (p_4); AnakLiar idol = p_4; Peniru copies p_2
    // Werewolf kills p_2 (Pemburu)
    const night1 = resolveNight(state, {
      cupidLoverIds: ['p_2', 'p_4'],
      anakLiarIdolId: 'p_4',
      peniruTargetId: 'p_2',
      werewolfTargetIds: ['p_2'],
    });

    // Pemburu (p_2) dies -> Lover AnakSerigala (p_4) dies heartbreak -> AnakLiar (p_5) becomes wolf -> Peniru (p_6) becomes Pemburu
    expect(night1.deaths.map((d) => d.playerId)).toEqual(['p_2', 'p_4']);
    expect(night1.pendingHunterId).toBe('p_2');
    expect(night1.nextState.wolfDoubleKillNextNight).toBe(true);
    expect(night1.nextState.players.find((p) => p.id === 'p_5')?.role).toBe('werewolf');
    expect(night1.nextState.players.find((p) => p.id === 'p_6')?.role).toBe('pemburu');

    // Pemburu shoots p_1 (Wolf)
    const shot = resolveHunterShot(night1.nextState, 'p_2', 'p_1');
    expect(shot.deaths).toEqual([{ playerId: 'p_1', cause: 'pemburu' }]);
    expect(shot.pendingHunterId).toBeNull();

    // Advance to night 2 -> double kill active!
    const night2State = advanceToNextNight(shot.nextState);
    expect(night2State.wolfDoubleKillTonight).toBe(true);
  });
});

describe('Voting & Kondisi Menang (PRD 7.2 & 7.5)', () => {
  it('Voting seri dimenangkan pilihan Kepala Desa, dan Si Bodoh langsung menang jika dieksekusi voting', () => {
    const state = createInitialGameState(
      ['Wolf', 'Kepala', 'Bodoh', 'Warga1', 'Warga2', 'Warga3', 'Warga4', 'Warga5'],
      ['werewolf', 'kepala_desa', 'si_bodoh', 'warga', 'warga', 'warga', 'warga', 'warga']
    );

    // Tie without Kepala Desa tie-break choice yet -> flags needsKepalaDesaTieBreak!
    const tieRes = resolveVoting(state, { p_1: 2, p_3: 2 }, null);
    expect(tieRes.isTie).toBe(true);
    expect(tieRes.executedPlayerId).toBeNull();
    expect(tieRes.needsKepalaDesaTieBreak).toBe(true);
    expect(tieRes.tiedCandidateIds).toEqual(['p_1', 'p_3']);

    // Kepala Desa breaks tie via dedicated tie-break vote -> Si Bodoh (p_3) wins instantly!
    const foolRes = resolveKepalaDesaTieBreak(tieRes.nextState, 'p_3', tieRes.tiedCandidateIds);
    expect(foolRes.decidedByKepalaDesa).toBe(true);
    expect(foolRes.executedPlayerId).toBe('p_3');
    expect(foolRes.nextState.winner?.winner).toBe('si_bodoh');

    // If Kepala Desa times out / abstains on tie-break -> no execution
    const mercyRes = resolveKepalaDesaTieBreak(tieRes.nextState, null, tieRes.tiedCandidateIds);
    expect(mercyRes.isTie).toBe(true);
    expect(mercyRes.executedPlayerId).toBeNull();
  });

  it('Peniup Seruling menang saat seluruh pemain hidup lainnya terpesona', () => {
    const state = createInitialGameState(
      ['Wolf', 'Piper', 'Warga1', 'Warga2'],
      ['werewolf', 'peniup_seruling', 'warga', 'warga']
    );

    const n1 = resolveNight(state, {
      werewolfTargetIds: ['p_3'],
      peniupSerulingTargetIds: ['p_1', 'p_4'],
    });

    // Alive: p_1 (enchanted), p_2 (piper), p_4 (enchanted) -> Piper wins!
    expect(n1.nextState.winner?.winner).toBe('peniup_seruling');
  });

  it('Sepasang Kekasih beda tim menang jika jadi dua pemain terakhir yang hidup', () => {
    const state = createInitialGameState(
      ['Wolf', 'Warga1', 'Warga2'],
      ['werewolf', 'warga', 'warga']
    );
    state.lovers = ['p_1', 'p_2'];

    const res = resolveVoting(state, { p_3: 2 });
    expect(res.nextState.winner?.winner).toBe('kekasih');
  });
});

