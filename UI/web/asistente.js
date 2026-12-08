/* Cliente autenticado para chat multimodal (texto, imagen, audio y video) y solicitudes al operador.
   Deriva PBKDF2-HMAC-SHA256 + sal en el navegador antes de enviar credenciales y monta #chat-root solo tras autenticarse. */
(() => {
  "use strict";

  const { el, initShell, setAmbientFrame, animateCardsStagger } = window.FEFrameEngine;
  initShell();
  setAmbientFrame("neutral");

  const statusBanner = document.querySelector("#api-status-banner");
  const authView = document.querySelector("#auth-view");
  const chatRoot = document.querySelector("#chat-root");

  const tabLogin = document.querySelector("#tab-login");
  const tabRegister = document.querySelector("#tab-register");
  const tabReset = document.querySelector("#tab-reset");
  const authForm = document.querySelector("#auth-form");
  const nameField = document.querySelector("#name-field");
  const authName = document.querySelector("#auth-name");
  const phoneField = document.querySelector("#phone-field");
  const authPhone = document.querySelector("#auth-phone");
  const authEmail = document.querySelector("#auth-email");
  const authPassword = document.querySelector("#auth-password");
  const togglePwBtn = document.querySelector("#toggle-password");
  const resetTokenField = document.querySelector("#reset-token-field");
  const resetTokenInput = document.querySelector("#reset-token-input");
  const authFeedback = document.querySelector("#auth-feedback");
  const authSubmitBtn = document.querySelector("#auth-submit-btn");

  let authMode = "login"; // 'login' | 'register' | 'reset'
  let currentUser = null;
  let conversations = [];
  let activeConvId = null;
  let pendingFiles = []; // [{ file, kind }]
  let chatUi = null; // references created ONLY after auth succeeds
  let mediaLimits = {
    max_image_bytes: 10 * 1024 * 1024,
    max_audio_bytes: 25 * 1024 * 1024,
    max_video_bytes: 50 * 1024 * 1024,
    max_files_per_message: 5,
  };

  function showBanner(text, level = "") {
    if (!text) {
      statusBanner.hidden = true;
      return;
    }
    statusBanner.className = `status-banner${level ? ` is-${level}` : ""}`;
    statusBanner.textContent = text;
    statusBanner.hidden = false;
  }

  async function apiJson(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = { ...(options.headers || {}) };
    if (method !== "GET" && method !== "HEAD") {
      headers["X-Requested-With"] = "fetch";
    }
    if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const resp = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers,
    });
    const isJson = (resp.headers.get("content-type") || "").includes("application/json");
    const data = isJson ? await resp.json() : null;
    if (!resp.ok) {
      const msg = data?.detail || `Error HTTP ${resp.status}`;
      const err = new Error(msg);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  /* ---- Client-side PBKDF2-HMAC-SHA256 + Salt (never sends plaintext passwords) ---- */
  function bytesToHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function hexToBytes(hex) {
    const clean = String(hex || "").trim();
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i += 1) {
      out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }

  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  function sha256Bytes(msgBytes) {
    const bitLen = msgBytes.length * 8;
    const padLen = ((msgBytes.length + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(padLen);
    buf.set(msgBytes, 0);
    buf[msgBytes.length] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(padLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let off = 0; off < padLen; off += 64) {
      for (let i = 0; i < 16; i += 1) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i += 1) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i += 1) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    const out = new Uint8Array(32);
    const od = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => od.setUint32(idx * 4, val, false));
    return out;
  }

  function hmacSha256(keyBytes, dataBytes) {
    let key = keyBytes.length > 64 ? sha256Bytes(keyBytes) : keyBytes;
    const ipad = new Uint8Array(64 + dataBytes.length);
    const opad = new Uint8Array(96);
    ipad.fill(0x36, 0, 64);
    opad.fill(0x5c, 0, 64);
    for (let i = 0; i < key.length; i += 1) {
      ipad[i] ^= key[i];
      opad[i] ^= key[i];
    }
    ipad.set(dataBytes, 64);
    const inner = sha256Bytes(ipad);
    opad.set(inner, 64);
    return sha256Bytes(opad);
  }

  function pbkdf2Sha256Fallback(passwordBytes, saltBytes, iterations) {
    const block1 = new Uint8Array(saltBytes.length + 4);
    block1.set(saltBytes, 0);
    block1[saltBytes.length + 3] = 1;
    let u = hmacSha256(passwordBytes, block1);
    const t = new Uint8Array(u);
    for (let i = 1; i < iterations; i += 1) {
      u = hmacSha256(passwordBytes, u);
      for (let j = 0; j < 32; j += 1) t[j] ^= u[j];
    }
    return t;
  }

  async function deriveClientPasswordHash(email, rawPassword) {
    const saltRes = await apiJson("/api/auth/salt", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    const clientSalt = saltRes.client_salt;
    const iterations = Number(saltRes.iterations) || 150000;
    const enc = new TextEncoder();
    const pwBytes = enc.encode(rawPassword);
    const saltBytes = hexToBytes(clientSalt);

    let derived;
    if (window.crypto?.subtle) {
      const keyMaterial = await window.crypto.subtle.importKey(
        "raw",
        pwBytes,
        { name: "PBKDF2" },
        false,
        ["deriveBits"],
      );
      const bits = await window.crypto.subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations },
        keyMaterial,
        256,
      );
      derived = new Uint8Array(bits);
    } else {
      derived = pbkdf2Sha256Fallback(pwBytes, saltBytes, iterations);
    }
    return {
      client_salt: clientSalt,
      password_hash: `pbkdf2_sha256$${iterations}$${clientSalt}$${bytesToHex(derived)}`,
    };
  }

  /* ---- Auth mode tabs & submission ---- */
  function setAuthMode(mode) {
    authMode = mode;
    authFeedback.textContent = "";
    authFeedback.className = "auth-feedback";
    const isReg = mode === "register";
    const isReset = mode === "reset";

    tabLogin.classList.toggle("is-active", mode === "login");
    tabRegister.classList.toggle("is-active", isReg);
    tabReset.classList.toggle("is-active", isReset);
    tabLogin.setAttribute("aria-selected", String(mode === "login"));
    tabRegister.setAttribute("aria-selected", String(isReg));
    tabReset.setAttribute("aria-selected", String(isReset));

    nameField.hidden = !isReg;
    if (phoneField) phoneField.hidden = !isReg;
    resetTokenField.hidden = !isReset;
    authPassword.autocomplete = isReg || isReset ? "new-password" : "current-password";

    if (mode === "login") authSubmitBtn.textContent = "Entrar";
    else if (isReg) authSubmitBtn.textContent = "Crear cuenta";
    else authSubmitBtn.textContent = "Solicitar o confirmar recuperación";

    animateCardsStagger(authForm.querySelectorAll(".form-field:not([hidden])"));
  }

  tabLogin.addEventListener("click", () => setAuthMode("login"));
  tabRegister.addEventListener("click", () => setAuthMode("register"));
  tabReset.addEventListener("click", () => setAuthMode("reset"));

  togglePwBtn.addEventListener("click", () => {
    const show = authPassword.type === "password";
    authPassword.type = show ? "text" : "password";
    togglePwBtn.textContent = show ? "Ocultar" : "Ver";
    togglePwBtn.setAttribute("aria-pressed", String(show));
  });

  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authFeedback.className = "auth-feedback";
    authFeedback.textContent = "";
    const email = authEmail.value.trim();
    const rawPassword = authPassword.value;

    authSubmitBtn.disabled = true;
    try {
      if (authMode === "login") {
        if (rawPassword.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
        const { client_salt, password_hash } = await deriveClientPasswordHash(email, rawPassword);
        const res = await apiJson("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password_hash, client_salt }),
        });
        currentUser = res.user;
        authPassword.value = "";
        await mountChatWorkspace();
      } else if (authMode === "register") {
        if (rawPassword.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
        const { client_salt, password_hash } = await deriveClientPasswordHash(email, rawPassword);
        const res = await apiJson("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            email,
            password_hash,
            client_salt,
            display_name: authName.value.trim(),
            phone: authPhone ? authPhone.value.trim() : "",
          }),
        });
        currentUser = res.user;
        authPassword.value = "";
        await mountChatWorkspace();
      } else {
        const token = resetTokenInput.value.trim();
        if (token) {
          if (rawPassword.length < 8) throw new Error("La nueva contraseña debe tener al menos 8 caracteres.");
          const { client_salt, password_hash } = await deriveClientPasswordHash(email, rawPassword);
          const res = await apiJson("/api/auth/password-reset/confirm", {
            method: "POST",
            body: JSON.stringify({
              token,
              email,
              new_password_hash: password_hash,
              client_salt,
            }),
          });
          authFeedback.className = "auth-feedback is-ok";
          authFeedback.textContent = res.message;
          resetTokenInput.value = "";
          authPassword.value = "";
          setAuthMode("login");
        } else {
          const res = await apiJson("/api/auth/password-reset/request", {
            method: "POST",
            body: JSON.stringify({ email }),
          });
          authFeedback.className = "auth-feedback is-ok";
          authFeedback.textContent = res.message;
        }
      }
    } catch (err) {
      authFeedback.className = "auth-feedback is-error";
      authFeedback.textContent = err.message || "No se pudo completar la operación.";
    } finally {
      authSubmitBtn.disabled = false;
    }
  });

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  const STARTER_PROMPTS = [
    { icon: "icon-package", text: "Consultar el estado de mis pedidos y entregas" },
    { icon: "icon-tag", text: "Quiero comprar figuras o cotizar un set completo" },
    { icon: "icon-calendar", text: "Agendar o reprogramar la fecha de entrega de mi pedido" },
    { icon: "icon-info", text: "Consultar tamaños, materiales o disponibilidad de una figura" },
    { icon: "icon-alert", text: "Reportar un inconveniente o reclamo con mi compra" },
  ];
  let latestRequests = [];
  let onDocClick = null;
  let sidebarHidden = window.matchMedia && window.matchMedia("(max-width: 1020px)").matches;
  const assistantPage = document.querySelector(".assistant-page");
  const toolDialog = document.querySelector("#assistant-tool-dialog");

  function svgIcon(symbolId, className = "") {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", className ? `ai-icon ${className}` : "ai-icon");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", `#${symbolId}`);
    use.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", `#${symbolId}`);
    svg.appendChild(use);
    return svg;
  }

  function revokeItemPreview(item) {
    if (item && item.previewUrl) {
      URL.revokeObjectURL(item.previewUrl);
      item.previewUrl = null;
    }
  }

  function clearPendingFiles() {
    pendingFiles.forEach(revokeItemPreview);
    pendingFiles = [];
    renderPendingChips();
  }

  function renderPendingChips() {
    if (!chatUi) return;
    chatUi.pendingChips.hidden = pendingFiles.length === 0;
    chatUi.pendingChips.replaceChildren(
      ...pendingFiles.map((item, idx) => {
        const preview = item.kind === "image" && item.previewUrl
          ? el("img", { class: "ai-thumb-img", src: item.previewUrl, alt: item.file.name })
          : el("span", { class: "ai-thumb-badge" }, [
              svgIcon(item.kind === "audio" ? "icon-mic" : "icon-video"),
            ]);
        return el("div", { class: "ai-thumb-chip" }, [
          preview,
          el("div", { class: "ai-thumb-meta" }, [
            el("strong", { text: item.file.name }),
            el("span", { class: "sample-note", text: `${item.kind.toUpperCase()} · ${formatBytes(item.file.size)}` }),
          ]),
          el("button", {
            type: "button",
            class: "text-button",
            "aria-label": `Quitar ${item.file.name}`,
            onClick: () => {
              const [removed] = pendingFiles.splice(idx, 1);
              revokeItemPreview(removed);
              renderPendingChips();
            },
          }, ["×"]),
        ]);
      }),
    );

    const hasImage = pendingFiles.some((item) => item.kind === "image");
    if (chatUi.btnPickImage) chatUi.btnPickImage.disabled = hasImage;
    if (chatUi.btnCamImage) chatUi.btnCamImage.disabled = hasImage;
  }

  function setComposerFeedback(message = "") {
    if (!chatUi) return;
    const text = String(message || "").trim();
    chatUi.composerFeedback.textContent = text;
    chatUi.composerFeedback.hidden = !text;
  }

  function addSelectedFiles(fileList, kind) {
    if (!chatUi) return;
    setComposerFeedback("");
    const limitMap = {
      image: mediaLimits.max_image_bytes,
      audio: mediaLimits.max_audio_bytes,
      video: mediaLimits.max_video_bytes,
    };
    for (const file of [...fileList]) {
      if (kind === "image" && pendingFiles.some((item) => item.kind === "image")) {
        setComposerFeedback("Solo se permite subir una imagen por mensaje.");
        break;
      }
      if (pendingFiles.length >= mediaLimits.max_files_per_message) {
        setComposerFeedback(`Máximo ${mediaLimits.max_files_per_message} adjuntos por mensaje.`);
        break;
      }
      if (file.size > limitMap[kind]) {
        setComposerFeedback(`${file.name} supera el límite permitido (${formatBytes(limitMap[kind])}).`);
        continue;
      }
      const previewUrl = kind === "image" ? URL.createObjectURL(file) : null;
      pendingFiles.push({ file, kind, previewUrl });
    }
    renderPendingChips();
  }

  function buildAttachmentNode(att) {
    if (att.media_type === "image") {
      return el("div", { class: "att-media-card" }, [
        el("img", { src: att.url, alt: att.original_name, loading: "lazy" }),
        el("span", { class: "sample-note", text: `${att.original_name} · ${formatBytes(att.size_bytes)}` }),
      ]);
    }
    if (att.media_type === "audio") {
      return el("div", { class: "att-media-card" }, [
        el("audio", { controls: true, preload: "metadata", src: att.url }),
        el("span", { class: "sample-note", text: `${att.original_name} · ${formatBytes(att.size_bytes)}` }),
      ]);
    }
    return el("div", { class: "att-media-card" }, [
      el("video", { controls: true, preload: "metadata", src: att.url }),
      el("span", { class: "sample-note", text: `${att.original_name} · ${formatBytes(att.size_bytes)}` }),
    ]);
  }

  function buildAiWelcome() {
    const firstName = String(currentUser?.display_name || "").trim().split(/\s+/)[0];
    const greeting = firstName ? `Hola ${firstName}, ¿en qué te ayudo hoy?` : "¿En qué te ayudo hoy?";
    return el("section", { class: "ai-welcome", "aria-label": "Inicio de conversación" }, [
      el("img", { class: "ai-welcome-mark", src: "assets/Logo/F%26E_Logo.png", alt: "", width: "52", height: "52" }),
      el("h2", { class: "ai-welcome-title", text: greeting }),
      el("p", {
        class: "ai-welcome-sub",
        text: "Atención sobre pedidos, compras, entregas, características de la mercadería y reclamos de la tienda.",
      }),
      el("div", { class: "ai-starter-list" }, STARTER_PROMPTS.map((item) =>
        el("button", {
          type: "button",
          class: "ai-starter-row",
          onClick: () => {
            if (!chatUi) return;
            chatUi.chatInput.value = item.text;
            autoResizeInput(chatUi.chatInput);
            chatUi.chatInput.focus();
          },
        }, [
          svgIcon(item.icon, "ai-starter-ico"),
          el("span", { text: item.text }),
        ]),
      )),
    ]);
  }

  function renderMessages(messages) {
    if (!chatUi) return;
    if (!messages.length) {
      chatUi.chatMessages.replaceChildren(buildAiWelcome());
      return;
    }

    chatUi.chatMessages.replaceChildren(
      ...messages.map((m) => {
        const isUser = m.role === "user";
        const metaChildren = [
          el("span", { class: "ai-msg-role", text: isUser ? "Tú" : "Asistente F&E" }),
        ];
        if (m.content) {
          const copyBtn = el("button", {
            type: "button",
            class: "ai-copy-btn",
            "aria-label": "Copiar mensaje",
            onClick: async () => {
              try {
                await navigator.clipboard.writeText(m.content);
                copyBtn.textContent = "Copiado";
                window.setTimeout(() => {
                  copyBtn.replaceChildren(svgIcon("icon-copy"), el("span", { text: "Copiar" }));
                }, 1500);
              } catch {
                /* ignore clipboard errors */
              }
            },
          }, [svgIcon("icon-copy"), el("span", { text: "Copiar" })]);
          metaChildren.push(copyBtn);
        }

        const bubbleChildren = [el("div", { class: "ai-msg-meta" }, metaChildren)];
        if (m.content) bubbleChildren.push(el("div", { class: "ai-msg-text", text: m.content }));
        if (m.attachments?.length) {
          bubbleChildren.push(el("div", { class: "msg-attachments" }, m.attachments.map(buildAttachmentNode)));
        }
        if (m.sources?.length) {
          bubbleChildren.push(
            el("div", { class: "sample-note ai-sources" }, [
              el("strong", { text: "Fuentes: " }),
              el("span", { text: m.sources.map((s) => s.title || s.reference).join(" · ") }),
            ]),
          );
        }
        if (isUser && m.webhook_status && m.webhook_status !== "ok") {
          const notes = {
            webhook_not_configured: "Mensaje guardado. El servicio de respuestas automáticas todavía no está conectado.",
            webhook_timeout: "Mensaje guardado, pero la respuesta automática tardó demasiado en responder.",
            webhook_error: "Mensaje guardado, pero el servicio de respuestas automáticas no devolvió una respuesta válida.",
          };
          bubbleChildren.push(el("span", { class: "sample-note", text: notes[m.webhook_status] || "" }));
        }

        return el("article", { class: `ai-msg-row ${isUser ? "is-user" : "is-assistant"}` }, [
          el("div", { class: "ai-avatar", "aria-hidden": "true", text: isUser ? "Tú" : "F&E" }),
          el("div", { class: "ai-msg-bubble" }, bubbleChildren),
        ]);
      }),
    );
    animateCardsStagger(chatUi.chatMessages.querySelectorAll(".ai-msg-row"));
    chatUi.chatMessages.scrollTop = chatUi.chatMessages.scrollHeight;
  }

  function appendThinkingBubble() {
    if (!chatUi) return null;
    const row = el("article", { class: "ai-msg-row is-assistant is-thinking", "aria-live": "polite" }, [
      el("div", { class: "ai-avatar", "aria-hidden": "true", text: "F&E" }),
      el("div", { class: "ai-msg-bubble" }, [
        el("div", { class: "ai-typing", "aria-label": "Asistente redactando respuesta" }, [
          el("span", { class: "ai-typing-dot" }),
          el("span", { class: "ai-typing-dot" }),
          el("span", { class: "ai-typing-dot" }),
        ]),
      ]),
    ]);
    chatUi.chatMessages.appendChild(row);
    chatUi.chatMessages.scrollTop = chatUi.chatMessages.scrollHeight;
    return row;
  }

  function renderRequests(reqs) {
    latestRequests = Array.isArray(reqs) ? reqs : [];
    if (!chatUi) return;
    chatUi.reqHistory.replaceChildren(
      ...latestRequests.map((r) =>
        el("div", { class: "request-item" }, [
          el("strong", { text: `${r.reference_code} · Estado: ${r.status}` }),
          el("span", { text: r.summary }),
          el("span", { class: "sample-note", text: `Aviso por correo n8n: ${r.email_notice_status}` }),
        ]),
      ),
    );
    animateCardsStagger(chatUi.reqHistory.querySelectorAll(".request-item"));
  }

  function setSidebarHidden(hidden) {
    sidebarHidden = Boolean(hidden);
    chatRoot.classList.toggle("is-sidebar-hidden", sidebarHidden);
    if (!chatUi) return;
    const labelText = sidebarHidden ? "Mostrar historial" : "Ocultar historial";
    chatUi.toggleSidebarBtn.setAttribute("aria-expanded", String(!sidebarHidden));
    chatUi.toggleSidebarBtn.setAttribute("aria-label", labelText);
    chatUi.toggleSidebarBtn.setAttribute("title", labelText);
    if (chatUi.toggleSidebarLabel) {
      chatUi.toggleSidebarLabel.textContent = labelText;
    }
  }

  function autoResizeInput(textarea) {
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 168)}px`;
  }

  function renderConversationList() {
    if (!chatUi) return;
    chatUi.convList.replaceChildren(
      ...conversations.map((c) =>
        el("div", { class: `conv-item${c.id === activeConvId ? " is-active" : ""}` }, [
          el("button", {
            type: "button",
            class: "conv-select",
            text: c.title,
            onClick: async () => {
              try {
                await selectConversation(c.id);
                if (window.matchMedia && window.matchMedia("(max-width: 1020px)").matches) {
                  setSidebarHidden(true);
                }
              } catch (err) {
                if (err?.status === 404) {
                  await loadConversations();
                } else {
                  setComposerFeedback(err?.message || "No se pudo cargar la conversación.");
                }
              }
            },
          }),
          el("button", {
            type: "button",
            class: "text-button",
            "aria-label": `Eliminar ${c.title}`,
            onClick: async (e) => {
              e.stopPropagation();
              const btn = e.currentTarget;
              btn.disabled = true;
              try {
                await apiJson(`/api/conversations/${encodeURIComponent(c.id)}`, { method: "DELETE" });
              } catch (err) {
                if (err?.status !== 404) {
                  btn.disabled = false;
                  setComposerFeedback(err?.message || "No se pudo eliminar la conversación.");
                  return;
                }
              }
              if (activeConvId === c.id) activeConvId = null;
              await loadConversations();
            },
          }, ["×"]),
        ]),
      ),
    );
  }

  async function selectConversation(cid, allowRetry = true) {
    if (!chatUi || !cid) return;
    activeConvId = cid;
    renderConversationList();
    try {
      const data = await apiJson(`/api/conversations/${encodeURIComponent(cid)}`);
      if (!chatUi || activeConvId !== cid) return;
      chatUi.activeConvTitle.textContent = data.conversation.title;
      renderMessages(data.messages);
      renderRequests(data.operator_requests);
    } catch (err) {
      if (err?.status === 404 && allowRetry) {
        activeConvId = null;
        await loadConversations();
        return;
      }
      throw err;
    }
  }

  async function loadConversations() {
    const data = await apiJson("/api/conversations");
    conversations = data.conversations;
    if (!conversations.length) {
      const created = await apiJson("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ title: "Consulta de figuras" }),
      });
      conversations = [created.conversation];
    }
    const targetId = conversations.some((c) => c.id === activeConvId) ? activeConvId : conversations[0].id;
    await selectConversation(targetId);
  }

  function unmountChatWorkspace() {
    if (onDocClick) {
      document.removeEventListener("click", onDocClick);
      onDocClick = null;
    }
    if (window.FEMediaCapture && typeof window.FEMediaCapture.stopAll === "function") {
      window.FEMediaCapture.stopAll();
    }
    if (toolDialog) {
      if (toolDialog.open) toolDialog.close();
      toolDialog.replaceChildren();
    }
    pendingFiles.forEach(revokeItemPreview);
    currentUser = null;
    conversations = [];
    latestRequests = [];
    activeConvId = null;
    pendingFiles = [];
    chatUi = null;
    if (assistantPage) assistantPage.classList.remove("is-chat-active");
    chatRoot.classList.remove("is-sidebar-hidden");
    chatRoot.replaceChildren();
    chatRoot.hidden = true;
    authView.hidden = false;
    authForm.reset();
    authPassword.type = "password";
    togglePwBtn.textContent = "Ver";
    togglePwBtn.setAttribute("aria-pressed", "false");
    setAuthMode("login");
  }

  function buildChatWorkspaceDom() {
    const userBadge = el("span", { class: "ai-user-meta", id: "user-badge", text: "Cuenta activa" });
    const closeSidebarBtn = el("button", {
      type: "button",
      class: "ai-ghost-icon-btn mobile-sidebar-close",
      "aria-label": "Ocultar historial",
      onClick: () => setSidebarHidden(true),
    }, [svgIcon("icon-close")]);
    const newConvBtn = el("button", { type: "button", class: "ai-new-conv-btn", id: "new-conv-btn" }, [
      svgIcon("icon-plus"),
      el("span", { text: "Nueva conversación" }),
    ]);
    const convList = el("div", { class: "conv-list", id: "conv-list" });
    const openOrdersBtn = el("button", { type: "button", class: "ai-sidebar-nav-btn", id: "open-orders-btn" }, [
      svgIcon("icon-package"),
      el("span", { text: "Mis pedidos y entregas" }),
    ]);
    const openRequestBtn = el("button", { type: "button", class: "ai-sidebar-nav-btn", id: "open-request-btn" }, [
      svgIcon("icon-support"),
      el("span", { text: "Solicitud al operador" }),
    ]);
    const logoutBtn = el("button", { type: "button", class: "ai-sidebar-nav-btn", id: "logout-btn" }, [
      svgIcon("icon-logout"),
      el("span", { text: "Cerrar sesión" }),
    ]);

    const toggleSidebarLabel = el("span", { text: "Ocultar historial" });
    const toggleSidebarBtn = el("button", {
      type: "button",
      class: "ai-sidebar-toggle",
      id: "toggle-sidebar-btn",
      "aria-expanded": "true",
      "aria-label": "Ocultar historial",
    }, [svgIcon("icon-sidebar"), toggleSidebarLabel]);

    const activeConvTitle = el("h1", { class: "ai-topbar-title", id: "active-conv-title", text: "Asistente F&E" });
    const webhookPill = el("span", { class: "ai-status-pill is-pending", id: "webhook-pill", text: "Enlace n8n" });
    const chatMessages = el("div", { class: "ai-thread", id: "chat-messages", "aria-live": "polite" });

    const reqSummary = el("textarea", {
      class: "composer-textarea",
      id: "request-summary",
      rows: "3",
      placeholder: "Describe brevemente tu solicitud para revisión del operador…",
    });
    const reqStatusNote = el("span", { class: "sample-note", id: "request-status-note", text: "Aún no enviada." });
    const reqSubmitBtn = el("button", { type: "button", class: "button button-primary", id: "submit-request-btn", text: "Registrar solicitud" });
    const reqHistory = el("div", { class: "ai-tool-history", id: "requests-history" });

    const refreshOrdersBtn = el("button", { type: "button", class: "chip-button", id: "refresh-orders-btn", text: "Actualizar" });
    const ordersStatusNote = el("span", { class: "sample-note", id: "orders-status-note", text: "Consultando pedidos…" });
    const ordersList = el("div", { class: "order-history-list", id: "orders-history-list" });

    const reqPanel = el("div", { class: "ai-tool-panel", id: "request-card" }, [
      el("p", { class: "sample-note", text: "Resumen editable para seguimiento manual por un operador (el registro es solo para seguimiento):" }),
      reqSummary,
      el("div", { class: "composer-toolbar" }, [reqStatusNote, reqSubmitBtn]),
      reqHistory,
    ]);

    const ordersPanel = el("div", { class: "ai-tool-panel", id: "orders-panel" }, [
      el("div", { class: "composer-toolbar" }, [ordersStatusNote, refreshOrdersBtn]),
      ordersList,
    ]);

    const chatInput = el("textarea", {
      class: "ai-composer-input",
      id: "chat-input",
      rows: "1",
      maxlength: "4000",
      "aria-label": "Escribe tu consulta sobre pedidos, compras o mercadería",
      placeholder: "Pregunta sobre tus pedidos, compras, entregas o mercadería…",
    });
    const pendingChips = el("div", { class: "ai-preview-strip", id: "pending-chips", hidden: true });
    const pickImage = el("input", { class: "hidden-file-input", id: "pick-image", type: "file", accept: "image/png,image/jpeg,image/webp,image/gif" });
    const pickAudio = el("input", { class: "hidden-file-input", id: "pick-audio", type: "file", accept: "audio/mpeg,audio/wav,audio/ogg,audio/flac,audio/mp4,audio/webm,.mp3,.wav,.ogg,.flac,.m4a,.weba" });
    const pickVideo = el("input", { class: "hidden-file-input", id: "pick-video", type: "file", accept: "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" });

    const btnPickImage = el("button", { type: "button", class: "attach-opt-btn", id: "btn-pick-image" }, [svgIcon("icon-upload"), el("span", { text: "Subir imagen (máx. 1)" })]);
    const btnPickAudio = el("button", { type: "button", class: "attach-opt-btn", id: "btn-pick-audio" }, [svgIcon("icon-upload"), el("span", { text: "Subir audio" })]);
    const btnPickVideo = el("button", { type: "button", class: "attach-opt-btn", id: "btn-pick-video" }, [svgIcon("icon-upload"), el("span", { text: "Subir video" })]);

    const btnCamImage = el("button", { type: "button", class: "attach-opt-btn", id: "btn-cam-image" }, [svgIcon("icon-camera"), el("span", { text: "Tomar foto (cámara)" })]);
    const btnRecAudio = el("button", { type: "button", class: "attach-opt-btn", id: "btn-rec-audio" }, [svgIcon("icon-mic"), el("span", { text: "Grabar audio (máx. 2 min)" })]);
    const btnRecVideo = el("button", { type: "button", class: "attach-opt-btn", id: "btn-rec-video" }, [svgIcon("icon-video"), el("span", { text: "Grabar video (máx. 1 min)" })]);

    const attachMenu = el("div", { class: "attach-menu", id: "attach-menu", hidden: true }, [
      el("div", { class: "attach-group" }, [
        el("p", { class: "attach-group-title", text: "Desde archivo" }),
        btnPickImage,
        btnPickAudio,
        btnPickVideo,
      ]),
      el("div", { class: "attach-group" }, [
        el("p", { class: "attach-group-title", text: "Generar en el momento" }),
        btnCamImage,
        btnRecAudio,
        btnRecVideo,
      ]),
    ]);

    const attachToggleBtn = el("button", {
      type: "button",
      class: "ai-ghost-icon-btn",
      id: "attach-toggle-btn",
      "aria-expanded": "false",
      "aria-controls": "attach-menu",
      "aria-label": "Adjuntar archivo o grabar en vivo",
      title: "Adjuntar o capturar",
    }, [svgIcon("icon-plus")]);

    const quickMicBtn = el("button", {
      type: "button",
      class: "ai-ghost-icon-btn",
      id: "quick-mic-btn",
      "aria-label": "Grabar nota de audio en vivo",
      title: "Grabar audio (máx. 2 min)",
    }, [svgIcon("icon-mic")]);

    const sendBtn = el("button", {
      type: "submit",
      class: "ai-send-btn",
      id: "send-btn",
      "aria-label": "Enviar consulta",
      title: "Enviar",
    }, [svgIcon("icon-arrow-up")]);
    const composerFeedback = el("p", { class: "ai-composer-feedback", id: "composer-feedback", role: "status", hidden: true });

    const chatForm = el("form", { class: "ai-composer-dock", id: "chat-form" }, [
      pendingChips,
      chatInput,
      composerFeedback,
      el("div", { class: "ai-composer-bar" }, [
        el("div", { class: "ai-composer-left" }, [
          el("div", { class: "attach-menu-wrap" }, [attachToggleBtn, attachMenu]),
          el("span", { class: "ai-limits-hint", text: "1 img · audio 2m · video 1m" }),
        ]),
        el("div", { class: "ai-composer-right" }, [
          quickMicBtn,
          sendBtn,
        ]),
      ]),
      pickImage,
      pickAudio,
      pickVideo,
    ]);

    const sidebar = el("aside", { class: "ai-sidebar", "aria-label": "Historial de conversaciones" }, [
      el("div", { class: "ai-sidebar-top" }, [
        el("span", { class: "ai-sidebar-brand", text: "F&E Asistente" }),
        closeSidebarBtn,
      ]),
      newConvBtn,
      el("div", { class: "ai-sidebar-nav" }, [
        openOrdersBtn,
        openRequestBtn,
      ]),
      el("p", { class: "ai-sidebar-section-label", text: "Conversaciones" }),
      convList,
      el("div", { class: "ai-sidebar-foot" }, [
        userBadge,
        logoutBtn,
      ]),
    ]);

    const mainCol = el("div", { class: "ai-main" }, [
      el("header", { class: "ai-topbar" }, [
        el("div", { class: "ai-topbar-left" }, [
          toggleSidebarBtn,
          activeConvTitle,
        ]),
        webhookPill,
      ]),
      chatMessages,
      chatForm,
    ]);

    chatRoot.replaceChildren(sidebar, mainCol);

    function closeAttachMenu() {
      attachMenu.hidden = true;
      attachToggleBtn.setAttribute("aria-expanded", "false");
    }

    function openToolModal(kind) {
      if (!toolDialog) return;
      const isOrders = kind === "orders";
      const titleText = isOrders ? "Mis pedidos y entregas" : "Solicitud al operador";
      const closeBtn = el("button", {
        type: "button",
        class: "ai-ghost-icon-btn",
        "aria-label": "Cerrar panel",
        onClick: () => toolDialog.close(),
      }, [svgIcon("icon-close")]);
      const card = el("div", { class: "tool-panel" }, [
        el("div", { class: "tool-dialog-head" }, [
          el("h2", { text: titleText }),
          closeBtn,
        ]),
        el("div", { class: "tool-dialog-body" }, [isOrders ? ordersPanel : reqPanel]),
      ]);
      toolDialog.replaceChildren(card);
      if (isOrders) {
        loadUserOrders();
      } else {
        renderRequests(latestRequests);
      }
      if (!toolDialog.open) {
        toolDialog.showModal();
      }
    }

    function startLiveCapture(kind) {
      closeAttachMenu();
      if (kind === "image" && pendingFiles.some((item) => item.kind === "image")) {
        setComposerFeedback("Solo se permite subir una imagen por mensaje.");
        return;
      }
      if (!window.FEMediaCapture || typeof window.FEMediaCapture.openCapture !== "function") {
        setComposerFeedback("El módulo de cámara/micrófono no está disponible; usa Subir desde archivo.");
        return;
      }
      window.FEMediaCapture.openCapture(kind, {
        onCaptured: (file, capturedKind) => addSelectedFiles([file], capturedKind),
        onFallbackFile: (fallbackKind) => {
          if (fallbackKind === "image") pickImage.click();
          else if (fallbackKind === "audio") pickAudio.click();
          else pickVideo.click();
        },
      });
    }

    toggleSidebarBtn.addEventListener("click", () => setSidebarHidden(!sidebarHidden));
    openRequestBtn.addEventListener("click", () => openToolModal("request"));
    openOrdersBtn.addEventListener("click", () => openToolModal("orders"));
    quickMicBtn.addEventListener("click", () => startLiveCapture("audio"));

    attachToggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = attachMenu.hidden;
      attachMenu.hidden = !willOpen;
      attachToggleBtn.setAttribute("aria-expanded", String(willOpen));
    });

    if (onDocClick) {
      document.removeEventListener("click", onDocClick);
    }
    onDocClick = (e) => {
      if (!chatUi || attachMenu.hidden) return;
      if (!attachMenu.contains(e.target) && !attachToggleBtn.contains(e.target)) {
        closeAttachMenu();
      }
    };
    document.addEventListener("click", onDocClick);

    btnPickImage.addEventListener("click", () => { closeAttachMenu(); pickImage.click(); });
    btnPickAudio.addEventListener("click", () => { closeAttachMenu(); pickAudio.click(); });
    btnPickVideo.addEventListener("click", () => { closeAttachMenu(); pickVideo.click(); });

    btnCamImage.addEventListener("click", () => startLiveCapture("image"));
    btnRecAudio.addEventListener("click", () => startLiveCapture("audio"));
    btnRecVideo.addEventListener("click", () => startLiveCapture("video"));

    pickImage.addEventListener("change", () => { addSelectedFiles(pickImage.files, "image"); pickImage.value = ""; });
    pickAudio.addEventListener("change", () => { addSelectedFiles(pickAudio.files, "audio"); pickAudio.value = ""; });
    pickVideo.addEventListener("change", () => { addSelectedFiles(pickVideo.files, "video"); pickVideo.value = ""; });

    chatInput.addEventListener("input", () => autoResizeInput(chatInput));
    chatInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        chatForm.requestSubmit();
      }
    });

    newConvBtn.addEventListener("click", async () => {
      const created = await apiJson("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ title: `Consulta ${conversations.length + 1}` }),
      });
      activeConvId = created.conversation.id;
      await loadConversations();
    });

    logoutBtn.addEventListener("click", async () => {
      try {
        await apiJson("/api/auth/logout", { method: "POST" });
      } catch {
        /* ignore */
      }
      unmountChatWorkspace();
      showBanner("");
    });

    chatForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!activeConvId) return;
      closeAttachMenu();
      setComposerFeedback("");
      const text = chatInput.value.trim();
      if (!text && !pendingFiles.length) {
        setComposerFeedback("Escribe un mensaje o adjunta imagen, audio o video.");
        return;
      }

      const fd = new FormData();
      fd.append("message", text);
      fd.append("client_message_id", window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`);
      pendingFiles.forEach((item, idx) => {
        fd.append(`media_${idx}`, item.file, item.file.name);
      });

      sendBtn.disabled = true;
      sendBtn.setAttribute("aria-busy", "true");
      const thinkingRow = appendThinkingBubble();
      try {
        const res = await apiJson(`/api/conversations/${encodeURIComponent(activeConvId)}/messages`, {
          method: "POST",
          body: fd,
        });
        chatInput.value = "";
        autoResizeInput(chatInput);
        clearPendingFiles();
        if (res.webhook_status && res.webhook_status !== "ok") {
          setComposerFeedback(res.webhook_detail || "Consulta guardada sin respuesta automática de n8n.");
        }
        await selectConversation(activeConvId);
      } catch (err) {
        if (thinkingRow && thinkingRow.parentNode) thinkingRow.remove();
        setComposerFeedback(err.message || "Error al enviar la consulta.");
      } finally {
        sendBtn.disabled = false;
        sendBtn.removeAttribute("aria-busy");
      }
    });

    reqSubmitBtn.addEventListener("click", async () => {
      if (!activeConvId) return;
      const summary = reqSummary.value.trim();
      if (summary.length < 5) {
        reqStatusNote.textContent = "Escribe un resumen de al menos 5 caracteres.";
        return;
      }
      const idempotencyKey = window.crypto?.randomUUID?.() || `req-${Date.now()}`;
      reqSubmitBtn.disabled = true;
      try {
        const res = await apiJson(`/api/conversations/${encodeURIComponent(activeConvId)}/requests`, {
          method: "POST",
          body: JSON.stringify({ summary, idempotency_key: idempotencyKey }),
        });
        reqSummary.value = "";
        reqStatusNote.textContent = `Solicitud ${res.request.reference_code} registrada (${res.request.status}). Aviso correo: ${res.request.email_notice_status}.`;
        await selectConversation(activeConvId);
      } catch (err) {
        reqStatusNote.textContent = err.message || "No se pudo registrar la solicitud.";
      } finally {
        reqSubmitBtn.disabled = false;
      }
    });

    refreshOrdersBtn.addEventListener("click", () => loadUserOrders());

    chatUi = {
      userBadge,
      convList,
      activeConvTitle,
      webhookPill,
      chatMessages,
      composerFeedback,
      pendingChips,
      chatInput,
      btnPickImage,
      btnCamImage,
      toggleSidebarBtn,
      toggleSidebarLabel,
      reqHistory,
      ordersStatusNote,
      ordersList,
    };

    setSidebarHidden(sidebarHidden);
  }

  function renderUserOrders(orders) {
    if (!chatUi) return;
    chatUi.ordersStatusNote.textContent = orders.length
      ? `${orders.length} pedido(s) registrados.`
      : "Sin pedidos registrados todavía.";

    if (!orders.length) {
      chatUi.ordersList.replaceChildren();
      return;
    }

    chatUi.ordersList.replaceChildren(
      ...orders.map((ord) => {
        const pid = ord.pedido_id || ord.id || "PED";
        const dateInput = el("input", {
          class: "input-box",
          type: "datetime-local",
          "aria-label": `Fecha de entrega para ${pid}`,
        });
        const calBtn = el("button", {
          type: "button",
          class: "chip-button",
          text: ord.calendario_sincronizado ? "Reprogramar entrega" : "Agendar entrega",
        });
        const calNote = el("span", {
          class: "sample-note",
          text: ord.calendario_sincronizado
            ? "Entrega sincronizada en calendario."
            : "Sin fecha sincronizada todavía.",
        });

        calBtn.addEventListener("click", async () => {
          const rawDate = (dateInput.value || "").trim();
          if (!rawDate) {
            calNote.textContent = "Selecciona fecha y hora antes de agendar.";
            dateInput.focus();
            return;
          }
          calBtn.disabled = true;
          calNote.textContent = "Sincronizando entrega en calendario…";
          try {
            const fechaIso = rawDate.length === 16 ? `${rawDate}:00` : rawDate;
            const res = await apiJson(`/api/orders/${encodeURIComponent(pid)}/calendar`, {
              method: "POST",
              body: JSON.stringify({
                fecha: fechaIso,
                zona_horaria: "America/Costa_Rica",
                idempotency_key: window.crypto?.randomUUID?.() || `cal-${Date.now()}`,
              }),
            });
            if (res.sincronizado) {
              calNote.textContent = res.evento_calendario_id
                ? `Entrega agendada (evento ${res.evento_calendario_id}).`
                : "Entrega agendada en calendario.";
              calBtn.textContent = "Reprogramar entrega";
            } else {
              calNote.textContent = res.detail || "No se pudo sincronizar la entrega en calendario.";
            }
          } catch (err) {
            calNote.textContent = err.message || "Error al sincronizar el calendario.";
          } finally {
            calBtn.disabled = false;
          }
        });

        const totalTxt = ord.total !== undefined && ord.total !== null ? `${ord.total} ${ord.moneda || "CRC"}` : "";
        const ticketTxt = ord.ticket_enviado
          ? `Tiquete enviado${ord.ticket_numero ? `: ${ord.ticket_numero}` : ""}`
          : "Tiquete pendiente";

        return el("div", { class: "order-history-item" }, [
          el("strong", { text: `${pid} · ${ord.estado || "pendiente"}${totalTxt ? ` · ${totalTxt}` : ""}` }),
          el("span", { class: "sample-note", text: ticketTxt }),
          el("div", { class: "order-calendar-row" }, [dateInput, calBtn]),
          calNote,
        ]);
      }),
    );
  }

  async function loadUserOrders() {
    if (!chatUi) return;
    chatUi.ordersStatusNote.textContent = "Consultando pedidos…";
    try {
      const data = await apiJson("/api/orders");
      renderUserOrders(Array.isArray(data.pedidos) ? data.pedidos : [], data.source || "local");
    } catch (err) {
      chatUi.ordersStatusNote.textContent = err.message || "No se pudieron cargar tus pedidos.";
    }
  }

  async function mountChatWorkspace() {
    authView.hidden = true;
    chatRoot.hidden = false;
    if (assistantPage) assistantPage.classList.add("is-chat-active");
    buildChatWorkspaceDom();
    animateCardsStagger(chatRoot.children);
    chatUi.userBadge.textContent = `${currentUser.display_name} (${currentUser.email})`;

    try {
      const me = await apiJson("/api/auth/me");
      if (me.media_limits) mediaLimits = me.media_limits;
      const chatConfigured = Boolean(me.webhooks_configured?.chat_bot);
      chatUi.webhookPill.textContent = chatConfigured
        ? "Asistente listo"
        : "Configura chat_bot";
      chatUi.webhookPill.classList.toggle("is-pending", !chatConfigured);
      if (!chatConfigured) {
        showBanner("Sesión iniciada. Para conectar las respuestas con N8N, ingresa tu endpoint en la clave \"chat_bot\" de UI/api/webhooks.json.", "warn");
      } else {
        showBanner("");
      }
    } catch {
      chatUi.webhookPill.textContent = "Estado n8n pendiente";
      chatUi.webhookPill.classList.add("is-pending");
    }

    const pieceParam = new URLSearchParams(window.location.search).get("pieza");
    if (pieceParam && !chatUi.chatInput.value.trim()) {
      chatUi.chatInput.value = `Quiero consultar información sobre la figura: ${pieceParam}.`;
      autoResizeInput(chatUi.chatInput);
    }
    await loadConversations();
  }

  async function bootstrap() {
    unmountChatWorkspace();
    animateCardsStagger(authView.children);
    try {
      await apiJson("/api/health");
    } catch {
      showBanner("No se pudo conectar con FastAPI. Inicia el servidor con: python UI/api/run.py o Docker Compose.", "warn");
      return;
    }

    try {
      const me = await apiJson("/api/auth/session");
      if (me && me.authenticated && me.user) {
        currentUser = me.user;
        await mountChatWorkspace();
      }
    } catch {
      unmountChatWorkspace();
    }
  }

  bootstrap();
})();
