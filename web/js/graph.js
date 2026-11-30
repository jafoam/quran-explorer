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

  const addLinear = (id, stops) => {
    const g = el("linearGradient", { id, x1: "0%", y1: "0%", x2: "0%", y2: "100%" });
    for (const [offset, color, opacity] of stops) {
      g.appendChild(el("stop", { offset, "stop-color": color, "stop-opacity": opacity }));
    }
    defs.appendChild(g);
  };

  // Subtle frosted Liquid Glass gradients (restrained, non-glossy)
  addLinear("orb-t0", [
    ["0%", "var(--graph-t0-hi)", "0.94"],
    ["100%", "var(--primary)", "0.94"],
  ]);
  addLinear("orb-t1", [
    ["0%", "var(--graph-t1-hi)", "0.94"],
    ["100%", "var(--secondary)", "0.94"],
  ]);
  addLinear("orb-t2", [
    ["0%", "var(--graph-t2-hi)", "0.94"],
    ["100%", "var(--tertiary)", "0.94"],
  ]);
  addLinear("orb-t3", [
    ["0%", "var(--graph-t3-hi)", "0.94"],
    ["100%", "var(--danger)", "0.94"],
  ]);

  // Frosted translucent lens for neighbor nodes
  addLinear("orb-nb", [
    ["0%", "var(--graph-nb-hi)", "0.94"],
    ["100%", "var(--graph-nb-lo)", "0.86"],
  ]);

  // Crisp 1px directional specular rim
  const rimTarget = el("linearGradient", { id: "glass-rim-target", x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
  rimTarget.appendChild(el("stop", { offset: "0%", "stop-color": "#ffffff", "stop-opacity": "0.52" }));
  rimTarget.appendChild(el("stop", { offset: "50%", "stop-color": "#ffffff", "stop-opacity": "0.14" }));
  rimTarget.appendChild(el("stop", { offset: "100%", "stop-color": "#ffffff", "stop-opacity": "0.28" }));
  defs.appendChild(rimTarget);

  const rimNb = el("linearGradient", { id: "glass-rim-nb", x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
  rimNb.appendChild(el("stop", { offset: "0%", "stop-color": "var(--graph-rim-hi)", "stop-opacity": "0.9" }));
  rimNb.appendChild(el("stop", { offset: "55%", "stop-color": "var(--graph-rim-mid)", "stop-opacity": "0.45" }));
  rimNb.appendChild(el("stop", { offset: "100%", "stop-color": "var(--graph-rim-lo)", "stop-opacity": "0.65" }));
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
        x = cx + Math.cos(ang) * 145;
        y = cy + Math.sin(ang) * 115;
      }
    } else {
      const idx = neighbors.indexOf(n);
      const ang = (idx / Math.max(1, neighbors.length)) * Math.PI * 2 + 0.3;
      x = cx + Math.cos(ang) * 285;
      y = cy + Math.sin(ang) * 205;
    }
    return { ...n, x, y, vx: 0, vy: 0, r };
  });

  const nodeById = new Map(simNodes.map((n) => [n.id, n]));
  const simEdges = graphData.edges
    .map((e) => ({ ...e, sNode: nodeById.get(e.source), tNode: nodeById.get(e.target) }))
    .filter((e) => e.sNode && e.tNode);

  // Settle layout synchronously (180 ticks) with generous spacing across the full viewport
  for (let iter = 0; iter < 180; iter++) {
    // Repulsion + collision separation
    for (let i = 0; i < simNodes.length; i++) {
      for (let j = i + 1; j < simNodes.length; j++) {
        const a = simNodes[i];
        const b = simNodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy) || 0.1;
        const minDist = a.r + b.r + 54;
        const repulse = 9600 / (dist * dist);
        const fx = (dx / dist) * repulse;
        const fy = (dy / dist) * repulse;
        a.vx -= fx;
        a.vy -= fy;
        b.vx += fx;
        b.vy += fy;

        if (dist < minDist) {
          const push = (minDist - dist) * 0.28;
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
      const targetLen = e.isTargetPair ? 205 : 195;
      const k = 0.024 + 0.018 * (e.weight / maxWeight);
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
      const grav = n.isTarget ? 0.011 : 0.005;
      n.vx += (cx - n.x) * grav;
      n.vy += (cy - n.y) * grav;
      n.vx *= 0.78;
      n.vy *= 0.78;
      n.x = Math.max(n.r + 22, Math.min(width - n.r - 22, n.x + n.vx));
      n.y = Math.max(n.r + 22, Math.min(height - n.r - 22, n.y + n.vy));
    }
  }

  // Auto-fit & center settled node bounding box cleanly inside viewport with breathing room
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const n of simNodes) {
    minX = Math.min(minX, n.x - n.r);
    maxX = Math.max(maxX, n.x + n.r);
    minY = Math.min(minY, n.y - n.r);
    maxY = Math.max(maxY, n.y + n.r);
  }
  const boxW = Math.max(1, maxX - minX);
  const boxH = Math.max(1, maxY - minY);
  const fitPad = 32;
  const fitScale = Math.min(1.22, (width - fitPad * 2) / boxW, (height - fitPad * 2) / boxH);
  const boxCx = (minX + maxX) / 2;
  const boxCy = (minY + maxY) / 2;
  for (const n of simNodes) {
    n.x = cx + (n.x - boxCx) * fitScale;
    n.y = cy + (n.y - boxCy) * fitScale;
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
    const srcTargetIdx = e.sNode.isTarget
      ? e.sNode.targetIndex % 4
      : e.tNode.isTarget
        ? e.tNode.targetIndex % 4
        : -1;
    const tintClass = !e.isTargetPair && srcTargetIdx >= 0 ? ` is-from-t${srcTargetIdx}` : "";
    const g = el("g", {
      class: `graph-edge-group${e.isTargetPair ? " is-target-pair" : ""}${tintClass}${
        selectedType === "edge" && selectedKey === e.key ? " is-selected" : ""
      }`,
      tabindex: "0",
      role: "button",
      "aria-label": `${e.sNode.ar} dan ${e.tNode.ar}: ${e.weight} ayat bersama`,
    });

    const strokeW = 1.4 + (e.weight / maxWeight) * 4.2;
    const hit = el("line", { class: "graph-edge-hit" });
    const line = el("line", { class: "graph-edge-line", "stroke-width": strokeW.toFixed(1) });
    const badgeGroup = el("g", { class: "graph-edge-badge-group" });
    const badgeBg = el("rect", {
      class: "graph-edge-badge",
      rx: 9,
      ry: 9,
      width: 28,
      height: 18,
      fill: "var(--graph-badge-bg)",
      stroke: "var(--graph-rim-mid)",
      "stroke-width": 1,
    });
    const label = el("text", { class: "graph-edge-label", "text-anchor": "middle", dy: "0.35em" });
    label.textContent = String(e.weight);
    badgeGroup.append(badgeBg, label);

    g.append(hit, line, badgeGroup);

    const selectEdge = (ev) => {
      ev.stopPropagation();
      if (onSelectEdge) onSelectEdge(e);
    };
    g.addEventListener("click", selectEdge);
    g.addEventListener("mouseenter", () => applyFocus("edge", e.key));
    g.addEventListener("mouseleave", () => applyFocus(currentSelType, currentSelKey));
    g.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        selectEdge(ev);
      }
    });

    edgesLayer.appendChild(g);
    edgeEls.push({ edge: e, g, hit, line, badgeBg, label });
  }

  let currentSelType = selectedType;
  let currentSelKey = selectedKey;

  const nodeEls = [];
  for (const n of simNodes) {
    const isSelected = selectedType === "node" && selectedKey === n.id;
    const fill = n.isTarget
      ? `url(#${TARGET_GRADIENTS[n.targetIndex % TARGET_GRADIENTS.length]})`
      : "url(#orb-nb)";
    const stroke = n.isTarget ? "url(#glass-rim-target)" : "url(#glass-rim-nb)";
    const textColor = n.isTarget ? "#ffffff" : "var(--text)";
    const subColor = n.isTarget ? "rgba(255,255,255,0.88)" : "var(--text-muted)";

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

    body.append(halo, circle, arText, subText);
    g.appendChild(body);
    nodesLayer.appendChild(g);

    g.addEventListener("mouseenter", () => applyFocus("node", n.id));
    g.addEventListener("mouseleave", () => applyFocus(currentSelType, currentSelKey));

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
      // Position badge closer to outer neighbor (0.62) so center stays uncluttered
      const ratio = edge.isTargetPair ? 0.5 : edge.sNode.isTarget ? 0.62 : 0.38;
      const mx = x1 + (x2 - x1) * ratio;
      const my = y1 + (y2 - y1) * ratio;
      badgeBg.setAttribute("x", (mx - 14).toFixed(1));
      badgeBg.setAttribute("y", (my - 9).toFixed(1));
      label.setAttribute("x", mx.toFixed(1));
      label.setAttribute("y", my.toFixed(1));
    }
  }

  function applyFocus(focusType, focusKey) {
    const hasFocus = Boolean(focusType && focusKey != null);
    const activeNodeIds = new Set();
    const activeEdgeKeys = new Set();

    if (focusType === "node" && focusKey != null) {
      activeNodeIds.add(focusKey);
      for (const { edge } of edgeEls) {
        if (edge.source === focusKey || edge.target === focusKey) {
          activeEdgeKeys.add(edge.key);
          activeNodeIds.add(edge.source);
          activeNodeIds.add(edge.target);
        }
      }
    } else if (focusType === "edge" && focusKey != null) {
      const hit = edgeEls.find((x) => x.edge.key === focusKey);
      if (hit) {
        activeEdgeKeys.add(hit.edge.key);
        activeNodeIds.add(hit.edge.source);
        activeNodeIds.add(hit.edge.target);
      }
    }

    for (const { node, g } of nodeEls) {
      const related = activeNodeIds.has(node.id);
      g.classList.toggle("is-related", hasFocus && related);
      g.classList.toggle("is-dimmed", hasFocus && !related);
    }
    for (const { edge, g } of edgeEls) {
      const related = activeEdgeKeys.has(edge.key);
      g.classList.toggle("is-related", hasFocus && related);
      g.classList.toggle("is-dimmed", hasFocus && !related);
    }
  }

  syncPositions();
  applyTransform();
  applyFocus(currentSelType, currentSelKey);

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
      currentSelType = type;
      currentSelKey = key;
      for (const { node, g } of nodeEls) {
        g.classList.toggle("is-selected", type === "node" && key === node.id);
      }
      for (const { edge, g } of edgeEls) {
        g.classList.toggle("is-selected", type === "edge" && key === edge.key);
      }
      applyFocus(type, key);
    },
    setInteractiveMove(enabled) {
      moveEnabled = Boolean(enabled);
      panning = false;
      svgEl.classList.toggle("is-interactive-move", moveEnabled);
    },
  };
}
