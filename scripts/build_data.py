"""Build deterministic static JSON bundles for Quran Explorer from verified raw data."""

from __future__ import annotations

import csv
import json
import shutil
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from scripts.corpus_io import (
    HAFS_FONT_FILENAME,
    QAC_FILENAME,
    ensure_hafs_font,
    load_raw_corpus,
    normalize_arabic,
    split_uthmani_words,
)
from scripts.miracles_catalog import evaluate_miracle_studies
from scripts.qac_parser import (
    align_uthmani_indices,
    buckwalter_to_arabic,
    buckwalter_to_latin,
    parse_qac_morphology,
)
from scripts.wbw_align import (
    align_glosses_to_translation,
    align_wbw_to_uthmani,
    ensure_wbw_data,
)

# Structural high-frequency roots toggled off by default in Word Network to reveal thematic links
ULTRA_COMMON_ROOTS = frozenset({"Alh", "qwl", "kwn", "rbb", "Aty", "jEl", "rAy", "swy", "$yA"})

PRESET_DEFINITIONS = [
    {
        "id": "sabr_shukr_taawun",
        "title": "Sabar · Syukur · Ta'awun",
        "mode": "root",
        "keys": ["Sbr", "$kr", "Ewn"],
    },
    {
        "id": "iman_amal_taqwa",
        "title": "Iman · Amal · Taqwa",
        "mode": "root",
        "keys": ["Amn", "Eml", "wqy"],
    },
    {
        "id": "dunya_akhirah",
        "title": "Dunya · Akhirah",
        "mode": "lemma",
        "keys": ["d~unoyaA", "A^xir"],
    },
    {
        "id": "ilmu_akal_hati",
        "title": "Ilmu · Akal · Hati",
        "mode": "root",
        "keys": ["Elm", "Eql", "qlb"],
    },
]

ATTRIBUTIONS = [
    {
        "name": "Terjemahan Bahasa Indonesia — Kementerian Agama RI (Tanzil id.indonesian)",
        "url": "https://tanzil.net/trans/",
        "license": "Non-komersial (Tanzil Project Terms of Use)",
    },
    {
        "name": "Teks Arab Imla'i — Tanzil Project (quran-simple.txt)",
        "url": "https://tanzil.net/",
        "license": "CC BY 3.0 / Non-modification of verbatim Quran text",
    },
    {
        "name": "Morfologi Al-Qur'an — Quranic Arabic Corpus v0.4 (Kais Dukes, University of Leeds)",
        "url": "https://corpus.quran.com/",
        "license": "GNU GPL-3.0",
    },
    {
        "name": "Font Mushaf Utsmani — KFGQPC Uthmanic Script HAFS (King Fahd Glorious Quran Printing Complex)",
        "url": "https://fonts.qurancomplex.gov.sa/",
        "license": "KFGQPC Uthmanic Script License (verbatim display)",
    },
    {
        "name": "Terjemahan Perkata (Word-by-Word) — Quran.com / Quran Foundation API v4",
        "url": "https://quran.com/",
        "license": "Quran Foundation Open Data",
    },
]


def _skeleton(word: str) -> str:
    return (
        normalize_arabic(word)
        .replace("ا", "")
        .replace("ء", "")
        .replace("ئ", "")
        .replace("ؤ", "")
        .replace("و", "")
        .replace("ي", "")
    )


def _align_simple_to_uthmani(ar_simple: str, ar_words: list[str]) -> list[str]:
    """Align normalized Imla'i words to Uthmani `ar_words` indices (1:1, 2:1, or 1:2)."""
    sw = split_uthmani_words(ar_simple)
    sw_n = [normalize_arabic(w) for w in sw]
    n, m = len(sw_n), len(ar_words)
    if n == m:
        return sw_n

    uw_n = [normalize_arabic(w) for w in ar_words]
    sw_k = [_skeleton(w) for w in sw]
    uw_k = [_skeleton(w) for w in ar_words]
    inf = 10**9
    dp = [[inf] * (m + 1) for _ in range(n + 1)]
    back: list[list[tuple[int, int] | None]] = [[None] * (m + 1) for _ in range(n + 1)]
    dp[0][0] = 0

    for i in range(n + 1):
        for j in range(m + 1):
            cur = dp[i][j]
            if cur >= inf:
                continue
            if i < n and j < m:
                cost = 0 if sw_n[i] == uw_n[j] else (1 if sw_k[i] == uw_k[j] else 5)
                if cur + cost < dp[i + 1][j + 1]:
                    dp[i + 1][j + 1] = cur + cost
                    back[i + 1][j + 1] = (i, j)
            if i + 2 <= n and j < m:
                cost = 1 if (sw_k[i] + sw_k[i + 1]) == uw_k[j] else 7
                if cur + cost < dp[i + 2][j + 1]:
                    dp[i + 2][j + 1] = cur + cost
                    back[i + 2][j + 1] = (i, j)
            if i < n and j + 2 <= m:
                cost = 1 if sw_k[i] == (uw_k[j] + uw_k[j + 1]) else 7
                if cur + cost < dp[i + 1][j + 2]:
                    dp[i + 1][j + 2] = cur + cost
                    back[i + 1][j + 2] = (i, j)

    if dp[n][m] >= inf:
        raise ValueError(f"Failed to align Imla'i ({n}) to Uthmani ({m}) words")

    out = [""] * m
    i, j = n, m
    while i > 0 or j > 0:
        prev = back[i][j]
        assert prev is not None
        pi, pj = prev
        joined = " ".join(sw_n[pi:i])
        for jj in range(pj, j):
            out[jj] = joined
        i, j = pi, pj
    return out


def _write_json(path: Path, payload: Any) -> Path:
    path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    return path


def build_all(
    raw_dir: Path, out_dir: Path, allow_wbw_download: bool = True
) -> dict[str, Path]:
    """Run full validation and emit meta.json, lexicon.json, verses.json, miracles.json."""
    out_dir.mkdir(parents=True, exist_ok=True)
    verses_base, surahs_meta, topics_meta = load_raw_corpus(raw_dir)
    by_ayah = parse_qac_morphology(raw_dir / QAC_FILENAME)

    if len(by_ayah) != 6236:
        raise ValueError(f"Expected 6236 QAC ayahs, got {len(by_ayah)}")

    # 1. Align every verse's Uthmani words with QAC tokens and aggregate lexicon stats
    spans_by_ayah: dict[tuple[int, int], list[list[int]]] = {}
    root_stats: dict[str, dict[str, Any]] = {}
    lemma_stats: dict[str, dict[str, Any]] = {}
    topic_verse_counts: Counter[int] = Counter()

    for v in verses_base:
        key = (v["surah"], v["ayah"])
        qac_words = by_ayah[key]
        spans = align_uthmani_indices(v["surah"], v["ayah"], v["ar_words"], qac_words)
        spans_by_ayah[key] = spans

        for tid in v["topics"]:
            topic_verse_counts[tid] += 1

        seen_roots_in_v: set[str] = set()
        seen_lemmas_in_v: set[str] = set()
        is_meccan = v["revelation"] == "Meccan"

        for w in qac_words:
            if not w["is_content"]:
                continue

            rbw = w["root_bw"]
            lbw = w["lemma_bw"]

            if rbw:
                st = root_stats.get(rbw)
                if st is None:
                    st = {
                        "bw": rbw,
                        "count": 0,
                        "verse_count": 0,
                        "meccan": 0,
                        "medinan": 0,
                        "forms": Counter(),
                    }
                    root_stats[rbw] = st
                st["count"] += 1
                st["forms"][w["surface_ar"]] += 1
                if rbw not in seen_roots_in_v:
                    seen_roots_in_v.add(rbw)
                    st["verse_count"] += 1
                    if is_meccan:
                        st["meccan"] += 1
                    else:
                        st["medinan"] += 1

            if lbw:
                lst = lemma_stats.get(lbw)
                if lst is None:
                    lst = {
                        "bw": lbw,
                        "root_bw": rbw,
                        "pos": w["pos"],
                        "count": 0,
                        "verse_count": 0,
                        "meccan": 0,
                        "medinan": 0,
                        "forms": Counter(),
                    }
                    lemma_stats[lbw] = lst
                lst["count"] += 1
                lst["forms"][w["surface_ar"]] += 1
                if lbw not in seen_lemmas_in_v:
                    seen_lemmas_in_v.add(lbw)
                    lst["verse_count"] += 1
                    if is_meccan:
                        lst["meccan"] += 1
                    else:
                        lst["medinan"] += 1

    # 2. Assign compact sequential IDs sorted by descending frequency
    sorted_roots = sorted(root_stats.values(), key=lambda x: (-x["count"], x["bw"]))
    root_id_by_bw: dict[str, int] = {}
    lex_roots: list[dict[str, Any]] = []
    for rid, st in enumerate(sorted_roots):
        root_id_by_bw[st["bw"]] = rid
        lex_roots.append(
            {
                "id": rid,
                "bw": st["bw"],
                "ar": buckwalter_to_arabic(st["bw"]),
                "latin": buckwalter_to_latin(st["bw"]),
                "count": st["count"],
                "verse_count": st["verse_count"],
                "meccan": st["meccan"],
                "medinan": st["medinan"],
                "ultra_common": st["bw"] in ULTRA_COMMON_ROOTS,
                "forms": [
                    {"ar": form, "count": cnt} for form, cnt in st["forms"].most_common(12)
                ],
            }
        )

    sorted_lemmas = sorted(lemma_stats.values(), key=lambda x: (-x["count"], x["bw"]))
    lemma_id_by_bw: dict[str, int] = {}
    lex_lemmas: list[dict[str, Any]] = []
    for lid, lst in enumerate(sorted_lemmas):
        lemma_id_by_bw[lst["bw"]] = lid
        lex_lemmas.append(
            {
                "id": lid,
                "bw": lst["bw"],
                "ar": buckwalter_to_arabic(lst["bw"]),
                "latin": buckwalter_to_latin(lst["bw"]),
                "root_id": root_id_by_bw.get(lst["root_bw"], -1) if lst["root_bw"] else -1,
                "pos": lst["pos"],
                "count": lst["count"],
                "verse_count": lst["verse_count"],
                "meccan": lst["meccan"],
                "medinan": lst["medinan"],
                "ultra_common": (lst["root_bw"] in ULTRA_COMMON_ROOTS) if lst["root_bw"] else False,
                "forms": [
                    {"ar": form, "count": cnt} for form, cnt in lst["forms"].most_common(12)
                ],
            }
        )

    # 3. Build compact verses payload (no English text) + Indonesian WBW alignment
    wbw_id = ensure_wbw_data(raw_dir, "id", allow_download=allow_wbw_download)
    verses_out: list[dict[str, Any]] = []
    for v in verses_base:
        key = (v["surah"], v["ayah"])
        vkey = f"{v['surah']}:{v['ayah']}"
        qac_words = by_ayah[key]
        spans = spans_by_ayah[key]
        tokens_compact: list[list[Any]] = []
        for w, span in zip(qac_words, spans):
            if not w["is_content"]:
                continue
            rid = root_id_by_bw.get(w["root_bw"], -1) if w["root_bw"] else -1
            lid = lemma_id_by_bw.get(w["lemma_bw"], -1) if w["lemma_bw"] else -1
            tokens_compact.append([span, rid, lid])

        verse_obj: dict[str, Any] = {
            "i": v["id"],
            "s": v["surah"],
            "a": v["ayah"],
            "j": v["juz"],
            "r": "M" if v["revelation"] == "Meccan" else "D",
            "ar": v["ar"],
            "aw": v["ar_words"],
            "awp": _align_simple_to_uthmani(v["ar_simple"], v["ar_words"]),
            "ap": v["ar_plain"],
            "id": v["id_text"],
            "tp": v["topics"],
            "tk": tokens_compact,
        }
        if wbw_id and vkey in wbw_id:
            wb_id = align_wbw_to_uthmani(wbw_id[vkey], v["ar_words"])
            al_id = align_glosses_to_translation(wb_id, v["id_text"], lang="id")
            verse_obj["wb"] = wb_id
            verse_obj["al"] = al_id
        verses_out.append(verse_obj)

    # 4. Evaluate 3-layer miracles catalog & validate strict invariants
    miracles_out = evaluate_miracle_studies(verses_base, by_ayah, spans_by_ayah)
    valid_vids = {v["i"] for v in verses_out}
    for study in miracles_out:
        for term in study["terms"]:
            term["root_id"] = root_id_by_bw.get(term["root_bw"], -1)
            term["lemma_ids"] = [lemma_id_by_bw.get(lbw, -1) for lbw in term["lemma_bw"]]
            lem = term["layers"]["lemma"]
            assert lem["count"] == len(lem["tokens"])
            assert all(tok[0] in valid_vids for tok in lem["tokens"])
            pop = term["layers"]["popular"]
            if pop is not None:
                assert pop["count"] == len(pop["tokens"])
                assert pop["excluded_count"] == len(pop["excluded_tokens"])
                assert pop["count"] + pop["excluded_count"] == lem["count"]

    # 5. Resolve presets & meta payload
    presets_out = []
    for preset in PRESET_DEFINITIONS:
        lookup = root_id_by_bw if preset["mode"] == "root" else lemma_id_by_bw
        ids = [lookup[k] for k in preset["keys"] if k in lookup]
        if len(ids) != len(preset["keys"]):
            raise ValueError(f"Unresolved preset keys in {preset['id']}")
        presets_out.append(
            {
                "id": preset["id"],
                "title": preset["title"],
                "mode": preset["mode"],
                "ids": ids,
            }
        )

    topics_out = [
        {"id": t["id"], "name": t["name"], "verse_count": topic_verse_counts[t["id"]]}
        for t in topics_meta
    ]

    meta_out = {
        "version": "1.0.0",
        "built_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "total_verses": len(verses_out),
        "total_surahs": len(surahs_meta),
        "surahs": surahs_meta,
        "topics": topics_out,
        "presets": presets_out,
        "attributions": ATTRIBUTIONS,
    }

    hafs_src = ensure_hafs_font(raw_dir)
    hafs_dst = out_dir / HAFS_FONT_FILENAME
    shutil.copy2(hafs_src, hafs_dst)

    en_by_id: dict[int, str] = {}
    en_csv = raw_dir / "The Quran Dataset.csv"
    if en_csv.exists():
        with en_csv.open("r", encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                en_by_id[int(row["ayah_no_quran"])] = (row.get("ayah_en") or "").strip()
    verses_en_out = [en_by_id.get(v["id"], "") for v in verses_base]

    wbw_en = ensure_wbw_data(raw_dir, "en", allow_download=allow_wbw_download)
    verses_wbw_en_out: list[dict[str, Any]] = []
    if wbw_en:
        for v, en_txt in zip(verses_base, verses_en_out):
            vkey = f"{v['surah']}:{v['ayah']}"
            if vkey in wbw_en:
                wb_e = align_wbw_to_uthmani(wbw_en[vkey], v["ar_words"])
                al_e = align_glosses_to_translation(wb_e, en_txt, lang="en")
                verses_wbw_en_out.append({"w": wb_e, "a": al_e})
            else:
                verses_wbw_en_out.append({"w": [], "a": []})

    outputs = {
        "meta": _write_json(out_dir / "meta.json", meta_out),
        "lexicon": _write_json(out_dir / "lexicon.json", {"roots": lex_roots, "lemmas": lex_lemmas}),
        "verses": _write_json(out_dir / "verses.json", verses_out),
        "verses_en": _write_json(out_dir / "verses-en.json", verses_en_out),
        "miracles": _write_json(out_dir / "miracles.json", miracles_out),
        "font_hafs": hafs_dst,
    }
    if verses_wbw_en_out:
        outputs["verses_wbw_en"] = _write_json(out_dir / "verses-wbw-en.json", verses_wbw_en_out)
    return outputs


if __name__ == "__main__":
    written = build_all(Path("data/raw"), Path("web/data"))
    for name, path in written.items():
        size_kb = path.stat().st_size / 1024
        print(f"wrote {name:9s} -> {path} ({size_kb:.1f} KB)")
