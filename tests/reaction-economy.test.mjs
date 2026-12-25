import test from 'node:test';
import assert from 'node:assert/strict';
import { nextOwnTurnSerial, reactionAvailable, spendReaction } from '../scripts/reaction-economy.mjs';

const combat = (round, currentTurn) => ({ id: 'c1', round, currentTurn,
  combatants: [{ id: 'a', actorId: 'actor-a' }, { id: 'b', actorId: 'actor-b' }, { id: 'c', actorId: 'actor-c' }] });

test('reaction refresh point is the next own turn, including round wrap', () => {
  assert.equal(nextOwnTurnSerial(combat(2, 0), 'actor-a'), 6);
  assert.equal(nextOwnTurnSerial(combat(2, 1), 'actor-a'), 6);
  assert.equal(nextOwnTurnSerial(combat(2, 2), 'actor-a'), 6);
  assert.equal(nextOwnTurnSerial(combat(2, 0), 'actor-c'), 5);
});

test('reaction stays spent through later combatants and refreshes at own next turn', () => {
  const spent = spendReaction(null, combat(2, 1), 'actor-a');
  assert.deepEqual(spent, { combatId: 'c1', readySerial: 6, spentAtSerial: 4 });
  assert.equal(reactionAvailable(spent, combat(2, 2)), false);
  assert.equal(reactionAvailable(spent, combat(3, 0)), true);
});

test('reaction state resets when combat changes or no combat tracking exists', () => {
  const spent = { combatId: 'old', readySerial: 100 };
  assert.equal(reactionAvailable(spent, combat(1, 0)), true);
  assert.equal(reactionAvailable({ combatId: 'c1', readySerial: 5 }, null), true);
  assert.equal(spendReaction(null, null, 'actor-a'), null);
});

test('reaction tracks the exact controlled Cast when one Actor has multiple combatants', () => {
  const multiple = { id: 'c1', round: 1, currentTurn: 0, combatants: [
    { id: 'a1', actorId: 'actor-a' }, { id: 'b', actorId: 'actor-b' }, { id: 'a2', actorId: 'actor-a' },
  ] };
  assert.equal(nextOwnTurnSerial(multiple, 'actor-a', 'a2'), 2);
});
