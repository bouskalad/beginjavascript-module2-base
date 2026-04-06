/**
 * particles.js — Particle System
 *
 * Lightweight, pooled particle emitter for:
 *   - Crash debris / explosions
 *   - Nitro trail sparks
 *   - Near-miss flash sparks
 *   - Score pop-ups (text particles)
 */

import { randFloat, randInt, randItem } from './utils.js';

// ── Particle Pool ──────────────────────────────────────────────

/**
 * A single particle.  Reused from a pool to avoid GC pressure.
 */
class Particle {
  constructor() { this.active = false; }

  init({ x, y, vx, vy, life, size, color, alpha = 1, gravity = 0, type = 'dot', text = '' }) {
    this.x       = x;
    this.y       = y;
    this.vx      = vx;
    this.vy      = vy;
    this.life    = life;      // seconds remaining
    this.maxLife = life;
    this.size    = size;
    this.color   = color;
    this.alpha   = alpha;
    this.gravity = gravity;   // px/sec²  (positive = downward)
    this.type    = type;      // 'dot' | 'spark' | 'text'
    this.text    = text;
    this.active  = true;
  }
}

// ── ParticleSystem ─────────────────────────────────────────────

export class ParticleSystem {

  /** @param {number} maxParticles  Pool size */
  constructor(maxParticles = 300) {
    this._pool    = Array.from({ length: maxParticles }, () => new Particle());
    this._active  = [];   // references into pool for fast iteration
  }

  // ── Emitters ──────────────────────────────────────────────────

  /** Crash explosion: coloured debris + sparks. */
  emitCrash(x, y, count = 30) {
    const colors = ['#ff4400','#ff8800','#ffcc00','#ffffff','#ff2222'];
    for (let i = 0; i < count; i++) {
      const angle  = Math.random() * Math.PI * 2;
      const speed  = randFloat(60, 260);
      this._spawn({
        x, y,
        vx:      Math.cos(angle) * speed,
        vy:      Math.sin(angle) * speed - randFloat(20, 80),
        life:    randFloat(0.4, 0.9),
        size:    randFloat(3, 9),
        color:   randItem(colors),
        gravity: 280,
        type:    'dot',
      });
    }
    // Smoke particles (larger, slower)
    for (let i = 0; i < 10; i++) {
      const angle = Math.random() * Math.PI * 2;
      this._spawn({
        x, y,
        vx:   Math.cos(angle) * randFloat(20, 70),
        vy:   Math.sin(angle) * randFloat(20, 70) - 40,
        life: randFloat(0.6, 1.2),
        size: randFloat(12, 28),
        color: `rgba(80,80,80,0.6)`,
        type: 'dot',
      });
    }
  }

  /** Nitro boost trail: tiny yellow/orange sparks from car rear. */
  emitNitro(x, y, count = 4) {
    const colors = ['#ffd700','#ff8c00','#ffffff','#ffdd88'];
    for (let i = 0; i < count; i++) {
      this._spawn({
        x: x + randFloat(-6, 6),
        y: y,
        vx:   randFloat(-35, 35),
        vy:   randFloat(60, 160),    // emit downward (towards rear of screen)
        life: randFloat(0.15, 0.35),
        size: randFloat(2, 6),
        color: randItem(colors),
        type: 'spark',
      });
    }
  }

  /** Near-miss sparks: brief horizontal streak. */
  emitNearMiss(x, y, count = 12) {
    const colors = ['#ffffff','#00d4ff','#ffdd88'];
    for (let i = 0; i < count; i++) {
      this._spawn({
        x, y,
        vx:   (Math.random() - 0.5) * 400,
        vy:   (Math.random() - 0.5) * 120,
        life: randFloat(0.1, 0.3),
        size: randFloat(1.5, 4),
        color: randItem(colors),
        type: 'spark',
      });
    }
  }

  /** Floating score text. */
  emitScoreText(x, y, text, color = '#ffd700') {
    this._spawn({
      x, y,
      vx:   0,
      vy:   -70,
      life: 1.0,
      size: 16,
      color,
      type: 'text',
      text: String(text),
    });
  }

  // ── Update / Render ───────────────────────────────────────────

  /** @param {number} dt  Delta time in seconds */
  update(dt) {
    for (let i = this._active.length - 1; i >= 0; i--) {
      const p = this._active[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._active.splice(i, 1);
        continue;
      }
      p.x  += p.vx * dt;
      p.y  += p.vy * dt;
      p.vy += p.gravity * dt;

      // Friction damps velocity slightly
      p.vx *= 0.97;
      if (p.type === 'spark') p.vy *= 0.95;
    }
  }

  /** @param {CanvasRenderingContext2D} ctx */
  render(ctx) {
    ctx.save();
    for (const p of this._active) {
      const progress = 1 - (p.life / p.maxLife);  // 0 → 1 over lifetime
      const alpha    = p.life / p.maxLife;         // fade out

      if (p.type === 'text') {
        ctx.globalAlpha = alpha;
        ctx.font        = `bold ${p.size}px 'Segoe UI', sans-serif`;
        ctx.fillStyle   = p.color;
        ctx.textAlign   = 'center';
        ctx.fillText(p.text, p.x, p.y);
        continue;
      }

      if (p.type === 'spark') {
        // Draw as a short line in the direction of travel
        ctx.globalAlpha  = alpha * 0.9;
        ctx.strokeStyle  = p.color;
        ctx.lineWidth    = p.size * 0.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02);
        ctx.stroke();
        continue;
      }

      // Default: filled circle ('dot')
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle   = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.size * (1 - progress * 0.4)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Remove all active particles. */
  clear() {
    this._active.forEach(p => (p.active = false));
    this._active.length = 0;
  }

  get count() { return this._active.length; }

  // ── Private ───────────────────────────────────────────────────

  _spawn(opts) {
    // Find a free slot in the pool
    const p = this._pool.find(p => !p.active);
    if (!p) return;   // pool full — drop this particle
    p.init(opts);
    this._active.push(p);
  }
}
