import test from 'node:test';
import assert from 'node:assert/strict';
import { isCompendiumDrop, actorPortrait } from '../scripts/utils.mjs';

test('compendium drops are told apart from world actor drops', () => {
  assert.equal(isCompendiumDrop({ type: 'Actor', id: 'a', sourceId: 'srd5e/monsters' }), true);
  assert.equal(isCompendiumDrop({ type: 'Actor', id: 'a', uuid: 'Compendium.pack.a' }), true);
  assert.equal(isCompendiumDrop({ type: 'Actor', id: 'a', uuid: 'Actor.a' }), false);
});

test('actor portrait reads avatarUrl first', () => {
  assert.equal(actorPortrait({ avatarUrl: 'a.webp', imgUrl: 'b.webp' }), 'a.webp');
  assert.equal(actorPortrait({ imgUrl: 'b.webp' }), 'b.webp');
  assert.equal(actorPortrait(null), '');
});
