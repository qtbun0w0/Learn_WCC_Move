export class AudioService {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _getCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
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
      setTimeout(() => this._tone(freq, freq, 0.14, 'sine', 0.18), i * 100);
    });
  }

  _tone(startFreq, endFreq, duration, type, volume) {
    const ctx = this._getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + duration);

    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }
}