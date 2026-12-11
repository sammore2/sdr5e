import test from 'node:test';
import assert from 'node:assert/strict';
import { subclassFeatureGrants } from '../scripts/subclass-features.mjs';
import { SUBCLASS_FEATURES } from '../scripts/subclass-features-data.mjs';
import { subclassAlwaysPreparedSpellNames } from '../scripts/subclass-spell-grants.mjs';

test('every SRD 5.2 subclass has its features', () => {
  const names = new Set(SUBCLASS_FEATURES.map((row) => row.subclassName));
  assert.equal(names.size, 12);
  assert.ok(SUBCLASS_FEATURES.every((row) => row.description.length > 40));
});

test('Oath of Devotion grants by level, prefers the pack entry and skips owned items', () => {
  const pack = [{ name: 'Sacred Weapon', data: { identifier: 'sacred-weapon', classIdentifier: 'paladin', levelGained: 3, description: 'pack', imgUrl: 'x.webp' } }];
  const at7 = subclassFeatureGrants('paladin', 'Oath of Devotion', 7, [], pack).map((grant) => grant.name);
  assert.deepEqual(at7, ['Oath of Devotion Spells', 'Sacred Weapon', 'Aura of Devotion']);
  const sacred = subclassFeatureGrants('paladin', 'Oath of Devotion', 3, [], pack).find((grant) => grant.name === 'Sacred Weapon');
  assert.equal(sacred.data.imgUrl, 'x.webp');
  assert.equal(sacred.data.subclassFeature, true);
  const owned = [{ name: 'Sacred Weapon', data: { classIdentifier: 'paladin' } }];
  assert.equal(subclassFeatureGrants('paladin', 'Oath of Devotion', 3, owned, pack).some((grant) => grant.name === 'Sacred Weapon'), false);
  assert.deepEqual(subclassFeatureGrants('paladin', '', 20), []);
});

test('Fiend and Draconic always-prepared spells', () => {
  assert.deepEqual(subclassAlwaysPreparedSpellNames('warlock', 'Fiend Patron', 5).map((grant) => grant.name),
    ['Burning Hands', 'Command', 'Scorching Ray', 'Suggestion', 'Fireball', 'Stinking Cloud']);
  assert.equal(subclassAlwaysPreparedSpellNames('sorcerer', 'Draconic Sorcery', 9).length, 10);
});
