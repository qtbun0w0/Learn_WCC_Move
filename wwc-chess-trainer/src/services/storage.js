import { Preferences } from '@capacitor/preferences';
const PREFIX = 'wwc_trainer_';

export class StorageService {
  async get(key, fallback = null) {
    try {
      const { value: raw } = await Preferences.get({ key: PREFIX + key });
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  async set(key, value) {
    try {
      await Preferences.set({ key: PREFIX + key, value: JSON.stringify(value) });
    } catch (err) {
      console.error('Storage set error:', err);
    }
  }

  async remove(key) {
    try {
      await Preferences.remove({ key: PREFIX + key });
    } catch (err) {
      console.error('Storage remove error:', err);
    }
  }

  async getSettings() {
    return this.get('settings', {
      muted: false,
      lastGameId: null,
      lastColor: 'white'
    });
  }

  async saveSettings(partial) {
    const current = await this.getSettings();
    const updated = { ...current, ...partial };
    await this.set('settings', updated);
    return updated;
  }

  async getAllGameStats() {
    return this.get('game_stats', {});
  }

  async recordGameResult(gameId, accuracy) {
    const stats = await this.getAllGameStats();
    const prev = stats[gameId] || { plays: 0, bestAccuracy: 0, lastPlayed: null };

    stats[gameId] = {
      plays: prev.plays + 1,
      bestAccuracy: Math.max(prev.bestAccuracy, accuracy),
      lastAccuracy: accuracy,
      lastPlayed: new Date().toISOString()
    };

    await this.set('game_stats', stats);
    await this.recordDailyActivity();
    return stats[gameId];
  }

  /** บันทึกวันที่เข้ามาฝึกเพื่อคำนวณ Streak รายวัน */
  async recordDailyActivity() {
    const today = this._getLocalDateKey(new Date());
    const streak = await this.get('streak', { current: 0, best: 0, lastDate: null });

    if (streak.lastDate === today) return streak;

    const yesterday = this._getLocalDateKey(new Date(Date.now() - 86400000));
    const nextCurrent = streak.lastDate === yesterday ? streak.current + 1 : 1;
    const updated = {
      current: nextCurrent,
      best: Math.max(streak.best, nextCurrent),
      lastDate: today
    };

    await this.set('streak', updated);
    return updated;
  }

  async getStreak() {
    const streak = await this.get('streak', { current: 0, best: 0, lastDate: null });
    const today = this._getLocalDateKey(new Date());
    const yesterday = this._getLocalDateKey(new Date(Date.now() - 86400000));

    // ถ้าไม่ได้ฝึกทั้งวันนี้และเมื่อวาน ให้แสดง Streak ปัจจุบันเป็น 0
    if (streak.lastDate !== today && streak.lastDate !== yesterday) {
      return { ...streak, current: 0 };
    }
    return streak;
  }

  _getLocalDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}