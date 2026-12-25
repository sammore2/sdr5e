import test from 'node:test';
import assert from 'node:assert/strict';
import { feralSensesPerceivesTarget } from '../scripts/advantage-mechanics.mjs';

test('Feral Senses removes unseen-target disadvantage only within range and without Total Cover', () => {
  const valid = { hasFeature: true, attackerSeesTarget: false, withinRange: true, totalCover: false };
  assert.equal(feralSensesPerceivesTarget(valid), true);
  assert.equal(feralSensesPerceivesTarget({ ...valid, hasFeature: false }), false);
  assert.equal(feralSensesPerceivesTarget({ ...valid, withinRange: false }), false);
  assert.equal(feralSensesPerceivesTarget({ ...valid, totalCover: true }), false);
  assert.equal(feralSensesPerceivesTarget({ ...valid, attackerSeesTarget: true }), false);
});
