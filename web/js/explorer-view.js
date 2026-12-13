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
import { buildRootCheckUrl, buildVerseCheckLinks, escapeHtml, hasPrecomputedAlignment, renderVerseList } from "./verse-panel.js";
import { createGlassSelect } from "./glass-select.js";
import { getLang, localizeTopicName, t } from "./i18n.js";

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
          <input id="exp-query" type="search" value="${escapeHtml(local.query)}" aria-label="${escapeHtml(t("expSearchAria"))}" placeholder="${escapeHtml(t("expSearchPlaceholder"))}" />
        </div>
        <div class="preset-group preset-scroll" id="exp-examples"></div>
      </div>

      <div class="preset-toolbar">
        <div id="exp-root-hint" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"></div>
        <details id="exp-filter-drawer" class="filter-drawer">
          <summary class="btn btn-sm filter-summary" id="exp-filter-summary">${escapeHtml(t("expFilterSummary"))}</summary>
          <div class="filter-drawer-body">
            <div class="field field-compact">
              <label id="exp-rev-label">${escapeHtml(t("revelationPeriod"))}</label>
              <div id="exp-rev-host" class="glass-select-host"></div>
            </div>

            <div class="field field-compact">
              <label id="exp-juz-label">Juz</label>
              <div id="exp-juz-host" class="glass-select-host"></div>
            </div>

            <div class="field field-compact">
              <label id="exp-surah-label">Surah</label>
              <div id="exp-surah-host" class="glass-select-host"></div>
            </div>

            <div class="field field-compact">
              <label id="exp-topic-label">${escapeHtml(t("verseTopic"))}</label>
              <div id="exp-topic-host" class="glass-select-host"></div>
            </div>
          </div>
        </details>
      </div>
    </div>

    <div class="card surah-chart-card">
      <div class="sel-header">
        <div>
          <h2 class="card-title" id="exp-chart-title">${escapeHtml(t("surahChartTitle"))}</h2>
          <p class="card-sub" id="exp-chart-sub">${escapeHtml(t("surahChartSubDefault"))}</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-sm" id="exp-clear-surah" hidden>${escapeHtml(t("clearSurahFilter"))}</button>
          <div class="segmented" role="group">
            <button type="button" class="seg-btn is-active" data-exp-view="verses">${escapeHtml(t("viewFullVerses"))}</button>
            <button type="button" class="seg-btn" data-exp-view="concordance">${escapeHtml(t("viewConcordance"))}</button>
          </div>
        </div>
      </div>
      <div class="surah-chart-wrap">
        <svg id="exp-surah-svg" class="surah-svg" viewBox="0 0 1140 136" role="img" aria-label="${escapeHtml(t("surahChartTitle"))}"></svg>
      </div>
    </div>

    <div id="exp-results"></div>
  `;

  const queryInput = containerEl.querySelector("#exp-query");
  const examplesWrap = containerEl.querySelector("#exp-examples");
  const clearSurahBtn = containerEl.querySelector("#exp-clear-surah");
  const rootHint = containerEl.querySelector("#exp-root-hint");
  const chartSub = containerEl.querySelector("#exp-chart-sub");
  const surahSvg = containerEl.querySelector("#exp-surah-svg");
  const resultsEl = containerEl.querySelector("#exp-results");
  const expFilterDrawer = containerEl.querySelector("#exp-filter-drawer");
  if (expFilterDrawer && window.innerWidth >= 980) {
    expFilterDrawer.open = true;
  }

  function renderSampleChips() {
    const samples = t("expSamples");
    examplesWrap.innerHTML = samples
      .map((q) => `<button type="button" class="btn btn-sm" data-exp-sample="${escapeHtml(q)}">${escapeHtml(q)}</button>`)
      .join("");
    examplesWrap.querySelectorAll("[data-exp-sample]").forEach((btn) => {
      btn.addEventListener("click", () => {
        local.rootId = null;
        local.query = btn.dataset.expSample;
        queryInput.value = local.query;
        refresh();
      });
    });
  }

  const revSelect = createGlassSelect(containerEl.querySelector("#exp-rev-host"), {
    id: "exp-rev",
    ariaLabelledBy: "exp-rev-label",
    options: [
      { value: "all", label: t("revAll") },
      { value: "M", label: t("meccan") },
      { value: "D", label: t("medinan") },
    ],
    value: "all",
    onChange(val) {
      local.revelation = val;
      refresh();
    },
  });

  const juzSelect = createGlassSelect(containerEl.querySelector("#exp-juz-host"), {
    id: "exp-juz",
    ariaLabelledBy: "exp-juz-label",
    options: [
      { value: "", label: t("allJuz") },
      ...Array.from({ length: 30 }, (_, i) => ({ value: String(i + 1), label: `Juz ${i + 1}` })),
    ],
    value: "",
    onChange(val) {
      local.juz = val ? Number(val) : null;
      refresh();
    },
  });

  const surahSelect = createGlassSelect(containerEl.querySelector("#exp-surah-host"), {
    id: "exp-surah",
    ariaLabelledBy: "exp-surah-label",
    options: [
      { value: "", label: t("allSurah") },
      ...state.meta.surahs.map((s) => ({ value: String(s.no), label: `${s.no}. ${s.name_roman}` })),
    ],
    value: "",
    onChange(val) {
      local.surah = val ? Number(val) : null;
      refresh();
    },
  });

  const topicSelect = createGlassSelect(containerEl.querySelector("#exp-topic-host"), {
    id: "exp-topic",
    ariaLabelledBy: "exp-topic-label",
    options: [
      { value: "", label: t("allTopics", { n: state.meta.topics.length }) },
      ...state.meta.topics.map((tp) => ({ value: String(tp.id), label: `${localizeTopicName(tp)} (${tp.verse_count})` })),
    ],
    value: "",
    onChange(val) {
      local.topicId = val ? Number(val) : null;
      refresh();
    },
  });

  renderSampleChips();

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
        d.count === 0
          ? "var(--surah-bar-empty)"
          : d.revelation === "Meccan"
            ? "var(--primary)"
            : "var(--secondary)"
      );
      rect.setAttribute(
        "class",
        `surah-bar${local.surah === d.surah ? " is-selected" : ""}`
      );

      const revLabel = d.revelation === "Meccan" ? t("meccan") : t("medinan");
      const tip = document.createElementNS(SVG_NS, "title");
      tip.textContent = t("surahHoverInfo", { no: d.surah, name: d.name, rev: revLabel, count: d.count });
      rect.appendChild(tip);

      rect.addEventListener("mouseenter", () => {
        chartSub.textContent = t("surahHoverInfo", { no: d.surah, name: d.name, rev: revLabel, count: d.count });
      });
      rect.addEventListener("click", () => {
        local.surah = local.surah === d.surah ? null : d.surah;
        surahSelect.setValue(local.surah ? String(local.surah) : "");
        refresh();
      });

      surahSvg.appendChild(rect);

      if (d.surah === 1 || d.surah % 20 === 0 || d.surah === 114) {
        const lbl = document.createElementNS(SVG_NS, "text");
        lbl.setAttribute("x", String(x + 4));
        lbl.setAttribute("y", "130");
        lbl.setAttribute("text-anchor", "middle");
        lbl.setAttribute("font-size", "10");
        lbl.setAttribute("fill", "var(--text-muted)");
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
          ${t("kwicEmpty")}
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
            <th>${escapeHtml(t("kwicColRef"))}</th>
            <th style="text-align:left">${escapeHtml(t("kwicColAfter"))}</th>
            <th style="text-align:center">${escapeHtml(t("kwicColMatch"))}</th>
            <th style="text-align:right">${escapeHtml(t("kwicColBefore"))}</th>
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
        btn.textContent = t("showMoreHits", { shown, total: rows.length });
        btn.addEventListener("click", appendRows);
        resultsEl.appendChild(btn);
      }
    }

    appendRows();
  }

  function refresh() {
    const lang = getLang();
    // Distribution chart ignores active `surah` filter so all 114 surahs stay visible for clicking
    const baseRes = searchVerses(state.verses, state.lexicon, {
      query: local.rootId != null ? "" : local.query,
      rootId: local.rootId,
      revelation: local.revelation,
      juz: local.juz,
      surah: null,
      topicId: local.topicId,
      lang,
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
          lang,
        })
      : baseRes;

    renderSurahChart(dist);
    clearSurahBtn.hidden = local.surah == null;
    chartSub.textContent = local.surah
      ? t("surahFilteredInfo", {
          no: local.surah,
          name: state.surahsByNo.get(local.surah)?.name_roman || "",
          count: res.verseIds.length,
          total: baseRes.verseIds.length,
          surahs: activeSurahCount,
        })
      : t("surahSummaryInfo", { total: baseRes.verseIds.length, surahs: activeSurahCount });

    const activeRoot = local.rootId != null ? state.rootById.get(local.rootId) : res.matchedRoot;
    if (activeRoot) {
      rootHint.innerHTML = `
        <span class="tag tag-meccan">${escapeHtml(local.rootId != null ? t("rootSelected") : t("rootDetected"))}: <span dir="rtl" lang="ar">${escapeHtml(activeRoot.ar)}</span> (${escapeHtml(activeRoot.latin)}) · ${escapeHtml(t("tokensUnit", { n: activeRoot.count }))}</span>
        <a class="btn btn-sm" href="${escapeHtml(buildRootCheckUrl(activeRoot.bw))}" target="_blank" rel="noopener">${escapeHtml(t("checkQac"))}</a>
        <button type="button" class="btn btn-sm" id="exp-open-root-net">${escapeHtml(t("viewInNetwork"))}</button>
      `;
      rootHint.querySelector("#exp-open-root-net").addEventListener("click", () => {
        openInNetwork("root", [activeRoot.id]);
      });
    } else if (local.query.trim().length >= 3 && !/[\u0600-\u06FF]/.test(local.query)) {
      const idSug = suggestTermsFromIndonesian(state.verses, state.lexicon, local.query, "root", 3, lang);
      if (idSug.suggestions.length > 0) {
        const chipsHtml = idSug.suggestions
          .map(
            (s) => `
            <button type="button" class="btn btn-sm" data-exp-pick-root="${escapeHtml(s.entry.ar)}" data-exp-pick-root-id="${s.entry.id}">
              <span dir="rtl" lang="ar" style="font-family:var(--font-ar);font-size:1.15rem">${escapeHtml(s.entry.ar)}</span>
              <span>(${s.coocCount}/${idSug.matchedVerses})</span>
            </button>`
          )
          .join("");
        const topRoot = idSug.suggestions[0].entry;
        rootHint.innerHTML = `
          <span class="active-targets-label">${escapeHtml(t("relatedArabicRoots"))}</span>
          ${chipsHtml}
          <button type="button" class="btn btn-sm btn-primary" id="exp-open-top-net">${escapeHtml(t("networkOf", { ar: topRoot.ar }))}</button>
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
        idHighlight = hasPrecomputedAlignment(state.verses, lang)
          ? []
          : inferIndonesianGlossesForTerm(state.verses, state.lexicon, activeRoot.id, "root", 3, lang);
      }
      renderVerseList(resultsEl, {
        versesById: state.versesById,
        verseIds: res.verseIds,
        surahsByNo: state.surahsByNo,
        topicsById: state.topicsById,
        title: local.query.trim() ? t("searchResultsTitle", { q: local.query.trim() }) : t("verseListTitle"),
        subtitle: t("versesCount", { n: res.verseIds.length }),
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

  clearSurahBtn.addEventListener("click", () => {
    local.surah = null;
    surahSelect.setValue("");
    refresh();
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

  return {
    refreshLanguage() {
      queryInput.setAttribute("placeholder", t("expSearchPlaceholder"));
      queryInput.setAttribute("aria-label", t("expSearchAria"));
      containerEl.querySelector("#exp-filter-summary").textContent = t("expFilterSummary");
      containerEl.querySelector("#exp-rev-label").textContent = t("revelationPeriod");
      containerEl.querySelector("#exp-topic-label").textContent = t("verseTopic");
      containerEl.querySelector("#exp-chart-title").textContent = t("surahChartTitle");
      clearSurahBtn.textContent = t("clearSurahFilter");
      containerEl.querySelector('[data-exp-view="verses"]').textContent = t("viewFullVerses");
      containerEl.querySelector('[data-exp-view="concordance"]').textContent = t("viewConcordance");
      renderSampleChips();
      revSelect.setOptions([
        { value: "all", label: t("revAll") },
        { value: "M", label: t("meccan") },
        { value: "D", label: t("medinan") },
      ]);
      juzSelect.setOptions([
        { value: "", label: t("allJuz") },
        ...Array.from({ length: 30 }, (_, i) => ({ value: String(i + 1), label: `Juz ${i + 1}` })),
      ]);
      surahSelect.setOptions([
        { value: "", label: t("allSurah") },
        ...state.meta.surahs.map((s) => ({ value: String(s.no), label: `${s.no}. ${s.name_roman}` })),
      ]);
      topicSelect.setOptions([
        { value: "", label: t("allTopics", { n: state.meta.topics.length }) },
        ...state.meta.topics.map((tp) => ({ value: String(tp.id), label: `${localizeTopicName(tp)} (${tp.verse_count})` })),
      ]);
      refresh();
    },
  };
}
