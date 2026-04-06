/**
 * road.js — Road & Environment Renderer
 *
 * Draws the scrolling road, lane markings, roadside grass, and
 * simple procedural scenery (trees / bushes).
 *
 * The road scrolls vertically to create the illusion of forward
 * movement.  All objects on the road use the same scroll offset.
 */

import { CONFIG } from './config.js';
import { randFloat, randInt } from './utils.js';

// ── Scenery item types ────────────────────────────────────────

const SCENERY_TYPES = [
  // Trees
  { draw: drawTree,  w: 28, h: 36 },
  { draw: drawTree,  w: 22, h: 28 },
  // Bushes
  { draw: drawBush,  w: 24, h: 16 },
  { draw: drawBush,  w: 18, h: 12 },
];

// ── Road class ────────────────────────────────────────────────

export class Road {

  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this._canvas  = canvas;
    this._scroll  = 0;     // current vertical scroll offset in px
    this._scenery = [];    // pre-generated scenery items

    this._generateScenery();
  }

  // ── Public API ─────────────────────────────────────────────

  /**
   * Advance the scroll position.
   * @param {number} dt     Delta time (seconds)
   * @param {number} speed  Road speed (px/sec)
   */
  update(dt, speed) {
    this._scroll = (this._scroll + speed * dt) % this._getTileHeight();
  }

  /**
   * Draw everything: sky, grass, road, markings, scenery.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const { width: W, height: H } = this._canvas;
    const { x: rx, width: rw }    = this._getRoadBounds(W);
    const C = CONFIG.COLORS;

    // ── Sky / background gradient ──────────────────────────
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0,    C.sky);
    skyGrad.addColorStop(0.55, C.horizonGlow);
    skyGrad.addColorStop(1,    C.sky);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // ── Grass (sides) ──────────────────────────────────────
    this._drawGrass(ctx, W, H, rx, rw);

    // ── Road surface ───────────────────────────────────────
    ctx.fillStyle = C.road;
    ctx.fillRect(rx, 0, rw, H);

    // Subtle road texture (horizontal scan lines)
    ctx.fillStyle = 'rgba(255,255,255,0.012)';
    for (let y = 0; y < H; y += 4) ctx.fillRect(rx, y, rw, 1);

    // ── Shoulder ───────────────────────────────────────────
    const sw = CONFIG.SHOULDER_WIDTH;
    ctx.fillStyle = C.shoulder;
    ctx.fillRect(rx - sw, 0, sw, H);
    ctx.fillRect(rx + rw, 0, sw, H);

    // ── Road edge lines ────────────────────────────────────
    ctx.fillStyle = C.roadEdge;
    ctx.fillRect(rx - 3, 0, 3, H);
    ctx.fillRect(rx + rw, 0, 3, H);

    // ── Lane markings ──────────────────────────────────────
    this._drawLaneMarkings(ctx, rx, rw, H);

    // ── Scenery ────────────────────────────────────────────
    this._drawScenery(ctx, W, H, rx, rw);

    // ── Road vignette (darkens edges for depth) ────────────
    const vigGrad = ctx.createLinearGradient(rx, 0, rx + rw, 0);
    vigGrad.addColorStop(0,   'rgba(0,0,0,0.25)');
    vigGrad.addColorStop(0.1, 'rgba(0,0,0,0)');
    vigGrad.addColorStop(0.9, 'rgba(0,0,0,0)');
    vigGrad.addColorStop(1,   'rgba(0,0,0,0.25)');
    ctx.fillStyle = vigGrad;
    ctx.fillRect(rx, 0, rw, H);
  }

  /**
   * Returns the absolute road bounds for this canvas width.
   * @returns {{ x: number, width: number }}
   */
  getRoadBounds() {
    return this._getRoadBounds(this._canvas.width);
  }

  /** X coordinate of the centre of the road. */
  get centerX() {
    const { x, width } = this._getRoadBounds(this._canvas.width);
    return x + width / 2;
  }

  /** Reset scroll (used on game restart). */
  reset() {
    this._scroll = 0;
    this._generateScenery();
  }

  // ── Private ───────────────────────────────────────────────

  _getRoadBounds(canvasWidth) {
    const rw = Math.min(
      CONFIG.ROAD_WIDTH_MAX,
      Math.max(CONFIG.ROAD_WIDTH_MIN, canvasWidth * CONFIG.ROAD_WIDTH_RATIO)
    );
    return { x: (canvasWidth - rw) / 2, width: rw };
  }

  _getTileHeight() {
    return (CONFIG.STRIPE_HEIGHT + CONFIG.STRIPE_GAP) * CONFIG.NUM_LANES;
  }

  _drawGrass(ctx, W, H, rx, rw) {
    const C = CONFIG.COLORS;

    // Base grass colour
    ctx.fillStyle = C.grass;
    ctx.fillRect(0, 0, rx, H);
    ctx.fillRect(rx + rw, 0, W - (rx + rw), H);

    // Alternating darker strips for a mowed lawn effect
    const stripH = 60;
    const offset = this._scroll % (stripH * 2);
    for (let y = -stripH + offset; y < H + stripH; y += stripH * 2) {
      ctx.fillStyle = C.grassDark;
      ctx.fillRect(0, y, rx, stripH);
      ctx.fillRect(rx + rw, y, W - (rx + rw), stripH);
    }
  }

  _drawLaneMarkings(ctx, rx, rw, H) {
    const laneW   = rw / CONFIG.NUM_LANES;
    const dashH   = CONFIG.STRIPE_HEIGHT;
    const dashGap = CONFIG.STRIPE_GAP;
    const cycle   = dashH + dashGap;

    ctx.fillStyle = CONFIG.COLORS.laneMark;

    // Inner lane dividers only (not road edges)
    for (let lane = 1; lane < CONFIG.NUM_LANES; lane++) {
      const x    = rx + lane * laneW - 1.5;
      const yOff = this._scroll % cycle;

      for (let y = -dashH + yOff; y < H + dashH; y += cycle) {
        ctx.fillRect(x, y, 3, dashH);
      }
    }

    // Centre lane deco stripe (very subtle)
    const cx = rx + rw / 2 - 0.5;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(cx, 0, 1, H);
  }

  // ── Scenery generation & drawing ──────────────────────────

  _generateScenery() {
    this._scenery = [];
    const tileH = this._getTileHeight();
    const numTiles = 10;   // enough to fill any tall screen with overlap

    for (let tile = 0; tile < numTiles; tile++) {
      for (let col = 0; col < 3; col++) {
        this._scenery.push({
          tile,
          col,
          // Random offset within the tile
          yFrac: Math.random(),
          // 0 = left side, 1 = right side
          side: Math.random() < 0.5 ? 0 : 1,
          // Depth offset on the same side (for staggered columns)
          depthCol: randInt(0, 1),
          type: SCENERY_TYPES[randInt(0, SCENERY_TYPES.length - 1)],
          // Random horizontal nudge
          xNudge: randFloat(-20, 20),
        });
      }
    }
  }

  _drawScenery(ctx, W, H, rx, rw) {
    const tileH    = this._getTileHeight();
    const scroll   = this._scroll;
    const sw       = CONFIG.SHOULDER_WIDTH;

    this._scenery.forEach(item => {
      // World Y position of this item, accounting for scroll
      const worldY = item.tile * tileH + item.yFrac * tileH;
      const screenY = (worldY - scroll % (tileH * 10) + tileH * 10) % (tileH * 10);
      if (screenY < -60 || screenY > H + 60) return;

      // Horizontal position: depth columns create a layered look
      const margin  = 14 + item.depthCol * 22 + sw;
      const xLeft   = rx - margin - item.type.w / 2 + item.xNudge;
      const xRight  = rx + rw + margin + item.type.w / 2 + item.xNudge;
      const x = item.side === 0 ? xLeft : xRight;

      // Only draw if actually in canvas bounds
      if (x < -40 || x > W + 40) return;

      ctx.save();
      ctx.translate(x, screenY);
      item.type.draw(ctx, item.type.w, item.type.h);
      ctx.restore();
    });
  }
}

// ── Scenery Draw Functions ─────────────────────────────────────

function drawTree(ctx, w, h) {
  // Trunk
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(-w * 0.12, 0, w * 0.24, h * 0.45);

  // Canopy (three stacked circles for a pine/tree silhouette)
  const layers = [
    { r: w * 0.5,   y: -h * 0.25 },
    { r: w * 0.38,  y: -h * 0.50 },
    { r: w * 0.22,  y: -h * 0.70 },
  ];

  layers.forEach(({ r, y }, i) => {
    ctx.fillStyle = i === 0 ? '#1a5c2a' : (i === 1 ? '#1f7032' : '#24883c');
    ctx.beginPath();
    ctx.arc(0, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Highlight
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath();
  ctx.arc(-w * 0.15, -h * 0.55, w * 0.12, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, w, h) {
  // Cluster of overlapping circles
  const circles = [
    { rx: 0,        ry: 0,        r: w * 0.45 },
    { rx: -w * 0.3, ry: h * 0.1,  r: w * 0.32 },
    { rx:  w * 0.3, ry: h * 0.1,  r: w * 0.30 },
    { rx: -w * 0.15,ry: -h * 0.15,r: w * 0.25 },
  ];

  circles.forEach(({ rx, ry, r }, i) => {
    ctx.fillStyle = i % 2 === 0 ? '#1e6b30' : '#197528';
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.fill();
  });
}
