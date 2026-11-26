"""Curated 3-layer morphological word-symmetry studies computed directly from QAC v0.4."""

from __future__ import annotations

from collections import Counter
from typing import Any

MIRACLE_STUDIES: list[dict[str, Any]] = [
    {
        "id": "yaum",
        "title": "Yaum (Hari) — 365 vs 405",
        "category": "Waktu & Alam",
        "summary": "Perbandingan klaim populer 365 hari dengan total seluruh bentuk lemma dan akar kata يَوْم di Al-Qur'an.",
        "methodology_note": (
            "Dalam QAC v0.4, lemma يَوْم (yawm) muncul 405 kali. Angka populer 365 diperoleh secara persis "
            "ketika hitungan dibatasi pada bentuk tunggal tanpa sufiks kata ganti (mengecualikan 27 bentuk jamak "
            "seperti أَيَّام, 3 bentuk dual يَوْمَيْنِ, dan 10 bentuk tunggal berpronomina seperti يَوْمُكُمْ)."
        ),
        "terms": [
            {
                "label": "Yaum (Hari)",
                "ar": "يَوْم",
                "root_bw": "ywm",
                "lemma_bw": ["yawom"],
                "popular_filter": {
                    "rule_label": "Tunggal tanpa sufiks kata ganti",
                    "num_in": ["S"],
                    "has_pron_suffix": False,
                },
            }
        ],
    },
    {
        "id": "syahr",
        "title": "Syahr (Bulan) — 12 vs 21",
        "category": "Waktu & Alam",
        "summary": "Audit angka 12 bulan dalam setahun pada bentuk tunggal lemma شَهْر dibanding bentuk dual dan jamak.",
        "methodology_note": (
            "Lemma شَهْر (syahr) muncul 21 kali secara keseluruhan. Jika dibatasi ke bentuk tunggal tanpa sufiks "
            "pronomina, jumlahnya tepat 12 kali—sedangkan 9 kemunculan lainnya adalah 7 bentuk jamak (أَشْهُر/شُهُور) "
            "dan 2 bentuk dual (شَهْرَيْنِ)."
        ),
        "terms": [
            {
                "label": "Syahr (Bulan)",
                "ar": "شَهْر",
                "root_bw": "$hr",
                "lemma_bw": ["$ahor"],
                "popular_filter": {
                    "rule_label": "Tunggal tanpa sufiks kata ganti",
                    "num_in": ["S"],
                    "has_pron_suffix": False,
                },
            }
        ],
    },
    {
        "id": "dunya_akhirah",
        "title": "Dunya vs Akhirah — 115 vs 115",
        "category": "Pasangan Konseptual",
        "summary": "Keseimbangan sebutan kehidupan dunia (الدُّنْيَا) dan akhirat (الآخِرَة) pada level lemma feminin.",
        "methodology_note": (
            "Lemma دُنْيَا (dunya) muncul tepat 115 kali. Pada QAC v0.4, lemma آخِر (akhir) mencakup bentuk feminin "
            "الآخِرَة (akhirat, 115 kali) sekaligus 40 bentuk maskulin seperti الْيَوْمِ الآخِرِ atau الآخِرِينَ "
            "(total 155 lemma; akar أ-خ-ر penuh 250 kali). Filter bentuk feminin memisahkan keduanya secara transparan."
        ),
        "terms": [
            {
                "label": "Dunya",
                "ar": "دُنْيَا",
                "root_bw": "dnw",
                "lemma_bw": ["d~unoyaA"],
                "popular_filter": None,
            },
            {
                "label": "Akhirah",
                "ar": "آخِرَة",
                "root_bw": "Axr",
                "lemma_bw": ["A^xir"],
                "popular_filter": {
                    "rule_label": "Bentuk feminin (الآخِرَة / akhirat)",
                    "gen_in": ["F"],
                },
            },
        ],
    },
    {
        "id": "malaikat_syaitan",
        "title": "Malaikat vs Syaitan — 88 vs 88",
        "category": "Pasangan Konseptual",
        "summary": "Keseimbangan jumlah kemunculan lemma مَلَك (malaikat) dan شَيْطَان (syaitan) di seluruh Al-Qur'an.",
        "methodology_note": (
            "Pada level lemma baku QAC v0.4, مَلَك (tunggal, dual, dan jamak مَلَائِكَة) muncul tepat 88 kali, "
            "sama persis dengan lemma شَيْطَان (tunggal dan jamak شَيَاطِين) sebanyak 88 kali. Pada level akar kata "
            "penuh angkanya berbeda karena akar م-ل-ك (206 kali) juga melahirkan مُلْك (kerajaan) dan مَلِك (raja)."
        ),
        "terms": [
            {
                "label": "Malaikat",
                "ar": "مَلَك",
                "root_bw": "mlk",
                "lemma_bw": ["malak"],
                "popular_filter": None,
            },
            {
                "label": "Syaitan",
                "ar": "شَيْطَان",
                "root_bw": "$Tn",
                "lemma_bw": ["$ayoTa`n"],
                "popular_filter": None,
            },
        ],
    },
    {
        "id": "sabr_shukr_taawun",
        "title": "Sabar, Syukur & Ta'awun",
        "category": "Akhlak & Sosial",
        "summary": "Studi inti project ini: membedah akar ص-ب-ر, ش-ك-ر, dan ع-و-ن hingga perbedaan lemma kolaborasi vs memohon pertolongan.",
        "methodology_note": (
            "Dibanding eksperimen awal memakai qalsadi (97 / 71 / 10), korpus baku QAC v0.4 mencatat akar ص-ب-ر = 103, "
            "ش-ك-ر = 75, dan ع-و-ن = 11. Khusus akar ع-و-ن, penting membedakan lemma تَعَاوَنَ (tolong-menolong / kolaborasi, "
            "hanya 2 kali dan keduanya di QS 5:2) dari lemma اِسْتَعَانَ (memohon pertolongan Allah, 4 kali), مُسْتَعَان (2), "
            "أَعَانَ (2), dan عَوَان (1)."
        ),
        "terms": [
            {
                "label": "Sabar",
                "ar": "صبر",
                "root_bw": "Sbr",
                "lemma_bw": ["Sabara"],
                "popular_filter": None,
            },
            {
                "label": "Syukur",
                "ar": "شكر",
                "root_bw": "$kr",
                "lemma_bw": ["$akara"],
                "popular_filter": None,
            },
            {
                "label": "Ta'awun",
                "ar": "تعاون",
                "root_bw": "Ewn",
                "lemma_bw": ["taEaAwanu"],
                "popular_filter": None,
            },
        ],
    },
    {
        "id": "hayah_maut",
        "title": "Hayah (Hidup) vs Maut (Mati)",
        "category": "Pasangan Konseptual",
        "summary": "Perbandingan kata benda utama حَيَاة dan مَوْت beserta seluruh turunan akar ح-ي-ي dan م-و-ت.",
        "methodology_note": (
            "Pada level kata benda tunggalnya, lemma حَيَاة muncul 76 kali dan مَوْت muncul 50 kali; pada level akar penuh "
            "ح-ي-ي = 184 dan م-و-ت = 165. Klaim populer 145 vs 145 di sebagian literatur menggabungkan kombinasi kata benda "
            "dan kata kerja pilihan (mis. mengecualikan makna 'malu' اِسْتَحْيَى dan 'salam' حَيَّا dari akar ح-ي-ي)."
        ),
        "terms": [
            {
                "label": "Hayah (Hidup)",
                "ar": "حَيَاة",
                "root_bw": "Hyy",
                "lemma_bw": ["Hayaw`p"],
                "popular_filter": None,
            },
            {
                "label": "Maut (Mati)",
                "ar": "مَوْت",
                "root_bw": "mwt",
                "lemma_bw": ["mawot"],
                "popular_filter": None,
            },
        ],
    },
    {
        "id": "jannah_nar",
        "title": "Jannah (Surga) vs Nar (Neraka)",
        "category": "Pasangan Konseptual",
        "summary": "Perbandingan langsung lemma جَنَّة (surga/taman) dengan نَار (api/neraka) serta perluasan akarnya.",
        "methodology_note": (
            "Lemma جَنَّة (147 kali, mencakup makna surga maupun kebun/taman) sangat dekat dengan lemma نَار (145 kali, "
            "mencakup neraka maupun api duniawi). Di level akar penuh, ج-ن-ن (201) juga memuat جِنّ (jin) dan مَجْنُون, "
            "sedangkan ن-و-ر (194) juga memuat نُور (cahaya)."
        ),
        "terms": [
            {
                "label": "Jannah",
                "ar": "جَنَّة",
                "root_bw": "jnn",
                "lemma_bw": ["jan~ap"],
                "popular_filter": None,
            },
            {
                "label": "Nar",
                "ar": "نَار",
                "root_bw": "nwr",
                "lemma_bw": ["naAr"],
                "popular_filter": None,
            },
        ],
    },
    {
        "id": "lail_nahar",
        "title": "Lail (Malam) vs Nahar (Siang)",
        "category": "Waktu & Alam",
        "summary": "Mengamati sebaran malam (لَيْل/لَيْلَة) dan siang (نَهَار) — serta mengapa akar ن-ه-ر berbeda jauh.",
        "methodology_note": (
            "Gabungan lemma لَيْل (84) dan لَيْلَة (8) berjumlah 92 kali, sedangkan lemma نَهَار (siang) muncul 57 kali. "
            "Menariknya, akar ن-ه-ر berjumlah 113 karena juga melahirkan lemma نَهَر (sungai, 54 kali) dan تَنْهَرْ (membentak, 2 kali)—"
            "contoh kuat mengapa pemisahan lemma wajib ada di samping akar kata."
        ),
        "terms": [
            {
                "label": "Lail (Malam)",
                "ar": "لَيْل",
                "root_bw": "lyl",
                "lemma_bw": ["layol", "layolap"],
                "popular_filter": None,
            },
            {
                "label": "Nahar (Siang)",
                "ar": "نَهَار",
                "root_bw": "nhr",
                "lemma_bw": ["nahaAr"],
                "popular_filter": None,
            },
        ],
    },
    {
        "id": "bahr_barr",
        "title": "Bahr (Laut) vs Barr (Darat)",
        "category": "Waktu & Alam",
        "summary": "Audit transparan terhadap klaim populer rasio laut dan darat (32 : 13) berbasis fitur morfologi QAC.",
        "methodology_note": (
            "Klaim populer rasio 32:13 (≈71%:29%) sering dikaitkan dengan proporsi lautan dan daratan Bumi. "
            "Di QAC v0.4, lemma بَحْر muncul 41 kali (33 bentuk tunggal, 5 dual بَحْرَيْنِ, 3 jamak أَبْحُر/بِحَار). "
            "Sementara lemma بَرّ muncul 22 kali (15 tunggal, termasuk sebagian konteks sifat 'berbakti/baik' seperti QS 19:14 & 52:28 "
            "di luar arti daratan; sebagian hitungan populer menambahkan kata يَبَسًا 'kering' di QS 20:77). "
            "Semua ayat bisa diaudit langsung di bawah ini."
        ),
        "terms": [
            {
                "label": "Bahr (Laut)",
                "ar": "بَحْر",
                "root_bw": "bHr",
                "lemma_bw": ["baHor"],
                "popular_filter": {
                    "rule_label": "Bentuk tunggal (tanpa dual/jamak)",
                    "num_in": ["S"],
                },
            },
            {
                "label": "Barr (Darat/Baik)",
                "ar": "بَرّ",
                "root_bw": "brr",
                "lemma_bw": ["bar~"],
                "popular_filter": {
                    "rule_label": "Kata benda tunggal (POS N, singular)",
                    "pos_in": ["N"],
                    "num_in": ["S"],
                },
            },
        ],
    },
    {
        "id": "iman_kufr",
        "title": "Iman vs Kufr",
        "category": "Aqidah & Makna",
        "summary": "Perbandingan frekuensi masdar إِيمَان dan كُفْر serta dominasi masing-masing akar pada ayat Makkiyah vs Madaniyah.",
        "methodology_note": (
            "Pada bentuk kata benda masdar, إِيمَان muncul 45 kali dan كُفْر muncul 37 kali. Pada level akar kata penuh, "
            "أ-م-ن (879 kali) mencakup kata kerja آمَنَ, pelaku مُؤْمِن, sekaligus makna keamanan (أَمْن/أَمَانَة), "
            "sedangkan ك-ف-ر (525 kali) mencakup كَفَرَ, كَافِر, dan كَفَّرَ (menghapus dosa)."
        ),
        "terms": [
            {
                "label": "Iman",
                "ar": "إِيمَان",
                "root_bw": "Amn",
                "lemma_bw": ["<iyma`n"],
                "popular_filter": None,
            },
            {
                "label": "Kufr",
                "ar": "كُفْر",
                "root_bw": "kfr",
                "lemma_bw": ["kufor"],
                "popular_filter": None,
            },
        ],
    },
    {
        "id": "rahmah_adzab",
        "title": "Rahmah vs Adzab",
        "category": "Aqidah & Makna",
        "summary": "Perbandingan kata benda رَحْمَة dan عَذَاب serta keseluruhan akar ر-ح-م (termasuk Ar-Rahman/Ar-Rahim) vs ع-ذ-ب.",
        "methodology_note": (
            "Kata benda رَحْمَة muncul 114 kali sedangkan عَذَاب muncul 322 kali. Namun pada level akar penuh, "
            "ر-ح-م mencapai 339 kali (termasuk nama sifat الرَّحْمَٰن 57 kali dan الرَّحِيم 116 kali di luar Basmalah pembuka surah) "
            "dibanding akar ع-ذ-ب sebanyak 373 kali."
        ),
        "terms": [
            {
                "label": "Rahmah",
                "ar": "رَحْمَة",
                "root_bw": "rHm",
                "lemma_bw": ["raHomap"],
                "popular_filter": None,
            },
            {
                "label": "Adzab",
                "ar": "عَذَاب",
                "root_bw": "E*b",
                "lemma_bw": ["Ea*aAb"],
                "popular_filter": None,
            },
        ],
    },
]


def match_token_filter(word: dict[str, Any], rule: dict[str, Any]) -> tuple[bool, str | None]:
    """Evaluate a structured morphological filter over a QAC word record."""
    reasons: list[str] = []

    if "num_in" in rule and word["num"] not in rule["num_in"]:
        num_label = {"P": "Bentuk jamak", "D": "Bentuk dual (mutsanna)", "S": "Bentuk tunggal"}
        reasons.append(num_label.get(word["num"], f"Jumlah {word['num']}"))

    if "gen_in" in rule and word["gen"] not in rule["gen_in"]:
        if rule["gen_in"] == ["F"]:
            reasons.append("Bentuk maskulin (bukan feminin الآخِرَة)")
        else:
            reasons.append(f"Gender {word['gen'] or 'netral'} (di luar target)")

    if "pos_in" in rule and word["pos"] not in rule["pos_in"]:
        reasons.append(f"Kelas kata {word['pos']} (di luar target)")

    if "vf_in" in rule and word["vf"] not in rule["vf_in"]:
        reasons.append(f"Wazan fi'il {word['vf']} (di luar target)")

    if "has_pron_suffix" in rule and word["has_pron_suffix"] != rule["has_pron_suffix"]:
        if rule["has_pron_suffix"] is False:
            reasons.append("Berimbuhan kata ganti (pronomina)")
        else:
            reasons.append("Tanpa imbuhan kata ganti (pronomina)")

    if "has_det_prefix" in rule and word["has_det_prefix"] != rule["has_det_prefix"]:
        reasons.append("Status ma'rifah (al-) berbeda")

    if reasons:
        return False, "; ".join(reasons)
    return True, None


def evaluate_miracle_studies(
    verses_base: list[dict[str, Any]],
    by_ayah: dict[tuple[int, int], list[dict[str, Any]]],
    spans_by_ayah: dict[tuple[int, int], list[list[int]]],
) -> list[dict[str, Any]]:
    """Compute all 3 layers dynamically from QAC v0.4 for every study in MIRACLE_STUDIES."""
    # Pre-index all QAC words by lemma_bw and root_bw for O(1) study evaluation
    by_lemma: dict[str, list[tuple[dict[str, Any], dict[str, Any], list[int]]]] = {}
    by_root: dict[str, list[tuple[dict[str, Any], dict[str, Any], list[int]]]] = {}

    for v in verses_base:
        key = (v["surah"], v["ayah"])
        qac_words = by_ayah[key]
        spans = spans_by_ayah[key]
        for w, span in zip(qac_words, spans):
            if w["lemma_bw"]:
                by_lemma.setdefault(w["lemma_bw"], []).append((v, w, span))
            if w["root_bw"]:
                by_root.setdefault(w["root_bw"], []).append((v, w, span))

    evaluated: list[dict[str, Any]] = []

    for study in MIRACLE_STUDIES:
        out_terms: list[dict[str, Any]] = []
        for term in study["terms"]:
            lemma_hits: list[tuple[dict[str, Any], dict[str, Any], list[int]]] = []
            for lbw in term["lemma_bw"]:
                lemma_hits.extend(by_lemma.get(lbw, []))
            # Keep canonical Quran verse & word order
            lemma_hits.sort(key=lambda item: (item[0]["id"], item[1]["word_no"]))

            lemma_tokens: list[list[Any]] = []
            lemma_vids: set[int] = set()
            lemma_meccan = 0
            lemma_medinan = 0
            form_counter: Counter[str] = Counter()

            for v, w, span in lemma_hits:
                lemma_tokens.append([v["id"], span])
                lemma_vids.add(v["id"])
                if v["revelation"] == "Meccan":
                    lemma_meccan += 1
                else:
                    lemma_medinan += 1
                form_counter[w["surface_ar"]] += 1

            lemma_layer = {
                "count": len(lemma_tokens),
                "verse_count": len(lemma_vids),
                "meccan": lemma_meccan,
                "medinan": lemma_medinan,
                "tokens": lemma_tokens,
                "forms": [
                    {"ar": form, "count": cnt}
                    for form, cnt in form_counter.most_common()
                ],
            }

            popular_layer = None
            pop_rule = term.get("popular_filter")
            if pop_rule is not None:
                inc_tokens: list[list[Any]] = []
                inc_vids: set[int] = set()
                inc_meccan = 0
                inc_medinan = 0
                exc_tokens: list[list[Any]] = []
                exc_reason_counts: Counter[str] = Counter()

                for v, w, span in lemma_hits:
                    ok, reason = match_token_filter(w, pop_rule)
                    if ok:
                        inc_tokens.append([v["id"], span])
                        inc_vids.add(v["id"])
                        if v["revelation"] == "Meccan":
                            inc_meccan += 1
                        else:
                            inc_medinan += 1
                    else:
                        assert reason is not None
                        exc_tokens.append([v["id"], span, reason])
                        exc_reason_counts[reason] += 1

                popular_layer = {
                    "rule_label": pop_rule["rule_label"],
                    "count": len(inc_tokens),
                    "verse_count": len(inc_vids),
                    "meccan": inc_meccan,
                    "medinan": inc_medinan,
                    "tokens": inc_tokens,
                    "excluded_count": len(exc_tokens),
                    "excluded_tokens": exc_tokens,
                    "excluded_summary": [
                        {"reason": r, "count": c}
                        for r, c in exc_reason_counts.most_common()
                    ],
                }

            root_hits = by_root.get(term["root_bw"], [])
            root_vids: list[int] = []
            seen_rv: set[int] = set()
            root_meccan = 0
            root_medinan = 0
            root_tokens: list[list[Any]] = []
            for v, w, span in root_hits:
                root_tokens.append([v["id"], span])
                if v["revelation"] == "Meccan":
                    root_meccan += 1
                else:
                    root_medinan += 1
                if v["id"] not in seen_rv:
                    seen_rv.add(v["id"])
                    root_vids.append(v["id"])

            root_layer = {
                "count": len(root_hits),
                "verse_count": len(root_vids),
                "meccan": root_meccan,
                "medinan": root_medinan,
                "verse_ids": root_vids,
                "tokens": root_tokens,
            }

            out_terms.append(
                {
                    "label": term["label"],
                    "ar": term["ar"],
                    "root_bw": term["root_bw"],
                    "lemma_bw": term["lemma_bw"],
                    "layers": {
                        "popular": popular_layer,
                        "lemma": lemma_layer,
                        "root": root_layer,
                    },
                }
            )

        evaluated.append(
            {
                "id": study["id"],
                "title": study["title"],
                "category": study["category"],
                "summary": study["summary"],
                "methodology_note": study["methodology_note"],
                "terms": out_terms,
            }
        )

    return evaluated
