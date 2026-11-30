/**
 * Zero-dependency interactive SVG force-directed graph for Arabic RTL word networks.
 * Supports deterministic initial layout, pointer dragging, wheel/button zoom+pan, and click selection.
 */

import { t } from "./i18n.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const TARGET_GRADIENTS = ["orb-t0", "orb-t1", "orb-t2", "orb-t3"];

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function buildGlassDefs() {
  const defs = el("defs");

  const addRadial = (id, stops) => {
    const g = el("radialGradient", { id, cx: "32%", cy: "26%", r: "74%" });
    for (const [offset, color, opacity] of stops) {
      g.appendChild(el("stop", { offset, "stop-color": color, "stop-opacity": opacity }));
    }
    defs.appendChild(g);
  };

  // Tinted Liquid Glass orb gradients (preserve brand palette via CSS vars)
  addRadial("orb-t0", [
    ["0%", "var(--graph-t0-hi)", "0.94"],
    ["62%", "var(--primary)", "0.86"],
    ["100%", "var(--graph-t0-lo)", "0.92"],
  ]);
  addRadial("orb-t1", [
    ["0%", "var(--graph-t1-hi)", "0.94"],
    ["62%", "var(--secondary)", "0.86"],
    ["100%", "var(--graph-t1-lo)", "0.92"],
  ]);
  addRadial("orb-t2", [
    ["0%", "var(--graph-t2-hi)", "0.94"],
    ["62%", "var(--tertiary)", "0.86"],
    ["100%", "var(--graph-t2-lo)", "0.92"],
  ]);
  addRadial("orb-t3", [
    ["0%", "var(--graph-t3-hi)", "0.94"],
    ["62%", "var(--danger)", "0.86"],
    ["100%", "var(--graph-t3-lo)", "0.92"],
  ]);

  // Clear frosted Liquid Glass lens for neighbor nodes
  addRadial("orb-nb", [
    ["0%", "var(--graph-nb-hi)", "0.92"],
    ["68%", "var(--graph-nb-mid)", "0.78"],
    ["100%", "var(--graph-nb-lo)", "0.86"],
  ]);

  // Top-left specular highlight dome sheen
  const sheen = el("linearGradient", { id: "glass-sheen", x1: "15%", y1: "0%", x2: "70%", y2: "100%" });
  sheen.appendChild(el("stop", { offset: "0%", "stop-color": "#ffffff", "stop-opacity": "0.62" }));
  sheen.appendChild(el("stop", { offset: "55%", "stop-color": "#ffffff", "stop-opacity": "0.14" }));
  sheen.appendChild(el("stop", { offset: "100%", "stop-color": "#ffffff", "stop-opacity": "0" }));
  defs.appendChild(sheen);

  // Directional specular rim strokes
  const rimTarget = el("linearGradient", { id: "glass-rim-target", x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
  rimTarget.appendChild(el("stop", { offset: "0%", "stop-color": "#ffffff", "stop-opacity": "0.78" }));
  rimTarget.appendChild(el("stop", { offset: "48%", "stop-color": "#ffffff", "stop-opacity": "0.18" }));
  rimTarget.appendChild(el("stop", { offset: "100%", "stop-color": "#ffffff", "stop-opacity": "0.38" }));
  defs.appendChild(rimTarget);

  const rimNb = el("linearGradient", { id: "glass-rim-nb", x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
  rimNb.appendChild(el("stop", { offset: "0%", "stop-color": "var(--graph-rim-hi)", "stop-opacity": "0.95" }));
  rimNb.appendChild(el("stop", { offset: "52%", "stop-color": "var(--graph-rim-mid)", "stop-opacity": "0.45" }));
  rimNb.appendChild(el("stop", { offset: "100%", "stop-color": "var(--graph-rim-lo)", "stop-opacity": "0.7" }));
  defs.appendChild(rimNb);

  return defs;
}

export function renderGraph(svgEl, graphData, handlers = {}) {
  const {
    onSelectNode,
    onSelectEdge,
    selectedType = null,
    selectedKey = null,
    interactiveMove = false,
  } = handlers;
  const width = 760;
  const height = 520;
  const cx = width / 2;
  const cy = height / 2;
  let moveEnabled = Boolean(interactiveMove);

  svgEl.innerHTML = "";
  svgEl.classList.toggle("is-interactive-move", moveEnabled);

  if (!graphData || graphData.nodes.length === 0) {
    const txt = el("text", {
      x: cx,
      y: cy,
      "text-anchor": "middle",
      fill: "var(--text-muted)",
      "font-size": 14,
    });
    txt.textContent = t("graphEmpty");
    svgEl.appendChild(txt);
    return { zoomIn() {}, zoomOut() {}, resetView() {}, setSelection() {}, setInteractiveMove() {} };
  }

  // Deterministic initial placement: targets in inner ring, neighbors in outer ring
  const targets = graphData.nodes.filter((n) => n.isTarget);
  const neighbors = graphData.nodes.filter((n) => !n.isTarget);

  const maxWeight = Math.max(1, ...graphData.edges.map((e) => e.weight));
  const maxNodeFreq = Math.max(1, ...graphData.nodes.map((n) => n.filteredVerseCount || 1));

  const simNodes = graphData.nodes.map((n) => {
    const r = n.isTarget
      ? 32
      : 20 + Math.round((Math.sqrt((n.filteredVerseCount || 1) / maxNodeFreq)) * 11);
    let x = cx;
    let y = cy;
    if (n.isTarget) {
      if (targets.length === 1) {
        x = cx;
        y = cy;
      } else {
        const idx = targets.indexOf(n);
        const ang = (idx / targets.length) * Math.PI * 2 - Math.PI / 2;
        x = cx + Math.cos(ang) * 115;
        y = cy + Math.sin(ang) * 95;
      }
    } else {
      const idx = neighbors.indexOf(n);
      const ang = (idx / Math.max(1, neighbors.length)) * Math.PI * 2 + 0.3;
      x = cx + Math.cos(ang) * 215;
      y = cy + Math.sin(ang) * 175;
    }
    return { ...n, x, y, vx: 0, vy: 0, r };
  });

  const nodeById = new Map(simNodes.map((n) => [n.id, n]));
  const simEdges = graphData.edges
    .map((e) => ({ ...e, sNode: nodeById.get(e.source), tNode: nodeById.get(e.target) }))
    .filter((e) => e.sNode && e.tNode);

  // Settle layout synchronously (150 ticks) so nodes open clean & non-overlapping
  for (let iter = 0; iter < 150; iter++) {
    // Repulsion + collision separation
    for (let i = 0; i < simNodes.length; i++) {
      for (let j = i + 1; j < simNodes.length; j++) {
        const a = simNodes[i];
        const b = simNodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy) || 0.1;
        const minDist = a.r + b.r + 34;
        const repulse = 4200 / (dist * dist);
        const fx = (dx / dist) * repulse;
        const fy = (dy / dist) * repulse;
        a.vx -= fx;
        a.vy -= fy;
        b.vx += fx;
        b.vy += fy;

        if (dist < minDist) {
          const push = (minDist - dist) * 0.25;
          const px = (dx / dist) * push;
          const py = (dy / dist) * push;
          a.vx -= px;
          a.vy -= py;
          b.vx += px;
          b.vy += py;
        }
      }
    }

    // Spring attraction along edges
    for (const e of simEdges) {
      const dx = e.tNode.x - e.sNode.x;
      const dy = e.tNode.y - e.sNode.y;
      const dist = Math.hypot(dx, dy) || 0.1;
      const targetLen = e.isTargetPair ? 175 : 138;
      const k = 0.03 + 0.025 * (e.weight / maxWeight);
      const force = (dist - targetLen) * k;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      e.sNode.vx += fx;
      e.sNode.vy += fy;
      e.tNode.vx -= fx;
      e.tNode.vy -= fy;
    }

    // Gentle gravity toward center + damping + viewport clamping
    for (const n of simNodes) {
      const grav = n.isTarget ? 0.025 : 0.015;
      n.vx += (cx - n.x) * grav;
      n.vy += (cy - n.y) * grav;
      n.vx *= 0.8;
      n.vy *= 0.8;
      n.x = Math.max(n.r + 24, Math.min(width - n.r - 24, n.x + n.vx));
      n.y = Math.max(n.r + 24, Math.min(height - n.r - 24, n.y + n.vy));
    }
  }

  // Center settled node bounding box neatly in viewport
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const n of simNodes) {
    minX = Math.min(minX, n.x - n.r);
    maxX = Math.max(maxX, n.x + n.r);
    minY = Math.min(minY, n.y - n.r);
    maxY = Math.max(maxY, n.y + n.r);
  }
  const shiftX = cx - (minX + maxX) / 2;
  const shiftY = cy - (minY + maxY) / 2;
  for (const n of simNodes) {
    n.x += shiftX;
    n.y += shiftY;
  }

  // Viewport transform group (pan + zoom)
  let scale = 1;
  let tx = 0;
  let ty = 0;
  svgEl.appendChild(buildGlassDefs());
  const viewport = el("g");
  svgEl.appendChild(viewport);

  function applyTransform() {
    viewport.setAttribute("transform", `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${scale.toFixed(3)})`);
  }

  const edgesLayer = el("g");
  const nodesLayer = el("g");
  viewport.appendChild(edgesLayer);
  viewport.appendChild(nodesLayer);

  const edgeEls = [];
  for (const e of simEdges) {
    const g = el("g", {
      class: `graph-edge-group${e.isTargetPair ? " is-target-pair" : ""}${
        selectedType === "edge" && selectedKey === e.key ? " is-selected" : ""
      }`,
      tabindex: "0",
      role: "button",
      "aria-label": `${e.sNode.ar} dan ${e.tNode.ar}: ${e.weight} ayat bersama`,
    });

    const strokeW = 1.5 + (e.weight / maxWeight) * 5;
    const hit = el("line", { class: "graph-edge-hit" });
    const line = el("line", { class: "graph-edge-line", "stroke-width": strokeW.toFixed(1) });
    const badgeBg = el("rect", {
      class: "graph-edge-badge",
      rx: 9,
      ry: 9,
      width: 30,
      height: 18,
      fill: "var(--graph-badge-bg)",
      stroke: "var(--graph-rim-mid)",
      "stroke-width": 1,
    });
    const label = el("text", { class: "graph-edge-label", "text-anchor": "middle", dy: "0.35em" });
    label.textContent = String(e.weight);

    g.append(hit, line, badgeBg, label);

    const selectEdge = (ev) => {
      ev.stopPropagation();
      if (onSelectEdge) onSelectEdge(e);
    };
    g.addEventListener("click", selectEdge);
    g.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        selectEdge(ev);
      }
    });

    edgesLayer.appendChild(g);
    edgeEls.push({ edge: e, g, hit, line, badgeBg, label });
  }

  const nodeEls = [];
  for (const n of simNodes) {
    const isSelected = selectedType === "node" && selectedKey === n.id;
    const fill = n.isTarget
      ? `url(#${TARGET_GRADIENTS[n.targetIndex % TARGET_GRADIENTS.length]})`
      : "url(#orb-nb)";
    const stroke = n.isTarget ? "url(#glass-rim-target)" : "url(#glass-rim-nb)";
    const textColor = n.isTarget ? "#ffffff" : "var(--text)";
    const subColor = n.isTarget ? "rgba(255,255,255,0.9)" : "var(--text-muted)";

    const g = el("g", {
      class: `graph-node${n.isTarget ? " is-target" : " is-neighbor"}${isSelected ? " is-selected" : ""}`,
      tabindex: "0",
      role: "button",
      "aria-label": `${n.ar} (${n.latin}), ${n.filteredVerseCount} ayat`,
    });

    const body = el("g", { class: "graph-node-body" });

    const halo = el("circle", {
      class: "graph-node-halo",
      r: n.r + 4.5,
      fill: "none",
    });

    const circle = el("circle", {
      class: "graph-node-orb",
      r: n.r,
      fill,
      stroke,
      "stroke-width": n.isTarget ? 1.5 : 1.25,
    });

    const sheen = el("ellipse", {
      class: "graph-node-sheen",
      cx: (-n.r * 0.14).toFixed(1),
      cy: (-n.r * 0.42).toFixed(1),
      rx: (n.r * 0.62).toFixed(1),
      ry: (n.r * 0.34).toFixed(1),
      fill: "url(#glass-sheen)",
    });

    const arText = el("text", {
      class: "graph-node-ar",
      "text-anchor": "middle",
      y: -2,
      fill: textColor,
      direction: "rtl",
    });
    arText.textContent = n.ar;

    const subText = el("text", {
      class: "graph-node-sub",
      "text-anchor": "middle",
      y: 14,
      fill: subColor,
    });
    subText.textContent = t("graphVerseUnit", { n: n.filteredVerseCount });

    body.append(halo, circle, sheen, arText, subText);
    g.appendChild(body);
    nodesLayer.appendChild(g);

    // Scroll-safe click by default; drag enabled only when moveEnabled is true
    let dragging = false;
    let moved = false;
    let startClientX = 0;
    let startClientY = 0;
    let origX = n.x;
    let origY = n.y;

    g.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (!moveEnabled && onSelectNode) {
        onSelectNode(n);
      }
    });

    g.addEventListener("pointerdown", (ev) => {
      if (!moveEnabled) return;
      ev.stopPropagation();
      dragging = true;
      moved = false;
      startClientX = ev.clientX;
      startClientY = ev.clientY;
      origX = n.x;
      origY = n.y;
      g.setPointerCapture(ev.pointerId);
    });

    g.addEventListener("pointermove", (ev) => {
      if (!dragging || !moveEnabled) return;
      const rect = svgEl.getBoundingClientRect();
      const dx = ((ev.clientX - startClientX) / rect.width) * width / scale;
      const dy = ((ev.clientY - startClientY) / rect.height) * height / scale;
      if (Math.hypot(dx, dy) > 4) moved = true;
      n.x = origX + dx;
      n.y = origY + dy;
      syncPositions();
    });

    g.addEventListener("pointerup", (ev) => {
      if (!dragging) return;
      dragging = false;
      g.releasePointerCapture(ev.pointerId);
      if (!moved && onSelectNode) {
        onSelectNode(n);
      }
    });

    g.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        if (onSelectNode) onSelectNode(n);
      }
    });

    nodeEls.push({ node: n, g });
  }

  function syncPositions() {
    for (const { node, g } of nodeEls) {
      g.setAttribute("transform", `translate(${node.x.toFixed(1)}, ${node.y.toFixed(1)})`);
    }
    for (const { edge, hit, line, badgeBg, label } of edgeEls) {
      const x1 = edge.sNode.x;
      const y1 = edge.sNode.y;
      const x2 = edge.tNode.x;
      const y2 = edge.tNode.y;
      for (const seg of [hit, line]) {
        seg.setAttribute("x1", x1.toFixed(1));
        seg.setAttribute("y1", y1.toFixed(1));
        seg.setAttribute("x2", x2.toFixed(1));
        seg.setAttribute("y2", y2.toFixed(1));
      }
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      badgeBg.setAttribute("x", (mx - 15).toFixed(1));
      badgeBg.setAttribute("y", (my - 9).toFixed(1));
      label.setAttribute("x", mx.toFixed(1));
      label.setAttribute("y", my.toFixed(1));
    }
  }

  syncPositions();
  applyTransform();

  // Pan only when interactiveMove is toggled ON; wheel zooms only with Ctrl/Cmd so normal scrolling never stalls
  let panning = false;
  let panStartX = 0;
  let panStartY = 0;
  let panOrigTx = 0;
  let panOrigTy = 0;

  svgEl.onpointerdown = (ev) => {
    if (!moveEnabled || ev.target !== svgEl) return;
    panning = true;
    panStartX = ev.clientX;
    panStartY = ev.clientY;
    panOrigTx = tx;
    panOrigTy = ty;
    svgEl.setPointerCapture(ev.pointerId);
  };

  svgEl.onpointermove = (ev) => {
    if (!panning || !moveEnabled) return;
    const rect = svgEl.getBoundingClientRect();
    tx = panOrigTx + ((ev.clientX - panStartX) / rect.width) * width;
    ty = panOrigTy + ((ev.clientY - panStartY) / rect.height) * height;
    applyTransform();
  };

  svgEl.onpointerup = (ev) => {
    if (!panning) return;
    panning = false;
    svgEl.releasePointerCapture(ev.pointerId);
  };

  svgEl.onwheel = (ev) => {
    if (!ev.ctrlKey && !ev.metaKey) return;
    ev.preventDefault();
    const factor = ev.deltaY < 0 ? 1.1 : 0.9;
    scale = Math.max(0.55, Math.min(2.2, scale * factor));
    applyTransform();
  };

  return {
    zoomIn() {
      scale = Math.min(2.2, scale * 1.18);
      applyTransform();
    },
    zoomOut() {
      scale = Math.max(0.55, scale / 1.18);
      applyTransform();
    },
    resetView() {
      scale = 1;
      tx = 0;
      ty = 0;
      applyTransform();
    },
    setSelection(type, key) {
      for (const { node, g } of nodeEls) {
        g.classList.toggle("is-selected", type === "node" && key === node.id);
      }
      for (const { edge, g } of edgeEls) {
        g.classList.toggle("is-selected", type === "edge" && key === edge.key);
      }
    },
    setInteractiveMove(enabled) {
      moveEnabled = Boolean(enabled);
      panning = false;
      svgEl.classList.toggle("is-interactive-move", moveEnabled);
    },
  };
}
