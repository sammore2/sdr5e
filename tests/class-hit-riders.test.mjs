import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { applyClassHitRiders, resolveClassHitRiders } from '../scripts/class-hit-riders.mjs';

const paladin = (levels) => [
  { type: 'class', data: { classIdentifier: 'paladin', levels } },
  { type: 'feature', data: { classIdentifier: 'paladin', identifier: 'golpes-radiantes' } },
];

describe('class hit riders', () => {
  it('adds Radiant Strikes on melee weapon hits at Paladin 11 and doubles dice on crit', () => {
    const args = { hit: true, critical: true, weaponType: 'melee', items: paladin(11) };
    assert.deepEqual(resolveClassHitRiders(args), [{ feature: 'radiant-strikes', dice: '2d8', damageType: 'radiant' }]);
    assert.equal(resolveClassHitRiders({...args, weaponType:'ranged'}).length, 0);
    assert.equal(resolveClassHitRiders({ ...args, items: paladin(10) }).length, 0);
    assert.equal(resolveClassHitRiders({ ...args, hit: false }).length, 0);
  });
  it('keeps unarmed and Radiant damage separate but groups damage of the same type', () => {
    const riders = resolveClassHitRiders({ hit: true, weaponType: 'unarmed', items: paladin(11) });
    assert.deepEqual(applyClassHitRiders('4', 'bludgeoning', riders), {
      formula: '4 + 1d8',
      components: [{ type: 'bludgeoning', formula: '4' }, { type: 'radiant', formula: '1d8' }],
    });
    assert.deepEqual(applyClassHitRiders('4', 'radiant', riders), { formula: '4 + 1d8' });
  });
});
