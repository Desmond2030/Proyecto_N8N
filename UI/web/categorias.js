/* Páginas temáticas por categoría y subtemática con marco ambiental animado, catálogo vivo y compra apilada. */
(() => {
  "use strict";

  const { describeFigurePricing, createSharedStore } = window.FE_CATALOG;
  const {
    el,
    initShell,
    setAmbientFrame,
    playTransition,
    animateHeroEntrance,
    setupScrollChoreography,
    openAnimatedDialog,
    closeAnimatedDialog,
  } = window.FEFrameEngine;

  initShell();

  const catTabs = document.querySelector("#category-tabs");
  const subTabs = document.querySelector("#subtheme-tabs");
  const bgImg = document.querySelector("#theme-bg-img");
  const catLabel = document.querySelector("#theme-category-label");
  const titleEl = document.querySelector("#theme-title");
  const descEl = document.querySelector("#theme-description");
  const frameNote = document.querySelector("#theme-frame-note");
  const showcaseImg = document.querySelector("#theme-showcase-img");
  const showcaseSub = document.querySelector("#theme-showcase-sub");
  const showcaseName = document.querySelector("#theme-showcase-name");
  const previewBtn = document.querySelector("#theme-preview-btn");
  const piecesGrid = document.querySelector("#theme-pieces-grid");
  const dialog = document.querySelector("#piece-dialog");

  const store = createSharedStore({
    el,
    openAnimatedDialog,
    onCatalogUpdated: () => {
      const cats = store.getCategories();
      const subs = store.getSubthemes();
      if (!cats.some((c) => c.slug === currentCat)) {
        currentCat = cats[0]?.slug || "demon-slayer";
      }
      const subsForCat = subs.filter((s) => s.category === currentCat);
      if (!subsForCat.some((s) => s.id === currentSub)) {
        currentSub = subsForCat[0]?.id || "umbral-lunar";
        pinnedSub = null;
      }
      applyThemeVisuals({ skipHeroAnimation: true });
    },
  });

  const initialCats = store.getCategories();
  const initialFigs = store.getFigures();
  let currentCat = initialCats[0].slug;
  let currentSub = initialCats[0].defaultSubtheme;
  let pinnedSub = null; // null => random mode by default on every entry or deselection
  let featuredFigure = initialFigs[0];

  function pickRandomItem(items, excludeId = null, idKey = "id") {
    if (!items.length) return null;
    const pool = excludeId && items.length > 1 ? items.filter((item) => item[idKey] !== excludeId) : items;
    const picker = window.anime?.utils?.randomPick;
    if (typeof picker === "function") return picker(pool);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function readStateFromUrl() {
    const categories = store.getCategories();
    const subthemes = store.getSubthemes();
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get("tema");
    const subParam = params.get("sub");

    let arrivalCatId = null;
    let arrivalSubId = null;
    try {
      arrivalCatId = window.sessionStorage.getItem("fe_arrival_cat");
      arrivalSubId = window.sessionStorage.getItem("fe_arrival_sub");
      if (arrivalCatId) window.sessionStorage.removeItem("fe_arrival_cat");
      if (arrivalSubId) window.sessionStorage.removeItem("fe_arrival_sub");
    } catch {
      arrivalCatId = null;
      arrivalSubId = null;
    }

    const matchedCat = categories.find((c) => c.slug === catParam);
    const arrivalCatMatch = !matchedCat && arrivalCatId ? categories.find((c) => c.slug === arrivalCatId) : null;
    const validCat = matchedCat || arrivalCatMatch || pickRandomItem(categories, null, "slug") || categories[0];
    const subsForCat = subthemes.filter((s) => s.category === validCat.slug);
    const fallbackSubs = subsForCat.length ? subsForCat : subthemes.slice(0, 1);
    const matchedSub = fallbackSubs.find((s) => s.id === subParam);

    if (matchedSub) {
      pinnedSub = matchedSub.id;
      currentSub = matchedSub.id;
    } else {
      pinnedSub = null;
      const arrivalMatch = fallbackSubs.find((s) => s.id === arrivalSubId);
      const chosen = arrivalMatch || pickRandomItem(fallbackSubs, null, "id") || fallbackSubs[0];
      currentSub = chosen.id;
    }
    currentCat = validCat.slug;
  }

  function applyThemeVisuals({ skipHeroAnimation = false } = {}) {
    const categories = store.getCategories();
    const subthemes = store.getSubthemes();
    const figures = store.getFigures();

    const cat = categories.find((c) => c.slug === currentCat) || categories[0];
    const subs = subthemes.filter((s) => s.category === cat.slug);
    const activeSubs = subs.length ? subs : subthemes.slice(0, 1);
    const sub = activeSubs.find((s) => s.id === currentSub) || activeSubs[0];

    const rootStyle = document.documentElement.style;
    document.body.dataset.theme = sub.id;
    rootStyle.setProperty("--bg", sub.bg || "#0d1322");
    rootStyle.setProperty("--bg-deep", sub.bgDeep || "#090e1a");
    rootStyle.setProperty("--surface", sub.surface || "#172036");
    rootStyle.setProperty("--text", sub.text || "#f4f6fa");
    rootStyle.setProperty("--muted", sub.muted || "#c2cee2");
    rootStyle.setProperty("--accent", sub.accent || "#8eb2e6");
    rootStyle.setProperty("--accent-2", sub.accent2 || "#dce3f0");
    rootStyle.setProperty("--cta-bg", sub.ctaBg || sub.accent || "#8eb2e6");
    rootStyle.setProperty("--cta-text", sub.ctaText || "#0d1322");
    rootStyle.setProperty("--cta-border", sub.ctaBorder || sub.accent2 || "#dce3f0");
    rootStyle.setProperty("--veil-rgb", sub.veilRgb || "13, 19, 34");

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && sub.bg) metaTheme.setAttribute("content", sub.bg);
    document.title = `${cat.name} · ${sub.label} — F&E Anime Figures`;

    bgImg.src = sub.background;
    catLabel.textContent = cat.name.toUpperCase();
    titleEl.textContent = sub.title;
    descEl.textContent = sub.description;
    frameNote.textContent = pinnedSub
      ? `Tema fijado: ${sub.label} (pulsa de nuevo para volver al modo aleatorio) · ${sub.frameLabel}`
      : `Modo aleatorio activo (${sub.label}) · ${sub.frameLabel}`;

    const catFigures = figures.filter((f) => f.category === cat.slug);
    featuredFigure = catFigures.find((f) => f.subtheme === sub.id) || catFigures[0] || figures[0];
    if (featuredFigure) {
      showcaseImg.src = featuredFigure.image;
      showcaseImg.alt = `${featuredFigure.name} — ${cat.name}`;
      showcaseName.textContent = featuredFigure.name;
    }
    showcaseSub.textContent = pinnedSub ? `${sub.label.toUpperCase()} · FIJO` : `${sub.label.toUpperCase()} · ALEATORIO`;

    setAmbientFrame(sub.frameType);

    // Rebuild category pills (always enters random subtheme) & individual subtheme toggles
    catTabs.replaceChildren(
      ...categories.map((c) => {
        const cSubs = subthemes.filter((s) => s.category === c.slug);
        return el("button", {
          type: "button",
          class: `chip-button${c.slug === cat.slug ? " is-active" : ""}`,
          "aria-pressed": String(c.slug === cat.slug),
          onClick: () => {
            const targetSub = pickRandomItem(cSubs, c.slug === cat.slug ? sub.id : null, "id");
            switchTheme(c.slug, targetSub?.id || c.defaultSubtheme || "umbral-lunar", true, null);
          },
        }, [c.name]);
      }),
    );

    subTabs.replaceChildren(
      ...activeSubs.map((s) => {
        const isPinned = pinnedSub === s.id;
        const isCurrentRandom = !pinnedSub && s.id === sub.id;
        return el("button", {
          type: "button",
          class: `chip-button${isPinned ? " is-active is-pinned" : isCurrentRandom ? " is-current" : ""}`,
          "aria-pressed": String(isPinned),
          title: isPinned
            ? "Tema fijado · Clic para deseleccionar y volver al modo aleatorio"
            : "Clic para fijar este tema individual",
          onClick: () => {
            if (isPinned) {
              const rnd = pickRandomItem(activeSubs, s.id, "id") || s;
              switchTheme(cat.slug, rnd.id, true, null);
            } else {
              switchTheme(cat.slug, s.id, true, s.id);
            }
          },
        }, [s.label]);
      }),
    );

    store.clearCardBadges();
    piecesGrid.replaceChildren(
      ...catFigures.map((fig) => {
        const desc = store.stockDescriptor(fig.id);
        const badge = el("p", { class: desc.cls, text: `${desc.text}${desc.priceText}` });
        const card = el("article", { class: `piece-card${desc.agotado ? " is-out" : ""}` }, [
          el("div", { class: "piece-visual" }, [
            el("img", { src: fig.image, alt: `${fig.name} — F&E Anime Figures.`, loading: "lazy", decoding: "async" }),
          ]),
          el("div", { class: "piece-meta-row" }, [
            el("span", { class: "piece-family", text: fig.categoryLabel || cat.name.toUpperCase() }),
            el("button", {
              class: "icon-button",
              type: "button",
              "aria-label": `Ampliar ${fig.name}`,
              onClick: (e) => store.openPreview(fig, e.currentTarget),
            }, ["+"]),
          ]),
          el("div", { class: "piece-info" }, [
            el("h3", { text: fig.name }),
            badge,
            el("p", { class: "piece-price-line", text: describeFigurePricing(fig) }),
            ...(fig.tamano ? [el("p", { class: "piece-size-line", text: `Tamaño: ${fig.tamano}` })] : []),
            el("p", { class: "piece-description", text: fig.description }),
            el("button", {
              class: "text-button",
              type: "button",
              onClick: (e) => store.openPreview(fig, e.currentTarget),
            }, ["Conocer la pieza +"]),
          ]),
        ]);
        store.registerCardBadge(fig.id, badge, card);
        return card;
      }),
    );

    if (!skipHeroAnimation) {
      animateHeroEntrance(".hero");
    }
    setupScrollChoreography(document);
  }

  let pendingThemeTarget = null;

  function switchTheme(catSlug, subId, pushHistory, pinId = null) {
    const sameVisual = catSlug === currentCat && subId === currentSub;
    pendingThemeTarget = { catSlug, subId, pinId };
    pinnedSub = pinId;

    if (pushHistory) {
      const url = pinId
        ? `?tema=${encodeURIComponent(catSlug)}&sub=${encodeURIComponent(pinId)}`
        : `?tema=${encodeURIComponent(catSlug)}`;
      window.history.pushState({ tema: catSlug, sub: pinId || subId, pinned: pinId }, "", url);
    }

    if (sameVisual) {
      pendingThemeTarget = null;
      applyThemeVisuals();
      return;
    }

    const targetSub = store.getSubthemes().find((s) => s.id === subId);
    const transType = targetSub?.transitionType || "neutral";

    playTransition(transType, () => {
      const target = pendingThemeTarget || { catSlug, subId, pinId };
      pendingThemeTarget = null;
      currentCat = target.catSlug;
      currentSub = target.subId;
      pinnedSub = target.pinId;
      applyThemeVisuals();
    });
  }

  previewBtn?.addEventListener("click", (e) => store.openPreview(featuredFigure, e.currentTarget));
  dialog?.addEventListener("click", (e) => {
    if (e.target === dialog || e.target.closest("[data-close]")) closeAnimatedDialog(dialog);
  });
  dialog?.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeAnimatedDialog(dialog);
  });
  dialog?.addEventListener("close", () => store.getLastTrigger()?.focus());

  window.addEventListener("popstate", () => {
    readStateFromUrl();
    const targetSub = store.getSubthemes().find((s) => s.id === currentSub);
    playTransition(targetSub?.transitionType || "neutral", () => {
      applyThemeVisuals();
    });
  });

  readStateFromUrl();
  applyThemeVisuals();
  store.hydrateAuthUser();
  store.hydrateCatalogInventory();
})();
