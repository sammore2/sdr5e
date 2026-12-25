import test from 'node:test';
import assert from 'node:assert/strict';
import { consumeSteadyAim, steadyAimEligible, steadyAimMovementSpeeds, steadyAimRecord } from '../scripts/steady-aim.mjs';

const turn = { combatId: 'combat-1', round: 2, castId: 'cast-rogue' };
const feature = { type: 'feature', system: { classIdentifier: 'rogue', identifier: 'steady-aim' } };

test('Steady Aim eligibility requires its feature, Rogue 3+, no movement, and unused current turn', () => {
  assert.equal(steadyAimEligible({ feature, rogueLevel: 3, currentTurn: turn }), true);
  assert.equal(steadyAimEligible({ feature, rogueLevel: 2, currentTurn: turn }), false);
  assert.equal(steadyAimEligible({ feature, rogueLevel: 3, currentTurn: turn, movedThisTurn: true }), false);
  assert.equal(steadyAimEligible({ feature, rogueLevel: 3, currentTurn: null }), false);
  assert.equal(steadyAimEligible({ feature: { system: { classIdentifier: 'rogue', identifier: 'mira-firme' } }, rogueLevel: 3, currentTurn: turn }), true);
  assert.equal(steadyAimEligible({ feature, rogueLevel: 3, currentTurn: turn, aimTurn: turn }), false);
});

test('records and consumes advantage only on an attack in the matching turn', () => {
  const record = steadyAimRecord(turn, { useId: 'use-1' });
  assert.deepEqual(record, { ...turn, useId: 'use-1' });
  assert.deepEqual(consumeSteadyAim({ aimTurn: record, attackTurn: turn, isAttackRoll: true }),
    { advantage: 1, consume: true, turn });
  assert.equal(consumeSteadyAim({ aimTurn: record, attackTurn: { ...turn, round: 3 }, isAttackRoll: true }), null);
  assert.equal(consumeSteadyAim({ aimTurn: record, attackTurn: turn, isAttackRoll: false }), null);
  assert.equal(consumeSteadyAim({ aimTurn: record, attackTurn: turn, isAttackRoll: true, consumed: true }), null);
  assert.equal(consumeSteadyAim({ aimTurn: record, attackTurn: turn, isAttackRoll: true, movedThisTurn: true }), null);
});

test('record rejects incomplete turn identity', () => {
  assert.equal(steadyAimRecord(null), null);
  assert.equal(steadyAimRecord({ ...turn, castId: '' }), null);
});

test('Speed is zero only for the exact active turn', () => {
  const speeds = { walk: 30, fly: 60 };
  assert.deepEqual(steadyAimMovementSpeeds(speeds, turn, turn), { walk: 0, fly: 0 });
  assert.deepEqual(steadyAimMovementSpeeds(speeds, turn, { ...turn, round: 3 }), speeds);
});
