import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectPreparedSpellState, isOnClassSpellList } from '../scripts/class-spellcasting.mjs';

test('Magical Secrets opens Cleric/Druid/Wizard spells to Bards from level 10, cantrips excluded', () => {
  const fireball = { spellLevel: 3, classes: ['wizard', 'sorcerer'] };
  assert.equal(isOnClassSpellList(fireball, 'bard', 9), false);
  assert.equal(isOnClassSpellList(fireball, 'bard', 10), true);
  assert.equal(isOnClassSpellList({ spellLevel: 0, classes: ['wizard'] }, 'bard', 10), false);
  assert.equal(isOnClassSpellList({ spellLevel: 1, classes: ['sorcerer'] }, 'bard', 10), false);
});

test('always-prepared grants do not count against prepared/cantrip limits', () => {
  const item = (name, spellLevel, extra = {}) => ({ name, data: { spellLevel, classes: ['warlock'], sourceClassIdentifier: 'warlock', prepared: true, ...extra } });
  const prepared = [item('a', 1), item('b', 1), item('Fireball', 3, { alwaysPrepared: true, classes: ['wizard'] })];
  const cantrips = [item('x', 0), item('y', 0), item('Light', 0, { alwaysPrepared: true, classes: ['cleric'] })];
  assert.equal(inspectPreparedSpellState('warlock', 1, prepared, cantrips, true).valid, true);
});
