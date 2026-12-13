/**
 * Pure client-side query, co-occurrence graph, comparison, and RTL concordance engine.
 * Zero DOM dependencies — tested directly under Node.js (`node --test tests/engine.test.mjs`).
 */

const ARABIC_MARKS_RE = /[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const ALIF_RE = /[أإآٱ]/g;
const HAS_ARABIC_RE = /[\u0600-\u06FF]/;

// Spelling & common synonym aliases bridging everyday Indonesian to Kemenag RI wording
const INDONESIAN_ALIASES = {
  setan: ["syaitan", "syetan", "setan"],
  syetan: ["syaitan", "syetan"],
  salat: ["shalat", "sembahyang", "salat"],
  sholat: ["shalat", "sembahyang"],
  onta: ["unta"],
  rizki: ["rezeki", "rizki"],
  rejeki: ["rezeki"],
  syurga: ["surga", "syurga"],
  tobat: ["taubat", "tobat"],
  ilmu: ["ilmu", "pengetahuan", "mengetahui"],
  cinta: ["cinta", "kasih"],
  marah: ["marah", "murka"],
  sedih: ["sedih", "duka"],
  damai: ["damai", "sejahtera"],
  tidur: ["tidur", "kantuk"],
  tolong: ["tolong", "bantu"],
  kolaborasi: ["tolong-menolong"],
  zakat: ["zakat"],
  sedekah: ["sedekah", "shadaqah"],
};

function expandIndonesianTerms(rawQuery) {
  const q = (rawQuery || "").trim().toLowerCase();
  if (!q) return [];
  return INDONESIAN_ALIASES[q] || [q];
}

function buildIndonesianRegex(terms) {
  if (!terms || terms.length === 0) return null;
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const alt = escaped.join("|");
  // Match optional common Indonesian prefixes & suffixes while respecting word boundaries
  // (e.g. "syukur" -> bersyukur/mensyukuri; "mimpi" excludes "pemimpin")
  return new RegExp(
    `\\b(?:ber|meng|meny|men|mem|me|di|ter|peng|peny|pen|pem|pe|ke)?(?:${alt})(?:nya|mu|ku|lah|kah|kan|i|an)?\\b`,
    "i"
  );
}

const ID_STOPWORDS = new Set([
  "yang", "dan", "di", "ke", "dari", "pada", "untuk", "dengan", "adalah", "itu", "ini",
  "mereka", "kamu", "kami", "aku", "dia", "nya", "tidak", "tiada", "tak", "bukan", "jangan",
  "akan", "telah", "sedang", "sudah", "belum", "dapat", "bisa", "harus", "bahwa", "agar",
  "supaya", "jika", "apabila", "ketika", "karena", "sebab", "maka", "lalu", "kemudian",
  "atau", "serta", "tetapi", "namun", "padahal", "melainkan", "sedangkan", "kecuali",
  "sesungguhnya", "sungguh", "sebenarnya", "orang", "para", "bagi", "kepada", "terhadap",
  "tentang", "antara", "dalam", "atas", "bawah", "oleh", "sebagai", "seperti", "ialah",
  "yaitu", "yakni", "lagi", "juga", "pula", "pun", "hanya", "saja", "sangat", "amat",
  "sekali", "lebih", "paling", "semua", "segala", "seluruh", "tiap", "setiap", "suatu",
  "satu", "ada", "jadi", "menjadi", "lain", "lainnya", "sendiri", "apa", "siapa", "mana",
  "bagaimana", "mengapa", "wahai", "hai", "engkau", "tuhan", "tuhanmu", "tuhannya", "allah",
  "itulah", "inilah", "demikian", "tersebut", "berkata", "kata", "katakanlah", "berfirman",
  "kalian", "seseorang", "sesuatu", "daripada", "hingga", "sampai", "sehingga", "setelah",
  "sesudah", "sebelum", "selama", "sewaktu", "bila", "kalau", "seandainya", "meskipun",
  "walaupun", "sebagaimana", "begitu", "begini", "dulu", "dahulu", "nanti", "sekarang",
  "hal", "sebahagian", "sebagian", "kali", "pihak", "demi", "tentu", "pasti", "perlu",
  "mampu", "ingin", "hendak", "mau", "boleh", "masih", "sungguh", "benar", "pula",
]);

const EN_STOPWORDS = new Set([
  "the", "and", "that", "have", "for", "not", "with", "you", "this", "but", "his", "from",
  "they", "say", "her", "she", "will", "one", "all", "would", "there", "their", "what", "out",
  "about", "who", "get", "which", "when", "make", "can", "like", "time", "just", "him", "know",
  "take", "into", "your", "some", "could", "them", "see", "other", "than", "then", "now", "only",
  "come", "its", "over", "also", "back", "after", "use", "two", "how", "our", "way", "even",
  "because", "any", "these", "most", "those", "such", "may", "upon", "unto", "shall", "were",
  "been", "has", "had", "are", "was", "did", "does", "done", "said", "says", "saying", "indeed",
  "surely", "truly", "verily", "allah", "lord", "god", "whoever", "whatever", "whenever",
  "before", "between", "through", "against", "without", "within", "among", "never", "ever",
  "much", "many", "more", "very", "well", "where", "while", "whom", "whose", "why", "yet",
  "let", "nor", "off", "own", "too", "both", "each", "few", "own", "same", "still", "thus",
]);

function getVerseText(v, lang) {
  return lang === "en" && v.en ? v.en : v.id;
}

function buildEnglishRegex(terms) {
  if (!terms || terms.length === 0) return null;
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`\\b(?:${escaped.join("|")})(?:s|es|ed|ing|ly|ness|ful)?\\b`, "i");
}

function stemEnglishWord(word) {
  let s = word.toLowerCase();
  if (s.length > 5 && s.endsWith("ing")) s = s.slice(0, -3);
  else if (s.length > 5 && s.endsWith("ness")) s = s.slice(0, -4);
  else if (s.length > 4 && s.endsWith("ies")) s = s.slice(0, -3) + "y";
  else if (s.length > 4 && s.endsWith("ed")) s = s.slice(0, -2);
  else if (s.length > 4 && s.endsWith("es")) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss")) s = s.slice(0, -1);
  return s.length >= 3 ? s : word.toLowerCase();
}

const _idStemCache = new WeakMap();
const _enStemCache = new WeakMap();
const _glossCache = new WeakMap();

function stemIndonesianWord(word) {
  let s = word.toLowerCase();
  // Strip possessive/emphatic clitics first
  s = s.replace(/(?:nya|mu|ku|lah|kah)$/, "");
  // Strip prefixes before suffixes so "beriman" -> "iman" (not "berim") and "kesabaran" -> "sabar"
  if (s.length > 5) {
    s = s.replace(/^(?:ber|meng|meny|men|mem|me|di|ter|peng|peny|pen|pem|pe|ke)/, "");
  }
  if (s.length > 5 && !s.endsWith("iman") && !s.endsWith("syaitan")) {
    s = s.replace(/(?:kan|an|i)$/, "");
  }
  return s.length >= 3 ? s : word.toLowerCase();
}

function getStemIndex(verses, lang = "id") {
  const isEn = lang === "en";
  const cacheMap = isEn ? _enStemCache : _idStemCache;
  let cached = cacheMap.get(verses);
  if (cached) return cached;
  const stopwords = isEn ? EN_STOPWORDS : ID_STOPWORDS;
  const stemFn = isEn ? stemEnglishWord : stemIndonesianWord;
  const stemDf = new Map();
  const stemSurfaces = new Map();
  for (const v of verses) {
    const txt = getVerseText(v, lang);
    const words = txt.toLowerCase().match(/[a-z]{3,}/g);
    if (!words) continue;
    const seen = new Set();
    for (const w of words) {
      if (stopwords.has(w)) continue;
      const st = stemFn(w);
      if (stopwords.has(st)) continue;
      if (!seen.has(st)) {
        seen.add(st);
        stemDf.set(st, (stemDf.get(st) || 0) + 1);
      }
      let surf = stemSurfaces.get(st);
      if (!surf) {
        surf = new Set();
        stemSurfaces.set(st, surf);
      }
      surf.add(w);
    }
  }
  cached = { stemDf, stemSurfaces };
  cacheMap.set(verses, cached);
  return cached;
}

export function inferIndonesianGlossesForTerm(verses, lexicon, termId, mode = "root", maxStems = 3, lang = "id") {
  if (termId == null || termId < 0) return [];
  const isEn = lang === "en";
  let cache = _glossCache.get(verses);
  if (!cache) {
    cache = new Map();
    _glossCache.set(verses, cache);
  }
  const cacheKey = `${lang}:${mode}:${termId}:${maxStems}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const { rootById, lemmaById } = getLexiconIndex(lexicon);
  const entry = (mode === "lemma" ? lemmaById : rootById).get(termId);
  if (!entry) return [];

  // Explicit glosses for high-frequency divine names excluded from stopwords
  if (entry.bw === "Alh" || entry.bw === "{ll~ah") {
    const res = ["allah"];
    cache.set(cacheKey, res);
    return res;
  }
  if (entry.bw === "rbb" || entry.bw === "rab~") {
    const res = isEn ? ["lord"] : ["tuhanmu", "tuhannya", "tuhanku", "tuhan"];
    cache.set(cacheKey, res);
    return res;
  }

  const stopwords = isEn ? EN_STOPWORDS : ID_STOPWORDS;
  const stemFn = isEn ? stemEnglishWord : stemIndonesianWord;
  const tokenIdx = mode === "lemma" ? 2 : 1;
  const { stemDf, stemSurfaces } = getStemIndex(verses, lang);
  const N = verses.length;
  const cooc = new Map();
  let M = 0;

  for (const v of verses) {
    let hasTerm = false;
    for (const tk of v.tk) {
      if (tk[tokenIdx] === termId) {
        hasTerm = true;
        break;
      }
    }
    if (!hasTerm) continue;
    M++;
    const words = getVerseText(v, lang).toLowerCase().match(/[a-z]{3,}/g);
    if (!words) continue;
    const seen = new Set();
    for (const w of words) {
      if (stopwords.has(w)) continue;
      const st = stemFn(w);
      if (stopwords.has(st) || seen.has(st)) continue;
      seen.add(st);
      cooc.set(st, (cooc.get(st) || 0) + 1);
    }
  }

  if (M === 0) {
    cache.set(cacheKey, []);
    return [];
  }

  const scored = [];
  for (const [st, c] of cooc.entries()) {
    if (M >= 4 && c < 2) continue;
    const dfSt = stemDf.get(st) || 1;
    const pmi = Math.log2((c * N) / (M * dfSt));
    if (pmi <= 1.5) continue;
    const dice = (2 * c) / (M + dfSt);
    const recall = c / M;
    const score = dice * pmi * (0.4 + recall);
    if (score >= 0.12) {
      scored.push({ st, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const topScore = scored[0]?.score || 0;
  // Relative threshold (>=50% of top stem) filters out co-occurring neighbors (e.g. "saleh" for Amn, "akhirat" for dnw)
  const keptStems = scored
    .filter((x, idx) => idx === 0 || (idx < maxStems && x.score >= topScore * 0.5))
    .map((x) => x.st);

  // Also preserve "mukmin" alongside "iman" for root Amn
  if (entry.bw === "Amn" && stemSurfaces.has("mukmin") && !keptStems.includes("mukmin")) {
    keptStems.push("mukmin");
  }

  const outSet = new Set();
  for (const st of keptStems) {
    const surfs = stemSurfaces.get(st);
    if (surfs) {
      for (const w of surfs) outSet.add(w);
    }
  }
  const res = Array.from(outSet).sort((a, b) => b.length - a.length);
  cache.set(cacheKey, res);
  return res;
}

const _lexCache = new WeakMap();

function getLexiconIndex(lexicon) {
  let cached = _lexCache.get(lexicon);
  if (cached) return cached;

  const rootById = new Map();
  const rootByNormAr = new Map();
  const rootByLatin = new Map();
  for (const r of lexicon.roots) {
    rootById.set(r.id, r);
    const normAr = normalizeArabic(r.ar);
    if (!rootByNormAr.has(normAr)) rootByNormAr.set(normAr, r);
    if (r.latin && !rootByLatin.has(r.latin)) rootByLatin.set(r.latin, r);
  }

  const lemmaById = new Map();
  for (const l of lexicon.lemmas) {
    lemmaById.set(l.id, l);
  }

  cached = { rootById, rootByNormAr, rootByLatin, lemmaById };
  _lexCache.set(lexicon, cached);
  return cached;
}

export function normalizeArabic(text) {
  if (!text) return "";
  return text
    .replace(ARABIC_MARKS_RE, "")
    .replace(ALIF_RE, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim()
    .replace(/\s+/g, " ");
}

export function findLexiconMatches(lexicon, query, mode = "root", limit = 12) {
  const entries = mode === "lemma" ? lexicon.lemmas : lexicon.roots;
  const raw = (query || "").trim();
  if (!raw) {
    return entries.filter((e) => !e.ultra_common).slice(0, limit);
  }

  const qAr = normalizeArabic(raw);
  const qLow = raw.toLowerCase();
  const scored = [];

  for (const entry of entries) {
    const eAr = normalizeArabic(entry.ar);
    const eLat = (entry.latin || "").toLowerCase();
    let tier = -1;

    if (eAr === qAr || entry.bw === raw || eLat === qLow) {
      tier = 0;
    } else if (
      (qAr && eAr.startsWith(qAr)) ||
      (qLow && eLat.startsWith(qLow)) ||
      entry.forms?.some((f) => qAr && normalizeArabic(f.ar).startsWith(qAr))
    ) {
      tier = 1;
    } else if (
      (qAr && eAr.includes(qAr)) ||
      (qLow && eLat.includes(qLow)) ||
      entry.forms?.some((f) => qAr && normalizeArabic(f.ar).includes(qAr))
    ) {
      tier = 2;
    }

    if (tier !== -1) {
      scored.push({ entry, tier });
    }
  }

  scored.sort((a, b) => a.tier - b.tier || b.entry.count - a.entry.count);
  return scored.slice(0, limit).map((s) => s.entry);
}

export function suggestTermsFromIndonesian(verses, lexicon, query, mode = "root", limit = 6, lang = "id") {
  const raw = (query || "").trim();
  if (!raw || raw.length < 3 || HAS_ARABIC_RE.test(raw)) {
    return { matchedVerses: 0, matchedTerms: [], suggestions: [] };
  }

  const terms = lang === "en" ? [raw.toLowerCase()] : expandIndonesianTerms(raw);
  const pat = lang === "en" ? buildEnglishRegex(terms) : buildIndonesianRegex(terms);
  const matched = [];
  for (const v of verses) {
    if (pat.test(getVerseText(v, lang))) matched.push(v);
  }
  const M = matched.length;
  if (M === 0) {
    return { matchedVerses: 0, matchedTerms: terms, suggestions: [] };
  }

  const { rootById, lemmaById } = getLexiconIndex(lexicon);
  const entryById = mode === "lemma" ? lemmaById : rootById;
  const tokenIdx = mode === "lemma" ? 2 : 1;
  const N = verses.length;

  const cooc = new Map();
  for (const v of matched) {
    const seen = new Set();
    for (const tk of v.tk) {
      const id = tk[tokenIdx];
      if (id >= 0 && !seen.has(id)) {
        seen.add(id);
        cooc.set(id, (cooc.get(id) || 0) + 1);
      }
    }
  }

  const scored = [];
  for (const [id, c] of cooc.entries()) {
    const entry = entryById.get(id);
    if (!entry || entry.ultra_common) continue;
    const df = entry.verse_count || 1;
    if (M >= 4 && c < 2) continue;
    const dice = (2 * c) / (M + df);
    const pmi = Math.log2((c * N) / (M * df));
    if (pmi <= 0) continue;
    const recall = c / M;
    const score = dice * pmi * (0.5 + recall);
    scored.push({ entry, coocCount: c, score });
  }

  scored.sort((a, b) => b.score - a.score || b.coocCount - a.coocCount);
  return {
    matchedVerses: M,
    matchedTerms: terms,
    suggestions: scored.slice(0, limit),
  };
}

export function getVerseHighlightSpans(versesById, verseIds, termId, mode = "root") {
  const tokenIdx = mode === "lemma" ? 2 : 1;
  const termSet = Array.isArray(termId) ? new Set(termId) : null;
  const map = new Map();
  for (const vid of verseIds) {
    const v = versesById.get(vid);
    if (!v) continue;
    const indices = new Set();
    for (const tk of v.tk) {
      if (termSet ? termSet.has(tk[tokenIdx]) : tk[tokenIdx] === termId) {
        for (const wi of tk[0]) indices.add(wi);
      }
    }
    if (indices.size > 0) {
      map.set(vid, Array.from(indices).sort((a, b) => a - b));
    }
  }
  return map;
}

export function buildCooccurrenceGraph(verses, lexicon, opts) {
  const {
    targetIds = [],
    mode = "root",
    topN = 12,
    hideUltraCommon = true,
    revelation = "all",
    topicId = null,
  } = opts || {};

  const { rootById, lemmaById } = getLexiconIndex(lexicon);
  const entryById = mode === "lemma" ? lemmaById : rootById;
  const tokenIdx = mode === "lemma" ? 2 : 1;

  const orderedTargets = [];
  const targetSet = new Set();
  for (const id of targetIds) {
    if (entryById.has(id) && !targetSet.has(id)) {
      targetSet.add(id);
      orderedTargets.push(id);
    }
  }

  if (orderedTargets.length === 0) {
    return { nodes: [], edges: [], matchedVerseIds: [] };
  }

  const matchedVerseSet = new Set();
  const termVerseSets = new Map();
  const neighborVerseSets = new Map();
  const edgeVerseSets = new Map();

  for (const tid of orderedTargets) {
    termVerseSets.set(tid, new Set());
  }

  for (const v of verses) {
    if (revelation !== "all" && v.r !== revelation) continue;
    if (topicId != null && !v.tp.includes(topicId)) continue;

    const termsInVerse = new Set();
    for (const tk of v.tk) {
      const id = tk[tokenIdx];
      if (id >= 0) termsInVerse.add(id);
    }

    const presentTargets = [];
    for (const tid of orderedTargets) {
      if (termsInVerse.has(tid)) presentTargets.push(tid);
    }
    if (presentTargets.length === 0) continue;

    matchedVerseSet.add(v.i);
    for (const tid of presentTargets) {
      termVerseSets.get(tid).add(v.i);
    }

    for (const tid of presentTargets) {
      for (const otherId of termsInVerse) {
        if (otherId === tid) continue;
        const otherEntry = entryById.get(otherId);
        if (!otherEntry) continue;
        if (hideUltraCommon && !targetSet.has(otherId) && otherEntry.ultra_common) {
          continue;
        }

        const a = tid < otherId ? tid : otherId;
        const b = tid < otherId ? otherId : tid;
        const edgeKey = `${a}-${b}`;
        let eSet = edgeVerseSets.get(edgeKey);
        if (!eSet) {
          eSet = new Set();
          edgeVerseSets.set(edgeKey, eSet);
        }
        eSet.add(v.i);

        if (!targetSet.has(otherId)) {
          let nSet = neighborVerseSets.get(otherId);
          if (!nSet) {
            nSet = new Set();
            neighborVerseSets.set(otherId, nSet);
          }
          nSet.add(v.i);
        }
      }
    }
  }

  // Rank neighbors by shared verse count with target set, tie-breaking by overall frequency
  const rankedNeighbors = Array.from(neighborVerseSets.entries())
    .sort((a, b) => {
      const diff = b[1].size - a[1].size;
      if (diff !== 0) return diff;
      return (entryById.get(b[0])?.count || 0) - (entryById.get(a[0])?.count || 0);
    })
    .slice(0, topN)
    .map(([id]) => id);

  const keepSet = new Set([...orderedTargets, ...rankedNeighbors]);
  const nodes = [];

  for (const id of keepSet) {
    const entry = entryById.get(id);
    const isTarget = targetSet.has(id);
    const vSet = isTarget ? termVerseSets.get(id) : neighborVerseSets.get(id);
    const vIds = vSet ? Array.from(vSet).sort((a, b) => a - b) : [];
    nodes.push({
      id: entry.id,
      bw: entry.bw,
      ar: entry.ar,
      latin: entry.latin,
      count: entry.count,
      verseCount: entry.verse_count,
      filteredVerseCount: vIds.length,
      meccan: entry.meccan,
      medinan: entry.medinan,
      ultraCommon: entry.ultra_common,
      forms: entry.forms || [],
      isTarget,
      targetIndex: isTarget ? orderedTargets.indexOf(id) : -1,
      verseIds: vIds,
    });
  }

  const edges = [];
  for (const [edgeKey, vSet] of edgeVerseSets.entries()) {
    const [aStr, bStr] = edgeKey.split("-");
    const source = Number(aStr);
    const target = Number(bStr);
    if (!keepSet.has(source) || !keepSet.has(target)) continue;
    const verseIds = Array.from(vSet).sort((a, b) => a - b);
    edges.push({
      key: edgeKey,
      source,
      target,
      weight: verseIds.length,
      verseIds,
      isTargetPair: targetSet.has(source) && targetSet.has(target),
    });
  }
  edges.sort((a, b) => b.weight - a.weight || a.key.localeCompare(b.key));

  const matchedVerseIds = Array.from(matchedVerseSet).sort((a, b) => a - b);
  return { nodes, edges, matchedVerseIds };
}

export function compareTerms(verses, lexicon, opts) {
  const { idA, idB, mode = "root" } = opts;
  const { rootById, lemmaById } = getLexiconIndex(lexicon);
  const entryById = mode === "lemma" ? lemmaById : rootById;
  const tokenIdx = mode === "lemma" ? 2 : 1;

  const entryA = entryById.get(idA);
  const entryB = entryById.get(idB);
  if (!entryA || !entryB) {
    throw new Error(`Invalid term id(s): ${idA}, ${idB}`);
  }

  const verseIdsA = [];
  const verseIdsB = [];
  const sharedVerseIds = [];
  const surahCountsA = new Array(114).fill(0);
  const surahCountsB = new Array(114).fill(0);
  let tokenCountA = 0;
  let tokenCountB = 0;
  let meccanA = 0;
  let medinanA = 0;
  let meccanB = 0;
  let medinanB = 0;

  for (const v of verses) {
    let hitA = 0;
    let hitB = 0;
    for (const tk of v.tk) {
      if (tk[tokenIdx] === idA) hitA++;
      if (tk[tokenIdx] === idB) hitB++;
    }
    if (hitA > 0) {
      tokenCountA += hitA;
      verseIdsA.push(v.i);
      surahCountsA[v.s - 1]++;
      if (v.r === "M") meccanA++;
      else medinanA++;
    }
    if (hitB > 0) {
      tokenCountB += hitB;
      verseIdsB.push(v.i);
      surahCountsB[v.s - 1]++;
      if (v.r === "M") meccanB++;
      else medinanB++;
    }
    if (hitA > 0 && hitB > 0) {
      sharedVerseIds.push(v.i);
    }
  }

  return {
    termA: {
      entry: entryA,
      tokenCount: tokenCountA,
      verseIds: verseIdsA,
      meccanVerses: meccanA,
      medinanVerses: medinanA,
    },
    termB: {
      entry: entryB,
      tokenCount: tokenCountB,
      verseIds: verseIdsB,
      meccanVerses: meccanB,
      medinanVerses: medinanB,
    },
    sharedVerseIds,
    surahCountsA,
    surahCountsB,
  };
}

export function searchVerses(verses, lexicon, opts = {}) {
  const {
    query = "",
    rootId = null,
    lemmaId = null,
    revelation = "all",
    juz = null,
    surah = null,
    topicId = null,
    lang = "id",
  } = opts;

  const { rootByNormAr, rootByLatin } = getLexiconIndex(lexicon);
  const rawQuery = (query || "").trim();
  const isArabicQuery = HAS_ARABIC_RE.test(rawQuery);
  const qNormAr = isArabicQuery ? normalizeArabic(rawQuery) : "";
  const qLow = rawQuery.toLowerCase();

  let matchedRoot = null;
  if (rootId == null && lemmaId == null && rawQuery) {
    if (isArabicQuery && !qNormAr.includes(" ")) {
      matchedRoot = rootByNormAr.get(qNormAr) || null;
    } else if (!isArabicQuery && !qLow.includes(" ")) {
      matchedRoot = rootByLatin.get(qLow) || null;
    }
  }

  const verseIds = [];
  const matchSpansByVerse = new Map();

  for (const v of verses) {
    if (revelation !== "all" && v.r !== revelation) continue;
    if (juz != null && v.j !== juz) continue;
    if (surah != null && v.s !== surah) continue;
    if (topicId != null && !v.tp.includes(topicId)) continue;

    if (rootId != null) {
      const spans = new Set();
      for (const tk of v.tk) {
        if (tk[1] === rootId) {
          for (const wi of tk[0]) spans.add(wi);
        }
      }
      if (spans.size > 0) {
        verseIds.push(v.i);
        matchSpansByVerse.set(v.i, Array.from(spans).sort((a, b) => a - b));
      }
      continue;
    }

    if (lemmaId != null) {
      const spans = new Set();
      for (const tk of v.tk) {
        if (tk[2] === lemmaId) {
          for (const wi of tk[0]) spans.add(wi);
        }
      }
      if (spans.size > 0) {
        verseIds.push(v.i);
        matchSpansByVerse.set(v.i, Array.from(spans).sort((a, b) => a - b));
      }
      continue;
    }

    if (!rawQuery) {
      verseIds.push(v.i);
      continue;
    }

    if (isArabicQuery) {
      const spans = new Set();
      if (matchedRoot) {
        for (const tk of v.tk) {
          if (tk[1] === matchedRoot.id) {
            for (const wi of tk[0]) spans.add(wi);
          }
        }
      }
      const awp = v.awp || v.aw.map((w) => normalizeArabic(w));
      if (qNormAr.includes(" ")) {
        const qWords = qNormAr.split(" ");
        // Flatten compound Imla'i slots (e.g. 'يا ايها' at Uthmani index 0) preserving Uthmani indices
        const flat = [];
        for (let wi = 0; wi < awp.length; wi++) {
          for (const part of awp[wi].split(" ")) {
            if (part) flat.push({ w: part, wi });
          }
        }
        for (let idx = 0; idx <= flat.length - qWords.length; idx++) {
          let ok = true;
          for (let k = 0; k < qWords.length; k++) {
            const candidate = flat[idx + k].w;
            const target = qWords[k];
            const mid = k > 0 && k < qWords.length - 1;
            if (mid ? candidate !== target : !candidate.includes(target)) {
              ok = false;
              break;
            }
          }
          if (ok) {
            for (let k = 0; k < qWords.length; k++) spans.add(flat[idx + k].wi);
          }
        }
        if (spans.size > 0 || v.ap.includes(qNormAr)) {
          verseIds.push(v.i);
          if (spans.size > 0) {
            matchSpansByVerse.set(v.i, Array.from(spans).sort((a, b) => a - b));
          }
        }
      } else {
        for (let wi = 0; wi < awp.length; wi++) {
          if (awp[wi].includes(qNormAr) || normalizeArabic(v.aw[wi]).includes(qNormAr)) {
            spans.add(wi);
          }
        }
        if (spans.size > 0 || v.ap.includes(qNormAr)) {
          verseIds.push(v.i);
          if (spans.size > 0) {
            matchSpansByVerse.set(v.i, Array.from(spans).sort((a, b) => a - b));
          }
        }
      }
    } else {
      const idTerms = lang === "en" ? [qLow] : expandIndonesianTerms(rawQuery);
      const textLow = getVerseText(v, lang).toLowerCase();
      const idHit = idTerms.some((t) => textLow.includes(t));
      const spans = new Set();
      if (matchedRoot) {
        for (const tk of v.tk) {
          if (tk[1] === matchedRoot.id) {
            for (const wi of tk[0]) spans.add(wi);
          }
        }
      }
      if (idHit || spans.size > 0) {
        verseIds.push(v.i);
        if (spans.size > 0) {
          matchSpansByVerse.set(v.i, Array.from(spans).sort((a, b) => a - b));
        }
      }
    }
  }

  const matchedIndonesianTerms =
    !isArabicQuery && rawQuery ? (lang === "en" ? [qLow] : expandIndonesianTerms(rawQuery)) : [];
  return { verseIds, matchSpansByVerse, matchedRoot, matchedIndonesianTerms };
}

export function buildConcordance(verse, highlightIndices, windowWords = 4) {
  if (!verse || !highlightIndices || highlightIndices.length === 0) return [];
  const sorted = Array.from(new Set(highlightIndices))
    .filter((idx) => idx >= 0 && idx < verse.aw.length)
    .sort((a, b) => a - b);
  if (sorted.length === 0) return [];

  // Group contiguous word indices (e.g. [2, 3] for QS 37:130) into single spans
  const spans = [];
  let start = sorted[0];
  let end = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      spans.push([start, end]);
      start = sorted[i];
      end = sorted[i];
    }
  }
  spans.push([start, end]);

  return spans.map(([s, e]) => ({
    before: verse.aw.slice(Math.max(0, s - windowWords), s).join(" "),
    match: verse.aw.slice(s, e + 1).join(" "),
    after: verse.aw.slice(e + 1, e + 1 + windowWords).join(" "),
  }));
}

export function buildSurahDistribution(verses, verseIds, surahsMeta) {
  const counts = new Array(114).fill(0);
  const idSet = new Set(verseIds);
  for (const v of verses) {
    if (idSet.has(v.i)) {
      counts[v.s - 1]++;
    }
  }
  return surahsMeta.map((s) => ({
    surah: s.no,
    name: s.name_roman,
    nameAr: s.name_ar,
    revelation: s.revelation,
    totalAyah: s.total_ayah,
    count: counts[s.no - 1],
  }));
}
