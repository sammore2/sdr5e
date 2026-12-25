import test from 'node:test';
import assert from 'node:assert/strict';
import { inventoryCsv, inventoryEntry } from '../scripts/mechanics-inventory.mjs';

test('mechanics inventory extracts support and mechanical fields from compendium records', () => {
  const result = inventoryEntry('pack:test', {
    name: 'Test, Feature', type: 'feature',
    data: JSON.stringify({ identifier: 'test', classIdentifier: 'monk', levelGained: 10,
      uses: { max: 3, recovery: 'sr' }, effects: [{ name: 'Buff' }],
      mechanicsSupport: { status: 'assisted', automated: ['cost', 'effect'], manualNoticeKey: 'Notice' } }),
  });
  assert.equal(result.mechanicsStatus, 'assisted');
  assert.equal(result.automated, 'cost|effect');
  assert.equal(result.usesMax, 3);
  assert.equal(result.effectsCount, 1);
  assert.equal(result.declaredFields, 'uses|effects');
  assert.match(inventoryCsv([result]), /"Test, Feature",feature/);
});

test('mechanics inventory marks missing support unclassified and tolerates malformed optional data', () => {
  const result = inventoryEntry('pack:test', { name: 'Legacy', type: 'feature', data: '{bad json' });
  assert.equal(result.mechanicsStatus, 'unclassified');
  assert.equal(result.uses, 'False');
  assert.equal(result.effectsCount, 0);
});
