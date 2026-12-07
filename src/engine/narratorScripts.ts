import type { NightStepId } from './types';

export interface ScriptEntry {
  id: string;
  text: string;
}

export interface NarratorCue {
  wake: ScriptEntry[];
  sleep: ScriptEntry[];
}

/**
 * Naskah narator bergaya ngobrol santai, hangat, dan mengalir seperti
 * teman yang memandu main Werewolf (tidak baku / tidak kaku seperti AI).
 * Setiap entri memiliki ID unik untuk file MP3 studio di /audio/vo/{profile}/{id}.mp3.
 */
export const GENERAL_SCRIPTS = {
  nightFall: [
    {
      id: 'night_fall_1',
      text: 'Oke, malam udah turun nih. Yuk semuanya tutup mata dulu ya.',
    },
    {
      id: 'night_fall_2',
      text: 'Kabut mulai tebal lagi... semuanya pejamkan mata ya, jangan ada yang ngintip.',
    },
    {
      id: 'night_fall_3',
      text: 'Malam datang lagi di Desa Kabut. Yuk, semua tutup mata dulu.',
    },
  ],
  dawnBreak: [
    {
      id: 'dawn_break_1',
      text: 'Nah, pagi udah datang nih. Semuanya boleh buka mata sekarang.',
    },
    {
      id: 'dawn_break_2',
      text: 'Kabut pagi mulai hilang... yuk buka mata semua, kita lihat kabar semalam.',
    },
  ],
  peacefulMorning: [
    {
      id: 'peaceful_morning_1',
      text: 'Wah, aman nih! Semalam tenang banget, nggak ada warga yang gugur pagi ini.',
    },
    {
      id: 'peaceful_morning_2',
      text: 'Syukurlah, pagi ini semua bangun dengan selamat. Nggak ada korban semalam.',
    },
  ],
  tragicMorningIntro: [
    {
      id: 'tragic_morning_1',
      text: 'Sayangnya, pagi ini ada kabar duka buat Desa Kabut...',
    },
  ],
  votingStart: [
    {
      id: 'voting_start_1',
      text: 'Oke, sekarang waktunya diskusi. Ngobrol dulu, cari siapa yang paling mencurigakan, nanti lanjut voting rahasia.',
    },
    {
      id: 'voting_start_2',
      text: 'Yuk mulai diskusi dulu. Amati siapa yang gelagatnya aneh, habis ini kita voting bareng.',
    },
  ],
  votingSecretStart: [
    {
      id: 'voting_secret_start',
      text: 'Voting rahasia dimulai ya. Oper HP satu-satu, pilih diam-diam dan jangan disebut dulu.',
    },
  ],
  votingTie: [
    {
      id: 'voting_tie_1',
      text: 'Suaranya seri nih, jadi nggak ada yang dieksekusi hari ini.',
    },
  ],
  votingNoExecution: [
    {
      id: 'voting_none_1',
      text: 'Warga memilih nahan diri dulu, jadi hari ini nggak ada yang dieksekusi.',
    },
  ],
  votingExecutedIntro: [
    {
      id: 'voting_executed_1',
      text: 'Oke, keputusan warga udah keluar. Satu orang harus ninggalin Desa Kabut hari ini.',
    },
  ],
  hunterTrigger: [
    {
      id: 'hunter_trigger_1',
      text: 'Eits, tunggu dulu! Pemburu gugur, tapi dia masih punya satu tembakan terakhir.',
    },
  ],
  voiceSample: {
    id: 'voice_sample',
    text: 'Halo, selamat datang di Desa Kabut. Santai aja, di balik kabut... yang paling ramah bisa jadi pemangsa.',
  },
};

export interface TutorialStepScript extends ScriptEntry {
  stepNumber: number;
  title: string;
  shortGuide: string;
  badge: string;
}

/**
 * Tutorial Pengenalan & Cara Bermain Desa Kabut (ditampilkan di Beranda
 * sebagai panduan visual 2 kolom dan Voice Tutor interaktif).
 */
export const TUTORIAL_SCRIPTS: TutorialStepScript[] = [
  {
    stepNumber: 1,
    id: 'tutor_step_1',
    title: 'Apa Itu Desa Kabut?',
    badge: 'Konsep Game',
    shortGuide:
      'Game tebak peran & adu argumen untuk 5–25 pemain. Tiap orang dapat peran rahasia: Tim Warga mencari penyamar, Tim Werewolf berburu diam-diam di malam hari, dan Tim Netral punya misi unik sendiri.',
    text: 'Jadi gini, Desa Kabut itu game tebak peran dan adu argumen buat lima sampai dua puluh lima orang. Tiap pemain dapat peran rahasia... Tim Warga cari penyamar, Werewolf berburu diam-diam pas malam, dan Tim Netral punya misi unik sendiri.',
  },
  {
    stepNumber: 2,
    id: 'tutor_step_2',
    title: 'Pilih Mode & Rebut Kartu',
    badge: 'Mulai Main',
    shortGuide:
      'Bisa main Satu Device (oper 1 HP) atau Mode Online lewat kode room 4 huruf. Atur peran dan durasi waktu di awal, lalu rebut satu kartu tertutup—pakai ikon mata untuk mengintip dan menutup peranmu.',
    text: 'Mainnya fleksibel banget. Bisa pakai satu HP dioper bareng pas nongkrong, atau mode online di HP masing-masing lewat kode room empat huruf. Atur peran sama waktunya di awal, lalu rebut satu kartu tertutup buat lihat peranmu.',
  },
  {
    stepNumber: 3,
    id: 'tutor_step_3',
    title: 'Aksi Rahasia di Malam Hari',
    badge: 'Fase Malam',
    shortGuide:
      'Saat desa tertidur, para Werewolf berdiskusi dan memilih mangsa. Peramal mengintip peran pasti satu pemain, Dokter melindungi warga dari serangan, dan peran khusus lain memakai kemampuannya.',
    text: 'Pas malam tiba, semua tidur dulu. Di balik layar, para Werewolf diskusi dan pilih mangsa. Sementara itu, Peramal bisa intip peran pasti satu pemain, Dokter kasih perlindungan, dan peran lain pakai kemampuannya.',
  },
  {
    stepNumber: 4,
    id: 'tutor_step_4',
    title: 'Fajar & Diskusi Adu Argumen',
    badge: 'Fase Pagi',
    shortGuide:
      'Pagi hari diumumkan siapa yang gugur semalam (hanya fraksinya yang ditampilkan, peran asli tetap rahasia). Selama timer diskusi berjalan, warga saling bertanya, memberi petunjuk, dan menebak siapa yang berbohong.',
    text: 'Begitu pagi datang, desa ngumumin siapa yang gugur semalam. Nah, di sinilah serunya... semua warga yang hidup dikasih waktu buat diskusi, saling tanya, dan nebak siapa yang lagi bohong.',
  },
  {
    stepNumber: 5,
    id: 'tutor_step_5',
    title: 'Voting Rahasia & Penentu Seri',
    badge: 'Voting Siang',
    shortGuide:
      'Setelah diskusi selesai, tiap warga memilih satu tersangka secara rahasia (atau abstain). Suara terbanyak dieksekusi! Bila seri, Kepala Desa mendapat waktu khusus memilih siapa yang gugur di antara yang seri.',
    text: 'Habis diskusi selesai, langsung lanjut voting rahasia. Tiap warga pilih satu tersangka tanpa ketahuan yang lain, dan suara terbanyak bakal dieksekusi. Kalau hasilnya seri, Kepala Desa dikasih waktu khusus buat mutusin siapa yang gugur.',
  },
  {
    stepNumber: 6,
    id: 'tutor_step_6',
    title: 'Syarat Menang Tiap Tim',
    badge: 'Kemenangan',
    shortGuide:
      'Malam dan Siang terus berulang sampai satu kubu menang! Tim Warga menang jika semua ancaman tersingkir, Werewolf menang saat jumlahnya menyamai atau melebihi warga, dan Netral menang lewat misi khususnya.',
    text: 'Malam dan siang bakal terus muter sampai ada yang menang. Warga menang kalau semua ancaman habis, Werewolf menang kalau jumlahnya udah imbang atau lebih banyak dari warga, dan Netral menang kalau misi khususnya beres. Yuk langsung main!',
  },
];

export const NIGHT_STEP_SCRIPTS: Record<NightStepId, NarratorCue> = {
  peniru: {
    wake: [
      {
        id: 'wake_peniru',
        text: 'Peniru, buka mata bentar yuk. Pilih satu warga yang perannya mau kamu tiru kalau dia gugur nanti.',
      },
    ],
    sleep: [
      {
        id: 'sleep_peniru',
        text: 'Oke Peniru, tutup mata lagi ya.',
      },
    ],
  },
  cupid: {
    wake: [
      {
        id: 'wake_cupid',
        text: 'Cupid, bangun bentar yuk. Pilih dua warga buat jadi pasangan kekasih malam ini.',
      },
    ],
    sleep: [
      {
        id: 'sleep_cupid',
        text: 'Sip Cupid, simpan rahasianya dan tutup mata lagi ya.',
      },
    ],
  },
  anak_liar: {
    wake: [
      {
        id: 'wake_anak_liar',
        text: 'Anak Liar, buka mata dulu ya. Pilih satu panutanmu... selama dia aman, kamu tetap di tim warga.',
      },
    ],
    sleep: [
      {
        id: 'sleep_anak_liar',
        text: 'Oke Anak Liar, boleh tutup mata lagi.',
      },
    ],
  },
  tukang: {
    wake: [
      {
        id: 'wake_tukang',
        text: 'Para Tukang, buka mata bentar yuk, saling kenalan dulu. Kalian sesama warga asli kok.',
      },
    ],
    sleep: [
      {
        id: 'sleep_tukang',
        text: 'Udah kenal kan? Yuk para Tukang, tutup mata lagi.',
      },
    ],
  },
  antek: {
    wake: [
      {
        id: 'wake_antek',
        text: 'Antek, bangun diam-diam ya. Intip siapa aja Werewolf di desa ini, tapi mereka nggak tau kamu.',
      },
    ],
    sleep: [
      {
        id: 'sleep_antek',
        text: 'Oke Antek, tutup mata lagi ya.',
      },
    ],
  },
  peramal: {
    wake: [
      {
        id: 'wake_peramal_1',
        text: 'Peramal, buka mata dulu yuk. Mau intip peran siapa malam ini?',
      },
      {
        id: 'wake_peramal_2',
        text: 'Peramal, bangun bentar ya. Siapa nih yang paling bikin kamu curiga malam ini?',
      },
    ],
    sleep: [
      {
        id: 'sleep_peramal',
        text: 'Udah kebaca kan? Simpan baik-baik ya Peramal, tutup mata lagi.',
      },
    ],
  },
  dokter: {
    wake: [
      {
        id: 'wake_dokter_1',
        text: 'Dokter, bangun yuk. Pilih satu warga yang mau kamu lindungi malam ini.',
      },
      {
        id: 'wake_dokter_2',
        text: 'Dokter, buka mata bentar ya. Siapa yang mau kamu jaga sampai pagi nanti?',
      },
    ],
    sleep: [
      {
        id: 'sleep_dokter',
        text: 'Makasih Dokter, silakan tutup mata lagi ya.',
      },
    ],
  },
  pengawal: {
    wake: [
      {
        id: 'wake_pengawal',
        text: 'Pengawal, buka mata bentar yuk. Pilih satu warga yang mau kamu jaga malam ini.',
      },
    ],
    sleep: [
      {
        id: 'sleep_pengawal',
        text: 'Oke Pengawal, boleh tutup mata lagi.',
      },
    ],
  },
  werewolf_pack: {
    wake: [
      {
        id: 'wake_werewolf_1',
        text: 'Bulan udah memerah nih... para Werewolf, buka mata kalian dan pilih mangsa malam ini pelan-pelan.',
      },
      {
        id: 'wake_werewolf_2',
        text: 'Waktunya berburu. Para Werewolf, bangun bareng dan sepakati target malam ini ya.',
      },
    ],
    sleep: [
      {
        id: 'sleep_werewolf',
        text: 'Oke para Werewolf, tutup mata lagi ya, jangan sampai ketahuan.',
      },
    ],
  },
  serigala_putih: {
    wake: [
      {
        id: 'wake_serigala_putih',
        text: 'Malam genap nih. Serigala Putih, bangun sendirian yuk... mau singkirin sesama serigala malam ini?',
      },
    ],
    sleep: [
      {
        id: 'sleep_serigala_putih',
        text: 'Oke Serigala Putih, tutup mata lagi ya.',
      },
    ],
  },
  pembunuh_berantai: {
    wake: [
      {
        id: 'wake_pembunuh_berantai',
        text: 'Pembunuh Berantai, bangun pelan-pelan ya. Pilih satu target buat malam ini.',
      },
    ],
    sleep: [
      {
        id: 'sleep_pembunuh_berantai',
        text: 'Sip, Pembunuh Berantai tutup mata lagi ya.',
      },
    ],
  },
  penyihir: {
    wake: [
      {
        id: 'wake_penyihir',
        text: 'Penyihir, buka mata dulu yuk. Lihat siapa yang terancam malam ini, mau pakai ramuan atau disimpan aja?',
      },
    ],
    sleep: [
      {
        id: 'sleep_penyihir',
        text: 'Oke Penyihir, simpan ramuanmu dan tutup mata lagi ya.',
      },
    ],
  },
  peniup_seruling: {
    wake: [
      {
        id: 'wake_peniup_seruling',
        text: 'Peniup Seruling, bangun bentar yuk. Pilih dua warga yang mau kamu pesona malam ini.',
      },
    ],
    sleep: [
      {
        id: 'sleep_peniup_seruling',
        text: 'Sip Peniup Seruling, boleh tutup mata lagi.',
      },
    ],
  },
};

export function pickScriptEntry(options: ScriptEntry[], seed?: number): ScriptEntry {
  if (options.length === 0) return { id: '', text: '' };
  if (seed !== undefined) {
    return options[Math.abs(seed) % options.length];
  }
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Collects every static script entry for pre-generating soft studio neural voice-overs.
 */
export function getAllStaticScriptEntries(): ScriptEntry[] {
  const entries: ScriptEntry[] = [
    ...GENERAL_SCRIPTS.nightFall,
    ...GENERAL_SCRIPTS.dawnBreak,
    ...GENERAL_SCRIPTS.peacefulMorning,
    ...GENERAL_SCRIPTS.tragicMorningIntro,
    ...GENERAL_SCRIPTS.votingStart,
    ...GENERAL_SCRIPTS.votingSecretStart,
    ...GENERAL_SCRIPTS.votingTie,
    ...GENERAL_SCRIPTS.votingNoExecution,
    ...GENERAL_SCRIPTS.votingExecutedIntro,
    ...GENERAL_SCRIPTS.hunterTrigger,
    GENERAL_SCRIPTS.voiceSample,
    ...TUTORIAL_SCRIPTS,
  ];

  for (const cue of Object.values(NIGHT_STEP_SCRIPTS)) {
    entries.push(...cue.wake, ...cue.sleep);
  }

  return entries;
}
