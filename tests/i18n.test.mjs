import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getLang, localizePresetTitle, localizeStudy, localizeTopicName, setLang, t } from "../web/js/i18n.js";
import {
  inferIndonesianGlossesForTerm,
  searchVerses,
  suggestTermsFromIndonesian,
} from "../web/js/engine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "..", "web", "data");

test("i18n switches between id and en with interpolation and study localization", () => {
  setLang("id", false);
  assert.equal(getLang(), "id");
  assert.equal(t("tabNetwork"), "Jejaring Kata");
  assert.equal(t("versesCount", { n: 12 }), "12 ayat");

  setLang("en", false);
  assert.equal(getLang(), "en");
  assert.equal(t("tabNetwork"), "Word Network");
  assert.equal(t("versesCount", { n: 12 }), "12 verses");
  assert.equal(localizePresetTitle({ id: "sabr_shukr_taawun", title: "Sabar" }), "Patience · Gratitude · Cooperation");
  assert.equal(localizeTopicName({ id: 9, name: "Akhlak" }), "Ethics & Character");

  const localized = localizeStudy({
    id: "yaum",
    title: "Yaum (Hari) — 365 vs 405",
    category: "Waktu & Alam",
    summary: "id summary",
    methodology_note: "id note",
    terms: [{ label: "Yaum (Hari)", layers: { popular: { rule_label: "id rule" }, lemma: {}, root: {} } }],
  });
  assert.equal(localized.title, "Yawm (Day) — 365 vs 405");
  assert.equal(localized.terms[0].label, "Yawm (Day)");
  assert.equal(localized.terms[0].layers.popular.rule_label, "Singular without pronoun suffix");

  setLang("id", false);
});

test("English verse bundle powers English search, root suggestions, and gloss inference", () => {
  const verses = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "verses.json"), "utf8"));
  const enList = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "verses-en.json"), "utf8"));
  const lexicon = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "lexicon.json"), "utf8"));

  assert.equal(enList.length, verses.length);
  for (const v of verses) v.en = enList[v.i - 1];

  const searchRes = searchVerses(verses, lexicon, { query: "patient", lang: "en" });
  assert.ok(searchRes.verseIds.length > 40, "English search for 'patient' should find >40 verses");

  const sug = suggestTermsFromIndonesian(verses, lexicon, "patient", "root", 5, "en");
  assert.ok(sug.matchedVerses > 40);
  assert.equal(sug.suggestions[0]?.entry.bw, "Sbr", "Top root for English 'patient' should be Sbr");

  const sabrRoot = lexicon.roots.find((r) => r.bw === "Sbr");
  const enGlosses = inferIndonesianGlossesForTerm(verses, lexicon, sabrRoot.id, "root", 3, "en");
  assert.ok(
    enGlosses.some((g) => g.includes("patien") || g.includes("persevere")),
    `Expected English gloss for Sbr, got: ${enGlosses.join(", ")}`
  );
});
