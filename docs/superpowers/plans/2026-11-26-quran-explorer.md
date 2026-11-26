# Quran Explorer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a zero-backend, Indonesian-language static web Quran Explorer for interactive word co-occurrence networks, 3-layer auditable word-symmetry ("mukjizat kata") studies, and verse/concordance/surah-distribution exploration using official Kemenag RI Indonesian translation and Quranic Arabic Corpus v0.4 morphology.

**Architecture:** A deterministic Python build pipeline (`scripts/build_data.py`) ingests the 3 verified local raw files plus SHA-256-pinned Quranic Arabic Corpus v0.4 and Tanzil `id.indonesian`, validates all 6,236 verses and 77,429 morphological tokens, and writes compact JSON bundles under `web/data/`. A zero-build static ES-module web app (`web/`) loads those JSON bundles once and performs sub-10ms client-side co-occurrence graph construction, 3-layer morphological audit rendering, search, and RTL concordance directly in the browser.

**Tech Stack:** Python 3.12 (stdlib + `openpyxl`, `pytest`), Vanilla ES Modules (HTML5/CSS3/SVG, zero frontend bundler or external CDN runtime dependencies), Node.js v26 built-in `node:test` for JS engine tests, Git (GNU GPL-3.0, non-commercial data attribution).

**Spec:** [2026-11-26-quran-explorer-design.md](file:///Users/rifizzu/Projects/Quran%20Analysis/docs/superpowers/specs/2026-11-26-quran-explorer-design.md)

## Global Constraints

- Exact corpus cardinality: 6,236 verses, 114 surahs, 77,429 QAC v0.4 word tokens across every pipeline stage.
- Zero copyrighted English text: `ayah_en` (*The Clear Quran*) from `The Quran Dataset.csv` must never appear in any output JSON or tracked code.
- License & attribution: GNU GPL-3.0 (`LICENSE`), verbatim unmodified `quranic-corpus-morphology-0.4.txt` in `data/raw/`, non-commercial Tanzil + Kementerian Agama RI + QAC v0.4 attribution in `README.md` and web footer.
- Git hygiene: `archive/`, `kafiya/`, `data/raw/`, and `web/data/` are gitignored; old notebooks/outputs move to `archive/` (never permanently deleted).
- Fail loud on external data: missing/mismatched SHA-256 on QAC v0.4 or Tanzil `id.indonesian` must raise an explicit error with manual download instructions; never fall back to `qalsadi`.
- Primary UI language: Bahasa Indonesia, proper RTL Uthmani Arabic display, no external CDN runtime dependencies required to operate offline.
- Hard audit invariant: every count shown in *Lab Mukjizat & Simetri Kata* is computed dynamically from QAC v0.4 and matches its displayed verse/token audit lists 100%.

## Review Focus

1. **Prepended Basmalah on surahs 95:1 & 97:1 (with extra shaddah) in BOTH `quran-simple.txt` AND `The Quran Dataset.csv`**, plus 2:1–114:1 (excluding 1:1 and 9:1), while preserving `1:1` and `27:30` — pinned in Task 2 (`test_basmalah_stripping_exact`).
2. **Uthmani-to-QAC word index drift** from standalone waqf marks (`ۖ`, `ۚ`, `۞`, `۩`, etc.) and the split token `إِلْ يَاسِينَ` in `37:130` — pinned in Task 3 (`test_uthmani_qac_alignment_all_verses`).
3. **Copyrighted English leakage (`ayah_en`) or silent fallback on bad QAC checksum** — pinned in Task 2 (`test_fetch_checksum_mismatch_raises`) and Task 4 (`test_no_english_leak_in_json`).
4. **3-layer audit mismatch in `miracles.json`** where `included + excluded != parent_total` or verse references break — pinned in Task 4 (`test_miracles_three_layer_invariants`).
5. **Arabic search normalization, zero-result queries, and querying an ultra-common root (`الله`) while `hideUltraCommon` is enabled** (the queried target root itself must never disappear from its own graph!) — pinned in Task 5 (`test_search_normalization_and_empty`, `test_graph_keeps_target_when_ultra_common_hidden`).

---

## File Structure

- `.gitignore`, `LICENSE`, `README.md` — repo hygiene, GPL-3.0 license, setup/attribution docs.
- `scripts/corpus_io.py` — SHA-256-verified downloader and parsers for `The Quran Dataset.csv`, `quran-simple.txt`, Tanzil `id.indonesian`, and `datasetalquran.xlsx`.
- `scripts/qac_parser.py` — QAC v0.4 segment parser, Buckwalter↔Arabic/Latin converters, content-POS classification, and Uthmani word-index aligner.
- `scripts/miracles_catalog.py` — 3-layer morphological filter evaluator and 11 curated studies (`MIRACLE_STUDIES`).
- `scripts/build_data.py` — CLI entry point that runs pipeline validations and writes `web/data/{meta,verses,lexicon,miracles}.json`.
- `tests/test_corpus_io.py`, `tests/test_qac_parser.py`, `tests/test_build_data.py` — pytest suite covering pipeline integrity and Review Focus cases.
- `web/js/engine.js` — pure ES module (zero DOM) for Arabic normalization, verse search, dynamic co-occurrence graph, 2-term comparison, RTL concordance, and 114-surah distribution.
- `tests/engine.test.mjs` — Node.js built-in test suite for `web/js/engine.js`.
- `web/index.html`, `web/styles.css`, `web/js/app.js` — 3-tab app shell, editorial Arabic RTL styling, data loader, and footer attributions.
- `web/js/graph.js`, `web/js/verse-panel.js` — interactive SVG force-directed graph (drag/zoom/click node & edge) and reusable highlighted verse audit drawer/list.
- `web/js/miracles-view.js` — Module 2 UI (curated 3-layer audit cards, included vs excluded inspector, free 2-term comparator).
- `web/js/explorer-view.js` — Module 3 UI (unified search, 114-surah interactive bar chart, filters, full-verse vs RTL concordance toggle).

---

### Task 1: Workspace Cleanup (*Scrap*), Git Init, License & Raw Data Layout

**Files:**
- Create: `.gitignore`
- Create: `LICENSE`
- Create: `README.md`
- Move to `data/raw/`: `The Quran Dataset.csv`, `quran-simple.txt`, `datasetalquran.xlsx`
- Move to `archive/`: all legacy `.ipynb`, `.rtf`, `.model`, `.png`, `.txt` (except `quran-simple.txt`), `.xlsx` (except `datasetalquran.xlsx`), `.csv` (except `The Quran Dataset.csv`), `Untitled Folder/`

**Interfaces:**
- Produces: Clean directory layout with raw local datasets at `data/raw/The Quran Dataset.csv`, `data/raw/quran-simple.txt`, `data/raw/datasetalquran.xlsx`, and initialized Git repository.

- [ ] **Step 1: Organize files into `data/raw/` and `archive/` (non-destructive)**

Create `data/raw/`, `archive/`, `scripts/`, `tests/`, `web/js/`, `web/data/`. Move the 3 raw datasets into `data/raw/` and all legacy experiment files into `archive/`. Leave `kafiya/` untouched in place (gitignored).

- [ ] **Step 2: Create `.gitignore`, `LICENSE`, and `README.md`**

`.gitignore` must ignore: `archive/`, `kafiya/`, `data/raw/`, `web/data/`, `__pycache__/`, `.pytest_cache/`, `.ipynb_checkpoints/`, `.DS_Store`.
`LICENSE`: standard GNU General Public License v3.0 text.
`README.md`: project summary, local run commands (`python3 scripts/build_data.py` and `python3 -m http.server 8000 --directory web`), test commands (`pytest -v` and `node --test tests/engine.test.mjs`), explicit attributions (Kementerian Agama RI, Tanzil Project non-commercial terms, Quranic Arabic Corpus v0.4 GPL by Kais Dukes / University of Leeds).

- [ ] **Step 3: Verify clean layout & initialize Git**

Run: `git init && ls -la data/raw && git status --short`
Expected: `data/raw` lists exactly `The Quran Dataset.csv`, `quran-simple.txt`, `datasetalquran.xlsx`; `git status` shows ONLY `.gitignore`, `LICENSE`, `README.md`, `docs/` (zero legacy/raw files).

- [ ] **Step 4: Commit**

```bash
git add .gitignore LICENSE README.md docs/
git commit -m "chore: clean workspace, archive legacy experiments, and initialize repo"
```

---

### Task 2: Data Acquisition & Corpus Normalization (`scripts/corpus_io.py`)

**Files:**
- Create: `scripts/corpus_io.py`
- Test: `tests/test_corpus_io.py`

**Interfaces:**
- Consumes: `data/raw/The Quran Dataset.csv`, `data/raw/quran-simple.txt`, `data/raw/datasetalquran.xlsx`
- Produces:
  - Constants: `QAC_URL`, `QAC_SHA256 = "a1d12923815341face765083805d2148ed2d9f5cc3f7d6665219d887675d8c46"`, `TANZIL_ID_URL = "https://tanzil.net/trans/id.indonesian"`, `TANZIL_ID_SHA256 = "70428e875c50c3c42d3829654d2bd386e146f0fa68cc20c34fdd4ea3b53e21a8"`, `WAQF_MARKS`
  - `ensure_external_file(dest: Path, url: str, expected_sha256: str, label: str) -> Path`
  - `normalize_arabic(text: str) -> str`
  - `strip_prepended_basmalah(text: str, surah: int, ayah: int) -> str`
  - `split_uthmani_words(ayah_ar: str) -> list[str]` (strips standalone non-letter waqf/rub-el-hizb/sajdah marks)
  - `load_raw_corpus(raw_dir: Path) -> tuple[list[dict], list[dict], list[dict]]` returning `(verses_base, surahs_meta, topics_meta)` where each verse dict has keys `id` (1..6236), `surah`, `ayah`, `juz`, `revelation` (`"Meccan"`/`"Medinan"`), `sajdah` (bool), `ar` (cleaned Uthmani), `ar_words` (list[str]), `ar_simple` (cleaned Imla'i), `ar_plain` (normalized Imla'i), `id_text` (Kemenag RI), `topics` (list[int] strictly in `1..15`) — and NEVER contains `ayah_en`.

- [ ] **Step 1: Write failing tests in `tests/test_corpus_io.py`**

```python
from pathlib import Path
import pytest
from scripts.corpus_io import (
    ensure_external_file, normalize_arabic, strip_prepended_basmalah,
    split_uthmani_words, load_raw_corpus,
)

def test_normalize_arabic_strips_diacritics_and_unifies_letters():
    assert normalize_arabic("إِيَّاكَ نَعْبُدُ") == "اياك نعبد"
    assert normalize_arabic("ٱلصَّلَوٰةَ وَٱلْحَيَوٰةَ") == "الصلوه والحيوه"
    assert normalize_arabic("إِلَىٰ هُدًى") == "الي هدي"

def test_basmalah_stripping_exact():
    assert strip_prepended_basmalah("بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ", 1, 1) == "بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ"
    assert strip_prepended_basmalah("بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ الم", 2, 1) == "الم"
    assert strip_prepended_basmalah("بِّسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ وَٱلتِّينِ وَٱلزَّيْتُونِ", 95, 1) == "وَٱلتِّينِ وَٱلزَّيْتُونِ"
    assert strip_prepended_basmalah("بِّسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ إِنَّا أَنزَلْنَاهُ", 97, 1) == "إِنَّا أَنزَلْنَاهُ"
    assert "بِسْمِ" in strip_prepended_basmalah("إِنَّهُ مِن سُلَيْمَانَ وَإِنَّهُ بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ", 27, 30)

def test_split_uthmani_words_ignores_standalone_waqf_marks():
    tokens = split_uthmani_words("ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى")
    assert tokens == ["ذَٰلِكَ", "ٱلْكِتَٰبُ", "لَا", "رَيْبَ", "فِيهِ", "هُدًى"]

def test_fetch_checksum_mismatch_raises(tmp_path):
    bad = tmp_path / "bad.txt"
    bad.write_text("tampered", encoding="utf-8")
    with pytest.raises(RuntimeError, match="SHA-256"):
        ensure_external_file(bad, "https://example.invalid/file", "0" * 64, "QAC v0.4")

def test_load_raw_corpus_integrity():
    verses, surahs, topics = load_raw_corpus(Path("data/raw"))
    assert len(verses) == 6236
    assert len(surahs) == 114
    assert len(topics) == 15
    assert all("ayah_en" not in v for v in verses)
    assert verses[0]["surah"] == 1 and verses[0]["ayah"] == 1
    assert verses[-1]["surah"] == 114 and verses[-1]["ayah"] == 6
    v95_1 = next(v for v in verses if v["surah"] == 95 and v["ayah"] == 1)
    assert len(v95_1["ar_words"]) == 2
    assert all(1 <= t <= 15 for v in verses for t in v["topics"])
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pytest tests/test_corpus_io.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'scripts.corpus_io'`

- [ ] **Step 3: Implement `scripts/corpus_io.py`**

Implement `ensure_external_file` (uses `urllib.request` with User-Agent; verifies SHA-256 on both existing cached files and newly downloaded files; deletes partial download and raises `RuntimeError` with manual download URL & target path on failure), `normalize_arabic` (strips tashkeel `\u064B-\u065F\u0670\u06D6-\u06ED` and tatweel `\u0640`, maps `[أإآٱ]` → `ا`, `ة` → `ه`, `ى` → `ي`), `strip_prepended_basmalah` (for `ayah == 1 and surah not in (1, 9)`, checks if first 4 whitespace tokens normalize to `بسم الله الرحمن الرحيم` and drops them; idempotent when already stripped), `split_uthmani_words` (splits on whitespace, keeps tokens containing `[\u0621-\u064A\u0671]`), and `load_raw_corpus` (reads CSV skipping `ayah_en`, strips Basmalah on BOTH `ayah_ar` and `quran-simple.txt`, reads Tanzil `id.indonesian` `surah|ayah|text`, reads `datasetalquran.xlsx` Sheet1 & Sheet2 topics `1..15`, asserts exact 1:1 alignment of all 6,236 `(surah, ayah)` pairs).

- [ ] **Step 4: Run tests to verify they pass**

Run: `pytest tests/test_corpus_io.py -v`
Expected: PASS (5 passed; `data/raw/tanzil-id-indonesian.txt` and `data/raw/quranic-corpus-morphology-0.4.txt` cached and SHA-256 verified)

- [ ] **Step 5: Commit**

```bash
git add scripts/corpus_io.py tests/test_corpus_io.py
git commit -m "feat: add verified raw corpus loader and Arabic normalizer"
```

---

### Task 3: QAC v0.4 Morphology Parser, Buckwalter Converters & Token Alignment (`scripts/qac_parser.py`)

**Files:**
- Create: `scripts/qac_parser.py`
- Test: `tests/test_qac_parser.py`

**Interfaces:**
- Consumes: `data/raw/quranic-corpus-morphology-0.4.txt`, `verses_base` from `scripts.corpus_io.load_raw_corpus`
- Produces:
  - `CONTENT_POS: set[str] = {"N", "PN", "ADJ", "V", "T", "LOC"}` (nouns, proper nouns, adjectives, verbs, time/location adverbs — excludes particles, prepositions, pronouns, conjunctions, relatives, demonstratives, negatives, interrogatives)
  - `buckwalter_to_arabic(bw: str) -> str`
  - `buckwalter_to_latin(bw: str) -> str` (ASCII-friendly search transliteration, e.g. `Sbr` → `sbr`, `$kr` → `shkr`, `Ewn` → `awn`, `yawom` → `yawm`)
  - `parse_qac_morphology(qac_path: Path) -> dict[tuple[int, int], list[dict]]` where each word dict has: `word_no` (1-based), `surface_bw`, `surface_ar`, `root_bw` (`str | None`), `lemma_bw` (`str | None`), `pos` (`str`), `num` (`"S"|"D"|"P"`), `gen` (`"M"|"F"|None`), `vf` (`int | None`), `has_pron_suffix` (`bool`), `has_det_prefix` (`bool`), `is_content` (`bool`), `features` (`str`).
  - `align_uthmani_indices(surah: int, ayah: int, ar_words: list[str], qac_words: list[dict]) -> list[list[int]]` returning for each QAC word (0-based) the exact 0-based Uthmani word index span(s) in `ar_words` (handling `37:130` where QAC word #3 `إِلْيَاسِينَ` spans Uthmani indices `[2, 3]`, and asserting 1:1 count match on all other 6,235 verses).

- [ ] **Step 1: Write failing tests in `tests/test_qac_parser.py`**

```python
from pathlib import Path
from scripts.corpus_io import load_raw_corpus
from scripts.qac_parser import (
    buckwalter_to_arabic, buckwalter_to_latin,
    parse_qac_morphology, align_uthmani_indices,
)

def test_buckwalter_conversions():
    assert buckwalter_to_arabic("Sbr") == "صبر"
    assert buckwalter_to_arabic("$kr") == "شكر"
    assert buckwalter_to_arabic("Ewn") == "عون"
    assert buckwalter_to_latin("Sbr") == "sbr"
    assert buckwalter_to_latin("$kr") == "shkr"

def test_qac_reference_counts():
    by_ayah = parse_qac_morphology(Path("data/raw/quranic-corpus-morphology-0.4.txt"))
    all_words = [w for ws in by_ayah.values() for w in ws]
    assert len(by_ayah) == 6236
    assert len(all_words) == 77429
    count_root = lambda r: sum(1 for w in all_words if w["root_bw"] == r)
    count_lem = lambda l: sum(1 for w in all_words if w["lemma_bw"] == l)
    assert count_root("Sbr") == 103
    assert count_root("$kr") == 75
    assert count_root("Ewn") == 11
    assert count_root("ywm") == 405
    assert count_root("$hr") == 21
    assert count_lem("d~unoyaA") == 115
    assert count_lem("malak") == 88
    assert count_lem("$ayoTa`n") == 88
    assert count_lem("taEaAwanu") == 2

def test_uthmani_qac_alignment_all_verses():
    verses, _, _ = load_raw_corpus(Path("data/raw"))
    by_ayah = parse_qac_morphology(Path("data/raw/quranic-corpus-morphology-0.4.txt"))
    for v in verses:
        spans = align_uthmani_indices(v["surah"], v["ayah"], v["ar_words"], by_ayah[(v["surah"], v["ayah"])])
        assert len(spans) == len(by_ayah[(v["surah"], v["ayah"])])
        assert all(0 <= idx < len(v["ar_words"]) for span in spans for idx in span)
    v37_130 = next(v for v in verses if v["surah"] == 37 and v["ayah"] == 130)
    spans = align_uthmani_indices(37, 130, v37_130["ar_words"], by_ayah[(37, 130)])
    assert spans == [[0], [1], [2, 3]]
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pytest tests/test_qac_parser.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'scripts.qac_parser'`

- [ ] **Step 3: Implement `scripts/qac_parser.py`**

Parse QAC v0.4 tab-separated segments grouped by `(surah, ayah, word_no)`. Extract primary `STEM` segment's `POS`, `ROOT`, `LEM`, `VF` (from `VF:(\d+)`), `NUM` (`"P"` if any pipe token in `{"MP","FP","P"}`, `"D"` if in `{"MD","FD","D"}`, else `"S"`), `GEN` (`"F"` if any pipe token in `{"F","FS","FD","FP"}`, `"M"` if in `{"M","MS","MD","MP"}`, else `None`). Detect `has_pron_suffix` (`tag == "PRON"` and `"SUFFIX"` in features) and `has_det_prefix` (`"PREFIX|Al+"` in features). Reconstruct `surface_bw` by concatenating segment forms in segment order, convert to Arabic via standard QAC Buckwalter map. Handle `(37, 130)` exact span mapping `[[0], [1], [2, 3]]` and assert `len(ar_words) == len(qac_words)` everywhere else.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pytest tests/test_qac_parser.py -v`
Expected: PASS (3 passed)

- [ ] **Step 5: Commit**

```bash
git add scripts/qac_parser.py tests/test_qac_parser.py
git commit -m "feat: add QAC v0.4 morphology parser and Uthmani token aligner"
```

---

### Task 4: 3-Layer Miracle Evaluator & Static JSON Pipeline (`scripts/miracles_catalog.py`, `scripts/build_data.py`)

**Files:**
- Create: `scripts/miracles_catalog.py`
- Create: `scripts/build_data.py`
- Test: `tests/test_build_data.py`

**Interfaces:**
- Consumes: `load_raw_corpus` (`scripts/corpus_io.py`), `parse_qac_morphology`, `align_uthmani_indices`, `buckwalter_to_arabic`, `buckwalter_to_latin` (`scripts/qac_parser.py`)
- Produces:
  - `match_token_filter(word: dict, rule: dict) -> bool`
  - `evaluate_miracle_studies(verses_base: list[dict], by_ayah: dict) -> list[dict]` evaluating 11 curated studies (`yaum`, `syahr`, `dunya_akhirah`, `malaikat_syaitan`, `sabr_shukr_taawun`, `hayah_maut`, `jannah_nar`, `lail_nahar`, `bahr_barr`, `iman_kufr`, `rahmah_adzab`). Each study item contains `id`, `title`, `category`, `summary`, `methodology_note`, and `terms[]` where every term has:
    - `label`, `ar`, `root_bw`, `lemma_bw` (list[str])
    - `layers`:
      - `popular` (`None` or `{ rule_label, count, verse_count, meccan, medinan, tokens: [[verse_id, word_idx]...], excluded_count, excluded_tokens: [[verse_id, word_idx, reason]...] }`)
      - `lemma` (`{ count, verse_count, meccan, medinan, tokens: [[verse_id, word_idx]...], forms: [{ ar, count }...] }`)
      - `root` (`{ count, verse_count, meccan, medinan, verse_ids: [int...] }`)
  - `build_all(raw_dir: Path, out_dir: Path) -> dict[str, Path]` writing:
    - `web/data/meta.json`: `{ version, built_at, total_verses, total_surahs, surahs, topics, presets, attributions }`
    - `web/data/lexicon.json`: `{ roots: [{ id, bw, ar, latin, count, verse_count, meccan, medinan, ultra_common, forms }...], lemmas: [{ id, bw, ar, latin, root_id, pos, count, verse_count, meccan, medinan, ultra_common, forms }...] }`
    - `web/data/verses.json`: list of 6,236 compact objects `{ i, s, a, j, r, ar, aw, ap, id, tp, tk }` (`i`=verse_id 1..6236, `s`=surah, `a`=ayah, `j`=juz, `r`=`"M"`/`"D"`, `ar`=Uthmani text, `aw`=Uthmani word array, `ap`=normalized plain Arabic, `id`=Kemenag RI translation, `tp`=topic IDs, `tk`=content tokens as `[uthmani_idx_list, root_id, lemma_id]`).
    - `web/data/miracles.json`: list of 11 evaluated study objects.

- [ ] **Step 1: Write failing tests in `tests/test_build_data.py`**

```python
import json
from pathlib import Path
from scripts.build_data import build_all

def test_build_all_generates_valid_bundles(tmp_path):
    outputs = build_all(Path("data/raw"), tmp_path)
    assert set(outputs.keys()) == {"meta", "lexicon", "verses", "miracles"}
    meta = json.loads(outputs["meta"].read_text(encoding="utf-8"))
    verses = json.loads(outputs["verses"].read_text(encoding="utf-8"))
    lexicon = json.loads(outputs["lexicon"].read_text(encoding="utf-8"))
    miracles = json.loads(outputs["miracles"].read_text(encoding="utf-8"))
    assert len(meta["surahs"]) == 114
    assert len(meta["topics"]) == 15
    assert len(verses) == 6236
    assert len(lexicon["roots"]) > 1500
    assert len(miracles) == 11

def test_no_english_leak_in_json(tmp_path):
    outputs = build_all(Path("data/raw"), tmp_path)
    raw_verses = outputs["verses"].read_text(encoding="utf-8")
    assert "Most Compassionate, Most Merciful" not in raw_verses
    assert "ayah_en" not in raw_verses

def test_miracles_three_layer_invariants(tmp_path):
    outputs = build_all(Path("data/raw"), tmp_path)
    miracles = {m["id"]: m for m in json.loads(outputs["miracles"].read_text(encoding="utf-8"))}
    # Yaum: 365 singular without pronoun + 40 excluded == 405 lemma total
    yaum = miracles["yaum"]["terms"][0]["layers"]
    assert yaum["popular"]["count"] == 365
    assert yaum["lemma"]["count"] == 405
    assert yaum["popular"]["count"] + yaum["popular"]["excluded_count"] == yaum["lemma"]["count"]
    assert len(yaum["popular"]["tokens"]) == 365
    assert len(yaum["popular"]["excluded_tokens"]) == 40
    # Syahr: 12 singular + 9 excluded == 21
    syahr = miracles["syahr"]["terms"][0]["layers"]
    assert syahr["popular"]["count"] == 12
    assert syahr["lemma"]["count"] == 21
    assert syahr["popular"]["count"] + syahr["popular"]["excluded_count"] == syahr["lemma"]["count"]
    # Dunya vs Akhirah: 115 vs 115 (feminine A^xir)
    da = {t["label"]: t["layers"] for t in miracles["dunya_akhirah"]["terms"]}
    assert da["Dunya"]["lemma"]["count"] == 115
    assert da["Akhirah"]["popular"]["count"] == 115
    assert da["Akhirah"]["lemma"]["count"] == 155
    # Malaikat vs Syaitan: 88 vs 88
    ms = {t["label"]: t["layers"] for t in miracles["malaikat_syaitan"]["terms"]}
    assert ms["Malaikat"]["lemma"]["count"] == 88
    assert ms["Syaitan"]["lemma"]["count"] == 88
    # Global invariant across all 11 studies
    for m in miracles.values():
        for t in m["terms"]:
            lem = t["layers"]["lemma"]
            assert lem["count"] == len(lem["tokens"])
            pop = t["layers"]["popular"]
            if pop is not None:
                assert pop["count"] == len(pop["tokens"])
                assert pop["excluded_count"] == len(pop["excluded_tokens"])
                assert pop["count"] + pop["excluded_count"] == lem["count"]
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pytest tests/test_build_data.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'scripts.build_data'`

- [ ] **Step 3: Implement `scripts/miracles_catalog.py` and `scripts/build_data.py`**

In `scripts/miracles_catalog.py`: implement `match_token_filter` with explicit morphological exclusion reasons in Indonesian (e.g. `"Bentuk jamak"`, `"Bentuk dual (mutsanna)"`, `"Berimbuhan kata ganti (pronomina)"`, `"Bentuk maskulin (bukan feminin الآخرة)"`, `"Bukan kata benda/wazan target"`), and define the 11 studies using verified QAC Buckwalter roots/lemmas.
In `scripts/build_data.py`: mark ultra-common roots (`Alh`, `qwl`, `kwn`, `rbb`, `Aty`, `jEl`, `Elm`, `rAy`, `Amn`, `kfr` — configurable toggle in UI; wait: keep `Amn` and `kfr` OUT of ultra-common so Iman/Kufr remain visible in graphs! Limit default `ultra_common` to structural high-frequency roots: `{"Alh", "qwl", "kwn", "rbb", "Aty", "jEl", "rAy", "swy", "$yA"}`), define the 4 curated presets (`Sabar–Syukur–Ta'awun`, `Iman–Amal–Taqwa`, `Dunya–Akhirah`, `Ilmu–Akal–Hati`), write compact JSON (`separators=(",", ":")`, `ensure_ascii=False`), and provide CLI `if __name__ == "__main__": build_all(Path("data/raw"), Path("web/data"))`.

- [ ] **Step 4: Run tests and generate actual `web/data/*.json`**

Run: `pytest -v && python3 scripts/build_data.py && ls -lh web/data`
Expected: All pytest tests PASS; `web/data/` contains `meta.json`, `lexicon.json`, `verses.json`, `miracles.json` (total reasonable size ~4–7 MB uncompressed).

- [ ] **Step 5: Commit**

```bash
git add scripts/miracles_catalog.py scripts/build_data.py tests/test_build_data.py
git commit -m "feat: add 3-layer miracle catalog and static JSON build pipeline"
```

---

### Task 5: Client-Side Query, Co-occurrence & Concordance Engine (`web/js/engine.js`)

**Files:**
- Create: `web/js/engine.js`
- Test: `tests/engine.test.mjs`

**Interfaces:**
- Consumes: JSON schemas of `meta.json`, `lexicon.json`, `verses.json`, `miracles.json` from Task 4.
- Produces (exported pure functions in `web/js/engine.js`):
  - `normalizeArabic(text: string): string`
  - `findLexiconMatches(lexicon, query: string, mode: "root"|"lemma", limit?: number): LexiconEntry[]`
  - `buildCooccurrenceGraph(verses, lexicon, opts: { targetIds: number[], mode: "root"|"lemma", topN: number, hideUltraCommon: boolean, revelation?: "all"|"M"|"D", topicId?: number|null }): { nodes: GraphNode[], edges: GraphEdge[], matchedVerseIds: number[] }` — guarantees queried `targetIds` are NEVER filtered out even when `hideUltraCommon` is true!
  - `compareTerms(verses, lexicon, opts: { idA: number, idB: number, mode: "root"|"lemma" }): { termA, termB, sharedVerseIds: number[], surahCountsA: number[], surahCountsB: number[] }`
  - `searchVerses(verses, lexicon, opts: { query?: string, rootId?: number|null, lemmaId?: number|null, revelation?: "all"|"M"|"D", juz?: number|null, surah?: number|null, topicId?: number|null }): { verseIds: number[], matchSpansByVerse: Map<number, number[]> }`
  - `buildConcordance(verse, highlightIndices: number[], windowWords?: number): Array<{ before: string, match: string, after: string }>`
  - `buildSurahDistribution(verses, verseIds: number[], surahsMeta): Array<{ surah: number, name: string, revelation: string, count: number }>`

- [ ] **Step 1: Write failing tests in `tests/engine.test.mjs`**

```js
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  normalizeArabic, findLexiconMatches, buildCooccurrenceGraph,
  compareTerms, searchVerses, buildConcordance, buildSurahDistribution,
} from "../web/js/engine.js";

const meta = JSON.parse(fs.readFileSync("web/data/meta.json", "utf8"));
const lexicon = JSON.parse(fs.readFileSync("web/data/lexicon.json", "utf8"));
const verses = JSON.parse(fs.readFileSync("web/data/verses.json", "utf8"));

test("search normalization handles harakat, hamza, and empty results", () => {
  assert.equal(normalizeArabic("إِيَّاكَ نَعْبُدُ"), "اياك نعبد");
  const r1 = searchVerses(verses, lexicon, { query: "صبر" });
  const r2 = searchVerses(verses, lexicon, { query: "الصَّابِرِينَ" });
  assert.ok(r1.verseIds.length >= 80);
  assert.ok(r2.verseIds.length > 0);
  const empty = searchVerses(verses, lexicon, { query: "zzzz_tidak_ada_123" });
  assert.deepEqual(empty.verseIds, []);
});

test("graph keeps queried ultra-common target when hideUltraCommon is true", () => {
  const allah = lexicon.roots.find((r) => r.bw === "Alh");
  const g = buildCooccurrenceGraph(verses, lexicon, {
    targetIds: [allah.id], mode: "root", topN: 10, hideUltraCommon: true,
  });
  assert.ok(g.nodes.some((n) => n.id === allah.id && n.isTarget));
  assert.ok(g.edges.length > 0);
  assert.ok(g.edges.every((e) => e.verseIds.length === e.weight));
});

test("cooccurrence for Sabr-Shukr-Taawun produces valid edges and verse lists", () => {
  const ids = ["Sbr", "$kr", "Ewn"].map((bw) => lexicon.roots.find((r) => r.bw === bw).id);
  const g = buildCooccurrenceGraph(verses, lexicon, {
    targetIds: ids, mode: "root", topN: 12, hideUltraCommon: true,
  });
  assert.equal(g.nodes.filter((n) => n.isTarget).length, 3);
  assert.ok(g.edges.length > 0);
});

test("compareTerms computes exact intersection and surah distribution", () => {
  const sbr = lexicon.roots.find((r) => r.bw === "Sbr").id;
  const skr = lexicon.roots.find((r) => r.bw === "$kr").id;
  const cmp = compareTerms(verses, lexicon, { idA: sbr, idB: skr, mode: "root" });
  assert.ok(cmp.sharedVerseIds.length >= 4); // e.g. صبار شكور (14:5, 31:31, 34:19, 42:33)
  const dist = buildSurahDistribution(verses, cmp.sharedVerseIds, meta.surahs);
  assert.equal(dist.length, 114);
  assert.equal(dist.reduce((acc, s) => acc + s.count, 0), cmp.sharedVerseIds.length);
});

test("concordance handles multi-word Uthmani span on 37:130", () => {
  const v = verses.find((x) => x.s === 37 && x.a === 130);
  const rows = buildConcordance(v, [2, 3], 3);
  assert.equal(rows.length, 1);
  assert.ok(rows[0].match.includes("يَاسِينَ"));
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/engine.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND`

- [ ] **Step 3: Implement `web/js/engine.js`**

Keep the entire module pure, fast, and dependency-free. Build internal lookup maps lazily (by root/lemma ID) if not cached. Ensure `searchVerses` supports: exact Arabic root/lemma match, Latin root query (e.g. `sbr`), normalized Arabic substring (matching exact `aw` indices for highlight), and case-insensitive Indonesian Kemenag RI text search. Ensure `buildCooccurrenceGraph` never excludes `targetIds` under `hideUltraCommon`, prevents self-edges, and deduplicates pairs within the same verse (edge weight = count of distinct verses containing both terms).

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/engine.test.mjs`
Expected: PASS (all 5 tests pass in < 500ms)

- [ ] **Step 5: Commit**

```bash
git add web/js/engine.js tests/engine.test.mjs
git commit -m "feat: add client-side search, co-occurrence graph, and concordance engine"
```

---

### Task 6: Static Web UI Shell, Editorial Theme & Module 1 (Word Network)

**Files:**
- Create: `web/index.html`
- Create: `web/styles.css`
- Create: `web/js/graph.js`
- Create: `web/js/verse-panel.js`
- Create: `web/js/app.js`

**Interfaces:**
- Consumes: `web/data/{meta,lexicon,verses,miracles}.json`, `web/js/engine.js`
- Produces:
  - `renderGraph(svgEl, graphData, handlers: { onSelectNode, onSelectEdge, selectedKey })` in `web/js/graph.js` — pure SVG interactive force-directed layout with deterministic seeded initial positions, pointer drag, wheel/button zoom+pan, clear RTL Arabic labels, edge hover/selection styling.
  - `renderVerseList(containerEl, opts: { verses, verseIds, surahsByNo, topicsById, title, subtitle, highlightMap?, secondaryHighlightMap?, reasonMap?, pageSize? })` in `web/js/verse-panel.js` — reusable auditable verse card list with 2-color Arabic word highlighting, Kemenag RI translation, surah/juz/Makkiyah–Madaniyah badges, topic pills, and pagination/load-more.
  - `web/js/app.js` — loads JSON once, manages 3-tab shell (`Jejaring Kata`, `Lab Mukjizat Kata`, `Pencari & Sebaran`), wires Module 1 controls (4 preset chips, root/lemma autocomplete input, mode toggle, top-N slider, revelation/topic filters, ultra-common toggle, zoom reset, node/edge click → `renderVerseList`).

- [ ] **Step 1: Build `web/index.html` and `web/styles.css`**

Follow restrained editorial manuscript aesthetics (warm parchment surface `#FAF8F4`, deep ink `#1C1B18`, emerald accent `#145A47`, amber secondary `#B06D1F`, subtle hairlines `#E6E0D5`, no neon gradients or glassmorphic clutter). Proper Arabic font stack (`'Amiri', 'Scheherazade New', 'Geeza Pro', 'Traditional Arabic', serif`) with generous line-height (`2.1`), `dir="rtl" lang="ar"`, accessible focus rings (`:focus-visible`), and responsive layout (two-column graph + verse panel on desktop, stacked on mobile). Include Indonesian footer with official attributions (Kementerian Agama RI, Tanzil Project non-komersial, Quranic Arabic Corpus v0.4 GPL-3.0).

- [ ] **Step 2: Implement `web/js/graph.js`, `web/js/verse-panel.js`, and `web/js/app.js`**

Implement deterministic velocity-Verlet SVG force layout (repulsion + spring edge attraction + center gravity, ~140 settling ticks so it opens calm and readable immediately, plus live pointer drag + pan/zoom + keyboard-accessible focusable node buttons). Wire Module 1 end-to-end with stub panels for tabs 2 & 3 (filled in Task 7).

- [ ] **Step 3: Smoke-check syntax & local server response**

Run: `node --check web/js/graph.js && node --check web/js/verse-panel.js && node --check web/js/app.js`
Expected: Exit code 0 (zero syntax errors).

- [ ] **Step 4: Commit**

```bash
git add web/index.html web/styles.css web/js/graph.js web/js/verse-panel.js web/js/app.js
git commit -m "feat: build Quran Explorer UI shell and interactive Word Network module"
```

---

### Task 7: Module 2 (Lab Mukjizat & Simetri Kata 3 Lapis) & Module 3 (Pencari Ayat, Concordance & Peta 114 Surah)

**Files:**
- Create: `web/js/miracles-view.js`
- Create: `web/js/explorer-view.js`
- Modify: `web/js/app.js` (wire tabs 2 & 3 + cross-module deep links, e.g., "Lihat di Jejaring" button from a study or lexicon entry)

**Interfaces:**
- Consumes: `web/js/engine.js`, `web/js/verse-panel.js`, `state` (`{ meta, lexicon, verses, miracles, versesById, surahsByNo, topicsById }`)
- Produces:
  - `initMiraclesView(containerEl, state, { onOpenInNetwork })` in `web/js/miracles-view.js`
  - `initExplorerView(containerEl, state, { onOpenInNetwork })` in `web/js/explorer-view.js`

- [ ] **Step 1: Implement `web/js/miracles-view.js` (Module 2)**

Render:
1. Sub-mode switch: **Katalog Studi Terkurasi (11)** vs **Bandingkan 2 Kata Bebas**.
2. Curated cards showing quick headline numbers (e.g., *Yaum: 365 vs 405*, *Syahr: 12 vs 21*, *Dunya–Akhirah: 115 vs 115*, *Malaikat–Syaitan: 88 vs 88*, *Sabar–Syukur–Ta'awun: 103 / 75 / 11*).
3. Clicking a card opens the **Panel Audit 3 Lapis**:
   - Side-by-side comparison bars for each term across Lapis 1 (Filter Populer, if present), Lapis 2 (Lemma Baku), and Lapis 3 (Akar Penuh).
   - Interactive audit tabs per term: **Masuk Filter Populer** (`N` token) | **Dikecualikan + Alasan** (`M` token, showing exact Indonesian morphological reason on each verse!) | **Semua Lemma** | **Semua Akar**. Clicking any tab renders the exact matching verses via `renderVerseList` with word-level highlights so the displayed verse/token count matches the card number 100%.
   - Word-form breakdown table (`forms[]`), Makkiyah vs Madaniyah bar, honest `methodology_note`, and quick button to open the terms in **Jejaring Kata**.
4. **Bandingkan 2 Kata Bebas**: 2 autocomplete pickers (mode Akar / Lemma) → calls `compareTerms` → shows counts, Makkiyah–Madaniyah ratio, clickable intersecting verses (both words highlighted in contrasting colors), and combined surah chart.

- [ ] **Step 2: Implement `web/js/explorer-view.js` (Module 3)**

Render:
1. Search bar supporting Arabic (with/without harakat), Arabic/Latin root (`صبر`/`sbr`), or Indonesian translation keywords + filter bar (`Semua / Makkiyah / Madaniyah`, Juz `1–30`, Surah `1–114`, 15 Topik).
2. Interactive **Peta Sebaran 114 Surah** (responsive SVG bar strip colored emerald for Makkiyah, amber for Madaniyah; hover tooltip with surah name & count; click bar to toggle surah filter).
3. View toggle: **Ayat Penuh** (via `renderVerseList`) vs **Concordance (KWIC)** (RTL table aligning the matched word in the center column with 4 words before/after and clickable surah:ayah link).

- [ ] **Step 3: Wire both views into `web/js/app.js` and syntax-check**

Run: `node --check web/js/miracles-view.js && node --check web/js/explorer-view.js && node --check web/js/app.js`
Expected: Exit code 0.

- [ ] **Step 4: Commit**

```bash
git add web/js/miracles-view.js web/js/explorer-view.js web/js/app.js
git commit -m "feat: add 3-layer Word Symmetry Lab and Verse/Concordance/Surah Explorer"
```

---

### Task 8: End-to-End Verification (Tests + Real Browser Check)

**Files:**
- Verify all generated artifacts, test suites, and live browser rendering.

- [ ] **Step 1: Run full automated test suites & clean data rebuild**

Run: `python3 scripts/build_data.py && pytest -v && node --test tests/engine.test.mjs`
Expected: All Python and Node tests PASS with 0 errors and 0 warnings on data alignment.

- [ ] **Step 2: Live browser verification (desktop & mobile)**

Start local server (`python3 -m http.server 8765 --directory web`) and verify via browser inspection:
1. Zero console errors and zero failed network requests on `http://localhost:8765`.
2. **Jejaring Kata**: default *Sabar–Syukur–Ta'awun* graph renders crisp RTL Arabic nodes; clicking a node and clicking an edge opens matching highlighted verses with Kemenag RI Indonesian translation; toggling `Sembunyikan kata ultra-umum` updates graph cleanly.
3. **Lab Mukjizat Kata**: click *Yaum (Hari)* → verify Lapis 1 (`365`), Dikecualikan (`40` with Indonesian morphological reasons), Lapis 2 (`405`), and verify *Dunya–Akhirah* (`115` vs `115`), *Malaikat–Syaitan* (`88` vs `88`), and *Bandingkan 2 Kata Bebas*.
4. **Pencari & Sebaran**: search `صبر`, verify 114-surah chart renders and clicking a surah filters verses; switch to **Concordance (KWIC)** and verify RTL alignment; search Indonesian keyword (e.g. `bersyukur`) + filter Makkiyah/Topik.
5. Check mobile viewport (~390px wide) for zero horizontal overflow and readable Arabic typography.

- [ ] **Step 3: Fix any defects found, re-run affected checks, and verify clean `git status`**

Run: `git status --short && git log --oneline -n 10`
Expected: Clean working tree, no untracked `data/raw/`, `web/data/`, `archive/`, or `kafiya/` files in Git.
