const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export class SRSService {
  /** @param {import('../services/storage.js').StorageService} storage */
  constructor(storage) {
    this.storage = storage;
    this.cards = {};
  }

  async load() {
    this.cards = await this.storage.get('srs_cards', {});
  }

  async _save() {
    await this.storage.set('srs_cards', this.cards);
  }

  /**
   * บันทึกผลถูก/ผิดของตำแหน่ง FEN ตามสูตร SM-2
   * @param {Object} meta - { gameId, gameTitle, color, fen, from, to, san }
   * @param {boolean} isCorrect
   */
  async recordReview(meta, isCorrect) {
    const key = `${meta.gameId}|${meta.fen}`;
    const prev = this.cards[key] || {
      ...meta,
      reps: 0,
      interval: 0,
      ease: 2.5,
      mistakes: 0,
      dueDate: Date.now()
    };

    let { reps, interval, ease, mistakes } = prev;

    if (isCorrect) {
      if (reps === 0) interval = 1;
      else if (reps === 1) interval = 6;
      else interval = Math.round(interval * ease);

      reps += 1;
      ease = Math.max(1.3, Number((ease + 0.1).toFixed(2)));
    } else {
      reps = 0;
      interval = 0; // ตอบผิด -> ดึงเข้าคิวทวนวันนี้ทันที
      ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
      mistakes += 1;
    }

    const dueDate = interval === 0 ? Date.now() : Date.now() + interval * ONE_DAY_MS;

    this.cards[key] = {
      ...prev,
      reps,
      interval,
      ease,
      mistakes,
      dueDate,
      lastReviewed: Date.now()
    };

    await this._save();
    return this.cards[key];
  }

  /** ดึงรายการตำแหน่งที่ถึงกำหนดทวนแล้ว (Due Today) */
  getDueCards() {
    const now = Date.now();
    return Object.values(this.cards)
      .filter((c) => c.dueDate <= now)
      .sort((a, b) => a.dueDate - b.dueDate);
  }

  getSummary() {
    const all = Object.values(this.cards);
    return {
      total: all.length,
      due: this.getDueCards().length
    };
  }
}