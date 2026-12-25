import test from 'node:test';
import assert from 'node:assert/strict';
import { evasionDamageOutcome, hasEvasion } from '../scripts/evasion-mechanics.mjs';

test('Evasion requires the Monk or Rogue feature at class level 7', () => {
  const feature = { type: 'feature', system: { classIdentifier: 'monk', identifier: 'evasion' } };
  assert.equal(hasEvasion([{ type: 'class', system: { classIdentifier: 'monk', levels: 6 } }, feature]), false);
  assert.equal(hasEvasion([{ type: 'class', system: { classIdentifier: 'rogue', levels: 7 } }, feature]), false);
  assert.equal(hasEvasion([{ type: 'class', system: { classIdentifier: 'monk', levels: 7 } }, feature]), true);
  assert.equal(hasEvasion([{ type: 'class', system: { classIdentifier: 'rogue', levels: 7 } },
    { type: 'feature', system: { classIdentifier: 'rogue', identifier: 'evasion' } }]), true);
});

test('Evasion negates a successful Dexterity save and halves a failed one', () => {
  const base = { amount: 11, hasFeature: true, saveAbility: 'dex', halfOnSuccessfulSave: true };
  assert.deepEqual(evasionDamageOutcome({ ...base, saveSucceeded: true }), {
    applies: true, amount: 0, reason: 'evasion-success',
  });
  assert.deepEqual(evasionDamageOutcome({ ...base, saveSucceeded: false }), {
    applies: true, amount: 5, reason: 'evasion-failure',
  });
  assert.equal(evasionDamageOutcome({ ...base, saveAbility: 'con', saveSucceeded: true }).applies, false);
  assert.equal(evasionDamageOutcome({ ...base, halfOnSuccessfulSave: false, saveSucceeded: true }).applies, false);
  assert.equal(evasionDamageOutcome({ ...base, saveSucceeded: true, conditions: ['incapacitated'] }).applies, false);
});
