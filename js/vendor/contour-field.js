/*!
 * contour-field v0.2.0, by Alex Gordienko
 * https://github.com/AlexGordienko/contour-field
 * Bundled into one classic script (imports/exports removed, otherwise unmodified)
 * so the site also works when opened straight from disk.
 *
 * MIT License
 *
 * Copyright (c) 2026 Alex Gordienko
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
(function (global) {
"use strict";

// ---- geometry.js ----
// Pure geometry: elevation field, marching squares, polyline stitching, and
// SVG path serialization. No React, no DOM, no options validation — callers
// pass already-normalized options in.

/**
 * Elevation at a point: a sum of anisotropic rotated Gaussian hills plus a
 * low-amplitude undulation so the lines meander instead of being perfect ovals.
 */
function elevation(x, y, hills) {
  let v = 0;
  for (const h of hills) {
    const dx = x - h.cx;
    const dy = y - h.cy;
    // Rotate into the hill's local axes, then scale each axis independently.
    const ct = Math.cos(h.theta);
    const st = Math.sin(h.theta);
    const rx = dx * ct + dy * st;
    const ry = -dx * st + dy * ct;
    v +=
      h.amp *
      Math.exp(-(rx * rx) / (2 * h.sx * h.sx) - (ry * ry) / (2 * h.sy * h.sy));
  }
  v += 0.05 * Math.sin(x / 220) * Math.sin(y / 180);
  return v;
}

/** Sample the elevation field onto the grid once, tracking its range. */
function buildField(opts) {
  const { cols, rows, viewW, viewH, hills } = opts;
  const dx = viewW / cols;
  const dy = viewH / rows;

  const values = new Float64Array((cols + 1) * (rows + 1));
  let vmin = Infinity;
  let vmax = -Infinity;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const v = elevation(c * dx, r * dy, hills);
      values[r * (cols + 1) + c] = v;
      if (v < vmin) vmin = v;
      if (v > vmax) vmax = v;
    }
  }
  return { values, vmin, vmax, dx, dy, cols, rows };
}

// Which cell edges a contour crosses, per marching-squares case. Corner bits:
// TL=8, TR=4, BR=2, BL=1. Edges: T(op), R(ight), B(ottom), L(eft).
const CASES = [
  [],
  [["L", "B"]],
  [["B", "R"]],
  [["L", "R"]],
  [["T", "R"]],
  [
    ["T", "R"],
    ["B", "L"],
  ],
  [["T", "B"]],
  [["T", "L"]],
  [["T", "L"]],
  [["T", "B"]],
  [
    ["T", "L"],
    ["B", "R"],
  ],
  [["T", "R"]],
  [["L", "R"]],
  [["B", "R"]],
  [["L", "B"]],
  [],
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Select the value belonging to one edge. Module-level and monomorphic so the
 * marching loop can resolve an edge without allocating a closure per cell.
 */
function pick(e, t, r, b, l) {
  return e === "T" ? t : e === "R" ? r : e === "B" ? b : l;
}

/**
 * Extract loose line segments for one elevation level via marching squares.
 *
 * The low-level primitive under every render target. Three things make it
 * usable for animation as well as for the one-shot SVG build:
 *
 *   - `read(c, r)` is supplied by the caller, so a consumer can perturb the
 *     field — a cursor bump, a wave — without resampling the whole grid.
 *   - `bounds` restricts the march to a cell range, so only the region that
 *     actually changed is recomputed.
 *   - every segment carries the cell it came from, so a caller holding cached
 *     geometry knows exactly which of it a bounded re-march supersedes.
 *
 * Output is flat — `[x1, y1, x2, y2, c, r]` per segment, appended to `out` —
 * rather than nested point pairs. A nested form allocates four arrays per
 * segment; at 60fps over a redraw patch that is the difference between smooth
 * and GC-bound. Reusing `out` across frames allocates nothing at all.
 *
 * @param {object} args
 * @param {number} args.level Elevation to trace.
 * @param {(c: number, r: number) => number} args.read Elevation at a grid node.
 * @param {number} args.cols Grid columns (cells, not nodes).
 * @param {number} args.rows Grid rows.
 * @param {number} args.dx World width of one cell.
 * @param {number} args.dy World height of one cell.
 * @param {{c0: number, r0: number, c1: number, r1: number}} [args.bounds]
 *   Half-open cell range. Defaults to the whole grid.
 * @param {number[]} [args.out] Array to append into. Created if omitted.
 * @returns {number[]} `out`.
 */
function marchLevel({ level, read, cols, rows, dx, dy, bounds, out = [] }) {
  const c0 = bounds ? bounds.c0 : 0;
  const r0 = bounds ? bounds.r0 : 0;
  const c1 = bounds ? bounds.c1 : cols;
  const r1 = bounds ? bounds.r1 : rows;

  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      const tl = read(c, r);
      const tr = read(c + 1, r);
      const br = read(c + 1, r + 1);
      const bl = read(c, r + 1);

      let idx = 0;
      if (tl > level) idx |= 8;
      if (tr > level) idx |= 4;
      if (br > level) idx |= 2;
      if (bl > level) idx |= 1;

      const cases = CASES[idx];
      if (cases.length === 0) continue;

      const x0 = c * dx;
      const x1 = x0 + dx;
      const y0 = r * dy;
      const y1 = y0 + dy;

      const cross = (a, b) => (a === b ? 0.5 : (level - a) / (b - a));

      // Interpolated crossing on each edge. All four are computed rather than
      // just the two a case needs: it costs two extra divides on the minority
      // of cells a contour actually crosses, and buys an allocation-free body.
      const tX = x0 + dx * cross(tl, tr);
      const tY = y0;
      const rX = x1;
      const rY = y0 + dy * cross(tr, br);
      const bX = x0 + dx * cross(bl, br);
      const bY = y1;
      const lX = x0;
      const lY = y0 + dy * cross(tl, bl);

      for (let i = 0; i < cases.length; i++) {
        const e1 = cases[i][0];
        const e2 = cases[i][1];
        out.push(
          pick(e1, tX, rX, bX, lX),
          pick(e1, tY, rY, bY, lY),
          pick(e2, tX, rX, bX, lX),
          pick(e2, tY, rY, bY, lY),
          c,
          r,
        );
      }
    }
  }
  return out;
}

/**
 * Nested-form march over a whole sampled field, in the shape `stitch` consumes.
 *
 * A thin adapter over `marchLevel`, so the package holds exactly one
 * marching-squares implementation. Build-time only, where the per-segment array
 * allocation costs nothing that matters.
 */
function segmentsForLevel(level, field) {
  const { values, cols, rows, dx, dy } = field;
  const stride = cols + 1;
  const flat = marchLevel({
    level,
    read: (c, r) => values[r * stride + c],
    cols,
    rows,
    dx,
    dy,
  });

  const segs = [];
  for (let i = 0; i < flat.length; i += 6) {
    segs.push([
      [flat[i], flat[i + 1]],
      [flat[i + 2], flat[i + 3]],
    ]);
  }
  return segs;
}

/**
 * Stitch loose segments (which share exact endpoints across cells) into
 * continuous polylines so each contour strokes as one smooth path.
 */
function stitch(segs) {
  const key = (p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  const map = new Map();
  segs.forEach((s, i) => {
    for (const e of [0, 1]) {
      const k = key(s[e]);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push([i, e]);
    }
  });

  const used = new Array(segs.length).fill(false);
  const polylines = [];

  const grow = (pts, forward) => {
    for (;;) {
      const end = forward ? pts[pts.length - 1] : pts[0];
      const candidates = map.get(key(end)) || [];
      let next = -1;
      let other = null;
      for (const [si, ei] of candidates) {
        if (used[si]) continue;
        next = si;
        other = segs[si][ei === 0 ? 1 : 0];
        break;
      }
      if (next < 0) break;
      used[next] = true;
      if (forward) pts.push(other);
      else pts.unshift(other);
    }
  };

  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const pts = [segs[i][0], segs[i][1]];
    grow(pts, true);
    grow(pts, false);
    polylines.push(pts);
  }
  return polylines;
}

/** Serialize a polyline to an SVG path `d`, closing it if the ends meet. */
function toPath(pts) {
  if (pts.length < 2) return null;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const closed =
    Math.abs(first[0] - last[0]) < 0.5 && Math.abs(first[1] - last[1]) < 0.5;
  let d = `M ${first[0].toFixed(2)} ${first[1].toFixed(2)}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)}`;
  }
  return closed ? `${d} Z` : d;
}

// ---- options.js ----
// Defaults, validation, and cache-key derivation for the contour field.
//
// This is the single source of truth for what an option is called and what it
// defaults to. `buildContours` and the React wrapper both route through
// `normalizeOptions`, so neither can drift from the other.

// The default field: three anisotropic (sx ≠ sy), rotated (theta) hills kept in
// the upper region so they land within a first screen. Exported so callers can
// extend the shipped look rather than author a field from scratch:
//   hills: [...DEFAULT_HILLS, { cx: 700, cy: 900, sx: 280, sy: 180, theta: 0.2, amp: 0.8 }]
const DEFAULT_HILLS = Object.freeze([
  Object.freeze({ cx: 360, cy: 250, sx: 330, sy: 205, theta: 0.5, amp: 1.0 }),
  Object.freeze({ cx: 1150, cy: 600, sx: 300, sy: 200, theta: -0.6, amp: 1.05 }),
  Object.freeze({ cx: 850, cy: 120, sx: 250, sy: 165, theta: 0.9, amp: 0.7 }),
]);

const DEFAULT_OPTIONS = Object.freeze({
  hills: DEFAULT_HILLS,
  numLevels: 30,
  levelRange: Object.freeze([0.04, 0.98]),
  indexContourEvery: 5,
  viewW: 1440,
  viewH: 1600,
  cols: 160,
  rows: 178,
  strokeWidths: Object.freeze({ line: 0.7, index: 1.3 }),
  opacityRange: Object.freeze([0.05, 0.5]),
});

const OPTION_KEYS = Object.keys(DEFAULT_OPTIONS);

// Past this, the field sampling starts costing real time (cost scales as
// cols × rows × numLevels). Warn rather than throw — it's a legitimate choice
// for a build-time render, just a bad one at runtime.
const RESOLUTION_WARN_AT = 600;

class ContourFieldOptionsError extends Error {
  constructor(message) {
    super(message);
    this.name = "ContourFieldOptionsError";
  }
}

function fail(message) {
  throw new ContourFieldOptionsError(message);
}

function finiteNumber(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(`${label} must be a finite number, got ${JSON.stringify(value)}`);
  }
  return value;
}

function positive(value, label) {
  finiteNumber(value, label);
  if (value <= 0) fail(`${label} must be > 0, got ${value}`);
  return value;
}

function integerAtLeast(value, min, label) {
  finiteNumber(value, label);
  if (!Number.isInteger(value)) {
    fail(`${label} must be an integer, got ${value}`);
  }
  if (value < min) fail(`${label} must be >= ${min}, got ${value}`);
  return value;
}

// An ordered pair inside [0,1]. Used for both levelRange and opacityRange:
// an inverted pair is always a mistake and produces a silently inverted ramp.
function unitPair(value, label) {
  if (!Array.isArray(value) || value.length !== 2) {
    fail(`${label} must be a [min, max] pair, got ${JSON.stringify(value)}`);
  }
  const [lo, hi] = value;
  finiteNumber(lo, `${label}[0]`);
  finiteNumber(hi, `${label}[1]`);
  if (lo < 0 || hi > 1) fail(`${label} must lie within [0, 1], got [${lo}, ${hi}]`);
  if (lo >= hi) fail(`${label} must be increasing, got [${lo}, ${hi}]`);
  return [lo, hi];
}

function normalizeHills(value) {
  if (!Array.isArray(value) || value.length === 0) {
    fail(`hills must be a non-empty array, got ${JSON.stringify(value)}`);
  }
  return value.map((hill, i) => {
    if (!hill || typeof hill !== "object") {
      fail(`hills[${i}] must be an object, got ${JSON.stringify(hill)}`);
    }
    const label = (k) => `hills[${i}].${k}`;
    // sx/sy divide in the Gaussian exponent — a zero here yields NaN path data
    // rather than an error, so it has to be caught up front.
    return {
      cx: finiteNumber(hill.cx, label("cx")),
      cy: finiteNumber(hill.cy, label("cy")),
      sx: positive(hill.sx, label("sx")),
      sy: positive(hill.sy, label("sy")),
      theta: finiteNumber(hill.theta, label("theta")),
      amp: finiteNumber(hill.amp, label("amp")),
    };
  });
}

function normalizeStrokeWidths(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(`strokeWidths must be an object, got ${JSON.stringify(value)}`);
  }
  const unknown = Object.keys(value).filter((k) => k !== "line" && k !== "index");
  if (unknown.length) {
    fail(`strokeWidths has unknown key(s): ${unknown.join(", ")}. Expected: line, index`);
  }
  const merged = { ...DEFAULT_OPTIONS.strokeWidths, ...value };
  return {
    line: positive(merged.line, "strokeWidths.line"),
    index: positive(merged.index, "strokeWidths.index"),
  };
}

/**
 * Validate and fill in a caller-supplied options object.
 *
 * Unknown keys throw rather than being ignored: since the React wrapper
 * forwards its rest props straight here, a typo'd `numLevel` would otherwise
 * silently render the default field.
 */
function normalizeOptions(options = {}) {
  if (options === null || typeof options !== "object" || Array.isArray(options)) {
    fail(`options must be an object, got ${JSON.stringify(options)}`);
  }

  const unknown = Object.keys(options).filter((k) => !OPTION_KEYS.includes(k));
  if (unknown.length) {
    fail(
      `Unknown option(s): ${unknown.join(", ")}. ` +
        `Expected any of: ${OPTION_KEYS.join(", ")}`,
    );
  }

  // `undefined` means "not supplied" — spreading defaults under the input would
  // let an explicit `undefined` (common from JSX) clobber a default.
  const given = {};
  for (const key of OPTION_KEYS) {
    if (options[key] !== undefined) given[key] = options[key];
  }
  const merged = { ...DEFAULT_OPTIONS, ...given };

  const normalized = {
    hills: normalizeHills(merged.hills),
    // numLevels of 1 divides by zero in the k/(numLevels-1) ramp.
    numLevels: integerAtLeast(merged.numLevels, 2, "numLevels"),
    levelRange: unitPair(merged.levelRange, "levelRange"),
    indexContourEvery: integerAtLeast(merged.indexContourEvery, 1, "indexContourEvery"),
    viewW: positive(merged.viewW, "viewW"),
    viewH: positive(merged.viewH, "viewH"),
    cols: integerAtLeast(merged.cols, 2, "cols"),
    rows: integerAtLeast(merged.rows, 2, "rows"),
    strokeWidths: normalizeStrokeWidths(merged.strokeWidths),
    opacityRange: unitPair(merged.opacityRange, "opacityRange"),
  };

  if (normalized.cols > RESOLUTION_WARN_AT || normalized.rows > RESOLUTION_WARN_AT) {
    console.warn(
      `[contour-field] cols=${normalized.cols} rows=${normalized.rows} is a large ` +
        `sampling grid; expect slow generation. Cost scales as cols × rows × numLevels.`,
    );
  }

  // Key order is fixed by OPTION_KEYS, so two equivalent option objects written
  // with different key order still hit the same cache entry.
  normalized.key = JSON.stringify(normalized, OPTION_KEYS);

  return normalized;
}


// ---- levels.js ----
// The elevation ladder: which levels get traced, and how each one is stroked.
//
// Extracted from `buildContours` so that every render target derives its levels
// from one place. This is the piece most likely to drift when reimplemented —
// it encodes both the `lo → hi` spacing and the index-contour opacity boost, and
// two targets disagreeing on either produces a visibly different field from the
// same options.


/**
 * Build the level ladder for a sampled field.
 *
 * Levels span a fraction of the field's *actual* elevation range (`levelRange`),
 * not an absolute scale, so a field of any amplitude yields usable contours.
 *
 * Deliberately takes the field rather than deriving it: a caller animating a
 * perturbed field wants the ladder pinned to the *base* range, so that a local
 * disturbance pushes terrain up through existing level sets — new rings bloom
 * where it rises while every distant line holds still. Recomputing levels from
 * the perturbed range would instead shift every contour on the page at once.
 *
 * @param {{vmin: number, vmax: number}} field As returned by `buildField`.
 * @param {object} opts Normalized options.
 * @returns {Array<{level: number, isIndex: boolean, width: number, opacity: number}>}
 */
function computeLevels(field, opts) {
  const [levelLo, levelHi] = opts.levelRange;
  const [opacityLo, opacityHi] = opts.opacityRange;
  const lo = lerp(field.vmin, field.vmax, levelLo);
  const hi = lerp(field.vmin, field.vmax, levelHi);

  const levels = [];
  for (let k = 0; k < opts.numLevels; k++) {
    const t = k / (opts.numLevels - 1); // 0 = lowest (far from peaks), 1 = highest
    const isIndex = k % opts.indexContourEvery === 0;
    levels.push({
      level: lerp(lo, hi, t),
      isIndex,
      // Dimmer the further from a peak (low t); index contours a touch stronger.
      opacity: lerp(opacityLo, opacityHi, t) * (isIndex ? 1.3 : 1),
      width: isIndex ? opts.strokeWidths.index : opts.strokeWidths.line,
    });
  }
  return levels;
}

// ---- color.js ----
// Turning a CSS colour into numbers a canvas can use.
//
// SVG can be handed `var(--accent)` and the browser resolves it. Canvas cannot:
// `strokeStyle` takes a parsed colour, and interpolating towards an accent needs
// actual channel values. So anything the SVG path accepts has to be resolved
// here instead.
//
// Two steps, because neither alone is enough. `getComputedStyle` on a probe
// element resolves custom properties, `currentColor` and inheritance — but its
// output is only guaranteed to be *a* valid colour, and browsers legitimately
// return `oklch(...)` or `color(srgb ...)` for wide-gamut inputs. Canvas parses
// all of those and serialises to `#rrggbb` / `rgba(...)`, so it is the
// normaliser of last resort. Naive hex parsing handles neither.

let scratch;

/** A throwaway 2D context, used only to normalise colour strings. */
function scratchContext() {
  if (scratch !== undefined) return scratch;
  scratch = null;
  if (typeof document !== "undefined") {
    try {
      scratch = document.createElement("canvas").getContext("2d");
    } catch {
      // jsdom without a canvas backend, or a hostile environment. Colour
      // normalisation degrades; nothing else does.
    }
  }
  return scratch;
}

/**
 * Resolve a CSS colour in the cascade context of `el`.
 *
 * Custom properties resolve against the element they are read on, so a value
 * like `var(--accent)` yields whatever `--accent` is *at that point in the
 * tree* — which is how one option can be blue on one route and orange on
 * another with no per-page configuration.
 */
function resolveCssColor(value, el) {
  if (typeof value !== "string" || typeof document === "undefined") return value;
  const host = el && el.isConnected ? el : document.body;
  if (!host) return value;

  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;width:0;height:0;visibility:hidden";
  // An unparseable value leaves this empty, and the probe then reports the
  // inherited colour — a wrong colour rather than a thrown error, which is the
  // right failure mode for decoration.
  probe.style.color = value;
  host.appendChild(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  return computed || value;
}

/** Parse `rgb()` / `rgba()` / `#rgb` / `#rrggbb` into channels. */
function parseRgb(css) {
  if (typeof css !== "string") return null;

  const fn = css.match(/^rgba?\(\s*([\d.]+)[\s,/]+([\d.]+)[\s,/]+([\d.]+)/i);
  if (fn) return [Number(fn[1]), Number(fn[2]), Number(fn[3])];

  const hex = css.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].replace(/./g, "$&$&") : hex[1];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return null;
}

/**
 * Resolve a CSS colour to `{ css, rgb }`.
 *
 * `css` is always usable as a `strokeStyle`. `rgb` is null when the colour
 * could not be reduced to channels, in which case callers must skip
 * interpolation rather than guess — a wrong tint is worse than no tint.
 */
function resolveColor(value, el) {
  const resolved = resolveCssColor(value, el);
  let rgb = parseRgb(resolved);

  if (!rgb) {
    const ctx = scratchContext();
    if (ctx) {
      ctx.fillStyle = "#000";
      ctx.fillStyle = resolved;
      rgb = parseRgb(ctx.fillStyle);
    }
  }
  return { css: resolved, rgb };
}

/** Interpolate two channel triples, as a canvas-ready `rgb()` string. */
function mixRgb(a, b, t) {
  const ch = (i) => Math.round(a[i] + (b[i] - a[i]) * t);
  return `rgb(${ch(0)},${ch(1)},${ch(2)})`;
}

// ---- contours.js ----

// Generated contours are memoized by normalized-options key. This is what keeps
// the default field at "one compute per process" without any top-level work at
// import time — importing this module must stay free, both so `sideEffects:
// false` is honest and so a consumer who never renders pays nothing.
//
// Capped because the key is caller-controlled: an app animating an option would
// otherwise grow the map without bound. Realistically N is 1.
const CACHE_LIMIT = 8;
const cache = new Map();

/**
 * Build every contour line for a field, tagged with stroke width and opacity.
 *
 * Pure and memoized: the same options always yield the same frozen array.
 * Cost scales as cols × rows × numLevels (~80ms at the defaults).
 *
 * @param {object} [options] See DEFAULT_OPTIONS.
 * @returns {ReadonlyArray<{d: string, width: number, opacity: number}>}
 */
function buildContours(options) {
  const opts = normalizeOptions(options);

  const hit = cache.get(opts.key);
  if (hit) return hit;

  const field = buildField(opts);

  const contours = [];
  for (const { level, width, opacity } of computeLevels(field, opts)) {
    for (const pts of stitch(segmentsForLevel(level, field))) {
      const d = toPath(pts);
      if (d) contours.push({ d, width, opacity });
    }
  }

  // Frozen because every caller shares this array — a consumer mutating it
  // would poison later cache reads.
  const frozen = Object.freeze(contours.map(Object.freeze));

  if (cache.size >= CACHE_LIMIT) {
    // Evict oldest; Map preserves insertion order.
    cache.delete(cache.keys().next().value);
  }
  cache.set(opts.key, frozen);

  return frozen;
}

/** Drop all memoized geometry. Exposed mainly for tests and benchmarks. */
function clearCache() {
  cache.clear();
}

// ---- svg.js ----
// Framework-agnostic rendering: SVG markup as a string, and a DOM mount helper.
// Nothing here imports React.


const DEFAULT_COLOR = "var(--color-border-strong, currentColor)";
const DEFAULT_OPACITY = 0.6;

// `color` is caller-supplied and lands inside a double-quoted attribute, so it
// has to be escaped — a stray quote would otherwise break out and corrupt the
// markup. The generated `d`/width/opacity values are numeric and safe.
function escapeAttr(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Render the contour field as a standalone SVG string.
 *
 * Includes `xmlns`, so the output is a valid `.svg` file as well as something
 * you can drop into innerHTML. Positioning is the caller's job.
 *
 * @param {object} [options] Geometry options, plus `color` and `opacity`.
 * @returns {string}
 */
function renderToStaticSVG(options = {}) {
  const { color = DEFAULT_COLOR, opacity = DEFAULT_OPACITY, ...geometry } = options;
  const opts = normalizeOptions(geometry);
  const contours = buildContours(geometry);

  const paths = contours
    .map(
      (c) =>
        `<path d="${c.d}" fill="none" stroke="${escapeAttr(color)}" ` +
        `stroke-width="${c.width}" stroke-opacity="${c.opacity}" ` +
        `stroke-linejoin="round" stroke-linecap="round"/>`,
    )
    .join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${opts.viewW} ${opts.viewH}" ` +
    `preserveAspectRatio="xMidYMin meet" width="100%" height="100%" ` +
    `opacity="${escapeAttr(opacity)}" aria-hidden="true" ` +
    `style="display:block">${paths}</svg>`
  );
}

/**
 * Render the contour field into a DOM element.
 *
 * The element's own positioning is left to you — style it however the page
 * needs. Replaces the element's contents.
 *
 * @param {Element} el Target element.
 * @param {object} [options] Same as renderToStaticSVG.
 * @returns {() => void} Removes the rendered SVG.
 */
function mount(el, options = {}) {
  if (!el || typeof el.innerHTML !== "string") {
    throw new TypeError(
      `mount(el) expects a DOM element, got ${Object.prototype.toString.call(el)}`,
    );
  }
  el.innerHTML = renderToStaticSVG(options);
  return function unmount() {
    el.innerHTML = "";
  };
}

// ---- live.js ----
// The cursor-reactive field. Framework-agnostic; nothing here imports React.
//
// A Gaussian hill follows the pointer, and the contours flow around it as
// terrain rises — lines near the cursor tinting towards an accent colour. Three
// properties make that cheap enough to run at 60fps, and each is load-bearing:
//
//  1. Levels stay pinned to the BASE field's elevation range. The bump then
//     pushes terrain up through existing level sets, so new rings bloom around
//     the cursor while every distant line holds perfectly still. Recomputing the
//     range per frame would instead shift the entire page's contours at once.
//  2. Because distant lines do not move, the base field's segments are marched
//     once and cached, tagged by cell. A frame restrokes cached geometry and
//     re-marches only the cells inside the bump's support — a ~60x60 patch
//     rather than the full grid.
//  3. Frame one is geometrically identical to `renderToStaticSVG` of the same
//     options, because both derive from `marchLevel` and `computeLevels`. That
//     is what lets an existing SVG layer be swapped out without a visible seam.
//
// Progressive enhancement is the caller's floor, not this module's job: render
// the static SVG server-side, then call `mountLive` on the same container. If
// the device cannot support the effect this bails and leaves the SVG untouched,
// so no-JS, reduced-motion and touch visitors all keep the static backdrop.


/** Tint target. Resolved in the container's cascade, so it re-themes for free. */
const DEFAULT_ACCENT_COLOR = "var(--color-accent, currentColor)";

/** Cursor hill: spread in world units, height as a fraction of the field range. */
const DEFAULT_BUMP = Object.freeze({ sigma: 85, height: 0.5 });

/** Accent tint distances from the cursor, in world units: [full, half]. */
const DEFAULT_TINT_FALLOFF = Object.freeze([120, 260]);

/** Bump support, in sigmas. Beyond this the Gaussian is under a thousandth. */
const SUPPORT_SIGMAS = 3.2;

/** Easing per frame, and the amplitude below which the bump counts as gone. */
const EASE = 0.14;
const EPSILON = 0.004;

const noop = () => {};

/**
 * Cell range the bump can affect, clamped to the grid. Null when it misses.
 *
 * Both ends must clamp. The cursor legitimately sits outside the field — it
 * decays in place after the pointer leaves, and scrolling moves the field under
 * a stationary pointer — and an unclamped lower bound then overtakes the upper
 * one, inverting the rect and marching the whole grid backwards.
 */
function dirtyRect(cursor, radius, grid) {
  const clampC = (v) => Math.max(0, Math.min(grid.cols, v));
  const clampR = (v) => Math.max(0, Math.min(grid.rows, v));
  const c0 = clampC(Math.floor((cursor.x - radius) / grid.dx));
  const c1 = clampC(Math.ceil((cursor.x + radius) / grid.dx));
  const r0 = clampR(Math.floor((cursor.y - radius) / grid.dy));
  const r1 = clampR(Math.ceil((cursor.y + radius) / grid.dy));
  return c1 > c0 && r1 > r0 ? { c0, r0, c1, r1 } : null;
}

/** Gaussian bump height at a world point. */
function bumpAt(x, y, cursor, sigma, height) {
  const dx = x - cursor.x;
  const dy = y - cursor.y;
  return height * Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
}

/** Which tint band a distance falls in: 0 untinted, 1 partial, 2 full. */
function tintBand(distance, falloff) {
  if (distance < falloff[0]) return 2;
  if (distance < falloff[1]) return 1;
  return 0;
}

function prefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function hasFinePointer() {
  // Unknowable without matchMedia, and the honest answer there is "no": a
  // wrongly-enabled cursor effect on a touch device is worse than none.
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

/** March and cache the unperturbed field once, tagged by cell. */
function buildModel(opts) {
  const field = buildField(opts);
  const levels = computeLevels(field, opts);
  const stride = opts.cols + 1;
  const read = (c, r) => field.values[r * stride + c];
  const segments = levels.map(({ level }) =>
    marchLevel({
      level,
      read,
      cols: opts.cols,
      rows: opts.rows,
      dx: field.dx,
      dy: field.dy,
    }),
  );
  return { field, levels, segments, stride };
}

/**
 * Make the contour field follow the pointer.
 *
 * Appends a canvas to `el` and, on first hover, hands over from any SVG already
 * inside it — `mount()`'s output, or a server-rendered `<ContourBackground>`.
 * Because the first canvas frame reproduces that SVG exactly, the swap is
 * invisible.
 *
 * Bails, leaving `el` untouched, when the device reports a coarse pointer or a
 * reduced-motion preference, or when no 2D context is available.
 *
 * @param {Element} el Container. Should be positioned; the canvas fills it.
 * @param {object} [options] Geometry options, plus the presentation and
 *   interaction keys below.
 * @param {string} [options.color] Base line colour. Resolved in `el`'s cascade.
 * @param {number} [options.opacity] Layer opacity, applied to the canvas.
 * @param {string} [options.accentColor] Tint target near the cursor.
 * @param {{sigma?: number, height?: number}} [options.bump] Cursor hill shape.
 * @param {[number, number]} [options.tintFalloff] Full and half tint distances.
 * @param {boolean} [options.requireFinePointer] Default true.
 * @param {boolean} [options.respectReducedMotion] Default true.
 * @returns {() => void} Removes the canvas and restores any faded SVG.
 */
function mountLive(el, options = {}) {
  if (!el || typeof el.appendChild !== "function") {
    throw new TypeError(
      `mountLive(el) expects a DOM element, got ${Object.prototype.toString.call(el)}`,
    );
  }

  const {
    color = DEFAULT_COLOR,
    opacity = DEFAULT_OPACITY,
    accentColor = DEFAULT_ACCENT_COLOR,
    bump: bumpOption,
    tintFalloff = DEFAULT_TINT_FALLOFF,
    requireFinePointer = true,
    respectReducedMotion = true,
    ...geometry
  } = options;

  // Validates and rejects unknown keys, exactly as the other targets do.
  const opts = normalizeOptions(geometry);
  const bump = { ...DEFAULT_BUMP, ...bumpOption };

  if (typeof window === "undefined") return noop;
  if (respectReducedMotion && prefersReducedMotion()) return noop;
  if (requireFinePointer && !hasFinePointer()) return noop;

  const canvas = el.ownerDocument.createElement("canvas");
  const ctx = canvas.getContext("2d");
  // No 2D context: an old browser, a blocked canvas, or a test environment
  // without a backend. The static layer is already correct, so leave it.
  if (!ctx) return noop;

  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  canvas.style.opacity = String(opacity);
  el.appendChild(canvas);

  // The layer being replaced, if the caller rendered one. Faded on first hover
  // rather than removed, so unmount can put it back.
  const svg = el.querySelector("svg");

  const lineColor = resolveColor(color, el);
  const accent = resolveColor(accentColor, el);
  const canTint = Boolean(lineColor.rgb && accent.rgb);
  const bands = canTint
    ? [lineColor.css, mixRgb(lineColor.rgb, accent.rgb, 0.45), mixRgb(lineColor.rgb, accent.rgb, 0.9)]
    : [lineColor.css, lineColor.css, lineColor.css];

  const radius = bump.sigma * SUPPORT_SIGMAS;
  const dpr = Math.min((typeof window !== "undefined" && window.devicePixelRatio) || 1, 2);

  let model = null;
  let active = false;
  let raf = 0;
  let amp = 0;
  let ampTarget = 0;
  const cursor = { x: 0, y: 0 };
  const fresh = [];

  const sizeCanvas = () => {
    const rect = el.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
  };

  const draw = () => {
    if (!model) return;
    const { field, levels, segments, stride } = model;
    const rect = el.getBoundingClientRect();
    const scale = (rect.width / opts.viewW) * dpr;

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, opts.viewW, opts.viewH);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    const grid = { cols: opts.cols, rows: opts.rows, dx: field.dx, dy: field.dy };
    const bounds = amp > EPSILON ? dirtyRect(cursor, radius, grid) : null;

    // Perturbed elevations over the dirty patch, computed once per frame rather
    // than per level.
    let patch = null;
    let patchMax = -Infinity;
    let patchW = 0;
    if (bounds) {
      const height = amp * bump.height;
      patchW = bounds.c1 - bounds.c0 + 1;
      patch = new Float64Array(patchW * (bounds.r1 - bounds.r0 + 1));
      for (let r = bounds.r0; r <= bounds.r1; r++) {
        for (let c = bounds.c0; c <= bounds.c1; c++) {
          const v =
            field.values[r * stride + c] +
            bumpAt(c * field.dx, r * field.dy, cursor, bump.sigma, height);
          patch[(r - bounds.r0) * patchW + (c - bounds.c0)] = v;
          if (v > patchMax) patchMax = v;
        }
      }
    }
    const readPatch = (c, r) => patch[(r - bounds.r0) * patchW + (c - bounds.c0)];

    for (let k = 0; k < levels.length; k++) {
      const { level, width, opacity: strokeOpacity } = levels[k];
      ctx.lineWidth = width;
      // Clamped: a globalAlpha outside [0,1] is ignored per spec, silently
      // leaving the previous level's alpha in place. The index-contour boost
      // pushes past 1 for any opacityRange topping out above ~0.77.
      ctx.globalAlpha = Math.min(1, strokeOpacity);

      // Cached base geometry, skipping cells the patch is about to redraw.
      ctx.strokeStyle = lineColor.css;
      ctx.beginPath();
      const base = segments[k];
      for (let i = 0; i < base.length; i += 6) {
        if (bounds) {
          const c = base[i + 4];
          const r = base[i + 5];
          if (c >= bounds.c0 && c < bounds.c1 && r >= bounds.r0 && r < bounds.r1) continue;
        }
        ctx.moveTo(base[i], base[i + 1]);
        ctx.lineTo(base[i + 2], base[i + 3]);
      }
      ctx.stroke();

      // Levels above the raised terrain cannot cross the patch at all.
      if (!bounds || level > patchMax) continue;

      fresh.length = 0;
      marchLevel({
        level,
        read: readPatch,
        cols: opts.cols,
        rows: opts.rows,
        dx: field.dx,
        dy: field.dy,
        bounds,
        out: fresh,
      });

      // Re-marched geometry, split into tint bands by distance from the cursor.
      for (let band = 0; band < bands.length; band++) {
        ctx.strokeStyle = bands[band];
        ctx.beginPath();
        for (let i = 0; i < fresh.length; i += 6) {
          const mx = (fresh[i] + fresh[i + 2]) / 2 - cursor.x;
          const my = (fresh[i + 1] + fresh[i + 3]) / 2 - cursor.y;
          if (tintBand(Math.sqrt(mx * mx + my * my), tintFalloff) !== band) continue;
          ctx.moveTo(fresh[i], fresh[i + 1]);
          ctx.lineTo(fresh[i + 2], fresh[i + 3]);
        }
        ctx.stroke();
      }
    }
  };

  const frame = () => {
    raf = 0;
    amp += (ampTarget - amp) * EASE;
    draw();
    // Keep animating while the bump grows or decays; go idle once it settles.
    if (Math.abs(ampTarget - amp) > EPSILON || ampTarget > 0) {
      raf = requestAnimationFrame(frame);
    } else {
      amp = 0;
      draw();
    }
  };

  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const onPointerMove = (e) => {
    if (!model) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    const scale = rect.width / opts.viewW;
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;
    const inside = x >= 0 && x <= opts.viewW && y >= 0 && y <= opts.viewH;

    if (inside && !active) {
      // Hand over. Frame one matches the SVG exactly, so this cannot be seen.
      active = true;
      sizeCanvas();
      if (svg) svg.style.opacity = "0";
    }
    if (!active) return;

    cursor.x = x;
    cursor.y = y;
    ampTarget = inside ? 1 : 0;
    wake();
  };

  // Built during idle time, so the first hover never pays for the field.
  let idleId = null;
  let timeoutId = null;
  const start = () => {
    model = buildModel(opts);
  };
  if (typeof requestIdleCallback === "function") idleId = requestIdleCallback(start);
  else timeoutId = setTimeout(start, 250);

  let observer = null;
  if (typeof ResizeObserver === "function") {
    observer = new ResizeObserver(() => {
      if (!active) return;
      sizeCanvas();
      draw();
    });
    observer.observe(el);
  }
  window.addEventListener("pointermove", onPointerMove, { passive: true });

  return function unmount() {
    window.removeEventListener("pointermove", onPointerMove);
    if (observer) observer.disconnect();
    if (raf) cancelAnimationFrame(raf);
    if (idleId !== null) cancelIdleCallback(idleId);
    if (timeoutId !== null) clearTimeout(timeoutId);
    if (svg) svg.style.opacity = "";
    canvas.remove();
    model = null;
  };
}

global.ContourField = { mount, mountLive, renderToStaticSVG, normalizeOptions, DEFAULT_HILLS };
})(window);
