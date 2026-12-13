"""Unit tests for Quran.com WBW alignment to Uthmani words and translations."""

from scripts.wbw_align import (
    align_glosses_to_translation,
    align_wbw_to_uthmani,
    stem_en,
    stem_id,
)


def test_align_wbw_to_uthmani_handles_1_to_2_split():
    # QS 37:130 has 3 Quran.com words ("إِلْ يَاسِينَ" combined) vs 4 Uthmani words
    wbw = [
        ("سَلَـٰمٌ", "kesejahteraan"),
        ("عَلَىٰٓ", "atas"),
        ("إِلْ يَاسِينَ", "Ilyas"),
    ]
    ar_words = ["سَلَٰمٌ", "عَلَىٰٓ", "إِلْ", "يَاسِينَ"]
    aligned = align_wbw_to_uthmani(wbw, ar_words)
    assert aligned == ["kesejahteraan", "atas", "Ilyas", "Ilyas"]


def test_align_indonesian_polysemy_and_disambiguation():
    # QS 1:4: الدين means "Pembalasan" (not "agama")
    tr_1_4 = "Yang menguasai di Hari Pembalasan."
    spans_1_4 = align_glosses_to_translation(["Penguasa", "hari", "pembalasan"], tr_1_4, lang="id")
    assert tr_1_4[spans_1_4[0][0] : spans_1_4[0][1]] == "menguasai"
    assert tr_1_4[spans_1_4[1][0] : spans_1_4[1][1]] == "Hari"
    assert tr_1_4[spans_1_4[2][0] : spans_1_4[2][1]] == "Pembalasan"

    # QS 2:153: two "sabar" occurrences must map monotonically to different spans
    tr_2_153 = (
        "Hai orang-orang yang beriman, jadikanlah sabar dan shalat sebagai penolongmu, "
        "sesungguhnya Allah beserta orang-orang yang sabar."
    )
    glosses_2_153 = [
        "wahai",
        "orang-orang yang",
        "beriman",
        "mohonlah pertolongan",
        "dengan sabar",
        "dan sholat",
        "sesungguhnya",
        "Allah",
        "beserta",
        "orang-orang yang sabar",
    ]
    spans = align_glosses_to_translation(glosses_2_153, tr_2_153, lang="id")
    assert tr_2_153[spans[2][0] : spans[2][1]] == "beriman"
    assert tr_2_153[spans[3][0] : spans[3][1]] == "penolongmu"
    assert tr_2_153[spans[4][0] : spans[4][1]] == "sabar"
    assert tr_2_153[spans[5][0] : spans[5][1]] == "shalat"
    assert tr_2_153[spans[7][0] : spans[7][1]] == "Allah"
    assert tr_2_153[spans[9][0] : spans[9][1]] == "orang-orang yang sabar"
    # First "sabar" must come strictly before the second "orang-orang yang sabar"
    assert spans[4][1] < spans[9][0]


def test_align_english_brackets_and_hyphenated_compounds():
    tr_en = "O believers! Seek comfort in patience and prayer. Allah is truly with those who are patient."
    glosses_en = [
        "O you",
        "who",
        "believe[d]",
        "Seek help",
        "through patience",
        "and the prayer",
        "Indeed",
        "Allah",
        "(is) with",
        "the patient ones",
    ]
    spans = align_glosses_to_translation(glosses_en, tr_en, lang="en")
    assert tr_en[spans[2][0] : spans[2][1]] == "believers"
    assert tr_en[spans[4][0] : spans[4][1]] == "patience"
    assert tr_en[spans[5][0] : spans[5][1]] == "prayer"
    assert tr_en[spans[7][0] : spans[7][1]] == "Allah"
    assert tr_en[spans[9][0] : spans[9][1]] == "patient"

    tr_255 = "Allah! There is no god worthy of worship except Him, the Ever-Living, All-Sustaining."
    spans_255 = align_glosses_to_translation(
        ["Allah", "(there is) no", "God", "except", "Him", "the Ever-Living", "the Sustainer"],
        tr_255,
        lang="en",
    )
    assert tr_255[spans_255[5][0] : spans_255[5][1]] == "Ever-Living"
    assert tr_255[spans_255[6][0] : spans_255[6][1]] == "All-Sustaining"


def test_align_returns_none_on_free_paraphrase_instead_of_false_positive():
    tr = "Mereka berpaling dengan sombong."
    spans = align_glosses_to_translation(["cahaya", "langit"], tr, lang="id")
    assert spans == [None, None]


def test_stemmers_normalize_common_variants():
    assert stem_id("sholat") == stem_id("shalat")
    assert stem_id("bersabar") == stem_id("sabar")
    assert stem_id("pertolongan") == "tolong"
    assert stem_en("All-Sustaining") == stem_en("Sustainer")
