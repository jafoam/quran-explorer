from pathlib import Path

from scripts.corpus_io import load_raw_corpus
from scripts.qac_parser import (
    buckwalter_to_arabic,
    buckwalter_to_latin,
    parse_qac_morphology,
    align_uthmani_indices,
)


def test_buckwalter_conversions():
    assert buckwalter_to_arabic("Sbr") == "صبر"
    assert buckwalter_to_arabic("$kr") == "شكر"
    assert buckwalter_to_arabic("Ewn") == "عون"
    assert buckwalter_to_arabic("yawom") == "يَوْم"
    assert buckwalter_to_latin("Sbr") == "sbr"
    assert buckwalter_to_latin("$kr") == "shkr"
    assert buckwalter_to_latin("Ewn") == "awn"


def test_buckwalter_latin_handles_alif_waslah():
    assert buckwalter_to_latin("{ll~ah") == "allah"
    assert buckwalter_to_latin("{bon") == "ibn"
    assert buckwalter_to_latin("{som") == "ism"
    assert buckwalter_to_latin("{sotaEiynu").startswith("ist")


def test_qac_reference_counts():
    by_ayah = parse_qac_morphology(Path("data/raw/quranic-corpus-morphology-0.4.txt"))
    all_words = [w for ws in by_ayah.values() for w in ws]
    assert len(by_ayah) == 6236
    assert len(all_words) == 77429

    def count_root(r: str) -> int:
        return sum(1 for w in all_words if w["root_bw"] == r)

    def count_lem(l: str) -> int:
        return sum(1 for w in all_words if w["lemma_bw"] == l)

    assert count_root("Sbr") == 103
    assert count_root("$kr") == 75
    assert count_root("Ewn") == 11
    assert count_root("ywm") == 405
    assert count_root("$hr") == 21
    assert count_root("dnw") == 133
    assert count_root("Axr") == 250
    assert count_lem("d~unoyaA") == 115
    assert count_lem("malak") == 88
    assert count_lem("$ayoTa`n") == 88
    assert count_lem("taEaAwanu") == 2


def test_uthmani_qac_alignment_all_verses():
    verses, _, _ = load_raw_corpus(Path("data/raw"))
    by_ayah = parse_qac_morphology(Path("data/raw/quranic-corpus-morphology-0.4.txt"))
    for v in verses:
        qac_words = by_ayah[(v["surah"], v["ayah"])]
        spans = align_uthmani_indices(v["surah"], v["ayah"], v["ar_words"], qac_words)
        assert len(spans) == len(qac_words)
        assert all(0 <= idx < len(v["ar_words"]) for span in spans for idx in span)

    v37_130 = next(v for v in verses if v["surah"] == 37 and v["ayah"] == 130)
    spans = align_uthmani_indices(37, 130, v37_130["ar_words"], by_ayah[(37, 130)])
    assert spans == [[0], [1], [2, 3]]
