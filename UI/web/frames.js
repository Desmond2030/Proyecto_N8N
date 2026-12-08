/* Safe DOM builder, shell/motion manager, HD non-stretched anchored SVG frames + peripheral canvas,
   Anime.js 4.2.2 glowing transitions, Apple/animejs-style bidirectional scroll assembly & animated subwindows. */
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const root = document.documentElement;
  root.classList.add("js");

  const systemMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let manualReduction = false;
  try {
    manualReduction = window.localStorage.getItem("fe_reduced_motion") === "1";
  } catch {
    manualReduction = false;
  }

  let activeTransitionTl = null;
  let transitionTimer = null;
  let pendingMidpoint = null;
  let activeAmbientAnims = [];
  let activeScrollAnims = [];
  let activeHeroTl = null;
  let canvasRaf = null;
  let canvasCleanup = null;
  const closingDialogs = new WeakSet();
  const motionListeners = new Set();

  function getAnime() {
    return typeof window.anime === "object" && window.anime !== null ? window.anime : null;
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") node.className = String(v);
      else if (k === "dataset") {
        for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
      } else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (k === "text") {
        node.textContent = String(v);
      } else if (v === true) {
        node.setAttribute(k, "");
      } else {
        node.setAttribute(k, String(v));
      }
    }
    const items = Array.isArray(children) ? children : [children];
    for (const child of items) {
      if (child === null || child === undefined || child === false) continue;
      node.appendChild(typeof child === "string" || typeof child === "number"
        ? document.createTextNode(String(child))
        : child);
    }
    return node;
  }

  function svgEl(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined) continue;
      node.setAttribute(k, String(v));
    }
    const items = Array.isArray(children) ? children : [children];
    for (const child of items) {
      if (child) node.appendChild(child);
    }
    return node;
  }

  function isReducedMotion() {
    return systemMotion.matches || manualReduction;
  }

  function stopAmbientCanvas() {
    if (canvasRaf !== null) {
      window.cancelAnimationFrame(canvasRaf);
      canvasRaf = null;
    }
    if (canvasCleanup) {
      canvasCleanup();
      canvasCleanup = null;
    }
  }

  function stopAmbientAnims() {
    stopAmbientCanvas();
    activeAmbientAnims.forEach((anim) => {
      try {
        anim?.cancel?.();
      } catch {
        /* ignore */
      }
    });
    activeAmbientAnims = [];
  }

  function clearScrollChoreography() {
    activeScrollAnims.forEach((item) => {
      try {
        item?.scrollObs?.revert?.();
      } catch {
        /* ignore */
      }
      try {
        const tl = item?.tl || item;
        tl?.revert?.();
      } catch {
        /* ignore */
      }
    });
    activeScrollAnims = [];
    const resetSel = [
      ".hero-backdrop img",
      ".hero-copy",
      ".hero-showcase-wrap",
      ".section-heading",
      ".section-heading > *",
      ".category-card",
      ".category-card-art img",
      ".category-card-body > *",
      ".piece-card",
      ".piece-visual img",
      ".piece-meta-row",
      ".piece-info > *",
      ".grid-actions",
      ".site-footer",
    ].join(", ");
    document.querySelectorAll(resetSel).forEach((node) => {
      node.style.opacity = "";
      node.style.transform = "";
      node.style.translate = "";
      node.style.scale = "";
    });
  }

  function syncMotionUI() {
    const reduced = isReducedMotion();
    root.dataset.reducedMotion = String(reduced);
    const btn = document.querySelector("#motion-toggle");
    if (btn) {
      btn.setAttribute("aria-pressed", String(reduced));
      btn.textContent = systemMotion.matches
        ? "Movimiento reducido por el sistema"
        : manualReduction ? "Activar movimiento" : "Reducir movimiento";
    }
    if (reduced) {
      stopAmbientAnims();
      clearScrollChoreography();
    } else {
      const host = document.querySelector("#ambient-frame");
      if (host?.dataset?.theme) {
        runAmbientAnime(host, host.dataset.theme);
        startAmbientCanvas(host, host.dataset.theme);
      }
      setupScrollChoreography(document);
    }
    motionListeners.forEach((cb) => cb(reduced));
  }

  function initShell() {
    const btn = document.querySelector("#motion-toggle");
    if (btn) {
      btn.addEventListener("click", () => {
        manualReduction = !manualReduction;
        try {
          window.localStorage.setItem("fe_reduced_motion", manualReduction ? "1" : "0");
        } catch {
          /* ignore */
        }
        syncMotionUI();
      });
    }
    systemMotion.addEventListener("change", syncMotionUI);
    syncMotionUI();

    const menuToggle = document.querySelector(".menu-toggle");
    const nav = document.querySelector("#main-nav");
    if (menuToggle && nav) {
      const setMenu = (open) => {
        nav.classList.toggle("is-open", open);
        menuToggle.setAttribute("aria-expanded", String(open));
        menuToggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      };
      menuToggle.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
      nav.addEventListener("click", (e) => {
        if (e.target.closest("a")) setMenu(false);
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && nav.classList.contains("is-open")) {
          setMenu(false);
          menuToggle.focus();
        }
      });
      window.matchMedia("(min-width: 761px)").addEventListener("change", () => setMenu(false));
    }

    // Open-half arrival reveal ONLY if handed off from previous page exit curtain
    try {
      const pendingTrans = window.sessionStorage.getItem("fe_arrival_transition");
      if (pendingTrans) {
        window.sessionStorage.removeItem("fe_arrival_transition");
        if (!isReducedMotion()) playTransitionReveal(pendingTrans);
      }
    } catch {
      /* ignore */
    }

    const FALLBACK_RANDOM_THEMES = [
      { category: "demon-slayer", id: "glicinas", transitionType: "glicinas" },
      { category: "demon-slayer", id: "fuego", transitionType: "fuego" },
      { category: "digimon", id: "valle-digital", transitionType: "valle" },
      { category: "digimon", id: "lago-digital", transitionType: "lago" },
      { category: "naruto", id: "aldea", transitionType: "aldea" },
      { category: "one-piece", id: "proa", transitionType: "proa" },
      { category: "one-piece", id: "timon", transitionType: "timon" },
      { category: "one-piece", id: "tormenta", transitionType: "tormenta" },
      { category: "pokemon", id: "pradera-electrica", transitionType: "pokemon" },
      { category: "toy-story", id: "espacio", transitionType: "espacio" },
      { category: "disney", id: "castillo", transitionType: "castillo" },
    ];

    // Intercept links with data-transition to play a SINGLE split cross-page curtain (close on exit -> open on arrival)
    document.addEventListener("click", (e) => {
      const link = e.target.closest("a[data-transition]");
      if (!link || link.getAttribute("aria-current") === "page" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const href = link.getAttribute("href");
      if (!href || isReducedMotion()) return;
      e.preventDefault();

      let targetTheme = link.dataset.transition || "neutral";
      if (targetTheme === "random") {
        const pool = window.FE_CATALOG?.SUBTHEMES?.length ? window.FE_CATALOG.SUBTHEMES : FALLBACK_RANDOM_THEMES;
        const picked = pool[Math.floor(Math.random() * pool.length)];
        targetTheme = picked.transitionType || picked.id || "neutral";
        try {
          window.sessionStorage.setItem("fe_arrival_cat", picked.category);
          window.sessionStorage.setItem("fe_arrival_sub", picked.id);
        } catch {
          /* ignore */
        }
      }

      try {
        window.sessionStorage.setItem("fe_arrival_transition", targetTheme);
      } catch {
        /* ignore */
      }
      playTransitionExit(targetTheme, () => {
        window.location.href = href;
      });
    });
  }

  /* ---- Shared HD SVG Gradient / Glow Filter Helpers ---- */

  function addGlowFilter(defs, id, stdDev = 4.2) {
    defs.appendChild(svgEl("filter", { id, x: "-45%", y: "-45%", width: "190%", height: "190%" }, [
      svgEl("feGaussianBlur", { stdDeviation: String(stdDev), result: "blur" }),
      svgEl("feMerge", {}, [
        svgEl("feMergeNode", { in: "blur" }),
        svgEl("feMergeNode", { in: "SourceGraphic" }),
      ]),
    ]));
  }

  function makeLinearGrad(id, x1, y1, x2, y2, stops) {
    return svgEl("linearGradient", { id, x1, y1, x2, y2 }, stops.map(([offset, color, op]) =>
      svgEl("stop", { offset, "stop-color": color, ...(op !== undefined ? { "stop-opacity": String(op) } : {}) }),
    ));
  }

  /* ---- Realistic Botanical & Vector Element Builders (non-stretched 150x900 rails + 1440x120 canopy) ---- */

  function buildBotanicalBranch(svg, sideRight, branchColor, leafGradId, blossomColors) {
    for (const y0 of [75, 450]) {
      const d = sideRight
        ? `M150,${y0} C96,${y0 + 70} 130,${y0 + 175} 142,${y0 + 315}`
        : `M0,${y0} C54,${y0 + 70} 20,${y0 + 175} 8,${y0 + 315}`;
      svg.appendChild(svgEl("path", {
        class: "fe-draw",
        d, fill: "none", stroke: branchColor, "stroke-width": "5", "stroke-linecap": "round",
      }));
      svg.appendChild(svgEl("path", {
        class: "fe-draw",
        d, fill: "none", stroke: "rgba(255,255,255,0.22)", "stroke-width": "1.3",
      }));

      for (let i = 1; i <= 7; i += 1) {
        const py = y0 + i * 39;
        const px = sideRight ? 114 + (i % 2) * 18 : 36 - (i % 2) * 18;
        const dir = sideRight ? -1 : 1;
        const rot = sideRight ? -32 + (i % 2) * 52 : 32 - (i % 2) * 52;
        const leafGroup = svgEl("g", { class: "fe-leaf fe-piv", transform: `rotate(${rot} ${px} ${py})` }, [
          svgEl("path", {
            d: `M${px},${py} Q${px + dir * 16},${py - 12} ${px + dir * 32},${py} Q${px + dir * 16},${py + 12} ${px},${py} Z`,
            fill: `url(#${leafGradId})`,
          }),
          svgEl("line", {
            x1: px, y1: py, x2: px + dir * 25, y2: py,
            stroke: "rgba(255,255,255,0.34)", "stroke-width": "1",
          }),
        ]);
        svg.appendChild(leafGroup);

        if (blossomColors && i % 2 === 0) {
          for (let k = 0; k < 6; k += 1) {
            const rad = Math.max(2.6, 8.2 - k * 0.9);
            svg.appendChild(svgEl("circle", {
              class: "fe-petal fe-piv",
              cx: px + dir * 10 + (k % 2 === 0 ? -3 : 3),
              cy: py + 14 + k * 9.5,
              r: String(rad),
              fill: k < 2 ? blossomColors[0] : k < 4 ? blossomColors[1] : blossomColors[2],
              opacity: String(0.92 - k * 0.06),
            }));
          }
        }
      }
    }
  }

  function buildVolumetricFireRail(svg, sideRight, glowId) {
    const defs = svg.querySelector("defs");
    const hazeId = sideRight ? "feFireHazeR" : "feFireHazeL";
    defs.appendChild(makeLinearGrad(
      hazeId,
      sideRight ? "100%" : "0%", "0%", sideRight ? "0%" : "100%", "0%",
      [["0%", "#d8260c", 0.62], ["50%", "#f56f18", 0.22], ["100%", "#f56f18", 0]],
    ));
    defs.appendChild(makeLinearGrad("feFlameOuter", "0%", "100%", "0%", "0%", [
      ["0%", "#b81d08", 0.94], ["55%", "#f2571b", 0.85], ["100%", "#ff9c38", 0.35],
    ]));
    defs.appendChild(makeLinearGrad("feFlameCore", "0%", "100%", "0%", "0%", [
      ["0%", "#ff8a1f", 0.95], ["65%", "#ffd769", 0.96], ["100%", "#fff9df", 0.9],
    ]));

    svg.appendChild(svgEl("rect", {
      x: sideRight ? "20" : "0", y: "0", width: "130", height: "900", fill: `url(#${hazeId})`,
    }));

    const dir = sideRight ? -1 : 1;
    for (let row = 0; row < 6; row += 1) {
      const cy = 898 - row * 138;
      const bx = sideRight ? 132 - (row % 2) * 16 : 18 + (row % 2) * 16;
      const g = svgEl("g", { class: "fe-flame fe-piv-bottom", filter: `url(#${glowId})` });
      g.appendChild(svgEl("path", {
        d: `M${bx - 30},${cy} C${bx - 32},${cy - 68} ${bx + dir * 28},${cy - 95} ${bx + dir * 16},${cy - 172} C${bx - dir * 8},${cy - 102} ${bx + 28},${cy - 54} ${bx + 30},${cy} Z`,
        fill: "url(#feFlameOuter)",
      }));
      g.appendChild(svgEl("path", {
        d: `M${bx - 16},${cy} C${bx - 14},${cy - 44} ${bx + dir * 18},${cy - 76} ${bx + dir * 10},${cy - 122} C${bx + 14},${cy - 66} ${bx + 15},${cy - 32} ${bx + 16},${cy} Z`,
        fill: "url(#feFlameCore)",
      }));
      svg.appendChild(g);
    }
  }

  function buildDiamondAndStar(svg, x, y, fillMain, glowId) {
    const g = svgEl("g", { class: "fe-diamond fe-piv", filter: `url(#${glowId})` });
    g.appendChild(svgEl("polygon", {
      points: `${x},${y - 16} ${x + 12},${y} ${x},${y + 16} ${x - 12},${y}`,
      fill: fillMain, stroke: "#fffaf0", "stroke-width": "1.2", opacity: "0.94",
    }));
    // Inner 3D crystal facets
    g.appendChild(svgEl("polygon", {
      points: `${x},${y - 16} ${x + 12},${y} ${x},${y - 3}`,
      fill: "rgba(255,255,255,0.48)",
    }));
    g.appendChild(svgEl("polygon", {
      points: `${x},${y + 16} ${x - 12},${y} ${x},${y + 3}`,
      fill: "rgba(70,28,90,0.28)",
    }));
    g.appendChild(svgEl("polygon", {
      points: `${x},${y - 6} ${x + 4.5},${y} ${x},${y + 6} ${x - 4.5},${y}`,
      fill: "#ffffff", opacity: "0.85",
    }));
    svg.appendChild(g);
  }

  function buildStarFlare(svg, x, y, r, fill, glowId) {
    const g = svgEl("g", { class: "fe-star fe-piv", filter: glowId ? `url(#${glowId})` : null });
    g.appendChild(svgEl("polygon", {
      points: `${x},${y - r} ${x + r * 0.22},${y - r * 0.22} ${x + r},${y} ${x + r * 0.22},${y + r * 0.22} ${x},${y + r} ${x - r * 0.22},${y + r * 0.22} ${x - r},${y} ${x - r * 0.22},${y - r * 0.22}`,
      fill, opacity: "0.95",
    }));
    g.appendChild(svgEl("circle", { cx: x, cy: y, r: String(r * 0.18), fill: "#ffffff", opacity: "0.9" }));
    svg.appendChild(g);
  }

  function createAnchoredSvg(cls, viewBox, preserveAspectRatio) {
    const svg = svgEl("svg", {
      class: `ambient-svg ${cls}`,
      viewBox,
      preserveAspectRatio,
      "aria-hidden": "true",
    });
    const defs = svgEl("defs");
    addGlowFilter(defs, "feSoftGlow", 4.0);
    svg.appendChild(defs);
    return svg;
  }

  function populateSideRail(svg, themeId, sideRight) {
    const defs = svg.querySelector("defs");
    const bx = sideRight ? 124 : 26;
    const dir = sideRight ? -1 : 1;

    if (themeId === "glicinas") {
      defs.appendChild(makeLinearGrad("feGlicLeaf", "0%", "0%", "100%", "100%", [
        ["0%", "#d8b4fe", 0.94], ["100%", "#7c58ba", 0.86],
      ]));
      buildBotanicalBranch(svg, sideRight, "rgba(74,54,108,0.92)", "feGlicLeaf", ["#f3e4ff", "#d4a6fc", "#a874e8"]);
    } else if (themeId === "fuego") {
      buildVolumetricFireRail(svg, sideRight, "feSoftGlow");
    } else if (themeId === "valle") {
      defs.appendChild(makeLinearGrad("feValleLeaf", "0%", "0%", "100%", "100%", [
        ["0%", "#a8f5b8", 0.95], ["100%", "#3b8a4e", 0.88],
      ]));
      buildBotanicalBranch(svg, sideRight, "rgba(48,96,54,0.94)", "feValleLeaf", null);
      svg.appendChild(svgEl("path", {
        class: "fe-draw fe-wave",
        d: `M${sideRight ? 10 : 0},868 Q75,846 140,868`,
        fill: "none", stroke: "#8de8fa", "stroke-width": "3.6", filter: "url(#feSoftGlow)",
      }));
    } else if (themeId === "lago") {
      defs.appendChild(makeLinearGrad("feCircuitGrad", "0%", "0%", "0%", "100%", [
        ["0%", "#60dcff", 0.9], ["50%", "#a8f4ff", 0.95], ["100%", "#2884c8", 0.7],
      ]));
      const lx = sideRight ? 126 : 24;
      svg.appendChild(svgEl("path", {
        class: "fe-draw",
        d: `M${lx},50 L${lx},260 L${lx + dir * 24},290 L${lx + dir * 24},580 L${lx},615 L${lx},860`,
        fill: "none", stroke: "url(#feCircuitGrad)", "stroke-width": "2.6", filter: "url(#feSoftGlow)",
      }));
      svg.appendChild(svgEl("line", {
        class: "fe-draw",
        x1: lx + dir * 10, y1: "110", x2: lx + dir * 10, y2: "810",
        stroke: "#60dcff", "stroke-width": "1.2", opacity: "0.45", "stroke-dasharray": "8 6",
      }));
      svg.appendChild(svgEl("circle", {
        class: "fe-node fe-piv", cx: lx, cy: "450", r: "6.5", fill: "#d6faff", filter: "url(#feSoftGlow)",
      }));
      for (let y = 135; y <= 780; y += 130) {
        svg.appendChild(svgEl("polygon", {
          class: "fe-star fe-piv",
          points: `${lx + dir * 22},${y - 9} ${lx + dir * 31},${y} ${lx + dir * 22},${y + 9} ${lx + dir * 13},${y}`,
          fill: "rgba(96,220,255,0.22)", stroke: "#8ae8ff", "stroke-width": "1.8",
        }));
      }
    } else if (themeId === "aldea") {
      defs.appendChild(makeLinearGrad("feAldeaLeaf", "0%", "0%", "100%", "100%", [
        ["0%", "#c8df78", 0.95], ["100%", "#6d8838", 0.9],
      ]));
      buildBotanicalBranch(svg, sideRight, "rgba(94,74,52,0.92)", "feAldeaLeaf", null);
    } else if (themeId === "proa" || themeId === "timon") {
      const rope = themeId === "timon" ? "#f4a85c" : "#f0be60";
      const wave = themeId === "timon" ? "#ffdc98" : "#72c0ba";
      svg.appendChild(svgEl("path", {
        class: "fe-draw fe-wave",
        d: `M${bx},60 C${bx + dir * 28},210 ${bx - dir * 20},380 ${bx},540 C${bx + dir * 26},680 ${bx - dir * 14},780 ${bx},870`,
        fill: "none", stroke: rope, "stroke-width": "4.2", filter: "url(#feSoftGlow)",
      }));
      svg.appendChild(svgEl("path", {
        class: "fe-draw fe-wave",
        d: `M${sideRight ? 15 : 0},872 Q75,834 145,872`,
        fill: "none", stroke: wave, "stroke-width": "4.4", opacity: "0.9", filter: "url(#feSoftGlow)",
      }));
    } else if (themeId === "tormenta") {
      for (let row = 0; row < 5; row += 1) {
        const y = 135 + row * 158;
        const g = svgEl("g", { class: "fe-cloud fe-piv", filter: "url(#feSoftGlow)" });
        g.appendChild(svgEl("circle", { cx: bx, cy: y, r: "28", fill: "rgba(196,164,245,0.12)", stroke: "#d4b8ff", "stroke-width": "2.2" }));
        g.appendChild(svgEl("circle", { cx: bx + dir * 16, cy: y - 10, r: "16", fill: "rgba(196,164,245,0.08)", stroke: "#e2d0ff", "stroke-width": "1.6" }));
        svg.appendChild(g);
      }
    } else if (themeId === "pokemon") {
      defs.appendChild(makeLinearGrad("feVoltGrad", "0%", "0%", "0%", "100%", [
        ["0%", "#fffce0", 1], ["50%", "#fada42", 0.95], ["100%", "#f59e0b", 0.85],
      ]));
      const pts = `${bx},95 ${bx + dir * 24},215 ${bx + dir * 4},250 ${bx + dir * 32},365 ${bx + dir * 8},415 ${bx + dir * 26},560 ${bx},715`;
      svg.appendChild(svgEl("polyline", {
        class: "fe-draw fe-volt-bolt", points: pts, fill: "none", stroke: "url(#feVoltGrad)",
        "stroke-width": "5", "stroke-linejoin": "round", filter: "url(#feSoftGlow)",
      }));
      svg.appendChild(svgEl("polyline", {
        class: "fe-draw fe-volt-bolt", points: pts, fill: "none", stroke: "#ffffff",
        "stroke-width": "1.6", "stroke-linejoin": "round", opacity: "0.9",
      }));
      for (let i = 0; i < 8; i += 1) {
        const gx = sideRight ? 142 - i * 14 : 8 + i * 14;
        const h = 48 + (i % 3) * 14;
        svg.appendChild(svgEl("path", {
          class: "fe-grass fe-piv-bottom",
          d: `M${gx - 5},900 Q${gx + dir * 6},${900 - h * 0.6} ${gx + dir * 4},${900 - h} Q${gx + 6},${900 - h * 0.45} ${gx + 5},900 Z`,
          fill: i % 2 === 0 ? "#6ee774" : "#44a84e", opacity: "0.9",
        }));
      }
    } else if (themeId === "espacio") {
      for (const cy of [150, 760]) {
        const cx = sideRight ? 96 : 54;
        svg.appendChild(svgEl("circle", {
          class: "fe-orbit fe-piv", cx, cy, r: "34", fill: "none", stroke: "#a4ec58",
          "stroke-width": "2.4", "stroke-dasharray": "40 24", filter: "url(#feSoftGlow)",
        }));
        svg.appendChild(svgEl("circle", {
          class: "fe-orbit-rev fe-piv", cx, cy, r: "20", fill: "none", stroke: "#62dcf6",
          "stroke-width": "2", "stroke-dasharray": "24 18",
        }));
        svg.appendChild(svgEl("circle", { cx, cy, r: "4.5", fill: "#dcfa8e" }));
      }
      for (let i = 0; i < 6; i += 1) {
        buildStarFlare(svg, bx + dir * (i % 2) * 18, 250 + i * 75, 9, "#dcfa8e", "feSoftGlow");
      }
    } else if (themeId === "castillo") {
      [140, 310, 480, 650, 810].forEach((y, idx) => {
        buildDiamondAndStar(svg, bx + dir * 8, y, idx % 2 === 0 ? "#f8bce0" : "#c8e5ff", "feSoftGlow");
        if (idx < 4) {
          buildStarFlare(svg, bx + dir * 24, y + 85, 10, "#ffe494", "feSoftGlow");
        }
      });
    } else {
      svg.appendChild(svgEl("line", {
        class: "fe-draw", x1: bx, y1: "90", x2: bx, y2: "820",
        stroke: "#8eb2e6", "stroke-width": "1.8", opacity: "0.58",
      }));
      for (const rad of [38, 64, 90]) {
        svg.appendChild(svgEl("path", {
          class: "fe-draw fe-cloud fe-piv",
          d: sideRight
            ? `M${150 - rad},900 A${rad},${rad} 0 0,1 150,${900 - rad}`
            : `M0,${900 - rad} A${rad},${rad} 0 0,1 ${rad},900`,
          fill: "none", stroke: "#dce3f0", "stroke-width": "1.8", opacity: "0.68", filter: "url(#feSoftGlow)",
        }));
      }
      for (let i = 0; i < 4; i += 1) {
        buildStarFlare(svg, bx, 210 + i * 165, 7, "#dce3f0", "feSoftGlow");
      }
    }
  }

  function populateTopCanopy(svg, themeId) {
    const hasTop = ["glicinas", "valle", "aldea", "proa", "timon", "castillo", "neutral"].includes(themeId);
    if (!hasTop) return;

    if (themeId === "glicinas" || themeId === "valle" || themeId === "aldea") {
      const vineCol = themeId === "glicinas" ? "#6c4e98" : themeId === "valle" ? "#3b7644" : "#624e38";
      const leafCol = themeId === "glicinas" ? "#c498f5" : themeId === "valle" ? "#84e898" : "#a4c25e";
      const blossomCol = themeId === "glicinas" ? "#dbb4fe" : null;
      svg.appendChild(svgEl("path", {
        class: "fe-draw", d: "M0,12 Q360,46 720,16 T1440,14",
        fill: "none", stroke: vineCol, "stroke-width": "3.6",
      }));
      for (let x = 110; x <= 1330; x += 120) {
        const y = 16 + Math.sin(x * 0.01) * 10;
        svg.appendChild(svgEl("ellipse", {
          class: "fe-leaf fe-piv-top", cx: x, cy: y + 4, rx: "12", ry: "5", fill: leafCol,
          transform: `rotate(${x % 240 === 0 ? 22 : -22} ${x} ${y + 4})`,
        }));
        if (blossomCol && x % 240 === 110) {
          for (let k = 0; k < 5; k += 1) {
            svg.appendChild(svgEl("circle", {
              class: "fe-petal fe-piv", cx: x, cy: y + 12 + k * 8.5,
              r: String(Math.max(2.4, 6.2 - k)), fill: blossomCol, opacity: "0.9",
            }));
          }
        }
      }
    } else if (themeId === "proa" || themeId === "timon") {
      const rope = themeId === "timon" ? "#f4a85c" : "#f0be60";
      svg.appendChild(svgEl("path", {
        class: "fe-draw fe-wave", d: "M0,18 Q180,46 360,18 T720,18 T1080,18 T1440,18",
        fill: "none", stroke: rope, "stroke-width": "3.8", filter: "url(#feSoftGlow)",
      }));
    } else if (themeId === "castillo") {
      svg.appendChild(svgEl("path", {
        class: "fe-draw", d: "M0,12 Q360,42 720,14 T1440,12",
        fill: "none", stroke: "rgba(244,166,206,0.55)", "stroke-width": "2.4",
      }));
      [340, 720, 1100].forEach((x, idx) => {
        buildDiamondAndStar(svg, x, 26, idx % 2 === 0 ? "#f8bce0" : "#c8e5ff", "feSoftGlow");
      });
      [210, 530, 910, 1230].forEach((x) => {
        buildStarFlare(svg, x, 28, 9, "#ffe494", "feSoftGlow");
      });
    } else {
      svg.appendChild(svgEl("path", {
        class: "fe-draw", d: "M120,14 Q720,38 1320,14",
        fill: "none", stroke: "rgba(142,178,230,0.42)", "stroke-width": "1.6",
      }));
    }
  }

  /* ---- High-DPI Peripheral Canvas Particles (edges only, zero center clutter) ---- */

  function startAmbientCanvas(host, themeId) {
    stopAmbientCanvas();
    if (isReducedMotion()) return;
    const canvas = host.querySelector(".ambient-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const paletteMap = {
      fuego: ["#ff5722", "#ffb74d", "#fff59d"],
      glicinas: ["#e4c4ff", "#c498f5", "#ffffff"],
      valle: ["#9af5ae", "#72e8fa", "#e8ffea"],
      lago: ["#60dcff", "#b8f6ff", "#ffffff"],
      aldea: ["#d68652", "#b8d068", "#fff0d6"],
      proa: ["#f0be60", "#72c0ba", "#fff4dc"],
      timon: ["#f4a85c", "#ffdc98", "#fff0db"],
      tormenta: ["#c4a4f5", "#9f84ea", "#efe4ff"],
      pokemon: ["#fada42", "#fff59d", "#74dc78"],
      espacio: ["#a4ec58", "#62dcf6", "#ffffff"],
      castillo: ["#f8bce0", "#ffe494", "#c8e5ff"],
      neutral: ["#8eb2e6", "#dce3f0", "#ffffff"],
    };
    const colors = paletteMap[themeId] || paletteMap.neutral;
    const particleCount = 26;
    const particles = [];

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const spawn = (randomY = false) => {
      const band = Math.min(130, Math.max(46, width * 0.095));
      const leftSide = Math.random() < 0.5;
      const x = leftSide ? Math.random() * band : width - Math.random() * band;
      const rises = themeId === "fuego" || themeId === "lago" || themeId === "pokemon";
      const y = randomY ? Math.random() * height : rises ? height + 12 : -12;
      return {
        x,
        y,
        r: 1.6 + Math.random() * 2.8,
        vx: (Math.random() - 0.5) * 0.45,
        vy: rises ? -(0.45 + Math.random() * 1.15) : 0.35 + Math.random() * 0.85,
        alpha: 0.25 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        color: colors[Math.floor(Math.random() * colors.length)],
      };
    };

    for (let i = 0; i < particleCount; i += 1) particles.push(spawn(true));

    const tick = () => {
      if (isReducedMotion() || document.hidden) {
        canvasRaf = null;
        return;
      }
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.phase += 0.03;
        p.x += p.vx + Math.sin(p.phase) * 0.28;
        p.y += p.vy;

        if (p.y < -20 || p.y > height + 20) {
          particles[i] = spawn(false);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(p.phase * 1.4));
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        if (themeId === "glicinas") {
          ctx.ellipse(p.x, p.y, p.r * 1.6, p.r * 0.8, p.phase, 0, Math.PI * 2);
        } else {
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }
      canvasRaf = window.requestAnimationFrame(tick);
    };

    const onVis = () => {
      if (!document.hidden && canvasRaf === null && !isReducedMotion()) {
        canvasRaf = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVis);
    canvasCleanup = () => {
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
      ctx.clearRect(0, 0, width, height);
    };

    if (!document.hidden) canvasRaf = window.requestAnimationFrame(tick);
  }

  function runAmbientAnime(host, themeId) {
    activeAmbientAnims.forEach((anim) => {
      try {
        anim?.cancel?.();
      } catch {
        /* ignore */
      }
    });
    activeAmbientAnims = [];
    const anime = getAnime();
    if (!anime || isReducedMotion()) return;

    const { animate, stagger, svg: animeSvg, utils } = anime;
    const drawTargets = host.querySelectorAll(".fe-draw");
    if (drawTargets.length && typeof animeSvg?.createDrawable === "function") {
      try {
        activeAmbientAnims.push(animate(animeSvg.createDrawable(drawTargets), {
          draw: ["0 0", "0 1"],
          duration: 950,
          delay: stagger(80),
          ease: "outExpo",
        }));
      } catch {
        /* ignore */
      }
    }

    const pushLoop = (selector, opts) => {
      const nodes = host.querySelectorAll(selector);
      if (nodes.length) activeAmbientAnims.push(animate(nodes, opts));
    };

    pushLoop(".fe-flame", {
      scaleY: () => [0.9, utils.random(1.06, 1.18)],
      scaleX: () => [0.94, utils.random(1.02, 1.09)],
      skewX: () => [utils.random(-5, -1), utils.random(1, 5)],
      opacity: [0.78, 1],
      duration: () => utils.random(680, 1200),
      delay: stagger(95),
      alternate: true,
      loop: true,
      ease: "inOutSine",
    });

    pushLoop(".fe-leaf", {
      rotate: () => [utils.random(-5, -1), utils.random(2, 6)],
      translateX: [0, 5],
      duration: 2400,
      delay: stagger(75),
      alternate: true,
      loop: true,
      ease: "inOutSine",
    });

    pushLoop(".fe-petal", {
      translateY: [0, 72],
      translateX: () => [0, utils.random(-14, 16)],
      rotate: () => [0, utils.random(40, 120)],
      opacity: [0.22, 0.94, 0.22],
      duration: () => utils.random(3000, 4600),
      delay: stagger(150),
      loop: true,
      ease: "inOutQuad",
    });

    pushLoop(".fe-diamond", {
      scale: [0.84, 1.18],
      rotate: [-8, 10],
      opacity: [0.62, 1],
      duration: 1750,
      delay: stagger(120, { from: "center" }),
      alternate: true,
      loop: true,
      ease: "inOutQuad",
    });

    pushLoop(".fe-star", {
      scale: [0.65, 1.3],
      rotate: [0, 45],
      opacity: [0.48, 1],
      duration: 1600,
      delay: stagger(90),
      alternate: true,
      loop: true,
      ease: "inOutSine",
    });

    pushLoop(".fe-orbit", {
      rotate: [0, 360],
      duration: 10500,
      loop: true,
      ease: "linear",
    });

    pushLoop(".fe-orbit-rev", {
      rotate: [360, 0],
      duration: 7200,
      loop: true,
      ease: "linear",
    });

    pushLoop(".fe-node", {
      translateY: [-280, 280],
      scale: [0.85, 1.28],
      opacity: [0.45, 1, 0.45],
      duration: 3000,
      delay: stagger(320),
      alternate: true,
      loop: true,
      ease: "inOutCubic",
    });

    pushLoop(".fe-cloud", {
      translateY: [-8, 8],
      translateX: [-5, 6],
      opacity: [0.65, 0.98],
      duration: 2800,
      delay: stagger(130),
      alternate: true,
      loop: true,
      ease: "inOutSine",
    });

    pushLoop(".fe-volt-bolt", {
      opacity: [0.58, 1, 0.72, 1],
      scale: [0.99, 1.02],
      duration: 1100,
      alternate: true,
      loop: true,
      ease: "inOutQuad",
    });

    pushLoop(".fe-grass", {
      skewX: [-7, 7],
      duration: 1650,
      delay: stagger(70),
      alternate: true,
      loop: true,
      ease: "inOutSine",
    });

    pushLoop(".fe-wave", {
      translateY: [-4, 4],
      duration: 2500,
      delay: stagger(160),
      alternate: true,
      loop: true,
      ease: "inOutSine",
    });

    if (!themeId) return;
  }

  function setAmbientFrame(themeId) {
    let host = document.querySelector("#ambient-frame");
    if (!host) {
      host = el("div", { id: "ambient-frame", class: "ambient-frame", "aria-hidden": "true" });
      document.body.appendChild(host);
    }
    const cleanId = themeId || "neutral";
    host.dataset.theme = cleanId;

    const canvas = el("canvas", { class: "ambient-canvas", "aria-hidden": "true" });
    const leftSvg = createAnchoredSvg("ambient-rail ambient-rail-left", "0 0 150 900", "xMinYMid slice");
    const rightSvg = createAnchoredSvg("ambient-rail ambient-rail-right", "0 0 150 900", "xMaxYMid slice");
    const topSvg = createAnchoredSvg("ambient-canopy", "0 0 1440 120", "xMidYMin slice");

    populateSideRail(leftSvg, cleanId, false);
    populateSideRail(rightSvg, cleanId, true);
    populateTopCanopy(topSvg, cleanId);

    host.replaceChildren(canvas, leftSvg, rightSvg, topSvg);
    runAmbientAnime(host, cleanId);
    startAmbientCanvas(host, cleanId);
  }

  /* ---- Choreographed Anime.js 4.2.2 Multi-Stage Glowing Theme Transitions ---- */

  function buildTransitionSvg(themeId) {
    const svg = svgEl("svg", { viewBox: "0 0 1440 900", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" });
    const defs = svgEl("defs");
    addGlowFilter(defs, "feTransGlow", 5.5);
    svg.appendChild(defs);

    const bgVeils = {
      neutral: "rgba(13, 19, 34, 0.92)",
      glicinas: "rgba(15, 19, 46, 0.92)",
      fuego: "rgba(32, 10, 10, 0.92)",
      valle: "rgba(12, 34, 40, 0.92)",
      lago: "rgba(9, 28, 48, 0.92)",
      aldea: "rgba(34, 20, 16, 0.92)",
      proa: "rgba(28, 20, 14, 0.92)",
      timon: "rgba(32, 18, 16, 0.92)",
      tormenta: "rgba(24, 16, 40, 0.92)",
      pokemon: "rgba(14, 28, 20, 0.92)",
      espacio: "rgba(9, 20, 42, 0.92)",
      castillo: "rgba(38, 24, 52, 0.92)",
    };
    svg.appendChild(svgEl("rect", { class: "fe-trans-veil", x: "0", y: "0", width: "1440", height: "900", fill: bgVeils[themeId] || bgVeils.neutral }));

    const addParticleBurst = (count, makeNode) => {
      for (let i = 0; i < count; i += 1) {
        const px = 140 + ((i * 117) % 1160);
        const py = 160 + ((i * 173) % 580);
        svg.appendChild(makeNode(px, py, i));
      }
    };

    if (themeId === "glicinas") {
      svg.appendChild(svgEl("path", { class: "fe-trans-stroke", d: "M-60,720 Q600,260 1500,150", fill: "none", stroke: "#c498f5", "stroke-width": "14", filter: "url(#feTransGlow)" }));
      svg.appendChild(svgEl("path", { class: "fe-trans-stroke", d: "M-60,540 Q720,380 1500,260", fill: "none", stroke: "#f0dbff", "stroke-width": "5", filter: "url(#feTransGlow)" }));
      addParticleBurst(14, (px, py, i) => svgEl("ellipse", {
        class: "fe-trans-item", cx: px, cy: py, rx: "16", ry: "7",
        fill: i % 2 === 0 ? "#d2a6fc" : "#98c688", filter: "url(#feTransGlow)",
      }));
    } else if (themeId === "fuego") {
      svg.appendChild(svgEl("path", { class: "fe-trans-stroke", d: "M-60,740 Q560,180 1500,440", fill: "none", stroke: "#f57a2e", "stroke-width": "26", filter: "url(#feTransGlow)" }));
      svg.appendChild(svgEl("path", { class: "fe-trans-stroke", d: "M-60,740 Q560,180 1500,440", fill: "none", stroke: "#ffe999", "stroke-width": "7", filter: "url(#feTransGlow)" }));
      addParticleBurst(16, (px, py, i) => svgEl("circle", {
        class: "fe-trans-item", cx: px, cy: py, r: String(5 + (i % 4) * 2),
        fill: i % 2 === 0 ? "#ffbe56" : "#ff6b35", filter: "url(#feTransGlow)",
      }));
    } else if (themeId === "valle" || themeId === "lago") {
      const col = themeId === "lago" ? "#60dcff" : "#76d698";
      svg.appendChild(svgEl("ellipse", { class: "fe-trans-stroke", cx: "720", cy: "450", rx: "440", ry: "160", fill: "none", stroke: col, "stroke-width": "5", filter: "url(#feTransGlow)" }));
      svg.appendChild(svgEl("ellipse", { class: "fe-trans-stroke", cx: "720", cy: "450", rx: "240", ry: "88", fill: "none", stroke: "#c3f4ff", "stroke-width": "3", filter: "url(#feTransGlow)" }));
      addParticleBurst(12, (px, py) => svgEl("rect", {
        class: "fe-trans-item", x: px, y: py, width: "22", height: "22",
        fill: "none", stroke: col, "stroke-width": "3", filter: "url(#feTransGlow)",
      }));
    } else if (themeId === "aldea") {
      svg.appendChild(svgEl("path", { class: "fe-trans-stroke", d: "M-40,560 Q480,320 960,520 T1500,320", fill: "none", stroke: "#d68652", "stroke-width": "10", filter: "url(#feTransGlow)" }));
      addParticleBurst(14, (px, py) => svgEl("ellipse", {
        class: "fe-trans-item", cx: px, cy: py, rx: "18", ry: "7", fill: "#a4bc62", filter: "url(#feTransGlow)",
      }));
    } else if (themeId === "proa" || themeId === "timon") {
      svg.appendChild(svgEl("path", { class: "fe-trans-stroke", d: "M-60,640 Q520,280 1500,520", fill: "none", stroke: themeId === "proa" ? "#72c0ba" : "#f4a85c", "stroke-width": "24", filter: "url(#feTransGlow)" }));
      svg.appendChild(svgEl("path", { class: "fe-trans-stroke", d: "M-60,640 Q520,280 1500,520", fill: "none", stroke: "#ffdc98", "stroke-width": "6", filter: "url(#feTransGlow)" }));
      addParticleBurst(12, (px, py, i) => svgEl("circle", {
        class: "fe-trans-item", cx: px, cy: py, r: "7",
        fill: i % 2 === 0 ? "#ffdc98" : "#72c0ba", filter: "url(#feTransGlow)",
      }));
    } else if (themeId === "tormenta") {
      for (let k = 0; k < 3; k += 1) {
        svg.appendChild(svgEl("path", {
          class: "fe-trans-stroke",
          d: `M-40,${260 + k * 140} Q460,${140 + k * 140} 960,${340 + k * 90} T1480,${240 + k * 120}`,
          fill: "none", stroke: "#c4a4f5", "stroke-width": "8", filter: "url(#feTransGlow)",
        }));
      }
      addParticleBurst(12, (px, py) => svgEl("circle", {
        class: "fe-trans-item", cx: px, cy: py, r: "14",
        fill: "none", stroke: "#c4a4f5", "stroke-width": "2.4", filter: "url(#feTransGlow)",
      }));
    } else if (themeId === "pokemon") {
      svg.appendChild(svgEl("polyline", {
        class: "fe-trans-stroke",
        points: "720,40 780,320 675,360 765,640 695,860",
        fill: "none", stroke: "#fada42", "stroke-width": "12", "stroke-linejoin": "round", filter: "url(#feTransGlow)",
      }));
      svg.appendChild(svgEl("polyline", {
        class: "fe-trans-stroke",
        points: "720,40 780,320 675,360 765,640 695,860",
        fill: "none", stroke: "#fffce0", "stroke-width": "4",
      }));
      addParticleBurst(12, (px, py) => svgEl("polygon", {
        class: "fe-trans-item",
        points: `${px},${py - 12} ${px + 4},${py - 2} ${px + 12},${py} ${px + 4},${py + 2} ${px},${py + 12} ${px - 4},${py + 2} ${px - 12},${py} ${px - 4},${py - 2}`,
        fill: "#fada42", filter: "url(#feTransGlow)",
      }));
    } else if (themeId === "espacio") {
      svg.appendChild(svgEl("ellipse", { class: "fe-trans-stroke", cx: "720", cy: "450", rx: "480", ry: "180", fill: "none", stroke: "#a4ec58", "stroke-width": "6", filter: "url(#feTransGlow)" }));
      addParticleBurst(14, (px, py) => svgEl("polygon", {
        class: "fe-trans-item",
        points: `${px},${py - 12} ${px + 3},${py - 3} ${px + 12},${py} ${px + 3},${py + 3} ${px},${py + 12} ${px - 3},${py + 3} ${px - 12},${py} ${px - 3},${py - 3}`,
        fill: "#dcfa8e", filter: "url(#feTransGlow)",
      }));
    } else if (themeId === "castillo") {
      svg.appendChild(svgEl("path", { class: "fe-trans-stroke", d: "M-40,540 Q520,340 1020,500 T1500,360", fill: "none", stroke: "#f4a6ce", "stroke-width": "14", filter: "url(#feTransGlow)" }));
      addParticleBurst(14, (px, py, i) => svgEl("polygon", {
        class: "fe-trans-item",
        points: `${px},${py - 15} ${px + 10},${py} ${px},${py + 15} ${px - 10},${py}`,
        fill: i % 2 === 0 ? "#fadc92" : "#f8bce0", stroke: "#fff7e6", "stroke-width": "1.5", filter: "url(#feTransGlow)",
      }));
    } else {
      svg.appendChild(svgEl("path", {
        class: "fe-trans-stroke",
        d: "M-60,760 Q580,220 1500,120",
        fill: "none", stroke: "#8eb2e6", "stroke-width": "24", filter: "url(#feTransGlow)", "stroke-linecap": "round",
      }));
      svg.appendChild(svgEl("path", {
        class: "fe-trans-stroke",
        d: "M-60,760 Q580,220 1500,120",
        fill: "none", stroke: "#dce3f0", "stroke-width": "6", "stroke-linecap": "round",
      }));
      addParticleBurst(12, (px, py) => svgEl("polygon", {
        class: "fe-trans-item",
        points: `${px},${py - 10} ${px + 3},${py - 3} ${px + 10},${py} ${px + 3},${py + 3} ${px},${py + 10} ${px - 3},${py + 3} ${px - 10},${py} ${px - 3},${py - 3}`,
        fill: "#dce3f0", filter: "url(#feTransGlow)",
      }));
    }

    return svg;
  }

  function ensureTransitionOverlay(themeId) {
    let overlay = document.querySelector("#theme-transition");
    if (!overlay) {
      overlay = el("div", { id: "theme-transition", class: "theme-transition", "aria-hidden": "true" });
      document.body.appendChild(overlay);
    }
    if (pendingMidpoint) {
      const flush = pendingMidpoint;
      pendingMidpoint = null;
      flush();
    }
    if (activeTransitionTl?.cancel) activeTransitionTl.cancel();
    if (transitionTimer) {
      window.clearTimeout(transitionTimer);
      transitionTimer = null;
    }
    overlay.replaceChildren(buildTransitionSvg(themeId || "neutral"));
    overlay.classList.add("is-active");
    overlay.style.opacity = "1";
    return overlay;
  }

  function playTransitionExit(themeId, onCovered) {
    if (isReducedMotion()) {
      onCovered?.();
      return;
    }
    const overlay = ensureTransitionOverlay(themeId);
    const anime = getAnime();
    if (anime && typeof anime.createTimeline === "function") {
      const { createTimeline, stagger, svg: animeSvg, utils } = anime;
      const strokes = overlay.querySelectorAll(".fe-trans-stroke");
      const items = overlay.querySelectorAll(".fe-trans-item");
      const veil = overlay.querySelector(".fe-trans-veil");

      const tl = createTimeline({
        onComplete: () => {
          activeTransitionTl = null;
          onCovered?.();
        },
      });
      if (veil) tl.add(veil, { opacity: [0, 1], duration: 220, ease: "outCubic" }, 0);
      if (strokes.length && typeof animeSvg?.createDrawable === "function") {
        tl.add(animeSvg.createDrawable(strokes), {
          draw: ["0 0", "0 1"],
          duration: 300,
          delay: stagger(35),
          ease: "outExpo",
        }, 30);
      }
      if (items.length) {
        tl.add(items, {
          scale: [0.2, 1.08],
          rotate: () => utils.random(-55, 55),
          opacity: [0, 0.92],
          duration: 280,
          delay: stagger(16, { from: "center" }),
          ease: "outExpo",
        }, 60);
      }
      activeTransitionTl = tl;
    } else {
      transitionTimer = window.setTimeout(() => onCovered?.(), 160);
    }
  }

  function playTransitionReveal(themeId) {
    if (isReducedMotion()) return;
    const overlay = ensureTransitionOverlay(themeId);
    const finish = () => {
      overlay.classList.remove("is-active");
      overlay.style.opacity = "0";
      activeTransitionTl = null;
    };

    const anime = getAnime();
    if (anime && typeof anime.createTimeline === "function") {
      const { createTimeline, stagger, svg: animeSvg, utils } = anime;
      const strokes = overlay.querySelectorAll(".fe-trans-stroke");
      const items = overlay.querySelectorAll(".fe-trans-item");
      const veil = overlay.querySelector(".fe-trans-veil");

      const tl = createTimeline({ onComplete: finish });
      if (strokes.length && typeof animeSvg?.createDrawable === "function") {
        tl.add(animeSvg.createDrawable(strokes), {
          draw: ["0 1", "1 1"],
          duration: 320,
          delay: stagger(30),
          ease: "inOutCubic",
        }, 0);
      }
      if (items.length) {
        tl.add(items, {
          scale: [1.08, 0],
          rotate: () => utils.random(-45, 45),
          opacity: [0.92, 0],
          duration: 280,
          delay: stagger(14, { from: "center" }),
          ease: "inQuad",
        }, 20);
      }
      if (veil) tl.add(veil, { opacity: [1, 0], duration: 280, ease: "inCubic" }, 110);
      activeTransitionTl = tl;
    } else {
      transitionTimer = window.setTimeout(finish, 200);
    }
  }

  function playTransition(themeId, onMidpoint) {
    if (isReducedMotion()) {
      onMidpoint?.();
      return;
    }
    const overlay = ensureTransitionOverlay(themeId);

    let fired = false;
    const fireOnce = () => {
      if (fired) return;
      fired = true;
      if (pendingMidpoint === fireOnce) pendingMidpoint = null;
      onMidpoint?.();
    };
    pendingMidpoint = fireOnce;

    const finish = () => {
      if (transitionTimer) {
        window.clearTimeout(transitionTimer);
        transitionTimer = null;
      }
      fireOnce();
      overlay.classList.remove("is-active");
      overlay.style.opacity = "0";
      activeTransitionTl = null;
    };

    const anime = getAnime();
    if (anime && typeof anime.createTimeline === "function") {
      const { createTimeline, stagger, svg: animeSvg, utils } = anime;
      const strokes = overlay.querySelectorAll(".fe-trans-stroke");
      const items = overlay.querySelectorAll(".fe-trans-item");
      const veil = overlay.querySelector(".fe-trans-veil");

      const tl = createTimeline({ onComplete: finish });
      if (veil) tl.add(veil, { opacity: [0, 1], duration: 220, ease: "outCubic" }, 0);
      if (strokes.length && typeof animeSvg?.createDrawable === "function") {
        try {
          const drawable = animeSvg.createDrawable(strokes);
          tl.add(drawable, { draw: ["0 0", "0 1"], duration: 340, delay: stagger(40), ease: "outExpo" }, 40);
          tl.add(drawable, { draw: ["0 1", "1 1"], duration: 300, ease: "inQuad" }, 420);
        } catch {
          /* keep transition progressing even if SVG drawable skips */
        }
      }
      if (items.length) {
        tl.add(items, {
          scale: [0.2, 1.25, 0],
          rotate: () => utils.random(-90, 90),
          translateX: () => utils.random(-55, 55),
          translateY: () => utils.random(-45, 45),
          opacity: [0, 1, 0],
          duration: 540,
          delay: stagger(20, { from: "center" }),
          ease: "outExpo",
        }, 90);
      }
      tl.call(fireOnce, 350);
      transitionTimer = window.setTimeout(fireOnce, 380);
      if (veil) tl.add(veil, { opacity: [1, 0], duration: 260, ease: "inCubic" }, 490);
      activeTransitionTl = tl;
    } else {
      overlay.style.opacity = "1";
      transitionTimer = window.setTimeout(finish, 280);
    }
  }

  /* ---- Hero Entrance, Apple / animejs.com Bidirectional Scroll Assembly & Dialogs ---- */

  function animateHeroEntrance(rootSelector = ".hero") {
    const anime = getAnime();
    const hero = document.querySelector(rootSelector);
    if (!anime || !hero || isReducedMotion()) return;

    if (activeHeroTl?.cancel) activeHeroTl.cancel();
    const { createTimeline, stagger, spring } = anime;
    const copyChildren = hero.querySelectorAll(".hero-copy > *");
    const accentLine = hero.querySelector(".hero-accent-line");
    const showcase = hero.querySelector(".hero-showcase");
    const backdropImg = hero.querySelector(".hero-backdrop img");

    const tl = createTimeline();
    if (backdropImg) tl.add(backdropImg, { scale: [1.06, 1], duration: 760, ease: "outCubic" }, 0);
    if (copyChildren.length) {
      tl.add(copyChildren, {
        translateY: [24, 0], opacity: [0, 1], duration: 560, delay: stagger(65), ease: "outExpo",
      }, 40);
    }
    if (accentLine) tl.add(accentLine, { scaleX: [0, 1], duration: 460, ease: "outExpo" }, 150);
    if (showcase) {
      tl.add(showcase, {
        scale: [0.92, 1], translateY: [26, 0], opacity: [0.35, 1],
        ease: spring({ bounce: 0.22, duration: 640 }),
      }, 90);
    }
    activeHeroTl = tl;
  }

  function setupScrollChoreography(container = document) {
    clearScrollChoreography();
    const anime = getAnime();
    if (!anime || isReducedMotion() || typeof anime.onScroll !== "function" || typeof anime.createTimeline !== "function") {
      return;
    }

    const { createTimeline, stagger, onScroll } = anime;

    // 1. Hero scroll-out parallax & disassembly (reverses seamlessly back to 100% when scrolling up!)
    const hero = container.querySelector(".hero");
    if (hero) {
      const scrollObs = onScroll({
        target: hero,
        enter: "top top",
        leave: "bottom top",
        sync: 0.35,
      });
      const heroTl = createTimeline({ autoplay: scrollObs });
      const hBg = hero.querySelector(".hero-backdrop img");
      const hCopy = hero.querySelector(".hero-copy");
      const hWrap = hero.querySelector(".hero-showcase-wrap");
      if (hBg) heroTl.add(hBg, { translateY: [0, 72], scale: [1, 1.12], ease: "linear" }, 0);
      if (hCopy) heroTl.add(hCopy, { translateY: [0, -48], opacity: [1, 0.14], ease: "linear" }, 0);
      if (hWrap) heroTl.add(hWrap, { translateY: [0, -32], scale: [1, 0.91], rotateX: [0, 7], ease: "linear" }, 0);
      activeScrollAnims.push({ tl: heroTl, scrollObs });
    }

    // 2. Section headings assemble from left/bottom/right and split apart in reverse on scroll-up
    container.querySelectorAll(".section-heading").forEach((heading) => {
      const eyebrow = heading.querySelector(".eyebrow");
      const h2 = heading.querySelector("h2");
      const desc = heading.querySelector("p:not(.eyebrow)");
      const scrollObs = onScroll({
        target: heading,
        enter: "bottom top",
        leave: "76% top",
        sync: 0.38,
      });
      const tl = createTimeline({ autoplay: scrollObs });
      if (eyebrow) tl.add(eyebrow, { translateX: [-44, 0], opacity: [0.1, 1], ease: "outCubic" }, 0);
      if (h2) tl.add(h2, { translateY: [42, 0], scale: [0.93, 1], opacity: [0.1, 1], ease: "outCubic" }, 60);
      if (desc) tl.add(desc, { translateX: [44, 0], opacity: [0.1, 1], ease: "outCubic" }, 80);
      activeScrollAnims.push({ tl, scrollObs });
    });

    // 3. Multi-part 3D card assembly on scroll-down / disassembly on scroll-up (skip hidden collapsed cards)
    container.querySelectorAll(".category-card, .piece-card").forEach((card) => {
      if (window.getComputedStyle(card).display === "none") return;

      const artImg = card.querySelector(".category-card-art img, .piece-visual img");
      const innerParts = card.querySelectorAll(".category-card-body > *, .piece-meta-row, .piece-info > *");

      const scrollObs = onScroll({
        target: card,
        enter: "bottom top",
        leave: "78% top",
        sync: 0.4,
      });
      const tl = createTimeline({ autoplay: scrollObs });

      tl.add(card, {
        translateY: [74, 0],
        scale: [0.86, 1],
        rotateX: [16, 0],
        opacity: [0.05, 1],
        duration: 420,
        ease: "outCubic",
      }, 0);

      if (artImg) {
        tl.add(artImg, {
          scale: [1.22, 1],
          opacity: [0.38, 1],
          duration: 460,
          ease: "outCubic",
        }, 40);
      }

      if (innerParts.length) {
        tl.add(innerParts, {
          translateY: [26, 0],
          opacity: [0.05, 1],
          duration: 360,
          delay: stagger(55),
          ease: "outCubic",
        }, 90);
      }

      activeScrollAnims.push({ tl, scrollObs });
    });

    // 4. Bottom actions & footer reversible arrival
    container.querySelectorAll(".grid-actions, .site-footer").forEach((block) => {
      const scrollObs = onScroll({
        target: block,
        enter: "bottom top",
        leave: "92% top",
        sync: 0.35,
      });
      const tl = createTimeline({ autoplay: scrollObs });
      tl.add(block, { translateY: [28, 0], opacity: [0.3, 1], ease: "outCubic" }, 0);
      activeScrollAnims.push({ tl, scrollObs });
    });
  }

  function animateCardsStagger(nodes) {
    const anime = getAnime();
    if (!anime || isReducedMotion()) return;
    const list = Array.isArray(nodes) ? nodes : [...(nodes || [])];
    if (!list.length) return;
    anime.animate(list, {
      translateY: [24, 0],
      scale: [0.94, 1],
      opacity: [0, 1],
      duration: 480,
      delay: anime.stagger(55),
      ease: "outExpo",
    });
  }

  function openAnimatedDialog(dialogEl, onAfterOpen) {
    if (!dialogEl) return;
    if (!dialogEl.open && typeof dialogEl.showModal === "function") {
      dialogEl.showModal();
    }
    const anime = getAnime();
    const panel = dialogEl.querySelector(".piece-panel") || dialogEl;
    if (!anime || isReducedMotion()) {
      panel.style.opacity = "";
      panel.style.transform = "";
      onAfterOpen?.();
      return;
    }

    const { createTimeline, stagger, spring } = anime;
    panel.style.opacity = "";
    panel.style.transform = "";
    const tl = createTimeline({ onComplete: () => onAfterOpen?.() });
    tl.add(panel, {
      scale: [0.88, 1],
      translateY: [28, 0],
      opacity: [0, 1],
      ease: spring({ bounce: 0.24, duration: 520 }),
    }, 0);

    const artImg = dialogEl.querySelector(".preview-art img");
    if (artImg) {
      tl.add(artImg, { scale: [1.08, 1], duration: 520, ease: "outExpo" }, 50);
    }
    const copyItems = dialogEl.querySelectorAll(".preview-copy > *");
    if (copyItems.length) {
      tl.add(copyItems, {
        translateY: [16, 0],
        opacity: [0, 1],
        duration: 420,
        delay: stagger(45),
        ease: "outExpo",
      }, 80);
    }
  }

  function closeAnimatedDialog(dialogEl, onAfterClose) {
    if (!dialogEl || !dialogEl.open || closingDialogs.has(dialogEl)) return;
    const anime = getAnime();
    const panel = dialogEl.querySelector(".piece-panel") || dialogEl;
    if (!anime || isReducedMotion()) {
      dialogEl.close();
      onAfterClose?.();
      return;
    }

    closingDialogs.add(dialogEl);
    anime.animate(panel, {
      opacity: [1, 0],
      scale: [1, 0.93],
      translateY: [0, 18],
      duration: 210,
      ease: "inCubic",
      onComplete: () => {
        panel.style.opacity = "";
        panel.style.transform = "";
        closingDialogs.delete(dialogEl);
        if (dialogEl.open) dialogEl.close();
        onAfterClose?.();
      },
    });
  }

  window.FEFrameEngine = Object.freeze({
    el,
    svgEl,
    isReducedMotion,
    onMotionChange: (cb) => motionListeners.add(cb),
    initShell,
    setAmbientFrame,
    playTransition,
    playTransitionExit,
    playTransitionReveal,
    animateHeroEntrance,
    setupScrollChoreography,
    animateCardsStagger,
    openAnimatedDialog,
    closeAnimatedDialog,
  });
})();
