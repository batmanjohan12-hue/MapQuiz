// ============================================================
//  MAP QUIZ — Globo terráqueo 3D en canvas (sin dependencias)
//  Proyección ortográfica con rotación, arrastre y marcador.
// ============================================================
(function () {
  'use strict';

  const DEG = Math.PI / 180;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const normLon = lon => ((lon + 540) % 360) - 180;

  function rgba(hex, alpha) {
    const clean = (hex || '#ffffff').replace('#', '').trim();
    const full = clean.length === 3
      ? clean.split('').map(ch => ch + ch).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return `rgba(255,255,255,${alpha})`;
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  // Caché de banderas para no recargarlas al cambiar de país.
  const _flagCache = new Map();
  function loadFlag(url) {
    let entry = _flagCache.get(url);
    if (!entry) {
      entry = { img: new Image(), loaded: false, listeners: [] };
      entry.img.onload = () => {
        entry.loaded = true;
        entry.listeners.forEach(fn => fn(entry.img));
        entry.listeners = [];
      };
      entry.img.onerror = () => { entry.listeners = []; };
      entry.img.src = url;
      _flagCache.set(url, entry);
    }
    return entry;
  }

  // ── Geometría precalculada ──────────────────────────────────
  let _features = null;
  function getFeatures() {
    if (_features) return _features;
    const src = (typeof GLOBO_MUNDO !== 'undefined' && Array.isArray(GLOBO_MUNDO)) ? GLOBO_MUNDO : [];
    _features = src.map(([code, polys]) => ({
      code,
      polys: polys.map(poly => poly.map(ring => ring.map(([x100, y100]) => {
        const lat = (y100 / 100) * DEG;
        const lon = (x100 / 100) * DEG;
        return { sinLat: Math.sin(lat), cosLat: Math.cos(lat), sinLon: Math.sin(lon), cosLon: Math.cos(lon) };
      })))
    }));
    return _features;
  }

  // ── Líneas de la cuadrícula (meridianos y paralelos) ───────
  let _graticule = null;
  function getGraticule() {
    if (_graticule) return _graticule;
    const lines = [];
    const mk = (lat, lon) => ({
      sinLat: Math.sin(lat * DEG), cosLat: Math.cos(lat * DEG),
      sinLon: Math.sin(lon * DEG), cosLon: Math.cos(lon * DEG)
    });
    // Meridianos cada 30°
    for (let lon = -180; lon < 180; lon += 30) {
      const pts = [];
      for (let lat = -80; lat <= 80; lat += 4) pts.push(mk(lat, lon));
      lines.push(pts);
    }
    // Paralelos cada 30°
    for (let lat = -60; lat <= 60; lat += 30) {
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 4) pts.push(mk(lat, lon));
      lines.push(pts);
    }
    _graticule = lines;
    return lines;
  }

  function project(p, view, out) {
    const cosD = p.cosLon * view.cosLon0 + p.sinLon * view.sinLon0;
    const sinD = p.sinLon * view.cosLon0 - p.cosLon * view.sinLon0;
    out[0] = p.cosLat * sinD;
    out[1] = view.cosLat0 * p.sinLat - view.sinLat0 * p.cosLat * cosD;
    out[2] = view.sinLat0 * p.sinLat + view.cosLat0 * p.cosLat * cosD;
  }

  const DEFAULT_LAT = 15;
  const DEFAULT_LON = 0;
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 2;
  const ZOOM_STEP = 1.25;

  function crearGlobo(canvas, options) {
    const ctx = canvas.getContext('2d');
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const opts = options || {};
    let onSelect = typeof opts.onSelect === 'function' ? opts.onSelect : null;
    let onZoomChange = typeof opts.onZoomChange === 'function' ? opts.onZoomChange : null;
    const selectable = opts.selectable instanceof Set ? opts.selectable : null;

    const state = {
      running: false,
      rafId: 0,
      cssSize: 0,
      cx: 0, cy: 0, radius: 0, viewRadius: 0,
      zoom: 1,
      lon: DEFAULT_LON, lat: DEFAULT_LAT,
      markerLat: 0, markerLon: 0,
      selectedCode: null,
      hasView: false,
      anim: null,
      drag: null,
      pointers: new Map(),
      pinch: null,
      colors: {},
      observer: null,
      flagCode: null,
      flagImg: null,
      info: null,
      fontFamily: "'Inter', system-ui, sans-serif",
      fontHead: "'Outfit', 'Inter', system-ui, sans-serif"
    };

    const tmp = [0, 0, 0];

    function refreshColors() {
      const cs = getComputedStyle(canvas);
      const v = (name, fallback) => (cs.getPropertyValue(name) || '').trim() || fallback;
      state.colors = {
        ocean1: v('--globe-ocean-1', '#23408a'),
        ocean2: v('--globe-ocean-2', '#0a1330'),
        land: v('--globe-land', '#46567a'),
        landEdge: v('--globe-land-edge', '#8ea2cf'),
        selected: v('--globe-selected', '#f59e0b'),
        selectedEdge: v('--globe-selected-edge', '#fef3c7'),
        grid: v('--globe-grid', '#9db7ff'),
        glow: v('--globe-glow', '#6366ff'),
        shade: v('--globe-shade', '#020617')
      };
      state.fontFamily = v('--ff-body', "'Inter', system-ui, sans-serif");
      state.fontHead = v('--ff-head', "'Outfit', 'Inter', system-ui, sans-serif");
    }

    function notifyZoom() {
      if (onZoomChange) {
        onZoomChange(
          state.zoom,
          state.zoom <= MIN_ZOOM + 0.001,
          state.zoom >= MAX_ZOOM - 0.001
        );
      }
    }

    function setZoom(value, notify) {
      const next = clamp(value, MIN_ZOOM, MAX_ZOOM);
      const changed = Math.abs(next - state.zoom) > 1e-6;
      state.zoom = next;
      if (state.viewRadius) state.radius = state.viewRadius * state.zoom;
      if (changed || notify) {
        if (notify !== false) notifyZoom();
        if (!state.running) draw(performance.now());
      }
      return changed;
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      // clientWidth/Height ignoran la transformación de apertura del modal.
      const w = Math.round(canvas.clientWidth || rect.width);
      const h = Math.round(canvas.clientHeight || rect.height);
      const size = Math.max(0, Math.min(w, h));
      if (!size || (size === state.cssSize && canvas.width && canvas.height)) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = Math.round(size * dpr);
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state.cssSize = size;
      state.cx = size / 2;
      state.cy = size / 2;
      state.viewRadius = size * 0.43;
      state.radius = state.viewRadius * state.zoom;
    }

    function getView() {
      const lat = state.lat * DEG;
      const lon = state.lon * DEG;
      return {
        cosLat0: Math.cos(lat), sinLat0: Math.sin(lat),
        cosLon0: Math.cos(lon), sinLon0: Math.sin(lon)
      };
    }

    // Proyecta un anillo recortado al hemisferio visible.
    function projectVisibleRing(ring, view) {
      const n = ring.length;
      if (n < 3) return null;
      const R = state.radius;
      const cx = state.cx;
      const cy = state.cy;
      const xs = [];
      const ys = [];
      // Punto anterior (último del anillo) para cerrar el polígono.
      project(ring[n - 1], view, tmp);
      let px = tmp[0], py = tmp[1], pz = tmp[2];
      for (let i = 0; i < n; i++) {
        project(ring[i], view, tmp);
        const x = tmp[0], y = tmp[1], z = tmp[2];
        const prevIn = pz >= 0;
        const currIn = z >= 0;
        if (prevIn !== currIn) {
          const t = pz / (pz - z);
          xs.push(cx + R * (px + (x - px) * t));
          ys.push(cy - R * (py + (y - py) * t));
        }
        if (currIn) {
          xs.push(cx + R * x);
          ys.push(cy - R * y);
        }
        px = x; py = y; pz = z;
      }
      return xs.length >= 3 ? { xs, ys } : null;
    }

    function addFeaturePath(feature, view) {
      let drawn = false;
      for (const poly of feature.polys) {
        for (const ring of poly) {
          const projected = projectVisibleRing(ring, view);
          if (!projected) continue;
          const xs = projected.xs;
          const ys = projected.ys;
          ctx.moveTo(xs[0], ys[0]);
          for (let i = 1; i < xs.length; i++) ctx.lineTo(xs[i], ys[i]);
          ctx.closePath();
          drawn = true;
        }
      }
      return drawn;
    }

    function pointInRing(px, py, xs, ys) {
      let inside = false;
      for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
        const xi = xs[i], yi = ys[i], xj = xs[j], yj = ys[j];
        if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) {
          inside = !inside;
        }
      }
      return inside;
    }

    function distToSegmentSq(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      let t = lenSq ? ((px - x1) * dx + (py - y1) * dy) / lenSq : 0;
      t = clamp(t, 0, 1);
      const cx = x1 + dx * t;
      const cy = y1 + dy * t;
      return (px - cx) * (px - cx) + (py - cy) * (py - cy);
    }

    // Devuelve el código del país bajo un punto de la pantalla.
    function pickCountry(clientX, clientY) {
      const R = state.radius;
      if (!R) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      // Convertir de píxeles mostrados (con posible escala del modal) a coordenadas internas.
      const px = (clientX - rect.left) * (state.cssSize / rect.width);
      const py = (clientY - rect.top) * (state.cssSize / rect.height);
      const nx = (px - state.cx) / R;
      const ny = (state.cy - py) / R;
      if (nx * nx + ny * ny > 1) return null;

      const view = getView();
      const tolerance = Math.max(4, R * 0.016);
      let nearestSq = tolerance * tolerance;
      let nearestCode = null;

      for (const feature of getFeatures()) {
        if (selectable && !selectable.has(feature.code)) continue;
        let inside = false;
        let featureNear = Infinity;
        for (const poly of feature.polys) {
          for (const ring of poly) {
            const projected = projectVisibleRing(ring, view);
            if (!projected) continue;
            const xs = projected.xs;
            const ys = projected.ys;
            if (pointInRing(px, py, xs, ys)) inside = !inside;
            for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
              const d = distToSegmentSq(px, py, xs[j], ys[j], xs[i], ys[i]);
              if (d < featureNear) featureNear = d;
            }
          }
        }
        if (inside) return feature.code;
        if (featureNear < nearestSq) {
          nearestSq = featureNear;
          nearestCode = feature.code;
        }
      }
      return nearestCode;
    }

    function strokeGraticule(view) {
      const c = state.colors;
      const R = state.radius;
      const cx = state.cx;
      const cy = state.cy;
      ctx.strokeStyle = rgba(c.grid, 0.16);
      ctx.lineWidth = Math.max(0.5, R * 0.006);
      ctx.beginPath();
      const pts = [0, 0, 0];
      for (const line of getGraticule()) {
        let prevIn = false, px = 0, py = 0, pz = 0;
        for (let i = 0; i < line.length; i++) {
          project(line[i], view, pts);
          const x = pts[0], y = pts[1], z = pts[2];
          const currIn = z >= 0;
          if (currIn && prevIn) {
            ctx.moveTo(cx + R * px, cy - R * py);
            ctx.lineTo(cx + R * x, cy - R * y);
          } else if (prevIn !== currIn) {
            const t = pz / (pz - z);
            const ix = cx + R * (px + (x - px) * t);
            const iy = cy - R * (py + (y - py) * t);
            if (currIn) {
              ctx.moveTo(ix, iy);
              ctx.lineTo(cx + R * x, cy - R * y);
            } else {
              ctx.moveTo(cx + R * px, cy - R * py);
              ctx.lineTo(ix, iy);
            }
          }
          prevIn = currIn; px = x; py = y; pz = z;
        }
      }
      ctx.stroke();
    }

    function drawFlagPin(mx, my, base) {
      const img = state.flagImg;
      if (!img || !img.naturalWidth || !img.naturalHeight) return;
      const R = state.viewRadius || state.radius;
      const ratio = img.naturalWidth / img.naturalHeight;
      let fh = Math.max(18, R * 0.175);
      let fw = fh * ratio;
      const maxW = Math.max(34, R * 0.38);
      if (fw > maxW) { fw = maxW; fh = fw / ratio; }
      const stemGap = base * 2.1;
      let fcx = mx;
      let fcy = my - stemGap - fh / 2;
      const pad = 6;
      fcx = clamp(fcx, fw / 2 + pad, state.cssSize - fw / 2 - pad);
      fcy = clamp(fcy, fh / 2 + pad, state.cssSize - fh / 2 - pad);
      const fx = fcx - fw / 2;
      const fy = fcy - fh / 2;
      const anchorX = clamp(mx, fx + 6, fx + fw - 6);
      const anchorY = fy + fh;

      ctx.save();
      // Tallo que une el marcador con la bandera
      ctx.beginPath();
      ctx.moveTo(mx, my - base * 1.05);
      ctx.lineTo(anchorX, anchorY);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = Math.max(1.2, base * 0.26);
      ctx.lineCap = 'round';
      ctx.stroke();

      // Marco blanco con sombra
      const rad = Math.max(4, fh * 0.2);
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      roundRectPath(ctx, fx - 2, fy - 2, fw + 4, fh + 4, rad + 1);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Bandera recortada con esquinas redondeadas
      roundRectPath(ctx, fx, fy, fw, fh, rad);
      ctx.clip();
      ctx.drawImage(img, fx, fy, fw, fh);
      ctx.restore();
    }

    function fillFitText(text, x, y, maxW, size, weight, family) {
      let s = size;
      ctx.font = `${weight} ${s}px ${family}`;
      while (s > 7 && ctx.measureText(text).width > maxW) {
        s -= 0.5;
        ctx.font = `${weight} ${s}px ${family}`;
      }
      ctx.fillText(text, x, y, maxW + 0.5);
    }

    function drawInfoHud() {
      const info = state.info;
      if (!info) return;
      // El texto mantiene su tamaño y posición; el oscurecido sigue al disco visible.
      const R = state.viewRadius || state.radius;
      const Rclip = state.radius;
      const cx = state.cx;
      const cy = state.cy;
      const ff = state.fontFamily;
      const fh = state.fontHead;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0, Rclip - 1), 0, Math.PI * 2);
      ctx.clip();

      // Oscurecido inferior del propio globo para dar legibilidad al texto
      const veil = ctx.createLinearGradient(0, cy + Rclip * 0.05, 0, cy + Rclip);
      veil.addColorStop(0, 'rgba(2, 6, 23, 0)');
      veil.addColorStop(0.55, 'rgba(2, 6, 23, 0.42)');
      veil.addColorStop(1, 'rgba(2, 6, 23, 0.78)');
      ctx.fillStyle = veil;
      ctx.fillRect(cx - Rclip, cy, Rclip * 2, Rclip);

      const nameSize = clamp(R * 0.115, 14, 24);
      const lblSize = clamp(R * 0.048, 7.5, 10);
      const valSize = clamp(R * 0.076, 10.5, 15);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 1;

      // Nombre del país
      ctx.fillStyle = '#ffffff';
      fillFitText(info.name, cx, cy + R * 0.35, R * 1.5, nameSize, 700, fh);

      // Separador central
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy + R * 0.46);
      ctx.lineTo(cx, cy + R * 0.67);
      ctx.stroke();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';

      const maxW = R * 0.74;
      const leftX = cx - R * 0.40;
      const rightX = cx + R * 0.40;

      // Etiquetas
      ctx.font = `600 ${lblSize}px ${ff}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.fillText(info.areaLabel.toLocaleUpperCase(), leftX, cy + R * 0.50, maxW);
      ctx.fillText(info.densityLabel.toLocaleUpperCase(), rightX, cy + R * 0.50, maxW);

      // Valores
      ctx.fillStyle = '#ffffff';
      fillFitText(info.areaValue, leftX, cy + R * 0.61, maxW, valSize, 600, ff);
      fillFitText(info.densityValue, rightX, cy + R * 0.61, maxW, valSize, 600, ff);

      ctx.restore();
    }

    function draw(ts) {
      const size = state.cssSize;
      const R = state.radius;
      if (!size || !R) return;
      const cx = state.cx;
      const cy = state.cy;
      const c = state.colors;
      const view = getView();

      ctx.clearRect(0, 0, size, size);

      // 1. Halo atmosférico
      const glow = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.16);
      glow.addColorStop(0, rgba(c.glow, 0.42));
      glow.addColorStop(0.55, rgba(c.glow, 0.14));
      glow.addColorStop(1, rgba(c.glow, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);

      // 2. Océano (recortado al disco)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();
      const ocean = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R * 1.05);
      ocean.addColorStop(0, c.ocean1);
      ocean.addColorStop(1, c.ocean2);
      ctx.fillStyle = ocean;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

      // 3. Cuadrícula
      strokeGraticule(view);

      // 4. Países
      const features = getFeatures();
      const selectedCode = state.selectedCode || null;
      let selected = null;
      ctx.lineJoin = 'round';

      ctx.beginPath();
      for (const feature of features) {
        if (feature.code === selectedCode) { selected = feature; continue; }
        addFeaturePath(feature, view);
      }
      ctx.fillStyle = c.land;
      ctx.fill('nonzero');
      ctx.strokeStyle = rgba(c.landEdge, 0.28);
      ctx.lineWidth = Math.max(0.45, R * 0.0055);
      ctx.stroke();

      if (selected) {
        ctx.beginPath();
        if (addFeaturePath(selected, view)) {
          ctx.fillStyle = c.selected;
          ctx.fill('nonzero');
          ctx.strokeStyle = c.selectedEdge;
          ctx.lineWidth = Math.max(0.9, R * 0.014);
          ctx.stroke();
        }
      }

      // 5. Brillo y sombreado esférico
      const gloss = ctx.createRadialGradient(cx - R * 0.42, cy - R * 0.48, 0, cx - R * 0.42, cy - R * 0.48, R * 0.95);
      gloss.addColorStop(0, 'rgba(255,255,255,0.16)');
      gloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gloss;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

      const shade = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.5, R * 0.15, cx, cy, R * 1.05);
      shade.addColorStop(0, rgba(c.shade, 0));
      shade.addColorStop(0.7, rgba(c.shade, 0.12));
      shade.addColorStop(1, rgba(c.shade, 0.55));
      ctx.fillStyle = shade;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.restore();

      // 5b. Información dentro del globo (superficie y densidad)
      drawInfoHud();

      // 6. Borde del disco
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(c.glow, 0.55);
      ctx.lineWidth = Math.max(1, R * 0.012);
      ctx.stroke();

      // 7. Marcador pulsante del país
      const marker = {
        sinLat: Math.sin(state.markerLat * DEG), cosLat: Math.cos(state.markerLat * DEG),
        sinLon: Math.sin(state.markerLon * DEG), cosLon: Math.cos(state.markerLon * DEG)
      };
      project(marker, view, tmp);
      if (state.selectedCode && tmp[2] > -0.02) {
        const mx = cx + R * tmp[0];
        const my = cy - R * tmp[1];
        const base = Math.max(4, R * 0.045);
        const t = reducedMotion ? 0.35 : ((ts || 0) % 1800) / 1800;
        // Halo
        const mGlow = ctx.createRadialGradient(mx, my, 0, mx, my, base * 4.2);
        mGlow.addColorStop(0, rgba(c.selected, 0.5));
        mGlow.addColorStop(1, rgba(c.selected, 0));
        ctx.fillStyle = mGlow;
        ctx.beginPath();
        ctx.arc(mx, my, base * 4.2, 0, Math.PI * 2);
        ctx.fill();
        // Anillo expansivo
        ctx.beginPath();
        ctx.arc(mx, my, base * (1.2 + t * 2.4), 0, Math.PI * 2);
        ctx.strokeStyle = rgba(c.selectedEdge, (1 - t) * 0.85);
        ctx.lineWidth = Math.max(1.2, base * 0.28);
        ctx.stroke();
        // Punto central
        ctx.beginPath();
        ctx.arc(mx, my, base, 0, Math.PI * 2);
        ctx.fillStyle = c.selectedEdge;
        ctx.fill();
        ctx.strokeStyle = rgba(c.selected, 0.95);
        ctx.lineWidth = Math.max(1.2, base * 0.32);
        ctx.stroke();
        // Bandera flotando encima del país
        drawFlagPin(mx, my, base);
      }
    }

    function frame(ts) {
      if (!state.running) return;
      state.rafId = requestAnimationFrame(frame);
      if (state.anim) {
        const a = state.anim;
        const t = Math.min(1, (ts - a.start) / a.dur);
        const e = 1 - Math.pow(1 - t, 3);
        state.lon = a.fromLon + (a.toLon - a.fromLon) * e;
        state.lat = a.fromLat + (a.toLat - a.fromLat) * e;
        if (t >= 1) {
          state.lon = normLon(a.toLon);
          state.lat = a.toLat;
          state.anim = null;
        }
      }
      draw(ts);
    }

    function animateTo(lon, lat, dur) {
      if (reducedMotion || dur <= 0 || !state.hasView) {
        state.lon = normLon(lon);
        state.lat = lat;
        state.anim = null;
        return;
      }
      const fromLon = normLon(state.lon);
      const dLon = normLon(lon - fromLon);
      state.lon = fromLon;
      state.anim = {
        fromLon, fromLat: state.lat,
        toLon: fromLon + dLon, toLat: lat,
        start: performance.now(), dur
      };
    }

    // ── API pública ────────────────────────────────────────────
    function setPais(code, lat, lon, flagUrl, info, instant) {
      state.selectedCode = code || null;
      state.markerLat = lat;
      state.markerLon = lon;
      state.info = info || null;
      if (state.flagCode !== code) {
        state.flagCode = code;
        state.flagImg = null;
        if (flagUrl) {
          const entry = loadFlag(flagUrl);
          if (entry.loaded) {
            state.flagImg = entry.img;
          } else {
            entry.listeners.push(img => {
              if (state.flagCode === code) {
                state.flagImg = img;
                if (!state.running) draw(performance.now());
              }
            });
          }
        }
      }
      const first = !state.hasView;
      state.hasView = true;
      animateTo(lon, lat, (instant || first) ? 0 : 750);
      if (!state.running) { refreshColors(); resize(); draw(performance.now()); }
    }

    function clearPais(instant) {
      state.selectedCode = null;
      state.info = null;
      state.flagCode = null;
      state.flagImg = null;
      state.zoom = 1;
      if (state.viewRadius) state.radius = state.viewRadius;
      const first = !state.hasView;
      state.hasView = true;
      if (instant || first) {
        state.lon = DEFAULT_LON;
        state.lat = DEFAULT_LAT;
        state.anim = null;
      } else {
        animateTo(DEFAULT_LON, DEFAULT_LAT, 650);
      }
      notifyZoom();
      if (!state.running) { refreshColors(); resize(); draw(performance.now()); }
    }

    function resetView() {
      if (state.selectedCode) animateTo(state.markerLon, state.markerLat, 600);
      else animateTo(DEFAULT_LON, DEFAULT_LAT, 600);
    }

    function start() {
      if (state.running) return;
      state.running = true;
      refreshColors();
      resize();
      state.rafId = requestAnimationFrame(frame);
    }

    function stop() {
      state.running = false;
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = 0;
      state.pointers.clear();
      state.pinch = null;
      endDrag();
    }

    // ── Arrastre, zoom y gestos ────────────────────────────────
    function pointerDistance() {
      const pts = Array.from(state.pointers.values());
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }

    function onPointerDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      state.anim = null;
      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      if (state.pointers.size === 1) {
        state.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lon: state.lon, lat: state.lat };
        canvas.classList.add('dragging');
      } else if (state.pointers.size === 2) {
        state.drag = null;
        canvas.classList.remove('dragging');
        state.pinch = { dist: Math.max(1, pointerDistance()), zoom: state.zoom };
      }
      e.preventDefault();
    }

    function onPointerMove(e) {
      if (!state.pointers.has(e.pointerId)) return;
      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (state.pointers.size >= 2 && state.pinch) {
        const dist = pointerDistance();
        if (dist > 0) setZoom(state.pinch.zoom * (dist / state.pinch.dist));
        e.preventDefault();
        return;
      }
      const d = state.drag;
      if (!d || d.id !== e.pointerId) return;
      const degPerPx = (180 / Math.PI) / Math.max(1, state.radius) * 1.15;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      state.lon = normLon(d.lon - dx * degPerPx);
      state.lat = clamp(d.lat + dy * degPerPx, -85, 85);
      if (!state.running) draw(performance.now());
    }

    function endDrag(e) {
      if (e && state.drag && e.pointerId !== state.drag.id) return;
      const d = state.drag;
      state.drag = null;
      canvas.classList.remove('dragging');
      if (d) {
        try { canvas.releasePointerCapture(d.id); } catch (_) { /* noop */ }
      }
    }

    function onPointerUp(e) {
      const d = state.drag && state.drag.id === e.pointerId ? state.drag : null;
      const wasPinch = !!state.pinch || state.pointers.size > 1;
      state.pointers.delete(e.pointerId);
      if (state.pinch) {
        if (state.pointers.size < 2) state.pinch = null;
        if (d) endDrag(e);
        return;
      }
      if (!d) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      const isTap = !wasPinch && dx * dx + dy * dy <= 25;
      endDrag(e);
      if (!isTap || !onSelect) return;
      const code = pickCountry(e.clientX, e.clientY);
      if (code) onSelect(code);
    }

    function onPointerCancel(e) {
      state.pointers.delete(e.pointerId);
      if (state.pinch && state.pointers.size < 2) state.pinch = null;
      endDrag();
    }

    function onLostPointerCapture(e) {
      state.pointers.delete(e.pointerId);
      if (state.pinch && state.pointers.size < 2) state.pinch = null;
      if (state.drag && state.drag.id === e.pointerId) endDrag();
    }

    function onWheel(e) {
      e.preventDefault();
      e.stopPropagation();
      const unit = e.deltaMode === 1 ? 16 : (e.deltaMode === 2 ? 600 : 1);
      const delta = clamp(e.deltaY * unit, -240, 240);
      if (!delta) return;
      setZoom(state.zoom * Math.exp(-delta * 0.0025));
    }

    function onDblClick() { resetView(); }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('lostpointercapture', onLostPointerCapture);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', onDblClick);

    if (typeof ResizeObserver !== 'undefined') {
      state.observer = new ResizeObserver(() => {
        resize();
        if (!state.running) draw(performance.now());
      });
      state.observer.observe(canvas);
    }
    window.addEventListener('resize', resize);

    refreshColors();

    return {
      setPais, clearPais, resetView, start, stop, resize, refreshColors, draw,
      getZoom: () => state.zoom,
      setZoom: value => setZoom(value),
      zoomIn: () => setZoom(state.zoom * ZOOM_STEP),
      zoomOut: () => setZoom(state.zoom / ZOOM_STEP),
      resetZoom: () => setZoom(1),
      setOnSelect(fn) { onSelect = typeof fn === 'function' ? fn : null; },
      setOnZoomChange(fn) {
        onZoomChange = typeof fn === 'function' ? fn : null;
        if (onZoomChange) notifyZoom();
      },
      destroy() {
        stop();
        if (state.observer) state.observer.disconnect();
        window.removeEventListener('resize', resize);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
        canvas.removeEventListener('lostpointercapture', onLostPointerCapture);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('dblclick', onDblClick);
      }
    };
  }

  window.GloboAtlas = { crear: crearGlobo, MIN_ZOOM, MAX_ZOOM };
})();
