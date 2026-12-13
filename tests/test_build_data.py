import json
from pathlib import Path

from scripts.build_data import build_all


def test_build_all_generates_valid_bundles(tmp_path):
    outputs = build_all(Path("data/raw"), tmp_path)
    assert {"meta", "lexicon", "verses", "verses_en", "miracles", "font_hafs"}.issubset(
        set(outputs.keys())
    )
    assert outputs["font_hafs"].name == "UthmanicHafs.woff2"
    assert outputs["font_hafs"].stat().st_size == 87760
    meta = json.loads(outputs["meta"].read_text(encoding="utf-8"))
    verses = json.loads(outputs["verses"].read_text(encoding="utf-8"))
    verses_en = json.loads(outputs["verses_en"].read_text(encoding="utf-8"))
    lexicon = json.loads(outputs["lexicon"].read_text(encoding="utf-8"))
    miracles = json.loads(outputs["miracles"].read_text(encoding="utf-8"))
    assert len(meta["surahs"]) == 114
    assert len(meta["topics"]) == 15
    assert len(meta["presets"]) >= 4
    assert len(verses) == 6236
    assert len(verses_en) == 6236
    assert len(lexicon["roots"]) > 1500
    assert len(lexicon["lemmas"]) > 3000
    assert len(miracles) == 11


def test_no_english_leak_in_json(tmp_path):
    outputs = build_all(Path("data/raw"), tmp_path)
    raw_verses = outputs["verses"].read_text(encoding="utf-8")
    assert "Most Compassionate, Most Merciful" not in raw_verses
    assert "ayah_en" not in raw_verses


def test_verses_have_aligned_imlai_word_array_awp(tmp_path):
    outputs = build_all(Path("data/raw"), tmp_path)
    verses = json.loads(outputs["verses"].read_text(encoding="utf-8"))
    for v in verses:
        assert "awp" in v
        assert len(v["awp"]) == len(v["aw"])
        assert all(bool(tok) for tok in v["awp"])
    v2_2 = next(v for v in verses if v["s"] == 2 and v["a"] == 2)
    assert v2_2["awp"][1] == "الكتاب"
    v2_153 = next(v for v in verses if v["s"] == 2 and v["a"] == 153)
    assert v2_153["awp"][0] == "يا ايها"
    assert v2_153["awp"][-1] == "الصابرين"


def test_miracles_three_layer_invariants(tmp_path):
    outputs = build_all(Path("data/raw"), tmp_path)
    verses = json.loads(outputs["verses"].read_text(encoding="utf-8"))
    valid_verse_ids = {v["i"] for v in verses}
    miracles = {m["id"]: m for m in json.loads(outputs["miracles"].read_text(encoding="utf-8"))}

    # Yaum: 365 singular without pronoun + 40 excluded == 405 lemma total
    yaum = miracles["yaum"]["terms"][0]["layers"]
    assert yaum["popular"]["count"] == 365
    assert yaum["lemma"]["count"] == 405
    assert yaum["popular"]["count"] + yaum["popular"]["excluded_count"] == yaum["lemma"]["count"]
    assert len(yaum["popular"]["tokens"]) == 365
    assert len(yaum["popular"]["excluded_tokens"]) == 40

    # Syahr: 12 singular without pronoun + 9 excluded == 21
    syahr = miracles["syahr"]["terms"][0]["layers"]
    assert syahr["popular"]["count"] == 12
    assert syahr["lemma"]["count"] == 21
    assert syahr["popular"]["count"] + syahr["popular"]["excluded_count"] == syahr["lemma"]["count"]

    # Dunya vs Akhirah: 115 vs 115 (feminine A^xir) + 40 masculine == 155
    da = {t["label"]: t["layers"] for t in miracles["dunya_akhirah"]["terms"]}
    assert da["Dunya"]["lemma"]["count"] == 115
    assert da["Akhirah"]["popular"]["count"] == 115
    assert da["Akhirah"]["lemma"]["count"] == 155

    # Malaikat vs Syaitan: 88 vs 88
    ms = {t["label"]: t["layers"] for t in miracles["malaikat_syaitan"]["terms"]}
    assert ms["Malaikat"]["lemma"]["count"] == 88
    assert ms["Syaitan"]["lemma"]["count"] == 88

    # Sabar - Syukur - Ta'awun (core heritage study)
    sst = {t["label"]: t["layers"] for t in miracles["sabr_shukr_taawun"]["terms"]}
    assert sst["Sabar"]["root"]["count"] == 103
    assert sst["Syukur"]["root"]["count"] == 75
    assert sst["Ta'awun"]["root"]["count"] == 11
    assert sst["Ta'awun"]["lemma"]["count"] == 2  # lemma taEaAwanu (kolaborasi)

    # Global hard audit invariant across all 11 studies
    for m in miracles.values():
        for t in m["terms"]:
            lem = t["layers"]["lemma"]
            assert lem["count"] == len(lem["tokens"])
            assert all(tok[0] in valid_verse_ids for tok in lem["tokens"])
            pop = t["layers"]["popular"]
            if pop is not None:
                assert pop["count"] == len(pop["tokens"])
                assert pop["excluded_count"] == len(pop["excluded_tokens"])
                assert pop["count"] + pop["excluded_count"] == lem["count"]
                assert all(tok[0] in valid_verse_ids for tok in pop["tokens"])
                assert all(tok[0] in valid_verse_ids and bool(tok[2]) for tok in pop["excluded_tokens"])
            root_layer = t["layers"]["root"]
            assert all(vid in valid_verse_ids for vid in root_layer["verse_ids"])
