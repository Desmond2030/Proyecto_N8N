/* Verified local catalog metadata & render-faithful theme tokens for F&E Anime Figures. */
(() => {
  "use strict";

  const CATEGORIES = [
    {
      slug: "demon-slayer",
      name: "Demon Slayer",
      tagline: "Serenidad nocturna bajo glicinas y voluntad ardiente en el fuego.",
      defaultSubtheme: "glicinas",
      cover: "assets/Figuras_DemonSlayer.png",
      background: "assets/fondos/Fondo_DemonSlayer_1.jfif",
      accent: "#c498f5",
    },
    {
      slug: "digimon",
      name: "Digimon Adventure",
      tagline: "Del valle verde al lago digital junto a los niños elegidos.",
      defaultSubtheme: "valle-digital",
      cover: "assets/Figuras_Digimon_Adventures_digimon.png",
      background: "assets/fondos/Fondo_Digimon_1.jfif",
      accent: "#76d698",
    },
    {
      slug: "naruto",
      name: "Naruto",
      tagline: "Lazos, rivalidades y el espíritu ninja de la Aldea.",
      defaultSubtheme: "aldea",
      cover: "assets/Figuras_Naruto.png",
      background: "assets/fondos/Fondo_Naruto.jfif",
      accent: "#d68652",
    },
    {
      slug: "one-piece",
      name: "One Piece",
      tagline: "Del timón dorado al despertar de la tormenta en alta mar.",
      defaultSubtheme: "proa",
      cover: "assets/Figura_Luffy_Nika.png",
      background: "assets/fondos/Fondo_OnePiece_1.jfif",
      accent: "#f0be60",
    },
    {
      slug: "pokemon",
      name: "Pokémon",
      tagline: "Energía eléctrica en la pradera con figuras llenas de carácter.",
      defaultSubtheme: "pradera-electrica",
      cover: "assets/Figuras_Pokemon.png",
      background: "assets/fondos/Fondo_Pikachu.jfif",
      accent: "#fada42",
    },
    {
      slug: "toy-story",
      name: "Toy Story",
      tagline: "Una colección de otro planeta con encanto espacial.",
      defaultSubtheme: "espacio",
      cover: "assets/Set_Marcianos_ToyStory.jfif",
      background: "assets/Set_Marcianos_ToyStory.jfif",
      accent: "#a4ec58",
    },
    {
      slug: "disney",
      name: "Disney",
      tagline: "Historias para coleccionar con destellos de diamantes y estrellas.",
      defaultSubtheme: "castillo",
      cover: "assets/Set_Princesas_Disney.png",
      background: "assets/Set_Princesas_Disney.png",
      accent: "#f4a6ce",
    },
    {
      slug: "novedades",
      name: "Novedades",
      tagline: "Nuevos lanzamientos y series recién incorporadas al catálogo.",
      defaultSubtheme: "novedades",
      cover: "assets/Logo/F%26E_Logo.png",
      background: "assets/fondos/Fondo_OnePiece_3.jfif",
      accent: "#8eb2e6",
    },
  ];

  const SUBTHEMES = [
    {
      id: "glicinas",
      category: "demon-slayer",
      label: "Glicinas",
      title: "Bosque de glicinas",
      description: "Donde la serenidad del bosque de glicinas y la determinación cobran vida en tu colección.",
      background: "assets/fondos/Fondo_DemonSlayer_1.jfif",
      frameType: "glicinas",
      frameLabel: "Enredaderas de glicinas arriba, ramas laterales con hojas y pétalos lavanda",
      transitionType: "glicinas",
      bg: "#0b0e24",
      bgDeep: "#070918",
      surface: "#14193a",
      text: "#f4f2fc",
      muted: "#c8c4e8",
      accent: "#c498f5",
      accent2: "#84b0eb",
      ctaBg: "#132c36",
      ctaText: "#f5f2fa",
      ctaBorder: "#d29e6c",
      veilRgb: "11, 14, 36",
    },
    {
      id: "fuego",
      category: "demon-slayer",
      label: "Fuego",
      title: "El espíritu de fuego",
      description: "La voluntad inquebrantable y el fuego del Pilar de la Llama forjan leyendas.",
      background: "assets/fondos/Fondo_DemonSlayer_2.jfif",
      frameType: "fuego",
      frameLabel: "Pilares de fuego carmesí y ámbar subiendo por ambos costados y brasas",
      transitionType: "fuego",
      bg: "#1a0909",
      bgDeep: "#100505",
      surface: "#2a1110",
      text: "#fff4ea",
      muted: "#e6c6b2",
      accent: "#f57a2e",
      accent2: "#ffce62",
      ctaBg: "#6e1812",
      ctaText: "#fff4e8",
      ctaBorder: "#f2a854",
      veilRgb: "26, 9, 9",
    },
    {
      id: "valle-digital",
      category: "digimon",
      label: "Valle digital",
      title: "Un mundo por descubrir",
      description: "Brisa entre hojas verdes y reflejos de río en el despertar del Mundo Digital.",
      background: "assets/fondos/Fondo_Digimon_1.jfif",
      frameType: "valle",
      frameLabel: "Enredaderas frondosas arriba, ramas laterales al viento y destellos de río",
      transitionType: "valle",
      bg: "#0c2224",
      bgDeep: "#071517",
      surface: "#133235",
      text: "#f2fff8",
      muted: "#bfe2d2",
      accent: "#76d698",
      accent2: "#74daf2",
      ctaBg: "#12382d",
      ctaText: "#f2fff8",
      ctaBorder: "#96e4b4",
      veilRgb: "12, 34, 36",
    },
    {
      id: "lago-digital",
      category: "digimon",
      label: "Lago",
      title: "Conexión digital",
      description: "La amistad que une al mundo real y al digital sobre aguas cian luminosas.",
      background: "assets/fondos/Fondo_Digimon_2.jfif",
      frameType: "lago",
      frameLabel: "Columnas de circuitos cian en costados con pulsos de datos",
      transitionType: "lago",
      bg: "#091c30",
      bgDeep: "#061220",
      surface: "#112c48",
      text: "#eefcff",
      muted: "#b8dcf0",
      accent: "#60dcff",
      accent2: "#c3f4ff",
      ctaBg: "#0e344e",
      ctaText: "#eefcff",
      ctaBorder: "#60dcff",
      veilRgb: "9, 28, 48",
    },
    {
      id: "aldea",
      category: "naruto",
      label: "Aldea",
      title: "El camino ninja",
      description: "Hojas oliva al viento y el espíritu ninja de la Aldea en cada pieza.",
      background: "assets/fondos/Fondo_Naruto.jfif",
      frameType: "aldea",
      frameLabel: "Ramas con hojas oliva en ambos costados, brotes arriba y volutas terracota",
      transitionType: "aldea",
      bg: "#211411",
      bgDeep: "#160d0b",
      surface: "#321f19",
      text: "#fdf4eb",
      muted: "#dec4b2",
      accent: "#d68652",
      accent2: "#9cae60",
      ctaBg: "#7a2c1c",
      ctaText: "#fdf4eb",
      ctaBorder: "#d6a46c",
      veilRgb: "33, 20, 17",
    },
    {
      id: "proa",
      category: "one-piece",
      label: "Proa",
      title: "Rumbo a la aventura",
      description: "Cubierta dorada y brisa marina junto a los Sombrero de Paja.",
      background: "assets/fondos/Fondo_OnePiece_1.jfif",
      frameType: "proa",
      frameLabel: "Cabos náuticos dorados trenzados arriba/costados y olas espumosas",
      transitionType: "proa",
      bg: "#1c140e",
      bgDeep: "#120d09",
      surface: "#2c2017",
      text: "#fff7eb",
      muted: "#dfd0ba",
      accent: "#f0be60",
      accent2: "#72c0ba",
      ctaBg: "#5e2418",
      ctaText: "#fff7eb",
      ctaBorder: "#f0be60",
      veilRgb: "28, 20, 14",
    },
    {
      id: "timon",
      category: "one-piece",
      label: "Timón",
      title: "Toma el rumbo",
      description: "Luz cálida de atardecer en altamar para piezas llenas de carácter.",
      background: "assets/fondos/Fondo_OnePiece_2.jfif",
      frameType: "timon",
      frameLabel: "Cabos dorados, destellos de atardecer y columnas de ola ámbar",
      transitionType: "timon",
      bg: "#1e1312",
      bgDeep: "#130b0a",
      surface: "#301e1c",
      text: "#fff5ea",
      muted: "#e2c8ba",
      accent: "#f4a85c",
      accent2: "#ffdc98",
      ctaBg: "#6c1e16",
      ctaText: "#fff5ea",
      ctaBorder: "#f4b86a",
      veilRgb: "30, 19, 18",
    },
    {
      id: "tormenta",
      category: "one-piece",
      label: "Tormenta",
      title: "Libera la tormenta",
      description: "La libertad, el poder y el impulso del despertar en medio de la tormenta.",
      background: "assets/fondos/Fondo_OnePiece_3.jfif",
      frameType: "tormenta",
      frameLabel: "Columnas de nubes violeta en espiral en ambos costados y chispas marginales",
      transitionType: "tormenta",
      bg: "#181028",
      bgDeep: "#100a1c",
      surface: "#26193e",
      text: "#f8f2ff",
      muted: "#d2c4ec",
      accent: "#c4a4f5",
      accent2: "#ece0ff",
      ctaBg: "#351d52",
      ctaText: "#f8f2ff",
      ctaBorder: "#c4a4f5",
      veilRgb: "24, 16, 40",
    },
    {
      id: "pradera-electrica",
      category: "pokemon",
      label: "Pradera eléctrica",
      title: "Energía en cada aventura",
      description: "Destellos eléctricos limpios sobre la pradera para figuras llenas de personalidad.",
      background: "assets/fondos/Fondo_Pikachu.jfif",
      frameType: "pokemon",
      frameLabel: "Arcos eléctricos dorados en ambos costados y pradera verde inferior",
      transitionType: "pokemon",
      bg: "#0f2018",
      bgDeep: "#09150f",
      surface: "#183224",
      text: "#fcffe8",
      muted: "#c6dfc9",
      accent: "#fada42",
      accent2: "#6ce0f5",
      ctaBg: "#1d3c28",
      ctaText: "#fcffe8",
      ctaBorder: "#fada42",
      veilRgb: "15, 32, 24",
    },
    {
      id: "espacio",
      category: "toy-story",
      label: "Espacio",
      title: "Una colección de otro planeta",
      description: "Órbitas neón, estrellas y simpatía espacial más allá de las galaxias.",
      background: "assets/Set_Marcianos_ToyStory.jfif",
      frameType: "espacio",
      frameLabel: "Órbitas planetarias neón lima/cian en costados y constelaciones",
      transitionType: "espacio",
      bg: "#09142a",
      bgDeep: "#060d1c",
      surface: "#122346",
      text: "#f2fff4",
      muted: "#bad0e8",
      accent: "#a4ec58",
      accent2: "#62dcf6",
      ctaBg: "#8fd848",
      ctaText: "#09142a",
      ctaBorder: "#d6ff98",
      veilRgb: "9, 20, 42",
    },
    {
      id: "castillo",
      category: "disney",
      label: "Castillo",
      title: "Historias para coleccionar",
      description: "Encanto real con diamantes facetados y estrellas tintineantes alrededor del marco.",
      background: "assets/Set_Princesas_Disney.png",
      frameType: "castillo",
      frameLabel: "Diamantes facetados y estrellas doradas/rosas tintineantes en todo el marco",
      transitionType: "castillo",
      bg: "#261834",
      bgDeep: "#190f24",
      surface: "#362248",
      text: "#fff4fa",
      muted: "#e4cce0",
      accent: "#f4a6ce",
      accent2: "#fadc92",
      ctaBg: "#4c2454",
      ctaText: "#fff4fa",
      ctaBorder: "#fadc92",
      veilRgb: "38, 24, 52",
    },
    {
      id: "novedades",
      category: "novedades",
      label: "Novedades",
      title: "Recién llegadas",
      description: "Nuevas figuras y series recién agregadas al catálogo en estética Índigo Aizome y Plata Lunar.",
      background: "assets/fondos/Fondo_OnePiece_3.jfif",
      frameType: "neutral",
      frameLabel: "Marco arquitectónico Índigo Aizome y destellos Plata Lunar",
      transitionType: "neutral",
      bg: "#0d1322",
      bgDeep: "#090e1a",
      surface: "#172036",
      text: "#f4f6fa",
      muted: "#c2cee2",
      accent: "#8eb2e6",
      accent2: "#dce3f0",
      ctaBg: "#8eb2e6",
      ctaText: "#0d1322",
      ctaBorder: "#dce3f0",
      veilRgb: "13, 19, 34",
    },
  ];

  const FIGURES = [
    {
      id: "luffy",
      sku: "FE-OP-001",
      name: "Luffy · Nika",
      category: "one-piece",
      categoryLabel: "ONE PIECE",
      subtheme: "tormenta",
      image: "assets/Figura_Luffy_Nika.png",
      background: "assets/fondos/Fondo_OnePiece_3.jfif",
      description: "La energía de Nika, en una figura llena de movimiento.",
      tamano: "10 cm",
      precio: 5500,
      precio_set: null,
      piezas_set: null,
      moneda: "CRC",
    },
    {
      id: "rengoku",
      sku: "FE-DS-002",
      name: "Kyojuro Rengoku",
      category: "demon-slayer",
      categoryLabel: "DEMON SLAYER",
      subtheme: "fuego",
      image: "assets/Figura_Rengoku.jfif",
      background: "assets/fondos/Fondo_DemonSlayer_2.jfif",
      description: "La fuerza de una pose y el carácter del Pilar de la Llama.",
      tamano: "17 cm",
      precio: 10000,
      precio_set: null,
      piezas_set: null,
      moneda: "CRC",
    },
    {
      id: "pokemon",
      sku: "FE-PK-001",
      name: "Colección Pokémon",
      category: "pokemon",
      categoryLabel: "POKÉMON",
      subtheme: "pradera-electrica",
      image: "assets/Figuras_Pokemon.png",
      background: "assets/fondos/Fondo_Pikachu.jfif",
      description: "Pequeñas figuras con disfraces y una gran dosis de personalidad.",
      tamano: "6-10 cm",
      precio: 3000,
      precio_set: null,
      piezas_set: null,
      moneda: "CRC",
    },
    {
      id: "naruto",
      sku: "FE-NR-001",
      name: "Universo Naruto",
      category: "naruto",
      categoryLabel: "NARUTO",
      subtheme: "aldea",
      image: "assets/Figuras_Naruto.png",
      background: "assets/fondos/Fondo_Naruto.jfif",
      description: "Una selección para volver a tus historias ninja favoritas.",
      tamano: "8 cm",
      precio: 3000,
      precio_set: null,
      piezas_set: null,
      moneda: "CRC",
    },
    {
      id: "demonslayer",
      sku: "FE-DS-001",
      name: "Tanjiro y Nezuko",
      category: "demon-slayer",
      categoryLabel: "DEMON SLAYER",
      subtheme: "glicinas",
      image: "assets/Figuras_DemonSlayer.png",
      background: "assets/fondos/Fondo_DemonSlayer_1.jfif",
      description: "Dos personajes que comparten una historia inolvidable.",
      tamano: "8 cm",
      precio: 3500,
      precio_set: null,
      piezas_set: null,
      moneda: "CRC",
    },
    {
      id: "digimon",
      sku: "FE-DG-001",
      name: "Compañeros Digimon",
      category: "digimon",
      categoryLabel: "DIGIMON ADVENTURE",
      subtheme: "valle-digital",
      image: "assets/Figuras_Digimon_Adventures_digimon.png",
      background: "assets/fondos/Fondo_Digimon_1.jfif",
      description: "Los compañeros de una aventura que sigue creciendo.",
      tamano: "8 cm",
      precio: 3500,
      precio_set: 20000,
      piezas_set: 7,
      moneda: "CRC",
    },
    {
      id: "digiprota",
      sku: "FE-DG-002",
      name: "Elegidos para la aventura",
      category: "digimon",
      categoryLabel: "DIGIMON ADVENTURE",
      subtheme: "lago-digital",
      image: "assets/Figuras_Digimon_Adventures_protas.png",
      background: "assets/fondos/Fondo_Digimon_2.jfif",
      description: "Los protagonistas de un viaje al mundo digital.",
      tamano: "8 cm",
      precio: 4000,
      precio_set: 25000,
      piezas_set: 8,
      moneda: "CRC",
    },
    {
      id: "onepiece",
      sku: "FE-OP-002",
      name: "Tripulación One Piece",
      category: "one-piece",
      categoryLabel: "ONE PIECE",
      subtheme: "proa",
      image: "assets/Figuras_OnePiece.jfif",
      background: "assets/fondos/Fondo_OnePiece_1.jfif",
      description: "Un encuentro de personajes para quienes sueñan con el mar.",
      tamano: "",
      precio: 2000,
      precio_set: 17500,
      piezas_set: 10,
      moneda: "CRC",
    },
    {
      id: "luffyace",
      sku: "FE-OP-003",
      name: "Luffy, Ace y Sanji",
      category: "one-piece",
      categoryLabel: "ONE PIECE",
      subtheme: "timon",
      image: "assets/Figuras_Luffy_Ace_Sanji.png",
      background: "assets/fondos/Fondo_OnePiece_2.jfif",
      description: "Tres estilos, una misma pasión por la aventura.",
      tamano: "17 cm",
      precio: 7500,
      precio_set: null,
      piezas_set: null,
      moneda: "CRC",
    },
    {
      id: "minidemon",
      sku: "FE-DS-003",
      name: "Demon Slayer en miniatura",
      category: "demon-slayer",
      categoryLabel: "DEMON SLAYER",
      subtheme: "glicinas",
      image: "assets/Mini_figuritas_DemonSlayer.png",
      background: "assets/fondos/Fondo_DemonSlayer_1.jfif",
      description: "Los personajes de la serie en una pequeña selección.",
      tamano: "5 cm",
      precio: 1000,
      precio_set: 3500,
      piezas_set: 4,
      moneda: "CRC",
    },
    {
      id: "aliens",
      sku: "FE-TS-001",
      name: "Marcianos Toy Story",
      category: "toy-story",
      categoryLabel: "TOY STORY",
      subtheme: "espacio",
      image: "assets/Set_Marcianos_ToyStory.jfif",
      background: "assets/Set_Marcianos_ToyStory.jfif",
      description: "Un grupo de visitantes de otro mundo para tu colección.",
      tamano: "",
      precio: 3000,
      precio_set: 12000,
      piezas_set: 5,
      moneda: "CRC",
    },
    {
      id: "disney",
      sku: "FE-DN-001",
      name: "Princesas Disney",
      category: "disney",
      categoryLabel: "DISNEY",
      subtheme: "castillo",
      image: "assets/Set_Princesas_Disney.png",
      background: "assets/Set_Princesas_Disney.png",
      description: "Personajes que nos recuerdan el encanto de sus historias.",
      tamano: "",
      precio: 2500,
      precio_set: 15000,
      piezas_set: 8,
      moneda: "CRC",
    },
  ];

  function calculateProgressivePrice(precioIndividual, precioSet, piezasSet, cantidad) {
    const unit = Number(precioIndividual || 0);
    const qty = Math.max(1, Number.parseInt(cantidad || 1, 10) || 1);
    const baseTotal = Math.round(unit * qty * 100) / 100;

    if (!precioSet || !piezasSet || piezasSet < 2 || qty <= 1 || unit <= 0) {
      return {
        precioIndividual: unit,
        descuentoPct: 0,
        descuentoTotal: 0,
        precioUnitario: unit,
        subtotal: baseTotal,
        esSetCompleto: false,
      };
    }

    const fullList = unit * piezasSet;
    const dFull = (fullList - precioSet) / fullList;
    let subtotal;
    let discountPct;
    let esSetCompleto;

    if (qty % piezasSet === 0) {
      subtotal = Math.round(precioSet * (qty / piezasSet) * 100) / 100;
      discountPct = Math.round(dFull * 10000) / 100;
      esSetCompleto = true;
    } else {
      const ratio = dFull * (Math.min(qty, piezasSet) - 1) / (piezasSet - 1);
      subtotal = Math.round(baseTotal * (1 - ratio) * 100) / 100;
      discountPct = Math.round(ratio * 10000) / 100;
      esSetCompleto = qty >= piezasSet;
    }
    const descuentoTotal = Math.max(0, Math.round((baseTotal - subtotal) * 100) / 100);
    const precioUnitario = Math.round((subtotal / qty) * 100) / 100;
    return {
      precioIndividual: unit,
      descuentoPct: discountPct,
      descuentoTotal,
      precioUnitario,
      subtotal,
      esSetCompleto,
    };
  }

  function formatMoney(amount, currency = "CRC") {
    if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return "";
    const formatted = new Intl.NumberFormat("es-CR", { maximumFractionDigits: 2 }).format(Number(amount));
    return (currency || "CRC") === "CRC" ? `₡${formatted}` : `${formatted} ${currency}`;
  }

  function describeFigurePricing(fig) {
    if (!fig) return "";
    const cur = fig.moneda || "CRC";
    const unit = fig.precio !== null && fig.precio !== undefined ? formatMoney(fig.precio, cur) : "";
    const hasSet = Number(fig.precio_set || 0) > 0 && Number(fig.piezas_set || 0) >= 2;
    if (unit && hasSet) {
      return `Individual: ${unit} · Set (${fig.piezas_set} pzs): ${formatMoney(fig.precio_set, cur)}`;
    }
    if (unit) return `Precio: ${unit}`;
    return "Precio por confirmar";
  }

  function createSharedStore(options = {}) {
    const { openAnimatedDialog, el, onCatalogUpdated, onStockUpdated } = options;
    const catBySlug = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c]));
    const subById = Object.fromEntries(SUBTHEMES.map((s) => [s.id, s]));
    const figById = Object.fromEntries(FIGURES.map((f) => [f.id, f]));

    let liveCategories = CATEGORIES.filter((c) => FIGURES.some((f) => f.category === c.slug));
    let liveSubthemes = SUBTHEMES.slice();
    let liveFigures = FIGURES.slice();
    let linkedUser = null;
    let activePreviewFig = null;
    let activeMode = "individual";
    let lastTrigger = null;

    const inventoryMap = new Map();
    const cardBadgeRefs = new Map();

    const dialog = document.querySelector("#piece-dialog");
    const previewImg = document.querySelector("#preview-image");
    const previewFam = document.querySelector("#preview-family");
    const previewTitle = document.querySelector("#preview-title");
    const previewStock = document.querySelector("#preview-stock");
    const previewDesc = document.querySelector("#preview-description");
    const previewPriceNote = document.querySelector("#preview-price-note");
    const previewAssist = document.querySelector("#preview-assistant-link");

    const orderBox = document.querySelector("#order-box");
    const modeWrap = document.querySelector("#order-mode-wrap");
    const modeIndBtn = document.querySelector("#order-mode-individual");
    const modeSetBtn = document.querySelector("#order-mode-set");
    const modeNote = document.querySelector("#order-mode-note");
    const orderQtyInput = document.querySelector("#order-qty");
    const orderPriceSummary = document.querySelector("#order-price-summary");

    const accountCard = document.querySelector("#order-account-card");
    const acctName = document.querySelector("#order-acct-name");
    const acctEmail = document.querySelector("#order-acct-email");
    const acctPhone = document.querySelector("#order-acct-phone");
    const acctPhoneWrap = document.querySelector("#order-acct-phone-wrap");
    const acctPhoneInput = document.querySelector("#order-acct-phone-input");

    const guestFields = document.querySelector("#order-guest-fields");
    const orderNameInput = document.querySelector("#order-name");
    const orderEmailInput = document.querySelector("#order-email");
    const orderPhoneInput = document.querySelector("#order-phone");
    const mapHost = document.querySelector("#order-map-host");
    const addressDetailsInput = document.querySelector("#order-address-details");
    const orderNotesInput = document.querySelector("#order-notes");
    const orderSubmitBtn = document.querySelector("#order-submit-btn");
    const orderFeedback = document.querySelector("#order-feedback");

    const mapPicker = mapHost && window.FEMapPicker
      ? window.FEMapPicker.createMapPicker(mapHost, {})
      : null;

    function getCategories() {
      return liveCategories;
    }

    function getSubthemes() {
      return liveSubthemes;
    }

    function getFigures() {
      return liveFigures;
    }

    function applyInventoryItem(item) {
      if (!item || !item.id) return;
      const figRef = liveFigures.find((f) => f.id === item.id) || figById[item.id] || {};
      const precio = item.precio ?? figRef.precio ?? null;
      const precioSet = item.precio_set ?? figRef.precio_set ?? null;
      const piezasSet = item.piezas_set ?? figRef.piezas_set ?? null;
      const stockNum = typeof item.stock === "number" ? item.stock : null;
      const removido = Boolean(item.removido || item.estado === "removido" || (stockNum !== null && stockNum <= -1));
      const agotado = Boolean(!removido && (item.agotado || stockNum === 0));
      inventoryMap.set(item.id, {
        stock: stockNum,
        agotado,
        removido,
        estado: removido ? "removido" : (item.estado || (agotado ? "agotado" : (stockNum && stockNum > 0 ? "disponible" : "por_confirmar"))),
        precio,
        precio_set: precioSet,
        piezas_set: piezasSet,
        tamano: item.tamano ?? figRef.tamano ?? "",
        moneda: item.moneda || figRef.moneda || "CRC",
      });
    }

    function stockDescriptor(figId) {
      const figRef = liveFigures.find((f) => f.id === figId) || figById[figId];
      const info = inventoryMap.get(figId);
      const cur = info?.moneda || figRef?.moneda || "CRC";
      const precio = info?.precio ?? figRef?.precio ?? null;
      const priceText = precio !== null && precio !== undefined ? ` · ${formatMoney(precio, cur)}` : "";
      if (!info || info.stock === null) {
        return { text: "Existencias por confirmar", cls: "stock-badge is-pending", agotado: false, priceText };
      }
      if (info.removido || info.stock <= -1) {
        return { text: "Retirado", cls: "stock-badge is-out", agotado: true, priceText: "" };
      }
      if (info.agotado || info.stock === 0) {
        return { text: "Agotado", cls: "stock-badge is-out", agotado: true, priceText };
      }
      return { text: `Disponible (${info.stock})`, cls: "stock-badge is-available", agotado: false, priceText };
    }

    function registerCardBadge(figId, badgeEl, cardEl) {
      cardBadgeRefs.set(figId, { badgeEl, cardEl });
    }

    function clearCardBadges() {
      cardBadgeRefs.clear();
    }

    function syncContactFields() {
      const isAuth = Boolean(linkedUser && linkedUser.email);
      if (accountCard) accountCard.hidden = !isAuth;
      if (guestFields) guestFields.hidden = isAuth;
      if (orderNameInput) orderNameInput.required = !isAuth;
      if (orderEmailInput) orderEmailInput.required = !isAuth;
      if (orderPhoneInput) orderPhoneInput.required = !isAuth;

      if (isAuth) {
        const displayName = (linkedUser.display_name || "").trim() || linkedUser.email.split("@")[0];
        const phone = (linkedUser.phone || "").trim();
        if (acctName) acctName.textContent = displayName;
        if (acctEmail) acctEmail.textContent = linkedUser.email;
        if (acctPhone) acctPhone.textContent = phone || "Sin teléfono registrado";
        if (acctPhoneWrap) acctPhoneWrap.hidden = Boolean(phone);
      }
    }

    function updatePriceSummary() {
      if (!activePreviewFig || !orderPriceSummary || !el) return;
      const info = inventoryMap.get(activePreviewFig.id);
      const cur = info?.moneda || activePreviewFig.moneda || "CRC";
      const unit = info?.precio ?? activePreviewFig.precio ?? 0;
      const pSet = info?.precio_set ?? activePreviewFig.precio_set ?? null;
      const nSet = info?.piezas_set ?? activePreviewFig.piezas_set ?? null;
      const qty = Math.max(1, Number.parseInt(orderQtyInput?.value || "1", 10) || 1);
      const calc = calculateProgressivePrice(unit, pSet, nSet, qty);

      const lines = [
        el("div", { text: `Total estimado (${qty} ${qty === 1 ? "unidad" : "unidades"}): ` }, [
          el("strong", { text: calc.precioIndividual > 0 ? formatMoney(calc.subtotal, cur) : "Por confirmar" }),
        ]),
      ];

      if (calc.precioIndividual > 0) {
        if (calc.descuentoTotal > 0) {
          lines.push(
            el("div", {
              text: `Descuento progresivo aplicado: ${calc.descuentoPct.toFixed(1)}% · Ahorro: ${formatMoney(calc.descuentoTotal, cur)} (${formatMoney(calc.precioUnitario, cur)} c/u)`,
            }),
          );
        } else {
          lines.push(
            el("div", {
              text: `Precio unitario base: ${formatMoney(calc.precioIndividual, cur)}${pSet && nSet ? ` · Con ${nSet} pzs obtienes el set completo a ${formatMoney(pSet, cur)}` : ""}`,
            }),
          );
        }
        if (calc.esSetCompleto && nSet) {
          lines.push(
            el("div", {
              text: qty % nSet === 0
                ? `Modalidad Set completo activa (${qty / nSet} set${qty / nSet > 1 ? "s" : ""} × ${nSet} piezas).`
                : `Descuento máximo de set completo aplicado desde ${nSet} unidades.`,
            }),
          );
        }
      }
      orderPriceSummary.replaceChildren(...lines);
    }

    function setPurchaseMode(mode, adjustQty = false) {
      if (!activePreviewFig) return;
      const info = inventoryMap.get(activePreviewFig.id);
      const pSet = info?.precio_set ?? activePreviewFig.precio_set ?? null;
      const nSet = info?.piezas_set ?? activePreviewFig.piezas_set ?? null;
      const hasSet = Boolean(pSet && nSet && nSet >= 2);
      activeMode = hasSet && mode === "set" ? "set" : "individual";

      if (modeWrap) modeWrap.hidden = !hasSet;
      if (modeIndBtn) {
        modeIndBtn.classList.toggle("is-active", activeMode === "individual");
        modeIndBtn.setAttribute("aria-pressed", String(activeMode === "individual"));
      }
      if (modeSetBtn) {
        modeSetBtn.classList.toggle("is-active", activeMode === "set");
        modeSetBtn.setAttribute("aria-pressed", String(activeMode === "set"));
        if (hasSet) modeSetBtn.textContent = `Set completo (${nSet} pzs)`;
      }
      if (modeNote && hasSet) {
        const cur = info?.moneda || activePreviewFig.moneda || "CRC";
        modeNote.textContent = `Ahorra comprando múltiples figuras: el descuento sube con cada unidad hasta alcanzar el set (${formatMoney(pSet, cur)} por ${nSet} pzs).`;
      }
      if (adjustQty && orderQtyInput) {
        if (activeMode === "set" && hasSet) {
          const curQty = Math.max(1, Number.parseInt(orderQtyInput.value || "1", 10) || 1);
          if (curQty < nSet || curQty % nSet !== 0) {
            const maxAllowed = Number.parseInt(orderQtyInput.max || "50", 10) || 50;
            orderQtyInput.value = String(Math.min(maxAllowed, nSet));
          }
        } else {
          orderQtyInput.value = "1";
        }
      }
      updatePriceSummary();
    }

    function syncPreviewStockUI() {
      if (!activePreviewFig) return;
      const desc = stockDescriptor(activePreviewFig.id);
      if (previewStock) {
        previewStock.className = desc.cls;
        previewStock.textContent = `${desc.text}${desc.priceText}`;
      }
      if (previewPriceNote) {
        const sizeLabel = activePreviewFig.tamano ? ` · Tamaño: ${activePreviewFig.tamano}` : "";
        previewPriceNote.textContent = `${describeFigurePricing(activePreviewFig)}${sizeLabel}`;
      }
      if (orderSubmitBtn) {
        orderSubmitBtn.disabled = desc.agotado;
        orderSubmitBtn.textContent = desc.agotado ? "Producto agotado" : "Solicitar compra y ticket";
      }
      if (orderQtyInput) {
        const info = inventoryMap.get(activePreviewFig.id);
        orderQtyInput.disabled = desc.agotado;
        orderQtyInput.max = typeof info?.stock === "number" && info.stock > 0 ? String(info.stock) : "50";
      }
      updatePriceSummary();
    }

    function refreshStockBadges() {
      for (const [figId, ref] of cardBadgeRefs.entries()) {
        const desc = stockDescriptor(figId);
        if (ref.badgeEl) {
          ref.badgeEl.className = desc.cls;
          ref.badgeEl.textContent = `${desc.text}${desc.priceText}`;
        }
        if (ref.cardEl) {
          ref.cardEl.classList.toggle("is-out", desc.agotado);
        }
      }
      syncPreviewStockUI();
      if (typeof onStockUpdated === "function") onStockUpdated();
    }

    function openPreview(fig, trigger) {
      if (!fig || !dialog) return;
      activePreviewFig = fig;
      lastTrigger = trigger || null;
      previewImg.src = fig.image;
      previewImg.alt = `${fig.name} — F&E Anime Figures.`;
      previewFam.textContent = fig.categoryLabel || fig.category;
      previewTitle.textContent = fig.name;
      previewDesc.textContent = fig.description || "";
      previewAssist.href = `asistente.html?pieza=${encodeURIComponent(fig.name)}`;
      if (orderFeedback) {
        orderFeedback.className = "auth-feedback";
        orderFeedback.textContent = "";
      }
      if (orderQtyInput) orderQtyInput.value = "1";
      syncContactFields();
      setPurchaseMode("individual", false);
      syncPreviewStockUI();
      openAnimatedDialog(dialog);
      dialog.scrollTop = 0;
      mapPicker?.refresh();
      refreshFigureStockFromApi(fig.id);
    }

    async function refreshFigureStockFromApi(figId) {
      if (!figId) return;
      try {
        const res = await window.fetch("/api/inventory/check", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" },
          body: JSON.stringify({ producto_ids: [figId] }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data?.existencias)) {
          data.existencias.forEach((item) => applyInventoryItem(item));
          refreshStockBadges();
        }
      } catch {
        /* Keep cached stock when offline */
      }
    }

    modeIndBtn?.addEventListener("click", () => setPurchaseMode("individual", true));
    modeSetBtn?.addEventListener("click", () => setPurchaseMode("set", true));
    orderQtyInput?.addEventListener("input", () => {
      if (!activePreviewFig) return;
      const nSet = activePreviewFig.piezas_set;
      const pSet = activePreviewFig.precio_set;
      const qty = Math.max(1, Number.parseInt(orderQtyInput.value || "1", 10) || 1);
      if (pSet && nSet && nSet >= 2 && qty >= nSet && qty % nSet === 0) {
        setPurchaseMode("set", false);
      } else {
        setPurchaseMode("individual", false);
      }
    });

    orderBox?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!activePreviewFig) return;

      const isAuth = Boolean(linkedUser && linkedUser.email);
      let email = "";
      let nombre = "";
      let telefono = "";

      if (isAuth) {
        email = linkedUser.email;
        nombre = (linkedUser.display_name || "").trim() || email.split("@")[0];
        telefono = (linkedUser.phone || "").trim() || (acctPhoneInput?.value || "").trim();
        if (!telefono) {
          if (orderFeedback) {
            orderFeedback.className = "auth-feedback is-error";
            orderFeedback.textContent = "Ingresa un número de contacto para coordinar la entrega.";
          }
          acctPhoneInput?.focus();
          return;
        }
      } else {
        nombre = (orderNameInput?.value || "").trim();
        email = (orderEmailInput?.value || "").trim();
        telefono = (orderPhoneInput?.value || "").trim();
        if (!nombre) {
          if (orderFeedback) {
            orderFeedback.className = "auth-feedback is-error";
            orderFeedback.textContent = "Ingresa el nombre del cliente.";
          }
          orderNameInput?.focus();
          return;
        }
        if (!email || !email.includes("@")) {
          if (orderFeedback) {
            orderFeedback.className = "auth-feedback is-error";
            orderFeedback.textContent = "Ingresa un correo válido para enviarte el tiquete electrónico.";
          }
          orderEmailInput?.focus();
          return;
        }
        if (!telefono) {
          if (orderFeedback) {
            orderFeedback.className = "auth-feedback is-error";
            orderFeedback.textContent = "Ingresa un número de contacto para la entrega.";
          }
          orderPhoneInput?.focus();
          return;
        }
      }

      const cantidad = Math.max(1, Math.min(50, Number.parseInt(orderQtyInput?.value || "1", 10) || 1));
      const coords = mapPicker ? mapPicker.getCoordinates() : { latitud: null, longitud: null };
      const detallesDireccion = (addressDetailsInput?.value || "").trim();
      const notas = (orderNotesInput?.value || "").trim();
      const idem = typeof window.crypto?.randomUUID === "function"
        ? `ord-${window.crypto.randomUUID()}`
        : `ord-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;

      if (orderSubmitBtn) orderSubmitBtn.disabled = true;
      if (orderFeedback) {
        orderFeedback.className = "auth-feedback";
        orderFeedback.textContent = "Enviando solicitud y esperando confirmación por correo...";
      }
      try {
        const res = await window.fetch("/api/orders", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" },
          body: JSON.stringify({
            items: [{
              producto_id: activePreviewFig.id,
              cantidad,
              modalidad: activeMode === "set" ? "set" : "individual",
            }],
            email,
            nombre,
            telefono,
            latitud: coords.latitud ?? coords.lat ?? null,
            longitud: coords.longitud ?? coords.lng ?? null,
            detalles_direccion: detallesDireccion,
            notas,
            idempotency_key: idem,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ticket_enviado === true && data.stock_updated === true) {
          if (isAuth && telefono && !linkedUser.phone) {
            linkedUser.phone = telefono;
            syncContactFields();
          }
          if (Array.isArray(data.inventario_actualizado)) {
            data.inventario_actualizado.forEach((inv) => {
              applyInventoryItem({
                id: inv.producto_id || inv.id,
                stock: inv.stock,
                agotado: inv.agotado,
                estado: inv.estado,
                precio: inv.precio,
                moneda: inv.moneda,
              });
            });
            refreshStockBadges();
          }
          refreshFigureStockFromApi(activePreviewFig.id);
          if (orderFeedback) {
            orderFeedback.className = "auth-feedback is-ok";
            const totalTxt = data.total ? ` Total: ${formatMoney(data.total, data.moneda || "CRC")}.` : "";
            orderFeedback.textContent = `${data.mensaje || "Ticket enviado y stock actualizado."}${data.ticket_numero ? ` Ticket: ${data.ticket_numero}.` : ""}${totalTxt}`;
          }
        } else {
          if (orderFeedback) {
            orderFeedback.className = "auth-feedback is-error";
            orderFeedback.textContent = data?.mensaje || data?.detail || "El inventario se actualizará únicamente cuando se confirme el envío de tu tiquete por correo.";
          }
        }
      } catch {
        if (orderFeedback) {
          orderFeedback.className = "auth-feedback is-error";
          orderFeedback.textContent = "No fue posible contactar con el servidor de pedidos.";
        }
      } finally {
        syncPreviewStockUI();
      }
    });

    async function hydrateAuthUser() {
      try {
        const res = await window.fetch("/api/auth/session", { credentials: "same-origin" });
        if (!res.ok) return;
        const data = await res.json();
        linkedUser = data?.authenticated && data?.user?.email ? data.user : null;
        syncContactFields();
      } catch {
        linkedUser = null;
      }
    }

    async function hydrateCatalogInventory() {
      try {
        const res = await window.fetch("/api/catalog", { credentials: "same-origin" });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data?.categories) && data.categories.length) {
          liveCategories = data.categories.map((c) => ({ ...(catBySlug[c.slug] || {}), ...c }));
        }
        if (Array.isArray(data?.subthemes) && data.subthemes.length) {
          const mergedSubs = SUBTHEMES.slice();
          data.subthemes.forEach((s) => {
            const idx = mergedSubs.findIndex((m) => m.id === s.id);
            const fallbackBase = subById[s.id] || subById["umbral-lunar"] || SUBTHEMES[0];
            const merged = { ...fallbackBase, ...s };
            if (idx >= 0) mergedSubs[idx] = merged;
            else mergedSubs.push(merged);
          });
          liveSubthemes = mergedSubs;
        }
        if (Array.isArray(data?.figures)) {
          const catMap = Object.fromEntries(liveCategories.map((c) => [c.slug, c]));
          const nextFigs = [];
          data.figures.forEach((f) => {
            applyInventoryItem(f);
            const info = inventoryMap.get(f.id);
            if (info?.removido) return;
            const base = figById[f.id] || {};
            const cat = catMap[f.category] || catMap.novedades || liveCategories[0];
            nextFigs.push({
              ...base,
              ...f,
              category: f.category || base.category || "novedades",
              categoryLabel: f.categoryLabel || base.categoryLabel || (cat ? cat.name.toUpperCase() : "NOVEDADES"),
              subtheme: f.subtheme || base.subtheme || (cat ? cat.defaultSubtheme : "umbral-lunar"),
              background: f.background || base.background || (cat ? cat.background : "assets/fondos/Fondo_OnePiece_3.jfif"),
            });
          });
          liveFigures = nextFigs;
          if (typeof onCatalogUpdated === "function") {
            onCatalogUpdated({ categories: liveCategories, subthemes: liveSubthemes, figures: liveFigures });
          } else {
            refreshStockBadges();
          }
        }
      } catch {
        /* Offline fallback keeps local catalog */
      }
    }

    function getLastTrigger() {
      return lastTrigger;
    }

    return {
      getCategories,
      getSubthemes,
      getFigures,
      stockDescriptor,
      registerCardBadge,
      clearCardBadges,
      refreshStockBadges,
      openPreview,
      hydrateAuthUser,
      hydrateCatalogInventory,
      getLastTrigger,
    };
  }

  window.FE_CATALOG = Object.freeze({
    CATEGORIES,
    SUBTHEMES,
    FIGURES,
    calculateProgressivePrice,
    formatMoney,
    describeFigurePricing,
    createSharedStore,
  });
})();
