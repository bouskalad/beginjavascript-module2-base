/**
 * carRenderer.js — Car Drawing Utilities
 *
 * Draws top-down car sprites onto a Canvas 2D context using
 * purely procedural shapes (no image files required).
 *
 * All coordinates are relative to the car's centre (0,0).
 * Callers must ctx.save() / translate / ctx.restore() as needed.
 */

import { roundRect, hexAlpha } from './utils.js';

/**
 * Draw a single car centred at the current canvas transform origin.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w   Car width  (px)
 * @param {number} h   Car height (px)
 * @param {object} cfg  Car colour config { color, accent, windowColor }
 * @param {object} [fx] Visual effects  { nitro: bool, flash: bool }
 */
export function drawCar(ctx, w, h, cfg, fx = {}) {
  const hw = w / 2;
  const hh = h / 2;

  // ── Wheels ──────────────────────────────────────────────────
  const wheelW = 9;
  const wheelH = 18;
  const wheelInset = 2;   // how far inside the body edge they sit
  const wheelY     = hh * 0.52;
  const wheelYf    = hh * 0.55; // front wheels slightly further back

  ctx.fillStyle = '#111';
  // Rear wheels
  _wheel(ctx, -hw - wheelW / 2 + wheelInset, -wheelY, wheelW, wheelH);
  _wheel(ctx,  hw - wheelW / 2 - wheelInset, -wheelY, wheelW, wheelH);
  // Front wheels
  _wheel(ctx, -hw - wheelW / 2 + wheelInset,  wheelYf - wheelH, wheelW, wheelH);
  _wheel(ctx,  hw - wheelW / 2 - wheelInset,  wheelYf - wheelH, wheelW, wheelH);

  // ── Body shadow ─────────────────────────────────────────────
  ctx.shadowColor   = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur    = 10;
  ctx.shadowOffsetY = 4;

  // ── Main body ───────────────────────────────────────────────
  ctx.fillStyle = cfg.color;
  ctx.beginPath();
  roundRect(ctx, -hw, -hh, w, h, 8);
  ctx.fill();

  // ── Body detail / side stripes ───────────────────────────────
  ctx.shadowColor = 'transparent';
  ctx.fillStyle   = cfg.accent;
  // Side stripe left
  ctx.fillRect(-hw + 3, -hh + 16, 5, h - 32);
  // Side stripe right
  ctx.fillRect( hw - 8, -hh + 16, 5, h - 32);

  // ── Roof / cabin area ────────────────────────────────────────
  const cabinX = -hw + 6;
  const cabinW = w - 12;
  ctx.fillStyle = hexAlpha(cfg.accent, 0.7);
  ctx.beginPath();
  roundRect(ctx, cabinX, -hh + 16, cabinW, h * 0.52, 5);
  ctx.fill();

  // ── Windshield (front glass, top of car) ────────────────────
  ctx.fillStyle = hexAlpha(cfg.windowColor, 0.65);
  ctx.beginPath();
  roundRect(ctx, cabinX + 2, -hh + 10, cabinW - 4, 18, 3);
  ctx.fill();

  // Glass glare
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(cabinX + 4, -hh + 11, cabinW * 0.35, 6);

  // ── Rear window ─────────────────────────────────────────────
  ctx.fillStyle = hexAlpha(cfg.windowColor, 0.45);
  ctx.beginPath();
  roundRect(ctx, cabinX + 3, -hh + h * 0.52 - 2, cabinW - 6, 14, 3);
  ctx.fill();

  // ── Headlights (front) ──────────────────────────────────────
  const hlY  = -hh + 3;
  const hlH  = 5;
  const hlOx = 6;   // horizontal offset from body edge

  // Outer housings (dark)
  ctx.fillStyle = '#333';
  ctx.fillRect(-hw + hlOx, hlY, w * 0.28, hlH);
  ctx.fillRect( hw - hlOx - w * 0.28, hlY, w * 0.28, hlH);

  // Light glow
  ctx.fillStyle = '#ffffbb';
  ctx.fillRect(-hw + hlOx + 1, hlY + 1, w * 0.28 - 2, hlH - 2);
  ctx.fillRect( hw - hlOx - w * 0.28 + 1, hlY + 1, w * 0.28 - 2, hlH - 2);

  // ── Taillights (rear) ───────────────────────────────────────
  const tlY = hh - 7;
  ctx.fillStyle = '#600000';
  ctx.fillRect(-hw + hlOx, tlY, w * 0.28, 5);
  ctx.fillRect( hw - hlOx - w * 0.28, tlY, w * 0.28, 5);

  ctx.fillStyle = fx.nitro ? '#ff8800' : '#cc2200';
  ctx.fillRect(-hw + hlOx + 1, tlY + 1, w * 0.28 - 2, 3);
  ctx.fillRect( hw - hlOx - w * 0.28 + 1, tlY + 1, w * 0.28 - 2, 3);

  // ── Nitro flame effect ───────────────────────────────────────
  if (fx.nitro) {
    _drawNitroFlame(ctx, w, hh);
  }

  // ── Damage flash overlay ─────────────────────────────────────
  if (fx.flash) {
    ctx.fillStyle = 'rgba(255,60,60,0.45)';
    ctx.beginPath();
    roundRect(ctx, -hw, -hh, w, h, 8);
    ctx.fill();
  }
}

/**
 * Convenience: draw a car at absolute canvas coordinates (cx, cy = centre).
 */
export function drawCarAt(ctx, cx, cy, w, h, cfg, fx) {
  ctx.save();
  ctx.translate(cx, cy);
  drawCar(ctx, w, h, cfg, fx);
  ctx.restore();
}

// ── Internal helpers ─────────────────────────────────────────────

function _wheel(ctx, x, y, w, h) {
  ctx.beginPath();
  roundRect(ctx, x, y, w, h, 2);
  ctx.fill();
}

function _drawNitroFlame(ctx, carW, hh) {
  const cx = 0;
  const baseY = hh + 2;   // just below rear of car

  // Multiple flame "tongues" with gradient
  const tongues = [
    { ox: -carW * 0.15, size: 1.0 },
    { ox: 0,            size: 1.35 },
    { ox:  carW * 0.15, size: 1.0 },
  ];

  tongues.forEach(({ ox, size }) => {
    const flameH = (14 + Math.random() * 10) * size;
    const flameW = 7 * size;

    const grad = ctx.createLinearGradient(cx + ox, baseY, cx + ox, baseY + flameH);
    grad.addColorStop(0.0, 'rgba(255,255,200,0.95)');
    grad.addColorStop(0.3, 'rgba(255,160,0,0.85)');
    grad.addColorStop(0.7, 'rgba(255,60,0,0.6)');
    grad.addColorStop(1.0, 'rgba(255,0,0,0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx + ox, baseY + flameH / 2, flameW / 2, flameH / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}
