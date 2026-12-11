import test from 'node:test';
import assert from 'node:assert/strict';
import { pointBuySpent, rollAbilityScore, validateAbilityScores } from '../scripts/ability-generation.mjs';

const scores = (str, dex, con, int, wis, cha) => ({ str, dex, con, int, wis, cha });

test('Standard Array must use 15/14/13/12/10/8 once each', () => {
  assert.equal(validateAbilityScores('standard', scores(8, 15, 14, 13, 12, 10)).valid, true);
  assert.equal(validateAbilityScores('standard', scores(15, 15, 14, 13, 12, 10)).valid, false);
});

test('Point Cost: 27 points, scores 8-15', () => {
  assert.equal(pointBuySpent(scores(15, 15, 15, 8, 8, 8)), 27);
  assert.equal(validateAbilityScores('pointBuy', scores(15, 15, 15, 8, 8, 8)).valid, true);
  assert.equal(validateAbilityScores('pointBuy', scores(15, 15, 15, 9, 8, 8)).valid, false);
  assert.equal(validateAbilityScores('pointBuy', scores(16, 8, 8, 8, 8, 8)).valid, false);
});

test('Random: 4d6 drop lowest and assign exactly the rolls', () => {
  const dice = [6, 1, 5, 4];
  assert.deepEqual(rollAbilityScore(() => dice.shift()), { dice: [6, 1, 5, 4], total: 15 });
  const rolled = [15, 12, 11, 10, 9, 7];
  assert.equal(validateAbilityScores('random', scores(7, 15, 12, 11, 10, 9), { rolled }).valid, true);
  assert.equal(validateAbilityScores('random', scores(15, 15, 12, 11, 10, 9), { rolled }).valid, false);
  assert.equal(validateAbilityScores('random', scores(15, 15, 12, 11, 10, 9)).reason, 'roll-first');
});
