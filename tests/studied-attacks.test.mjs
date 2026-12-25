import test from 'node:test';
import assert from 'node:assert/strict';
import { hasStudiedAttacks, studiedAttackMiss } from '../scripts/studied-attacks.mjs';
import { advanceCombatEffectRecords, combatEffectOwnerCastId, combatEffectsForAttack, createCombatEffectRecord } from '../scripts/combat-effects.mjs';

const feature = { type: 'feature', system: { classIdentifier: 'fighter', identifier: 'studied-attacks', levelGained: 13 } };
const attack = (total, natural = 12) => ({
  total,
  meta: { isAttack: true, actorId: 'fighter-1', targets: [{ castId: 'target-1', ac: 15 }] },
  terms: [{ kind: 'dice', faces: 20, rolls: [natural] }],
});

test('Studied Attacks requires the Fighter 13 class feature', () => {
  assert.equal(hasStudiedAttacks([{ type: 'class', system: { classIdentifier: 'fighter', levels: 12 } }, feature]), false);
  assert.equal(hasStudiedAttacks([{ type: 'class', system: { classIdentifier: 'fighter', levels: 13 } }, feature]), true);
  assert.equal(hasStudiedAttacks([{ type: 'class', system: { classIdentifier: 'fighter', levels: 20 } }]), false);
});

test('Studied Attacks records only a resolved single-target miss', () => {
  assert.deepEqual(studiedAttackMiss(attack(14), true), { actorId: 'fighter-1', targetCastId: 'target-1' });
  assert.equal(studiedAttackMiss(attack(15), true), null);
  assert.deepEqual(studiedAttackMiss(attack(99, 1), true), { actorId: 'fighter-1', targetCastId: 'target-1' }, 'natural 1 is a miss even above AC');
  assert.equal(studiedAttackMiss(attack(1, 20), true), null, 'natural 20 hits');
  assert.equal(studiedAttackMiss(attack(14), false), null);
});

test('Studied Attacks grants one target-specific advantage and expires after the Fighter next turn', () => {
  const record = createCombatEffectRecord({ id: 'studied-1', type: 'studied-attacks', combatId: 'combat-1',
    sourceCastId: 'fighter-cast', targetCastId: 'target-1', appliedTurn: { round: 1, castId: 'fighter-cast' } });
  assert.equal(combatEffectOwnerCastId(record), 'fighter-cast');
  assert.deepEqual(combatEffectsForAttack([record], { combatId: 'combat-1', sourceCastId: 'fighter-cast', targetCastId: 'target-1' }), [record]);
  assert.deepEqual(combatEffectsForAttack([record], { combatId: 'combat-1', sourceCastId: 'fighter-cast', targetCastId: 'target-2' }), []);

  const opponentsTurn = advanceCombatEffectRecords([record], { combatId: 'combat-1', round: 1, currentCastId: 'target-1' });
  assert.equal(opponentsTurn.records[0].armedTurn, undefined);
  const fightersNextTurn = advanceCombatEffectRecords(opponentsTurn.records, { combatId: 'combat-1', round: 2, currentCastId: 'fighter-cast' });
  assert.deepEqual(fightersNextTurn.records[0].armedTurn, { combatId: 'combat-1', round: 2, castId: 'fighter-cast' });
  const afterFightersTurn = advanceCombatEffectRecords(fightersNextTurn.records, { combatId: 'combat-1', round: 2, currentCastId: 'target-1' });
  assert.deepEqual(afterFightersTurn.records, []);
});
