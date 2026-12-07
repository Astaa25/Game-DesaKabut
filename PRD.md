# PRD: Desa Kabut (Werewolf Web)

> *“Di balik kabut, yang paling ramah bisa jadi pemangsa.”*

| | |
|---|---|
| Versi dokumen | 1.2 |
| Tanggal | 6 Desember 2026 |
| Penulis | Abrar Astafaraiz |
| Status | Draf untuk disepakati |
| Bahasa produk | Indonesia |
| Nama sebelumnya | Malam Serigala |

**Perubahan di versi 1.2**

- Mengganti nama produk menjadi **Desa Kabut** beserta tagline resmi (*“Di balik kabut, yang paling ramah bisa jadi pemangsa.”*) agar lebih menyatu dengan latar hutan pinus berkabut, suasana misterius, dan bulan merah.
- Menambahkan spesifikasi **Splash Screen** (animasi pembuka berdurasi singkat, tampil sekali per sesi, dapat dilewati dengan ketukan).
- Menambahkan spesifikasi **Animasi Tiap Loading dan Transisi** untuk seluruh titik tunggu di mode satu device maupun mode online (fase bulan, kocok kartu, gerhana malam, fajar resolusi, hitung voting, koneksi room, layar tidur desa, dan *skeleton shimmer*).
- Menambahkan prinsip performa dan aksesibilitas animasi (opsi Mode Cepat, `aria-live`, serta kepatuhan `prefers-reduced-motion`).

**Perubahan di versi 1.1**

- Jumlah peserta tidak lagi dibatasi 5 sampai 16, tetapi 5 sampai 25.
- Alur pengaturan dibuat bertahap: jumlah peserta, komposisi peran (plus dan minus), nama peserta, lalu pemilihan kartu.
- Peran dibagi lewat kartu tertutup yang dipilih sendiri oleh tiap pemain, bukan dibagikan otomatis.
- Batas jumlah werewolf dan peran lain dihitung dinamis dari jumlah peserta (bagian 7.6).

## 1. Ringkasan

**Desa Kabut** (*“Di balik kabut, yang paling ramah bisa jadi pemangsa.”*) adalah game sosial deduksi Werewolf berbasis web. Satu aplikasi melayani dua cara main:

1. **Mode satu device**: semua pemain berkumpul, satu perangkat dioper bergantian untuk membuka kartu peran dan memilih aksi malam. Narator suara otomatis membacakan jalannya malam.
2. **Mode online**: tiap pemain memakai perangkatnya sendiri dan masuk ke room dengan kode 4 huruf, tanpa login. Peran hanya terlihat di layar pemiliknya.

Produk gratis, dibuka lewat browser (HP sebagai target utama), dipasang di Vercel, dan dibagikan ke teman-teman maupun umum.

## 2. Latar belakang dan masalah

- Werewolf biasanya butuh satu orang sebagai moderator yang tidak ikut bermain, padahal banyak kelompok kekurangan orang.
- Versi kartu fisik repot dibagi dan sering bocor (kartu terlihat, moderator salah urus giliran).
- Aplikasi yang ada umumnya berbahasa Inggris, penuh iklan, atau mewajibkan akun.

**Peluang:** moderator digantikan narator suara otomatis sehingga semua orang bisa ikut main, tanpa akun, tanpa iklan, dengan tampilan dan animasi yang membuat suasananya terasa.

## 3. Tujuan dan metrik sukses

| Tujuan | Metrik | Target awal |
|---|---|---|
| Cepat dimulai | Waktu dari buka web sampai kartu pertama dipilih (8 pemain) | di bawah 2 menit |
| Game selesai | Persentase game yang sampai layar akhir | di atas 80% |
| Mudah dipahami | Pemain baru bisa main tanpa dijelaskan lagi | 8 dari 10 uji coba |
| Stabil online | Room yang selesai tanpa pemain terputus permanen | di atas 90% |
| Ringan | Waktu muat awal (termasuk splash) di HP kelas menengah dengan 4G | di bawah 3 detik |

**Bukan tujuan:** akun dan profil, peringkat global, monetisasi, dan chat suara bawaan.

## 4. Pengguna dan skenario

- **Kelompok teman di satu ruangan** (kelas, asrama, kumpul keluarga), 5 sampai 25 orang, satu HP. Skenario utama mode satu device.
- **Teman yang terpisah tempat**, masing-masing dengan HP sendiri, berdiskusi lewat panggilan suara di aplikasi lain. Skenario utama mode online.
- **Pemain baru** yang belum hafal peran: butuh panduan peran singkat di dalam game.

## 5. Cakupan dan rilis

| Rilis | Isi |
|---|---|
| **v1** | Mode satu device, peran inti (Werewolf, Warga, Peramal, Dokter), narator suara otomatis, tema dan latar visual, **splash screen & animasi loading/transisi inti**, deploy Vercel |
| **v2** | Semua peran tambahan dan sistemnya, panduan peran, setelan lobi lengkap (termasuk opsi Mode Cepat) |
| **v3** | Mode online (room kode 4 huruf), sinkronisasi realtime, reconnect, **animasi loading koneksi room & layar tidur malam** |
| **v4** | PWA (bisa di-install), chat teks di fase siang, mode penonton, statistik ringan |

Catatan: versi satu device yang sudah ada menjadi dasar v1.

## 6. Fitur

### 6.1 Mode satu device

Alur dibuat bertahap (wizard) agar setiap layar pendek dan pemain tidak perlu menggulir panjang ke bawah. Semua langkah setelah Langkah 1 menyesuaikan jumlah peserta yang dipilih. Perpindahan tiap langkah disertai transisi kabut ringan (bagian 8.3).

**Langkah 1: Jumlah peserta**

- Pilih jumlah peserta dengan tombol plus dan minus: minimal 5, maksimal 25. Tidak ada batas lain.
- Di layar yang sama ada setelan narator manusia (default mati, jadi narator suara otomatis), opsi **Sembunyikan Peran yang Mati** (default mati), dan **Mode Cepat**.
- Setelah jumlah ditentukan, tekan Lanjut.

**Langkah 2: Komposisi peran (dinamis)**

- Setiap peran punya kontrol plus dan minus dalam satu kisi padat dua kolom, dikelompokkan per tim, bukan daftar panjang.
- Batas maksimum werewolf mengikuti `floor(jumlah peserta / 3)`. Contoh: 8 peserta maksimal 2, 15 peserta maksimal 5, 25 peserta maksimal 8. Tombol plus berhenti di batas itu, dan batas langsung berubah jika jumlah peserta diubah.
- Penghitung "Kartu terpakai X dari N" selalu terlihat. Warga mengisi sisa kartu secara otomatis dan tidak diatur manual.
- Jika kartu sudah penuh, tombol plus peran lain dinonaktifkan dan alasannya ditampilkan.
- Batas tiap peran ada di bagian 7.6. Tombol "Atur otomatis" mengisi komposisi yang disarankan untuk jumlah peserta itu.

**Langkah 3: Nama peserta**

- Layar menampilkan kolom nama sebanyak jumlah peserta (misalnya 15 kolom), bernomor, dalam dua kolom. Tombol Enter pindah ke kolom berikutnya.
- Tombol "Isi otomatis" (Pemain 1, Pemain 2, dan seterusnya) untuk mencoba cepat. Nama harus unik dan tidak kosong.
- Urutan giliran mengikuti urutan nama, dengan opsi "Acak urutan giliran".

**Langkah 4: Pilih kartu**

- Sebelum giliran pertama, animasi kocok tumpukan kartu singkat menyebarkan kartu tertutup ke meja.
- Layar menyebut giliran, misalnya "Giliran Abrar". Di meja ada kartu tertutup sebanyak kartu yang tersisa (N pada giliran pertama, N dikurangi 1 pada giliran kedua, dan seterusnya), tersusun dalam kisi.
- Pemain memilih satu kartu. Kartu terpilih menyala, lalu pemain menekan "Buka kartu". Kartu membalik tiga dimensi dan menampilkan peran beserta kemampuan singkatnya.
- Pemain menekan "Sembunyikan": kartu membalik kembali dan keluar dari meja, lalu layar beralih ke pemain berikutnya.
- Susunan kartu diacak ulang setiap giliran dengan animasi geser singkat, supaya pemain lain tidak bisa menebak kartu mana yang sudah diambil.
- Peran sebenarnya sudah diacak di awal. Posisi kartu hanya tampilan, sehingga setiap pemain punya peluang yang sama.
- Kisi memakai `ceil(akar N)` kolom dengan ukuran kartu menyesuaikan lebar layar, area sentuh minimal 44 px, sehingga 25 kartu tetap muat di HP.
- Sesama werewolf dan peran yang saling mengenal (Tukang, Antek) diperkenalkan pada malam pertama, bukan saat memilih kartu, karena pemain belum semua memilih.

**Langkah 5: Jalannya permainan**

1. **Malam:** transisi gerhana turun, narator menyuruh tutup mata, lalu memanggil peran satu per satu sesuai urutan (bagian 7.3). Werewolf bangun bersama, bulan memerah, layar menampilkan nama sesama werewolf, lalu mereka menyepakati satu korban. Peran yang sudah mati dilewati.
2. **Pagi:** transisi fajar menyingsing mengiringi penyelesaian aksi malam, lalu pengumuman korban beserta perannya.
3. **Voting rahasia per orang:** pemain berdiskusi terlebih dahulu, lalu perangkat dioper satu per satu ke tiap pemain hidup untuk memilih target (atau abstain) secara rahasia tanpa ditampilkan atau diumumkan. Baru setelah pemain terakhir mengunci suaranya, animasi hitung suara (*Cincin Purnama*) muncul lalu menampilkan rekapitulasi suara terbanyak serta peran yang dieksekusi. Suara Kepala Desa otomatis bernilai 2 dan menjadi penentu bila seri.
4. **Akhir:** pemenang diumumkan, semua peran dibuka, ada tombol main lagi.

### 6.2 Mode online

1. **Buat room:** host menekan "Buat room" (tampil animasi loading gerbang desa), mendapat kode 4 huruf (tanpa huruf yang mudah tertukar seperti I dan O) dan tautan gabung.
2. **Gabung:** pemain memasukkan kode dan nama, tanpa login. Nama unik dalam satu room.
3. **Lobi:** daftar pemain realtime dengan *skeleton shimmer* saat memuat awal. Jumlah peserta mengikuti pemain yang bergabung (maksimal 25). Host mengatur komposisi peran dengan kontrol plus dan minus yang sama seperti mode satu device, dan batas werewolf berubah dinamis ketika pemain masuk atau keluar. Pemain bisa menandai "siap".
4. **Mulai dan pilih kartu:** host menekan mulai (minimal 5 pemain). Animasi kocok kartu singkat tampil, lalu setiap pemain melihat kartu tertutup di layarnya sendiri dan memilih satu. Karena semua memilih bersamaan, posisi kartu hanya efek tampilan: peran diundi acak oleh server dari sisa tumpukan saat kartu dipilih, dan hanya terlihat oleh pemiliknya.
5. **Malam:** pengumuman umum ("Malam tiba") berbunyi serempak. Aksi peran muncul **hanya di layar pemilik peran**; pemain yang tidak bertugas melihat **layar tidur beranimasi** agar layar terasa hidup dan tidak membocorkan siapa yang sedang beraksi. Werewolf melihat daftar teman sesama werewolf dan memilih target bersama (mayoritas, kalau tidak sepakat sampai batas waktu maka diundi di antara pilihan terbanyak).
6. **Pagi dan voting:** semua pemain hidup memilih lewat device masing-masing. Selama menunggu pemain lain, status pemilih yang belum selesai berdenyut lembut. Hasil dihitung server.
7. **Batas waktu:** setiap fase punya timer yang bisa diatur host. Aksi yang tidak dikirim sampai habis waktu dianggap dilewati.
8. **Reconnect:** pemain yang terputus melihat animasi menyambungkan kembali, dan bisa masuk lagi dengan kode serta nama yang sama untuk kembali ke perannya. Host yang terputus lama dialihkan otomatis ke pemain lain.
9. **Room kedaluwarsa:** room tanpa aktivitas dihapus otomatis setelah beberapa jam.

**Peran rahasia:** peran, aksi malam, dan pilihan werewolf tidak pernah dikirim ke perangkat yang tidak berhak (lihat bagian 10.3).

### 6.3 Narator suara otomatis (Voice Over)

- Menggunakan rekaman audio **Voice Over Neural studio** bawaan (2 pilihan karakter: **Gadis — Lembut & Natural** sebagai default dan **Ardi — Tenang & Hangat**) disertai efek *chime* lembut berbasis Web Audio API agar suara mengalir natural dan tidak terdengar kaku/robotik.
- Tersedia cadangan **Web Speech API** (`id-ID`) dengan pemeringkatan suara otomatis (memprioritaskan suara natural/Google/Neural dan menghindari suara SAPI kaku) untuk pengumuman nama dinamis atau bila pengguna memilih suara browser.
- Naskah bercerita yang mengalir disimpan di satu berkas (`src/engine/narratorScripts.ts`) dengan variasi kalimat supaya tidak monoton.
- **Mode satu device:** narasi memanggil peran ("Bulan mulai memerah. Para Werewolf, buka mata kalian...") dan layar menunggu aksi.
- **Mode online:** hanya pengumuman umum yang disuarakan (malam tiba, pagi tiba, korban, hasil voting). Panggilan peran muncul sebagai teks privat di layar pemiliknya, dengan nada notifikasi halus, agar tidak membocorkan siapa yang sedang beraksi.
- **Setelan suara online:** semua perangkat, hanya perangkat host (cocok jika pemain berkumpul di satu ruangan dengan HP masing-masing), atau mati.
- **Cadangan:** bila audio gagal dimuat, naskah selalu tampil penuh sebagai teks di layar dan permainan tetap berjalan.
- Narator manusia tetap bisa dinyalakan: naskah tampil di layar dan narator membacakannya sendiri.

## 7. Sistem peran dan aturan

### 7.1 Katalog peran

**Tim Warga** (menang bila semua ancaman tersingkir)

| Peran | Kemampuan | Aktif |
|---|---|---|
| Warga | Tidak punya kemampuan. Andalkan diskusi dan voting. | Siang |
| Peramal | Memeriksa satu pemain, mendapat tahu peran pastinya secara tepat. | Tiap malam |
| Dokter | Melindungi satu pemain dari serangan malam. Tidak boleh melindungi orang yang sama dua malam berturut-turut. Boleh melindungi diri sendiri. | Tiap malam |
| Pemburu | Saat mati, dengan cara apa pun, menembak satu pemain pilihannya. | Saat mati |
| Penyihir | Punya satu ramuan penyembuh dan satu ramuan racun, masing-masing sekali pakai. Diberi tahu siapa korban werewolf sebelum memilih. | Tiap malam |
| Cupid | Malam pertama memilih dua pemain sebagai sepasang kekasih. Jika salah satu mati, yang lain ikut mati. | Malam 1 |
| Pengawal | Melindungi satu pemain. Jika pemain itu diserang werewolf, Pengawal yang mati menggantikan, sekali saja (perlindungan hilang setelahnya). | Tiap malam |
| Gadis Kecil | Boleh mengintip saat werewolf bangun. Jika ketahuan lewat tanda di layar (versi digital: peluang kecil terlihat), ia bisa jadi target. | Pasif |
| Kepala Desa | Suaranya bernilai dua saat voting. Perannya terbuka bagi semua sejak awal. | Siang |
| Tukang | Dua atau tiga Tukang saling mengenal sejak malam pertama. | Malam 1 |

**Tim Werewolf** (menang bila jumlah mereka sama dengan atau lebih dari non-werewolf)

| Peran | Kemampuan | Aktif |
|---|---|---|
| Werewolf | Bangun bersama sesama werewolf dan menyepakati satu korban tiap malam. | Tiap malam |
| Serigala Alfa | Werewolf biasa, tetapi sekali dalam permainan boleh mengubah korban menjadi werewolf alih-alih membunuhnya. | Tiap malam |
| Anak Serigala | Jika ia mati, werewolf membunuh dua korban pada malam berikutnya. | Pasif |
| Antek | Mengenal werewolf, tetapi werewolf tidak mengenalnya. Menang bersama werewolf, tidak punya kemampuan malam. | Malam 1 |

**Tim Netral** (tujuan sendiri)

| Peran | Kemampuan dan syarat menang | Aktif |
|---|---|---|
| Si Bodoh | Menang jika dieksekusi lewat voting. Jika dibunuh malam, ia kalah. | Pasif |
| Pembunuh Berantai | Membunuh satu pemain tiap malam. Menang jika jadi satu-satunya yang hidup. | Tiap malam |
| Serigala Putih | Berada di tim werewolf, tetapi pada malam genap boleh membunuh satu werewolf lain. Menang jika jadi satu-satunya yang hidup. | Malam genap |
| Anak Liar | Malam pertama memilih panutan. Jika panutan mati, ia menjadi werewolf. Sebelum itu ia berperan sebagai warga. | Malam 1 |
| Peniup Seruling | Mengubah dua pemain tiap malam menjadi terpesona. Menang jika semua pemain hidup terpesona. | Tiap malam |
| Peniru | Malam pertama memilih satu pemain. Jika pemain itu mati, ia mengambil peran pemain tersebut. | Malam 1 |

### 7.2 Aturan khusus

- **Kekasih (Cupid):** pasangan kekasih tahu satu sama lain. Jika pasangan terdiri dari dua orang beda tim, mereka menang hanya bila keduanya jadi yang terakhir hidup (di luar kondisi menang timnya).
- **Peran saat mati (hanya fraksi yang diumumkan):** peran spesifik pemain yang gugur selalu disembunyikan sepanjang permainan dan hanya **fraksinya** (*Tim Warga* / *Tim Werewolf* / *Tim Netral*) yang ditampilkan; seluruh peran asli baru dibuka saat permainan berakhir. Host/pengaturan awal juga dapat menyembunyikan fraksi sekaligus bila ingin mode rahasia penuh.
- **Timer disetel di awal & anti-skip:** durasi diskusi (default 1 menit / 60 detik), malam (default 45 detik), voting (default 45 detik), dan penentuan seri Kepala Desa (default 30 detik) diatur di awal sebelum permainan dimulai dan tidak dapat di-skip sepihak oleh host saat fase sedang berjalan (fase malam/voting hanya berakhir lebih cepat secara otomatis jika semua pemain yang diharapkan sudah mengunci pilihan).
- **Voting seri & fase penentuan Kepala Desa:** jika tidak ada Kepala Desa yang hidup, voting seri berarti tidak ada eksekusi. Jika Kepala Desa masih hidup, permainan masuk ke fase khusus **Keputusan Kepala Desa** dengan timer khusus (default 30 detik) di mana Kepala Desa memilih satu dari kandidat yang seri untuk dieksekusi (atau membebaskan semua / otomatis bebas jika waktu habis).
- **Penyihir dan Dokter:** ramuan penyembuh dan perlindungan Dokter tidak menumpuk (korban yang sudah dilindungi tidak butuh ramuan). Racun Penyihir tidak bisa dicegah Dokter.
- **Peran dengan syarat satu kali (Alfa, Penyihir):** status pemakaian disimpan, bukan diingat pemain.

### 7.3 Urutan malam

1. Peniru, Cupid, Anak Liar (hanya malam 1)
2. Tukang dan Antek saling mengenali (hanya malam 1)
3. Peramal
4. Dokter dan Pengawal
5. Werewolf dan Serigala Alfa
6. Serigala Putih (malam genap)
7. Pembunuh Berantai
8. Penyihir
9. Peniup Seruling
10. Gadis Kecil (pasif sepanjang fase werewolf)

Peran yang sudah mati dilewati tanpa dibacakan.

### 7.4 Penyelesaian aksi malam (urutan resolusi)

1. Kumpulkan semua aksi.
2. Terapkan perlindungan (Dokter, Pengawal).
3. Terapkan serangan: werewolf, Serigala Putih, Pembunuh Berantai.
4. Terapkan ramuan Penyihir (sembuh, lalu racun).
5. Tentukan semua yang mati, lalu proses pemicu berantai (Pemburu menembak, kekasih ikut mati, Anak Serigala, Anak Liar, Peniru) satu per satu sampai tidak ada pemicu baru.
6. Periksa kondisi menang, lalu umumkan.

### 7.5 Kondisi menang

- **Warga:** semua werewolf dan ancaman (Pembunuh Berantai, Serigala Putih, Peniup Seruling) tersingkir.
- **Werewolf:** jumlah werewolf (termasuk Antek) sama dengan atau lebih dari jumlah lainnya.
- **Netral:** sesuai syarat masing-masing peran (bagian 7.1).
- Kondisi menang diperiksa setelah malam selesai dan setelah voting.

### 7.6 Komposisi peran dinamis

Komposisi dihitung ulang setiap jumlah peserta (N) berubah.

1. Total kartu sama dengan N. Warga mengisi sisa kartu otomatis.
2. **Kuota serigala:** total kartu serigala (Werewolf, Serigala Alfa, Anak Serigala, Serigala Putih) maksimal `floor(N / 3)`. Batas tombol plus Werewolf adalah kuota dikurangi kartu serigala lain yang sudah dipilih. Minimal ada 1 kartu tim werewolf (Werewolf, Alfa, atau Anak Serigala).
3. Batas tiap peran:

| Peran | Jumlah | Syarat |
|---|---|---|
| Werewolf | 1 sampai kuota serigala | |
| Serigala Alfa, Anak Serigala | 0 atau 1 (masing-masing) | memakai kuota serigala |
| Serigala Putih | 0 atau 1 | memakai kuota serigala, mulai 8 pemain |
| Antek | 0 sampai 2 | tidak memakai kuota, mulai 7 pemain |
| Peramal, Dokter, Pemburu, Penyihir, Cupid, Kepala Desa, Pengawal, Gadis Kecil | 0 atau 1 | |
| Tukang | 0, 2, atau 3 | |
| Si Bodoh, Pembunuh Berantai, Peniup Seruling, Anak Liar, Peniru | 0 atau 1 | peran netral mulai 8 pemain |
| Warga | otomatis | sisa kartu |

4. Total kartu peran khusus tidak boleh melebihi N. Jika melebihi, tombol plus dinonaktifkan dan alasannya ditampilkan dengan jelas.

**Komposisi yang disarankan** (tombol "Atur otomatis"):

| Pemain | Kartu serigala | Peran khusus yang disarankan |
|---|---|---|
| 5 | 1 | Peramal, Dokter |
| 6 | 1 | Peramal, Dokter, Pemburu |
| 7 | 2 | Peramal, Dokter |
| 8 | 2 | Peramal, Dokter, Pemburu |
| 10 | 3 | Peramal, Dokter, Pemburu, Penyihir |
| 12 | 3 | Peramal, Dokter, Pemburu, Penyihir, Cupid |
| 14 | 4 | Peramal, Dokter, Pemburu, Penyihir, Cupid, Kepala Desa |
| 16 | 5 | Peramal, Dokter, Pemburu, Penyihir, Cupid, Kepala Desa, Si Bodoh |
| 20 | 5 | Peramal, Dokter, Pemburu, Penyihir, Cupid, Kepala Desa, Pengawal, Tukang (2), Si Bodoh |
| 25 | 6 (termasuk 1 Serigala Alfa) | Peramal, Dokter, Pemburu, Penyihir, Cupid, Kepala Desa, Pengawal, Gadis Kecil, Tukang (3), Si Bodoh |

Pemain bebas mengubah komposisi sesuai batas di atas. Sistem menolak komposisi yang tidak masuk akal dan memberi pesan alasan yang jelas.

## 8. Desain dan pengalaman

### 8.1 Arah visual dan identitas merek

- **Nama produk:** **Desa Kabut**
- **Tagline utama:** *“Di balik kabut, yang paling ramah bisa jadi pemangsa.”*
- **Tagline pendek (untuk tautan bagikan / deskripsi PWA):** *“Satu desa berkabut, satu pemangsa di antara kita.”*
- **Suasana:** hutan malam yang mistis, hangat saat pagi. Satu elemen yang paling diingat adalah **bulan** yang berubah merah ketika werewolf bangun.

| Token | Nilai |
|---|---|
| Malam | `#0b0a1a` |
| Senja | `#2a1650` |
| Plum | `#5a1d4e` |
| Darah | `#c2284b` |
| Bulan | `#e9e6f4` |
| Emas | `#f0b45a` |

- **Tipografi:** IM Fell English untuk judul dan logo (nuansa buku dongeng tua), Figtree untuk teks, tagline, dan tombol.
- **Latar (hidup tapi ringan):**
  - Malam: bintang berkelip, awan tipis melintas, kelelawar sesekali lewat, hutan pinus siluet tiga lapis, kabut mengalir pelan.
  - Saat werewolf bangun: pendar merah di langit dan mata merah di balik pepohonan.
  - Pagi: pendar matahari terbit di balik pepohonan dan kunang-kunang.
- **Kartu:** punggung kartu bergambar bulan dan cakar dengan gradien senja. Sisi depan mengikuti warna tim (merah untuk werewolf, toska untuk dokter, ungu untuk peramal, dan seterusnya). Kartu membalik tiga dimensi saat dibuka, gerak ini dipicu pemain.
- **Gerak latar:** pelan dan sedikit. Semua animasi disederhanakan atau dimatikan jika perangkat meminta pengurangan gerak (`prefers-reduced-motion`).

### 8.2 Splash screen (animasi pembuka)

Splash screen membangun suasana sejak detik pertama tanpa memperlambat waktu mulai permainan.

- **Kapan tampil:** saat web pertama kali dibuka dalam satu sesi browser (disimpan di `sessionStorage` agar berpindah ke Beranda atau *reload* cepat tidak memutar ulang splash).
- **Kontrol pemain:** ketuk di mana saja pada layar untuk langsung melewati splash menuju Beranda (petunjuk halus *"Ketuk untuk lewati"* muncul setelah 0,4 detik).
- **Durasi total:** `1,8 – 2,2 detik` (dibangun penuh memakai inline CSS dan SVG sehingga tampil seketika dari frame pertama tanpa menunggu gambar eksternal).
- **Koreografi visual:**

| Rentang | Tahap | Visual |
|---|---|---|
| `0,0 – 0,5 dtk` | **Kabut Menyibak** | Latar `#0b0a1a`, tirai kabut tipis menyibak ke kiri dan kanan, siluet hutan pinus tiga lapis naik perlahan dari bawah, dan bulan purnama `#e9e6f4` muncul di tengah atas. |
| `0,5 – 1,2 dtk` | **Gerhana Darah** | Pendar senja `#2a1650` dan darah `#c2284b` merayap menyelimuti bulan hingga memerah, diikuti sepasang mata merah samar yang berkedip pelan di balik pepohonan. |
| `1,2 – 1,8 dtk` | **Judul & Tagline** | Logo **Desa Kabut** (`IM Fell English`) muncul dengan *fade-up* dan *letter-spacing settle*, diikuti garis aksen emas `#f0b45a` dan tagline *“Di balik kabut, yang paling ramah bisa jadi pemangsa.”* |
| `1,8 – 2,2 dtk` | **Masuk Beranda** | Bulan bergeser halus ke posisinya di latar Beranda (*seamless morph*), sementara tombol aksi utama ("Mode Satu Device", "Mode Online", "Panduan Peran") masuk berurutan (*stagger*). |

- **Mode hemat gerak (`prefers-reduced-motion`):** langsung menampilkan logo, bulan, dan tagline lewat *cross-fade* singkat 300ms tanpa gerak paralaks atau kilatan, lalu masuk ke Beranda.

### 8.3 Animasi loading dan transisi

Setiap titik tunggu dan perpindahan fase memakai animasi tematik ringan (100% CSS/SVG, tanpa spinner generik) agar pemain selalu tahu sistem sedang bekerja sekaligus menjaga ketegangan suasana.

| Momen | Nama animasi | Visual & perilaku | Durasi / pemicu |
|---|---|---|---|
| **Muat awal & inisialisasi suara (App Boot)** | *Siklus Fase Bulan* | Ikon bulan beralih halus dari sabit → separuh → purnama → gerhana merah disertai teks status bergantian (*"Menyiapkan kabut malam..."*, *"Menyalakan narator..."*). | Selama proses inisialisasi |
| **Pindah langkah wizard (Langkah 1 → 4)** | *Sapuan Kabut* | Transisi *cross-fade* dengan lapisan kabut tipis melintas lembut agar perpindahan formulir tetap cepat. | `250 – 300 ms` |
| **Mulai & acak ulang kartu (Langkah 4)** | *Kocok Tumpukan Kartu* | 3–5 punggung kartu bulan-cakar berkumpul ke tengah, bertukar posisi menyilang, lalu menyebar (*stagger deal*) membentuk kisi kartu tertutup. | `~700 ms` |
| **Masuk fase Malam** | *Gerhana Turun* | Langit bergeser ke `#0b0a1a`, kabut menebal, bulan naik ke puncak dan memerah (`#c2284b`) saat giliran Werewolf. | `~600 ms` |
| **Resolusi Malam → Pagi** | *Fajar Menyingsing* | Semburat plum `#5a1d4e` dan emas `#f0b45a` terbit di balik siluet pinus, kunang-kunang bermunculan sambil menunggu hasil resolusi malam (bagian 7.4). | `1,0 – 1,2 dtk` (atau hingga respon server) |
| **Menghitung hasil voting** | *Cincin Purnama* | Cincin SVG melingkar terisi dari emas `#f0b45a` ke darah `#c2284b` dengan denyut pelan (*"Menghitung suara desa..."*) sebelum mengumumkan hasil eksekusi. | `~800 ms` (atau hingga respon server) |
| **Buat room, gabung room, reconnect (Online)** | *Jejak Cakar & Lentera* | 3–4 jejak cakar menyala berurutan disertai teks status spesifik (*"Membuka gerbang desa..."*, *"Mencari room..."*, *"Menyambungkan kembali..."*). Bila gagal/timeout, animasi berhenti menjadi bulan redup dengan tombol coba lagi. | Selama permintaan jaringan |
| **Menunggu pemain lain (Lobi, voting, pilih kartu serentak)** | *Denyut Purnama* | Indikator pemain yang belum selesai berdenyut lembut; pemain yang sudah selesai terkunci dengan kilau emas `#f0b45a`. | Realtime sampai semua siap / timer habis |
| **Menunggu giliran di fase Malam (Online)** | *Layar Tidur Desa* | Bagi pemain yang tidak sedang beraksi, layar menampilkan kabut mengalir pelan, kunang-kunang samar, dan teks *"Desa sedang terlelap di balik kabut..."* agar layar tidak terasa macet tanpa membocorkan peran yang aktif. | Sepanjang fase malam |
| **Memuat daftar lobi & panduan peran** | *Skeleton Senja* | Balok penanda (*skeleton*) dengan kilau gradien senja (`#2a1650` → `#5a1d4e`) alih-alih abu-abu standar. | Selama muat konten |

**Prinsip animasi & anti-blokir:**

- Animasi dramatis (Fajar Menyingsing, Cincin Purnama, Kocok Kartu) dibatasi singkat (maksimal 1,2 detik) dan dapat dipersingkat lewat setelan **Mode Cepat** di lobi.
- Hanya menganimasikan properti ramah GPU (`transform`, `opacity`, `clip-path`).
- Semua indikator loading menyertakan teks status yang terbaca pembaca layar (`aria-live="polite"`).

### 8.4 Layar

Splash screen, Beranda, jumlah peserta, komposisi peran, nama peserta, pilih kartu, malam, layar tidur malam (online), pagi, voting, hasil voting, layar akhir, panduan peran. Mode online menambah layar buat atau gabung room dan lobi.

### 8.5 Aksesibilitas

- Kontras teks memenuhi WCAG AA, fokus keyboard terlihat, target sentuh minimal 44 px.
- Semua narasi punya padanan teks di layar, dan semua animasi loading disertai teks status.
- Informasi tidak hanya dibedakan lewat warna (merah untuk werewolf selalu disertai teks).
- Seluruh gerak latar, splash, dan transisi mematuhi `prefers-reduced-motion: reduce`.

## 9. Persyaratan non-fungsional

- **Perangkat:** HP (Chrome dan Safari versi terbaru dua tahun terakhir), laptop sebagai pendukung.
- **Performa:** splash, latar, dan seluruh animasi loading memakai CSS/SVG murni tanpa gambar besar, video, atau pustaka animasi berat, dengan sasaran 60 fps halus di HP kelas menengah.
- **Privasi:** tanpa akun, tanpa pelacak iklan. Data room dihapus otomatis setelah kedaluwarsa. Nama pemain hanya disimpan selama room hidup.
- **Keandalan:** permainan satu device berjalan penuh tanpa internet setelah halaman termuat.
- **Kualitas:** uji alur game (aturan, resolusi malam, kondisi menang) dengan tes otomatis karena kombinasi peran banyak.

## 10. Arsitektur teknis

### 10.1 Stack

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Front-end | React + Vite + TypeScript | Ringan, responsif 2 kolom, mudah di-deploy |
| Hosting | Vercel | Gratis, deploy langsung dari GitHub |
| Backend online | **Convex** (Reactive Database, Realtime, Cron Jobs) | Paket Free \$0 tanpa kartu kredit, full TypeScript (langsung memakai ulang mesin game `src/engine/` di server), tidak auto-pause 7 hari |
| Suara | Audio Voice Over Neural Studio (`public/audio/vo/`) + cadangan Web Speech API + Web Audio API chimes | Suara lembut & natural di semua perangkat, ringan karena dimuat *lazy* |

### 10.2 Struktur kode

Mesin game (aturan, peran, resolusi malam, kondisi menang) ditulis sebagai modul murni di `src/engine/`, dipakai bersama oleh mode satu device di browser dan mode online di server Convex (`convex/rooms.ts`), serta diuji otomatis lewat Vitest. Komponen animasi splash dan loader ditempatkan di modul UI tersendiri dengan hook `useReducedMotion` dan preferensi Mode Cepat.

### 10.3 Model data (mode online — Convex `convex/schema.ts`)

- `rooms`: kode 4 huruf, host, status, fase, ronde, komposisi, setelan suara online, batas waktu fase, serta state mesin game privat di server (`remainingDeck`, `gameStateJson`) yang **tidak pernah dikirim mentah ke client**.
- `roomPlayers`: id room, `sessionId` anonim, nama unik, status siap, status pilih kartu, peran privat sementara, dan `lastSeenAt` untuk heartbeat & alih host otomatis.
- `nightSubmissions`: aksi malam rahasia per `(roomId, round, sessionId)`.
- `voteBallots`: suara voting rahasia per `(roomId, round, sessionId)` yang baru direkap setelah semua memilih atau waktu habis.
- Identitas pemain tanpa login memakai `sessionId` anonim yang disimpan di `localStorage` sehingga refresh atau putus koneksi langsung tersambung kembali ke peran yang sama.

### 10.4 Alur server

Seluruh mutasi (`createRoom`, `joinRoom`, `pickCard`, `submitNightAction`, `submitVote`, `resolveNightPhase`, `resolveVotePhase`, `submitHunterShot`) divalidasi dan diselesaikan langsung di server Convex menggunakan `src/engine/gameEngine.ts`. Query realtime `rooms:getRoomView` menyaring data per `sessionId` sehingga tidak ada peran rahasia, aksi malam, atau suara voting orang lain yang pernah terkirim ke jaringan client. Cron job (`convex/crons.ts`) otomatis menghapus room yang tidak aktif lebih dari 6 jam.

### 10.5 Keterbatasan yang perlu diverifikasi saat implementasi

- Batas kuota gratis Convex (1 juta *function calls*/bulan, 1.000 *concurrent sessions*, 0,5 GB storage) — dijaga ringan lewat cron penghapus room otomatis setiap jam.
- Browser seluler biasanya baru mengizinkan pemutaran audio setelah ada sentuhan pengguna, jadi suara dimulai setelah interaksi tombol.

## 11. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Peran bocor di mode online | Game tidak adil | RLS ketat, resolusi di server, uji akses tiap peran |
| Suara Indonesia tidak tersedia | Narasi tidak terdengar | Cadangan teks, opsi rekaman suara di versi berikutnya |
| Terlalu banyak peran, game tidak seimbang | Pemain bingung atau kalah mudah | Komposisi yang disarankan, validasi lobi, peran netral hanya mulai 8 pemain |
| Pemain terputus saat game | Game macet | Reconnect dengan status loading jelas, batas waktu fase, alih host otomatis |
| Batas gratis backend terlampaui | Layanan terganggu | Hapus room lama, batasi ukuran room, pantau penggunaan |
| Animasi berat atau memperlambat game di HP lama | Lag, boros baterai, pemain bosan | 100% CSS/SVG GPU-friendly, splash bisa dilewati & sekali per sesi, opsi Mode Cepat, patuh `prefers-reduced-motion` |

## 12. Peta jalan

| Tahap | Pekerjaan |
|---|---|
| 1 | Rapikan prototipe mode satu device, pindahkan mesin game ke modul terpisah, pasang splash screen & animasi loading inti, deploy ke Vercel |
| 2 | Tambah semua peran dan setelan lobi (termasuk Mode Cepat), tes otomatis resolusi malam |
| 3 | Siapkan Supabase: skema, RLS, fungsi RPC, anonymous sign-in |
| 4 | Bangun lobi dan alur online, sinkronisasi realtime, timer, reconnect, animasi loading online & layar tidur malam |
| 5 | Uji coba dengan teman-teman, perbaiki keseimbangan dan kebocoran |
| 6 | Rilis publik, tambah PWA, panduan peran, dan tampilan akhir |

## 13. Pertanyaan terbuka

1. Pada mode online, apakah pemain yang sudah mati boleh melihat semua peran (mode hantu) atau tidak, sebagai setelan default?
2. Apakah perlu chat teks di dalam game, atau cukup mengandalkan panggilan suara di aplikasi lain?
3. Apakah timer fase online default (misalnya 60 detik diskusi, 30 detik aksi malam) sudah sesuai, atau diatur sepenuhnya host?
4. Apakah akan ada rekaman suara narator sungguhan di masa depan sebagai pengganti suara bawaan browser?

