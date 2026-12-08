/* Captura en vivo segura (foto, audio máx. 2 min, video máx. 1 min) con limpieza estricta de hardware. */
(() => {
  "use strict";

  const LIMITS = Object.freeze({
    audioSeconds: 120,
    videoSeconds: 60,
  });

  const { el } = window.FEFrameEngine;

  let activeStream = null;
  let activeRecorder = null;
  let activeTimerId = null;
  let permissionHintTimer = null;
  let activeMeterRaf = null;
  let activeAudioCtx = null;
  let activePreviewUrl = null;
  let currentDialog = null;
  let recordedChunks = [];

  function formatDuration(totalSec) {
    const clamped = Math.max(0, Math.floor(totalSec));
    const mins = String(Math.floor(clamped / 60)).padStart(2, "0");
    const secs = String(clamped % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function revokePreviewUrl() {
    if (activePreviewUrl) {
      URL.revokeObjectURL(activePreviewUrl);
      activePreviewUrl = null;
    }
  }

  function stopTimersAndAudio() {
    if (permissionHintTimer) {
      window.clearTimeout(permissionHintTimer);
      permissionHintTimer = null;
    }
    if (activeTimerId) {
      window.clearInterval(activeTimerId);
      activeTimerId = null;
    }
    if (activeMeterRaf) {
      window.cancelAnimationFrame(activeMeterRaf);
      activeMeterRaf = null;
    }
    if (activeAudioCtx) {
      try {
        activeAudioCtx.close();
      } catch {
        /* ignore */
      }
      activeAudioCtx = null;
    }
  }

  function stopStream() {
    if (activeStream) {
      activeStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          /* ignore */
        }
      });
      activeStream = null;
    }
  }

  function stopRecorderOnly() {
    if (activeRecorder && activeRecorder.state !== "inactive") {
      try {
        activeRecorder.onstop = null;
        activeRecorder.stop();
      } catch {
        /* ignore */
      }
    }
    activeRecorder = null;
  }

  function stopAll() {
    stopTimersAndAudio();
    stopRecorderOnly();
    stopStream();
    revokePreviewUrl();
    recordedChunks = [];
    if (currentDialog?.open) {
      try {
        currentDialog.close();
      } catch {
        /* ignore */
      }
    }
  }

  function pickRecorderMime(kind) {
    if (typeof window.MediaRecorder !== "function") return null;
    const candidates =
      kind === "audio"
        ? [
            { mime: "audio/webm;codecs=opus", ext: ".weba", cleanMime: "audio/webm" },
            { mime: "audio/webm", ext: ".weba", cleanMime: "audio/webm" },
            { mime: "audio/ogg;codecs=opus", ext: ".ogg", cleanMime: "audio/ogg" },
            { mime: "audio/mp4", ext: ".m4a", cleanMime: "audio/mp4" },
          ]
        : [
            { mime: "video/webm;codecs=vp9,opus", ext: ".webm", cleanMime: "video/webm" },
            { mime: "video/webm;codecs=vp8,opus", ext: ".webm", cleanMime: "video/webm" },
            { mime: "video/webm", ext: ".webm", cleanMime: "video/webm" },
            { mime: "video/mp4", ext: ".mp4", cleanMime: "video/mp4" },
          ];
    for (const item of candidates) {
      try {
        if (window.MediaRecorder.isTypeSupported(item.mime)) return item;
      } catch {
        /* ignore */
      }
    }
    return { mime: "", ext: kind === "audio" ? ".weba" : ".webm", cleanMime: kind === "audio" ? "audio/webm" : "video/webm" };
  }

  function describeMediaError(err) {
    const name = err?.name || "";
    if (!window.isSecureContext && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      return "El navegador exige HTTPS para activar la cámara o el micrófono.";
    }
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Permiso denegado. Habilita cámara o micrófono en tu navegador o elige un archivo local.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "No se detectó cámara ni micrófono disponible en este dispositivo.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "La cámara o el micrófono está siendo utilizado por otra aplicación.";
    }
    return "No fue posible acceder al dispositivo multimedia. Puedes subir un archivo existente.";
  }

  function drawAudioMeter(canvas, stream) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx || !canvas) return;
    try {
      activeAudioCtx = new Ctx();
      const source = activeAudioCtx.createMediaStreamSource(stream);
      const analyser = activeAudioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);
      const ctx = canvas.getContext("2d");

      const frame = () => {
        if (!activeStream || !ctx) return;
        analyser.getByteFrequencyData(bins);
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "#090e1a";
        ctx.fillRect(0, 0, w, h);
        const barW = Math.max(4, Math.floor(w / bins.length) - 2);
        for (let i = 0; i < bins.length; i += 1) {
          const val = bins[i] / 255;
          const barH = Math.max(4, Math.round(val * (h - 10)));
          const x = i * (barW + 2) + 2;
          const y = Math.round((h - barH) / 2);
          ctx.fillStyle = i % 2 === 0 ? "#8eb2e6" : "#dce3f0";
          ctx.fillRect(x, y, barW, barH);
        }
        activeMeterRaf = window.requestAnimationFrame(frame);
      };
      frame();
    } catch {
      /* AudioContext unavailable */
    }
  }

  async function openCapture(kind, { onCaptured, onFallbackFile } = {}) {
    const dialog = document.querySelector("#media-capture-dialog");
    if (!dialog) return;
    stopAll();
    currentDialog = dialog;

    const kindMeta = {
      image: { title: "Capturar foto con cámara", limitLabel: "Una imagen por mensaje", maxSec: 0 },
      audio: { title: "Grabar nota de voz", limitLabel: "Límite máximo: 02:00", maxSec: LIMITS.audioSeconds },
      video: { title: "Grabar video en vivo", limitLabel: "Límite máximo: 01:00", maxSec: LIMITS.videoSeconds },
    }[kind] || { title: "Captura multimedia", limitLabel: "", maxSec: 60 };

    let facingMode = "environment";
    let capturedFile = null;

    const statusEl = el("p", { class: "sample-note capture-status", text: "Solicitando permiso al dispositivo…" });
    const stageEl = el("div", { class: "capture-stage" });
    const controlsEl = el("div", { class: "capture-controls" });
    const closeBtn = el("button", { type: "button", class: "icon-button dialog-close", "aria-label": "Cerrar captura" }, ["×"]);

    const panel = el("div", { class: "capture-panel" }, [
      closeBtn,
      el("div", { class: "capture-head" }, [
        el("h2", { text: kindMeta.title }),
        el("span", { class: "chip-button", text: kindMeta.limitLabel }),
      ]),
      stageEl,
      statusEl,
      controlsEl,
    ]);

    dialog.replaceChildren(panel);
    if (!dialog.open) dialog.showModal();

    const handleClose = () => {
      stopAll();
    };
    closeBtn.onclick = handleClose;
    dialog.oncancel = (e) => {
      e.preventDefault();
      handleClose();
    };
    dialog.onclick = (e) => {
      if (e.target === dialog) handleClose();
    };

    function showFallbackOption(reason) {
      stopTimersAndAudio();
      stopStream();
      statusEl.textContent = reason;
      const fallbackBtn = el("button", { type: "button", class: "button button-primary", text: "Elegir archivo desde el dispositivo" });
      const cancelBtn = el("button", { type: "button", class: "button button-outline", text: "Cancelar" });
      fallbackBtn.onclick = () => {
        handleClose();
        if (typeof onFallbackFile === "function") onFallbackFile(kind);
      };
      cancelBtn.onclick = handleClose;
      stageEl.replaceChildren();
      controlsEl.replaceChildren(fallbackBtn, cancelBtn);
    }

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      showFallbackOption("Tu navegador no soporta captura directa en vivo. Sube un archivo guardado.");
      return;
    }

    const pendingFallbackBtn = el("button", { type: "button", class: "button button-outline", text: "Elegir archivo en su lugar" });
    const pendingCancelBtn = el("button", { type: "button", class: "button button-outline", text: "Cancelar" });
    pendingFallbackBtn.onclick = () => {
      handleClose();
      if (typeof onFallbackFile === "function") onFallbackFile(kind);
    };
    pendingCancelBtn.onclick = handleClose;
    controlsEl.replaceChildren(pendingFallbackBtn, pendingCancelBtn);

    async function startPreview() {
      stopTimersAndAudio();
      stopRecorderOnly();
      stopStream();
      revokePreviewUrl();
      capturedFile = null;
      recordedChunks = [];
      controlsEl.replaceChildren(pendingFallbackBtn, pendingCancelBtn);

      permissionHintTimer = window.setTimeout(() => {
        if (!activeStream && currentDialog?.open) {
          statusEl.textContent = "Seguimos esperando permiso del navegador o cámara/micrófono disponible. Puedes cancelar o elegir un archivo abajo.";
        }
      }, 4500);

      const constraints =
        kind === "audio"
          ? { audio: true }
          : kind === "image"
            ? { video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } } }
            : { video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true };

      try {
        activeStream = await navigator.mediaDevices.getUserMedia(constraints);
        if (permissionHintTimer) {
          window.clearTimeout(permissionHintTimer);
          permissionHintTimer = null;
        }
      } catch (err) {
        if (permissionHintTimer) {
          window.clearTimeout(permissionHintTimer);
          permissionHintTimer = null;
        }
        showFallbackOption(describeMediaError(err));
        return;
      }

      if (kind === "image") {
        const videoEl = el("video", { class: "capture-video", autoplay: true, playsinline: true, muted: true });
        videoEl.srcObject = activeStream;
        stageEl.replaceChildren(videoEl);
        statusEl.textContent = "Encuadra tu figura y presiona «Tomar foto».";

        const snapBtn = el("button", { type: "button", class: "button button-primary", text: "Tomar foto" });
        const flipBtn = el("button", { type: "button", class: "button button-outline", text: "Cambiar cámara" });
        const cancelBtn = el("button", { type: "button", class: "button button-outline", text: "Cancelar" });

        flipBtn.onclick = () => {
          facingMode = facingMode === "environment" ? "user" : "environment";
          startPreview();
        };
        cancelBtn.onclick = handleClose;
        snapBtn.onclick = () => {
          const vw = videoEl.videoWidth || 1280;
          const vh = videoEl.videoHeight || 720;
          const canvas = document.createElement("canvas");
          canvas.width = vw;
          canvas.height = vh;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(videoEl, 0, 0, vw, vh);
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                statusEl.textContent = "No se pudo procesar la foto.";
                return;
              }
              stopStream();
              const isPng = blob.type === "image/png";
              const ext = isPng ? ".png" : ".jpg";
              capturedFile = new File([blob], `foto-${Date.now()}${ext}`, { type: blob.type || "image/jpeg" });
              activePreviewUrl = URL.createObjectURL(blob);
              const imgEl = el("img", { class: "capture-photo-review", src: activePreviewUrl, alt: "Vista previa de la foto capturada" });
              stageEl.replaceChildren(imgEl);
              statusEl.textContent = "Foto lista. ¿Deseas adjuntarla a tu consulta?";

              const useBtn = el("button", { type: "button", class: "button button-primary", text: "Adjuntar foto" });
              const retryBtn = el("button", { type: "button", class: "button button-outline", text: "Repetir" });
              useBtn.onclick = () => {
                const f = capturedFile;
                handleClose();
                if (typeof onCaptured === "function" && f) onCaptured(f, "image");
              };
              retryBtn.onclick = startPreview;
              controlsEl.replaceChildren(useBtn, retryBtn, cancelBtn);
            },
            "image/jpeg",
            0.9,
          );
        };
        controlsEl.replaceChildren(snapBtn, flipBtn, pendingFallbackBtn, cancelBtn);
        return;
      }

      // Audio or Video recording
      if (typeof window.MediaRecorder !== "function") {
        showFallbackOption("Tu navegador no soporta grabación directa (MediaRecorder). Sube un archivo local.");
        return;
      }

      const recSpec = pickRecorderMime(kind);
      const timerBadge = el("span", {
        class: "capture-rec-badge",
        text: `00:00 / ${formatDuration(kindMeta.maxSec)}`,
      });

      if (kind === "audio") {
        const meterCanvas = el("canvas", { class: "capture-meter", width: 420, height: 84 });
        stageEl.replaceChildren(meterCanvas, timerBadge);
        drawAudioMeter(meterCanvas, activeStream);
        statusEl.textContent = "Micrófono listo. Presiona «Grabar audio» (máximo 2 minutos).";
      } else {
        const videoEl = el("video", { class: "capture-video", autoplay: true, playsinline: true, muted: true });
        videoEl.srcObject = activeStream;
        stageEl.replaceChildren(videoEl, timerBadge);
        statusEl.textContent = "Cámara y micrófono listos. Presiona «Grabar video» (máximo 1 minuto).";
      }

      const startBtn = el("button", {
        type: "button",
        class: "button button-primary",
        text: kind === "audio" ? "Grabar audio" : "Grabar video",
      });
      const stopBtn = el("button", { type: "button", class: "button button-primary", text: "Detener grabación", hidden: true });
      const flipBtn = kind === "video"
        ? el("button", { type: "button", class: "button button-outline", text: "Cambiar cámara" })
        : null;
      const cancelBtn = el("button", { type: "button", class: "button button-outline", text: "Cancelar" });

      if (flipBtn) {
        flipBtn.onclick = () => {
          facingMode = facingMode === "environment" ? "user" : "environment";
          startPreview();
        };
      }
      cancelBtn.onclick = handleClose;

      function renderRecordingReview(blob, mime) {
        stopTimersAndAudio();
        stopStream();
        revokePreviewUrl();
        const ext = recSpec?.ext || (kind === "audio" ? ".weba" : ".webm");
        const safeMime = (mime || recSpec?.cleanMime || (kind === "audio" ? "audio/webm" : "video/webm")).split(";")[0];
        capturedFile = new File([blob], `${kind}-${Date.now()}${ext}`, { type: safeMime });
        activePreviewUrl = URL.createObjectURL(blob);

        const mediaEl =
          kind === "audio"
            ? el("audio", { controls: true, class: "capture-review-audio", src: activePreviewUrl })
            : el("video", { controls: true, playsinline: true, class: "capture-video", src: activePreviewUrl });
        stageEl.replaceChildren(mediaEl);
        statusEl.textContent =
          kind === "audio"
            ? "Nota de voz lista. Escúchala o adjúntala al chat."
            : "Video listo. Revísalo o adjúntalo al chat.";

        const useBtn = el("button", {
          type: "button",
          class: "button button-primary",
          text: kind === "audio" ? "Adjuntar audio" : "Adjuntar video",
        });
        const retryBtn = el("button", { type: "button", class: "button button-outline", text: "Grabar de nuevo" });
        useBtn.onclick = () => {
          const f = capturedFile;
          handleClose();
          if (typeof onCaptured === "function" && f) onCaptured(f, kind);
        };
        retryBtn.onclick = startPreview;
        controlsEl.replaceChildren(useBtn, retryBtn, cancelBtn);
      }

      startBtn.onclick = () => {
        recordedChunks = [];
        try {
          const opts = recSpec?.mime ? { mimeType: recSpec.mime } : undefined;
          activeRecorder = new window.MediaRecorder(activeStream, opts);
        } catch {
          activeRecorder = new window.MediaRecorder(activeStream);
        }

        activeRecorder.ondataavailable = (evt) => {
          if (evt.data && evt.data.size > 0) recordedChunks.push(evt.data);
        };
        activeRecorder.onstop = () => {
          const blob = new Blob(recordedChunks, { type: activeRecorder?.mimeType || recSpec?.cleanMime || "" });
          if (!blob.size) {
            statusEl.textContent = "La grabación salió vacía. Intenta de nuevo.";
            return;
          }
          renderRecordingReview(blob, blob.type);
        };

        let elapsed = 0;
        timerBadge.classList.add("is-recording");
        timerBadge.textContent = `REC 00:00 / ${formatDuration(kindMeta.maxSec)}`;
        statusEl.textContent = `Grabando… se detendrá automáticamente al llegar a ${formatDuration(kindMeta.maxSec)}.`;
        startBtn.hidden = true;
        if (flipBtn) flipBtn.hidden = true;
        stopBtn.hidden = false;

        activeRecorder.start(250);
        activeTimerId = window.setInterval(() => {
          elapsed += 1;
          timerBadge.textContent = `REC ${formatDuration(elapsed)} / ${formatDuration(kindMeta.maxSec)}`;
          if (elapsed >= kindMeta.maxSec) {
            stopTimersAndAudio();
            if (activeRecorder && activeRecorder.state !== "inactive") activeRecorder.stop();
          }
        }, 1000);
      };

      stopBtn.onclick = () => {
        stopTimersAndAudio();
        if (activeRecorder && activeRecorder.state !== "inactive") activeRecorder.stop();
      };

      const btns = [startBtn, stopBtn];
      if (flipBtn) btns.push(flipBtn);
      btns.push(pendingFallbackBtn, cancelBtn);
      controlsEl.replaceChildren(...btns);
    }

    startPreview();
  }

  window.addEventListener("pagehide", stopAll);

  window.FEMediaCapture = Object.freeze({
    LIMITS,
    openCapture,
    stopAll,
  });
})();
