/**
 * utils.js — Math & Geometry Utilities
 *
 * Pure, stateless helper functions used throughout the game.
 * No dependencies on game state or DOM.
 */

// ── Number helpers ──────────────────────────────────────────────

/** Clamp a value between min and max. */
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Linear interpolation between a and b at fraction t. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Map a value from one range to another. */
export function remap(value, fromMin, fromMax, toMin, toMax) {
  const t = (value - fromMin) / (fromMax - fromMin);
  return lerp(toMin, toMax, clamp(t, 0, 1));
}

/** Return a random float between min (inclusive) and max (exclusive). */
export function randFloat(min, max) {
  return Math.random() * (max - min) + min;
}

/** Return a random integer between min (inclusive) and max (inclusive). */
export function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Pick a random element from an array. */
export function randItem(arr) {
  return arr[randInt(0, arr.length - 1)];
}

// ── Rectangle / Collision helpers ──────────────────────────────

/**
 * Axis-Aligned Bounding Box (AABB) overlap test.
 * Each rect: { x, y, w, h }  where (x,y) is the TOP-LEFT corner.
 *
 * Shrinks both rects by `margin` on all sides for more forgiving
 * hit detection (improves player experience).
 */
export function rectOverlap(a, b, margin = 6) {
  return (
    a.x + margin         < b.x + b.w - margin &&
    a.x + a.w - margin   > b.x + margin        &&
    a.y + margin         < b.y + b.h - margin  &&
    a.y + a.h - margin   > b.y + margin
  );
}

/**
 * Distance between the centres of two rects.
 */
export function rectCenterDist(a, b) {
  const dx = (a.x + a.w / 2) - (b.x + b.w / 2);
  const dy = (a.y + a.h / 2) - (b.y + b.h / 2);
  return Math.sqrt(dx * dx + dy * dy);
}

// ── Canvas drawing helpers ──────────────────────────────────────

/**
 * Draw a rounded rectangle path on a 2D canvas context.
 * Falls back to native roundRect if available.
 */
export function roundRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const R = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + R, y);
    ctx.lineTo(x + w - R, y);
    ctx.arcTo(x + w, y,     x + w, y + R,     R);
    ctx.lineTo(x + w, y + h - R);
    ctx.arcTo(x + w, y + h, x + w - R, y + h, R);
    ctx.lineTo(x + R, y + h);
    ctx.arcTo(x,     y + h, x,     y + h - R, R);
    ctx.lineTo(x,     y + R);
    ctx.arcTo(x,     y,     x + R, y,         R);
    ctx.closePath();
  }
}

/**
 * Parse a hex colour and return an rgba() string with the given alpha.
 * e.g. hexAlpha('#ff3366', 0.5) => 'rgba(255,51,102,0.5)'
 */
export function hexAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ── Timing helpers ──────────────────────────────────────────────

/** Format a number as a zero-padded score string (e.g. 00420). */
export function formatScore(n) {
  return String(Math.floor(n)).padStart(5, '0');
}
