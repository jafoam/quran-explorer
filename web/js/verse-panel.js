/**
 * Reusable auditable verse card renderer with exact Uthmani word-index highlighting.
 */

import { getLang, localizeReason, localizeTopicName, t } from "./i18n.js";

const ARABIC_LETTER_RE = /[\u0621-\u064A\u0671]/;
const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicDigits(num) {
  return String(num).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]);
}

export function buildVerseCheckLinks(surah, ayah) {
  return [
    {
      id: "kemenag",
      label: "Kemenag RI",
      url: `https://quran.kemenag.go.id/quran/per-ayat/surah/${surah}?from=${ayah}&to=${ayah}`,
    },
    {
      id: "qac",
      label: "Corpus QAC",
      url: `https://corpus.quran.com/wordbyword.jsp?chapter=${surah}&verse=${ayah}`,
    },
    {
      id: "qurancom",
      label: "Quran.com",
      url: `https://quran.com/${surah}/${ayah}`,
    },
    {
      id: "tanzil",
      label: "Tanzil",
      url: `https://tanzil.net/#${surah}:${ayah}`,
    },
  ];
}

export function buildRootCheckUrl(rootBw) {
  return `https://corpus.quran.com/qurandictionary.jsp?q=${encodeURIComponent(rootBw || "")}`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cleanHighlightTerms(input) {
  if (!input) return [];
  const arr = Array.isArray(input) ? input : [input];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const q = String(item || "").trim().toLowerCase();
    if (q.length >= 2 && !/[\u0600-\u06FF]/.test(q) && !seen.has(q)) {
      seen.add(q);
      out.push(q);
    }
  }
  return out.sort((a, b) => b.length - a.length);
}

export function highlightIndonesianText(text, primaryQuery, secondaryQuery = null) {
  const raw = String(text ?? "");
  const primary = cleanHighlightTerms(primaryQuery);
  const primarySet = new Set(primary);
  const secondary = cleanHighlightTerms(secondaryQuery).filter((t) => !primarySet.has(t));
  const all = [...primary, ...secondary].sort((a, b) => b.length - a.length);
  if (all.length === 0) return escapeHtml(raw);

  const escaped = all.map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // Word boundaries prevent partial mid-word matches like "hal" inside "shalat"
  const re = new RegExp(`\\b(${escaped.join("|")})\\b`, "gi");
  let out = "";
  let last = 0;
  for (const m of raw.matchAll(re)) {
    const start = m.index ?? 0;
    const matched = m[0];
    const isPrimary = primarySet.has(matched.toLowerCase());
    const cls = isPrimary ? "id-hl-primary" : "id-hl-secondary";
    out += escapeHtml(raw.slice(last, start));
    out += `<mark class="${cls}">${escapeHtml(matched)}</mark>`;
    last = start + matched.length;
  }
  out += escapeHtml(raw.slice(last));
  return out;
}

export function renderArabicWords(arText, primarySet, secondarySet) {
  const tokens = String(arText ?? "").trim().split(/\s+/);
  let wordIdx = 0;
  return tokens
    .map((tok) => {
      const safeTok = escapeHtml(tok);
      if (!ARABIC_LETTER_RE.test(tok)) {
        // Standalone Quranic waqf / sajdah / rub-el-hizb mark: render verbatim without advancing wordIdx
        return safeTok;
      }
      const idx = wordIdx++;
      const p = primarySet && primarySet.has(idx);
      const s = secondarySet && secondarySet.has(idx);
      if (p && s) return `<span class="word-tok hl-both">${safeTok}</span>`;
      if (p) return `<span class="word-tok hl-primary">${safeTok}</span>`;
      if (s) return `<span class="word-tok hl-secondary">${safeTok}</span>`;
      return safeTok;
    })
    .join(" ");
}

export function renderVerseList(containerEl, opts) {
  const {
    versesById,
    verseIds = [],
    surahsByNo,
    topicsById,
    title = "",
    subtitle = "",
    highlightMap = null,
    secondaryHighlightMap = null,
    reasonMap = null,
    textHighlight = "",
    secondaryTextHighlight = null,
    pageSize = 25,
    emptyMessage = t("emptyVerses"),
  } = opts;

  containerEl.innerHTML = "";

  if (title || subtitle) {
    const head = document.createElement("div");
    head.className = "verse-list-header";
    head.innerHTML = `
      <span class="verse-list-title">${escapeHtml(title)}</span>
      <span class="verse-list-sub">${escapeHtml(subtitle)}</span>
    `;
    containerEl.appendChild(head);
  }

  if (verseIds.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = emptyMessage;
    containerEl.appendChild(empty);
    return;
  }

  const listWrap = document.createElement("div");
  listWrap.style.display = "flex";
  listWrap.style.flexDirection = "column";
  listWrap.style.gap = "10px";
  containerEl.appendChild(listWrap);

  let rendered = 0;

  function appendNextBatch() {
    const end = Math.min(rendered + pageSize, verseIds.length);
    const frag = document.createDocumentFragment();

    for (let idx = rendered; idx < end; idx++) {
      const vid = verseIds[idx];
      const v = versesById.get(vid);
      if (!v) continue;

      const surah = surahsByNo.get(v.s);
      const isMeccan = v.r === "M";
      const primarySet = highlightMap?.get(vid) ? new Set(highlightMap.get(vid)) : null;
      const secondarySet = secondaryHighlightMap?.get(vid)
        ? new Set(secondaryHighlightMap.get(vid))
        : null;
      const reasons = reasonMap?.get(vid);

      const card = document.createElement("article");
      card.className = "verse-card";

      const topicsHtml =
        v.tp && v.tp.length > 0 && topicsById
          ? `<div class="topic-row">${v.tp
              .slice(0, 4)
              .map((tid) => `<span class="tag">${escapeHtml(localizeTopicName(topicsById.get(tid)))}</span>`)
              .join("")}</div>`
          : "";

      const reasonHtml =
        reasons && reasons.length > 0
          ? `<div class="reason-note">${escapeHtml(t("excludedPrefix"))} ${escapeHtml(reasons.map((r) => localizeReason(r)).join(" · "))}</div>`
          : "";

      const checkLinksHtml = buildVerseCheckLinks(v.s, v.a)
        .map(
          (lnk) =>
            `<a class="crosscheck-link" href="${escapeHtml(lnk.url)}" target="_blank" rel="noopener">${escapeHtml(lnk.label)} ↗</a>`
        )
        .join(`<span class="crosscheck-sep">·</span>`);

      const translationText = getLang() === "en" && v.en ? v.en : v.id;

      card.innerHTML = `
        <div class="verse-meta">
          <span class="verse-ref">QS ${v.s}:${v.a} · ${escapeHtml(surah?.name_roman || "")}</span>
          <div class="badge-group">
            <span class="tag">Juz ${v.j}</span>
            <span class="tag ${isMeccan ? "tag-meccan" : "tag-medinan"}">${escapeHtml(isMeccan ? t("meccan") : t("medinan"))}</span>
          </div>
        </div>
        ${reasonHtml}
        <p class="ar-text" dir="rtl" lang="ar">${renderArabicWords(v.ar || v.aw.join(" "), primarySet, secondarySet)}<span class="ayah-end" aria-hidden="true">﴿${toArabicDigits(v.a)}﴾</span></p>
        <p class="id-text">${highlightIndonesianText(translationText, textHighlight, secondaryTextHighlight)}</p>
        ${topicsHtml}
        <div class="crosscheck-row">
          <span>${escapeHtml(t("sourceVerification"))}</span>
          ${checkLinksHtml}
        </div>
      `;
      frag.appendChild(card);
    }

    listWrap.appendChild(frag);
    rendered = end;

    const existingBtn = containerEl.querySelector(".load-more-btn");
    if (existingBtn) existingBtn.remove();

    if (rendered < verseIds.length) {
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "btn load-more-btn";
      moreBtn.style.alignSelf = "center";
      moreBtn.textContent = t("showMoreVerses", { shown: rendered, total: verseIds.length });
      moreBtn.addEventListener("click", appendNextBatch);
      containerEl.appendChild(moreBtn);
    }
  }

  appendNextBatch();
}
