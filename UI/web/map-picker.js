/* Interactive zero-dependency OpenStreetMap + Canvas delivery coordinate picker (CSP script-src 'self' safe). */
(() => {
  "use strict";

  const { el } = window.FEFrameEngine;
  const TILE_SIZE = 256;

  function clampLat(lat) {
    return Math.max(-85, Math.min(85, lat));
  }

  function wrapLng(lng) {
    let x = lng;
    while (x > 180) x -= 360;
    while (x < -180) x += 360;
    return x;
  }

  function lngToTileX(lng, zoom) {
    return ((lng + 180) / 360) * Math.pow(2, zoom);
  }

  function latToTileY(lat, zoom) {
    const rad = (clampLat(lat) * Math.PI) / 180;
    return (
      ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
      Math.pow(2, zoom)
    );
  }

  function tileXToLng(tx, zoom) {
    return (tx / Math.pow(2, zoom)) * 360 - 180;
  }

  function tileYToLat(ty, zoom) {
    const n = Math.PI - (2 * Math.PI * ty) / Math.pow(2, zoom);
    return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  }

  function createMapPicker(hostEl, options = {}) {
    if (!hostEl) return null;

    let centerLat = typeof options.lat === "number" ? options.lat : 9.8644;
    let centerLng = typeof options.lng === "number" ? options.lng : -83.9194;
    let pinLat = centerLat;
    let pinLng = centerLng;
    let zoom = typeof options.zoom === "number" ? options.zoom : 13;

    const tileCache = new Map();
    let dragging = false;
    let pointerDown = false;
    let startX = 0;
    let startY = 0;
    let startCenterTX = 0;
    let startCenterTY = 0;
    let movedPx = 0;

    const canvas = el("canvas", {
      class: "map-canvas",
      width: "420",
      height: "200",
      role: "application",
      "aria-label": "Mapa interactivo de entrega. Haz clic para fijar las coordenadas o arrastra para mover.",
    });
    const ctx = canvas.getContext("2d");

    const coordsReadout = el("span", {
      class: "map-coords-readout",
      text: `Lat: ${pinLat.toFixed(5)} · Lng: ${pinLng.toFixed(5)}`,
    });
    const statusNote = el("span", { class: "sample-note", text: "Haz clic en el mapa para ajustar el punto exacto." });

    const btnZoomIn = el("button", {
      type: "button",
      class: "chip-button map-ctrl-btn",
      "aria-label": "Acercar mapa",
      text: "+",
      onClick: () => {
        zoom = Math.min(18, zoom + 1);
        draw();
      },
    });
    const btnZoomOut = el("button", {
      type: "button",
      class: "chip-button map-ctrl-btn",
      "aria-label": "Alejar mapa",
      text: "−",
      onClick: () => {
        zoom = Math.max(6, zoom - 1);
        draw();
      },
    });
    const btnGps = el("button", {
      type: "button",
      class: "chip-button map-ctrl-btn",
      text: "Mi ubicación",
      onClick: () => {
        if (!navigator.geolocation) {
          statusNote.textContent = "Este navegador no admite geolocalización; marca el punto en el mapa.";
          return;
        }
        statusNote.textContent = "Obteniendo coordenadas...";
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setCoordinates(pos.coords.latitude, pos.coords.longitude, Math.max(zoom, 15));
            statusNote.textContent = "Ubicación actual fijada.";
          },
          () => {
            statusNote.textContent = "No se obtuvo permiso GPS; selecciona el punto haciendo clic en el mapa.";
          },
          { enableHighAccuracy: true, timeout: 7000 },
        );
      },
    });

    const toolbar = el("div", { class: "map-toolbar" }, [
      coordsReadout,
      el("div", { class: "map-btn-row" }, [btnZoomOut, btnZoomIn, btnGps]),
    ]);
    const footerNote = el("div", { class: "map-footer-note" }, [
      statusNote,
      el("span", { class: "sample-note", text: "© OpenStreetMap" }),
    ]);

    hostEl.replaceChildren(toolbar, canvas, footerNote);

    function syncReadout() {
      coordsReadout.textContent = `Lat: ${pinLat.toFixed(5)} · Lng: ${pinLng.toFixed(5)}`;
      options.onChange?.({ latitud: Number(pinLat.toFixed(6)), longitud: Number(pinLng.toFixed(6)) });
    }

    function getTile(z, x, y) {
      const n = Math.pow(2, z);
      const wrappedX = ((x % n) + n) % n;
      if (y < 0 || y >= n) return null;
      const key = `${z}/${wrappedX}/${y}`;
      if (tileCache.has(key)) return tileCache.get(key);
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      const entry = { img, loaded: false, failed: false };
      tileCache.set(key, entry);
      img.onload = () => {
        entry.loaded = true;
        draw();
      };
      img.onerror = () => {
        entry.failed = true;
      };
      img.src = `https://tile.openstreetmap.org/${z}/${wrappedX}/${y}.png`;
      return entry;
    }

    function draw() {
      if (!ctx) return;
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(260, Math.round(rect.width || 420));
      const cssH = Math.max(160, Math.round(rect.height || 200));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Stylized midnight-indigo grid base (visible immediately + offline fallback)
      ctx.fillStyle = "#0b1324";
      ctx.fillRect(0, 0, cssW, cssH);

      const centerTX = lngToTileX(centerLng, zoom);
      const centerTY = latToTileY(centerLat, zoom);
      const halfTilesX = cssW / (2 * TILE_SIZE);
      const halfTilesY = cssH / (2 * TILE_SIZE);
      const minTX = Math.floor(centerTX - halfTilesX);
      const maxTX = Math.floor(centerTX + halfTilesX);
      const minTY = Math.floor(centerTY - halfTilesY);
      const maxTY = Math.floor(centerTY + halfTilesY);

      let anyTileLoaded = false;
      for (let tx = minTX; tx <= maxTX; tx += 1) {
        for (let ty = minTY; ty <= maxTY; ty += 1) {
          const px = cssW / 2 + (tx - centerTX) * TILE_SIZE;
          const py = cssH / 2 + (ty - centerTY) * TILE_SIZE;
          const entry = getTile(zoom, tx, ty);
          if (entry && entry.loaded && !entry.failed) {
            ctx.save();
            ctx.filter = "brightness(0.86) contrast(1.06)";
            ctx.drawImage(entry.img, px, py, TILE_SIZE, TILE_SIZE);
            ctx.restore();
            anyTileLoaded = true;
          }
        }
      }

      if (!anyTileLoaded) {
        ctx.strokeStyle = "rgba(142, 178, 230, 0.16)";
        ctx.lineWidth = 1;
        for (let gx = (cssW % 32) / 2; gx < cssW; gx += 32) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, cssH);
          ctx.stroke();
        }
        for (let gy = (cssH % 32) / 2; gy < cssH; gy += 32) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(cssW, gy);
          ctx.stroke();
        }
      }

      // Draw delivery pin at pinLat/pinLng
      const pinTX = lngToTileX(pinLng, zoom);
      const pinTY = latToTileY(pinLat, zoom);
      const pinX = cssW / 2 + (pinTX - centerTX) * TILE_SIZE;
      const pinY = cssH / 2 + (pinTY - centerTY) * TILE_SIZE;

      ctx.save();
      ctx.fillStyle = "rgba(13, 19, 34, 0.45)";
      ctx.beginPath();
      ctx.ellipse(pinX, pinY + 2, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f57a2e";
      ctx.strokeStyle = "#fff8ee";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pinX, pinY - 14, 9, Math.PI, 0, false);
      ctx.lineTo(pinX, pinY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff8ee";
      ctx.beginPath();
      ctx.arc(pinX, pinY - 14, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    canvas.addEventListener("pointerdown", (e) => {
      pointerDown = true;
      dragging = false;
      movedPx = 0;
      startX = e.clientX;
      startY = e.clientY;
      startCenterTX = lngToTileX(centerLng, zoom);
      startCenterTY = latToTileY(centerLat, zoom);
      canvas.setPointerCapture?.(e.pointerId);
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!pointerDown) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      movedPx = Math.max(movedPx, Math.hypot(dx, dy));
      if (movedPx > 5) {
        dragging = true;
        centerLng = wrapLng(tileXToLng(startCenterTX - dx / TILE_SIZE, zoom));
        centerLat = clampLat(tileYToLat(startCenterTY - dy / TILE_SIZE, zoom));
        draw();
      }
    });

    const onPointerDone = (e) => {
      if (!pointerDown) return;
      pointerDown = false;
      if (!dragging && movedPx <= 5) {
        const rect = canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        const centerTX = lngToTileX(centerLng, zoom);
        const centerTY = latToTileY(centerLat, zoom);
        const clickedTX = centerTX + (cx - rect.width / 2) / TILE_SIZE;
        const clickedTY = centerTY + (cy - rect.height / 2) / TILE_SIZE;
        pinLng = wrapLng(tileXToLng(clickedTX, zoom));
        pinLat = clampLat(tileYToLat(clickedTY, zoom));
        syncReadout();
        draw();
      }
      dragging = false;
    };

    canvas.addEventListener("pointerup", onPointerDone);
    canvas.addEventListener("pointercancel", () => { pointerDown = false; dragging = false; });

    function setCoordinates(lat, lng, newZoom) {
      if (typeof lat !== "number" || typeof lng !== "number") return;
      pinLat = clampLat(lat);
      pinLng = wrapLng(lng);
      centerLat = pinLat;
      centerLng = pinLng;
      if (typeof newZoom === "number") zoom = Math.max(6, Math.min(18, newZoom));
      syncReadout();
      draw();
    }

    syncReadout();
    draw();

    return Object.freeze({
      getCoordinates: () => ({
        latitud: Number(pinLat.toFixed(6)),
        longitud: Number(pinLng.toFixed(6)),
      }),
      setCoordinates,
      refresh: draw,
    });
  }

  window.FEMapPicker = Object.freeze({ createMapPicker });
})();
