import test from 'node:test';
import assert from 'node:assert/strict';
import { exchangeWildResurgence, exchangeFontOfMagic } from '../scripts/class-resource-exchange.mjs';

const sorcerer = [{ type: 'class', data: { classIdentifier: 'sorcerer', levels: 9 } },
  { type: 'feature', data: { classIdentifier: 'sorcerer', identifier: 'font-of-magic', levelGained: 2 } }];
const druid = [{ type: 'class', data: { classIdentifier: 'druid', levels: 5 } },
  { type: 'feature', data: { classIdentifier: 'druid', identifier: 'wild-resurgence', levelGained: 5 } },
  { type: 'feature', data: { classIdentifier: 'druid', identifier: 'wild-shape', levelGained: 2 } }];
test('Wild Resurgence spends a spell slot to recover a Wild Shape use', () => {
  const result = exchangeWildResurgence({ items: druid,
    wildShapeFeature: { type: 'feature', data: { classIdentifier: 'druid', identifier: 'wild-shape', uses: { value: 0, max: 2 } } },
    resources: { spellSlots: { 1: { value: 2, max: 4 } } }, direction: 'slot-to-shape', spellLevel: 1 });
  assert.equal(result.eligible, true);
  assert.equal(result.patch.wildShapeUses.value, 1);
  assert.equal(result.patch.spellSlots[1].value, 1);
});
test('Wild Resurgence spends one Wild Shape use to restore a missing level-one slot once per long rest', () => {
  const result = exchangeWildResurgence({ items: druid,
    wildShapeFeature: { type: 'feature', data: { classIdentifier: 'druid', identifier: 'wild-shape', uses: { value: 1, max: 2 } } },
    resources: { spellSlots: { 1: { value: 0, max: 4 } } }, direction: 'shape-to-slot' });
  assert.equal(result.eligible, true);
  assert.equal(result.patch.wildShapeUses.value, 0);
  assert.equal(result.patch.spellSlots[1].value, 1);
  assert.equal(exchangeWildResurgence({ items: druid,
    wildShapeFeature: { type: 'feature', data: { classIdentifier: 'druid', identifier: 'wild-shape', uses: { value: 1, max: 2 } } },
    resources: { spellSlots: { 1: { value: 0, max: 4 } } }, direction: 'shape-to-slot', usedSlotToRecover: true }).reason,
  'already-used-after-long-rest');
});
test('Font of Magic converts a slot to equal sorcery points', () => {
  const result = exchangeFontOfMagic({ items: sorcerer, resources: { primary: { value: 1, max: 9, label: 'Sorcery Points' }, spellSlots: { 3: { value: 1, max: 2 } } }, direction: 'slot-to-points', spellLevel: 3 });
  assert.equal(result.eligible, true);
  assert.equal(result.patch.primary.value, 4);
  assert.equal(result.patch.spellSlots[3].value, 0);
});
test('Font of Magic adds a temporary slot beyond the normal slot maximum', () => {
  const result = exchangeFontOfMagic({ items: sorcerer, resources: { primary: { value: 5, max: 9, label: 'Sorcery Points' }, spellSlots: { 2: { value: 2, max: 2 } } }, direction: 'points-to-slot', spellLevel: 2 });
  assert.equal(result.eligible, true);
  assert.equal(result.patch.primary.value, 2);
  assert.equal(result.patch.spellSlots[2].value, 3);
  assert.equal(result.patch.spellSlots[2].max, 2);
  assert.deepEqual(result.temporarySlots, [2]);
});
test('Font of Magic rejects unsupported slot levels and missing feature', () => {
  const resources = { primary: { value: 9, max: 9, label: 'Sorcery Points' }, spellSlots: { 6: { value: 0, max: 1 } } };
  assert.equal(exchangeFontOfMagic({ items: sorcerer, resources, direction: 'points-to-slot', spellLevel: 6 }).reason, 'unsupported-slot-level');
  assert.equal(exchangeFontOfMagic({ items: [], resources, direction: 'points-to-slot', spellLevel: 1 }).reason, 'feature-unavailable');
});
test('Font of Magic enforces the minimum Sorcerer level for created slots', () => {
  const lowLevel = [{ type: 'class', data: { classIdentifier: 'sorcerer', levels: 4 } },
    { type: 'feature', data: { classIdentifier: 'sorcerer', identifier: 'font-of-magic', levelGained: 2 } }];
  const result = exchangeFontOfMagic({ items: lowLevel,
    resources: { primary: { value: 9, max: 9, label: 'Sorcery Points' }, spellSlots: { 3: { value: 0, max: 1 } } },
    direction: 'points-to-slot', spellLevel: 3 });
  assert.equal(result.reason, 'sorcerer-level-too-low');
});
test('Font of Magic never consumes a differently labeled class resource', () => {
  const result = exchangeFontOfMagic({ items: sorcerer, resources: { primary: { value: 5, max: 9, label: 'Ki' }, spellSlots: { 1: { value: 1, max: 2 } } }, direction: 'slot-to-points', spellLevel: 1 });
  assert.equal(result.reason, 'resource-not-sorcery-points');
});
test('Font of Magic can convert a valid Pact Magic slot into Sorcery Points', () => {
  const result = exchangeFontOfMagic({ items: sorcerer,
    resources: { primary: { value: 1, max: 9, label: 'Sorcery Points' }, pactMagic: { value: 1, max: 1, spellLevel: 3 }, spellSlots: {} },
    direction: 'slot-to-points', spellLevel: 3, pool: 'pact' });
  assert.equal(result.eligible, true);
  assert.equal(result.patch.primary.value, 4);
  assert.equal(result.patch.pactMagic.value, 0);
});
