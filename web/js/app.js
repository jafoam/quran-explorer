/**
 * Quran Explorer application controller: loads JSON bundles, manages 3 tabs, and wires Module 1.
 */

import {
  buildCooccurrenceGraph,
  findLexiconMatches,
  getVerseHighlightSpans,
  inferIndonesianGlossesForTerm,
  suggestTermsFromIndonesian,
} from "./engine.js";
import { renderGraph } from "./graph.js";
import { createGlassSelect } from "./glass-select.js";
import {
  applyStaticTranslations,
  detectInitialLang,
  getLang,
  getLocale,
  localizePresetTitle,
  localizeTopicName,
  setLang,
  t,
} from "./i18n.js";
import { initMiraclesView } from "./miracles-view.js";
import { initExplorerView } from "./explorer-view.js";
import { buildRootCheckUrl, escapeHtml, hasPrecomputedAlignment, renderVerseList } from "./verse-panel.js";

function setupThemeSwitcher() {
  const buttons = document.querySelectorAll("[data-theme-choice]");
  const applyTheme = (theme, persist = false) => {
    const valid = theme === "light" || theme === "sepia" || theme === "dark" ? theme : "light";
    document.documentElement.setAttribute("data-theme", valid);
    buttons.forEach((btn) => {
      const active = btn.dataset.themeChoice === valid;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    if (persist) {
      try {
        localStorage.setItem("qe-theme", valid);
      } catch (_) {}
    }
  };

  const initial = document.documentElement.getAttribute("data-theme") || "light";
  applyTheme(initial, false);

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.themeChoice, true));
  });
}

const state = {
  meta: null,
  lexicon: null,
  verses: null,
  miracles: null,
  versesById: new Map(),
  surahsByNo: new Map(),
  topicsById: new Map(),
  rootById: new Map(),
  lemmaById: new Map(),
  activeTab: "network",
  enVersesLoaded: false,
  enVersesPromise: null,
  views: {
    miracles: null,
    explorer: null,
    topicSelect: null,
    revSelect: null,
  },
  network: {
    mode: "root",
    targetIds: [],
    topN: 12,
    revelation: "all",
    topicId: null,
    hideUltraCommon: true,
    interactiveMove: false,
    graphData: null,
    selection: null, // { type: "node" | "edge", data }
    graphControls: null,
  },
};

function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll(".view-panel").forEach((panel) => {
    const active = panel.id === `view-${tabName}`;
    panel.hidden = !active;
    panel.classList.toggle("is-active", active);
  });
}

function getActiveEntryMap() {
  return state.network.mode === "lemma" ? state.lemmaById : state.rootById;
}

function renderTargetChips() {
  const wrap = document.getElementById("net-target-chips");
  const map = getActiveEntryMap();
  wrap.innerHTML = "";
  state.network.targetIds.forEach((id, idx) => {
    const entry = map.get(id);
    if (!entry) return;
    const chip = document.createElement("span");
    chip.className = `target-chip t${idx % 3}`;
    chip.innerHTML = `
      <span class="chip-ar" dir="rtl" lang="ar">${escapeHtml(entry.ar)}</span>
      <span>${escapeHtml(entry.latin)}</span>
      <button type="button" class="chip-remove" aria-label="Hapus ${escapeHtml(entry.ar)}">&times;</button>
    `;
    chip.querySelector(".chip-remove").addEventListener("click", () => {
      state.network.targetIds = state.network.targetIds.filter((tid) => tid !== id);
      state.network.selection = null;
      refreshNetwork();
    });
    wrap.appendChild(chip);
  });
}

function ensureEnglishVersesLoaded() {
  if (state.enVersesLoaded || !state.verses) return Promise.resolve();
  if (!state.enVersesPromise) {
    const enReq = fetch("data/verses-en.json").then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    });
    const wbwReq = fetch("data/verses-wbw-en.json")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    state.enVersesPromise = Promise.all([enReq, wbwReq])
      .then(([enList, wbwList]) => {
        for (const v of state.verses) {
          const idx = v.i - 1;
          const txt = enList[idx];
          if (txt) v.en = txt;
          const wbw = wbwList?.[idx];
          if (wbw) {
            if (Array.isArray(wbw.w)) v.wbEn = wbw.w;
            if (Array.isArray(wbw.a)) v.alEn = wbw.a;
          }
        }
        state.enVersesLoaded = true;
      })
      .catch(() => {
        state.enVersesPromise = null;
      });
  }
  return state.enVersesPromise;
}

function updateCorpusMetaText() {
  if (!state.meta || !state.lexicon) return;
  const loc = getLocale();
  document.getElementById("corpus-meta").textContent = t("corpusMeta", {
    verses: state.meta.total_verses.toLocaleString(loc),
    roots: state.lexicon.roots.length.toLocaleString(loc),
  });
}

function syncNetworkLanguageControls() {
  if (!state.meta) return;
  document.querySelectorAll("#net-presets .btn").forEach((btn, idx) => {
    const preset = state.meta.presets[idx];
    if (preset) btn.textContent = localizePresetTitle(preset);
  });
  state.views.topicSelect?.setOptions([
    { value: "", label: t("allTopics", { n: state.meta.topics.length }) },
    ...state.meta.topics.map((tp) => ({
      value: String(tp.id),
      label: `${localizeTopicName(tp)} (${tp.verse_count})`,
    })),
  ]);
  state.views.revSelect?.setOptions([
    { value: "all", label: t("revAllFull") },
    { value: "M", label: t("revMeccanOnly") },
    { value: "D", label: t("revMedinanOnly") },
  ]);
  const dragBtn = document.getElementById("btn-toggle-drag");
  if (dragBtn) {
    dragBtn.textContent = state.network.interactiveMove ? t("btnLock") : t("btnDrag");
  }
}

function setupLanguageSwitcher() {
  const buttons = document.querySelectorAll("[data-lang-choice]");
  const syncButtons = (lang) => {
    buttons.forEach((btn) => {
      const active = btn.dataset.langChoice === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  };

  const initial = detectInitialLang();
  setLang(initial, false);
  syncButtons(initial);
  applyStaticTranslations(document);

  buttons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const next = btn.dataset.langChoice;
      if (next === getLang()) return;
      setLang(next, true);
      syncButtons(next);
      applyStaticTranslations(document);
      if (next === "en") {
        await ensureEnglishVersesLoaded();
      }
      updateCorpusMetaText();
      syncNetworkLanguageControls();
      if (state.verses) {
        refreshNetwork();
        state.views.miracles?.refreshLanguage();
        state.views.explorer?.refreshLanguage();
      }
    });
  });
}

function renderNetworkInspector() {
  const metaBox = document.getElementById("net-selection-meta");
  const versesBox = document.getElementById("net-verses");
  const sel = state.network.selection;
  const lang = getLang();

  if (!sel) {
    metaBox.innerHTML = `
      <h3 class="sel-title">${escapeHtml(t("selectNodeOrEdge"))}</h3>
      <p class="card-sub">${escapeHtml(t("selectNodeOrEdgeSub"))}</p>
    `;
    versesBox.innerHTML = "";
    return;
  }

  const mode = state.network.mode;
  const modeLabel = mode === "lemma" ? t("lemmaLabel") : t("rootLabel");

  if (sel.type === "node") {
    const n = sel.data;
    const totalRev = Math.max(1, n.meccan + n.medinan);
    const mecPct = Math.round((n.meccan / totalRev) * 100);
    const formsHtml = (n.forms || [])
      .slice(0, 8)
      .map(
        (f) =>
          `<span class="form-tag"><span class="ar" dir="rtl" lang="ar">${escapeHtml(f.ar)}</span><span>${f.count}</span></span>`
      )
      .join("");

    const focusBtnHtml = !n.isTarget
      ? `<button type="button" class="btn btn-sm btn-primary" id="btn-focus-node">${escapeHtml(t("makeCenter"))}</button>`
      : "";

    const rootBwForCheck =
      mode === "root" ? n.bw : state.rootById.get(state.lemmaById.get(n.id)?.root_id)?.bw;
    const qacLinkHtml = rootBwForCheck
      ? `<a class="crosscheck-link" href="${escapeHtml(buildRootCheckUrl(rootBwForCheck))}" target="_blank" rel="noopener">${escapeHtml(t("checkQacDict"))}</a>`
      : "";

    const entryMap = getActiveEntryMap();
    const neighborTargets = !n.isTarget
      ? state.network.targetIds.map((tid) => entryMap.get(tid)).filter(Boolean)
      : [];
    const legendHtml =
      neighborTargets.length > 0
        ? `<span>${escapeHtml(t("greenLabel"))}: <strong>${escapeHtml(n.ar)}</strong></span>
        <span>${escapeHtml(t("yellowLabel"))}: <strong>${neighborTargets.map((e) => escapeHtml(e.ar)).join(" · ")}</strong></span>`
        : "";

    metaBox.innerHTML = `
      <div class="sel-header">
        <h3 class="sel-title">
          <span class="sel-ar" dir="rtl" lang="ar">${escapeHtml(n.ar)}</span>
          <span>(${escapeHtml(n.latin)})</span>
          <span class="tag">${escapeHtml(modeLabel)}</span>
        </h3>
        ${focusBtnHtml}
      </div>
      <div class="sel-stats">
        <span>${t("totalCorpus", { count: n.count, verses: n.verseCount })}</span>
        <span>${t("matchingFilter", { verses: n.filteredVerseCount })}</span>
        <span>${escapeHtml(t("revSplitPct", { mec: mecPct, med: 100 - mecPct }))}</span>
        ${legendHtml}
        ${qacLinkHtml}
      </div>
      <div class="forms-strip">${formsHtml}</div>
    `;

    const focusBtn = metaBox.querySelector("#btn-focus-node");
    if (focusBtn) {
      focusBtn.addEventListener("click", () => {
        state.network.targetIds = [n.id];
        state.network.selection = null;
        refreshNetwork();
      });
    }

    const hl = getVerseHighlightSpans(state.versesById, n.verseIds, n.id, mode);
    const secondaryHl =
      neighborTargets.length > 0
        ? getVerseHighlightSpans(state.versesById, n.verseIds, state.network.targetIds, mode)
        : null;
    const usePre = hasPrecomputedAlignment(state.verses, lang);
    const idGloss = usePre
      ? []
      : inferIndonesianGlossesForTerm(state.verses, state.lexicon, n.id, mode, 3, lang);
    const secondaryIdGloss =
      !usePre && neighborTargets.length > 0
        ? Array.from(
            new Set(
              state.network.targetIds.flatMap((tid) =>
                inferIndonesianGlossesForTerm(state.verses, state.lexicon, tid, mode, 3, lang)
              )
            )
          )
        : null;
    renderVerseList(versesBox, {
      versesById: state.versesById,
      verseIds: n.verseIds,
      surahsByNo: state.surahsByNo,
      topicsById: state.topicsById,
      title: t("versesContaining", { ar: n.ar }),
      subtitle: t("versesCount", { n: n.verseIds.length }),
      highlightMap: hl,
      secondaryHighlightMap: secondaryHl,
      textHighlight: idGloss,
      secondaryTextHighlight: secondaryIdGloss,
    });
    return;
  }

  if (sel.type === "edge") {
    const e = sel.data;
    const map = getActiveEntryMap();
    const a = map.get(e.source);
    const b = map.get(e.target);

    metaBox.innerHTML = `
      <div class="sel-header">
        <h3 class="sel-title">
          <span class="sel-ar hl-primary" style="padding:0 6px;border-radius:4px" dir="rtl" lang="ar">${escapeHtml(a?.ar || "")}</span>
          <span>↔</span>
          <span class="sel-ar hl-secondary" style="padding:0 6px;border-radius:4px" dir="rtl" lang="ar">${escapeHtml(b?.ar || "")}</span>
        </h3>
        <span class="tag">${escapeHtml(t("sharedVersesTag", { n: e.weight }))}</span>
      </div>
      <div class="sel-stats">
        <span>${escapeHtml(t("greenLabel"))}: <strong>${escapeHtml(a?.ar || "")}</strong> (${escapeHtml(a?.latin || "")})</span>
        <span>${escapeHtml(t("yellowLabel"))}: <strong>${escapeHtml(b?.ar || "")}</strong> (${escapeHtml(b?.latin || "")})</span>
      </div>
    `;

    const hlA = getVerseHighlightSpans(state.versesById, e.verseIds, e.source, mode);
    const hlB = getVerseHighlightSpans(state.versesById, e.verseIds, e.target, mode);
    const usePre = hasPrecomputedAlignment(state.verses, lang);
    const idGlossA = usePre ? [] : inferIndonesianGlossesForTerm(state.verses, state.lexicon, e.source, mode, 3, lang);
    const idGlossB = usePre ? [] : inferIndonesianGlossesForTerm(state.verses, state.lexicon, e.target, mode, 3, lang);
    renderVerseList(versesBox, {
      versesById: state.versesById,
      verseIds: e.verseIds,
      surahsByNo: state.surahsByNo,
      topicsById: state.topicsById,
      title: t("intersectionVerses", { a: a?.ar || "", b: b?.ar || "" }),
      subtitle: t("versesCount", { n: e.verseIds.length }),
      highlightMap: hlA,
      secondaryHighlightMap: hlB,
      textHighlight: idGlossA,
      secondaryTextHighlight: idGlossB,
    });
  }
}

function refreshNetwork() {
  const net = state.network;
  renderTargetChips();

  const graphData = buildCooccurrenceGraph(state.verses, state.lexicon, {
    targetIds: net.targetIds,
    mode: net.mode,
    topN: net.topN,
    hideUltraCommon: net.hideUltraCommon,
    revelation: net.revelation,
    topicId: net.topicId,
  });
  net.graphData = graphData;

  const summary = document.getElementById("net-summary");
  summary.textContent = t("netSummary", {
    nodes: graphData.nodes.length,
    edges: graphData.edges.length,
    verses: graphData.matchedVerseIds.length,
  });

  // Auto-select strongest edge or first target so inspector is immediately populated
  if (!net.selection) {
    if (graphData.edges.length > 0) {
      net.selection = { type: "edge", data: graphData.edges[0] };
    } else if (graphData.nodes.length > 0) {
      net.selection = { type: "node", data: graphData.nodes[0] };
    }
  } else if (net.selection.type === "node") {
    const found = graphData.nodes.find((n) => n.id === net.selection.data.id);
    net.selection = found ? { type: "node", data: found } : null;
  } else if (net.selection.type === "edge") {
    const found = graphData.edges.find((e) => e.key === net.selection.data.key);
    net.selection = found ? { type: "edge", data: found } : null;
  }

  const svgEl = document.getElementById("network-svg");
  net.graphControls = renderGraph(svgEl, graphData, {
    selectedType: net.selection?.type || null,
    selectedKey: net.selection ? (net.selection.type === "node" ? net.selection.data.id : net.selection.data.key) : null,
    interactiveMove: net.interactiveMove,
    onSelectNode(node) {
      net.selection = { type: "node", data: node };
      net.graphControls?.setSelection("node", node.id);
      renderNetworkInspector();
    },
    onSelectEdge(edge) {
      net.selection = { type: "edge", data: edge };
      net.graphControls?.setSelection("edge", edge.key);
      renderNetworkInspector();
    },
  });

  renderNetworkInspector();
}

function openInNetwork(mode, ids) {
  state.network.mode = mode;
  state.network.targetIds = ids.filter((id) => id >= 0).slice(0, 4);
  state.network.selection = null;

  document.querySelectorAll("[data-net-mode]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.netMode === mode);
  });
  document.querySelectorAll("#net-presets .btn").forEach((b) => b.classList.remove("is-active"));

  switchTab("network");
  refreshNetwork();
}

function setupNetworkControls() {
  const presetsWrap = document.getElementById("net-presets");
  state.meta.presets.forEach((preset, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `btn${idx === 0 ? " is-active" : ""}`;
    btn.textContent = localizePresetTitle(preset);
    btn.addEventListener("click", () => {
      presetsWrap.querySelectorAll(".btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      state.network.mode = preset.mode;
      state.network.targetIds = [...preset.ids];
      state.network.selection = null;
      document.querySelectorAll("[data-net-mode]").forEach((m) => {
        m.classList.toggle("is-active", m.dataset.netMode === preset.mode);
      });
      refreshNetwork();
    });
    presetsWrap.appendChild(btn);
  });

  // Mode segmented buttons
  document.querySelectorAll("[data-net-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextMode = btn.dataset.netMode;
      if (nextMode === state.network.mode) return;
      state.network.mode = nextMode;
      document.querySelectorAll("[data-net-mode]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.netMode === nextMode);
      });
      // Switch to matching preset for the new mode and sync preset active highlight
      const fallbackIdx = state.meta.presets.findIndex((p) => p.mode === nextMode);
      const fallback = fallbackIdx >= 0 ? state.meta.presets[fallbackIdx] : null;
      state.network.targetIds = fallback ? [...fallback.ids] : [0];
      presetsWrap.querySelectorAll(".btn").forEach((b, idx) => {
        b.classList.toggle("is-active", idx === fallbackIdx);
      });
      state.network.selection = null;
      refreshNetwork();
    });
  });

  // Topic dropdown (GlassSelect)
  const topicOptions = [
    { value: "", label: t("allTopics", { n: state.meta.topics.length }) },
    ...state.meta.topics.map((tp) => ({
      value: String(tp.id),
      label: `${localizeTopicName(tp)} (${tp.verse_count})`,
    })),
  ];
  state.views.topicSelect = createGlassSelect(document.getElementById("net-topic-host"), {
    id: "net-topic",
    ariaLabelledBy: "net-topic-label",
    options: topicOptions,
    value: "",
    onChange(val) {
      state.network.topicId = val ? Number(val) : null;
      state.network.selection = null;
      refreshNetwork();
    },
  });

  // Revelation dropdown (GlassSelect)
  state.views.revSelect = createGlassSelect(document.getElementById("net-revelation-host"), {
    id: "net-revelation",
    ariaLabelledBy: "net-revelation-label",
    options: [
      { value: "all", label: t("revAllFull") },
      { value: "M", label: t("revMeccanOnly") },
      { value: "D", label: t("revMedinanOnly") },
    ],
    value: "all",
    onChange(val) {
      state.network.revelation = val;
      state.network.selection = null;
      refreshNetwork();
    },
  });

  // Top-N slider
  const topNInput = document.getElementById("net-topn");
  const topNVal = document.getElementById("net-topn-val");
  topNInput.addEventListener("input", () => {
    state.network.topN = Number(topNInput.value);
    topNVal.textContent = topNInput.value;
    refreshNetwork();
  });

  // Hide ultra-common toggle switch
  const hideCommon = document.getElementById("net-hide-common");
  hideCommon.addEventListener("click", () => {
    state.network.hideUltraCommon = !state.network.hideUltraCommon;
    hideCommon.setAttribute("aria-checked", String(state.network.hideUltraCommon));
    refreshNetwork();
  });

  // Zoom & scroll-safe drag toggle controls
  const dragBtn = document.getElementById("btn-toggle-drag");
  dragBtn.addEventListener("click", () => {
    state.network.interactiveMove = !state.network.interactiveMove;
    dragBtn.classList.toggle("is-active", state.network.interactiveMove);
    dragBtn.setAttribute("aria-pressed", String(state.network.interactiveMove));
    dragBtn.textContent = state.network.interactiveMove ? t("btnLock") : t("btnDrag");
    state.network.graphControls?.setInteractiveMove(state.network.interactiveMove);
  });
  document.getElementById("btn-zoom-in").addEventListener("click", () => state.network.graphControls?.zoomIn());
  document.getElementById("btn-zoom-out").addEventListener("click", () => state.network.graphControls?.zoomOut());
  document.getElementById("btn-zoom-reset").addEventListener("click", () => state.network.graphControls?.resetView());

  // Keep filter drawer collapsed on mobile for immediate graph visibility
  const filterDrawer = document.getElementById("net-filter-drawer");
  if (filterDrawer && window.innerWidth >= 980) {
    filterDrawer.open = true;
  }

  // Autocomplete input for adding custom targets
  const searchInput = document.getElementById("net-search");
  const menu = document.getElementById("net-autocomplete");

  function updateMenu() {
    const q = searchInput.value.trim();
    if (!q) {
      menu.hidden = true;
      return;
    }
    const mode = state.network.mode;
    const lang = getLang();
    const directMatches = findLexiconMatches(state.lexicon, q, mode, 6);
    const idRes = suggestTermsFromIndonesian(state.verses, state.lexicon, q, mode, 6, lang);

    const items = [];
    const seen = new Set();
    // Show semantic suggestions first when the query matches verses well
    if (idRes.matchedVerses > 0 && !/[\u0600-\u06FF]/.test(q)) {
      for (const s of idRes.suggestions) {
        if (!seen.has(s.entry.id)) {
          seen.add(s.entry.id);
          items.push({
            entry: s.entry,
            hint: t("acRelatedHint", {
              q,
              cooc: s.coocCount,
              total: idRes.matchedVerses,
              count: s.entry.count,
            }),
          });
        }
      }
    }
    for (const entry of directMatches) {
      if (!seen.has(entry.id)) {
        seen.add(entry.id);
        items.push({
          entry,
          hint: `${entry.latin} · ${entry.count}x (${t("versesCount", { n: entry.verse_count })})`,
        });
      }
    }

    menu.innerHTML = "";
    if (items.length === 0) {
      const modeName = mode === "lemma" ? t("lemmaLabel").toLowerCase() : t("rootLabel").toLowerCase();
      menu.innerHTML = `<div class="ac-item"><span class="ac-meta">${escapeHtml(t("acNotFound", { q, mode: modeName }))}</span></div>`;
      menu.hidden = false;
      return;
    }
    for (const { entry, hint } of items.slice(0, 8)) {
      const row = document.createElement("div");
      row.className = "ac-row";
      row.innerHTML = `
        <button type="button" class="ac-main-btn" data-ac-replace="1">
          <span class="ac-ar" dir="rtl" lang="ar">${escapeHtml(entry.ar)}</span>
          <span class="ac-meta">${escapeHtml(hint)}</span>
        </button>
        <div class="ac-actions">
          <button type="button" class="btn btn-sm btn-primary" data-ac-replace="1">${escapeHtml(t("acReplace"))}</button>
          <button type="button" class="btn btn-sm" data-ac-add="1">${escapeHtml(t("acAdd"))}</button>
        </div>
      `;
      const finishPick = (replaceAll) => {
        if (replaceAll) {
          state.network.targetIds = [entry.id];
        } else if (!state.network.targetIds.includes(entry.id)) {
          if (state.network.targetIds.length >= 4) {
            state.network.targetIds = [...state.network.targetIds.slice(1), entry.id];
          } else {
            state.network.targetIds = [...state.network.targetIds, entry.id];
          }
        }
        presetsWrap.querySelectorAll(".btn").forEach((b) => b.classList.remove("is-active"));
        searchInput.value = "";
        menu.hidden = true;
        state.network.selection = null;
        refreshNetwork();
      };
      row.querySelectorAll("[data-ac-replace]").forEach((b) => b.addEventListener("click", () => finishPick(true)));
      row.querySelector("[data-ac-add]").addEventListener("click", () => finishPick(false));
      menu.appendChild(row);
    }
    menu.hidden = false;
  }

  searchInput.addEventListener("input", updateMenu);
  searchInput.addEventListener("focus", updateMenu);
  document.addEventListener("click", (ev) => {
    if (!searchInput.contains(ev.target) && !menu.contains(ev.target)) {
      menu.hidden = true;
    }
  });

  // Initial preset: Sabar · Syukur · Ta'awun
  const firstPreset = state.meta.presets[0];
  state.network.mode = firstPreset.mode;
  state.network.targetIds = [...firstPreset.ids];
}

async function init() {
  setupThemeSwitcher();
  setupLanguageSwitcher();

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  const loadingBanner = document.getElementById("loading-banner");
  const errorBanner = document.getElementById("error-banner");

  try {
    const [meta, lexicon, verses, miracles] = await Promise.all([
      fetch("data/meta.json").then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} memuat data/meta.json`);
        return r.json();
      }),
      fetch("data/lexicon.json").then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} memuat data/lexicon.json`);
        return r.json();
      }),
      fetch("data/verses.json").then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} memuat data/verses.json`);
        return r.json();
      }),
      fetch("data/miracles.json").then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} memuat data/miracles.json`);
        return r.json();
      }),
    ]);

    state.meta = meta;
    state.lexicon = lexicon;
    state.verses = verses;
    state.miracles = miracles;

    for (const v of verses) state.versesById.set(v.i, v);
    for (const s of meta.surahs) state.surahsByNo.set(s.no, s);
    for (const t of meta.topics) state.topicsById.set(t.id, t);
    for (const r of lexicon.roots) state.rootById.set(r.id, r);
    for (const l of lexicon.lemmas) state.lemmaById.set(l.id, l);

    if (getLang() === "en") {
      await ensureEnglishVersesLoaded();
    }

    updateCorpusMetaText();

    setupNetworkControls();
    refreshNetwork();

    state.views.miracles = initMiraclesView(document.getElementById("view-miracles"), state, { openInNetwork });
    state.views.explorer = initExplorerView(document.getElementById("view-explorer"), state, { openInNetwork });

    loadingBanner.hidden = true;
    switchTab("network");
  } catch (err) {
    loadingBanner.hidden = true;
    errorBanner.hidden = false;
    errorBanner.innerHTML = `
      Gagal memuat dataset JSON: <strong>${escapeHtml(err.message)}</strong>.<br />
      Pastikan Anda sudah menjalankan <code>python3 scripts/build_data.py</code> lalu membuka via server lokal
      (<code>python3 -m http.server 8000 --directory web</code>).
    `;
  }
}

init();
