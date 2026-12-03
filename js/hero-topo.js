/*
 * Layered topo map backdrop: every band between two contour lines is a sheet of
 * paper tinted with hypsometric colours, casting a shadow on the sheet below.
 * The sheets are rasterised from the SAME grid, levels and cursor hill that
 * contour-field's mountLive uses, so when the pointer raises the terrain, the
 * fills and shadows move together with the lines.
 *
 * <div class="hero-bg" data-mode="topo" data-palette="hero"></div>
 * placed next to a .contour-field; its data-contours variant (VARIANTS in
 * js/contours.js, which must load first) supplies the hills and levels.
 */
(function () {
  "use strict";
  var VARIANTS = window.CONTOUR_VARIANTS;
  if (!VARIANTS) return;

  var LEVEL_RANGE = [0.04, 0.98];
  var BUMP = { sigma: 85, height: 0.5 }, SUPPORT = 3.2, EASE = 0.14, EPS = 0.004;

  // Hypsometric ramps, low to high. wash: colour faded in behind the text, and
  // where that text sits (fractions of the section). rim: strength of the lit edge.
  var PALETTES = {
    hero: {
      ramp: ["#dfe4d2", "#e7e6cf", "#ede2c0", "#ead2a6", "#e0ba8f", "#d4a07c", "#c98c72", "#bd7d6c"],
      wash: "#faf7f1", washAt: [0.12, 0.85], rim: 0.07
    },
    closing: { // brown
      ramp: ["#3a281b", "#463022", "#533a29", "#614532", "#6f513b", "#7d5e46", "#8b6b51", "#99795d"],
      wash: "#3f2b1e", washAt: [0.15, 0.5], rim: 0.14
    },
    paper: { // inner-page footers: beige, close to the page background
      ramp: ["#faf7f1", "#f5f0e7", "#f0eade", "#ebe3d4", "#e5dccb", "#e0d5c1", "#dbcfb8", "#d6c8ae"],
      wash: "#faf7f1", washAt: [0.12, 0.85], rim: 0.07
    },
    // inner pages: light ramps, one hue family per tab
    moss: {
      ramp: ["#e4e8d6", "#dbe3c8", "#cfdab6", "#c0cea2", "#afc08e", "#9db17c", "#8ba26c", "#7a925e"],
      wash: "#faf7f1", washAt: [0.12, 0.85], rim: 0.07
    },
    slate: {
      ramp: ["#e3e8ec", "#d6dee6", "#c7d3de", "#b6c5d3", "#a3b5c6", "#90a4b8", "#7e93aa", "#6d839c"],
      wash: "#faf7f1", washAt: [0.12, 0.85], rim: 0.07
    },
    oxblood: {
      ramp: ["#efe2dc", "#ead4cb", "#e3c2b6", "#d9ada0", "#cd978a", "#c08276", "#b26f65", "#a35f57"],
      wash: "#faf7f1", washAt: [0.12, 0.85], rim: 0.07
    },
    teal: {
      ramp: ["#e0ebe6", "#d0e3dc", "#bdd8cf", "#a8cbc1", "#92bdb2", "#7daea3", "#699e94", "#588e85"],
      wash: "#faf7f1", washAt: [0.12, 0.85], rim: 0.07
    },
    indigo: {
      ramp: ["#e6e4ef", "#d9d6ea", "#c9c5e2", "#b8b2d8", "#a59fcd", "#938cc1", "#8279b4", "#7268a6"],
      wash: "#faf7f1", washAt: [0.12, 0.85], rim: 0.07
    }
  };

  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }

  function elevation(x, y, hills) {
    var v = 0;
    for (var i = 0; i < hills.length; i++) {
      var h = hills[i], dx = x - h.cx, dy = y - h.cy;
      var ct = Math.cos(h.theta), st = Math.sin(h.theta);
      var rx = dx * ct + dy * st, ry = -dx * st + dy * ct;
      v += h.amp * Math.exp(-(rx * rx) / (2 * h.sx * h.sx) - (ry * ry) / (2 * h.sy * h.sy));
    }
    return v + 0.05 * Math.sin(x / 220) * Math.sin(y / 180);
  }

  // Light comes from the top-left. Shading is analytic: each pixel knows how far
  // (in pixels) it is from the line above and below it, so shadows fade smoothly
  // instead of being stamped at a fixed offset.
  var LX = -Math.SQRT1_2, LY = -Math.SQRT1_2, SHADOW = 0.24;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function mount(host) {
    var field = host.parentElement.querySelector(".contour-field[data-contours]");
    var variant = VARIANTS[field ? field.dataset.contours : "hero"] || VARIANTS.hero;
    var pal = PALETTES[host.dataset.palette] || PALETTES.hero;
    var HILLS = variant.hills, LEVELS = variant.levels, RIM = pal.rim, WASH = rgb(pal.wash);
    var RAMP = pal.ramp.map(rgb);
    function rampAt(t) {
      t = Math.max(0, Math.min(1, t)) * (RAMP.length - 1);
      var i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i, a = RAMP[i], b = RAMP[i + 1];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    }
    // one colour per sheet; sheet -1 is the ground below the lowest line
    var SHEET = [];
    for (var k = -1; k < LEVELS; k++) SHEET.push(rampAt((k + 1) / LEVELS));

    var S = null; // state for the current size

    function setup() {
      var r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      // world and grid exactly as js/contours.js build()
      var W = Math.max(720, Math.min(1440, Math.round(r.width)));
      var H = Math.round((W * r.height) / r.width);
      var cols = Math.round((160 * W) / 1440), rows = Math.max(16, Math.round((cols * H) / W));
      var dx = W / cols, dy = H / rows, stride = cols + 1;
      var hills = HILLS.map(function (h) {
        return { cx: h.x * W, cy: h.y * H, sx: h.sx * W, sy: h.sy * W, theta: h.t, amp: h.a };
      });
      var base = new Float64Array(stride * (rows + 1)), vmin = Infinity, vmax = -Infinity;
      for (var j = 0; j <= rows; j++) for (var i = 0; i <= cols; i++) {
        var v = elevation(i * dx, j * dy, hills);
        base[j * stride + i] = v;
        if (v < vmin) vmin = v; if (v > vmax) vmax = v;
      }
      var lo = vmin + (vmax - vmin) * LEVEL_RANGE[0], hi = vmin + (vmax - vmin) * LEVEL_RANGE[1];

      // Canvas pixels. With the pointer effect on, it repaints every frame, so it renders at
      // half size (the smooth shading scales up cleanly). Touch and reduced-motion visitors
      // get a single paint, so that one is rendered at full screen sharpness.
      var live = fine && !reduce;
      var cw = Math.round(live ? Math.min(800, r.width / 2) : Math.min(1600, r.width * Math.min(2, window.devicePixelRatio || 1)));
      var ch = Math.round((cw * r.height) / r.width);
      var canvas = host.querySelector("canvas") || host.appendChild(document.createElement("canvas"));
      canvas.width = cw; canvas.height = ch;
      var ctx = canvas.getContext("2d", { alpha: false }); // opaque: cheaper to composite
      // per column / row: grid cell index and fraction, so pixels skip the divisions
      var colI = new Int32Array(cw), colF = new Float64Array(cw), rowI = new Int32Array(ch), rowF = new Float64Array(ch);
      for (i = 0; i < cw; i++) { var gx = ((i + 0.5) * W) / cw / dx; colI[i] = Math.min(cols - 1, Math.floor(gx)); colF[i] = gx - colI[i]; }
      for (j = 0; j < ch; j++) { var gy = ((j + 0.5) * H) / ch / dy; rowI[j] = Math.min(rows - 1, Math.floor(gy)); rowF[j] = gy - rowI[j]; }
      var pxScale = cw / r.width; // canvas px per CSS px
      // Baked into the pixels instead of CSS overlays, so moving the lines never
      // forces the browser to re-blend extra layers: a soft wash behind the
      // text and a fine paper grain.
      var wash = new Float32Array(cw * ch), grain = new Float32Array(cw * ch), seed = 7;
      for (j = 0; j < ch; j++) for (i = 0; i < cw; i++) {
        var ex = (i / cw - pal.washAt[0]) / 0.6, ey = (j / ch - pal.washAt[1]) / 0.7, e = Math.sqrt(ex * ex + ey * ey);
        wash[j * cw + i] = e < 0.45 ? 0.9 - (0.35 * e) / 0.45 : e < 0.75 ? (0.55 * (0.75 - e)) / 0.3 : 0;
        seed = (seed * 16807) % 2147483647;
        grain[j * cw + i] = 1 + 0.035 * ((seed / 2147483647) - 0.5);
      }
      S = {
        r: r, W: W, H: H, cols: cols, rows: rows, dx: dx, dy: dy, stride: stride,
        base: base, cur: Float64Array.from(base), lo: lo, hi: hi, step: (hi - lo) / (LEVELS - 1),
        GX: new Float64Array(base.length), GY: new Float64Array(base.length),
        cw: cw, ch: ch, ctx: ctx, img: ctx.createImageData(cw, ch),
        colI: colI, colF: colF, rowI: rowI, rowF: rowF, wash: wash, grain: grain,
        worldPerPx: W / cw,
        shadowLen: 9 * pxScale, rimLen: 2.2 * pxScale, aa: Math.max(1.2, 0.9 * pxScale), // at least a canvas pixel, or the step aliases
        off: 1, nodeRect: null, size: r.width + "x" + r.height
      };
      grads(0, 0, cols, rows);
      paint(0, 0, cw, ch);
    }

    // elevation gradient at grid nodes (central differences), per world unit
    function grads(c0, r0, c1, r1) {
      var st = S.stride, c = S.cur;
      c0 = Math.max(0, c0); r0 = Math.max(0, r0); c1 = Math.min(S.cols, c1); r1 = Math.min(S.rows, r1);
      for (var j = r0; j <= r1; j++) for (var i = c0; i <= c1; i++) {
        var o = j * st + i, il = i > 0 ? o - 1 : o, ir = i < S.cols ? o + 1 : o, ju = j > 0 ? o - st : o, jd = j < S.rows ? o + st : o;
        S.GX[o] = (c[ir] - c[il]) / (((ir - il) || 1) * S.dx);
        S.GY[o] = (c[jd] - c[ju]) / ((((jd - ju) / st) || 1) * S.dy);
      }
    }

    function paint(x0, y0, x1, y1) {
      var cw = S.cw, d = S.img.data, wash = S.wash, grain = S.grain, c = S.cur, GX = S.GX, GY = S.GY, st = S.stride;
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(cw, x1); y1 = Math.min(S.ch, y1);
      if (x1 <= x0 || y1 <= y0) return;
      var lo = S.lo, step = S.step, k2px = S.worldPerPx / step, top = LEVELS - 1;
      var invShadow = 1 / S.shadowLen, invRim = 1 / S.rimLen, aa = S.aa;
      var wr = WASH[0], wg = WASH[1], wb = WASH[2];
      for (var y = y0; y < y1; y++) {
        var j = S.rowI[y], fy = S.rowF[y], gy1 = 1 - fy;
        for (var x = x0; x < x1; x++) {
          var i = S.colI[x], fx = S.colF[x], gx1 = 1 - fx;
          var o = j * st + i, w00 = gx1 * gy1, w10 = fx * gy1, w01 = gx1 * fy, w11 = fx * fy;
          var v = c[o] * w00 + c[o + 1] * w10 + c[o + st] * w01 + c[o + st + 1] * w11;
          var gx = GX[o] * w00 + GX[o + 1] * w10 + GX[o + st] * w01 + GX[o + st + 1] * w11;
          var gy = GY[o] * w00 + GY[o + 1] * w10 + GY[o + st] * w01 + GY[o + st + 1] * w11;
          var u = (v - lo) / step, b = Math.floor(u), f = u - b;
          var gl = Math.sqrt(gx * gx + gy * gy) + 1e-9, g = gl * k2px; // g: contour levels per pixel
          var dUp = (1 - f) / g, dDown = f / g;               // pixels to the line above / below
          if (b < -1) { b = -1; dDown = 1e9; dUp = 1e9; }
          else if (b === -1) dDown = 1e9;
          if (b >= top) { b = top; dUp = 1e9; }
          // +1 when uphill (the higher sheet) lies towards the light, -1 when this sheet's edge faces it
          var facing = (gx * LX + gy * LY) / gl;
          var shade = 1;
          var sd = dUp * invShadow, rd = dDown * invRim; // beyond ~5 lengths the effect is invisible: skip exp
          // both effects fade in over the anti-alias band, so the edge itself has no hard dark/light jump
          if (facing > 0) { if (sd < 5) shade -= SHADOW * facing * Math.exp(-sd) * (dUp < aa ? dUp / aa : 1); }  // higher sheet's shadow
          else if (rd < 5) shade += RIM * -facing * Math.exp(-rd) * (dDown < aa ? dDown / aa : 1);               // this sheet's lit rim
          shade *= 0.92 + 0.08 * ((b + 1) / LEVELS);
          var col = SHEET[b + 1], r0 = col[0], g0 = col[1], b0 = col[2];
          // anti-alias the step between sheets (the contour line sits on it)
          if (dDown < aa) { var nb = SHEET[b], t = 0.5 * (1 - dDown / aa); r0 += (nb[0] - r0) * t; g0 += (nb[1] - g0) * t; b0 += (nb[2] - b0) * t; }
          else if (dUp < aa) { var na = SHEET[b + 2], t2 = 0.5 * (1 - dUp / aa); r0 += (na[0] - r0) * t2; g0 += (na[1] - g0) * t2; b0 += (na[2] - b0) * t2; }
          var q = y * cw + x, w = wash[q], p = q * 4;
          shade *= grain[q];
          d[p] = r0 * shade + (wr - r0 * shade) * w; d[p + 1] = g0 * shade + (wg - g0 * shade) * w; d[p + 2] = b0 * shade + (wb - b0 * shade) * w; d[p + 3] = 255;
        }
      }
      S.ctx.putImageData(S.img, 0, 0, x0, y0, x1 - x0, y1 - y0);
    }

    // ---- pointer: same easing and hill as mountLive ----
    var cursor = { x: 0, y: 0 }, painted = { x: NaN, y: NaN }, amp = 0, ampTarget = 0, raf = 0;

    function nodeRectFor() {
      if (amp <= EPS) return null;
      var rad = BUMP.sigma * SUPPORT;
      var c0 = Math.max(0, Math.floor((cursor.x - rad) / S.dx)), c1 = Math.min(S.cols, Math.ceil((cursor.x + rad) / S.dx));
      var r0 = Math.max(0, Math.floor((cursor.y - rad) / S.dy)), r1 = Math.min(S.rows, Math.ceil((cursor.y + rad) / S.dy));
      return c1 > c0 && r1 > r0 ? { c0: c0, r0: r0, c1: c1, r1: r1 } : null;
    }

    function toPx(n) { // node rect -> pixel rect (two cells of slack: gradients reach one node further)
      return {
        x0: Math.floor(((n.c0 - 2) * S.dx * S.cw) / S.W), x1: Math.ceil(((n.c1 + 2) * S.dx * S.cw) / S.W),
        y0: Math.floor(((n.r0 - 2) * S.dy * S.ch) / S.H), y1: Math.ceil(((n.r1 + 2) * S.dy * S.ch) / S.H)
      };
    }

    function frame() {
      raf = 0;
      if (!S) return;
      var a0 = amp;
      amp += (ampTarget - amp) * EASE;
      // nothing moved since the last paint (pointer resting): keep the frame loop, skip the work
      if (Math.abs(amp - a0) < 1e-4 && cursor.x === painted.x && cursor.y === painted.y && ampTarget > 0) {
        raf = requestAnimationFrame(frame);
        return;
      }
      painted.x = cursor.x; painted.y = cursor.y;
      var prev = S.nodeRect, next = nodeRectFor(), i, j, o;
      if (prev) for (j = prev.r0; j <= prev.r1; j++) for (i = prev.c0; i <= prev.c1; i++) { o = j * S.stride + i; S.cur[o] = S.base[o]; }
      if (next) {
        var h = amp * BUMP.height, s2 = 2 * BUMP.sigma * BUMP.sigma;
        for (j = next.r0; j <= next.r1; j++) for (i = next.c0; i <= next.c1; i++) {
          var ddx = i * S.dx - cursor.x, ddy = j * S.dy - cursor.y;
          o = j * S.stride + i; S.cur[o] = S.base[o] + h * Math.exp(-(ddx * ddx + ddy * ddy) / s2);
        }
      }
      S.nodeRect = next;
      [prev, next].forEach(function (n) { if (n) grads(n.c0 - 1, n.r0 - 1, n.c1 + 1, n.r1 + 1); });
      var rects = [prev, next].filter(Boolean).map(toPx);
      if (rects.length) {
        var u = rects.reduce(function (a, b) {
          return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
        });
        paint(u.x0, u.y0, u.x1 + S.off, u.y1 + S.off);
      }
      if (Math.abs(ampTarget - amp) > EPS || ampTarget > 0) raf = requestAnimationFrame(frame);
      else { amp = 0; settle(); }
    }
    function settle() { // snap back to the pristine field
      if (S.nodeRect) { var p = toPx(S.nodeRect); S.nodeRect = null; S.cur.set(S.base); grads(0, 0, S.cols, S.rows); paint(p.x0, p.y0, p.x1 + S.off, p.y1 + S.off); }
    }

    if (!reduce && fine) {
      window.addEventListener("pointermove", function (e) {
        if (!S) return;
        var r = host.getBoundingClientRect(), scale = r.width / S.W;
        var x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
        var inside = x >= 0 && x <= S.W && y >= 0 && y <= S.H;
        if (!inside && amp === 0) return;
        cursor.x = x; cursor.y = y; ampTarget = inside ? 1 : 0;
        if (!raf) raf = requestAnimationFrame(frame);
      }, { passive: true });
    }

    setup();
    if ("ResizeObserver" in window) {
      var tm;
      new ResizeObserver(function () {
        clearTimeout(tm);
        tm = setTimeout(function () {
          var r = host.getBoundingClientRect();
          if (!S || S.size !== r.width + "x" + r.height) setup();
        }, 150);
      }).observe(host);
    }
  }

  document.querySelectorAll('.hero-bg[data-mode="topo"]').forEach(mount);
})();
