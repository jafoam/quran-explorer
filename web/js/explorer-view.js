/**
 * Module 3: Pencari Ayat, Concordance (KWIC) & Peta Sebaran 114 Surah.
 */

import {
  buildConcordance,
  buildSurahDistribution,
  inferIndonesianGlossesForTerm,
  searchVerses,
  suggestTermsFromIndonesian,
} from "./engine.js";
import { buildRootCheckUrl, buildVerseCheckLinks, escapeHtml, renderVerseList } from "./verse-panel.js";

const SVG_NS = "http://www.w3.org/2000/svg";

export function initExplorerView(containerEl, state, { openInNetwork }) {
  const local = {
    query: "صبر",
    rootId: null,
    revelation: "all",
    juz: null,
    surah: null,
    topicId: null,
    viewMode: "verses", // "verses" | "concordance"
  };

  containerEl.innerHTML = `
    <div class="control-bar control-bar-compact">
      <div class="target-toolbar">
        <div class="target-search-box" style="flex:2 1 280px">
          <input id="exp-query" type="search" value="${escapeHtml(local.query)}" aria-label="Cari ayat Al-Qur'an" placeholder="Cari kata Indonesia (kuda, hujan, sabar), Arab, atau akar..." />
        </div>
        <div class="preset-group preset-scroll" id="exp-examples">
          ${["kuda", "hujan", "sabar", "bersyukur", "صبر", "تعاون"]
            .map((q) => `<button type="button" class="btn btn-sm" data-exp-sample="${escapeHtml(q)}">${escapeHtml(q)}</button>`)
            .join("")}
        </div>
      </div>

      <div class="preset-toolbar">
        <div id="exp-root-hint" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"></div>
        <details id="exp-filter-drawer" class="filter-drawer">
          <summary class="btn btn-sm filter-summary">Filter Surah, Juz &amp; Topik</summary>
          <div class="filter-drawer-body">
            <div class="field field-compact">
              <label for="exp-rev">Periode Turun</label>
              <select id="exp-rev">
                <option value="all">Semua</option>
                <option value="M">Makkiyah</option>
                <option value="D">Madaniyah</option>
              </select>
            </div>

            <div class="field field-compact">
              <label for="exp-juz">Juz</label>
              <select id="exp-juz">
                <option value="">Semua Juz (1–30)</option>
                ${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">Juz ${i + 1}</option>`).join("")}
              </select>
            </div>

            <div class="field field-compact">
              <label for="exp-surah">Surah</label>
              <select id="exp-surah">
                <option value="">Semua Surah (1–114)</option>
                ${state.meta.surahs
                  .map((s) => `<option value="${s.no}">${s.no}. ${escapeHtml(s.name_roman)}</option>`)
                  .join("")}
              </select>
            </div>

            <div class="field field-compact">
              <label for="exp-topic">Topik Ayat</label>
              <select id="exp-topic">
                <option value="">Semua Topik (15)</option>
                ${state.meta.topics
                  .map((t) => `<option value="${t.id}">${escapeHtml(t.name)} (${t.verse_count})</option>`)
                  .join("")}
              </select>
            </div>
          </div>
        </details>
      </div>
    </div>

    <div class="card surah-chart-card">
      <div class="sel-header">
        <div>
          <h2 class="card-title">Peta Sebaran Sepanjang 114 Surah</h2>
          <p class="card-sub" id="exp-chart-sub">Klik batang surah untuk menyaring daftar ayat (Hijau: Makkiyah · Kuning: Madaniyah).</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-sm" id="exp-clear-surah" hidden>Hapus filter surah</button>
          <div class="segmented" role="group" aria-label="Mode tampilan hasil">
            <button type="button" class="seg-btn is-active" data-exp-view="verses">Ayat Penuh</button>
            <button type="button" class="seg-btn" data-exp-view="concordance">Concordance (KWIC)</button>
          </div>
        </div>
      </div>
      <div class="surah-chart-wrap">
        <svg id="exp-surah-svg" class="surah-svg" viewBox="0 0 1140 136" role="img" aria-label="Distribusi hasil di 114 surah"></svg>
      </div>
    </div>

    <div id="exp-results"></div>
  `;

  const queryInput = containerEl.querySelector("#exp-query");
  const revSel = containerEl.querySelector("#exp-rev");
  const juzSel = containerEl.querySelector("#exp-juz");
  const surahSel = containerEl.querySelector("#exp-surah");
  const topicSel = containerEl.querySelector("#exp-topic");
  const clearSurahBtn = containerEl.querySelector("#exp-clear-surah");
  const rootHint = containerEl.querySelector("#exp-root-hint");
  const chartSub = containerEl.querySelector("#exp-chart-sub");
  const surahSvg = containerEl.querySelector("#exp-surah-svg");
  const resultsEl = containerEl.querySelector("#exp-results");
  const expFilterDrawer = containerEl.querySelector("#exp-filter-drawer");
  if (expFilterDrawer && window.innerWidth >= 980) {
    expFilterDrawer.open = true;
  }

  let debounceTimer = null;

  function renderSurahChart(dist) {
    surahSvg.innerHTML = "";
    const maxVal = Math.max(1, ...dist.map((d) => d.count));
    const barW = 8;
    const gap = 2;
    const chartH = 104;

    dist.forEach((d, idx) => {
      const x = idx * (barW + gap);
      const h = d.count > 0 ? Math.max(4, Math.round((d.count / maxVal) * chartH)) : 2;
      const y = chartH - h + 8;

      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", String(x));
      rect.setAttribute("y", String(y));
      rect.setAttribute("width", String(barW));
      rect.setAttribute("height", String(h));
      rect.setAttribute("rx", "1.5");
      rect.setAttribute(
        "fill",
        d.count === 0 ? "#e5e3dc" : d.revelation === "Meccan" ? "#0f766e" : "#b45309"
      );
      rect.setAttribute(
        "class",
        `surah-bar${local.surah === d.surah ? " is-selected" : ""}`
      );

      const tip = document.createElementNS(SVG_NS, "title");
      tip.textContent = `QS ${d.surah}. ${d.name} (${d.revelation === "Meccan" ? "Makkiyah" : "Madaniyah"}): ${d.count} ayat`;
      rect.appendChild(tip);

      rect.addEventListener("mouseenter", () => {
        chartSub.textContent = `QS ${d.surah}. ${d.name} (${d.revelation === "Meccan" ? "Makkiyah" : "Madaniyah"}): ${d.count} ayat cocok`;
      });
      rect.addEventListener("click", () => {
        local.surah = local.surah === d.surah ? null : d.surah;
        surahSel.value = local.surah ? String(local.surah) : "";
        refresh();
      });

      surahSvg.appendChild(rect);

      if (d.surah === 1 || d.surah % 20 === 0 || d.surah === 114) {
        const lbl = document.createElementNS(SVG_NS, "text");
        lbl.setAttribute("x", String(x + 4));
        lbl.setAttribute("y", "130");
        lbl.setAttribute("text-anchor", "middle");
        lbl.setAttribute("font-size", "10");
        lbl.setAttribute("fill", "#57534e");
        lbl.textContent = String(d.surah);
        surahSvg.appendChild(lbl);
      }
    });
  }

  function renderConcordanceTable(verseIds, matchSpansByVerse) {
    const rows = [];
    for (const vid of verseIds) {
      const spans = matchSpansByVerse.get(vid);
      if (!spans || spans.length === 0) continue;
      const v = state.versesById.get(vid);
      const kwicList = buildConcordance(v, spans, 4);
      for (const kwic of kwicList) {
        rows.push({ verse: v, ...kwic });
      }
    }

    if (rows.length === 0) {
      resultsEl.innerHTML = `
        <div class="card empty-state">
          Tampilan Concordance (KWIC) menyelaraskan kata Arab yang cocok di tengah baris.
          Ketik kata/akar Arab (mis. <strong>صبر</strong> atau <strong>sbr</strong>), atau kembali ke tampilan <strong>Ayat Penuh</strong> untuk pencarian terjemahan Indonesia.
        </div>
      `;
      return;
    }

    resultsEl.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "card";
    wrap.style.overflowX = "auto";
    wrap.innerHTML = `
      <table class="concordance-table">
        <thead>
          <tr>
            <th>Referensi</th>
            <th style="text-align:left">Konteks Sesudah (←)</th>
            <th style="text-align:center">Kata Target</th>
            <th style="text-align:right">Konteks Sebelum (→)</th>
          </tr>
        </thead>
        <tbody id="kwic-tbody"></tbody>
      </table>
    `;
    resultsEl.appendChild(wrap);

    const tbody = wrap.querySelector("#kwic-tbody");
    let shown = 0;
    const batchSize = 40;

    function appendRows() {
      const end = Math.min(shown + batchSize, rows.length);
      const frag = document.createDocumentFragment();
      for (let i = shown; i < end; i++) {
        const r = rows[i];
        const surah = state.surahsByNo.get(r.verse.s);
        const vLinks = buildVerseCheckLinks(r.verse.s, r.verse.a);
        const qacUrl = vLinks.find((l) => l.id === "qac").url;
        const kemenagUrl = vLinks.find((l) => l.id === "kemenag").url;
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td class="kwic-ref">
            <a class="crosscheck-link" href="${escapeHtml(qacUrl)}" target="_blank" rel="noopener"><strong>QS ${r.verse.s}:${r.verse.a} ↗</strong></a><br />
            ${escapeHtml(surah?.name_roman || "")} · <a class="crosscheck-link" href="${escapeHtml(kemenagUrl)}" target="_blank" rel="noopener">Kemenag</a>
          </td>
          <td class="kwic-after" dir="rtl" lang="ar">${escapeHtml(r.after)}</td>
          <td class="kwic-match" dir="rtl" lang="ar">${escapeHtml(r.match)}</td>
          <td class="kwic-before" dir="rtl" lang="ar">${escapeHtml(r.before)}</td>
        `;
        frag.appendChild(tr);
      }
      tbody.appendChild(frag);
      shown = end;

      const oldBtn = resultsEl.querySelector(".load-more-btn");
      if (oldBtn) oldBtn.remove();
      if (shown < rows.length) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn load-more-btn";
        btn.style.margin = "12px auto 0";
        btn.style.display = "block";
        btn.textContent = `Tampilkan lebih banyak (${shown} dari ${rows.length} kemunculan)`;
        btn.addEventListener("click", appendRows);
        resultsEl.appendChild(btn);
      }
    }

    appendRows();
  }

  function refresh() {
    // Distribution chart ignores active `surah` filter so all 114 surahs stay visible for clicking
    const baseRes = searchVerses(state.verses, state.lexicon, {
      query: local.rootId != null ? "" : local.query,
      rootId: local.rootId,
      revelation: local.revelation,
      juz: local.juz,
      surah: null,
      topicId: local.topicId,
    });
    const dist = buildSurahDistribution(state.verses, baseRes.verseIds, state.meta.surahs);
    const activeSurahCount = dist.filter((d) => d.count > 0).length;

    const res = local.surah
      ? searchVerses(state.verses, state.lexicon, {
          query: local.rootId != null ? "" : local.query,
          rootId: local.rootId,
          revelation: local.revelation,
          juz: local.juz,
          surah: local.surah,
          topicId: local.topicId,
        })
      : baseRes;

    renderSurahChart(dist);
    clearSurahBtn.hidden = local.surah == null;
    chartSub.textContent = local.surah
      ? `Disaring ke QS ${local.surah}. ${state.surahsByNo.get(local.surah)?.name_roman || ""}: ${res.verseIds.length} ayat (dari total ${baseRes.verseIds.length} ayat di ${activeSurahCount} surah).`
      : `${baseRes.verseIds.length} ayat cocok tersebar di ${activeSurahCount} surah · Klik batang surah untuk menyaring.`;

    const activeRoot = local.rootId != null ? state.rootById.get(local.rootId) : res.matchedRoot;
    if (activeRoot) {
      rootHint.innerHTML = `
        <span class="tag tag-meccan">Akar ${local.rootId != null ? "dipilih" : "terdeteksi"}: <span dir="rtl" lang="ar">${escapeHtml(activeRoot.ar)}</span> (${escapeHtml(activeRoot.latin)}) · ${activeRoot.count} token</span>
        <a class="btn btn-sm" href="${escapeHtml(buildRootCheckUrl(activeRoot.bw))}" target="_blank" rel="noopener">Cek di QAC ↗</a>
        <button type="button" class="btn btn-sm" id="exp-open-root-net">Lihat di Jejaring</button>
      `;
      rootHint.querySelector("#exp-open-root-net").addEventListener("click", () => {
        openInNetwork("root", [activeRoot.id]);
      });
    } else if (local.query.trim().length >= 3 && !/[\u0600-\u06FF]/.test(local.query)) {
      const idSug = suggestTermsFromIndonesian(state.verses, state.lexicon, local.query, "root", 3);
      if (idSug.suggestions.length > 0) {
        const chipsHtml = idSug.suggestions
          .map(
            (s) => `
            <button type="button" class="btn btn-sm" data-exp-pick-root="${escapeHtml(s.entry.ar)}" data-exp-pick-root-id="${s.entry.id}" title="Filter khusus akar QAC ${escapeHtml(s.entry.ar)} (${s.coocCount}/${idSug.matchedVerses} ayat)">
              <span dir="rtl" lang="ar" style="font-family:var(--font-ar);font-size:1.15rem">${escapeHtml(s.entry.ar)}</span>
              <span>(${s.coocCount}/${idSug.matchedVerses})</span>
            </button>`
          )
          .join("");
        const topRoot = idSug.suggestions[0].entry;
        rootHint.innerHTML = `
          <span class="active-targets-label">Akar Arab terkait:</span>
          ${chipsHtml}
          <button type="button" class="btn btn-sm btn-primary" id="exp-open-top-net">Jejaring ${escapeHtml(topRoot.ar)}</button>
        `;
        rootHint.querySelectorAll("[data-exp-pick-root]").forEach((btn) => {
          btn.addEventListener("click", () => {
            local.rootId = Number(btn.dataset.expPickRootId);
            local.query = btn.dataset.expPickRoot;
            queryInput.value = local.query;
            refresh();
          });
        });
        rootHint.querySelector("#exp-open-top-net").addEventListener("click", () => {
          openInNetwork("root", [topRoot.id]);
        });
      } else {
        rootHint.innerHTML = "";
      }
    } else {
      rootHint.innerHTML = "";
    }

    if (local.viewMode === "concordance") {
      renderConcordanceTable(res.verseIds, res.matchSpansByVerse);
    } else {
      let idHighlight = res.matchedIndonesianTerms?.length ? res.matchedIndonesianTerms : local.query;
      if (activeRoot) {
        idHighlight = inferIndonesianGlossesForTerm(state.verses, state.lexicon, activeRoot.id, "root");
      }
      renderVerseList(resultsEl, {
        versesById: state.versesById,
        verseIds: res.verseIds,
        surahsByNo: state.surahsByNo,
        topicsById: state.topicsById,
        title: local.query.trim() ? `Hasil pencarian "${local.query.trim()}"` : "Daftar Ayat",
        subtitle: `${res.verseIds.length} ayat`,
        highlightMap: res.matchSpansByVerse,
        textHighlight: idHighlight,
        pageSize: 25,
      });
    }
  }

  queryInput.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      local.rootId = null;
      local.query = queryInput.value;
      refresh();
    }, 120);
  });

  revSel.addEventListener("change", () => {
    local.revelation = revSel.value;
    refresh();
  });

  juzSel.addEventListener("change", () => {
    local.juz = juzSel.value ? Number(juzSel.value) : null;
    refresh();
  });

  surahSel.addEventListener("change", () => {
    local.surah = surahSel.value ? Number(surahSel.value) : null;
    refresh();
  });

  topicSel.addEventListener("change", () => {
    local.topicId = topicSel.value ? Number(topicSel.value) : null;
    refresh();
  });

  clearSurahBtn.addEventListener("click", () => {
    local.surah = null;
    surahSel.value = "";
    refresh();
  });

  containerEl.querySelectorAll("[data-exp-sample]").forEach((btn) => {
    btn.addEventListener("click", () => {
      local.rootId = null;
      local.query = btn.dataset.expSample;
      queryInput.value = local.query;
      refresh();
    });
  });

  containerEl.querySelectorAll("[data-exp-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      local.viewMode = btn.dataset.expView;
      containerEl.querySelectorAll("[data-exp-view]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.expView === local.viewMode);
      });
      refresh();
    });
  });

  refresh();
}
