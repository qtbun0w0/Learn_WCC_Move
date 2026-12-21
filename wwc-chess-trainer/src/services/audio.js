export class AudioService {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._bindUnlock();
  }

  _bindUnlock() {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      const ctx = this._getCtx();
      if (!ctx) return;
      const done = () => {
        if (ctx.state === 'running') {
          window.removeEventListener('pointerdown', unlock, true);
          window.removeEventListener('touchstart', unlock, true);
          window.removeEventListener('click', unlock, true);
        }
      };
      if (ctx.state === 'suspended') {
        ctx.resume().then(done).catch(() => {});
      } else {
        done();
      }
      try {
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {}
    };
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('touchstart', unlock, { capture: true, passive: true });
    window.addEventListener('click', unlock, { capture: true, passive: true });
  }

  _getCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** เสียงเดินหมากปกติ (ทุ้มสั้นคล้ายวางตัวไม้) */
  playMove() {
    if (this.muted) return;
    this._tone(180, 90, 0.07, 'triangle', 0.25);
  }

  /** เสียงกินหมาก (หนักและคมกว่าเดินปกติ) */
  playCapture() {
    if (this.muted) return;
    this._tone(240, 70, 0.1, 'sawtooth', 0.22);
  }

  /** เสียงเดินผิด (ทุ้มต่ำ 2 จังหวะ) */
  playWrong() {
    if (this.muted) return;
    this._tone(150, 110, 0.14, 'square', 0.12);
  }

  /** เสียงจบไลน์ (โน้ตขาขึ้น 3 ตัว) */
  playFinish() {
    if (this.muted) return;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      this._tone(freq, freq, 0.14, 'sine', 0.18, i * 0.1);
    });
  }

  _tone(startFreq, endFreq, duration, type, volume, delay = 0) {
    const ctx = this._getCtx();
    if (!ctx) return;

    const playNow = () => {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, start);
      osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);

      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.01);
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(playNow).catch(() => {});
    } else {
      playNow();
    }
  }
}