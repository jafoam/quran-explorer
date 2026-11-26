import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  normalizeArabic,
  findLexiconMatches,
  suggestTermsFromIndonesian,
  inferIndonesianGlossesForTerm,
  buildCooccurrenceGraph,
  compareTerms,
  searchVerses,
  buildConcordance,
  buildSurahDistribution,
} from "../web/js/engine.js";
import {
  highlightIndonesianText,
  renderArabicWords,
  toArabicDigits,
  buildVerseCheckLinks,
  buildRootCheckUrl,
} from "../web/js/verse-panel.js";

const meta = JSON.parse(fs.readFileSync("web/data/meta.json", "utf8"));
const lexicon = JSON.parse(fs.readFileSync("web/data/lexicon.json", "utf8"));
const verses = JSON.parse(fs.readFileSync("web/data/verses.json", "utf8"));

test("search normalization handles harakat, hamza, Indonesian, and empty results", () => {
  assert.equal(normalizeArabic("إِيَّاكَ نَعْبُدُ"), "اياك نعبد");
  assert.equal(normalizeArabic("ٱلصَّلَوٰةَ وَٱلْحَيَوٰةَ"), "الصلوه والحيوه");
  const r1 = searchVerses(verses, lexicon, { query: "صبر" });
  const r2 = searchVerses(verses, lexicon, { query: "الصَّابِرِينَ" });
  const rId = searchVerses(verses, lexicon, { query: "bersyukur" });
  assert.ok(r1.verseIds.length >= 80, `expected >=80 sabr verses, got ${r1.verseIds.length}`);
  assert.ok(r2.verseIds.length > 0);
  assert.ok(rId.verseIds.length >= 20);
  const empty = searchVerses(verses, lexicon, { query: "zzzz_tidak_ada_123" });
  assert.deepEqual(empty.verseIds, []);
});

test("findLexiconMatches resolves Arabic, Latin, and Buckwalter queries", () => {
  const byAr = findLexiconMatches(lexicon, "صبر", "root", 5);
  const byLatin = findLexiconMatches(lexicon, "sbr", "root", 5);
  assert.equal(byAr[0].bw, "Sbr");
  assert.ok(byLatin.some((r) => r.bw === "Sbr"));
});

test("graph keeps queried ultra-common target when hideUltraCommon is true", () => {
  const allah = lexicon.roots.find((r) => r.bw === "Alh");
  const g = buildCooccurrenceGraph(verses, lexicon, {
    targetIds: [allah.id],
    mode: "root",
    topN: 10,
    hideUltraCommon: true,
  });
  assert.ok(g.nodes.some((n) => n.id === allah.id && n.isTarget));
  assert.ok(g.edges.length > 0);
  assert.ok(g.edges.every((e) => e.verseIds.length === e.weight));
  // Non-target ultra-common nodes (like qwl/kwn) should be hidden
  const qwl = lexicon.roots.find((r) => r.bw === "qwl");
  assert.ok(!g.nodes.some((n) => n.id === qwl.id));
});

test("cooccurrence for Sabr-Shukr-Taawun produces valid edges and verse lists", () => {
  const ids = ["Sbr", "$kr", "Ewn"].map((bw) => lexicon.roots.find((r) => r.bw === bw).id);
  const g = buildCooccurrenceGraph(verses, lexicon, {
    targetIds: ids,
    mode: "root",
    topN: 12,
    hideUltraCommon: true,
  });
  assert.equal(g.nodes.filter((n) => n.isTarget).length, 3);
  assert.ok(g.edges.length > 0);
  assert.ok(g.edges.every((e) => e.source !== e.target));
  assert.ok(g.edges.every((e) => e.verseIds.length === e.weight && e.weight > 0));
});

test("compareTerms computes exact intersection and surah distribution", () => {
  const sbr = lexicon.roots.find((r) => r.bw === "Sbr").id;
  const skr = lexicon.roots.find((r) => r.bw === "$kr").id;
  const cmp = compareTerms(verses, lexicon, { idA: sbr, idB: skr, mode: "root" });
  assert.ok(cmp.sharedVerseIds.length >= 4); // includes صبار شكور (14:5, 31:31, 34:19, 42:33)
  const dist = buildSurahDistribution(verses, cmp.sharedVerseIds, meta.surahs);
  assert.equal(dist.length, 114);
  assert.equal(
    dist.reduce((acc, s) => acc + s.count, 0),
    cmp.sharedVerseIds.length
  );
});

test("concordance handles multi-word Uthmani span on 37:130", () => {
  const v = verses.find((x) => x.s === 37 && x.a === 130);
  const rows = buildConcordance(v, [2, 3], 3);
  assert.equal(rows.length, 1);
  assert.ok(rows[0].match.includes("يَاسِينَ"));
  assert.ok(rows[0].before.includes("سَلَٰمٌ"));
});

test("Arabic search highlights Imla'i-vs-Uthmani words and populates KWIC spans", () => {
  for (const [query, minExpected] of [
    ["الصَّابِرِينَ", 14],
    ["الكتاب", 160],
    ["يا أيها", 140],
  ]) {
    const res = searchVerses(verses, lexicon, { query });
    assert.ok(
      res.verseIds.length >= minExpected,
      `expected >=${minExpected} verses for ${query}, got ${res.verseIds.length}`
    );
    assert.equal(
      res.matchSpansByVerse.size,
      res.verseIds.length,
      `every matched verse for ${query} must have Arabic highlight spans`
    );
    const firstVerse = verses.find((v) => v.i === res.verseIds[0]);
    const kwic = buildConcordance(firstVerse, res.matchSpansByVerse.get(firstVerse.i), 4);
    assert.ok(kwic.length >= 1, `concordance must produce rows for ${query}`);
  }
});

test("findLexiconMatches resolves 'allah' in lemma mode", () => {
  const hits = findLexiconMatches(lexicon, "allah", "lemma", 5);
  assert.ok(hits.some((e) => e.bw === "{ll~ah"));
});

test("renderArabicWords preserves waqf marks while aligning highlight indices", () => {
  const html = renderArabicWords("ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى", new Set([1]), null);
  assert.ok(html.includes("ۛ"), "waqf mu'anaqah marks must be preserved");
  assert.ok(html.includes('<span class="word-tok hl-primary">ٱلْكِتَٰبُ</span>'));
});

test("highlightIndonesianText does not corrupt HTML entities when searching 'quot'", () => {
  const html = highlightIndonesianText('Dia berkata: "sabar"', "quot");
  assert.ok(!html.includes("<mark>quot</mark>"));
  assert.equal(html, "Dia berkata: &quot;sabar&quot;");
});

test("Mushaf digits and 3rd-party cross-check URLs format accurately", () => {
  assert.equal(toArabicDigits(1), "١");
  assert.equal(toArabicDigits(255), "٢٥٥");
  const links = buildVerseCheckLinks(1, 5);
  assert.equal(links.length, 4);
  assert.equal(
    links.find((l) => l.id === "kemenag").url,
    "https://quran.kemenag.go.id/quran/per-ayat/surah/1?from=5&to=5"
  );
  assert.equal(
    links.find((l) => l.id === "qac").url,
    "https://corpus.quran.com/wordbyword.jsp?chapter=1&verse=5"
  );
  assert.equal(links.find((l) => l.id === "qurancom").url, "https://quran.com/1/5");
  assert.equal(links.find((l) => l.id === "tanzil").url, "https://tanzil.net/#1:5");
  assert.equal(
    buildRootCheckUrl("$kr"),
    "https://corpus.quran.com/qurandictionary.jsp?q=%24kr"
  );
});

test("suggestTermsFromIndonesian maps everyday Indonesian words to Arabic roots", () => {
  const kuda = suggestTermsFromIndonesian(verses, lexicon, "kuda", "root", 5);
  assert.ok(kuda.matchedVerses >= 9, `expected >=9 kuda verses, got ${kuda.matchedVerses}`);
  assert.equal(kuda.suggestions[0].entry.bw, "xyl");

  const sabar = suggestTermsFromIndonesian(verses, lexicon, "sabar", "root", 5);
  assert.equal(sabar.suggestions[0].entry.bw, "Sbr");

  const syukur = suggestTermsFromIndonesian(verses, lexicon, "syukur", "root", 5);
  assert.equal(syukur.suggestions[0].entry.bw, "$kr");

  const setan = suggestTermsFromIndonesian(verses, lexicon, "setan", "root", 5);
  assert.equal(setan.suggestions[0].entry.bw, "$Tn");

  const hujan = suggestTermsFromIndonesian(verses, lexicon, "hujan", "root", 5);
  assert.ok(hujan.suggestions.some((s) => s.entry.bw === "mTr" || s.entry.bw === "mwh"));

  // Word-boundary guard: "mimpi" must not match "pemimpin"
  const mimpi = suggestTermsFromIndonesian(verses, lexicon, "mimpi", "root", 5);
  assert.ok(mimpi.matchedVerses > 0 && mimpi.matchedVerses < 25, `unexpected mimpi count: ${mimpi.matchedVerses}`);

  // Spelling aliases also work in Module 3 searchVerses
  const setanVerses = searchVerses(verses, lexicon, { query: "setan" });
  assert.ok(setanVerses.verseIds.length >= 70);

  // Strict rootId filter for خيل excludes unrelated substring hits like نخيل (QS 2:266)
  const xyl = lexicon.roots.find((r) => r.bw === "xyl");
  const strictXyl = searchVerses(verses, lexicon, { rootId: xyl.id });
  assert.equal(strictXyl.verseIds.length, 9);
  const v2_266 = verses.find((v) => v.s === 2 && v.a === 266);
  assert.ok(!strictXyl.verseIds.includes(v2_266.i));
});

test("inferIndonesianGlossesForTerm extracts Indonesian glosses for Arabic roots and dual-highlights safely", () => {
  const sbr = lexicon.roots.find((r) => r.bw === "Sbr");
  const skr = lexicon.roots.find((r) => r.bw === "$kr");
  const xyl = lexicon.roots.find((r) => r.bw === "xyl");

  const sbrGloss = inferIndonesianGlossesForTerm(verses, lexicon, sbr.id, "root");
  const skrGloss = inferIndonesianGlossesForTerm(verses, lexicon, skr.id, "root");
  const xylGloss = inferIndonesianGlossesForTerm(verses, lexicon, xyl.id, "root");

  assert.ok(sbrGloss.some((w) => w.includes("sabar")), `expected sabar in ${sbrGloss}`);
  assert.ok(skrGloss.some((w) => w.includes("syukur")), `expected syukur in ${skrGloss}`);
  assert.ok(xylGloss.some((w) => w.includes("kuda")), `expected kuda in ${xylGloss}`);

  const html = highlightIndonesianText(
    'Orang yang bersabar dan bersyukur atas "nikmat"',
    sbrGloss,
    skrGloss
  );
  assert.ok(html.includes('class="id-hl-primary"'), "primary Indonesian highlight expected");
  assert.ok(html.includes('class="id-hl-secondary"'), "secondary Indonesian highlight expected");
  assert.ok(html.includes("&quot;nikmat&quot;"), "HTML entities must remain intact");

  // Word-boundary guard: "hal" must never match inside "shalat", and Amn glosses must exclude "hal" and neighbor "saleh"
  const amn = lexicon.roots.find((r) => r.bw === "Amn");
  const amnGloss = inferIndonesianGlossesForTerm(verses, lexicon, amn.id, "root");
  assert.ok(!amnGloss.includes("hal"), `stopword "hal" should not appear in Amn glosses: ${amnGloss}`);
  assert.ok(!amnGloss.includes("saleh"), `co-occurring neighbor "saleh" should not appear in Amn glosses: ${amnGloss}`);
  assert.ok(amnGloss.includes("beriman") && amnGloss.includes("keimananmu"), "Amn glosses should cover inflected family");
  assert.ok(sbrGloss.includes("kesabaranmu"), "Sbr glosses should cover inflected kesabaranmu");

  const dnw = lexicon.roots.find((r) => r.bw === "dnw");
  const dnwGloss = inferIndonesianGlossesForTerm(verses, lexicon, dnw.id, "root");
  assert.ok(dnwGloss.includes("dunia") && !dnwGloss.includes("akhirat"));

  const shalatHtml = highlightIndonesianText("mendirikan shalat dan orang yang sabar", ["hal"], ["sabar"]);
  assert.ok(!shalatHtml.includes("<mark>hal</mark>") && !shalatHtml.includes('>hal</mark>'), "must not highlight 'hal' inside 'shalat'");
  assert.ok(shalatHtml.includes('<mark class="id-hl-secondary">sabar</mark>'));
});
