export class StatsView {
  /**
   * @param {Array} games - รายการเกมทั้งหมดจาก wwc-games.json
   * @param {import('../services/storage.js').StorageService} storage
   * @param {import('../core/srs.js').SRSService} srs
   * @param {Function} onSelectGame - callback(game) เมื่อกดเลือกเกมจากหน้าสถิติ
   */
  constructor(games, storage, srs, onSelectGame) {
    this.gamesMap = new Map(games.map((g) => [g.id, g]));
    this.storage = storage;
    this.srs = srs;
    this.onSelectGame = onSelectGame;

    this._createModal();
  }

  _createModal() {
    this.overlay = document.createElement('div');
    this.overlay.id = 'stats-overlay';
    this.overlay.className = 'menu-overlay hidden';

    this.overlay.innerHTML = `
      <div class="menu-modal">
        <div class="menu-header">
          <h2>📊 สถิติการฝึก</h2>
          <button id="stats-close" class="icon-btn">✕</button>
        </div>

        <div id="stats-summary" class="stats-grid"></div>
        <div class="menu-count">ประวัติเกมที่ฝึกจบแล้ว (แตะเพื่อกลับไปฝึกซ้ำ)</div>
        <div id="stats-list" class="menu-list"></div>
      </div>
    `;

    document.body.appendChild(this.overlay);

    this.summaryEl = this.overlay.querySelector('#stats-summary');
    this.listEl = this.overlay.querySelector('#stats-list');

    this.overlay.querySelector('#stats-close').onclick = () => this.close();
    this.overlay.onclick = (e) => {
      if (e.target === this.overlay) this.close();
    };
  }

  async open() {
    await this.render();
    this.overlay.classList.remove('hidden');
  }

  close() {
    this.overlay.classList.add('hidden');
  }

  async render() {
    const [gameStats, streak] = await Promise.all([
      this.storage.getAllGameStats(),
      this.storage.getStreak()
    ]);
    const srsSummary = this.srs.getSummary();

    const entries = Object.entries(gameStats).sort(
      (a, b) => new Date(b[1].lastPlayed) - new Date(a[1].lastPlayed)
    );

    const avgAccuracy = entries.length
      ? Math.round(entries.reduce((sum, [, s]) => sum + s.bestAccuracy, 0) / entries.length)
      : 0;

    this.summaryEl.innerHTML = `
      <div class="stat-card">
        <div class="stat-value">🔥 ${streak.current} วัน</div>
        <div class="stat-label">ต่อเนื่อง (สูงสุด ${streak.best})</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">🧠 ${srsSummary.due}</div>
        <div class="stat-label">คิวทวนวันนี้ (รวม ${srsSummary.total})</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">♟️ ${entries.length}</div>
        <div class="stat-label">เกมที่ฝึกจบ</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">🎯 ${avgAccuracy}%</div>
        <div class="stat-label">ความแม่นยำเฉลี่ย</div>
      </div>
    `;

    this.listEl.innerHTML = '';

    if (entries.length === 0) {
      this.listEl.innerHTML = `<div class="stats-empty">ยังไม่มีประวัติการฝึกจบเกม ลองเล่นให้จบสัก 1 เกมแล้วกลับมาดูนะ!</div>`;
      return;
    }

    entries.forEach(([gameId, stat]) => {
      const game = this.gamesMap.get(gameId);
      if (!game) return;

      const item = document.createElement('button');
      item.className = 'game-item';
      item.innerHTML = `
        <div class="game-item-top">
          <span class="game-badge">${game.year} · ${game.game}</span>
          <span class="game-meta">สูงสุด ${stat.bestAccuracy}% · เล่น ${stat.plays} รอบ</span>
        </div>
        <div class="game-players">♔ ${game.white} <span class="vs">vs</span> ♚ ${game.black}</div>
      `;
      item.onclick = () => {
        this.onSelectGame(game);
        this.close();
      };
      this.listEl.appendChild(item);
    });
  }
}