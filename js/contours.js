/*
 * Contour backdrops, powered by contour-field (MIT, Alex Gordienko):
 * js/vendor/contour-field.js. One continuous Gaussian elevation field per
 * section, traced with marching squares, so lines never cross. On devices with
 * a fine pointer, a hill rises under the cursor and the contours flow around
 * it, tinting towards the accent colour. Touch and reduced-motion visitors get
 * the static field.
 *
 * Usage: <div class="contour-field" data-contours="hero|band|dark"></div>
 *
 * Hills are written in fractions of the section: x, y of its width and height;
 * sx, sy (spread) of its width; t is rotation in radians; a is height.
 */
(function () {
  "use strict";
  var VARIANTS = {
    hero: {
      color: "#4a3324", accent: "#3a2c8c", opacity: 0.45, levels: 34, opacityRange: [0.05, 0.6],
      hills: [
        { x: 0.78, y: 0.3, sx: 0.21, sy: 0.14, t: -0.5, a: 1.05 },
        { x: 0.47, y: 0.08, sx: 0.17, sy: 0.11, t: 0.8, a: 0.75 },
        { x: 0.95, y: 0.82, sx: 0.17, sy: 0.12, t: 0.3, a: 0.85 },
        { x: 0.1, y: 0.1, sx: 0.15, sy: 0.1, t: 0.4, a: 0.6 }
      ]
    },
    band: {
      color: "#4a3324", accent: "#3a2c8c", opacity: 0.45, levels: 26, opacityRange: [0.05, 0.6],
      hills: [
        { x: 0.76, y: 0.35, sx: 0.19, sy: 0.12, t: -0.4, a: 1 },
        { x: 0.42, y: -0.05, sx: 0.15, sy: 0.1, t: 0.7, a: 0.7 },
        { x: 0.97, y: 0.95, sx: 0.12, sy: 0.09, t: 0.2, a: 0.8 }
      ]
    },
    dark: {
      color: "#faf7f1", accent: "#f2d44a", opacity: 0.6, levels: 28, opacityRange: [0.05, 0.5],
      hills: [
        { x: 0.82, y: 0.38, sx: 0.2, sy: 0.13, t: 0.5, a: 1 },
        { x: 0.12, y: 1.05, sx: 0.16, sy: 0.11, t: -0.3, a: 0.8 },
        { x: 0.55, y: -0.05, sx: 0.14, sy: 0.1, t: 0.9, a: 0.65 }
      ]
    }
  };
  // js/hero-topo.js paints its layered sheets from these same hills and levels
  window.CONTOUR_VARIANTS = VARIANTS;

  var CF = window.ContourField;
  if (!CF) return;

  function build(host) {
    var v = VARIANTS[host.dataset.contours] || VARIANTS.hero;
    var r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;

    // World width tracks the real width (720–1440 units) so lines keep a
    // sensible density on narrow screens; height follows the section exactly.
    var W = Math.max(720, Math.min(1440, Math.round(r.width)));
    var H = Math.round((W * r.height) / r.width);
    var cols = Math.round((160 * W) / 1440);
    var rows = Math.max(16, Math.round((cols * H) / W));

    var geometry = {
      hills: v.hills.map(function (h) {
        return { cx: h.x * W, cy: h.y * H, sx: h.sx * W, sy: h.sy * W, theta: h.t, amp: h.a };
      }),
      numLevels: v.levels,
      opacityRange: v.opacityRange,
      viewW: W, viewH: H, cols: cols, rows: rows
    };

    if (host._stopLive) host._stopLive();
    CF.mount(host, Object.assign({ color: v.color, opacity: v.opacity }, geometry));
    host._stopLive = CF.mountLive(host, Object.assign({
      color: v.color, opacity: v.opacity, accentColor: v.accent,
      bump: { sigma: 85, height: 0.5 }, tintFalloff: [120, 260]
    }, geometry));
    host._size = r.width + "x" + r.height;
  }

  /* São Paulo coordinate readout under the pointer (home hero) */
  function readout(host) {
    var out = host.parentElement.querySelector("[data-readout]");
    if (!out) return;
    var LAT_N = -23.45, LAT_S = -23.72, LON_W = -46.83, LON_E = -46.42;
    host.parentElement.addEventListener("pointermove", function (e) {
      var r = host.getBoundingClientRect();
      var fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return;
      var lat = LAT_N + (LAT_S - LAT_N) * fy, lon = LON_W + (LON_E - LON_W) * fx;
      out.textContent = Math.abs(lat).toFixed(4) + "° S  " + Math.abs(lon).toFixed(4) + "° W";
    }, { passive: true });
  }

  document.querySelectorAll("[data-contours]").forEach(function (host) {
    build(host);
    readout(host);
    if ("ResizeObserver" in window) {
      var t;
      new ResizeObserver(function () {
        clearTimeout(t);
        t = setTimeout(function () {
          var r = host.getBoundingClientRect();
          if (host._size !== r.width + "x" + r.height) build(host);
        }, 150);
      }).observe(host);
    }
  });
})();
