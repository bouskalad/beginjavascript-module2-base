/**
 * main.js — Application Entry Point
 *
 * Bootstraps the game:
 *   1. Wait for DOM ready
 *   2. Size the canvas to fill the viewport
 *   3. Instantiate the Game engine
 *   4. Unlock audio on the first user interaction
 *
 * This file intentionally contains minimal logic.
 * All game logic lives in game.js and its dependencies.
 */

import { Game } from './game.js';

// ── Wait for DOM ─────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('gameCanvas');

  if (!canvas) {
    console.error('[SpeedRush] Canvas element not found!');
    return;
  }

  // ── Start game ─────────────────────────────────────────────
  const game = new Game(canvas);

  // ── Unlock audio on first interaction ──────────────────────
  // Web Audio API requires a user gesture before playing sound.
  const unlockOnce = () => {
    game.unlockAudio();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown',     unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { once: true });
  window.addEventListener('keydown',     unlockOnce, { once: true });

  // ── Prevent context menu on long-press (mobile) ─────────────
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  // ── Prevent pull-to-refresh on mobile ────────────────────────
  document.body.addEventListener('touchmove', (e) => {
    if (e.target === canvas) e.preventDefault();
  }, { passive: false });

  // Expose globally for debugging only in dev environments
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    window._game = game;
  }
});
