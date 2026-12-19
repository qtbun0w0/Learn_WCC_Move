export class MenuView {
  /**
   * @param {Array} games - รายการเกมจาก wwc-games.json
   * @param {Function} onSelectGame - callback(game, color)
   */
  constructor(games, onSelectGame) {
    this.games = games;
    this.onSelectGame = onSelectGame;
    this.selectedColor = 'white';

    // ดึงรายชื่อปีทั้งหมดแบบไม่ซ้ำ เรียงจากใหม่ไปเก่า
    this.years = [...new Set(games.map((g) => String(g.year)))].sort((a, b) => b - a);

    this._createModal();
    this._bindEvents();
    this.renderList();
  }

  _createModal() {
    this.overlay = document.createElement('div');
    this.overlay.id = 'menu-overlay';
    this.overlay.className = 'menu-overlay hidden';

    const yearOptions = this.years
      .map((y) => `<option value="${y}">${y}</option>`)
      .join('');

    this.overlay.innerHTML = `
      <div class="menu-modal">
        <div class="menu-header">
          <h2>📚 เลือกเกม WWC (${this.games.length} เกม)</h2>
          <button id="menu-close" class="icon-btn">✕</button>
        </div>

        <div class="menu-filters">
          <input id="menu-search" type="search" placeholder="ค้นหาชื่อผู้เล่น หรือแชมป์ (เช่น Carlsen, Kasparov)..." />
          <select id="menu-year">
            <option value="">ทุกปี (1886–2026)</option>
            ${yearOptions}
          </select>
        </div>

        <div class="menu-side-picker">
          <span>เลือกฝั่งที่จะฝึก:</span>
          <button id="pick-white" class="side-btn active">♔ ฝั่งขาว</button>
          <button id="pick-black" class="side-btn">♚ ฝั่งดำ</button>
        </div>

        <div id="menu-count" class="menu-count"></div>
        <div id="menu-list" class="menu-list"></div>
      </div>
    `;

    document.body.appendChild(this.overlay);

    this.searchInput = this.overlay.querySelector('#menu-search');
    this.yearSelect = this.overlay.querySelector('#menu-year');
    this.listEl = this.overlay.querySelector('#menu-list');
    this.countEl = this.overlay.querySelector('#menu-count');
    this.btnWhite = this.overlay.querySelector('#pick-white');
    this.btnBlack = this.overlay.querySelector('#pick-black');
  }

  _bindEvents() {
    this.overlay.querySelector('#menu-close').onclick = () => this.close();
    this.overlay.onclick = (e) => {
      if (e.target === this.overlay) this.close();
    };

    this.searchInput.oninput = () => this.renderList();
    this.yearSelect.onchange = () => this.renderList();

    this.btnWhite.onclick = () => {
      this.selectedColor = 'white';
      this.btnWhite.classList.add('active');
      this.btnBlack.classList.remove('active');
    };

    this.btnBlack.onclick = () => {
      this.selectedColor = 'black';
      this.btnBlack.classList.add('active');
      this.btnWhite.classList.remove('active');
    };
  }

  open() {
    this.overlay.classList.remove('hidden');
  }

  close() {
    this.overlay.classList.add('hidden');
  }

  renderList() {
    const q = this.searchInput.value.trim().toLowerCase();
    const year = this.yearSelect.value;

    const filtered = this.games.filter((g) => {
      if (year && String(g.year) !== year) return false;
      if (!q) return true;
      return (
        g.white.toLowerCase().includes(q) ||
        g.black.toLowerCase().includes(q) ||
        g.champion.toLowerCase().includes(q) ||
        String(g.year).includes(q)
      );
    });

    const MAX_SHOW = 60;
    const shown = filtered.slice(0, MAX_SHOW);
    this.countEl.textContent =
      filtered.length > MAX_SHOW
        ? `พบ ${filtered.length} เกม (แสดง ${MAX_SHOW} เกมแรก — พิมพ์ค้นหาหรือเลือกปีเพื่อกรองเพิ่ม)`
        : `พบ ${filtered.length} เกม`;

    this.listEl.innerHTML = '';
    shown.forEach((game) => {
      const item = document.createElement('button');
      item.className = 'game-item';
      item.innerHTML = `
        <div class="game-item-top">
          <span class="game-badge">${game.year} · ${game.game}</span>
          <span class="game-meta">${game.result} (${game.plies} ply)</span>
        </div>
        <div class="game-players">♔ ${game.white} <span class="vs">vs</span> ♚ ${game.black}</div>
      `;
      item.onclick = () => {
        this.onSelectGame(game, this.selectedColor);
        this.close();
      };
      this.listEl.appendChild(item);
    });
  }
}