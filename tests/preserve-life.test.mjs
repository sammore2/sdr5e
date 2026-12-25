import test from 'node:test';
import assert from 'node:assert/strict';
import { planPreserveLife, preserveLifeBudget } from '../scripts/preserve-life.mjs';

test('Preserve Life budget is five HP per cleric level', () => {
  assert.equal(preserveLifeBudget(3), 15);
  assert.equal(preserveLifeBudget(-2), 0);
});

test('allocates only to bloodied targets and caps each at half maximum', () => {
  assert.deepEqual(planPreserveLife(3, [
    { id: 'full', current: 20, max: 20 },
    { id: 'one', current: 2, max: 10 },
    { id: 'two', current: 1, max: 8 },
  ]), { budget: 15, spent: 6, allocations: [{ id: 'one', amount: 3 }, { id: 'two', amount: 3 }] });
});

test('stops when budget is exhausted', () => {
  assert.deepEqual(planPreserveLife(1, [
    { id: 'a', current: 0, max: 30 }, { id: 'b', current: 0, max: 30 },
  ]), { budget: 5, spent: 5, allocations: [{ id: 'a', amount: 5 }] });
});

test('honors chosen per-creature healing instead of spending the whole budget', () => {
  const result = planPreserveLife(5, [
    { id: 'a', current: 1, max: 20, requested: 7 },
    { id: 'b', current: 1, max: 20, requested: 3 },
  ]);
  assert.deepEqual(result.allocations, [{ id: 'a', amount: 7 }, { id: 'b', amount: 3 }]);
  assert.equal(result.spent, 10);
});

