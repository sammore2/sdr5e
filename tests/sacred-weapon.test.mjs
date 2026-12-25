import test from 'node:test';
import assert from 'node:assert/strict';
import { activeSacredWeapon, sacredWeaponActivation, sacredWeaponAttackBonus } from '../scripts/sacred-weapon.mjs';

const items = [
  { type: 'class', system: { classIdentifier: 'paladin', levels: 3 } },
  { type: 'feature', system: { classIdentifier: 'paladin', identifier: 'sacred-weapon', sacredWeapon: { weaponId: 'w1', activatedAt: 100, expiresAt: 600100 } } },
];
const weapon = { id: 'w1', type: 'weapon', system: { equipped: true } };

test('Sacred Weapon requires the Paladin feature and an equipped weapon', () => {
  assert.equal(sacredWeaponActivation({ items, feature: items[1], weapon }).valid, true);
  assert.equal(sacredWeaponActivation({ items: [], feature: items[1], weapon }).valid, false);
  assert.equal(sacredWeaponActivation({ items, feature: items[1], weapon: { ...weapon, system: { equipped: false } } }).reason, 'weapon-not-held');
});

test('Sacred Weapon state expires, follows its weapon and adds at least +1 Charisma', () => {
  assert.equal(activeSacredWeapon(items, weapon, 600099)?.weaponId, 'w1');
  assert.equal(activeSacredWeapon(items, weapon, 600100), null);
  assert.equal(activeSacredWeapon(items, { ...weapon, id: 'w2' }, 200), null);
  assert.equal(sacredWeaponAttackBonus(items, weapon, 0, 200), 1);
  assert.equal(sacredWeaponAttackBonus(items, weapon, 4, 200), 4);
});

test('Sacred Weapon activation records a ten-minute duration', () => {
  const result = sacredWeaponActivation({ items, feature: items[1], weapon, now: 1000 });
  assert.deepEqual(result.state, { weaponId: 'w1', activatedAt: 1000, expiresAt: 601000 });
});
