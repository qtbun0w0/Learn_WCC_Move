import fs from 'node:fs';
import path from 'node:path';
import { Chess } from 'chess.js';

const INPUT_CSV = path.resolve('scripts/wwc-raw.csv');
const OUTPUT_JSON = path.resolve('src/data/wwc-games.json');

/** ตัวอ่าน CSV แบบรองรับเครื่องหมายคำพูดและจุลภาคในชื่อผู้เล่น */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

const rawText = fs.readFileSync(INPUT_CSV, 'utf8');
const rows = parseCSV(rawText);
const dataRows = rows.slice(1);

const games = [];
const errors = [];

let lastChampion = '';
let lastYear = '';
const usedIds = new Set();

dataRows.forEach((cols, index) => {
  const rowNum = index + 2;
  if (cols.every((c) => !c)) return;

  const champion = cols[0] || lastChampion;
  const yearStr = cols[1] || lastYear;
  if (cols[0]) lastChampion = cols[0];
  if (cols[1]) lastYear = cols[1];

  const gameLabel = cols[2] || `Game ${index + 1}`;
  const movesText = cols[3] || '';
  const fullPgn = cols[4] || '';
  const white = cols[6] || 'Unknown';
  const black = cols[7] || 'Unknown';
  const result = cols[8] || '*';

  const chess = new Chess();
  let validPgn = '';
  let ok = false;

  for (const candidate of [movesText, fullPgn]) {
    if (!candidate) continue;
    try {
      chess.reset();
      chess.loadPgn(candidate);
      if (chess.history().length > 0) {
        validPgn = movesText || candidate;
        ok = true;
        break;
      }
    } catch {
      // ลองตัวถัดไป
    }
  }

  if (!ok) {
    errors.push({ row: rowNum, year: yearStr, game: gameLabel, white, black });
    return;
  }

  const gameNum = gameLabel.replace(/\D+/g, '') || index + 1;
  let id = `wwc-${yearStr}-g${gameNum}`;
  let suffix = 2;
  while (usedIds.has(id)) {
    id = `wwc-${yearStr}-g${gameNum}-${suffix++}`;
  }
  usedIds.add(id);

  games.push({
    id,
    year: Number(yearStr) || yearStr,
    champion,
    game: gameLabel,
    white,
    black,
    result,
    plies: chess.history().length,
    pgn: validPgn
  });
});

fs.mkdirSync(path.dirname(OUTPUT_JSON), { recursive: true });
fs.writeFileSync(OUTPUT_JSON, JSON.stringify(games, null, 2), 'utf8');

console.log(`✅ แปลงสำเร็จ: ${games.length} เกม -> ${OUTPUT_JSON}`);
if (errors.length > 0) {
  console.log(`⚠️ พบเกมที่ PGN โหลดไม่ผ่าน ${errors.length} เกม:`);
  console.table(errors);
} else {
  console.log('🎉 PGN ทุกเกมผ่านการตรวจสอบด้วย chess.js 100%!');
}