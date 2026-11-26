/**
 * Module 2: Lab Mukjizat & Simetri Kata — 3-layer transparent morphological audit + free 2-term comparator.
 */

import {
  compareTerms,
  findLexiconMatches,
  getVerseHighlightSpans,
  inferIndonesianGlossesForTerm,
  suggestTermsFromIndonesian,
} from "./engine.js";
import { buildRootCheckUrl, escapeHtml, renderVerseList } from "./verse-panel.js";

function buildHighlightAndReasonMaps(tokenRows, hasReason = false) {
  const verseIds = [];
  const seen = new Set();
  const highlightMap = new Map();
  const reasonMap = hasReason ? new Map() : null;

  for (const row of tokenRows) {
    const vid = row[0];
    const span = row[1];
    if (!seen.has(vid)) {
      seen.add(vid);
      verseIds.push(vid);
    }
    let indices = highlightMap.get(vid);
    if (!indices) {
      indices = [];
      highlightMap.set(vid, indices);
    }
    for (const wi of span) {
      if (!indices.includes(wi)) indices.push(wi);
    }
    if (hasReason) {
      const reason = row[2];
      let rList = reasonMap.get(vid);
      if (!rList) {
        rList = [];
        reasonMap.set(vid, rList);
      }
      if (reason && !rList.includes(reason)) rList.push(reason);
    }
  }

  return { verseIds, highlightMap, reasonMap };
}

function headlineBadge(study) {
  return study.terms
    .map((t) => {
      const pop = t.layers.popular;
      const lem = t.layers.lemma;
      const root = t.layers.root;
      if (pop) return `${t.label}: <strong>${pop.count}</strong> / ${lem.count}`;
      if (study.id === "sabr_shukr_taawun") return `${t.label}: <strong>${root.count}</strong> akar`;
      return `${t.label}: <strong>${lem.count}</strong>`;
    })
    .join(" · ");
}

export function initMiraclesView(containerEl, state, { openInNetwork }) {
  const local = {
    subMode: "catalog", // "catalog" | "compare"
    activeStudyId: state.miracles[0]?.id || null,
    auditTermIdx: 0,
    auditLayer: "popular", // "popular" | "excluded" | "lemma" | "root"
    compareMode: "root",
    compareIdA: state.lexicon.roots.find((r) => r.bw === "Sbr")?.id ?? 0,
    compareIdB: state.lexicon.roots.find((r) => r.bw === "$kr")?.id ?? 1,
    compareSlice: "shared", // "shared" | "a" | "b"
  };

  // Single delegated outside-click listener to close comparator dropdowns without leaking on re-render
  document.addEventListener("click", (ev) => {
    for (const [inpSel, menuSel] of [
      ["#cmp-input-a", "#cmp-menu-a"],
      ["#cmp-input-b", "#cmp-menu-b"],
    ]) {
      const inp = containerEl.querySelector(inpSel);
      const menu = containerEl.querySelector(menuSel);
      if (menu && !menu.hidden && !menu.contains(ev.target) && (!inp || !inp.contains(ev.target))) {
        menu.hidden = true;
      }
    }
  });

  function defaultAuditLayer(study, termIdx) {
    const term = study.terms[termIdx] || study.terms[0];
    if (!term) return "lemma";
    return term.layers.popular ? "popular" : "lemma";
  }

  function render() {
    containerEl.innerHTML = `
      <div class="section-toolbar">
        <div>
          <h2 class="section-heading">Lab Mukjizat &amp; Simetri Kata</h2>
          <p class="section-desc">Audit 3 lapis (Filter Populer, Lemma Baku, Akar Penuh) — setiap angka dihitung otomatis dari QAC v0.4 dan dapat dicek hingga ke ayat aslinya.</p>
        </div>
        <div class="segmented" role="group" aria-label="Mode Lab Mukjizat">
          <button type="button" class="seg-btn${local.subMode === "catalog" ? " is-active" : ""}" data-m-sub="catalog">
            Katalog ${state.miracles.length} Studi
          </button>
          <button type="button" class="seg-btn${local.subMode === "compare" ? " is-active" : ""}" data-m-sub="compare">
            Bandingkan 2 Kata Bebas
          </button>
        </div>
      </div>
      <div id="miracles-body"></div>
    `;

    containerEl.querySelectorAll("[data-m-sub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        local.subMode = btn.dataset.mSub;
        render();
      });
    });

    const body = containerEl.querySelector("#miracles-body");
    if (local.subMode === "catalog") {
      renderCatalog(body);
    } else {
      renderFreeCompare(body);
    }
  }

  function renderCatalog(body) {
    const study = state.miracles.find((s) => s.id === local.activeStudyId) || state.miracles[0];
    if (!study) return;
    if (local.auditTermIdx >= study.terms.length) local.auditTermIdx = 0;
    const activeTerm = study.terms[local.auditTermIdx];
    if (
      (local.auditLayer === "popular" || local.auditLayer === "excluded") &&
      !activeTerm.layers.popular
    ) {
      local.auditLayer = "lemma";
    }

    body.innerHTML = `
      <div class="miracles-layout">
        <div class="study-list" id="study-list"></div>
        <div class="card study-detail" id="study-detail"></div>
      </div>
    `;

    const listEl = body.querySelector("#study-list");
    for (const s of state.miracles) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `study-card${s.id === study.id ? " is-active" : ""}`;
      btn.innerHTML = `
        <div class="study-card-top">
          <span class="study-card-title">${escapeHtml(s.title)}</span>
          <span class="tag">${escapeHtml(s.category)}</span>
        </div>
        <div class="study-card-nums">${headlineBadge(s)}</div>
      `;
      btn.addEventListener("click", () => {
        local.activeStudyId = s.id;
        local.auditTermIdx = 0;
        local.auditLayer = defaultAuditLayer(s, 0);
        renderCatalog(body);
      });
      listEl.appendChild(btn);
    }

    const detailEl = body.querySelector("#study-detail");
    const maxCount = Math.max(
      1,
      ...study.terms.map((t) => Math.max(t.layers.root.count, t.layers.lemma.count))
    );

    const panelsHtml = study.terms
      .map((term, idx) => {
        const pop = term.layers.popular;
        const lem = term.layers.lemma;
        const root = term.layers.root;
        const barColor = idx === 1 ? " is-secondary" : "";

        const popRow = pop
          ? `
            <div class="layer-row">
              <div class="layer-row-top">
                <span><strong>Lapis 1 · Filter Populer</strong> (${escapeHtml(pop.rule_label)})</span>
                <strong>${pop.count} token (${pop.verse_count} ayat)</strong>
              </div>
              <div class="bar-track"><div class="bar-fill${barColor}" style="width:${Math.round((pop.count / maxCount) * 100)}%"></div></div>
              <div class="forms-strip" style="margin-top:6px">
                <span class="tag" style="background:#fef2f2;border-color:#fecaca;color:#991b1b">Dikecualikan: ${pop.excluded_count}</span>
                ${(pop.excluded_summary || [])
                  .map((ex) => `<span class="tag">${escapeHtml(ex.reason)}: ${ex.count}</span>`)
                  .join("")}
              </div>
            </div>
          `
          : "";

        const mecTotal = Math.max(1, lem.meccan + lem.medinan);
        const mecPct = Math.round((lem.meccan / mecTotal) * 100);

        return `
          <div class="term-panel">
            <div class="term-panel-head">
              <div>
                <strong>${escapeHtml(term.label)}</strong>
                <div class="ac-meta">
                  Akar: ${escapeHtml(term.root_bw)} · Lemma: ${escapeHtml(term.lemma_bw.join(", "))} ·
                  <a class="crosscheck-link" href="${escapeHtml(buildRootCheckUrl(term.root_bw))}" target="_blank" rel="noopener">Cek di QAC ↗</a>
                </div>
              </div>
              <span class="term-ar-lg" dir="rtl" lang="ar">${escapeHtml(term.ar)}</span>
            </div>
            ${popRow}
            <div class="layer-row">
              <div class="layer-row-top">
                <span><strong>Lapis 2 · Lemma Baku (QAC)</strong></span>
                <strong>${lem.count} token (${lem.verse_count} ayat)</strong>
              </div>
              <div class="bar-track"><div class="bar-fill${barColor}" style="width:${Math.round((lem.count / maxCount) * 100)}%"></div></div>
            </div>
            <div class="layer-row">
              <div class="layer-row-top">
                <span><strong>Lapis 3 · Akar Penuh (QAC)</strong></span>
                <strong>${root.count} token (${root.verse_count} ayat)</strong>
              </div>
              <div class="bar-track"><div class="bar-fill is-muted" style="width:${Math.round((root.count / maxCount) * 100)}%"></div></div>
            </div>
            <div class="rev-split">
              <span>Sebaran lemma: Makkiyah ${lem.meccan} (${mecPct}%)</span>
              <span>Madaniyah ${lem.medinan} (${100 - mecPct}%)</span>
            </div>
          </div>
        `;
      })
      .join("");

    const termPickerHtml =
      study.terms.length > 1
        ? `<div class="segmented" role="group" aria-label="Pilih kata untuk diaudit">
            ${study.terms
              .map(
                (t, idx) => `
              <button type="button" class="seg-btn${idx === local.auditTermIdx ? " is-active" : ""}" data-audit-term="${idx}">
                ${escapeHtml(t.label)} (<span dir="rtl" lang="ar">${escapeHtml(t.ar)}</span>)
              </button>`
              )
              .join("")}
          </div>`
        : "";

    const layerButtons = [];
    if (activeTerm.layers.popular) {
      layerButtons.push({
        key: "popular",
        label: `Masuk Filter Populer (${activeTerm.layers.popular.count})`,
      });
      layerButtons.push({
        key: "excluded",
        label: `Dikecualikan + Alasan (${activeTerm.layers.popular.excluded_count})`,
      });
    }
    layerButtons.push({
      key: "lemma",
      label: `Semua Lemma (${activeTerm.layers.lemma.count})`,
    });
    layerButtons.push({
      key: "root",
      label: `Semua Akar (${activeTerm.layers.root.count})`,
    });

    const formsRowsHtml = activeTerm.layers.lemma.forms
      .slice(0, 10)
      .map(
        (f) => `
        <tr>
          <td dir="rtl" lang="ar" style="font-family:var(--font-ar);font-size:1.25rem;text-align:right">${escapeHtml(f.ar)}</td>
          <td>${f.count} token</td>
        </tr>`
      )
      .join("");

    detailEl.innerHTML = `
      <div class="sel-header">
        <div>
          <h3 class="section-heading">${escapeHtml(study.title)}</h3>
          <p class="section-desc">${escapeHtml(study.summary)}</p>
        </div>
        <button type="button" class="btn btn-sm" id="btn-open-study-net">Buka di Jejaring Kata</button>
      </div>
      <div class="methodology-box">
        <strong>Catatan Metodologi (QAC v0.4):</strong> ${escapeHtml(study.methodology_note)}
      </div>
      <div class="layers-grid">${panelsHtml}</div>

      <details style="margin-bottom:12px">
        <summary style="cursor:pointer;font-size:0.86rem;font-weight:600;color:var(--primary)">
          Lihat rincian bentuk kata (surface forms) lemma ${escapeHtml(activeTerm.label)} (${activeTerm.layers.lemma.forms.length} bentuk)
        </summary>
        <table class="forms-table">
          <thead><tr><th style="text-align:right">Bentuk Arab</th><th>Frekuensi</th></tr></thead>
          <tbody>${formsRowsHtml}</tbody>
        </table>
      </details>

      <div class="audit-tabs">
        ${termPickerHtml}
        <div class="preset-group" id="audit-layer-btns">
          ${layerButtons
            .map(
              (b) => `
            <button type="button" class="btn btn-sm${local.auditLayer === b.key ? " is-active" : ""}" data-audit-layer="${b.key}">
              ${escapeHtml(b.label)}
            </button>`
            )
            .join("")}
        </div>
      </div>
      <div id="audit-verse-list"></div>
    `;

    detailEl.querySelector("#btn-open-study-net").addEventListener("click", () => {
      const rootIds = study.terms.map((t) => t.root_id).filter((id) => id >= 0);
      openInNetwork("root", rootIds);
    });

    detailEl.querySelectorAll("[data-audit-term]").forEach((btn) => {
      btn.addEventListener("click", () => {
        local.auditTermIdx = Number(btn.dataset.auditTerm);
        local.auditLayer = defaultAuditLayer(study, local.auditTermIdx);
        renderCatalog(body);
      });
    });

    detailEl.querySelectorAll("[data-audit-layer]").forEach((btn) => {
      btn.addEventListener("click", () => {
        local.auditLayer = btn.dataset.auditLayer;
        renderCatalog(body);
      });
    });

    const auditBox = detailEl.querySelector("#audit-verse-list");
    let tokenRows = [];
    let hasReason = false;
    let sliceTitle = "";
    if (local.auditLayer === "popular" && activeTerm.layers.popular) {
      tokenRows = activeTerm.layers.popular.tokens;
      sliceTitle = `Audit Lapis 1 (Masuk Filter): ${activeTerm.label}`;
    } else if (local.auditLayer === "excluded" && activeTerm.layers.popular) {
      tokenRows = activeTerm.layers.popular.excluded_tokens;
      hasReason = true;
      sliceTitle = `Audit Lapis 1 (Dikecualikan): ${activeTerm.label}`;
    } else if (local.auditLayer === "lemma") {
      tokenRows = activeTerm.layers.lemma.tokens;
      sliceTitle = `Audit Lapis 2 (Semua Lemma): ${activeTerm.label}`;
    } else {
      tokenRows = activeTerm.layers.root.tokens;
      sliceTitle = `Audit Lapis 3 (Semua Akar): ${activeTerm.label}`;
    }

    const { verseIds, highlightMap, reasonMap } = buildHighlightAndReasonMaps(tokenRows, hasReason);
    const idGloss = inferIndonesianGlossesForTerm(state.verses, state.lexicon, activeTerm.root_id, "root");
    renderVerseList(auditBox, {
      versesById: state.versesById,
      verseIds,
      surahsByNo: state.surahsByNo,
      topicsById: state.topicsById,
      title: sliceTitle,
      subtitle: `${tokenRows.length} token pada ${verseIds.length} ayat`,
      highlightMap,
      reasonMap,
      textHighlight: idGloss,
      pageSize: 20,
    });
  }

  function renderFreeCompare(body) {
    const map = local.compareMode === "lemma" ? state.lemmaById : state.rootById;
    if (!map.has(local.compareIdA)) local.compareIdA = 0;
    if (!map.has(local.compareIdB)) local.compareIdB = 1;

    const cmp = compareTerms(state.verses, state.lexicon, {
      idA: local.compareIdA,
      idB: local.compareIdB,
      mode: local.compareMode,
    });

    const entryA = cmp.termA.entry;
    const entryB = cmp.termB.entry;
    const rootBwA = local.compareMode === "root" ? entryA.bw : state.rootById.get(entryA.root_id)?.bw;
    const rootBwB = local.compareMode === "root" ? entryB.bw : state.rootById.get(entryB.root_id)?.bw;
    const maxTok = Math.max(1, cmp.termA.tokenCount, cmp.termB.tokenCount);

    body.innerHTML = `
      <div class="control-bar">
        <div class="compare-controls">
          <div class="field field-compact">
            <label>Mode Perbandingan</label>
            <div class="segmented" role="group">
              <button type="button" class="seg-btn${local.compareMode === "root" ? " is-active" : ""}" data-cmp-mode="root">Akar Kata</button>
              <button type="button" class="seg-btn${local.compareMode === "lemma" ? " is-active" : ""}" data-cmp-mode="lemma">Lemma</button>
            </div>
          </div>
          <div class="field autocomplete-wrap">
            <label for="cmp-input-a">Kata A (Hijau): <strong>${escapeHtml(entryA.ar)}</strong> (${escapeHtml(entryA.latin)})</label>
            <input id="cmp-input-a" type="search" autocomplete="off" placeholder="Ketik kata Indonesia (mis. matahari, kuda) atau Arab..." />
            <div id="cmp-menu-a" class="autocomplete-menu" hidden></div>
          </div>
          <div class="field autocomplete-wrap">
            <label for="cmp-input-b">Kata B (Kuning): <strong>${escapeHtml(entryB.ar)}</strong> (${escapeHtml(entryB.latin)})</label>
            <input id="cmp-input-b" type="search" autocomplete="off" placeholder="Ketik kata Indonesia (mis. bulan, hujan) atau Arab..." />
            <div id="cmp-menu-b" class="autocomplete-menu" hidden></div>
          </div>
          <div>
            <button type="button" class="btn" id="btn-cmp-open-net">Buka di Jejaring</button>
          </div>
        </div>
      </div>

      <div class="card study-detail">
        <div class="layers-grid">
          <div class="term-panel">
            <div class="term-panel-head">
              <div>
                <strong>Kata A · ${escapeHtml(entryA.latin)}</strong>
                ${rootBwA ? `<div class="ac-meta"><a class="crosscheck-link" href="${escapeHtml(buildRootCheckUrl(rootBwA))}" target="_blank" rel="noopener">Cek akar di QAC ↗</a></div>` : ""}
              </div>
              <span class="term-ar-lg" dir="rtl" lang="ar">${escapeHtml(entryA.ar)}</span>
            </div>
            <div class="layer-row">
              <div class="layer-row-top">
                <span>Frekuensi korpus</span>
                <strong>${cmp.termA.tokenCount} token (${cmp.termA.verseIds.length} ayat)</strong>
              </div>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.round((cmp.termA.tokenCount / maxTok) * 100)}%"></div></div>
            </div>
            <div class="rev-split">
              <span>Makkiyah: ${cmp.termA.meccanVerses} ayat</span>
              <span>Madaniyah: ${cmp.termA.medinanVerses} ayat</span>
            </div>
          </div>

          <div class="term-panel">
            <div class="term-panel-head">
              <div>
                <strong>Kata B · ${escapeHtml(entryB.latin)}</strong>
                ${rootBwB ? `<div class="ac-meta"><a class="crosscheck-link" href="${escapeHtml(buildRootCheckUrl(rootBwB))}" target="_blank" rel="noopener">Cek akar di QAC ↗</a></div>` : ""}
              </div>
              <span class="term-ar-lg" dir="rtl" lang="ar">${escapeHtml(entryB.ar)}</span>
            </div>
            <div class="layer-row">
              <div class="layer-row-top">
                <span>Frekuensi korpus</span>
                <strong>${cmp.termB.tokenCount} token (${cmp.termB.verseIds.length} ayat)</strong>
              </div>
              <div class="bar-track"><div class="bar-fill is-secondary" style="width:${Math.round((cmp.termB.tokenCount / maxTok) * 100)}%"></div></div>
            </div>
            <div class="rev-split">
              <span>Makkiyah: ${cmp.termB.meccanVerses} ayat</span>
              <span>Madaniyah: ${cmp.termB.medinanVerses} ayat</span>
            </div>
          </div>
        </div>

        <div class="audit-tabs">
          <button type="button" class="btn btn-sm${local.compareSlice === "shared" ? " is-active" : ""}" data-cmp-slice="shared">
            Ayat Irisan Bersama (${cmp.sharedVerseIds.length})
          </button>
          <button type="button" class="btn btn-sm${local.compareSlice === "a" ? " is-active" : ""}" data-cmp-slice="a">
            Semua Ayat ${escapeHtml(entryA.ar)} (${cmp.termA.verseIds.length})
          </button>
          <button type="button" class="btn btn-sm${local.compareSlice === "b" ? " is-active" : ""}" data-cmp-slice="b">
            Semua Ayat ${escapeHtml(entryB.ar)} (${cmp.termB.verseIds.length})
          </button>
        </div>
        <div id="cmp-verses"></div>
      </div>
    `;

    body.querySelectorAll("[data-cmp-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        local.compareMode = btn.dataset.cmpMode;
        local.compareIdA = 0;
        local.compareIdB = 1;
        renderFreeCompare(body);
      });
    });

    body.querySelector("#btn-cmp-open-net").addEventListener("click", () => {
      openInNetwork(local.compareMode, [local.compareIdA, local.compareIdB]);
    });

    body.querySelectorAll("[data-cmp-slice]").forEach((btn) => {
      btn.addEventListener("click", () => {
        local.compareSlice = btn.dataset.cmpSlice;
        renderFreeCompare(body);
      });
    });

    function wirePicker(inputId, menuId, onPick) {
      const inp = body.querySelector(inputId);
      const menu = body.querySelector(menuId);
      inp.addEventListener("input", () => {
        const q = inp.value.trim();
        if (!q) {
          menu.hidden = true;
          return;
        }
        const direct = findLexiconMatches(state.lexicon, q, local.compareMode, 5);
        const idRes = suggestTermsFromIndonesian(state.verses, state.lexicon, q, local.compareMode, 5);
        const items = [];
        const seen = new Set();
        if (idRes.matchedVerses > 0 && !/[\u0600-\u06FF]/.test(q)) {
          for (const s of idRes.suggestions) {
            if (!seen.has(s.entry.id)) {
              seen.add(s.entry.id);
              items.push({
                entry: s.entry,
                hint: `terkait "${q}" (${s.coocCount}/${idRes.matchedVerses} ayat) · ${s.entry.count}x`,
              });
            }
          }
        }
        for (const m of direct) {
          if (!seen.has(m.id)) {
            seen.add(m.id);
            items.push({ entry: m, hint: `${m.latin} · ${m.count}x` });
          }
        }
        menu.innerHTML = "";
        if (items.length === 0) {
          menu.innerHTML = `<div class="ac-item"><span class="ac-meta">Tidak ditemukan di kamus ${local.compareMode === "lemma" ? "lemma" : "akar"} maupun terjemahan.</span></div>`;
          menu.hidden = false;
          return;
        }
        for (const { entry, hint } of items.slice(0, 8)) {
          const item = document.createElement("button");
          item.type = "button";
          item.className = "ac-item";
          item.innerHTML = `<span class="ac-ar" dir="rtl" lang="ar">${escapeHtml(entry.ar)}</span><span class="ac-meta">${escapeHtml(hint)}</span>`;
          item.addEventListener("click", () => {
            menu.hidden = true;
            onPick(entry.id);
          });
          menu.appendChild(item);
        }
        menu.hidden = false;
      });
    }

    wirePicker("#cmp-input-a", "#cmp-menu-a", (id) => {
      local.compareIdA = id;
      renderFreeCompare(body);
    });
    wirePicker("#cmp-input-b", "#cmp-menu-b", (id) => {
      local.compareIdB = id;
      renderFreeCompare(body);
    });

    const versesBox = body.querySelector("#cmp-verses");
    const idGlossA = inferIndonesianGlossesForTerm(state.verses, state.lexicon, local.compareIdA, local.compareMode);
    const idGlossB = inferIndonesianGlossesForTerm(state.verses, state.lexicon, local.compareIdB, local.compareMode);
    if (local.compareSlice === "shared") {
      const hlA = getVerseHighlightSpans(state.versesById, cmp.sharedVerseIds, local.compareIdA, local.compareMode);
      const hlB = getVerseHighlightSpans(state.versesById, cmp.sharedVerseIds, local.compareIdB, local.compareMode);
      renderVerseList(versesBox, {
        versesById: state.versesById,
        verseIds: cmp.sharedVerseIds,
        surahsByNo: state.surahsByNo,
        topicsById: state.topicsById,
        title: `Ayat yang memuat ${entryA.ar} dan ${entryB.ar}`,
        subtitle: `${cmp.sharedVerseIds.length} ayat irisan`,
        highlightMap: hlA,
        secondaryHighlightMap: hlB,
        textHighlight: idGlossA,
        secondaryTextHighlight: idGlossB,
        emptyMessage: "Kedua kata ini tidak muncul bersama dalam satu ayat yang sama.",
      });
    } else if (local.compareSlice === "a") {
      const hlA = getVerseHighlightSpans(state.versesById, cmp.termA.verseIds, local.compareIdA, local.compareMode);
      renderVerseList(versesBox, {
        versesById: state.versesById,
        verseIds: cmp.termA.verseIds,
        surahsByNo: state.surahsByNo,
        topicsById: state.topicsById,
        title: `Semua ayat memuat ${entryA.ar}`,
        subtitle: `${cmp.termA.tokenCount} token pada ${cmp.termA.verseIds.length} ayat`,
        highlightMap: hlA,
        textHighlight: idGlossA,
      });
    } else {
      const hlB = getVerseHighlightSpans(state.versesById, cmp.termB.verseIds, local.compareIdB, local.compareMode);
      renderVerseList(versesBox, {
        versesById: state.versesById,
        verseIds: cmp.termB.verseIds,
        surahsByNo: state.surahsByNo,
        topicsById: state.topicsById,
        title: `Semua ayat memuat ${entryB.ar}`,
        subtitle: `${cmp.termB.tokenCount} token pada ${cmp.termB.verseIds.length} ayat`,
        secondaryHighlightMap: hlB,
        secondaryTextHighlight: idGlossB,
      });
    }
  }

  render();
}
