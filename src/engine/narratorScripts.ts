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
 * Naskah narator bernuansa bercerita yang lembut, mengalir, dan natural
 * (bukan bahasa tulis yang kaku). Setiap entri memiliki ID unik agar dapat
 * memutar audio Voice Over neural lembut di /audio/vo/{id}.mp3 bila tersedia.
 */
export const GENERAL_SCRIPTS = {
  nightFall: [
    {
      id: 'night_fall_1',
      text: 'Malam mulai turun di Desa Kabut. Pelan-pelan, semua warga silakan tutup mata.',
    },
    {
      id: 'night_fall_2',
      text: 'Kabut tebal kembali menyelimuti desa. Semuanya, pejamkan mata kalian sekarang.',
    },
    {
      id: 'night_fall_3',
      text: 'Bulan sudah tinggi di balik hutan pinus. Semua pemain, tutup mata rapat-rapat.',
    },
  ],
  dawnBreak: [
    {
      id: 'dawn_break_1',
      text: 'Fajar mulai menyingsing di balik pepohonan. Semua warga, silakan buka mata.',
    },
    {
      id: 'dawn_break_2',
      text: 'Kabut pagi perlahan menyingkir. Semuanya, buka mata kalian dan lihat siapa yang masih bersama kita.',
    },
  ],
  peacefulMorning: [
    {
      id: 'peaceful_morning_1',
      text: 'Syukurlah, semalam berlalu dengan tenang. Tidak ada warga yang gugur pagi ini.',
    },
    {
      id: 'peaceful_morning_2',
      text: 'Pagi yang melegakan di Desa Kabut. Semua warga bangun dengan selamat.',
    },
  ],
  tragicMorningIntro: [
    {
      id: 'tragic_morning_1',
      text: 'Namun, pagi ini membawa kabar duka untuk Desa Kabut.',
    },
  ],
  votingStart: [
    {
      id: 'voting_start_1',
      text: 'Waktunya berdiskusi. Ingat, di balik kabut, yang paling ramah bisa jadi pemangsa. Setelah siap, kita mulai voting rahasia satu per satu.',
    },
    {
      id: 'voting_start_2',
      text: 'Silakan saling bertanya dan mengamati. Begitu diskusi selesai, tiap warga akan memilih secara rahasia.',
    },
  ],
  votingSecretStart: [
    {
      id: 'voting_secret_start',
      text: 'Voting rahasia dimulai. Oper perangkat satu per satu, dan jangan sebutkan pilihanmu sampai semua selesai.',
    },
  ],
  votingTie: [
    {
      id: 'voting_tie_1',
      text: 'Suara warga terbelah seri. Tidak ada yang dieksekusi hari ini.',
    },
  ],
  votingNoExecution: [
    {
      id: 'voting_none_1',
      text: 'Warga memilih menahan diri. Tidak ada yang dieksekusi hari ini.',
    },
  ],
  votingExecutedIntro: [
    {
      id: 'voting_executed_1',
      text: 'Keputusan warga sudah bulat. Satu nama telah dipilih untuk meninggalkan Desa Kabut.',
    },
  ],
  hunterTrigger: [
    {
      id: 'hunter_trigger_1',
      text: 'Tunggu dulu. Pemburu gugur, tapi ia masih punya satu tembakan terakhir.',
    },
  ],
  voiceSample: {
    id: 'voice_sample',
    text: 'Selamat datang di Desa Kabut. Di balik kabut, yang paling ramah bisa jadi pemangsa.',
  },
};

export interface TutorialStepScript extends ScriptEntry {
  stepNumber: number;
  title: string;
  shortGuide: string;
  badge: string;
}

/**
 * Tutorial Cara Bermain (ditampilkan di layar awal sebelum mulai,
 * tersedia dalam bentuk panduan visual 2 kolom dan Voice Over lembut).
 */
export const TUTORIAL_SCRIPTS: TutorialStepScript[] = [
  {
    stepNumber: 1,
    id: 'tutor_step_1',
    title: 'Atur Pemain & Peran',
    badge: 'Persiapan',
    shortGuide:
      'Kumpulkan 5 sampai 25 teman dengan satu HP. Pilih jumlah pemain, gunakan tombol Atur Otomatis untuk komposisi seimbang, lalu isi nama tiap peserta.',
    text: 'Langkah pertama, persiapan. Kumpulkan lima sampai dua puluh lima teman cukup dengan satu perangkat. Pilih jumlah pemain, atur komposisi peran atau klik Atur Otomatis, lalu masukkan nama kalian.',
  },
  {
    stepNumber: 2,
    id: 'tutor_step_2',
    title: 'Ambil Kartu Rahasia',
    badge: 'Bagi Peran',
    shortGuide:
      'Oper perangkat bergantian. Tiap pemain memilih satu kartu tertutup di meja, buka untuk melihat perannya secara diam-diam, lalu sembunyikan lagi.',
    text: 'Langkah kedua, ambil kartu rahasia. Oper perangkat satu per satu. Pilih satu kartu tertutup, lihat peranmu diam-diam, lalu sembunyikan kembali sebelum mengoper ke teman berikutnya.',
  },
  {
    stepNumber: 3,
    id: 'tutor_step_3',
    title: 'Tutup Mata di Malam Hari',
    badge: 'Fase Malam',
    shortGuide:
      'Semua pemain tutup mata. Narator akan memanggil tiap peran bergantian: Werewolf memilih mangsa saat bulan memerah, Peramal menerawang, dan Dokter melindungi.',
    text: 'Langkah ketiga, fase malam. Semua pemain menutup mata. Narator akan memanggil tiap peran bergantian. Saat bulan memerah, para Werewolf bangun memilih korban, Peramal menerawang, dan Dokter memberi perlindungan.',
  },
  {
    stepNumber: 4,
    id: 'tutor_step_4',
    title: 'Fajar & Diskusi Warga',
    badge: 'Fase Pagi',
    shortGuide:
      'Matahari terbit mengumumkan siapa yang gugur semalam beserta perannya. Warga yang selamat berdiskusi, saling bertanya, dan mencari siapa yang berbohong.',
    text: 'Langkah keempat, pagi tiba. Desa akan mengumumkan siapa yang gugur semalam beserta perannya. Sekarang waktunya berdiskusi, saling mengamati, dan mencari siapa yang menyamar.',
  },
  {
    stepNumber: 5,
    id: 'tutor_step_5',
    title: 'Voting Rahasia Per Orang',
    badge: 'Voting Siang',
    shortGuide:
      'Oper HP satu per satu untuk memilih satu tersangka secara rahasia tanpa diucapkan. Setelah pemain terakhir selesai, rekap suara terbanyak baru dibuka.',
    text: 'Langkah kelima, voting rahasia. Oper perangkat satu per satu agar tiap warga memilih secara rahasia. Jangan beri tahu pilihanmu, karena suara terbanyak baru akan dibuka setelah semua selesai memilih.',
  },
  {
    stepNumber: 6,
    id: 'tutor_step_6',
    title: 'Syarat Menang Tim',
    badge: 'Kemenangan',
    shortGuide:
      'Tim Warga menang jika semua ancaman tersingkir. Tim Werewolf menang saat jumlah mereka menyamai atau melebihi warga. Peran Netral punya misi unik sendiri.',
    text: 'Langkah terakhir, syarat menang. Tim Warga menang jika semua Werewolf dan ancaman berhasil disingkirkan. Sebaliknya, Werewolf menang saat jumlah mereka menyamai atau melebihi warga. Selamat bermain di Desa Kabut.',
  },
];

export const NIGHT_STEP_SCRIPTS: Record<NightStepId, NarratorCue> = {
  peniru: {
    wake: [
      {
        id: 'wake_peniru',
        text: 'Peniru, buka matamu pelan-pelan. Pilih satu warga yang perannya ingin kamu tiru bila ia gugur nanti.',
      },
    ],
    sleep: [
      {
        id: 'sleep_peniru',
        text: 'Baik, Peniru, silakan tutup matamu kembali.',
      },
    ],
  },
  cupid: {
    wake: [
      {
        id: 'wake_cupid',
        text: 'Cupid, bangunlah. Pilih dua warga untuk disatukan menjadi sepasang kekasih malam ini.',
      },
    ],
    sleep: [
      {
        id: 'sleep_cupid',
        text: 'Cupid, simpan rahasia mereka dan kembali terlelap.',
      },
    ],
  },
  anak_liar: {
    wake: [
      {
        id: 'wake_anak_liar',
        text: 'Anak Liar, silakan bangun. Pilih satu panutan. Selama ia bertahan, kamu tetap di pihak warga.',
      },
    ],
    sleep: [
      {
        id: 'sleep_anak_liar',
        text: 'Anak Liar, pejamkan kembali matamu.',
      },
    ],
  },
  tukang: {
    wake: [
      {
        id: 'wake_tukang',
        text: 'Para Tukang, buka mata kalian sebentar dan saling mengenal. Kalian adalah sesama warga sejati.',
      },
    ],
    sleep: [
      {
        id: 'sleep_tukang',
        text: 'Para Tukang, silakan tutup mata kembali.',
      },
    ],
  },
  antek: {
    wake: [
      {
        id: 'wake_antek',
        text: 'Antek, bangunlah diam-diam. Lihat siapa saja para Werewolf di desa ini, tanpa mereka mengenalimu.',
      },
    ],
    sleep: [
      {
        id: 'sleep_antek',
        text: 'Antek, tutup kembali matamu.',
      },
    ],
  },
  peramal: {
    wake: [
      {
        id: 'wake_peramal_1',
        text: 'Peramal, silakan buka matamu. Pilih satu warga yang ingin kamu terawang di balik kabut malam ini.',
      },
      {
        id: 'wake_peramal_2',
        text: 'Peramal, bangunlah pelan-pelan. Siapa yang paling membuatmu penasaran malam ini?',
      },
    ],
    sleep: [
      {
        id: 'sleep_peramal',
        text: 'Peramal, simpan penglihatanmu baik-baik, lalu tutup kembali matamu.',
      },
    ],
  },
  dokter: {
    wake: [
      {
        id: 'wake_dokter_1',
        text: 'Dokter, bangunlah. Pilih satu warga yang ingin kamu lindungi sampai fajar tiba.',
      },
      {
        id: 'wake_dokter_2',
        text: 'Dokter, silakan buka mata. Siapa yang akan kamu jaga malam ini?',
      },
    ],
    sleep: [
      {
        id: 'sleep_dokter',
        text: 'Terima kasih, Dokter. Silakan tutup matamu kembali.',
      },
    ],
  },
  pengawal: {
    wake: [
      {
        id: 'wake_pengawal',
        text: 'Pengawal, bangunlah. Pilih satu warga yang siap kamu jaga dengan nyawamu malam ini.',
      },
    ],
    sleep: [
      {
        id: 'sleep_pengawal',
        text: 'Pengawal, kembali pejamkan matamu.',
      },
    ],
  },
  werewolf_pack: {
    wake: [
      {
        id: 'wake_werewolf_1',
        text: 'Bulan mulai memerah. Para Werewolf, buka mata kalian dan sepakati mangsa malam ini dengan tenang.',
      },
      {
        id: 'wake_werewolf_2',
        text: 'Kabut berubah dingin. Para Werewolf, bangunlah bersama kawananmu dan tentukan pilihan kalian.',
      },
    ],
    sleep: [
      {
        id: 'sleep_werewolf',
        text: 'Para Werewolf, sembunyikan jejak kalian dan tutup mata kembali.',
      },
    ],
  },
  serigala_putih: {
    wake: [
      {
        id: 'wake_serigala_putih',
        text: 'Malam genap telah tiba. Serigala Putih, bangunlah sendirian. Tentukan apakah kamu ingin menyingkirkan sesama serigala malam ini.',
      },
    ],
    sleep: [
      {
        id: 'sleep_serigala_putih',
        text: 'Serigala Putih, silakan tutup matamu kembali.',
      },
    ],
  },
  pembunuh_berantai: {
    wake: [
      {
        id: 'wake_pembunuh_berantai',
        text: 'Pembunuh Berantai, bangunlah dalam senyap. Pilih satu target untuk malam ini.',
      },
    ],
    sleep: [
      {
        id: 'sleep_pembunuh_berantai',
        text: 'Pembunuh Berantai, kembali tutup matamu.',
      },
    ],
  },
  penyihir: {
    wake: [
      {
        id: 'wake_penyihir',
        text: 'Penyihir, silakan bangun. Lihat siapa yang terancam malam ini, dan putuskan apakah ramuanmu akan digunakan.',
      },
    ],
    sleep: [
      {
        id: 'sleep_penyihir',
        text: 'Penyihir, simpan ramuanmu dan tutup kembali matamu.',
      },
    ],
  },
  peniup_seruling: {
    wake: [
      {
        id: 'wake_peniup_seruling',
        text: 'Peniup Seruling, bangunlah. Pilih dua warga untuk terpesona oleh alunan serulingmu malam ini.',
      },
    ],
    sleep: [
      {
        id: 'sleep_peniup_seruling',
        text: 'Peniup Seruling, hentikan alunanmu dan kembali tutup mata.',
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
