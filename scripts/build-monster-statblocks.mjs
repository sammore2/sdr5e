// Writes the SRD 5.2 stat block entries (traits, actions, bonus actions, reactions,
// legendary actions, spellcasting) into packs/source/monsters.json, and stores AC and
// Initiative in the form the NPC data prep expects. Run: node scripts/build-monster-statblocks.mjs
// Then rebuild the SQLite pack from the JSON (scripts/pack-sources.mjs build).
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseStatBlocks } from './monster-statblock.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const refDir = path.join(root, '.dev', 'srd5.2_markdown');
const packFile = path.join(root, 'packs', 'source', 'monsters.json');

const blocks = new Map();
for (const file of ['monsters-A-Z.md', 'animals.md']) {
  for (const [name, block] of parseStatBlocks(await readFile(path.join(refDir, file), 'utf8'))) blocks.set(name.toLowerCase(), block);
}

// Pack names carry a disambiguating suffix ("Axe Beak (Creature)", "Adult Black Dragon (Chromatic)").
const ALIASES = { 'rug of smothering': 'animated rug of smothering', 'flying sword': 'animated flying sword', 'half-dragon template': 'half-dragon' };
const lookup = (name) => {
  const base = name.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase();
  const wyrmling = base.match(/^wyrmling (.+) dragon$/);
  return blocks.get(name.toLowerCase()) || blocks.get(base) || blocks.get(ALIASES[base]) || (wyrmling && blocks.get(`${wyrmling[1]} dragon wyrmling`));
};

const json = JSON.parse(await readFile(packFile, 'utf8'));
const table = json.tables.find((t) => t.name === 'entries');
const unmatched = [];
for (const row of table.rows) {
  const block = lookup(row.name);
  if (!block) { unmatched.push(row.name); continue; }
  const data = JSON.parse(row.data);
  const dexMod = Number(data.abilities?.dex?.modifier) || 0;
  data.attributes ??= {};
  // NPC AC is the stat block's total AC (no Dexterity added on top).
  data.attributes.da = { ...(data.attributes.da || {}), base: block.ac, value: block.ac, bonus: 0, magic: 0 };
  // Initiative total = Dex modifier + value + bonus, so value holds the rest of the stat block figure.
  // The old pack stored the total in value; a stat block without an Initiative figure (Succubus) reuses that total.
  const initTotal = block.initiative ?? (Number(data.attributes.initiative?.value) || dexMod);
  data.attributes.initiative = { ...(data.attributes.initiative || {}), value: initTotal - dexMod, bonus: 0, total: initTotal };
  data.statBlock = { source: 'SRD 5.2 (CC-BY-4.0)', legendaryIntro: block.legendaryIntro, entries: block.entries };
  row.data = JSON.stringify(data);
}
await writeFile(packFile, JSON.stringify(json, null, 2) + '\n');
console.log(`Stat blocks written: ${table.rows.length - unmatched.length}/${table.rows.length}`);
if (unmatched.length) console.log('Unmatched:', unmatched.join(', '));
