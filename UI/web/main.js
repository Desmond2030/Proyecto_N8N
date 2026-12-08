/* Inicio neutral: portada aleatoria con pausa, categorías dinámicas, galería sincronizada y vista ampliada. */
(() => {
  "use strict";

  const { describeFigurePricing, createSharedStore } = window.FE_CATALOG;
  const {
    el,
    initShell,
    setAmbientFrame,
    isReducedMotion,
    onMotionChange,
    animateHeroEntrance,
    setupScrollChoreography,
    animateCardsStagger,
    openAnimatedDialog,
    closeAnimatedDialog,
  } = window.FEFrameEngine;

  initShell();
  setAmbientFrame("neutral");

  const catsGrid = document.querySelector("#home-categories");
  const piecesGrid = document.querySelector("#pieces-grid");
  const dialog = document.querySelector("#piece-dialog");
  const moreBtn = document.querySelector("#more-pieces");

  const heroBg = document.querySelector("#hero-bg-img");
  const heroFig = document.querySelector("#hero-figure-img");
  const heroCat = document.querySelector("#hero-figure-cat");
  const heroTitle = document.querySelector("#hero-figure-title");
  const heroLink = document.querySelector("#hero-figure-link");
  const heroCounter = document.querySelector("#hero-counter");
  const prevBtn = document.querySelector("#hero-prev");
  const pauseBtn = document.querySelector("#hero-pause");
  const nextBtn = document.querySelector("#hero-next");

  const store = createSharedStore({
    el,
    openAnimatedDialog,
    onCatalogUpdated: () => {
      syncHeroOrder();
      renderCategoriesGrid();
      renderPiecesGrid();
      setupScrollChoreography(document);
    },
  });

  function pickRandomSubthemeForCat(catSlug) {
    const subs = store.getSubthemes().filter((s) => s.category === catSlug);
    if (!subs.length) return null;
    const picker = window.anime?.utils?.randomPick;
    if (typeof picker === "function") return picker(subs);
    return subs[Math.floor(Math.random() * subs.length)];
  }

  /* ---- Shuffled hero sequence with history (WEB-07) ---- */
  let order = [];
  let cursor = 0;
  let paused = isReducedMotion();
  let timerId = null;

  function buildShuffledIndices(len) {
    const arr = Array.from({ length: len }, (_, i) => i);
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function syncHeroOrder() {
    const figs = store.getFigures();
    if (!figs.length) {
      order = [];
      cursor = 0;
      return;
    }
    const currentId = figs[order[cursor]]?.id;
    order = buildShuffledIndices(figs.length);
    let lostCurrent = false;
    if (currentId) {
      const newIdx = figs.findIndex((f) => f.id === currentId);
      const pos = newIdx >= 0 ? order.indexOf(newIdx) : -1;
      cursor = pos >= 0 ? pos : 0;
      lostCurrent = pos < 0;
    } else {
      cursor = 0;
    }
    if (lostCurrent) {
      renderHero(false);
    } else if (heroCounter) {
      heroCounter.textContent = `${String(cursor + 1).padStart(2, "0")} / ${String(order.length).padStart(2, "0")}`;
    }
  }

  function renderHero(animateSwap = false) {
    const figs = store.getFigures();
    const fig = figs[order[cursor]];
    if (!fig) return;
    heroBg.src = fig.background;
    heroFig.src = fig.image;
    heroFig.alt = `${fig.name} — F&E Anime Figures.`;
    heroCat.textContent = fig.categoryLabel || fig.category.toUpperCase();
    heroTitle.textContent = fig.name;
    heroLink.href = `categorias.html?tema=${encodeURIComponent(fig.category)}`;
    const matchedSub = store.getSubthemes().find((s) => s.id === fig.subtheme);
    heroLink.dataset.transition = matchedSub?.transitionType || fig.subtheme || "neutral";
    heroLink.dataset.arrivalSub = fig.subtheme || "umbral-lunar";
    heroCounter.textContent = `${String(cursor + 1).padStart(2, "0")} / ${String(order.length).padStart(2, "0")}`;

    if (animateSwap && typeof window.anime?.animate === "function" && !isReducedMotion()) {
      window.anime.animate(heroFig, {
        scale: [0.94, 1],
        translateX: [22, 0],
        opacity: [0.35, 1],
        duration: 460,
        ease: "outExpo",
      });
      window.anime.animate(heroBg, {
        scale: [1.05, 1],
        opacity: [0.45, 0.78],
        duration: 600,
        ease: "outCubic",
      });
    }
  }

  function syncPauseButton() {
    if (!pauseBtn) return;
    pauseBtn.setAttribute("aria-pressed", String(paused));
    pauseBtn.textContent = paused ? "Reanudar" : "Pausar";
  }

  function restartTimer() {
    if (timerId) {
      window.clearInterval(timerId);
      timerId = null;
    }
    if (!paused && !isReducedMotion() && !document.hidden && order.length > 1) {
      timerId = window.setInterval(() => {
        cursor = (cursor + 1) % order.length;
        renderHero(true);
      }, 8000);
    }
  }

  prevBtn?.addEventListener("click", () => {
    if (!order.length) return;
    paused = true;
    cursor = (cursor - 1 + order.length) % order.length;
    renderHero(true);
    syncPauseButton();
    restartTimer();
  });

  nextBtn?.addEventListener("click", () => {
    if (!order.length) return;
    paused = true;
    cursor = (cursor + 1) % order.length;
    renderHero(true);
    syncPauseButton();
    restartTimer();
  });

  pauseBtn?.addEventListener("click", () => {
    paused = !paused;
    syncPauseButton();
    restartTimer();
  });

  document.addEventListener("visibilitychange", restartTimer);
  onMotionChange((reduced) => {
    if (reduced) paused = true;
    syncPauseButton();
    restartTimer();
  });

  heroLink?.addEventListener("click", () => {
    try {
      if (heroLink.dataset.arrivalSub) {
        window.sessionStorage.setItem("fe_arrival_sub", heroLink.dataset.arrivalSub);
      }
    } catch {
      /* ignore */
    }
  });

  function renderCategoriesGrid() {
    if (!catsGrid) return;
    const nodes = store.getCategories().map((cat) => {
      const chosenSub = pickRandomSubthemeForCat(cat.slug);
      const subSlug = chosenSub?.id || cat.defaultSubtheme || "umbral-lunar";
      return el(
        "a",
        {
          class: "category-card",
          href: `categorias.html?tema=${encodeURIComponent(cat.slug)}`,
          "data-transition": chosenSub?.transitionType || subSlug,
          onClick: () => {
            try {
              window.sessionStorage.setItem("fe_arrival_sub", subSlug);
            } catch {
              /* ignore */
            }
          },
        },
        [
          el("div", { class: "category-card-art" }, [
            el("img", { src: cat.background, alt: `${cat.name} — ambiente temático`, loading: "lazy", decoding: "async" }),
          ]),
          el("div", { class: "category-card-body" }, [
            el("h3", { text: cat.name }),
            el("p", { text: cat.tagline }),
          ]),
        ],
      );
    });
    catsGrid.replaceChildren(...nodes);
  }

  function renderPiecesGrid() {
    if (!piecesGrid) return;
    store.clearCardBadges();
    const figs = store.getFigures();
    const nodes = figs.map((fig, idx) => {
      const desc = store.stockDescriptor(fig.id);
      const badge = el("p", { class: desc.cls, text: `${desc.text}${desc.priceText}` });
      const card = el("article", { class: `piece-card reveal${idx >= 6 ? " extra-piece" : ""}${desc.agotado ? " is-out" : ""}` }, [
        el("div", { class: "piece-visual" }, [
          el("img", { src: fig.image, alt: `${fig.name} — F&E Anime Figures.`, loading: "lazy", decoding: "async" }),
        ]),
        el("div", { class: "piece-meta-row" }, [
          el("span", { class: "piece-family", text: fig.categoryLabel || fig.category.toUpperCase() }),
          el("button", {
            class: "icon-button",
            type: "button",
            "aria-label": `Ampliar ${fig.name}`,
            onClick: (e) => store.openPreview(fig, e.currentTarget),
          }, [
            el("span", { "aria-hidden": "true", text: "+" }),
          ]),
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
    });
    piecesGrid.replaceChildren(...nodes);
    if (moreBtn) {
      moreBtn.hidden = figs.length <= 6;
    }
  }

  syncHeroOrder();
  renderHero(false);
  animateHeroEntrance(".hero");
  syncPauseButton();
  restartTimer();
  renderCategoriesGrid();
  renderPiecesGrid();

  store.hydrateAuthUser();
  store.hydrateCatalogInventory();

  moreBtn?.addEventListener("click", () => {
    const collapsed = piecesGrid.classList.toggle("is-collapsed");
    moreBtn.setAttribute("aria-expanded", String(!collapsed));
    moreBtn.textContent = collapsed ? "Ver más figuras" : "Ver menos figuras";
    setupScrollChoreography(document);
    if (!collapsed) {
      animateCardsStagger(piecesGrid.querySelectorAll(".extra-piece"));
      const firstExtra = piecesGrid.querySelector(".extra-piece button");
      firstExtra?.focus();
    }
  });

  dialog?.addEventListener("click", (e) => {
    if (e.target === dialog || e.target.closest("[data-close]")) {
      closeAnimatedDialog(dialog);
    }
  });
  dialog?.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeAnimatedDialog(dialog);
  });
  dialog?.addEventListener("close", () => {
    store.getLastTrigger()?.focus();
  });

  /* ---- Anime.js 4.2.2 Scroll Choreography (reversible, accessible) ---- */
  setupScrollChoreography(document);
})();
