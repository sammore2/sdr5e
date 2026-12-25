import test from 'node:test';
import assert from 'node:assert/strict';
import { ownedStrokeOfLuck, planStrokeOfLuck, replaceFailedD20WithTwenty, resolvedStrokeOfLuckRoll, strokeOfLuckUses } from '../scripts/class-d20-replacements.mjs';

const items = [{ type: 'class', system: { classIdentifier: 'rogue', levels: 20 } },
  { type: 'feature', name: 'Stroke of Luck', system: { classIdentifier: 'rogue', levelGained: 20, uses: { max: 1, value: 1, recovery: 'sr' } } }];
const roll = (natural, total) => ({ total, terms: [{ kind: 'dice', faces: 20, rolls: [{ result: natural, active: true }] }] });

test('Stroke of Luck requires owned Rogue 20 feature and defaults missing uses to one per short rest', () => {
  assert.ok(ownedStrokeOfLuck(items));
  assert.equal(ownedStrokeOfLuck([{ ...items[0], system: { classIdentifier: 'rogue', levels: 20 } }]), null);
  assert.deepEqual(strokeOfLuckUses({ system: {} }), { max: 1, value: 1, recovery: 'sr' });
});

test('replacement needs a failed D20 test and positive DC or definitive AC', () => {
  assert.deepEqual(replaceFailedD20WithTwenty({ roll: roll(4, 9), testType: 'check', dc: 15 }), { natural: 20, total: 25, modifier: 5, testType: 'check' });
  assert.equal(replaceFailedD20WithTwenty({ roll: roll(4, 9), testType: 'check', dc: 0 }), null);
  assert.equal(replaceFailedD20WithTwenty({ roll: roll(15, 20), testType: 'check', dc: 15 }), null);
  assert.equal(replaceFailedD20WithTwenty({ roll: roll(4, 9), testType: 'attack', ac: 0 }), null);
  assert.equal(replaceFailedD20WithTwenty({ roll: roll(4, 9), testType: 'save', dc: 15, concentrationPending: true }), null);
});

test('uses the kept d20 result and preserves the roll modifier', () => {
  const r = { total: 9, terms: [{ kind: 'dice', faces: 20, rolls: [{ result: 18, active: false }, { result: 4, active: true }] }] };
  assert.deepEqual(replaceFailedD20WithTwenty({ roll: r, testType: 'ability', dc: 15 }), { natural: 20, total: 25, modifier: 5, testType: 'ability' });
});

test('understands real Loom dropped dice, Reliable Talent and the corrected attack card', () => {
  const terms = [{ kind: 'dice', faces: 20, rolls: [4, 18], dropped: [false, true] }];
  const attack = { mode: 'public', terms, total: 9, meta: { actorId: 'rogue', isAttack: true, targets: [{ castId: 'target', ac: 15 }] } };
  assert.deepEqual(planStrokeOfLuck(attack), { natural: 20, total: 25, modifier: 5, testType: 'attack' });
  assert.equal(planStrokeOfLuck({ ...attack, mode: 'gmroll' }), null);
  const check = { mode: 'public', terms, total: 15, meta: { actorId: 'rogue', srd5eTestType: 'ability-check', dc: 16,
    srd5eReliableTalent: true } };
  assert.equal(planStrokeOfLuck(check).total, 25);
  assert.equal(planStrokeOfLuck({ ...check, terms: roll(1, 15).terms, total: 15, meta: { ...check.meta, dc: 15 } }), null);
  const correction = resolvedStrokeOfLuckRoll({ ...attack, total: 25, meta: { ...attack.meta, srd5eStrokeOfLuck: { modifier: 5 } } });
  assert.deepEqual(correction.terms[0].rolls, [20]);
  assert.equal(planStrokeOfLuck(correction), null);
});
