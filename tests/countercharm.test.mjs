import test from 'node:test';
import assert from 'node:assert/strict';
import { countercharmCanReroll, countercharmRerollFormula, hasCountercharm } from '../scripts/countercharm.mjs';

test('Countercharm requires the Bard feature and Bard level 7', () => {
  const feature = { type: 'feature', system: { classIdentifier: 'bard', identifier: 'countercharm' } };
  assert.equal(hasCountercharm([{ type: 'class', system: { classIdentifier: 'bard', levels: 6 } }, feature]), false);
  assert.equal(hasCountercharm([{ type: 'class', system: { classIdentifier: 'wizard', levels: 7 } }, feature]), false);
  assert.equal(hasCountercharm([{ type: 'class', system: { classIdentifier: 'bard', levels: 7 } }, feature]), true);
});

test('Countercharm reroll requires every confirmed rule gate', () => {
  const base = { failed: true, conditionConfirmed: true, bardInRange: true, targetCanHear: true, reactionAvailable: true };
  assert.equal(countercharmCanReroll(base), true);
  for (const key of Object.keys(base)) assert.equal(countercharmCanReroll({ ...base, [key]: false }), false);
});

test('Countercharm rerolls with Advantage and cancels prior Disadvantage', () => {
  assert.equal(countercharmRerollFormula(3, 0), '2d20kh1 + 3');
  assert.equal(countercharmRerollFormula(-2, 1), '2d20kh1 - 2');
  assert.equal(countercharmRerollFormula(0, -1), '1d20');
});
