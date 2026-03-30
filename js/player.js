/**
 * player.js — Player Car
 *
 * Handles:
 *   - Physics: acceleration, deceleration, lateral movement
 *   - Nitro boost state machine
 *   - Boundary clamping within road
 *   - Visual state (flash on damage, nitro flame)
 */

import { CONFIG } from './config.js';
import { clamp }  from './utils.js';
import { drawCarAt } from './carRenderer.js';

export class Player {

  /**
   * @param {object} carConfig  One of CONFIG.CARS
   * @param {Road}   road       Reference to the Road instance
   */
  constructor(carConfig, road) {
    this._cfg   = carConfig;
    this._road  = road;

    // Position (centre of car)
    this.x = 0;
    this.y = 0;

    // Lateral velocity (for smooth movement with inertia)
    this._vx = 0;

    // Forward speed contribution (player can brake/accelerate
    // relative to the base road speed — stored as a fractional multiplier)
    this._speedMult = 1.0;

    // Nitro state
    this.nitro        = CONFIG.NITRO_MAX;
    this._nitroActive = false;

    // Damage flash
    this._flashTimer = 0;   // seconds remaining

    // Bounding box (updated each frame)
    this.w = CONFIG.PLAYER_W;
    this.h = CONFIG.PLAYER_H;
  }

  // ── Public Getters ────────────────────────────────────────────

  /** AABB in canvas space with top-left origin. */
  get rect() {
    return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
  }

  get isNitroActive() { return this._nitroActive; }

  /** 0–1 fraction of nitro remaining. */
  get nitroFraction() { return this.nitro / CONFIG.NITRO_MAX; }

  // ── Lifecycle ─────────────────────────────────────────────────

  /**
   * Initialise position on the road.
   * @param {HTMLCanvasElement} canvas
   */
  spawn(canvas) {
    const { x: rx, width: rw } = this._road.getRoadBounds();
    this.x = rx + rw / 2;
    this.y = canvas.height - CONFIG.PLAYER_BOTTOM_OFFSET;
    this._vx         = 0;
    this._speedMult  = 1.0;
    this.nitro       = CONFIG.NITRO_MAX;
    this._nitroActive = false;
    this._flashTimer  = 0;
  }

  /**
   * Update player state.
   *
   * @param {object} input  InputManager.state
   * @param {number} dt     Delta time (seconds)
   * @param {number} roadSpeed  Current road speed (px/sec)
   * @param {HTMLCanvasElement} canvas
   * @returns {number}  Effective road speed multiplier (1 or nitro boost)
   */
  update(input, dt, roadSpeed, canvas) {
    const cfg = this._cfg;

    // ── Lateral movement ──────────────────────────────────────
    const lateralSpeed  = CONFIG.PLAYER_LATERAL_BASE * cfg.handlingMod;
    let targetVx = 0;
    if (input.left)  targetVx -= lateralSpeed;
    if (input.right) targetVx += lateralSpeed;

    // Smooth acceleration / deceleration (lerp towards target)
    const responsiveness = cfg.handlingMod * 8;
    this._vx = this._vx + (targetVx - this._vx) * Math.min(1, dt * responsiveness);

    this.x += this._vx * dt;

    // ── Y position: slight fore/aft adjustment ────────────────
    const baseY  = canvas.height - CONFIG.PLAYER_BOTTOM_OFFSET;
    const yRange = CONFIG.PLAYER_BOTTOM_OFFSET * 0.4;
    let targetY  = baseY;
    if (input.up)   targetY = baseY - yRange;
    if (input.down) targetY = baseY + yRange * 0.5;
    this.y += (targetY - this.y) * Math.min(1, dt * 6);

    // ── Clamp to road ─────────────────────────────────────────
    const { x: rx, width: rw } = this._road.getRoadBounds();
    this.x = clamp(this.x, rx + this.w / 2 + 4, rx + rw - this.w / 2 - 4);

    // ── Nitro ─────────────────────────────────────────────────
    const drainRate    = CONFIG.NITRO_DRAIN_RATE    / cfg.nitroMod;
    const rechargeRate = CONFIG.NITRO_RECHARGE_RATE * cfg.nitroMod;

    if (input.nitro && this.nitro > 0) {
      this._nitroActive = true;
      this.nitro = Math.max(0, this.nitro - drainRate * dt);
    } else {
      if (this.nitro <= 0) this._nitroActive = false;
      this._nitroActive = this._nitroActive && input.nitro;
      this.nitro = Math.min(CONFIG.NITRO_MAX, this.nitro + rechargeRate * dt);
    }

    // ── Damage flash countdown ────────────────────────────────
    if (this._flashTimer > 0) this._flashTimer -= dt;

    // Return the effective speed multiplier for the game engine
    return this._nitroActive ? CONFIG.NITRO_SPEED_MULT * cfg.nitroMod : 1.0;
  }

  /** Trigger the damage flash effect. */
  flash(duration = 0.25) {
    this._flashTimer = duration;
  }

  /**
   * Render the player car.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    drawCarAt(ctx, this.x, this.y, this.w, this.h, this._cfg, {
      nitro: this._nitroActive,
      flash: this._flashTimer > 0,
    });
  }
}
