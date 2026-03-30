/**
 * obstacle.js — Obstacle Manager
 *
 * Spawns, updates, and renders oncoming traffic (obstacle cars).
 *
 * Obstacles are pooled to avoid GC churn.  Each obstacle is a car
 * that travels at a fraction of the current road speed.
 *
 * Also detects near-misses so the game can award bonus points.
 */

import { CONFIG }      from './config.js';
import { randFloat, randInt, randItem, rectOverlap, rectCenterDist } from './utils.js';
import { drawCarAt }   from './carRenderer.js';

// ── Obstacle Pool Item ────────────────────────────────────────

class Obstacle {
  constructor() { this.active = false; }

  init({ x, y, speedFraction, colorConfig }) {
    this.x             = x;
    this.y             = y;
    this.w             = CONFIG.OBSTACLE_W;
    this.h             = CONFIG.OBSTACLE_H;
    this.speedFraction = speedFraction; // moves at this fraction of road speed
    this.colorConfig   = colorConfig;
    this.active        = true;
    this._nearMissed   = false;         // has this obstacle triggered a near-miss?
  }

  get rect() {
    return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
  }
}

// ── ObstacleManager ───────────────────────────────────────────

export class ObstacleManager {

  /**
   * @param {Road} road  Reference to the Road instance
   */
  constructor(road) {
    this._road    = road;
    this._pool    = Array.from({ length: 60 }, () => new Obstacle());
    this._active  = [];
    this._timer   = 0;    // time until next spawn (seconds)
    this._level   = 1;
    this._spawnInterval = 1.2;  // seconds between spawns (decreases with level)
  }

  // ── Public API ─────────────────────────────────────────────

  /** Reset everything for a new game. */
  reset() {
    this._active.forEach(o => (o.active = false));
    this._active.length = 0;
    this._timer = 0.5;
    this._level = 1;
    this._spawnInterval = 1.2;
  }

  /** Call on each level-up to increase spawn rate. */
  onLevelUp(level) {
    this._level = level;
    this._spawnInterval = Math.max(
      CONFIG.MIN_SPAWN_INTERVAL / 1000,
      this._spawnInterval * CONFIG.SPAWN_INTERVAL_DECAY
    );
  }

  /**
   * Update all obstacles.
   *
   * @param {number} dt         Delta time (seconds)
   * @param {number} roadSpeed  Current road speed (px/sec)
   * @param {Player} player     For collision + near-miss checks
   * @param {HTMLCanvasElement} canvas
   *
   * @returns {{ collision: boolean, nearMiss: Obstacle|null }}
   */
  update(dt, roadSpeed, player, canvas) {
    this._timer -= dt;
    if (this._timer <= 0) {
      this._spawn(roadSpeed, canvas);
      this._timer = this._spawnInterval * (0.75 + Math.random() * 0.5);
    }

    let collision = false;
    let nearMiss  = null;
    const playerRect = player.rect;

    for (let i = this._active.length - 1; i >= 0; i--) {
      const obs = this._active[i];

      // Obstacles also move down (toward player) at their fraction of road speed
      obs.y += roadSpeed * obs.speedFraction * dt;

      // Remove if off screen bottom
      if (obs.y - obs.h / 2 > canvas.height + 20) {
        obs.active = false;
        this._active.splice(i, 1);
        continue;
      }

      // ── Collision detection ─────────────────────────────
      if (rectOverlap(obs.rect, playerRect)) {
        collision = true;
      }

      // ── Near-miss detection ─────────────────────────────
      if (!obs._nearMissed) {
        const dist = rectCenterDist(obs.rect, playerRect);
        // Must be close horizontally but the obstacle must have just passed
        const justPassed = obs.y - obs.h / 2 > player.y - player.h / 2 - 10;
        if (dist < CONFIG.NEAR_MISS_DIST && !rectOverlap(obs.rect, playerRect) && justPassed) {
          obs._nearMissed = true;
          nearMiss = obs;
        }
      }
    }

    return { collision, nearMiss };
  }

  /**
   * Render all obstacles.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    for (const obs of this._active) {
      drawCarAt(ctx, obs.x, obs.y, obs.w, obs.h, obs.colorConfig, {});
    }
  }

  /** Returns all active obstacles (for external access if needed). */
  getAll() { return this._active; }

  // ── Private ────────────────────────────────────────────────

  _spawn(roadSpeed, canvas) {
    const obs = this._pool.find(o => !o.active);
    if (!obs) return;   // pool exhausted

    const { x: rx, width: rw } = this._road.getRoadBounds();
    const laneW   = rw / CONFIG.NUM_LANES;

    // Pick a random lane
    const lane    = randInt(0, CONFIG.NUM_LANES - 1);
    const x       = rx + lane * laneW + laneW / 2;
    const y       = -CONFIG.OBSTACLE_H / 2 - 10;   // just above viewport

    // Speed: slower obstacles feel like they're actually being passed
    const speedFraction = randFloat(
      CONFIG.OBSTACLE_SPEED_MIN,
      CONFIG.OBSTACLE_SPEED_MAX
    );

    // Avoid spawning directly on top of another obstacle in the same lane
    const tooClose = this._active.some(o => Math.abs(o.x - x) < laneW * 0.8 && o.y < 120);
    if (tooClose) return;

    obs.init({
      x,
      y,
      speedFraction,
      colorConfig: randItem(CONFIG.OBSTACLE_COLORS),
    });

    this._active.push(obs);
  }
}
