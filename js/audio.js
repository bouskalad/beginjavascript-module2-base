/**
 * audio.js — Audio Manager (Web Audio API)
 *
 * All sounds are synthesised procedurally — no audio files required.
 * Gracefully degrades when the browser blocks audio autoplay.
 *
 * Usage:
 *   const audio = new AudioManager();
 *   audio.startEngine(speed);   // call each frame with current speed
 *   audio.stopEngine();
 *   audio.playCrash();
 *   audio.playNitro();
 *   audio.playNearMiss();
 *   audio.playClick();
 */
export class AudioManager {

  constructor() {
    this._ctx         = null;   // AudioContext (lazy init on first user gesture)
    this._engineNode  = null;   // OscillatorNode for the engine drone
    this._engineGain  = null;   // GainNode controlling engine volume
    this._masterGain  = null;   // Master volume
    this._enabled     = true;   // User can toggle sound
    this._started     = false;  // Whether engine is running
  }

  // ── Public API ────────────────────────────────────────────────

  /** Must be called after the first user interaction to unlock audio. */
  unlock() {
    if (this._ctx) return;
    try {
      this._ctx = new (window.AudioContext || window.webkitAudioContext)();
      this._masterGain = this._ctx.createGain();
      this._masterGain.gain.value = 0.55;
      this._masterGain.connect(this._ctx.destination);
    } catch (e) {
      console.warn('[Audio] Web Audio API not available:', e.message);
      this._enabled = false;
    }
  }

  /**
   * Update engine pitch based on current game speed (px/sec).
   * Call every frame while the game is running.
   */
  startEngine(speed) {
    if (!this._ready()) return;

    const freq = this._speedToFreq(speed);

    if (!this._started) {
      this._startEngineNode(freq);
      this._started = true;
    } else if (this._engineNode) {
      // Smooth pitch glide towards target
      this._engineNode.frequency.linearRampToValueAtTime(
        freq,
        this._ctx.currentTime + 0.05
      );
    }
  }

  /** Fade out and stop the engine drone. */
  stopEngine() {
    if (!this._started || !this._engineGain) return;
    this._engineGain.gain.linearRampToValueAtTime(0, this._ctx.currentTime + 0.3);
    setTimeout(() => {
      try { this._engineNode?.stop(); } catch (_) {}
      this._engineNode = null;
      this._started    = false;
    }, 350);
  }

  /** Crash / explosion sound. */
  playCrash() {
    if (!this._ready()) return;
    const t = this._ctx.currentTime;

    // White noise burst
    this._noise(t, 0.6, 0.3);
    // Low thud
    this._tone(t, 80, 0.0, 0.25, 'sine', 0.4);
    // High crunch
    this._tone(t, 440, 0.0, 0.12, 'sawtooth', 0.2);
  }

  /** Nitro whoosh activation sound. */
  playNitro() {
    if (!this._ready()) return;
    const t = this._ctx.currentTime;
    // Rising sweep
    this._sweep(t, 300, 1200, 0.25, 0.5, 0.18);
    this._noise(t, 0.15, 0.1);
  }

  /** Near-miss swoosh. */
  playNearMiss() {
    if (!this._ready()) return;
    const t = this._ctx.currentTime;
    this._sweep(t, 800, 200, 0.1, 0.3, 0.1);
  }

  /** UI click / button press. */
  playClick() {
    if (!this._ready()) return;
    this._tone(this._ctx.currentTime, 880, 0.0, 0.07, 'sine', 0.15);
  }

  /** UI positive jingle (new high score, level up, etc.) */
  playJingle() {
    if (!this._ready()) return;
    const t = this._ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => {
      this._tone(t + i * 0.08, f, 0.0, 0.15, 'sine', 0.2);
    });
  }

  /** Toggle mute. Returns new muted state. */
  toggleMute() {
    if (!this._masterGain) return false;
    this._enabled = !this._enabled;
    this._masterGain.gain.value = this._enabled ? 0.55 : 0;
    return !this._enabled;
  }

  get isMuted() { return !this._enabled; }

  // ── Private helpers ───────────────────────────────────────────

  _ready() {
    if (!this._enabled || !this._ctx) return false;
    // Resume suspended context (browser autoplay policy)
    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    return true;
  }

  _speedToFreq(speed) {
    // Map road speed (200–900 px/sec) to engine pitch (80–220 Hz)
    const t = Math.min(1, (speed - 200) / 700);
    return 80 + t * 140;
  }

  _startEngineNode(freq) {
    if (!this._ctx) return;

    // Primary oscillator (engine fundamental)
    const osc1 = this._ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = freq;

    // Sub-harmonic oscillator (low rumble)
    const osc2 = this._ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = freq / 2;

    // Gain shaping
    this._engineGain = this._ctx.createGain();
    this._engineGain.gain.setValueAtTime(0, this._ctx.currentTime);
    this._engineGain.gain.linearRampToValueAtTime(0.12, this._ctx.currentTime + 0.3);

    // Distortion for grittiness
    const wave = this._ctx.createWaveShaper();
    wave.curve = this._makeDistortionCurve(20);

    osc1.connect(wave);
    osc2.connect(wave);
    wave.connect(this._engineGain);
    this._engineGain.connect(this._masterGain);

    osc1.start();
    osc2.start();
    this._engineNode = osc1;
    this._engineNode._osc2 = osc2;
  }

  /** Short tone burst. */
  _tone(t, freq, delay, duration, type, gain) {
    const osc = this._ctx.createOscillator();
    const g   = this._ctx.createGain();
    osc.type            = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t + delay);
    g.gain.exponentialRampToValueAtTime(0.0001, t + delay + duration);
    osc.connect(g);
    g.connect(this._masterGain);
    osc.start(t + delay);
    osc.stop(t + delay + duration + 0.05);
  }

  /** Frequency sweep. */
  _sweep(t, freqStart, freqEnd, delay, duration, gain) {
    const osc = this._ctx.createOscillator();
    const g   = this._ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freqStart, t + delay);
    osc.frequency.linearRampToValueAtTime(freqEnd, t + delay + duration);
    g.gain.setValueAtTime(gain, t + delay);
    g.gain.exponentialRampToValueAtTime(0.0001, t + delay + duration);
    osc.connect(g);
    g.connect(this._masterGain);
    osc.start(t + delay);
    osc.stop(t + delay + duration + 0.05);
  }

  /** White noise burst using a buffer source. */
  _noise(t, gain, duration) {
    const bufSize = this._ctx.sampleRate * duration;
    const buf     = this._ctx.createBuffer(1, bufSize, this._ctx.sampleRate);
    const data    = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const src = this._ctx.createBufferSource();
    src.buffer = buf;

    const g = this._ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(g);
    g.connect(this._masterGain);
    src.start(t);
    src.stop(t + duration + 0.05);
  }

  _makeDistortionCurve(amount) {
    const samples = 256;
    const curve   = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }
}
