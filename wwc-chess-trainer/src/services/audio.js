export class AudioService {
  constructor() {
    this.ctx = null;
    this._output = null;
    this._noiseBuffer = null;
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

  _getOutput(ctx) {
    if (!this._output) {
      try {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-12, ctx.currentTime);
        comp.knee.setValueAtTime(18, ctx.currentTime);
        comp.ratio.setValueAtTime(6, ctx.currentTime);
        comp.attack.setValueAtTime(0.003, ctx.currentTime);
        comp.release.setValueAtTime(0.12, ctx.currentTime);
        comp.connect(ctx.destination);
        this._output = comp;
      } catch {
        this._output = ctx.destination;
      }
    }
    return this._output;
  }

  _getNoiseBuffer(ctx) {
    if (this._noiseBuffer && this._noiseBuffer.sampleRate === ctx.sampleRate) {
      return this._noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._noiseBuffer = buf;
    return buf;
  }

  _run(playFn) {
    const ctx = this._getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => playFn(ctx)).catch(() => {});
    } else {
      playFn(ctx);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** เสียงเดินหมากปกติ (ตัวไม้อุ่นๆ คมกำลังดี) */
  playMove() {
    if (this.muted) return;
    this._tone(360, 140, 0.075, 'triangle', 0.52);
    this._noiseBurst(0.032, 900, 1.8, 0.3);
  }

  /** เสียงกินหมาก (แน่นกว่าเดิม แต่ลดความแหลมลง) */
  playCapture() {
    if (this.muted) return;
    this._tone(300, 90, 0.11, 'triangle', 0.58);
    this._tone(440, 150, 0.055, 'triangle', 0.22);
    this._noiseBurst(0.05, 1150, 1.4, 0.42);
  }
  
  /** เสียงเดินผิด (ทุ้มกลาง 2 จังหวะ) */
  playWrong() {
    if (this.muted) return;
    this._tone(260, 210, 0.11, 'square', 0.24, 0);
    this._tone(195, 145, 0.14, 'square', 0.26, 0.12);
  }

  /** เสียงจบไลน์ (โน้ตขาขึ้น 3 ตัว) */
  playFinish() {
    if (this.muted) return;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const dur = i === 2 ? 0.32 : 0.18;
      this._tone(freq, freq, dur, 'triangle', 0.42, i * 0.1);
    });
  }

  _tone(startFreq, endFreq, duration, type, volume, delay = 0) {
    this._run((ctx) => {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, start);
      osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(this._getOutput(ctx));
      osc.start(start);
      osc.stop(start + duration + 0.01);
    });
  }

  _noiseBurst(duration, freq, q, volume, delay = 0) {
    this._run((ctx) => {
      const start = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this._getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, start);
      filter.Q.setValueAtTime(q, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this._getOutput(ctx));
      src.start(start);
      src.stop(start + duration + 0.01);
    });
  }
}