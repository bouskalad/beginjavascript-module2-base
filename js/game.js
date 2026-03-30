/**
 * game.js — Game Engine
 *
 * The central game class that ties together all subsystems:
 *   Road, Player, Obstacles, Particles, Audio, UI, Leaderboard
 *
 * State machine:
 *   IDLE → PLAYING → PAUSED → PLAYING → GAME_OVER → IDLE / PLAYING
 *
 * The game loop runs via requestAnimationFrame and is responsible
 * for calling update() + render() on all subsystems each frame.
 */

import { CONFIG }           from './config.js';
import { clamp, formatScore } from './utils.js';
import { InputManager }     from './input.js';
import { AudioManager }     from './audio.js';
import { Road }             from './road.js';
import { ParticleSystem }   from './particles.js';
import { Player }           from './player.js';
import { ObstacleManager }  from './obstacle.js';
import { Leaderboard }      from './leaderboard.js';
import { UIManager }        from './ui.js';
import { drawCarAt, drawCar } from './carRenderer.js';

// ── Game States ───────────────────────────────────────────────
const STATE = Object.freeze({
  IDLE:      'IDLE',
  PLAYING:   'PLAYING',
  PAUSED:    'PAUSED',
  GAME_OVER: 'GAME_OVER',
});

export class Game {

  constructor(canvas) {
    this._canvas = canvas;
    this._ctx    = canvas.getContext('2d');

    // ── Sub-systems ─────────────────────────────────────────
    this._input       = new InputManager();
    this._audio       = new AudioManager();
    this._road        = new Road(canvas);
    this._particles   = new ParticleSystem(400);
    this._obstacles   = new ObstacleManager(this._road);
    this._leaderboard = new Leaderboard();
    this._player      = null;   // created on play()

    // ── Game state ──────────────────────────────────────────
    this._state       = STATE.IDLE;
    this._score       = 0;
    this._roadSpeed   = CONFIG.INITIAL_SPEED;
    this._level       = 1;
    this._levelTimer  = 0;
    this._distance    = 0;
    this._pendingScore = 0;    // score to save (set in game-over)

    // ── Selected car index ───────────────────────────────────
    this._carIndex = 0;

    // ── RAF handle ───────────────────────────────────────────
    this._rafId    = null;
    this._lastTime = 0;

    // ── Screen-shake ─────────────────────────────────────────
    this._shakeTimer    = 0;
    this._shakeIntensity = 0;

    // ── UI ────────────────────────────────────────────────────
    this._ui = new UIManager({
      onPlay:          (idx) => this._startGame(idx),
      onRestart:       ()    => this._restartGame(),
      onResume:        ()    => this._resumeGame(),
      onPause:         ()    => this._pauseGame(),
      onQuit:          ()    => this._quitToMenu(),
      onSaveScore:     (name)=> this._saveScore(name),
      onLeaderboard:   ()    => this._showLeaderboard(),
      onLeaderboardBack:()   => this._hideLeaderboard(),
      onClearScores:   ()    => this._clearScores(),
      onCarSelect:     (idx) => this._previewCar(idx),
    });

    // ── Init ──────────────────────────────────────────────────
    this._resizeCanvas();
    this._drawCarPreviews();

    window.addEventListener('resize', () => {
      this._resizeCanvas();
      if (this._player) this._player.spawn(this._canvas);
    });

    this._ui.showStart();
    this._ui.updateHighScore(this._leaderboard.topScore);

    // Start render loop (renders start screen)
    this._startLoop();
  }

  // ── Public ────────────────────────────────────────────────────

  /** Called by main.js after the first user interaction. */
  unlockAudio() {
    this._audio.unlock();
  }

  // ── Game State Transitions ────────────────────────────────────

  _startGame(carIndex) {
    this._audio.unlock();
    this._audio.playClick();

    this._carIndex   = carIndex;
    const carConfig  = CONFIG.CARS[carIndex];

    // Reset all sub-systems
    this._road.reset();
    this._obstacles.reset();
    this._particles.clear();

    this._score          = 0;
    this._roadSpeed      = CONFIG.INITIAL_SPEED;
    this._level          = 1;
    this._levelTimer     = 0;
    this._distance       = 0;
    this._shakeTimer     = 0;
    this._wasNitroActive = false;

    // Create player
    this._player = new Player(carConfig, this._road);
    this._player.spawn(this._canvas);

    this._state = STATE.PLAYING;
    this._ui.showHUD(InputManager.isTouchDevice());
    this._ui.updateHighScore(this._leaderboard.topScore);
  }

  _restartGame() {
    this._ui.hideGameOver();
    this._startGame(this._carIndex);
  }

  _pauseGame() {
    if (this._state !== STATE.PLAYING) return;
    this._state = STATE.PAUSED;
    this._audio.stopEngine();
    this._ui.showPause();
  }

  _resumeGame() {
    if (this._state !== STATE.PAUSED) return;
    this._state = STATE.PLAYING;
    this._ui.hidePause();
    this._lastTime = performance.now();  // prevent huge dt spike on resume
  }

  _quitToMenu() {
    this._state = STATE.IDLE;
    this._audio.stopEngine();
    this._ui.hidePause();
    this._ui.hideGameOver();
    this._ui.showStart();
    this._ui.updateHighScore(this._leaderboard.topScore);
    this._player = null;
    this._particles.clear();
  }

  _gameOver() {
    this._state = STATE.GAME_OVER;
    this._audio.stopEngine();
    this._audio.playCrash();

    // Violent screen shake
    this._triggerShake(0.5, 18);

    this._pendingScore = this._score;

    const isNew = this._leaderboard.isBest(this._score);
    this._ui.showGameOver(
      this._score,
      this._leaderboard.topScore,
      isNew
    );

    if (isNew) this._audio.playJingle();
  }

  _saveScore(name) {
    if (this._pendingScore <= 0) return;
    const carName = CONFIG.CARS[this._carIndex]?.name ?? '?';
    this._leaderboard.addScore(name, this._pendingScore, carName);
    this._pendingScore = 0;
    this._ui.updateHighScore(this._leaderboard.topScore);
  }

  _showLeaderboard() {
    this._audio.playClick();
    this._ui.showLeaderboard(this._leaderboard);
  }

  _hideLeaderboard() {
    this._audio.playClick();
    this._ui.hideLeaderboard();
  }

  _clearScores() {
    this._leaderboard.clear();
    this._ui.showLeaderboard(this._leaderboard);
  }

  _previewCar(idx) {
    this._audio.playClick();
  }

  // ── Game Loop ─────────────────────────────────────────────────

  _startLoop() {
    const loop = (now) => {
      this._rafId = requestAnimationFrame(loop);
      const rawDt = (now - this._lastTime) / 1000;
      this._lastTime = now;
      // Clamp dt to prevent spiral of death after tab switch
      const dt = Math.min(rawDt, CONFIG.MAX_DELTA / 1000);

      this._update(dt);
      this._render();
    };
    this._rafId = requestAnimationFrame((now) => {
      this._lastTime = now;
      loop(now);
    });
  }

  // ── Update ────────────────────────────────────────────────────

  _update(dt) {
    if (this._state !== STATE.PLAYING) return;

    this._input.update();

    // ── Pause input ─────────────────────────────────────────
    if (this._input.state.pause) {
      this._pauseGame();
      return;
    }

    // ── Difficulty / speed ramp ──────────────────────────────
    this._roadSpeed = Math.min(
      CONFIG.MAX_SPEED,
      this._roadSpeed + CONFIG.SPEED_RAMP_RATE * dt
    );

    this._levelTimer += dt * 1000;
    if (this._levelTimer >= CONFIG.LEVEL_UP_INTERVAL) {
      this._levelTimer -= CONFIG.LEVEL_UP_INTERVAL;
      this._level++;
      this._roadSpeed = Math.min(CONFIG.MAX_SPEED, this._roadSpeed + CONFIG.LEVEL_SPEED_BUMP);
      this._obstacles.onLevelUp(this._level);
    }

    // ── Player update ────────────────────────────────────────
    const nitroMult = this._player.update(
      this._input.state, dt, this._roadSpeed, this._canvas
    );
    const effectiveSpeed = this._roadSpeed * nitroMult;

    // Track nitro activation (only fire the whoosh once per activation)
    const nitroJustActivated = this._player.isNitroActive && !this._wasNitroActive;
    this._wasNitroActive = this._player.isNitroActive;

    if (this._player.isNitroActive) {
      this._audio.startEngine(effectiveSpeed * 1.3);
      this._particles.emitNitro(this._player.x, this._player.y + this._player.h / 2 + 5, 5);
      if (nitroJustActivated) this._audio.playNitro();
    } else {
      this._audio.startEngine(effectiveSpeed);
    }

    // ── Road scroll ──────────────────────────────────────────
    this._road.update(dt, effectiveSpeed);

    // ── Distance & Score ────────────────────────────────────
    const distThisFrame = effectiveSpeed * dt;
    this._distance += distThisFrame;
    this._score    += distThisFrame * CONFIG.SCORE_PER_PIXEL *
                      (1 + this._level * CONFIG.SCORE_SPEED_FACTOR);

    // ── Obstacles ────────────────────────────────────────────
    const { collision, nearMiss } = this._obstacles.update(
      dt, effectiveSpeed, this._player, this._canvas
    );

    if (collision) {
      this._handleCollision();
      return;
    }

    if (nearMiss) {
      this._handleNearMiss(nearMiss);
    }

    // ── Particles ────────────────────────────────────────────
    this._particles.update(dt);

    // ── UI updates ───────────────────────────────────────────
    this._ui.updateScore(this._score);
    this._ui.updateSpeed(effectiveSpeed);
    this._ui.updateNitro(this._player.nitroFraction);
    this._ui.setNitroActive(this._player.isNitroActive);

    // ── Screen shake decay ───────────────────────────────────
    if (this._shakeTimer > 0) this._shakeTimer -= dt;
  }

  _handleCollision() {
    const px = this._player.x;
    const py = this._player.y;

    this._particles.emitCrash(px, py, CONFIG.CRASH_PARTICLE_COUNT);
    this._player.flash(0.4);
    this._triggerShake(0.5, 16);

    // Brief invincibility frame then game over
    setTimeout(() => {
      if (this._state === STATE.PLAYING) this._gameOver();
    }, 300);

    // Freeze player in place during shake
    this._state = STATE.GAME_OVER;
  }

  _handleNearMiss(obs) {
    this._score += CONFIG.NEAR_MISS_BONUS;
    this._audio.playNearMiss();
    this._particles.emitNearMiss(this._player.x, this._player.y, CONFIG.SPARK_PARTICLE_COUNT);
    this._particles.emitScoreText(this._player.x, this._player.y - 60, `+${CONFIG.NEAR_MISS_BONUS}`, '#00d4ff');
    this._triggerShake(0.12, 4);
  }

  _triggerShake(duration, intensity) {
    this._shakeTimer     = Math.max(this._shakeTimer, duration);
    this._shakeIntensity = intensity;
  }

  // ── Render ────────────────────────────────────────────────────

  _render() {
    const ctx = this._ctx;
    const W   = this._canvas.width;
    const H   = this._canvas.height;

    ctx.clearRect(0, 0, W, H);

    // ── Screen shake transform ───────────────────────────────
    if (this._shakeTimer > 0) {
      const intensity = this._shakeIntensity * (this._shakeTimer / 0.5);
      const sx = (Math.random() - 0.5) * intensity;
      const sy = (Math.random() - 0.5) * intensity;
      ctx.save();
      ctx.translate(sx, sy);
    }

    // ── Road & environment ───────────────────────────────────
    this._road.render(ctx);

    if (this._state === STATE.PLAYING || this._state === STATE.GAME_OVER ||
        this._state === STATE.PAUSED) {
      // ── Obstacles ─────────────────────────────────────────
      this._obstacles.render(ctx);

      // ── Player ────────────────────────────────────────────
      if (this._player) this._player.render(ctx);

      // ── Particles ─────────────────────────────────────────
      this._particles.render(ctx);

      // ── Speed lines overlay (high speed effect) ───────────
      if (this._roadSpeed > 450) {
        this._drawSpeedLines(ctx, W, H);
      }
    }

    // Restore shake transform
    if (this._shakeTimer > 0) ctx.restore();
  }

  /** Radial speed lines at the edges of the viewport for velocity feel. */
  _drawSpeedLines(ctx, W, H) {
    const alpha = Math.min(0.18, (this._roadSpeed - 450) / 2000);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth   = 1;

    const centerX = W / 2;
    const centerY = H / 2;
    const lineCount = 20;

    for (let i = 0; i < lineCount; i++) {
      const angle  = (i / lineCount) * Math.PI * 2;
      const r1 = Math.min(W, H) * 0.38;
      const r2 = Math.min(W, H) * 0.55;
      ctx.beginPath();
      ctx.moveTo(centerX + Math.cos(angle) * r1, centerY + Math.sin(angle) * r1);
      ctx.lineTo(centerX + Math.cos(angle) * r2, centerY + Math.sin(angle) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ── Canvas Sizing ─────────────────────────────────────────────

  _resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w   = this._canvas.clientWidth;
    const h   = this._canvas.clientHeight;

    this._canvas.width  = w * dpr;
    this._canvas.height = h * dpr;

    // Scale context so CSS pixels match canvas pixels (HiDPI support)
    this._ctx.scale(dpr, dpr);
  }

  // ── Car Preview (start screen) ────────────────────────────────

  _drawCarPreviews() {
    document.querySelectorAll('.car-preview[data-car-index]').forEach(previewCanvas => {
      const idx  = parseInt(previewCanvas.dataset.carIndex, 10);
      const cfg  = CONFIG.CARS[idx];
      if (!cfg) return;

      const pCtx = previewCanvas.getContext('2d');
      const pw   = previewCanvas.width;
      const ph   = previewCanvas.height;

      pCtx.clearRect(0, 0, pw, ph);
      pCtx.save();
      pCtx.translate(pw / 2, ph / 2);
      drawCar(pCtx, pw * 0.65, ph * 0.75, cfg, {});
      pCtx.restore();
    });
  }
}
