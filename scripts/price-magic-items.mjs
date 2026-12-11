// Dev tool: sets every magic item's price from SRD 5.2 "Magic Item Rarities and Values".
// Run `node scripts/price-magic-items.mjs`, then rebuild magic-items.sqlite (server stopped).
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RARITY_GP = { common: 100, uncommon: 400, rare: 4000, 'very rare': 40000, legendary: 200000 };
// Spell Scroll value is double its scribing cost (SRD 5.2 "Scribing Spell Scrolls").
const SCROLL_SCRIBE_GP = [15, 25, 100, 150, 1000, 1500, 10000, 12500, 15000, 50000];

/** SRD 5.2 value in GP; 0 when there is none (Artifacts are priceless). */
export function magicItemValueGp(name, type, rarity) {
  const scroll = /^Spell Scroll \((Cantrip|(\d)\w* Level)\)$/.exec(name);
  if (scroll) return 2 * SCROLL_SCRIBE_GP[scroll[1] === 'Cantrip' ? 0 : Number(scroll[2])];
  const base = RARITY_GP[String(rarity || '').toLowerCase()] || 0;
  // "Halve the value for a consumable item other than a Spell Scroll."
  return type === 'consumable' ? base / 2 : base;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'packs', 'source', 'magic-items.json');
  const source = JSON.parse(readFileSync(file, 'utf8'));
  let priced = 0;
  for (const row of source.tables.find((t) => t.name === 'entries').rows) {
    const data = JSON.parse(row.data);
    const gp = magicItemValueGp(row.name, row.type, data.rarity);
    data.price = { gp, sp: 0, cp: 0 };
    if (gp) priced += 1;
    row.data = JSON.stringify(data);
  }
  writeFileSync(file, `${JSON.stringify(source, null, 2)}\n`);
  console.log(`magic-items.json: ${priced} items priced`);
}
