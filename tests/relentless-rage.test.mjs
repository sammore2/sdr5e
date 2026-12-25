import test from 'node:test';
import assert from 'node:assert/strict';
import { nextRelentlessRageDC, relentlessRageDC, relentlessRageEligible, relentlessRageRecoveryHp } from '../scripts/relentless-rage.mjs';

test('Relentless Rage is eligible only while raging, alive above zero, and reduced to zero', () => {
  const state = { hasFeature: true, raging: true, hpBefore: 12, hpAfter: 0, deathState: 'alive' };
  assert.equal(relentlessRageEligible(state), true);
  assert.equal(relentlessRageEligible({ ...state, raging: false }), false);
  assert.equal(relentlessRageEligible({ ...state, hpBefore: 0 }), false);
  assert.equal(relentlessRageEligible({ ...state, deathState: 'dead' }), false);
});

test('Relentless Rage save DC starts at 10 and rises by 5 after each use', () => {
  assert.equal(relentlessRageDC(undefined), 10);
  assert.equal(nextRelentlessRageDC(10), 15);
  assert.equal(nextRelentlessRageDC(20), 25);
});

test('Relentless Rage restores twice Barbarian level HP, capped at maximum HP', () => {
  assert.equal(relentlessRageRecoveryHp(8, 30), 16);
  assert.equal(relentlessRageRecoveryHp(12, 20), 20);
});
