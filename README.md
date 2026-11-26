# Quran Explorer

Aplikasi web statis berbahasa Indonesia untuk menelusuri **kaitan antar kata**, menguji **pola & simetri kata Al-Qur'an (audit 3 lapis)**, serta mencari ayat, *concordance* (KWIC), dan peta sebaran sepanjang 114 surah.

## Menjalankan Secara Lokal

1. Bangun dataset JSON statis (mengunduh & memverifikasi SHA-256 data morfologi dan terjemahan resmi pada eksekusi pertama):

```bash
python3 scripts/build_data.py
```

2. Jalankan server statis lokal:

```bash
python3 -m http.server 8000 --directory web
```

Lalu buka `http://localhost:8000` di browser.

## Menjalankan Pengujian

```bash
pytest -v
node --test tests/engine.test.mjs
```

## Sumber Data, Lisensi & Atribusi

Kode sumber project ini berlisensi **GNU GPL-3.0** (lihat [LICENSE](LICENSE)). Penggunaan data terjemahan bersifat **non-komersial** mengikuti ketentuan sumber resmi berikut:

- **Terjemahan Bahasa Indonesia**: Kementerian Agama Republik Indonesia, didistribusikan melalui [Tanzil Project](https://tanzil.net/trans/) (`id.indonesian`) untuk penggunaan non-komersial.
- **Teks Arab Imla'i**: [Tanzil Project](https://tanzil.net) (`quran-simple.txt`).
- **Morfologi Al-Qur'an (Akar Kata, Lemma, POS)**: [Quranic Arabic Corpus v0.4](https://corpus.quran.com) © 2011 Kais Dukes, University of Leeds (GNU GPL, disimpan verbatim di `data/raw/quranic-corpus-morphology-0.4.txt`).
- **Font Mushaf Utsmani**: [KFGQPC Uthmanic Script HAFS](https://fonts.qurancomplex.gov.sa/) (King Fahd Glorious Quran Printing Complex, diunduh lokal ke `web/data/UthmanicHafs.woff2` oleh `scripts/build_data.py` dan di-gitignore).
- **Metadata Surah & Topik**: Dataset lokal terstruktur (`data/raw/The Quran Dataset.csv` hanya diambil metadata struktural & teks Arab Uthmani tanpa terjemahan Inggris; `data/raw/datasetalquran.xlsx` untuk 15 label topik bernama).
