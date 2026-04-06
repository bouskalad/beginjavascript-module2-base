/**
 * ui.js — UI Manager
 *
 * Controls which screens are visible and wires up all button
 * click handlers.  The UI layer communicates with the game
 * through callbacks rather than direct coupling.
 */

import { formatScore } from './utils.js';

export class UIManager {

  /**
   * @param {object} callbacks
   *   onPlay(carIndex)   — Start game with selected car
   *   onRestart()        — Restart after game over
   *   onResume()         — Resume from pause
   *   onQuit()           — Quit to main menu
   *   onSaveScore(name)  — Save score from game-over screen
   */
  constructor(callbacks) {
    this._cb         = callbacks;
    this._selectedCar = 0;

    this._screens = {
      start:      document.getElementById('startScreen'),
      hud:        document.getElementById('hud'),
      pause:      document.getElementById('pauseScreen'),
      gameOver:   document.getElementById('gameOverScreen'),
      leaderboard:document.getElementById('leaderboardScreen'),
    };

    this._els = {
      hudScore:       document.getElementById('hudScore'),
      hudSpeed:       document.getElementById('hudSpeed'),
      hudHighScore:   document.getElementById('hudHighScore'),
      nitroBar:       document.getElementById('nitroBar'),
      finalScore:     document.getElementById('finalScore'),
      bestScore:      document.getElementById('bestScore'),
      newHighScore:   document.getElementById('newHighScore'),
      playerName:     document.getElementById('playerName'),
    };

    this._bindButtons();
    this._bindCarSelection();
  }

  // ── Screen Control ──────────────────────────────────────────

  /** Show the start screen, hide everything else. */
  showStart() {
    this._showOnly('start');
    document.getElementById('touchControls')?.classList.add('hidden');
  }

  /** Show HUD (and touch controls if mobile). */
  showHUD(isMobile) {
    this._showOnly('hud');
    if (isMobile) {
      document.getElementById('touchControls')?.classList.remove('hidden');
    }
  }

  showPause() {
    this._screens.pause.classList.remove('hidden');
    this._screens.pause.classList.add('active');
  }

  hidePause() {
    this._screens.pause.classList.add('hidden');
    this._screens.pause.classList.remove('active');
  }

  /**
   * Show game over screen.
   * @param {number} score      Final score
   * @param {number} bestScore  All-time best score
   * @param {boolean} isNewBest Whether this is a new high score
   */
  showGameOver(score, bestScore, isNewBest) {
    document.getElementById('touchControls')?.classList.add('hidden');
    this._screens.gameOver.classList.remove('hidden');
    this._screens.gameOver.classList.add('active');

    this._els.finalScore.textContent = Math.floor(score).toLocaleString();
    this._els.bestScore.textContent  = Math.floor(bestScore).toLocaleString();

    if (isNewBest) {
      this._els.newHighScore.classList.remove('hidden');
    } else {
      this._els.newHighScore.classList.add('hidden');
    }

    // Focus name input for quick entry
    setTimeout(() => this._els.playerName?.focus(), 200);
  }

  hideGameOver() {
    this._screens.gameOver.classList.add('hidden');
    this._screens.gameOver.classList.remove('active');
  }

  showLeaderboard(leaderboard) {
    this._screens.leaderboard.classList.remove('hidden');
    this._screens.leaderboard.classList.add('active');
    leaderboard.renderToDOM();
  }

  hideLeaderboard() {
    this._screens.leaderboard.classList.add('hidden');
    this._screens.leaderboard.classList.remove('active');
  }

  // ── HUD Updates ─────────────────────────────────────────────

  /** @param {number} score */
  updateScore(score) {
    if (this._els.hudScore)
      this._els.hudScore.textContent = Math.floor(score).toLocaleString();
  }

  /** @param {number} speedPxPerSec  Raw road speed in px/sec */
  updateSpeed(speedPxPerSec) {
    // Convert to a "km/h" display value (cosmetic mapping)
    const kmh = Math.round(speedPxPerSec * 0.36);
    if (this._els.hudSpeed)
      this._els.hudSpeed.innerHTML = `${kmh} <small>km/h</small>`;
  }

  /** @param {number} highScore */
  updateHighScore(highScore) {
    if (this._els.hudHighScore)
      this._els.hudHighScore.textContent = Math.floor(highScore).toLocaleString();
  }

  /** @param {number} fraction  0–1 */
  updateNitro(fraction) {
    if (this._els.nitroBar)
      this._els.nitroBar.style.width = `${(fraction * 100).toFixed(1)}%`;
  }

  /** Flash the nitro bar when activated (CSS animation hook). */
  setNitroActive(active) {
    this._els.nitroBar?.classList.toggle('active', active);
  }

  // ── Car Selection Access ─────────────────────────────────────

  get selectedCarIndex() { return this._selectedCar; }

  // ── Private ─────────────────────────────────────────────────

  _showOnly(name) {
    Object.entries(this._screens).forEach(([key, el]) => {
      if (!el) return;
      if (key === name) {
        el.classList.add('active');
        el.classList.remove('hidden');
      } else {
        el.classList.remove('active');
        // Don't add 'hidden' to HUD — it uses pointer-events
        if (key !== 'hud') el.classList.add('hidden');
        else el.classList.remove('active');
      }
    });
  }

  _bindButtons() {
    this._on('playBtn',          () => this._cb.onPlay(this._selectedCar));
    this._on('restartBtn',       () => {
      const name = this._els.playerName?.value || '';
      this._cb.onSaveScore(name);
      this._cb.onRestart();
    });
    this._on('menuBtn',          () => {
      const name = this._els.playerName?.value || '';
      this._cb.onSaveScore(name);
      this._cb.onQuit();
    });
    this._on('resumeBtn',        () => this._cb.onResume());
    this._on('quitBtn',          () => this._cb.onQuit());
    this._on('pauseBtn',         () => this._cb.onPause());
    this._on('leaderboardBtn',   () => this._cb.onLeaderboard());
    this._on('leaderboardBackBtn',() => this._cb.onLeaderboardBack());
    this._on('clearScoresBtn',   () => this._cb.onClearScores());
  }

  _on(id, handler) {
    document.getElementById(id)?.addEventListener('click', handler);
  }

  _bindCarSelection() {
    const options = document.querySelectorAll('.car-option');
    options.forEach(opt => {
      opt.addEventListener('click', () => {
        options.forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        this._selectedCar = parseInt(opt.dataset.car, 10);
        this._cb.onCarSelect?.(this._selectedCar);
      });
    });
  }
}
