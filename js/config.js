/**
 * config.js — Central Game Configuration
 *
 * All tunable constants live here. Change values here to adjust
 * difficulty, visuals, or feel without hunting through game logic.
 */

export const CONFIG = {

  // ── Canvas / Rendering ──────────────────────────────────────
  TARGET_FPS:          60,
  MAX_DELTA:           50,      // clamp deltaTime to avoid spiral of death (ms)

  // ── Road Layout ─────────────────────────────────────────────
  ROAD_WIDTH_RATIO:    0.60,    // road width as fraction of canvas width (capped below)
  ROAD_WIDTH_MAX:      420,     // maximum road width in pixels
  ROAD_WIDTH_MIN:      220,     // minimum road width in pixels
  NUM_LANES:           3,
  STRIPE_HEIGHT:       40,      // dashed lane marking height (px)
  STRIPE_GAP:          35,      // gap between dashes
  SHOULDER_WIDTH:      18,      // paved shoulder outside edge lines

  // ── Scenery ─────────────────────────────────────────────────
  NUM_SCENERY_COLS:    2,       // columns of trees/bushes on each side
  SCENERY_SPACING:     140,     // vertical spacing between scenery items

  // ── Speed / Difficulty ──────────────────────────────────────
  INITIAL_SPEED:       200,     // road scroll px/sec at game start
  MAX_SPEED:           900,     // absolute cap
  SPEED_RAMP_RATE:     8,       // px/sec added every second (continuous ramp)
  LEVEL_UP_INTERVAL:   6000,    // ms between discrete difficulty bumps
  LEVEL_SPEED_BUMP:    20,      // extra px/sec per level

  // ── Player Car ──────────────────────────────────────────────
  PLAYER_W:            38,
  PLAYER_H:            68,
  PLAYER_BOTTOM_OFFSET:110,     // y distance from bottom of canvas
  PLAYER_LATERAL_BASE: 300,     // base lateral movement speed (px/sec)

  // ── Obstacle System ─────────────────────────────────────────
  OBSTACLE_W:          40,
  OBSTACLE_H:          70,
  MIN_SPAWN_INTERVAL:  500,     // shortest spawn gap in ms
  MAX_SPAWN_INTERVAL:  1800,    // longest spawn gap in ms
  SPAWN_INTERVAL_DECAY:0.975,   // multiply interval by this on each level-up
  OBSTACLE_SPEED_MIN:  0.25,    // obstacle speed as fraction of road speed (min)
  OBSTACLE_SPEED_MAX:  0.65,    // obstacle speed as fraction of road speed (max)
  NEAR_MISS_DIST:      65,      // px — triggers near-miss bonus
  NEAR_MISS_BONUS:     75,

  // ── Scoring ─────────────────────────────────────────────────
  SCORE_PER_PIXEL:     0.008,   // score per pixel of road scrolled
  SCORE_SPEED_FACTOR:  0.3,     // extra score multiplier based on speed level

  // ── Nitro ────────────────────────────────────────────────────
  NITRO_MAX:           100,
  NITRO_DRAIN_RATE:    28,      // units drained per second while active
  NITRO_RECHARGE_RATE: 16,      // units recharged per second when inactive
  NITRO_SPEED_MULT:    1.65,    // speed multiplier when nitro is active

  // ── Particles ────────────────────────────────────────────────
  CRASH_PARTICLE_COUNT:  40,
  NITRO_PARTICLE_COUNT:  4,
  SPARK_PARTICLE_COUNT:  12,    // near-miss sparks

  // ── Colors (canvas drawing) ──────────────────────────────────
  COLORS: {
    sky:         '#0f0e17',
    horizonGlow: '#1a0a2e',
    grass:       '#0d3320',
    grassDark:   '#0a2518',
    road:        '#1c1c2a',
    roadEdge:    '#ffffff',
    laneMark:    'rgba(255,255,255,0.45)',
    shoulder:    '#252535',
    gridLine:    'rgba(255,255,255,0.03)',
  },

  // ── Car Definitions ─────────────────────────────────────────
  CARS: [
    {
      id:          0,
      name:        'HAWK',
      description: 'Balanced all-rounder',
      color:       '#00d4ff',
      accent:      '#005577',
      windowColor: '#80eeff',
      // Gameplay modifiers (all relative to base values above)
      speedMod:    1.0,          // multiplier on game speed contribution
      handlingMod: 1.0,          // multiplier on lateral speed
      nitroMod:    1.0,          // multiplier on nitro drain/recharge rates
    },
    {
      id:          1,
      name:        'VIPER',
      description: 'Speed demon',
      color:       '#ff3366',
      accent:      '#660022',
      windowColor: '#ffaacc',
      speedMod:    1.25,
      handlingMod: 0.75,
      nitroMod:    0.80,
    },
    {
      id:          2,
      name:        'TITAN',
      description: 'Nitro specialist',
      color:       '#ffd700',
      accent:      '#664400',
      windowColor: '#fff4aa',
      speedMod:    0.80,
      handlingMod: 1.25,
      nitroMod:    1.50,
    },
  ],

  // ── Obstacle Car Color Palette ───────────────────────────────
  OBSTACLE_COLORS: [
    { color: '#e74c3c', accent: '#7d1111', window: '#ffaaaa' },
    { color: '#2ecc71', accent: '#0e5c30', window: '#aaffcc' },
    { color: '#9b59b6', accent: '#3d1155', window: '#ddaaff' },
    { color: '#f39c12', accent: '#6b3c00', window: '#ffe0aa' },
    { color: '#1abc9c', accent: '#0a5040', window: '#aaffee' },
    { color: '#e67e22', accent: '#6b2d00', window: '#ffd0aa' },
    { color: '#16a085', accent: '#0a3d33', window: '#aaeedd' },
  ],

};
