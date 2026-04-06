/**
 * input.js — Input Manager
 *
 * Centralises keyboard and touch input into a single, poll-based
 * interface.  Game logic reads from `InputManager.state` each frame
 * instead of wiring up event listeners everywhere.
 *
 * Supported inputs:
 *   Keyboard : Arrow keys, WASD, Space (nitro), P (pause)
 *   Touch    : On-screen D-pad buttons
 *   Swipe    : Left / Right swipe gesture on the canvas
 */
export class InputManager {

  constructor() {
    /** Current frame's input state — read by game logic. */
    this.state = {
      left:  false,
      right: false,
      up:    false,
      down:  false,
      nitro: false,
      pause: false,   // true for ONE frame only, then reset
    };

    // Internal: raw key set so we can detect fresh key-downs
    this._keys        = new Set();
    this._prevPause   = false;   // prevent held-P repeats

    // Touch tracking
    this._touch       = { startX: 0, startY: 0 };
    this._touchBtns   = new Map(); // button element -> action string

    this._bindKeyboard();
    this._bindTouchButtons();
    this._bindSwipe();
  }

  // ── Public API ────────────────────────────────────────────────

  /** Call once per frame to refresh derived state. */
  update() {
    // Rebuild directional state from raw key set
    this.state.left  = this._keys.has('ArrowLeft')  || this._keys.has('KeyA');
    this.state.right = this._keys.has('ArrowRight') || this._keys.has('KeyD');
    this.state.up    = this._keys.has('ArrowUp')    || this._keys.has('KeyW');
    this.state.down  = this._keys.has('ArrowDown')  || this._keys.has('KeyS');
    this.state.nitro = this._keys.has('Space');

    // Pause: only fires on the frame the key is pressed
    const pauseNow = this._keys.has('KeyP') || this._keys.has('Escape');
    this.state.pause = pauseNow && !this._prevPause;
    this._prevPause  = pauseNow;

    // Merge touch button state
    this._touchBtns.forEach((action, _el) => {
      // action is active if the element has class 'pressed'
    });
  }

  /** Release all inputs (called when game loses focus). */
  reset() {
    this._keys.clear();
    this.state.left  = false;
    this.state.right = false;
    this.state.up    = false;
    this.state.down  = false;
    this.state.nitro = false;
    this.state.pause = false;
    this._prevPause  = false;
  }

  /** Show or hide the on-screen touch controls. */
  setTouchVisible(visible) {
    const el = document.getElementById('touchControls');
    if (el) el.classList.toggle('hidden', !visible);
  }

  // ── Private: Keyboard ─────────────────────────────────────────

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      this._keys.add(e.code);
      // Prevent page scroll on arrow keys / space
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this._keys.delete(e.code);
    });

    // Reset on blur so keys don't get "stuck" when alt-tabbing
    window.addEventListener('blur', () => this.reset());
  }

  // ── Private: Touch Buttons ────────────────────────────────────

  _bindTouchButtons() {
    const container = document.getElementById('touchControls');
    if (!container) return;

    const ACTION_TO_KEY = {
      up:    'ArrowUp',
      down:  'ArrowDown',
      left:  'ArrowLeft',
      right: 'ArrowRight',
      nitro: 'Space',
    };

    container.querySelectorAll('.touch-btn').forEach((btn) => {
      const action = btn.dataset.action;
      const keyCode = ACTION_TO_KEY[action];
      if (!keyCode) return;

      const press = (e) => {
        e.preventDefault();
        this._keys.add(keyCode);
        btn.classList.add('pressed');
      };

      const release = (e) => {
        e.preventDefault();
        this._keys.delete(keyCode);
        btn.classList.remove('pressed');
      };

      btn.addEventListener('touchstart',  press,   { passive: false });
      btn.addEventListener('touchend',    release, { passive: false });
      btn.addEventListener('touchcancel', release, { passive: false });

      // Mouse support for desktop testing
      btn.addEventListener('mousedown', press);
      btn.addEventListener('mouseup',   release);
      btn.addEventListener('mouseleave',release);
    });
  }

  // ── Private: Swipe Gesture ────────────────────────────────────

  _bindSwipe() {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;

    const SWIPE_THRESHOLD = 30; // px minimum to register as a swipe

    canvas.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      this._touch.startX = t.clientX;
      this._touch.startY = t.clientY;
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault(); // block page scroll while playing
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0];
      const dx = t.clientX - this._touch.startX;
      const dy = t.clientY - this._touch.startY;

      if (Math.abs(dx) > SWIPE_THRESHOLD || Math.abs(dy) > SWIPE_THRESHOLD) {
        if (Math.abs(dx) > Math.abs(dy)) {
          // Horizontal swipe — brief simulated keypress
          this._simulateKey(dx > 0 ? 'ArrowRight' : 'ArrowLeft', 150);
        } else {
          this._simulateKey(dy < 0 ? 'ArrowUp' : 'ArrowDown', 150);
        }
      }
    }, { passive: true });
  }

  /** Simulate pressing a key for `duration` ms. */
  _simulateKey(code, duration) {
    this._keys.add(code);
    setTimeout(() => this._keys.delete(code), duration);
  }

  // ── Mobile detection ──────────────────────────────────────────

  /** Returns true if the device likely has a touchscreen. */
  static isTouchDevice() {
    return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  }
}
