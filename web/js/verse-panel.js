/**
 * Reusable auditable verse card renderer with exact Uthmani word-index highlighting.
 */

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function highlightIndonesianText(text, query) {
  const safe = escapeHtml(text);
  const q = (query || "").trim();
  if (!q || /[\u0600-\u06FF]/.test(q) || q.length < 2) return safe;
  const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return safe.replace(new RegExp(`(${escapedQ})`, "gi"), "<mark>$1</mark>");
}

function renderArabicWords(words, primarySet, secondarySet) {
  return words
    .map((word, idx) => {
      const p = primarySet && primarySet.has(idx);
      const s = secondarySet && secondarySet.has(idx);
      const safeWord = escapeHtml(word);
      if (p && s) return `<span class="word-tok hl-both">${safeWord}</span>`;
      if (p) return `<span class="word-tok hl-primary">${safeWord}</span>`;
      if (s) return `<span class="word-tok hl-secondary">${safeWord}</span>`;
      return safeWord;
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
    pageSize = 25,
    emptyMessage = "Tidak ada ayat yang cocok dengan filter ini.",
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
              .map((tid) => `<span class="tag">${escapeHtml(topicsById.get(tid)?.name || "")}</span>`)
              .join("")}</div>`
          : "";

      const reasonHtml =
        reasons && reasons.length > 0
          ? `<div class="reason-note">Dikecualikan: ${escapeHtml(reasons.join(" · "))}</div>`
          : "";

      card.innerHTML = `
        <div class="verse-meta">
          <span class="verse-ref">QS ${v.s}:${v.a} · ${escapeHtml(surah?.name_roman || "")}</span>
          <div class="badge-group">
            <span class="tag">Juz ${v.j}</span>
            <span class="tag ${isMeccan ? "tag-meccan" : "tag-medinan"}">${isMeccan ? "Makkiyah" : "Madaniyah"}</span>
          </div>
        </div>
        ${reasonHtml}
        <p class="ar-text" dir="rtl" lang="ar">${renderArabicWords(v.aw, primarySet, secondarySet)}</p>
        <p class="id-text">${highlightIndonesianText(v.id, textHighlight)}</p>
        ${topicsHtml}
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
      moreBtn.textContent = `Tampilkan lebih banyak (${rendered} dari ${verseIds.length} ayat)`;
      moreBtn.addEventListener("click", appendNextBatch);
      containerEl.appendChild(moreBtn);
    }
  }

  appendNextBatch();
}
