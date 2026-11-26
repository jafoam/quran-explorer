"""Verified raw corpus acquisition and normalization for Quran Explorer."""

from __future__ import annotations

import csv
import hashlib
import re
import urllib.request
from pathlib import Path
from typing import Any

import openpyxl

QAC_FILENAME = "quranic-corpus-morphology-0.4.txt"
QAC_URL = (
    "https://raw.githubusercontent.com/cltk/"
    "arabic_morphology_quranic-corpus/master/quranic-corpus-morphology-0.4.txt"
)
QAC_SHA256 = "a1d12923815341face765083805d2148ed2d9f5cc3f7d6665219d887675d8c46"

TANZIL_ID_FILENAME = "tanzil-id-indonesian.txt"
TANZIL_ID_URL = "https://tanzil.net/trans/id.indonesian"
TANZIL_ID_SHA256 = "70428e875c50c3c42d3829654d2bd386e146f0fa68cc20c34fdd4ea3b53e21a8"

HAFS_FONT_FILENAME = "UthmanicHafs.woff2"
HAFS_FONT_URL = (
    "https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2"
)
HAFS_FONT_SHA256 = "8c00e7a7d5f773bcfb1642fdcfba505dbd81975fef39f14718827a32d075020c"

WAQF_MARKS = frozenset({"ۛ", "ۖ", "ۗ", "ۚ", "ۙ", "۞", "ۘ", "۩", "ۜ"})

_ARABIC_MARKS_RE = re.compile(r"[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]")
_ARABIC_LETTER_RE = re.compile(r"[\u0621-\u064A\u0671]")
_ALIF_RE = re.compile(r"[أإآٱ]")
_BASMALAH_PLAIN = "بسم الله الرحمن الرحيم"


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_external_file(
    dest: Path, url: str, expected_sha256: str, label: str
) -> Path:
    """Ensure `dest` exists and matches `expected_sha256`, fetching verbatim if missing."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        got = _sha256_file(dest)
        if got != expected_sha256:
            raise RuntimeError(
                f"{label}: SHA-256 mismatch at {dest} "
                f"(got {got}, expected {expected_sha256}). "
                f"Download verbatim from {url} and place at {dest}."
            )
        return dest

    part = dest.with_name(dest.name + ".part")
    try:
        req = urllib.request.Request(
            url, headers={"User-Agent": "quran-explorer-build/1.0"}
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = resp.read()
        part.write_bytes(data)
        got = _sha256_file(part)
        if got != expected_sha256:
            part.unlink(missing_ok=True)
            raise RuntimeError(
                f"{label}: SHA-256 mismatch after download from {url} "
                f"(got {got}, expected {expected_sha256}). "
                f"Place the verified verbatim file manually at {dest}."
            )
        part.replace(dest)
        return dest
    except RuntimeError:
        raise
    except Exception as exc:
        part.unlink(missing_ok=True)
        raise RuntimeError(
            f"{label}: failed to download from {url} ({exc}). "
            f"Download manually and place the verbatim file at {dest}."
        ) from exc


def ensure_hafs_font(raw_dir: Path) -> Path:
    """Ensure KFGQPC Uthmanic Script HAFS woff2 font is cached verbatim in `raw_dir`."""
    return ensure_external_file(
        raw_dir / HAFS_FONT_FILENAME,
        HAFS_FONT_URL,
        HAFS_FONT_SHA256,
        "KFGQPC Uthmanic Script HAFS font",
    )


def normalize_arabic(text: str) -> str:
    """Strip diacritics/tatweel/waqf marks and unify alif, ta marbutah, alif maqsurah."""
    cleaned = _ARABIC_MARKS_RE.sub("", text)
    cleaned = _ALIF_RE.sub("ا", cleaned)
    cleaned = cleaned.replace("ة", "ه").replace("ى", "ي")
    return " ".join(cleaned.split())


def strip_prepended_basmalah(text: str, surah: int, ayah: int) -> str:
    """Strip Basmalah prepended to ayah 1 of surahs 2..114 (excluding surah 9)."""
    text = text.strip()
    if ayah == 1 and surah not in (1, 9):
        parts = text.split()
        if len(parts) > 4 and normalize_arabic(" ".join(parts[:4])) == _BASMALAH_PLAIN:
            return " ".join(parts[4:])
    return text


def split_uthmani_words(ayah_ar: str) -> list[str]:
    """Return Uthmani word tokens excluding standalone non-letter waqf/rub-el-hizb marks."""
    return [tok for tok in ayah_ar.split() if _ARABIC_LETTER_RE.search(tok)]


def _load_tanzil_id(path: Path) -> dict[tuple[int, int], str]:
    mapping: dict[tuple[int, int], str] = {}
    with path.open("r", encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            parts = line.split("|", 2)
            if len(parts) != 3:
                raise ValueError(f"Malformed Tanzil Indonesian line: {line[:80]}")
            surah, ayah, text = int(parts[0]), int(parts[1]), parts[2].strip()
            mapping[(surah, ayah)] = text
    if len(mapping) != 6236:
        raise ValueError(f"Expected 6236 Indonesian verses, got {len(mapping)}")
    return mapping


def _load_topics_xlsx(path: Path) -> tuple[list[dict[str, Any]], dict[tuple[int, int], list[int]]]:
    wb = openpyxl.load_workbook(path, read_only=True)
    try:
        ws2 = wb["Sheet2"]
        topics_meta: list[dict[str, Any]] = []
        for row in ws2.iter_rows(values_only=True):
            vals = [v for v in row if v is not None]
            if len(vals) >= 2 and isinstance(vals[0], int) and 1 <= vals[0] <= 15:
                topics_meta.append({"id": int(vals[0]), "name": str(vals[1]).strip()})
        topics_meta.sort(key=lambda t: t["id"])
        if len(topics_meta) != 15:
            raise ValueError(f"Expected 15 named topics in Sheet2, got {len(topics_meta)}")

        ws1 = wb["Sheet1"]
        verse_topics: dict[tuple[int, int], list[int]] = {}
        for idx, row in enumerate(ws1.iter_rows(values_only=True)):
            if idx == 0:
                continue
            if row[1] is None or row[2] is None:
                continue
            surah, ayah = int(row[1]), int(row[2])
            # Columns 4..18 correspond to named topics 1..15 (ignore unlabeled col 16 at index 19)
            active = [t_id for t_id in range(1, 16) if len(row) > 3 + t_id and row[3 + t_id] == 1]
            verse_topics[(surah, ayah)] = active
        if len(verse_topics) != 6236:
            raise ValueError(f"Expected 6236 topic rows in Sheet1, got {len(verse_topics)}")
        return topics_meta, verse_topics
    finally:
        wb.close()


def load_raw_corpus(
    raw_dir: Path,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    """Load and validate all 6,236 verses, 114 surahs, and 15 named topics without ayah_en."""
    csv_path = raw_dir / "The Quran Dataset.csv"
    simple_path = raw_dir / "quran-simple.txt"
    xlsx_path = raw_dir / "datasetalquran.xlsx"

    tanzil_id_path = ensure_external_file(
        raw_dir / TANZIL_ID_FILENAME, TANZIL_ID_URL, TANZIL_ID_SHA256, "Tanzil id.indonesian"
    )
    ensure_external_file(
        raw_dir / QAC_FILENAME, QAC_URL, QAC_SHA256, "Quranic Arabic Corpus v0.4"
    )

    with csv_path.open("r", encoding="utf-8") as fh:
        csv_rows = list(csv.DictReader(fh))
    if len(csv_rows) != 6236:
        raise ValueError(f"Expected 6236 rows in {csv_path}, got {len(csv_rows)}")

    with simple_path.open("r", encoding="utf-8") as fh:
        simple_lines = [l.strip() for l in fh if l.strip() and not l.startswith("#")]
    if len(simple_lines) != 6236:
        raise ValueError(f"Expected 6236 lines in {simple_path}, got {len(simple_lines)}")

    id_map = _load_tanzil_id(tanzil_id_path)
    topics_meta, verse_topics = _load_topics_xlsx(xlsx_path)

    verses_base: list[dict[str, Any]] = []
    surahs_by_no: dict[int, dict[str, Any]] = {}

    for idx, (row, raw_simple) in enumerate(zip(csv_rows, simple_lines), start=1):
        surah = int(row["surah_no"])
        ayah = int(row["ayah_no_surah"])
        key = (surah, ayah)
        if key not in id_map:
            raise ValueError(f"Missing Indonesian translation for {surah}:{ayah}")
        if key not in verse_topics:
            raise ValueError(f"Missing topic row for {surah}:{ayah}")

        revelation = row["place_of_revelation"].strip()
        if surah not in surahs_by_no:
            surahs_by_no[surah] = {
                "no": surah,
                "name_ar": row["surah_name_ar"].strip(),
                "name_roman": row["surah_name_roman"].strip(),
                "name_en": row["surah_name_en"].strip(),
                "total_ayah": int(row["total_ayah_surah"]),
                "revelation": revelation,
            }

        ar_clean = strip_prepended_basmalah(row["ayah_ar"], surah, ayah)
        simple_clean = strip_prepended_basmalah(raw_simple, surah, ayah)

        verses_base.append(
            {
                "id": idx,
                "surah": surah,
                "ayah": ayah,
                "juz": int(row["juz_no"]),
                "revelation": revelation,
                "sajdah": row["sajah_ayah"].strip().upper() == "TRUE",
                "ar": ar_clean,
                "ar_words": split_uthmani_words(ar_clean),
                "ar_simple": simple_clean,
                "ar_plain": normalize_arabic(simple_clean),
                "id_text": id_map[key],
                "topics": verse_topics[key],
            }
        )

    surahs_meta = [surahs_by_no[n] for n in range(1, 115)]
    if len(surahs_meta) != 114:
        raise ValueError(f"Expected 114 surahs, got {len(surahs_meta)}")

    return verses_base, surahs_meta, topics_meta
