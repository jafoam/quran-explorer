import test from "node:test";
import assert from "node:assert/strict";
import { getVerseHighlightSpans } from "../web/js/engine.js";
import {
  collectAlignedSpans,
  hasPrecomputedAlignment,
  highlightTranslationSpans,
  renderArabicWords,
} from "../web/js/verse-panel.js";

test("collectAlignedSpans extracts valid spans and skips nulls", () => {
  const alignArr = [null, [10, 15], null, [20, 30]];
  assert.deepEqual(collectAlignedSpans(alignArr, new Set([0, 1, 3])), [
    [10, 15],
    [20, 30],
  ]);
  assert.deepEqual(collectAlignedSpans(alignArr, new Set([0, 2])), []);
});

test("highlightTranslationSpans marks primary, secondary, overlap, and escapes HTML", () => {
  const txt = 'Hai "orang-orang" yang sabar & bersyukur!';
  const html = highlightTranslationSpans(txt, [[23, 28]], [[31, 40]]);
  assert.equal(
    html,
    'Hai &quot;orang-orang&quot; yang <mark class="id-hl-primary">sabar</mark> &amp; <mark class="id-hl-secondary">bersyukur</mark>!'
  );

  // Overlapping primary & secondary produces id-hl-both
  const overlap = highlightTranslationSpans("Hari Pembalasan", [[0, 15]], [[5, 15]]);
  assert.equal(
    overlap,
    '<mark class="id-hl-primary">Hari </mark><mark class="id-hl-both">Pembalasan</mark>'
  );
});

test("renderArabicWords attaches WBW gloss tooltip attributes while preserving waqf marks", () => {
  const html = renderArabicWords(
    "ذَٰلِكَ ٱلْكِتَٰبُ ۛ فِيهِ",
    new Set([1]),
    null,
    ["itu", "Kitab", "di dalamnya"]
  );
  assert.ok(html.includes("ۛ"), "waqf mark must be preserved");
  assert.ok(html.includes('data-gloss="Kitab"'));
  assert.ok(html.includes('title="Kitab"'));
  assert.ok(html.includes('<span class="word-tok hl-primary"'));
});

test("hasPrecomputedAlignment checks id and en alignment arrays", () => {
  assert.equal(hasPrecomputedAlignment([{ al: [null, [0, 4]] }], "id"), true);
  assert.equal(hasPrecomputedAlignment([{ al: [null, [0, 4]] }], "en"), false);
  assert.equal(hasPrecomputedAlignment([{ al: [null], alEn: [[0, 3]] }], "en"), true);
  assert.equal(hasPrecomputedAlignment([{}], "id"), false);
});

test("getVerseHighlightSpans accepts single or multiple term IDs for neighbor-target highlighting", () => {
  const versesById = new Map([
    [
      430,
      {
        i: 430,
        tk: [
          [[8], 101, 501],
          [[11], 135, 535],
          [[12], 202, 602],
        ],
      },
    ],
  ]);
  const primary = getVerseHighlightSpans(versesById, [430], 101, "root");
  const secondary = getVerseHighlightSpans(versesById, [430], [135, 202], "root");
  assert.deepEqual(primary.get(430), [8]);
  assert.deepEqual(secondary.get(430), [11, 12]);
});

test("renderArabicWords remaps U+06DF to U+06E0 for KFGQPC Uthmanic Hafs v0.18 compatibility", () => {
  const html = renderArabicWords("كَذَّبُوا\u06DF بِـَٔايَٰتِنَا", new Set([0]), null, ["mereka mendustakan", "terhadap ayat-ayat Kami"]);
  assert.ok(!html.includes("\u06DF"), "U+06DF must not remain in rendered HTML");
  assert.ok(html.includes("\u06E0"), "U+06E0 must replace U+06DF");
});
