"""Quran.com word-by-word (WBW) fetcher and per-verse translation span aligner."""

from __future__ import annotations

import json
import re
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

_ARABIC_MARKS_RE = re.compile(r"[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]")
_ALIF_RE = re.compile(r"[أإآٱ]")


def _normalize_arabic(text: str) -> str:
    cleaned = _ARABIC_MARKS_RE.sub("", text)
    cleaned = _ALIF_RE.sub("ا", cleaned)
    cleaned = cleaned.replace("ة", "ه").replace("ى", "ي")
    return " ".join(cleaned.split())

QURANCOM_API_BASE = "https://api.quran.com/api/v4"
WBW_ID_FILENAME = "qurancom-wbw-id.json"
WBW_EN_FILENAME = "qurancom-wbw-en.json"

_TOKEN_RE = re.compile(r"[A-Za-zÀ-ÿ0-9]+(?:['’-][A-Za-zÀ-ÿ0-9]+)*")
_PAREN_RE = re.compile(r"\(([^)]*)\)")

ID_STOPWORDS = frozenset(
    {
        "dan", "yang", "di", "ke", "dari", "pada", "dalam", "untuk", "dengan", "akan",
        "itu", "ini", "adalah", "tidak", "mereka", "kami", "kamu", "dia", "ia", "aku",
        "engkau", "kita", "orang", "orang-orang", "sesungguhnya", "sungguh", "maka",
        "atau", "jika", "apabila", "ketika", "karena", "bahwa", "agar", "supaya",
        "tetapi", "namun", "juga", "telah", "sedang", "sudah", "belum", "bukan", "tiada",
        "jangan", "kepada", "terhadap", "atas", "antara", "oleh", "sebagai", "seperti",
        "bagi", "hingga", "sampai", "saja", "pun", "lah", "kah", "nya", "mu", "ku",
        "wahai", "hai", "lalu", "kemudian", "bahkan", "padahal", "sedangkan", "kecuali",
        "melainkan", "serta", "dapat", "bisa", "harus", "hal", "ada", "jadi", "menjadi",
        "secara", "lagi", "pula", "sangat", "amat", "lebih", "paling", "tiap", "setiap",
        "segala", "semua", "seluruh", "suatu", "satu", "itu", "ini", "tersebut", "nya",
        "yaitu", "yakni", "ialah", "demi", "wahai", "sesuatu", "apa", "siapa", "mana",
        "bagaimana", "mengapa", "kenapa", "bila", "kalau", "seandainya", "meskipun",
        "walaupun", "sebab", "tentang", "tentulah", "pastilah", "benar-benar",
    }
)

EN_STOPWORDS = frozenset(
    {
        "the", "and", "of", "to", "in", "a", "an", "that", "is", "are", "was", "were",
        "be", "been", "being", "for", "with", "on", "at", "by", "from", "as", "into",
        "about", "it", "its", "they", "them", "their", "we", "us", "our", "you", "your",
        "he", "him", "his", "she", "her", "i", "me", "my", "this", "these", "those",
        "who", "whom", "whose", "which", "what", "when", "where", "why", "how", "not",
        "no", "nor", "but", "or", "if", "then", "so", "than", "too", "very", "just",
        "will", "would", "shall", "should", "may", "might", "can", "could", "must",
        "do", "does", "did", "have", "has", "had", "indeed", "surely", "verily", "truly",
        "o", "oh", "upon", "over", "under", "between", "through", "before", "after",
        "all", "any", "each", "every", "some", "such", "only", "also", "even", "ever",
        "never", "there", "here", "out", "up", "down", "away", "back", "off", "one",
        "ones", "people", "those", "him", "her", "themselves", "yourselves", "ourselves",
    }
)

# Common spelling variants between Quran.com Indonesian WBW and Kemenag RI (Tanzil)
_ID_SPELLING_MAP: dict[str, str] = {
    "sholat": "shalat",
    "salat": "shalat",
    "shalah": "shalat",
    "sembahyang": "shalat",
    "syetan": "syaitan",
    "setan": "syaitan",
    "syaithan": "syaitan",
    "setan-setan": "syaitan",
    "syaitan-syaitan": "syaitan",
    "qur'an": "quran",
    "alquran": "quran",
    "al-qur'an": "quran",
    "al-quran": "quran",
    "dzalim": "zalim",
    "zhalim": "zalim",
    "dhalim": "zalim",
    "taubat": "tobat",
    "bertaubat": "bertobat",
    "do'a": "doa",
    "berdo'a": "berdoa",
    "mu'min": "mukmin",
    "mu'minin": "mukmin",
    "ka'bah": "kabah",
    "ni'mat": "nikmat",
    "la'nat": "laknat",
    "ma'ruf": "makruf",
    "syafa'at": "syafaat",
    "mu'jizat": "mukjizat",
    "taqwa": "takwa",
    "bertaqwa": "bertakwa",
    "qiyamat": "kiamat",
    "shadaqah": "sedekah",
    "sholeh": "saleh",
    "shalih": "saleh",
    "shabar": "sabar",
    "rizki": "rezeki",
    "rizqi": "rezeki",
    "akherat": "akhirat",
    "fir'aun": "firaun",
    "ya'qub": "yakub",
    "isma'il": "ismail",
    "syu'aib": "syuaib",
    "dawud": "daud",
    "nashrani": "nasrani",
    "ghaib": "gaib",
    "maghfirah": "ampun",
    "khusyu": "khusyuk",
    "khusyu'": "khusyuk",
    "ruku'": "rukuk",
    "shiddiq": "siddiq",
    "haq": "hak",
    "bathil": "batil",
    "munafiq": "munafik",
    "fasiq": "fasik",
    "siksa": "azab",
    "siksaan": "azab",
    "adzab": "azab",
    "dosa-dosa": "dosa",
    "ayat-ayat": "ayat",
    "tanda-tanda": "tanda",
    "nikmat-nikmat": "nikmat",
    "rasul-rasul": "rasul",
    "nabi-nabi": "nabi",
    "langit-langit": "langit",
}

# Small, high-precision synonym groups (stemmed) for frequent Kemenag vs WBW lexical choices
_ID_SYNONYM_GROUPS: tuple[frozenset[str], ...] = (
    frozenset({"azab", "siksa"}),
    frozenset({"tuhan", "rabb", "pelihara"}),
    frozenset({"pengasih", "pemurah"}),
    frozenset({"petunjuk", "hidayah", "tunjuk"}),
    frozenset({"firman", "kata", "ucap", "sabda"}),
    frozenset({"ampun", "maaf"}),
    frozenset({"tobat", "kembali"}),
    frozenset({"zalim", "aniaya"}),
    frozenset({"surga", "jannah", "taman"}),
    frozenset({"neraka", "jahanam", "api"}),
    frozenset({"hati", "kalbu", "dada"}),
    frozenset({"jiwa", "diri", "nyawa"}),
    frozenset({"rezeki", "karunia", "anugerah", "nikmat"}),
    frozenset({"dusta", "bohong"}),
    frozenset({"kebenaran", "benar", "hak"}),
    frozenset({"paling", "tolak", "enggan"}),
    frozenset({"ingat", "zikir", "sebut"}),
    frozenset({"kuasa", "raja", "milik"}),
    frozenset({"cipta", "jadi", "buat"}),
    frozenset({"hukum", "putus", "adil"}),
    frozenset({"kafir", "ingkar"}),
    frozenset({"iman", "percaya", "mukmin"}),
    frozenset({"takwa", "takut"}),
    frozenset({"sembah", "ibadah", "abdi"}),
    frozenset({"tolong", "bantu"}),
    frozenset({"datang", "tiba"}),
    frozenset({"lihat", "pandang", "saksi"}),
    frozenset({"dengar", "simak"}),
    frozenset({"tahu", "kenal", "ilmu"}),
    frozenset({"mati", "wafat", "ajal"}),
    frozenset({"hidup", "nyawa"}),
    frozenset({"perang", "bunuh", "jihad"}),
    frozenset({"harta", "kaya"}),
    frozenset({"miskin", "fakir"}),
    frozenset({"jahat", "buruk", "jelek"}),
    frozenset({"baik", "saleh", "kebajikan"}),
)

_EN_SYNONYM_GROUPS: tuple[frozenset[str], ...] = (
    frozenset({"lord", "master", "sustainer"}),
    frozenset({"merciful", "mercy", "compassion", "gracious"}),
    frozenset({"punish", "torment", "chastis"}),
    frozenset({"guid", "direct", "lead"}),
    frozenset({"say", "said", "speak", "spoke", "tell", "told", "declar"}),
    frozenset({"forgiv", "pardon"}),
    frozenset({"repent", "turn", "return"}),
    frozenset({"wrongdo", "oppress", "unjust", "wicked"}),
    frozenset({"paradis", "garden", "heaven"}),
    frozenset({"hell", "fire", "blaze"}),
    frozenset({"heart", "chest", "breast"}),
    frozenset({"soul", "self", "selves"}),
    frozenset({"provis", "sustain", "bounti", "favor", "favour", "bless"}),
    frozenset({"lie", "deni", "reject", "fals"}),
    frozenset({"truth", "true", "right"}),
    frozenset({"believ", "faith"}),
    frozenset({"disbeliev", "reject", "unbeliev"}),
    frozenset({"patient", "patienc", "persever", "steadfast"}),
    frozenset({"grate", "thank", "gratitud"}),
    frozenset({"worship", "serv"}),
    frozenset({"know", "knew", "knowledg", "awar"}),
    frozenset({"see", "saw", "seen", "watch", "behold"}),
    frozenset({"hear", "heard", "listen"}),
    frozenset({"creat", "make", "made"}),
    frozenset({"help", "aid", "assist", "support"}),
)


def _build_synonym_index(groups: tuple[frozenset[str], ...]) -> dict[str, frozenset[str]]:
    idx: dict[str, set[str]] = {}
    for g in groups:
        for w in g:
            idx.setdefault(w, set()).update(g)
    return {k: frozenset(v) for k, v in idx.items()}


_ID_SYNONYM_IDX = _build_synonym_index(_ID_SYNONYM_GROUPS)
_EN_SYNONYM_IDX = _build_synonym_index(_EN_SYNONYM_GROUPS)


def _skeleton(word: str) -> str:
    return (
        _normalize_arabic(word)
        .replace("ا", "")
        .replace("ء", "")
        .replace("ئ", "")
        .replace("ؤ", "")
        .replace("و", "")
        .replace("ي", "")
    )


def stem_id(word: str) -> str:
    """Lightweight Indonesian stemmer tuned for Kemenag RI <-> Quran.com WBW alignment."""
    w = word.lower().strip("'-’")
    if not w:
        return ""
    if w in _ID_SPELLING_MAP:
        w = _ID_SPELLING_MAP[w]
    # Handle reduplicated words like "orang-orang" -> "orang"
    if "-" in w:
        parts = [p for p in w.split("-") if p]
        if len(parts) == 2 and parts[0] == parts[1]:
            w = parts[0]
        elif parts:
            w = parts[-1]
    if w in _ID_SPELLING_MAP:
        w = _ID_SPELLING_MAP[w]

    s = w
    # Strip possessive / emphatic clitics
    if len(s) > 4:
        s = re.sub(r"(?:nya|mu|ku|lah|kah|pun)$", "", s)
    # Strip derivational prefixes (up to 2 passes for forms like "diper-", "berke-", "memper-")
    for _ in range(2):
        if len(s) <= 5:
            break
        if s.startswith(("memper", "diper", "keber", "keter", "seber")):
            cand = s[6:] if s.startswith("memper") else s[5:]
            if len(cand) >= 3:
                s = cand
                continue
        m = re.match(r"^(?:meng|meny|men|mem|ber|ter|peng|peny|pen|pem|per|ke|di|se|me|pe)(.+)$", s)
        if m and len(m.group(1)) >= 3:
            s = m.group(1)
        else:
            break
    # Strip suffixes
    if len(s) > 5 and not s.endswith(("iman", "syaitan", "quran", "tuhan")):
        s2 = re.sub(r"(?:kan|an|i)$", "", s)
        if len(s2) >= 3:
            s = s2
    if s in _ID_SPELLING_MAP:
        s = _ID_SPELLING_MAP[s]
    return s if len(s) >= 3 else w


_EN_IRREGULAR = {
    "said": "say",
    "says": "say",
    "went": "go",
    "gone": "go",
    "came": "come",
    "knew": "know",
    "known": "know",
    "saw": "see",
    "seen": "see",
    "gave": "give",
    "given": "give",
    "made": "make",
    "took": "take",
    "taken": "take",
    "told": "tell",
    "sent": "send",
    "forgave": "forgiv",
    "forgiven": "forgiv",
    "heard": "hear",
    "brought": "bring",
    "thought": "think",
    "found": "find",
    "stood": "stand",
    "kept": "keep",
    "held": "hold",
    "wrote": "write",
    "written": "write",
    "spoke": "speak",
    "spoken": "speak",
    "broke": "break",
    "broken": "break",
    "chose": "choos",
    "chosen": "choos",
    "died": "die",
    "dead": "die",
    "death": "die",
    "children": "child",
    "men": "man",
    "women": "woman",
}


def stem_en(word: str) -> str:
    """Lightweight English stemmer for Clear Quran <-> Quran.com WBW alignment."""
    w = word.lower().strip("'-’")
    if not w:
        return ""
    if "-" in w:
        parts = [p for p in w.split("-") if p]
        if parts:
            w = parts[-1]
    if w in _EN_IRREGULAR:
        return _EN_IRREGULAR[w]
    s = w
    if s.endswith("'s") or s.endswith("’s"):
        s = s[:-2]
    for suf in ("ation", "ition", "ment", "ness", "ious", "eous", "ible", "able", "ence", "ance", "less", "ful", "ing", "ied", "ies", "est", "ive", "ous", "ity", "ers", "ed", "es", "ly", "er", "al"):
        if len(s) > len(suf) + 2 and s.endswith(suf):
            s = s[: -len(suf)]
            break
    if len(s) > 3 and s.endswith("s") and not s.endswith("ss"):
        s = s[:-1]
    if len(s) > 3 and s.endswith("e") and not s.endswith(("ee", "ie")):
        s = s[:-1]
    return s if len(s) >= 3 else w


def align_wbw_to_uthmani(
    wbw_entries: list[tuple[str, str]], ar_words: list[str]
) -> list[str]:
    """Align Quran.com WBW `(ar_text, gloss)` list to Uthmani `ar_words` indices (1:1, 2:1, 1:2)."""
    n, m = len(wbw_entries), len(ar_words)
    if n == 0 or m == 0:
        return [""] * m
    if n == m:
        return [g for _, g in wbw_entries]

    wn = [_normalize_arabic(ar) for ar, _ in wbw_entries]
    un = [_normalize_arabic(ar) for ar in ar_words]
    wk = [_skeleton(ar) for ar, _ in wbw_entries]
    uk = [_skeleton(ar) for ar in ar_words]

    inf = 10**9
    dp = [[inf] * (m + 1) for _ in range(n + 1)]
    back: list[list[tuple[int, int] | None]] = [[None] * (m + 1) for _ in range(n + 1)]
    dp[0][0] = 0

    for i in range(n + 1):
        for j in range(m + 1):
            cur = dp[i][j]
            if cur >= inf:
                continue
            if i < n and j < m:
                cost = 0 if wn[i] == un[j] else (1 if wk[i] == uk[j] else 5)
                if cur + cost < dp[i + 1][j + 1]:
                    dp[i + 1][j + 1] = cur + cost
                    back[i + 1][j + 1] = (i, j)
            if i + 2 <= n and j < m:
                cost = 1 if (wk[i] + wk[i + 1]) == uk[j] else 7
                if cur + cost < dp[i + 2][j + 1]:
                    dp[i + 2][j + 1] = cur + cost
                    back[i + 2][j + 1] = (i, j)
            if i < n and j + 2 <= m:
                cost = 1 if wk[i] == (uk[j] + uk[j + 1]) else 7
                if cur + cost < dp[i + 1][j + 2]:
                    dp[i + 1][j + 2] = cur + cost
                    back[i + 1][j + 2] = (i, j)

    if dp[n][m] >= inf:
        # Proportional fallback (should never happen for valid Quran verses)
        return [wbw_entries[min(n - 1, int(j * n / m))][1] for j in range(m)]

    out = [""] * m
    i, j = n, m
    while i > 0 or j > 0:
        prev = back[i][j]
        assert prev is not None
        pi, pj = prev
        glosses = [wbw_entries[k][1].strip() for k in range(pi, i) if wbw_entries[k][1].strip()]
        joined = " ".join(glosses)
        for jj in range(pj, j):
            out[jj] = joined
        i, j = pi, pj
    return out


def _stem_match_score(
    g_raw: str, g_stem: str, t_raw: str, t_stem: str, lang: str
) -> float:
    """Return lexical similarity score in [0, 1] between a gloss token and translation token."""
    if g_raw == t_raw:
        return 1.0
    if g_stem and t_stem and g_stem == t_stem:
        return 0.90

    # Indonesian nasalization & root-in-affix matching (e.g. "kuasa" vs "menguasai", "tolong" vs "penolong")
    if lang == "id":
        # Check prefix-dropped nasalized stems: p/t/k/s -> m/n/ng/ny
        if len(g_stem) >= 4 and len(t_stem) >= 4:
            if g_stem[1:] == t_stem[1:] and (
                (g_stem[0] in "pkts" and t_stem[0] in "mn")
                or (t_stem[0] in "pkts" and g_stem[0] in "mn")
            ):
                return 0.84
            # Substring root match when one stem is still slightly affixed (min 4 chars)
            shorter, longer = (g_stem, t_stem) if len(g_stem) <= len(t_stem) else (t_stem, g_stem)
            if len(shorter) >= 4 and shorter in longer and len(longer) - len(shorter) <= 4:
                return 0.80
        syn = _ID_SYNONYM_IDX.get(g_stem)
        if syn and (t_stem in syn or t_raw in syn):
            return 0.68
    else:
        if len(g_stem) >= 4 and len(t_stem) >= 4:
            if g_stem.startswith(t_stem) or t_stem.startswith(g_stem):
                if abs(len(g_stem) - len(t_stem)) <= 3:
                    return 0.82
        syn = _EN_SYNONYM_IDX.get(g_stem)
        if syn and (t_stem in syn or t_raw in syn):
            return 0.68

    return 0.0


def _extract_gloss_terms(gloss: str, lang: str) -> list[tuple[str, str, bool]]:
    """Return list of (lower, stem, is_content) for a WBW gloss string."""
    if not gloss:
        return []
    stopwords = EN_STOPWORDS if lang == "en" else ID_STOPWORDS
    stem_fn = stem_en if lang == "en" else stem_id
    # Remove parenthetical helper words first, keep them only if nothing else remains
    cleaned = gloss.replace("[", "").replace("]", "")
    no_paren = _PAREN_RE.sub(" ", cleaned).strip()
    source = no_paren if _TOKEN_RE.search(no_paren) else cleaned

    terms: list[tuple[str, str, bool]] = []
    for m in _TOKEN_RE.finditer(source):
        raw = m.group(0).lower()
        if len(raw) < 2:
            continue
        if lang == "id" and raw in _ID_SPELLING_MAP:
            raw = _ID_SPELLING_MAP[raw]
        st = stem_fn(raw)
        is_content = raw not in stopwords and st not in stopwords
        terms.append((raw, st, is_content))
    return terms


def align_glosses_to_translation(
    glosses: list[str],
    translation: str,
    lang: str = "id",
    content_mask: list[bool] | None = None,
) -> list[list[int] | None]:
    """Align per-word WBW glosses to character spans `[start, end]` in `translation`.

    Returns a list of length `len(glosses)` where each element is `[start_char, end_char]`
    or `None` when no confident match exists (preferring precision over false positives).
    """
    n_words = len(glosses)
    if n_words == 0 or not translation:
        return [None] * n_words

    stopwords = EN_STOPWORDS if lang == "en" else ID_STOPWORDS
    stem_fn = stem_en if lang == "en" else stem_id

    # Tokenize translation into indexed tokens with character offsets
    tr_tokens: list[tuple[str, str, int, int, bool]] = []
    for m in _TOKEN_RE.finditer(translation):
        raw = m.group(0).lower()
        norm = _ID_SPELLING_MAP.get(raw, raw) if lang == "id" else raw
        st = stem_fn(norm)
        is_stop = norm in stopwords or st in stopwords
        tr_tokens.append((norm, st, m.start(), m.end(), is_stop))

    n_tr = len(tr_tokens)
    if n_tr == 0:
        return [None] * n_words

    # Collect candidate matches (score, word_idx, tr_start_idx, tr_end_idx)
    candidates: list[tuple[float, int, int, int]] = []

    for w_idx, gloss in enumerate(glosses):
        if content_mask is not None and not content_mask[w_idx]:
            continue
        terms = _extract_gloss_terms(gloss, lang)
        content_terms = [(r, s) for r, s, is_c in terms if is_c]
        if not content_terms:
            continue

        pos_ar = w_idx / max(1, n_words - 1)

        # For each content term in the gloss, find matching translation token indices
        term_hits: list[list[tuple[int, float]]] = []
        for g_raw, g_stem in content_terms:
            hits: list[tuple[int, float]] = []
            for t_idx, (t_raw, t_stem, _, _, t_stop) in enumerate(tr_tokens):
                if t_stop and g_raw != t_raw:
                    continue
                sc = _stem_match_score(g_raw, g_stem, t_raw, t_stem, lang)
                if sc >= 0.65:
                    hits.append((t_idx, sc))
            term_hits.append(hits)

        # Build candidate contiguous spans in translation
        if len(content_terms) == 1:
            for t_idx, sc in term_hits[0]:
                pos_tr = t_idx / max(1, n_tr - 1)
                final = sc - 0.30 * abs(pos_ar - pos_tr)
                if final >= 0.45:
                    candidates.append((final, w_idx, t_idx, t_idx))
        else:
            # Try multi-word phrase spans first (tokens within a small window)
            matched_groups = [h for h in term_hits if h]
            if not matched_groups:
                continue
            # Single-token fallback candidates from each matched content term
            for hits in matched_groups:
                for t_idx, sc in hits:
                    pos_tr = t_idx / max(1, n_tr - 1)
                    # Slightly lower bonus than full phrase match
                    final = sc * 0.92 - 0.30 * abs(pos_ar - pos_tr)
                    if final >= 0.45:
                        candidates.append((final, w_idx, t_idx, t_idx))

            # Phrase candidates: anchor on each hit of first matched group and extend greedily
            if len(matched_groups) >= 2:
                for t0, sc0 in matched_groups[0]:
                    span_lo, span_hi = t0, t0
                    total_sc = sc0
                    matched_count = 1
                    for other_hits in matched_groups[1:]:
                        best_other = None
                        for t1, sc1 in other_hits:
                            dist = min(abs(t1 - span_lo), abs(t1 - span_hi))
                            if dist <= 3 and t1 != span_lo and t1 != span_hi:
                                if best_other is None or (sc1 - 0.05 * dist) > (best_other[1] - 0.05 * best_other[2]):
                                    best_other = (t1, sc1, dist)
                        if best_other is not None:
                            t1, sc1, _ = best_other
                            span_lo = min(span_lo, t1)
                            span_hi = max(span_hi, t1)
                            total_sc += sc1
                            matched_count += 1
                    if matched_count >= 2 and (span_hi - span_lo) <= 5:
                        avg_sc = total_sc / matched_count
                        coverage_bonus = 0.14 * (matched_count / len(content_terms))
                        mid_tr = (span_lo + span_hi) / 2.0 / max(1, n_tr - 1)
                        final = avg_sc + coverage_bonus - 0.30 * abs(pos_ar - mid_tr)
                        if final >= 0.55:
                            candidates.append((final, w_idx, span_lo, span_hi))

    # Greedy 1-to-1 assignment by descending confidence score
    candidates.sort(key=lambda x: (-x[0], x[1], x[2]))
    assigned: list[list[int] | None] = [None] * n_words
    used_tr: set[int] = set()

    for score, w_idx, lo, hi in candidates:
        if assigned[w_idx] is not None:
            continue
        # Ensure none of the content tokens in [lo..hi] are already claimed by another Arabic word
        overlap = any(
            t_i in used_tr and not tr_tokens[t_i][4]
            for t_i in range(lo, hi + 1)
        )
        if overlap:
            continue
        # Expand left to include "orang-orang yang" if gloss explicitly starts with "orang-orang"
        if lang == "id" and glosses[w_idx].lower().startswith("orang-orang") and lo >= 2:
            if (
                tr_tokens[lo - 1][0] == "yang"
                and tr_tokens[lo - 2][0] in ("orang-orang", "orang")
                and (lo - 2) not in used_tr
            ):
                lo = lo - 2
        # Expand left to include "maha" if gloss explicitly mentions "maha"
        if lang == "id" and "maha" in glosses[w_idx].lower() and lo >= 1:
            if tr_tokens[lo - 1][0] == "maha" and (lo - 1) not in used_tr:
                lo = lo - 1

        for t_i in range(lo, hi + 1):
            used_tr.add(t_i)
        assigned[w_idx] = [tr_tokens[lo][2], tr_tokens[hi][3]]

    return assigned


def _fetch_chapter_wbw(chapter: int, lang: str) -> dict[str, list[list[str]]]:
    """Fetch all verses' word-by-word translations for a single surah from Quran.com API v4."""
    result: dict[str, list[list[str]]] = {}
    page = 1
    while True:
        url = (
            f"{QURANCOM_API_BASE}/verses/by_chapter/{chapter}"
            f"?words=true&language={lang}&per_page=50&page={page}&word_fields=text_uthmani"
        )
        payload = None
        for attempt in range(4):
            try:
                req = urllib.request.Request(
                    url, headers={"User-Agent": "quran-explorer-build/1.0"}
                )
                with urllib.request.urlopen(req, timeout=30) as resp:
                    payload = json.loads(resp.read().decode("utf-8"))
                break
            except Exception:
                if attempt == 3:
                    raise
                time.sleep(0.8 * (attempt + 1))
        assert payload is not None
        for v in payload.get("verses", []):
            vkey = v["verse_key"]
            words_out: list[list[str]] = []
            for w in v.get("words", []):
                if w.get("char_type_name") != "word":
                    continue
                ar_tok = (w.get("text_uthmani") or w.get("text") or "").strip()
                tr_tok = ((w.get("translation") or {}).get("text") or "").strip()
                words_out.append([ar_tok, tr_tok])
            result[vkey] = words_out
        pagination = payload.get("pagination") or {}
        if page >= int(pagination.get("total_pages") or 1):
            break
        page += 1
    return result


def ensure_wbw_data(
    raw_dir: Path, lang: str = "id", allow_download: bool = True
) -> dict[str, list[tuple[str, str]]] | None:
    """Load cached Quran.com WBW data for `lang`, fetching all 114 surahs if missing."""
    filename = WBW_ID_FILENAME if lang == "id" else WBW_EN_FILENAME
    dest = raw_dir / filename
    if dest.exists():
        raw = json.loads(dest.read_text(encoding="utf-8"))
        if len(raw) == 6236:
            return {k: [(a, g) for a, g in v] for k, v in raw.items()}

    if not allow_download:
        return None

    dest.parent.mkdir(parents=True, exist_ok=True)
    merged: dict[str, list[list[str]]] = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = {pool.submit(_fetch_chapter_wbw, ch, lang): ch for ch in range(1, 115)}
        for fut in as_completed(futures):
            merged.update(fut.result())

    if len(merged) != 6236:
        raise RuntimeError(
            f"Expected 6236 WBW verses for lang={lang}, got {len(merged)}"
        )

    part = dest.with_name(dest.name + ".part")
    part.write_text(
        json.dumps(merged, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    part.replace(dest)
    return {k: [(a, g) for a, g in v] for k, v in merged.items()}
