# Desain Quran Explorer — Kaitan Antar Kata & Mukjizat Kata Al-Qur'an

- **Tanggal**: 2026-11-26
- **Status**: Siap review & persetujuan pengguna
- **Pendekatan terpilih**: Opsi A — Python Build Pipeline → Static Web Explorer
- **Lisensi & Distribusi**: Open-source **GNU GPL-3.0**, **non-komersial** (mengikuti persyaratan Quranic Arabic Corpus v0.4 dan Tanzil Project)

---

## 1. Latar Belakang & Tujuan

Project *Quran Analysis* sebelumnya berhenti pada ~25 notebook eksperimen (Maret 2025) yang menganalisis 3 konsep (*Sabar*, *Syukur*, *Ta'awun*). Eksperimen tersebut memiliki kendala metodologis (stemmer `ISRIStemmer` gagal memetakan `وتعاونوا`, parser co-occurrence keliru memecah bagian, 28 baris komentar Tanzil dan Basmalah pembuka surah berisiko ikut terhitung, serta graf PNG statis tidak interaktif).

Project ini dihidupkan kembali secara bersih (*scrap* eksperimen lama, hanya memakai raw data dan tools yang relevan) menjadi **Quran Explorer**: aplikasi web statis interaktif berbahasa Indonesia untuk menelusuri **kaitan antar kata**, menguji dan memverifikasi **mukjizat / pola simetri kata Al-Qur'an secara transparan**, serta mengeksplorasi sebaran ayat berdasarkan surah, juz, Makkiyah/Madaniyah, dan topik—dengan **teks Arab** dan **terjemahan Bahasa Indonesia resmi (Kementerian Agama RI)**.

---

## 2. Goals, Non-Goals, dan Anti-Goals

### Goals
1. **Workspace bersih & reproducible**: mengarsipkan notebook/output eksperimen lama, menyimpan raw data secara terstruktur, dan menginisialisasi Git dengan kebijakan `.gitignore` & lisensi yang jelas.
2. **Pipeline data deterministik & tervalidasi**: satu script Python (`scripts/build_data.py`) mengolah seluruh 6.236 ayat dengan pemetaan morfologi Al-Qur'an baku (QAC v0.4) menjadi file JSON statis ringan.
3. **Tiga modul eksplorasi inti (v1)**:
   - **Jejaring Kaitan Antar Kata (Word Network)**: graf co-occurrence interaktif untuk preset konsep (termasuk *Sabar–Syukur–Ta'awun*) maupun akar/lemma bebas; klik node atau garis penghubung langsung membuka daftar ayat tempat keduanya muncul bersama lengkap dengan highlight kata, terjemahan Kemenag RI, dan metadata ayat.
   - **Lab Mukjizat & Simetri Kata (Word Patterns & Symmetry Lab)**: katalog terkurasi pasangan/pola kata terkenal + mode bandingkan 2 kata/akar bebas dengan **audit 3 lapis** (Lemma baku, Akar kata penuh, dan Filter morfologi klaim populer yang menampilkan persis ayat/bentuk mana yang masuk vs dikecualikan).
   - **Pencari Ayat, Concordance & Sebaran (Verse & Distribution Explorer)**: pencarian kata Arab (normalisasi tanpa harakat), akar kata (Arab/Latin), maupun terjemahan Bahasa Indonesia; tampilan Concordance (KWIC); grafik distribusi sepanjang 114 surah; serta filter Makkiyah/Madaniyah, juz, dan 15 topik bernama.
4. **Nol server / siap lokal & siap publik (non-komersial)**: berjalan langsung di browser sebagai situs statis tanpa database atau backend, siap dibuka lokal maupun di-deploy ke GitHub Pages / Vercel / Netlify.

### Non-Goals (v1)
- Tidak ada terjemahan Inggris pada output web (kolom `ayah_en` dari CSV lokal yang merupakan *The Clear Quran* berhak cipta sengaja tidak disertakan).
- Tidak ada backend API, database server (SQL/Neo4j), autentikasi, atau penyimpanan akun/bookmark cloud.
- Tidak ada audio murattal, pewarnaan tajwid per huruf, koleksi tafsir panjang multi-kitab, atau fitur chat AI/LLM.
- Tidak mencakup analisis numerologi abjad/gematria (kode angka non-linguistik) di luar pola leksikal dan morfologi.

### Anti-Goals (kegagalan produk meski secara teknis berjalan)
- **Klaim angka yang tidak bisa diaudit**: menampilkan angka "mukjizat kata" yang di-*hardcode* atau tidak cocok 100% dengan daftar ayat yang ditampilkan saat diklik.
- **Data tercemar**: komentar copyright Tanzil (28 baris) atau Basmalah pembuka ayat 1 surah 2–114 ikut dihitung sebagai frekuensi kata `الله`/`رحم`.
- **Pelanggaran hak cipta / atribusi**: menyertakan terjemahan Inggris berhak cipta ke output publik, memodifikasi file QAC mentah, atau menghilangkan atribusi Kemenag RI, Tanzil, dan Quranic Arabic Corpus.
- **Teks Arab tidak layak baca**: arah RTL rusak, harakat terpotong, atau graf statis yang tidak bisa diklik/diperbesar.
- **Over-engineering**: arsitektur berat (server, Docker, database) untuk korpus Al-Qur'an yang bersifat tetap (6.236 ayat).

---

## 3. Pendekatan yang Dipertimbangkan

| Pendekatan | Cara Kerja | Trade-off | Keputusan |
|---|---|---|---|
| **Opsi A: Python Build Pipeline → Static Web Explorer** | Script Python mengolah raw data menjadi JSON statis; web frontend ringan membaca JSON dan menghitung graf/filter secara instan di browser. | Dua bahasa (Python untuk build data, JS/CSS untuk UI); perubahan sumber data perlu jalankan ulang script build. | **Dipilih** — korpus tetap 6.236 ayat tidak butuh server; tipografi Arab RTL & interaksi graf paling optimal; siap lokal sekaligus siap dipublikasikan secara statis. |
| **Opsi B: Streamlit App Murni Python** | Aplikasi Python lokal menggunakan `streamlit` + `networkx`. | Interaksi graf terbatas (rerun per klik), layout Arab kaku, butuh server Python untuk share publik. | Ditolak — kurang nyaman untuk eksplorasi visual interaktif dan publikasi. |
| **Opsi C: Backend Flask + Web Frontend** | API lokal `flask` melayani query NLP dinamis ke web UI. | Kompleksitas dua proses dan butuh hosting backend padahal seluruh query co-occurrence 6.236 ayat berjalan <10 ms di browser. | Ditolak — kompleksitas server tidak diperlukan. |

---

## 4. Sumber Data, Lisensi & Kebijakan Git

### Raw Data Lokal (dipindahkan ke `data/raw/`)
1. `The Quran Dataset.csv` — hanya diambil **metadata struktural & teks Arab Uthmani** (`surah_no`, `surah_name_en`, `surah_name_ar`, `surah_name_roman`, `ayah_no_surah`, `ayah_ar`, `ruko_no`, `juz_no`, `manzil_no`, `hizb_quarter`, `place_of_revelation`, `sajah_ayah`). Kolom `ayah_en` (*The Clear Quran*, berhak cipta) **diabaikan total** dan tidak masuk ke JSON output.
2. `quran-simple.txt` — 6.236 ayat teks Arab Imla'i (Tanzil Project) untuk normalisasi & pencarian teks Arab.
   - **Batasan wajib**: baris komentar `#` di akhir file harus dibuang, dan teks Basmalah yang menempel di awal ayat 1 surah 2–114 (selain surah 1 Al-Fatihah dan surah 9 At-Tawbah, termasuk variasi syaddah pada surah 95 & 97) wajib dipisahkan sebelum pencocokan/penghitungan kata.
3. `datasetalquran.xlsx` — pemetaan topik per `(surah, ayah)` pada 6.236 baris non-kosong.
   - Hanya 15 topik bernama pada Sheet2 (topik `1`–`15`) yang diekspos ke filter UI; kolom `16` (tidak memiliki label di Sheet2) diabaikan *(keputusan penulis desain)*.

### Data Referensi Resmi/Baku Tambahan (diunduh 1x ke `data/raw/`)
1. **Terjemahan Bahasa Indonesia Resmi (Kementerian Agama RI)**:
   - Sumber: Tanzil `id.indonesian` (`https://tanzil.net/trans/id.indonesian`, teks resmi Kementerian Agama RI, tepat 6.236 baris selaras 1:1 dengan urutan ayat).
   - Atribusi resmi Kementerian Agama RI & Tanzil Project + keterangan penggunaan non-komersial wajib dicantumkan di footer aplikasi dan README.
2. **Korpus Morfologi Al-Qur'an Baku — Quranic Arabic Corpus v0.4** *(dikonfirmasi pengguna)*:
   - File: `quranic-corpus-morphology-0.4.txt` (GNU GPL, © Kais Dukes / University of Leeds).
   - **Akuisisi**: `scripts/build_data.py` mengecek apakah file sudah ada di `data/raw/`; jika belum, otomatis mengunduh salinan verbatim dari mirror resmi komunitas (`https://raw.githubusercontent.com/cltk/arabic_morphology_quranic-corpus/master/quranic-corpus-morphology-0.4.txt`) lalu **memverifikasi checksum SHA-256** (checksum di-pin di script setelah verifikasi file verbatim saat implementasi).
   - **Fallback**: jika unduhan gagal atau checksum tidak cocok, script berhenti dengan pesan error jelas dan instruksi peletakan manual di `data/raw/`—**tidak boleh** diam-diam jatuh ke `qalsadi`.
   - File mentah disimpan verbatim tanpa modifikasi di `data/raw/`.

### Kebijakan Git, Lisensi & Pembersihan File Lama (*Scrap*)
- **Lisensi repo**: GNU GPL-3.0 (`LICENSE`) dengan catatan non-komersial untuk data terjemahan Tanzil (`NOTICE` / README + footer web).
- **`.gitignore` & distribusi data** *(keputusan penulis desain)*:
  - `data/raw/` **di-gitignore** (agar file raw Tanzil & CSV lokal yang memuat *The Clear Quran* tidak ikut terdistribusi di repositori publik). Script `scripts/build_data.py` menyertakan perintah fetch/rebuild dari sumber resmi + file lokal.
  - `web/data/*.json` **di-gitignore** secara default di Git, dan dihasilkan lewat satu perintah (`python3 scripts/build_data.py`) baik saat jalan lokal maupun saat CI/deploy (GitHub Actions → GitHub Pages, atau build command di Vercel/Netlify) sehingga repo tetap ringan dan bersih dari file terjemahan mentah; untuk pemakaian lokal, file hasil generate langsung siap di `web/data/`.
- **Penanganan file eksperimen lama** *(keputusan penulis desain)*:
  - Seluruh notebook lama (`Untitled*.ipynb`, `Code Lengkap*.ipynb`, `NetworkX*.ipynb`, `Qalsadi*.ipynb`, `Camel_Tools.ipynb`, `Concordance.ipynb`, `Quran-Analysis.ipynb`), output lama (`*_ayat.txt`, `*.xlsx` turunan, `*.model`, `*.png`, `*.rtf`, `gratitude_verses.csv`, `quran_topic_analysis.csv`, `Quran-Dataset.csv`, `table-*.csv` termasuk file survei yang nyasar, `Untitled Folder/`) dipindahkan ke folder `archive/` dan masuk `.gitignore`.
  - Folder virtualenv `kafiya/` juga dimasukkan ke `.gitignore` (tidak dihapus permanen tanpa izin eksplisit).

---

## 5. Rancangan Fitur & Perilaku Produk

### Bahasa & Tipografi *(keputusan penulis desain)*
- Bahasa antarmuka utama: **Bahasa Indonesia**.
- Setiap ayat menampilkan teks Arab Uthmani (RTL penuh, font Arab jelas seperti Amiri / Scheherazade New dengan fallback font Arab sistem) di atas terjemahan Bahasa Indonesia resmi (Kemenag RI).

### Modul 1: Jejaring Kaitan Antar Kata (Word Network)
- **Input**:
  - Preset kurasi untuk langsung dicoba (minimal: *Sabar–Syukur–Ta'awun*, *Iman–Amal–Taqwa*, *Dunya–Akhirah*, *Ilmu–Akal–Hati*).
  - Pencarian bebas akar kata (Arab/transliterasi) atau lemma untuk menjelajahi jejaring kata pendampingnya.
- **Perhitungan Co-occurrence (real-time di browser)**:
  - Menggunakan daftar `roots` (atau `lemmas`) kata konten per ayat; kata fungsional/partikel disaring secara presisi menggunakan tag `POS` QAC v0.4.
  - Kontrol pengguna: mode **Akar Kata vs Lemma**, jumlah tetangga teratas (mis. top 10–25), filter cakupan (Semua / Makkiyah / Madaniyah / Topik), dan **toggle sembunyikan kata ultra-umum** (seperti `الله`, `قال`, `كان`) agar keterkaitan tematik sekunder tidak tertutup satu node dominan.
  - Bobot edge menunjukkan jumlah ayat tempat kedua kata muncul bersamaan.
- **Interaksi**:
  - Klik **node** → tampilkan profil akar/lemma (frekuensi token, jumlah ayat, bentuk turunan, rasio Makkiyah–Madaniyah) + daftar ayat.
  - Klik **edge (garis)** → langsung tampilkan daftar ayat tempat kedua kata muncul bersamaan, dengan kedua kata di-*highlight* berbeda warna pada teks Arab.

### Modul 2: Lab Mukjizat & Simetri Kata (Model Audit 3 Lapis)
- **Katalog Terkurasi** (minimal 10–12 studi awal yang 100% dihitung otomatis dari QAC v0.4 saat build):
  - Contoh studi: *Dunya vs Akhirah*, *Malaikat vs Syaitan*, *Hayah (Hidup) vs Maut (Mati)*, *Jannah (Surga) vs Nar (Neraka)*, *Lail (Malam) vs Nahar (Siang)*, *Sabr (Sabar) vs Shukr (Syukur)*, *Iman vs Kufr*, *Rahmah vs Adzab*, *Bahr (Laut) vs Barr (Darat)*, *Yaum (Hari) & Syahr (Bulan)*, serta studi asal project ini: *Sabr – Shukr – Ta'awun*.
- **Model Audit 3 Lapis (dikonfirmasi pengguna)**:
  Setiap kartu studi menampilkan secara sejajar dan transparan:
  1. **Lapis 1 — Filter Morfologi Klaim Populer** *(bila relevan pada studi tersebut)*: menerapkan aturan morfologi terstruktur & eksplisit di atas fitur segmen QAC (`POS`, `NUM` tunggal/dual/jamak, `GEN`, `VF` wazan fi'il, ada/tidaknya sufiks `PRON` atau prefiks tertentu) — misalnya untuk *Yaum* (tunggal tanpa sufiks pronomina vs semua bentuk) atau *Syahr* (tunggal vs jamak/dual). Pengguna dapat mengklik untuk melihat **persis daftar ayat/token yang MASUK hitungan** sekaligus **daftar ayat/token yang DIKECUALIKAN** oleh filter tersebut, disertai alasan morfologisnya.
  2. **Lapis 2 — Hitungan Lemma Baku (QAC)**: seluruh kemunculan lemma kamus terkait (termasuk pembedaan makna antar-lemma dalam satu akar, mis. `تعاون` kolaborasi vs `استعان` meminta pertolongan pada akar `عون`, serta dukungan grup multi-lemma eksplisit bila studi membandingkan konsep kata benda + kata kerja).
  3. **Lapis 3 — Hitungan Akar Kata Penuh (Root QAC)**: seluruh turunan dari akar kata konsonan terkait di sepanjang 6.236 ayat.
  - Disertai **rincian tabel bentuk kata (*word forms*)**, grafik perbandingan Makkiyah vs Madaniyah, dan **catatan metodologi objektif** yang menjelaskan secara jujur mengapa angka populer di literatur bisa sama atau berbeda dari hitungan lemma/root penuh.
  - **Aturan integritas keras**: setiap angka yang tampil pada kartu wajib 100% cocok dengan jumlah token/ayat yang muncul saat daftar auditnya dibuka.
- **Mode Bandingkan Bebas**: pengguna dapat memilih sembarang 2 akar atau lemma untuk membandingkan jumlah kemunculan, ayat irisan (muncul bersama), dan perbandingan sebaran Makkiyah–Madaniyah.

### Modul 3: Pencari Ayat, Concordance & Peta Sebaran
- **Pencarian lintas bentuk**:
  - Arab (otomatis menormalisasi harakat, alif hamzah/waslah, ta marbutah, alif maqsurah).
  - Akar kata (tulisan Arab seperti `صبر` maupun transliterasi Latin seperti `sbr`/`sabr`).
  - Terjemahan Bahasa Indonesia (Kemenag RI).
- **Concordance (KWIC)**: saat mencari kata/akar Arab, pengguna dapat beralih antara tampilan ayat penuh dan tampilan concordance (kata target di tengah, beberapa kata sebelum & sesudahnya di kanan–kiri dalam arah RTL).
- **Peta Sebaran 114 Surah**: diagram batang/strip 114 surah menampilkan intensitas kemunculan hasil pencarian (dibedakan warna Makkiyah vs Madaniyah); klik sebuah surah memfilter daftar ayat ke surah tersebut.
- **Filter**: Makkiyah/Madaniyah, Juz (1–30), Surah, dan 15 Topik bernama.

---

## 6. Arsitektur Teknis & Kontrak Data

### Struktur Direktori Target
```text
Quran Analysis/
├── .gitignore                # Abaikan archive/, kafiya/, data/raw/, web/data/
├── LICENSE                   # GNU GPL-3.0
├── README.md                 # Panduan jalan lokal, build data, atribusi & non-komersial
├── archive/                  # File eksperimen & notebook lama (di-gitignore)
├── data/
│   └── raw/                  # Raw data asli & file referensi terunduh (di-gitignore)
├── docs/
│   └── superpowers/specs/    # Dokumen desain ini
├── scripts/
│   └── build_data.py         # Pipeline Python: fetch, validasi & generate JSON
├── tests/
│   └── test_build_data.py    # Pengujian integritas data, filter morfologi & hitungan korpus
└── web/
    ├── data/                 # Output JSON statis hasil build_data.py (di-gitignore)
    └── ...                   # Aplikasi web statis (HTML/CSS/JS)
```

### Kontrak Output JSON (`web/data/`)
- `meta.json`: metadata 114 surah (nomor, nama Arab, Latin, jumlah ayat, Makkiyah/Madaniyah), 15 topik bernama, versi build, dan atribusi resmi (Kemenag RI, Tanzil Project, Quranic Arabic Corpus v0.4).
- `verses.json`: 6.236 objek ayat dengan key ringkas, memuat: nomor surah, nomor ayat, juz, Makkiyah/Madaniyah, teks Arab Uthmani, teks Arab Imla'i ter-normalisasi, terjemahan Indonesia (Kemenag RI), daftar ID topik (`1`–`15`), serta daftar token konten ter-indeks (`root_id`, `lemma_id`, indeks kata untuk highlight akurat pada teks Arab).
- `lexicon.json`: tabel kamus `roots` dan `lemmas` (teks Arab, transliterasi Latin/Buckwalter, daftar bentuk kata, jumlah token, jumlah ayat, rasio Makkiyah–Madaniyah, flag kata ultra-umum).
- `miracles.json`: definisi query 3 lapis (filter morfologi segmen QAC, daftar `lemma_id`, daftar `root_id`), hasil hitungan teragregasi otomatis, daftar token/ayat yang **masuk** vs **dikecualikan** pada lapis filter populer, tabel bentuk kata, sebaran Makkiyah–Madaniyah, dan catatan metodologi per studi.

### Persyaratan Validasi Pipeline (`scripts/build_data.py` & `tests/test_build_data.py`)
Pipeline harus menjalankan validasi otomatis sebelum menulis output final:
- Jumlah ayat tepat **6.236** dan jumlah surah tepat **114** konsisten di seluruh sumber data (`The Quran Dataset.csv`, `quran-simple.txt`, Tanzil `id.indonesian`, `datasetalquran.xlsx`, dan QAC v0.4).
- Tidak ada baris komentar `#` yang lolos, tidak ada teks terjemahan Inggris yang masuk output JSON, dan Basmalah pembuka surah 2–114 tidak merusak ayat 1 (termasuk penanganan variasi syaddah surah 95 & 97).
- Penyelarasan indeks kata Uthmani (mengabaikan tanda waqaf berdiri sendiri) dengan token QAC v0.4 tervalidasi agar highlight kata pada ayat tidak meleset.
- Verifikasi hitungan referensi QAC v0.4 (mis. akar `صبر`, `شكر`, `عون`, serta contoh filter morfologi 3 lapis seperti *Yaum* & *Syahr*) untuk mencegah regresi parser.
- Konsistensi audit keras: untuk setiap studi di `miracles.json`, jumlah token pada daftar `included` + `excluded` sama dengan total lapis lemma/cakupan induknya, dan seluruh `verse_id` yang direferensikan valid.

---

## 7. Yang Diserahkan ke Builder (Implementation Latitude)

Builder bebas menentukan detail berikut tanpa perlu kembali bertanya:
- Pilihan bundler/tooling frontend (plain ES Modules tanpa build step vs Vite minimal) selama hasil akhirnya murni file statis dan mudah dijalankan lokal (`python3 -m http.server` atau `npm run dev` + `npm run build`).
- Pilihan library visualisasi graf (mis. D3 force-directed SVG atau Cytoscape.js) dan komponen chart 114 surah, selama graf interaktif, mendukung RTL Arab dengan rapi, dan responsif di desktop maupun layar kecil.
- Penataan visual, palet warna, dan layout antarmuka (selama bersih, kontras tinggi, nyaman untuk membaca teks Arab, dan tidak terlihat generik).
- Implementasi skema filter morfologi QAC internal (evaluator fitur `POS`, `NUM`, `GEN`, `VF`, sufiks `PRON`) dan daftar detail tag `POS` kata fungsional / default kata ultra-umum yang bisa di-toggle.
- Strategi pemecahan/optimasi ukuran JSON (mis. key singkat atau pemisahan file statis) agar muat awal di browser tetap cepat.
