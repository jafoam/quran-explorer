"""Quranic Arabic Corpus v0.4 morphology parser and Uthmani token aligner."""

from __future__ import annotations

import re
from collections import defaultdict
from pathlib import Path
from typing import Any

CONTENT_POS = frozenset({"N", "PN", "ADJ", "V", "T", "LOC"})

_BW_TO_AR: dict[str, str] = {
    "'": "\u0621",
    ">": "\u0623",
    "&": "\u0624",
    "<": "\u0625",
    "}": "\u0626",
    "A": "\u0627",
    "b": "\u0628",
    "p": "\u0629",
    "t": "\u062A",
    "v": "\u062B",
    "j": "\u062C",
    "H": "\u062D",
    "x": "\u062E",
    "d": "\u062F",
    "*": "\u0630",
    "r": "\u0631",
    "z": "\u0632",
    "s": "\u0633",
    "$": "\u0634",
    "S": "\u0635",
    "D": "\u0636",
    "T": "\u0637",
    "Z": "\u0638",
    "E": "\u0639",
    "g": "\u063A",
    "_": "\u0640",
    "f": "\u0641",
    "q": "\u0642",
    "k": "\u0643",
    "l": "\u0644",
    "m": "\u0645",
    "n": "\u0646",
    "h": "\u0647",
    "w": "\u0648",
    "Y": "\u0649",
    "y": "\u064A",
    "F": "\u064B",
    "N": "\u064C",
    "K": "\u064D",
    "a": "\u064E",
    "u": "\u064F",
    "i": "\u0650",
    "~": "\u0651",
    "o": "\u0652",
    "^": "\u0653",
    "#": "\u0654",
    "`": "\u0670",
    "{": "\u0671",
    "|": "\u0622",
    ":": "\u06DC",
    "@": "\u06DF",
    '"': "\u06E0",
    "[": "\u06E2",
    ";": "\u06E3",
    ",": "\u06E5",
    ".": "\u06E6",
    "!": "\u06E8",
    "-": "\u06EA",
    "+": "\u06EB",
    "%": "\u06EC",
    "]": "\u06ED",
}

_BW_TO_LATIN: dict[str, str] = {
    "'": "a",
    ">": "a",
    "&": "u",
    "<": "i",
    "}": "i",
    "A": "a",
    "|": "a",
    "Y": "a",
    "b": "b",
    "p": "h",
    "t": "t",
    "v": "th",
    "j": "j",
    "H": "h",
    "x": "kh",
    "d": "d",
    "*": "dh",
    "r": "r",
    "z": "z",
    "s": "s",
    "$": "sh",
    "S": "s",
    "D": "d",
    "T": "t",
    "Z": "z",
    "E": "a",
    "g": "gh",
    "f": "f",
    "q": "q",
    "k": "k",
    "l": "l",
    "m": "m",
    "n": "n",
    "h": "h",
    "w": "w",
    "y": "y",
    "a": "a",
    "u": "u",
    "i": "i",
}

_PLURAL_TAGS = frozenset({"P", "MP", "FP", "1P", "2MP", "2FP", "3MP", "3FP"})
_DUAL_TAGS = frozenset({"D", "MD", "FD", "2D", "3MD", "3FD"})
_FEM_TAGS = frozenset({"F", "FS", "FD", "FP", "2FS", "3FS", "3FD", "3FP"})
_MASC_TAGS = frozenset({"M", "MS", "MD", "MP", "2MS", "2MP", "3MS", "3MD", "3MP"})
_VF_RE = re.compile(r"^VF:(\d+)$")
_REPEAT_VOWEL_RE = re.compile(r"([aui])\1+")


def buckwalter_to_arabic(bw: str) -> str:
    """Convert QAC Buckwalter transliteration string to Arabic Unicode script."""
    return "".join(_BW_TO_AR.get(ch, ch) for ch in bw)


def buckwalter_to_latin(bw: str) -> str:
    """Convert QAC Buckwalter string to ASCII-friendly Latin search transliteration."""
    chars: list[str] = []
    for idx, ch in enumerate(bw):
        if ch == "{":
            # Alif waslah: 'a' before definite/divine 'l' (e.g. {ll~ah -> allah), 'i' otherwise ({bon -> ibn)
            nxt = bw[idx + 1] if idx + 1 < len(bw) else ""
            chars.append("a" if nxt == "l" else "i")
        else:
            chars.append(_BW_TO_LATIN.get(ch, ""))
    out = "".join(chars).lower()
    return _REPEAT_VOWEL_RE.sub(r"\1", out)


def parse_qac_morphology(qac_path: Path) -> dict[tuple[int, int], list[dict[str, Any]]]:
    """Parse verbatim QAC v0.4 morphology TSV into per-ayah ordered word records."""
    raw_words: dict[tuple[int, int, int], list[tuple[int, str, str, str]]] = defaultdict(list)

    with qac_path.open("r", encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#") or line.startswith("LOCATION"):
                continue
            loc, form, tag, feats = line.split("\t")
            surah, ayah, word_no, seg_no = (int(x) for x in loc.strip("()").split(":"))
            raw_words[(surah, ayah, word_no)].append((seg_no, form, tag, feats))

    by_ayah: dict[tuple[int, int], list[dict[str, Any]]] = defaultdict(list)

    for (surah, ayah, word_no) in sorted(raw_words.keys()):
        segs = sorted(raw_words[(surah, ayah, word_no)], key=lambda x: x[0])
        surface_bw = "".join(form for _, form, _, _ in segs)

        stem_seg = next((s for s in segs if "STEM" in s[3].split("|")), segs[0])
        _, _, pos, stem_feats = stem_seg
        parts = stem_feats.split("|")

        root_bw: str | None = None
        lemma_bw: str | None = None
        vf: int | None = None
        num = "S"
        gen: str | None = None

        for part in parts:
            if part.startswith("ROOT:"):
                root_bw = part[5:]
            elif part.startswith("LEM:"):
                lemma_bw = part[4:]
            elif part in _PLURAL_TAGS:
                num = "P"
            elif part in _DUAL_TAGS:
                num = "D"
            elif part in _FEM_TAGS:
                gen = "F"
            elif part in _MASC_TAGS and gen is None:
                gen = "M"
            else:
                m = _VF_RE.match(part)
                if m:
                    vf = int(m.group(1))

        has_pron_suffix = any(
            tag == "PRON" and "SUFFIX" in feats.split("|")
            for _, _, tag, feats in segs
        )
        has_det_prefix = any("PREFIX|Al+" in feats for _, _, _, feats in segs)
        is_content = pos in CONTENT_POS and (root_bw is not None or lemma_bw is not None)

        by_ayah[(surah, ayah)].append(
            {
                "word_no": word_no,
                "surface_bw": surface_bw,
                "surface_ar": buckwalter_to_arabic(surface_bw),
                "root_bw": root_bw,
                "lemma_bw": lemma_bw,
                "pos": pos,
                "num": num,
                "gen": gen,
                "vf": vf,
                "has_pron_suffix": has_pron_suffix,
                "has_det_prefix": has_det_prefix,
                "is_content": is_content,
                "features": stem_feats,
            }
        )

    return dict(by_ayah)


def align_uthmani_indices(
    surah: int, ayah: int, ar_words: list[str], qac_words: list[dict[str, Any]]
) -> list[list[int]]:
    """Map each 0-based QAC word to its 0-based Uthmani word index span(s) in `ar_words`."""
    # Known single Uthmani orthographic split: QS 37:130 writes 'إِلْ يَاسِينَ' as 2 tokens vs 1 QAC word
    if surah == 37 and ayah == 130 and len(ar_words) == 4 and len(qac_words) == 3:
        return [[0], [1], [2, 3]]

    if len(ar_words) != len(qac_words):
        raise ValueError(
            f"Uthmani/QAC word-count mismatch at {surah}:{ayah}: "
            f"uthmani={len(ar_words)} vs qac={len(qac_words)}"
        )
    return [[i] for i in range(len(qac_words))]
