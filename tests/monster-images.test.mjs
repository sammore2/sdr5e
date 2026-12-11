import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const prefix = '/marketplace/rulesets/srd5e/';

test('every monster entry points at an existing creature image', () => {
  const source = JSON.parse(readFileSync(path.join(root, 'packs/source/monsters.json'), 'utf8'));
  const rows = source.tables.find((table) => table.name === 'entries').rows;
  assert.ok(rows.length > 0);
  for (const row of rows) {
    assert.ok(row.imgUrl.startsWith(`${prefix}assets/images/creatures/`), `${row.name}: ${row.imgUrl}`);
    const file = path.join(root, decodeURIComponent(row.imgUrl.slice(prefix.length)));
    assert.ok(existsSync(file), `${row.name}: missing ${file}`);
  }
});
