import test from 'node:test';
import assert from 'node:assert/strict';
import { clearDodgeRecord, dodgeActionView, dodgeRecordCanAffect, dodgeRecordIsActive, normalizeDodgeRecord, setDodgeRecord } from '../scripts/dodge-mechanics.mjs';

test('Dodge is bound to the combat turn and expires at the start of its owner next turn', () => {
  assert.deepEqual(normalizeDodgeRecord(false), { active: false });
  assert.deepEqual(setDodgeRecord(), { active: true });
  const record = setDodgeRecord({ combatId: 'combat-a', castId: 'cast-monk', round: 2 });
  assert.equal(dodgeRecordIsActive(record, { combatId: 'combat-a', castId: 'cast-enemy', round: 2 }), true);
  assert.equal(dodgeRecordIsActive(record, { combatId: 'combat-a', castId: 'cast-monk', round: 2 }), true);
  assert.equal(dodgeRecordIsActive(record, { combatId: 'combat-a', castId: 'cast-monk', round: 3 }), false);
  assert.equal(dodgeRecordIsActive(record, { combatId: 'combat-b', castId: 'cast-enemy', round: 2 }), false);
  assert.equal(dodgeActionView(record, (key) => key, { combatId: 'combat-a', castId: 'cast-monk', round: 3 }).active, false);
  assert.equal(dodgeRecordCanAffect({ record, currentTurn: { combatId: 'combat-a', castId: 'cast-enemy', round: 2 }, walkSpeed: 9 }), true);
  assert.equal(dodgeRecordCanAffect({ record, currentTurn: { combatId: 'combat-a', castId: 'cast-enemy', round: 2 }, conditions: ['incapacitated'], walkSpeed: 9 }), false);
  assert.equal(dodgeRecordCanAffect({ record, currentTurn: { combatId: 'combat-a', castId: 'cast-enemy', round: 2 }, walkSpeed: 0 }), false);
  assert.deepEqual(clearDodgeRecord(), { active: false });
  assert.deepEqual(normalizeDodgeRecord({ active: 'yes' }), { active: false });
});
