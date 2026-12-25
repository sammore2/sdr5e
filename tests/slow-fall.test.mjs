import test from 'node:test';
import assert from 'node:assert/strict';
import { hasSlowFall, resolveSlowFallDamage } from '../scripts/slow-fall.mjs';

const feature = { type: 'feature', name: 'Slow Fall', system: { classIdentifier: 'monk', identifier: 'slow-fall', levelGained: 4 } };

test('Slow Fall requires the granted Monk feature and Monk level 4', () => {
  assert.equal(hasSlowFall([feature, { type: 'class', system: { classIdentifier: 'monk', levels: 3 } }]), false);
  assert.equal(hasSlowFall([feature, { type: 'class', system: { classIdentifier: 'rogue', levels: 10 } }]), false);
  assert.equal(hasSlowFall([feature, { type: 'class', system: { classIdentifier: 'monk', levels: 4 } }]), true);
});

test('Slow Fall reduces only confirmed falling damage when a reaction is available', () => {
  const base = { amount: 32, monkLevel: 4, hasFeature: true, fallingDamage: true, reactionAvailable: true };
  assert.deepEqual(resolveSlowFallDamage(base), { applies: true, amount: 12, reduction: 20, reason: 'slow-fall' });
  assert.equal(resolveSlowFallDamage({ ...base, amount: 10 }).amount, 0);
  assert.equal(resolveSlowFallDamage({ ...base, fallingDamage: false }).applies, false);
  assert.equal(resolveSlowFallDamage({ ...base, reactionAvailable: false }).applies, false);
  assert.equal(resolveSlowFallDamage({ ...base, hasFeature: false }).applies, false);
  assert.equal(resolveSlowFallDamage({ ...base, conditions: [{ id: 'incapacitated' }] }).applies, false);
});
