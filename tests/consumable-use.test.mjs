import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { consumableAfterUse } from '../scripts/potion-mechanics.mjs';

const uses = (value, max) => ({ value, max, recovery: 'none', recharge: 0 });

test('a use with uses left lowers them by one', () => {
  assert.deepEqual(consumableAfterUse({ quantity: 1, uses: uses(3, 3) }).data.uses.value, 2);
  assert.deepEqual(consumableAfterUse({ quantity: 1, uses: uses(2, 3) }).data.uses.value, 1);
});

test('an empty item without destroyOnEmpty stays at 0 (no refill)', () => {
  const after = consumableAfterUse({ quantity: 1, uses: uses(1, 3) });
  assert.equal(after.data.uses.value, 0);
  assert.equal(after.delete, undefined);
});

test('the last use destroys a destroyOnEmpty item; a stack starts the next one full', () => {
  assert.deepEqual(consumableAfterUse({ quantity: 1, uses: uses(1, 1), destroyOnEmpty: true }), { delete: true });
  assert.deepEqual(consumableAfterUse({ quantity: 1, destroyOnEmpty: true }), { delete: true });
  const stack = consumableAfterUse({ quantity: 3, uses: uses(1, 2), destroyOnEmpty: true }).data;
  assert.equal(stack.quantity, 2);
  assert.equal(stack.uses.value, 2);
});

test('every pack consumable without a recharge is destroyed when empty', () => {
  const rows = JSON.parse(readFileSync(new URL('../packs/source/magic-items.json', import.meta.url), 'utf8'))
    .tables.find((t) => t.name === 'entries').rows.filter((row) => row.type === 'consumable');
  const missing = rows.map((row) => ({ name: row.name, data: JSON.parse(row.data) }))
    .filter(({ data }) => !(data.uses?.recovery && data.uses.recovery !== 'none') && !data.charges?.recharge && !data.destroyOnEmpty)
    .map(({ name }) => name);
  assert.ok(rows.length >= 45);
  assert.deepEqual(missing, []);
});
