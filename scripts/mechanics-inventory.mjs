import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

export const INVENTORY_COLUMNS = Object.freeze([
  'pack', 'name', 'type', 'identifier', 'classIdentifier', 'levelGained', 'mechanicsStatus',
  'automated', 'manualNoticeKey', 'uses', 'usesMax', 'usesRecovery', 'effectsCount', 'declaredFields',
]);

const MECHANICAL_FIELDS = Object.freeze([
  'uses', 'effects', 'damage', 'healing', 'save', 'attack', 'attacksPerAction', 'movement', 'senses', 'bonuses',
]);

const SHARED_MECHANICS_SUPPORT = Object.freeze({
  'extra-attack': {
    status: 'assisted',
    automated: ['attack-action-count-derived-from-class-level', 'active-combat-turn-limit', 'fighter-level-11-and-20-scaling', 'nick-and-action-surge-budget'],
    manual: ['player-rolls-each-attack-and-selects-weapon-and-target', 'attack-count-not-tracked-outside-active-combat'],
  },
  'ataque-extra': {
    status: 'assisted',
    automated: ['attack-action-count-derived-from-class-level', 'active-combat-turn-limit', 'fighter-level-11-and-20-scaling', 'nick-and-action-surge-budget'],
    manual: ['player-rolls-each-attack-and-selects-weapon-and-target', 'attack-count-not-tracked-outside-active-combat'],
  },
  'hollow-warden-extra': {
    status: 'assisted',
    automated: ['attack-action-count-derived-from-class-level', 'active-combat-turn-limit', 'nick-and-action-surge-budget'],
    manual: ['player-rolls-each-attack-and-selects-weapon-and-target', 'attack-count-not-tracked-outside-active-combat'],
  },
});

function parseData(data) {
  if (data && typeof data === 'object') return data;
  if (typeof data !== 'string' || !data.trim()) return {};
  try { return JSON.parse(data); } catch { return {}; }
}

export function inventoryEntry(pack, row) {
  const data = parseData(row.data);
  const support = data.mechanicsSupport && typeof data.mechanicsSupport === 'object'
    ? data.mechanicsSupport
    : row.type === 'feature' && SHARED_MECHANICS_SUPPORT[data.identifier] || {};
  const effects = Array.isArray(data.effects) ? data.effects : [];
  return {
    pack,
    name: row.name || '',
    type: row.type || '',
    identifier: data.identifier || '',
    classIdentifier: data.classIdentifier || '',
    levelGained: data.levelGained ?? '',
    mechanicsStatus: support.status || 'unclassified',
    automated: Array.isArray(support.automated) ? support.automated.join('|') : '',
    manualNoticeKey: support.manualNoticeKey || '',
    uses: data.uses ? 'True' : 'False',
    usesMax: data.uses?.max ?? '',
    usesRecovery: data.uses?.recovery || '',
    effectsCount: effects.length,
    declaredFields: MECHANICAL_FIELDS.filter((field) => {
      if (field === 'effects') return effects.length > 0;
      const value = data[field];
      return value !== undefined && value !== null && value !== '';
    }).join('|'),
  };
}

export function inventoryCsv(rows) {
  const quote = (value) => {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return `${[INVENTORY_COLUMNS.join(','), ...rows.map((row) => INVENTORY_COLUMNS.map((column) => quote(row[column])).join(','))].join('\n')}\n`;
}

function readEntries(databasePath, packName) {
  const db = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const hasEntries = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='entries'").get();
    if (!hasEntries) throw new Error(`Missing entries table: ${databasePath}`);
    const records = db.prepare('SELECT id, name, type, data FROM entries ORDER BY name, id').all();
    return records.map((record) => inventoryEntry(packName, record));
  } finally { db.close(); }
}

export function collectMechanicsInventory({ rulesetRoot, addonsRoot }) {
  const roots = [{ path: path.join(rulesetRoot, 'packs'), packageName: 'srd5e' }];
  for (const packageName of [
    'dnd55-livro-do-jogador', 'dnd55-livro-do-mestre',
    'dnd55-livro-dos-monstros', 'dnd55-horrors-within',
  ]) roots.push({ path: path.join(addonsRoot, packageName, 'compendiums'), packageName });

  return roots.flatMap(({ path: directory, packageName }) => {
    const packFiles = fs.readdirSync(directory).filter((name) => name.endsWith('.sqlite')).sort();
    return packFiles.flatMap((file) => {
      const packName = `${packageName}:${path.basename(file, '.sqlite')}`;
      return readEntries(path.join(directory, file), packName);
    });
  }).sort((a, b) => a.pack.localeCompare(b.pack) || a.name.localeCompare(b.name) || a.identifier.localeCompare(b.identifier));
}

const scriptPath = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const rulesetRoot = path.resolve(path.dirname(scriptPath), '..');
  const addonsRoot = path.resolve(rulesetRoot, '..', '..', 'addons');
  const outputPath = path.join(rulesetRoot, '.planning', 'INVENTARIO-COBERTURA-MECANICA.csv');
  const rows = collectMechanicsInventory({ rulesetRoot, addonsRoot });
  fs.writeFileSync(outputPath, inventoryCsv(rows), 'utf8');
  const counts = Object.groupBy ? Object.groupBy(rows, (row) => row.mechanicsStatus) : rows.reduce((map, row) => {
    (map[row.mechanicsStatus] ||= []).push(row);
    return map;
  }, {});
  console.log(`Wrote ${rows.length} inventory entries to ${outputPath}`);
  for (const [status, entries] of Object.entries(counts).sort(([a], [b]) => a.localeCompare(b))) console.log(`${status}: ${entries.length}`);
}
