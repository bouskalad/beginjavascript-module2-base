/**
 * leaderboard.js — Local Storage Leaderboard
 *
 * Stores, retrieves, and renders the top-10 high scores.
 * Data is persisted in localStorage under the key 'speedrush_scores'.
 */

const STORAGE_KEY = 'speedrush_scores';
const MAX_ENTRIES = 10;

export class Leaderboard {

  constructor() {
    this._scores = this._load();
  }

  // ── Public API ─────────────────────────────────────────────

  /**
   * Add a new score entry.
   * @param {string} name       Player name (trimmed, capped at 12 chars)
   * @param {number} score      Final score
   * @param {string} carName    Car name (e.g. 'HAWK')
   * @returns {number}  Rank of the new entry (1-based), or -1 if not in top 10
   */
  addScore(name, score, carName) {
    const entry = {
      name:    (name.trim() || 'DRIVER').slice(0, 12).toUpperCase(),
      score:   Math.floor(score),
      car:     carName || '?',
      date:    new Date().toLocaleDateString(),
    };

    this._scores.push(entry);
    this._scores.sort((a, b) => b.score - a.score);
    this._scores = this._scores.slice(0, MAX_ENTRIES);
    this._save();

    const rank = this._scores.findIndex(e => e === entry);
    return rank === -1 ? -1 : rank + 1;
  }

  /** Returns the top score value (0 if no scores). */
  get topScore() {
    return this._scores.length > 0 ? this._scores[0].score : 0;
  }

  /** True if the given score beats the current top score. */
  isHighScore(score) {
    if (this._scores.length < MAX_ENTRIES) return true;
    return score > (this._scores[MAX_ENTRIES - 1]?.score ?? 0);
  }

  /** True if the score is the all-time best. */
  isBest(score) {
    return score >= this.topScore && score > 0;
  }

  /** Remove all stored scores. */
  clear() {
    this._scores = [];
    localStorage.removeItem(STORAGE_KEY);
  }

  /**
   * Render the leaderboard into #leaderboardList.
   */
  renderToDOM() {
    const container = document.getElementById('leaderboardList');
    if (!container) return;

    if (this._scores.length === 0) {
      container.innerHTML = '<p class="empty-msg">No scores yet. Start racing!</p>';
      return;
    }

    const medalEmoji = ['🥇', '🥈', '🥉'];

    container.innerHTML = this._scores
      .map((entry, i) => {
        const rankClass = i < 3 ? `top${i + 1}` : '';
        const rankLabel = i < 3 ? medalEmoji[i] : `#${i + 1}`;
        return `
          <div class="lb-row ${rankClass}">
            <span class="lb-rank">${rankLabel}</span>
            <span class="lb-name">${_escape(entry.name)}</span>
            <span class="lb-car">${_escape(entry.car)}</span>
            <span class="lb-score">${entry.score.toLocaleString()}</span>
          </div>
        `;
      })
      .join('');
  }

  // ── Private ────────────────────────────────────────────────

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const data = JSON.parse(raw);
      if (!Array.isArray(data)) return [];
      return data.slice(0, MAX_ENTRIES);
    } catch {
      return [];
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._scores));
    } catch {
      // localStorage full or unavailable — silently fail
    }
  }
}

/** Minimal HTML escape to prevent XSS when inserting player names. */
function _escape(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
