from pathlib import Path
import pytest

from scripts.corpus_io import (
    ensure_external_file,
    normalize_arabic,
    strip_prepended_basmalah,
    split_uthmani_words,
    load_raw_corpus,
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
    # Idempotent when already stripped
    assert strip_prepended_basmalah("الٓمٓ", 2, 1) == "الٓمٓ"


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
    assert all(not v["ar_simple"].startswith("#") for v in verses)
    assert verses[0]["surah"] == 1 and verses[0]["ayah"] == 1
    assert verses[-1]["surah"] == 114 and verses[-1]["ayah"] == 6
    v2_1 = next(v for v in verses if v["surah"] == 2 and v["ayah"] == 1)
    assert v2_1["ar_simple"] == "الم"
    v95_1 = next(v for v in verses if v["surah"] == 95 and v["ayah"] == 1)
    assert len(v95_1["ar_words"]) == 2
    v97_1 = next(v for v in verses if v["surah"] == 97 and v["ayah"] == 1)
    assert len(v97_1["ar_words"]) == 5
    assert all(1 <= t <= 15 for v in verses for t in v["topics"])
    assert "Dengan menyebut nama Allah" in verses[0]["id_text"]
