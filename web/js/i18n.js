/**
 * Lightweight zero-dependency Indonesian / English i18n helper for Quran Explorer.
 */

const STORAGE_KEY = "qe-lang";

const DICT = {
  id: {
    pageTitle: "Quran Explorer — Kaitan Kata & Audit Morfologi Al-Qur'an",
    corpusMeta: "{verses} ayat · {roots} akar kata · Kemenag RI",
    corpusMetaLoading: "6.236 ayat · QAC v0.4 · Kemenag RI",
    loadingBanner: "Memuat korpus Al-Qur'an (6.236 ayat & indeks morfologi QAC v0.4)...",
    tabNetwork: "Jejaring Kata",
    tabMiracles: "Lab Mukjizat Kata",
    tabExplorer: "Pencari & Sebaran",
    themeLight: "Terang",
    themeSepia: "Sepia",
    themeDark: "Gelap",
    themeGroupAria: "Pilih tema tampilan",
    langGroupAria: "Pilih bahasa tampilan",
    netSearchPlaceholder: "Cari kata (mis. kuda, hujan, sabar, surga) atau Arab...",
    netSearchAria: "Cari kata untuk jejaring",
    filterOptions: "Filter & Opsi",
    morphMode: "Mode Morfologi",
    rootLabel: "Akar Kata",
    lemmaLabel: "Lemma",
    revelationPeriod: "Periode Turun",
    revAllFull: "Semua (Makkiyah & Madaniyah)",
    revMeccanOnly: "Makkiyah saja",
    revMedinanOnly: "Madaniyah saja",
    revAll: "Semua",
    meccan: "Makkiyah",
    medinan: "Madaniyah",
    verseTopic: "Topik Ayat",
    allTopics: "Semua Topik ({n})",
    companionWords: "Kata pendamping",
    hideCommonTitle: "Sembunyikan kata ultra-umum",
    hideCommonSub: "Saring kata sangat sering agar kaitan tematik menonjol",
    graphTitle: "Graf Co-occurrence Ayat",
    graphSub: "Ketuk kata atau garis penghubung untuk membaca ayat aslinya.",
    btnDrag: "Geser",
    btnLock: "Kunci",
    btnReset: "Reset",
    legendCenter1: "Kata pusat 1",
    legendCenter2: "Kata pusat 2",
    legendCenter3: "Kata pusat 3",
    legendNeighbor: "Kata pendamping (tebal garis = jumlah ayat bersama)",
    netSummary: "{nodes} simpul · {edges} koneksi · {verses} ayat",
    selectNodeOrEdge: "Pilih simpul atau garis pada graf",
    selectNodeOrEdgeSub: "Klik kata atau garis penghubung untuk melihat profil morfologi serta ayat-ayat aslinya.",
    makeCenter: "Jadikan pusat jejaring",
    checkQacDict: "Cek kamus QAC ↗",
    checkQac: "Cek di QAC ↗",
    checkRootQac: "Cek akar di QAC ↗",
    totalCorpus: "Total korpus: <strong>{count}</strong> token ({verses} ayat)",
    matchingFilter: "Sesuai filter: <strong>{verses}</strong> ayat",
    revSplitPct: "Makkiyah {mec}% · Madaniyah {med}%",
    versesContaining: "Ayat memuat {ar}",
    versesCount: "{n} ayat",
    sharedVersesTag: "{n} ayat bersama",
    greenLabel: "Hijau",
    yellowLabel: "Kuning",
    intersectionVerses: "Ayat irisan ({a} & {b})",
    acNotFound: "Tidak ditemukan untuk \"{q}\" di kamus {mode} maupun terjemahan Kemenag RI.",
    acRelatedHint: "terkait \"{q}\" ({cooc}/{total} ayat) · {count}x",
    acReplace: "Ganti",
    acAdd: "+ Tambah",
    graphEmpty: "Pilih preset atau ketik kata (mis. kuda, sabar, hujan) di atas.",
    graphVerseUnit: "{n} ayat",
    // Verse panel
    sourceVerification: "Verifikasi sumber:",
    excludedPrefix: "Dikecualikan:",
    emptyVerses: "Tidak ada ayat yang cocok dengan filter ini.",
    showMoreVerses: "Tampilkan lebih banyak ({shown} dari {total} ayat)",
    showMoreHits: "Tampilkan lebih banyak ({shown} dari {total} kemunculan)",
    // Miracles
    miraclesHeading: "Lab Mukjizat & Simetri Kata",
    miraclesDesc: "Audit 3 lapis (Filter Populer, Lemma Baku, Akar Penuh) — setiap angka dihitung otomatis dari QAC v0.4 dan dapat dicek hingga ke ayat aslinya.",
    catalogStudies: "Katalog {n} Studi",
    compareTwoWords: "Bandingkan 2 Kata Bebas",
    openInNetwork: "Buka di Jejaring Kata",
    openInNetworkShort: "Buka di Jejaring",
    methodologyNote: "Catatan Metodologi (QAC v0.4):",
    layer1Title: "Lapis 1 · Filter Populer",
    layer2Title: "Lapis 2 · Lemma Baku (QAC)",
    layer3Title: "Lapis 3 · Akar Penuh (QAC)",
    tokenVerseStats: "{tokens} token ({verses} ayat)",
    excludedTag: "Dikecualikan: {n}",
    rootLemmaMeta: "Akar: {root} · Lemma: {lemma} ·",
    lemmaSpread: "Sebaran lemma: Makkiyah {mec} ({pct}%)",
    medinanSpread: "Madaniyah {med} ({pct}%)",
    surfaceFormsSummary: "Lihat rincian bentuk kata (surface forms) lemma {label} ({n} bentuk)",
    arabicFormCol: "Bentuk Arab",
    frequencyCol: "Frekuensi",
    tokensUnit: "{n} token",
    auditTabPopular: "Masuk Filter Populer ({n})",
    auditTabExcluded: "Dikecualikan + Alasan ({n})",
    auditTabLemma: "Semua Lemma ({n})",
    auditTabRoot: "Semua Akar ({n})",
    auditSlicePopular: "Audit Lapis 1 (Masuk Filter): {label}",
    auditSliceExcluded: "Audit Lapis 1 (Dikecualikan): {label}",
    auditSliceLemma: "Audit Lapis 2 (Semua Lemma): {label}",
    auditSliceRoot: "Audit Lapis 3 (Semua Akar): {label}",
    tokenOnVerses: "{tokens} token pada {verses} ayat",
    rootSuffix: "akar",
    compareModeLabel: "Mode Perbandingan",
    wordALabel: "Kata A (Hijau)",
    wordBLabel: "Kata B (Kuning)",
    wordAPlaceholder: "Ketik kata Indonesia (mis. matahari, kuda) atau Arab...",
    wordBPlaceholder: "Ketik kata Indonesia (mis. bulan, hujan) atau Arab...",
    corpusFreq: "Frekuensi korpus",
    meccanVerses: "Makkiyah: {n} ayat",
    medinanVerses: "Madaniyah: {n} ayat",
    sharedIntersectionTab: "Ayat Irisan Bersama ({n})",
    allVersesTab: "Semua Ayat {ar} ({n})",
    compareNotFound: "Tidak ditemukan di kamus {mode} maupun terjemahan.",
    versesWithBoth: "Ayat yang memuat {a} dan {b}",
    intersectionCount: "{n} ayat irisan",
    noSharedVerses: "Kedua kata ini tidak muncul bersama dalam satu ayat yang sama.",
    allVersesContaining: "Semua ayat memuat {ar}",
    // Explorer
    expSearchPlaceholder: "Cari kata Indonesia (kuda, hujan, sabar), Arab, atau akar...",
    expSearchAria: "Cari ayat Al-Qur'an",
    expFilterSummary: "Filter Surah, Juz & Topik",
    allJuz: "Semua Juz (1–30)",
    allSurah: "Semua Surah (1–114)",
    surahChartTitle: "Peta Sebaran Sepanjang 114 Surah",
    surahChartSubDefault: "Klik batang surah untuk menyaring daftar ayat (Hijau: Makkiyah · Kuning: Madaniyah).",
    clearSurahFilter: "Hapus filter surah",
    viewFullVerses: "Ayat Penuh",
    viewConcordance: "Concordance (KWIC)",
    surahHoverInfo: "QS {no}. {name} ({rev}): {count} ayat cocok",
    surahFilteredInfo: "Disaring ke QS {no}. {name}: {count} ayat (dari total {total} ayat di {surahs} surah).",
    surahSummaryInfo: "{total} ayat cocok tersebar di {surahs} surah · Klik batang surah untuk menyaring.",
    rootDetected: "Akar terdeteksi",
    rootSelected: "Akar dipilih",
    viewInNetwork: "Lihat di Jejaring",
    relatedArabicRoots: "Akar Arab terkait:",
    networkOf: "Jejaring {ar}",
    searchResultsTitle: "Hasil pencarian \"{q}\"",
    verseListTitle: "Daftar Ayat",
    kwicEmpty: "Tampilan Concordance (KWIC) menyelaraskan kata Arab yang cocok di tengah baris. Ketik kata/akar Arab (mis. <strong>صبر</strong> atau <strong>sbr</strong>), atau kembali ke tampilan <strong>Ayat Penuh</strong> untuk pencarian terjemahan.",
    kwicColRef: "Referensi",
    kwicColAfter: "Konteks Sesudah (←)",
    kwicColMatch: "Kata Target",
    kwicColBefore: "Konteks Sebelum (→)",
    // Footer
    footerLicense: "<strong>Quran Explorer</strong> — Lisensi kode <strong>GNU GPL-3.0</strong> · Penggunaan data <strong>Non-komersial</strong>.",
    footerSources: "Terjemahan Bahasa Indonesia resmi: Kementerian Agama RI melalui <a href=\"https://tanzil.net/trans/\" target=\"_blank\" rel=\"noopener\">Tanzil Project</a> (<code>id.indonesian</code>) · Terjemahan Inggris: Clear Quran Dataset · Morfologi akar/lemma/POS: <a href=\"https://corpus.quran.com/\" target=\"_blank\" rel=\"noopener\">Quranic Arabic Corpus v0.4</a> (Kais Dukes, University of Leeds) · Font Mushaf Utsmani: <a href=\"https://fonts.qurancomplex.gov.sa/\" target=\"_blank\" rel=\"noopener\">KFGQPC Uthmanic Script HAFS</a>.",
    // Sample queries
    expSamples: ["kuda", "hujan", "sabar", "bersyukur", "صبر", "تعاون"],
  },
  en: {
    pageTitle: "Quran Explorer — Word Networks & Morphological Audit",
    corpusMeta: "{verses} verses · {roots} Arabic roots · Clear Quran & QAC v0.4",
    corpusMetaLoading: "6,236 verses · QAC v0.4 · Morphological Corpus",
    loadingBanner: "Loading Quran corpus (6,236 verses & QAC v0.4 morphological index)...",
    tabNetwork: "Word Network",
    tabMiracles: "Word Symmetry Lab",
    tabExplorer: "Search & Spread",
    themeLight: "Light",
    themeSepia: "Sepia",
    themeDark: "Dark",
    themeGroupAria: "Select display theme",
    langGroupAria: "Select interface language",
    netSearchPlaceholder: "Search word (e.g. horse, rain, patience, paradise) or Arabic...",
    netSearchAria: "Search word for network",
    filterOptions: "Filters & Options",
    morphMode: "Morphology Mode",
    rootLabel: "Root",
    lemmaLabel: "Lemma",
    revelationPeriod: "Revelation Period",
    revAllFull: "All (Meccan & Medinan)",
    revMeccanOnly: "Meccan only",
    revMedinanOnly: "Medinan only",
    revAll: "All",
    meccan: "Meccan",
    medinan: "Medinan",
    verseTopic: "Verse Topic",
    allTopics: "All Topics ({n})",
    companionWords: "Co-occurring words",
    hideCommonTitle: "Hide ultra-common words",
    hideCommonSub: "Filter high-frequency words so thematic links stand out",
    graphTitle: "Verse Co-occurrence Graph",
    graphSub: "Click any word or connecting edge to inspect the underlying verses.",
    btnDrag: "Drag",
    btnLock: "Lock",
    btnReset: "Reset",
    legendCenter1: "Center word 1",
    legendCenter2: "Center word 2",
    legendCenter3: "Center word 3",
    legendNeighbor: "Companion word (edge thickness = shared verses)",
    netSummary: "{nodes} nodes · {edges} edges · {verses} verses",
    selectNodeOrEdge: "Select a node or edge on the graph",
    selectNodeOrEdgeSub: "Click a word or connecting line to view its morphological profile and source verses.",
    makeCenter: "Set as network center",
    checkQacDict: "Check QAC dictionary ↗",
    checkQac: "Check on QAC ↗",
    checkRootQac: "Check root on QAC ↗",
    totalCorpus: "Corpus total: <strong>{count}</strong> tokens ({verses} verses)",
    matchingFilter: "Matching filter: <strong>{verses}</strong> verses",
    revSplitPct: "Meccan {mec}% · Medinan {med}%",
    versesContaining: "Verses containing {ar}",
    versesCount: "{n} verses",
    sharedVersesTag: "{n} shared verses",
    greenLabel: "Teal",
    yellowLabel: "Amber",
    intersectionVerses: "Shared verses ({a} & {b})",
    acNotFound: "No matches found for \"{q}\" in the {mode} lexicon or English translation.",
    acRelatedHint: "related to \"{q}\" ({cooc}/{total} verses) · {count}x",
    acReplace: "Replace",
    acAdd: "+ Add",
    graphEmpty: "Choose a preset or search a word (e.g. horse, patience, rain) above.",
    graphVerseUnit: "{n} verses",
    // Verse panel
    sourceVerification: "Verify source:",
    excludedPrefix: "Excluded:",
    emptyVerses: "No verses match the current filter.",
    showMoreVerses: "Show more ({shown} of {total} verses)",
    showMoreHits: "Show more ({shown} of {total} occurrences)",
    // Miracles
    miraclesHeading: "Word Symmetry & Numerical Audit Lab",
    miraclesDesc: "3-layer transparent audit (Popular Filter, Standard Lemma, Full Root) — every count is computed live from QAC v0.4 and traceable to the exact verses.",
    catalogStudies: "{n} Curated Studies",
    compareTwoWords: "Compare Any 2 Words",
    openInNetwork: "Open in Word Network",
    openInNetworkShort: "Open in Network",
    methodologyNote: "Methodology Note (QAC v0.4):",
    layer1Title: "Layer 1 · Popular Filter",
    layer2Title: "Layer 2 · Standard Lemma (QAC)",
    layer3Title: "Layer 3 · Full Root (QAC)",
    tokenVerseStats: "{tokens} tokens ({verses} verses)",
    excludedTag: "Excluded: {n}",
    rootLemmaMeta: "Root: {root} · Lemma: {lemma} ·",
    lemmaSpread: "Lemma spread: Meccan {mec} ({pct}%)",
    medinanSpread: "Medinan {med} ({pct}%)",
    surfaceFormsSummary: "Inspect surface forms of lemma {label} ({n} forms)",
    arabicFormCol: "Arabic Form",
    frequencyCol: "Frequency",
    tokensUnit: "{n} tokens",
    auditTabPopular: "Included in Popular Filter ({n})",
    auditTabExcluded: "Excluded + Reasons ({n})",
    auditTabLemma: "All Lemma Occurrences ({n})",
    auditTabRoot: "All Root Occurrences ({n})",
    auditSlicePopular: "Layer 1 Audit (Included): {label}",
    auditSliceExcluded: "Layer 1 Audit (Excluded): {label}",
    auditSliceLemma: "Layer 2 Audit (All Lemma): {label}",
    auditSliceRoot: "Layer 3 Audit (All Root): {label}",
    tokenOnVerses: "{tokens} tokens across {verses} verses",
    rootSuffix: "root",
    compareModeLabel: "Comparison Mode",
    wordALabel: "Word A (Teal)",
    wordBLabel: "Word B (Amber)",
    wordAPlaceholder: "Type an English word (e.g. sun, horse) or Arabic...",
    wordBPlaceholder: "Type an English word (e.g. moon, rain) or Arabic...",
    corpusFreq: "Corpus frequency",
    meccanVerses: "Meccan: {n} verses",
    medinanVerses: "Medinan: {n} verses",
    sharedIntersectionTab: "Shared Verses ({n})",
    allVersesTab: "All Verses {ar} ({n})",
    compareNotFound: "Not found in the {mode} lexicon or translation.",
    versesWithBoth: "Verses containing both {a} and {b}",
    intersectionCount: "{n} shared verses",
    noSharedVerses: "These two words do not appear together in the same verse.",
    allVersesContaining: "All verses containing {ar}",
    // Explorer
    expSearchPlaceholder: "Search English (horse, rain, patience), Arabic, or root...",
    expSearchAria: "Search Quran verses",
    expFilterSummary: "Filter by Surah, Juz & Topic",
    allJuz: "All Juz (1–30)",
    allSurah: "All Surahs (1–114)",
    surahChartTitle: "Distribution Across 114 Surahs",
    surahChartSubDefault: "Click any surah bar to filter verses (Teal: Meccan · Amber: Medinan).",
    clearSurahFilter: "Clear surah filter",
    viewFullVerses: "Full Verses",
    viewConcordance: "Concordance (KWIC)",
    surahHoverInfo: "QS {no}. {name} ({rev}): {count} matching verses",
    surahFilteredInfo: "Filtered to QS {no}. {name}: {count} verses (of {total} total across {surahs} surahs).",
    surahSummaryInfo: "{total} matching verses across {surahs} surahs · Click any surah bar to filter.",
    rootDetected: "Detected root",
    rootSelected: "Selected root",
    viewInNetwork: "Open in Network",
    relatedArabicRoots: "Related Arabic roots:",
    networkOf: "Network: {ar}",
    searchResultsTitle: "Search results for \"{q}\"",
    verseListTitle: "Verse List",
    kwicEmpty: "Concordance (KWIC) aligns matching Arabic words at the center of each row. Enter an Arabic word or root (e.g. <strong>صبر</strong> or <strong>sbr</strong>), or switch back to <strong>Full Verses</strong> for translation search.",
    kwicColRef: "Reference",
    kwicColAfter: "Following Context (←)",
    kwicColMatch: "Target Word",
    kwicColBefore: "Preceding Context (→)",
    // Footer
    footerLicense: "<strong>Quran Explorer</strong> — Code license <strong>GNU GPL-3.0</strong> · Data usage <strong>Non-commercial</strong>.",
    footerSources: "English translation: Clear Quran Dataset · Indonesian translation: Kemenag RI via <a href=\"https://tanzil.net/trans/\" target=\"_blank\" rel=\"noopener\">Tanzil Project</a> (<code>id.indonesian</code>) · Root/lemma/POS morphology: <a href=\"https://corpus.quran.com/\" target=\"_blank\" rel=\"noopener\">Quranic Arabic Corpus v0.4</a> (Kais Dukes, University of Leeds) · Uthmani script font: <a href=\"https://fonts.qurancomplex.gov.sa/\" target=\"_blank\" rel=\"noopener\">KFGQPC Uthmanic Script HAFS</a>.",
    // Sample queries
    expSamples: ["horse", "rain", "patience", "grateful", "صبر", "تعاون"],
  },
};

const PRESETS_EN = {
  sabr_shukr_taawun: "Patience · Gratitude · Cooperation",
  iman_amal_taqwa: "Faith · Deeds · Piety",
  dunya_akhirah: "Worldly Life · Hereafter",
  ilmu_akal_hati: "Knowledge · Reason · Heart",
};

const TOPICS_EN = {
  1: "Pillars of Islam",
  2: "Faith (Iman)",
  3: "The Qur'an",
  4: "Science & Nature",
  5: "Righteous Deeds",
  6: "Da'wah",
  7: "Striving (Jihad)",
  8: "Human & Community Relations",
  9: "Ethics & Character",
  10: "Property & Wealth Rules",
  11: "Legal Matters",
  12: "State & Society",
  13: "Agriculture & Trade",
  14: "History & Stories",
  15: "Religions",
};

const MIRACLES_EN = {
  yaum: {
    title: "Yawm (Day) — 365 vs 405",
    category: "Time & Nature",
    summary: "Comparing the popular 365-day count against all standard lemma and root occurrences of يَوْم in the Qur'an.",
    methodology_note: "In QAC v0.4, lemma يَوْم (yawm) occurs 405 times. The popular count of 365 is reached exactly when restricted to singular forms without pronoun suffixes (excluding 27 plurals such as أَيَّام, 3 duals يَوْمَيْنِ, and 10 pronominal singulars such as يَوْمُكُمْ).",
    terms: ["Yawm (Day)"],
    rules: ["Singular without pronoun suffix"],
  },
  syahr: {
    title: "Shahr (Month) — 12 vs 21",
    category: "Time & Nature",
    summary: "Auditing the 12-months-in-a-year count on singular forms of lemma شَهْر versus dual and plural forms.",
    methodology_note: "Lemma شَهْر (shahr) appears 21 times in total. Restricted to singular forms without pronoun suffixes, it occurs exactly 12 times — the other 9 occurrences are 7 plurals (أَشْهُر/شُهُور) and 2 duals (شَهْرَيْنِ).",
    terms: ["Shahr (Month)"],
    rules: ["Singular without pronoun suffix"],
  },
  dunya_akhirah: {
    title: "Dunya vs Akhirah — 115 vs 115",
    category: "Conceptual Pairs",
    summary: "Balance between worldly life (الدُّنْيَا) and the Hereafter (الآخِرَة) at the feminine lemma level.",
    methodology_note: "Lemma دُنْيَا (dunya) appears exactly 115 times. In QAC v0.4, lemma آخِر (akhir) includes both feminine الآخِرَة (Hereafter, 115 times) and 40 masculine forms like الْيَوْمِ الآخِرِ or الآخِرِينَ (155 lemma total; full root أ-خ-ر = 250). Filtering feminine forms separates them transparently.",
    terms: ["Dunya (World)", "Akhirah (Hereafter)"],
    rules: [null, "Feminine form (الآخِرَة)"],
  },
  malaikat_syaitan: {
    title: "Angels vs Devils — 88 vs 88",
    category: "Conceptual Pairs",
    summary: "Exact symmetry between lemma مَلَك (angel) and شَيْطَان (devil/satan) across the entire Qur'an.",
    methodology_note: "At the QAC v0.4 standard lemma level, مَلَك (singular, dual, and plural مَلَائِكَة) occurs exactly 88 times, matching lemma شَيْطَان (singular and plural شَيَاطِين) at 88 times. At the full root level counts diverge because root م-ل-ك (206) also yields مُلْك (dominion) and مَلِك (king).",
    terms: ["Mala'ikah (Angels)", "Shaytan (Devil)"],
    rules: [null, null],
  },
  sabr_shukr_taawun: {
    title: "Patience, Gratitude & Cooperation",
    category: "Ethics & Society",
    summary: "Core study of this project: dissecting roots ص-ب-ر, ش-ك-ر, and ع-و-ن down to mutual cooperation vs seeking help.",
    methodology_note: "In QAC v0.4, roots ص-ب-ر = 103, ش-ك-ر = 75, and ع-و-ن = 11. For root ع-و-ن, it is crucial to distinguish lemma تَعَاوَنَ (mutual cooperation, only 2 occurrences, both in QS 5:2) from اِسْتَعَانَ (seeking Allah's help, 4), مُسْتَعَان (2), أَعَانَ (2), and عَوَان (1).",
    terms: ["Sabr (Patience)", "Shukr (Gratitude)", "Ta'awun (Cooperation)"],
    rules: [null, null, null],
  },
  hayah_maut: {
    title: "Life (Hayah) vs Death (Mawt)",
    category: "Conceptual Pairs",
    summary: "Comparing the core nouns حَيَاة and مَوْت alongside all derivations of roots ح-ي-ي and م-و-ت.",
    methodology_note: "As standalone nouns, lemma حَيَاة occurs 76 times and مَوْت 50 times; full roots are ح-ي-ي = 184 and م-و-ت = 165. Popular 145-vs-145 claims combine selected nouns and verbs (e.g. excluding 'shyness' اِسْتَحْيَى and 'greeting' حَيَّا from root ح-ي-ي).",
    terms: ["Hayah (Life)", "Mawt (Death)"],
    rules: [null, null],
  },
  jannah_nar: {
    title: "Paradise (Jannah) vs Fire (Nar)",
    category: "Conceptual Pairs",
    summary: "Direct comparison of lemma جَنَّة (paradise/garden) and نَار (fire/hellfire) plus their full roots.",
    methodology_note: "Lemma جَنَّة (147 occurrences, covering paradise and earthly gardens) closely parallels lemma نَار (145 occurrences, covering hellfire and physical fire). At the full root level, ج-ن-ن (201) also includes جِنّ (jinn) and مَجْنُون, while ن-و-ر (194) includes نُور (light).",
    terms: ["Jannah (Paradise)", "Nar (Fire)"],
    rules: [null, null],
  },
  lail_nahar: {
    title: "Night (Layl) vs Day (Nahar)",
    category: "Time & Nature",
    summary: "Comparing night (لَيْل/لَيْلَة) and daytime (نَهَار) — and why the full root ن-ه-ر differs sharply.",
    methodology_note: "Combined lemmas لَيْل (84) and لَيْلَة (8) total 92 occurrences, whereas lemma نَهَار (daytime) occurs 57 times. Notably, root ن-ه-ر totals 113 because it also yields نَهَر (river, 54) and تَنْهَرْ (rebuke, 2) — showing why lemma separation is essential.",
    terms: ["Layl (Night)", "Nahar (Daytime)"],
    rules: [null, null],
  },
  bahr_barr: {
    title: "Sea (Bahr) vs Land (Barr)",
    category: "Time & Nature",
    summary: "Transparent audit of the popular sea-to-land ratio claim (32 : 13) using QAC morphological features.",
    methodology_note: "The popular 32:13 (≈71%:29%) ratio is often compared to Earth's ocean-to-land surface. In QAC v0.4, lemma بَحْر occurs 41 times (33 singular, 5 dual بَحْرَيْنِ, 3 plural أَبْحُر/بِحَار), while lemma بَرّ occurs 22 times (15 singular, including some 'righteous/dutiful' uses like QS 19:14 & 52:28; some popular counts add يَبَسًا 'dry path' in QS 20:77). Every verse is auditable below.",
    terms: ["Bahr (Sea)", "Barr (Land)"],
    rules: ["Singular form", "Singular form"],
  },
  iman_kufr: {
    title: "Faith (Iman) vs Disbelief (Kufr)",
    category: "Creed & Meaning",
    summary: "Comparing verbal nouns إِيمَان and كُفْر alongside Meccan vs Medinan root distributions.",
    methodology_note: "As verbal nouns, إِيمَان occurs 45 times and كُفْر 37 times. At the full root level, أ-م-ن (879) spans the verb آمَنَ, believer مُؤْمِن, and security/trust (أَمْن/أَمَانَة), while ك-ف-ر (525) spans كَفَرَ, كَافِر, and كَفَّرَ (expiate sins).",
    terms: ["Iman (Faith)", "Kufr (Disbelief)"],
    rules: [null, null],
  },
  rahmah_adzab: {
    title: "Mercy (Rahmah) vs Punishment (Adhab)",
    category: "Creed & Meaning",
    summary: "Comparing nouns رَحْمَة and عَذَاب alongside full roots ر-ح-م (including Ar-Rahman/Ar-Rahim) vs ع-ذ-ب.",
    methodology_note: "Noun رَحْمَة occurs 114 times versus عَذَاب at 322 times. At the full root level, ر-ح-م reaches 339 (including Divine attributes الرَّحْمَٰن 57 times and الرَّحِيم 116 times outside opening Basmalahs) compared to root ع-ذ-ب at 373.",
    terms: ["Rahmah (Mercy)", "Adhab (Punishment)"],
    rules: [null, null],
  },
};

let currentLang = "id";

export function detectInitialLang() {
  try {
    const saved = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (saved === "en" || saved === "id") return saved;
  } catch (_) {}
  return "id";
}

export function getLang() {
  return currentLang;
}

export function setLang(lang, persist = true) {
  const valid = lang === "en" ? "en" : "id";
  currentLang = valid;
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = valid;
  }
  if (persist) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, valid);
    } catch (_) {}
  }
  return valid;
}

export function t(key, vars = null) {
  const table = DICT[currentLang] || DICT.id;
  let val = table[key] ?? DICT.id[key] ?? key;
  if (typeof val !== "string" || !vars) return val;
  return val.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function getLocale() {
  return currentLang === "en" ? "en-US" : "id-ID";
}

export function localizePresetTitle(preset) {
  if (currentLang === "en" && PRESETS_EN[preset.id]) return PRESETS_EN[preset.id];
  return preset.title;
}

export function localizeTopicName(topic) {
  if (!topic) return "";
  if (currentLang === "en" && TOPICS_EN[topic.id]) return TOPICS_EN[topic.id];
  return topic.name;
}

const REASONS_EN = {
  "Bentuk jamak": "Plural form",
  "Berimbuhan kata ganti (pronomina)": "With pronoun suffix",
  "Bentuk dual (mutsanna)": "Dual form",
  "Bentuk maskulin (bukan feminin الآخِرَة)": "Masculine form (not feminine الآخِرَة)",
  "Bentuk jamak; Kelas kata ADJ (di luar target)": "Plural form; Adjective POS (outside target)",
};

export function localizeReason(reason) {
  if (!reason || currentLang !== "en") return reason || "";
  return REASONS_EN[reason] || reason;
}

export function localizeStudy(study) {
  if (currentLang !== "en" || !MIRACLES_EN[study.id]) return study;
  const ov = MIRACLES_EN[study.id];
  return {
    ...study,
    title: ov.title || study.title,
    category: ov.category || study.category,
    summary: ov.summary || study.summary,
    methodology_note: ov.methodology_note || study.methodology_note,
    terms: study.terms.map((term, idx) => ({
      ...term,
      label: ov.terms?.[idx] || term.label,
      layers: {
        ...term.layers,
        popular: term.layers.popular
          ? { ...term.layers.popular, rule_label: ov.rules?.[idx] || term.layers.popular.rule_label }
          : term.layers.popular,
      },
    })),
  };
}

export function applyStaticTranslations(root = document) {
  if (!root) return;
  if (typeof document !== "undefined") {
    document.title = t("pageTitle");
  }
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll("[data-i18n-html]").forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });
  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.setAttribute("placeholder", t(el.dataset.i18nPlaceholder));
  });
  root.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nAria));
  });
}
