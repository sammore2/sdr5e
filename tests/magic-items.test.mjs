import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { applyClassHitRiders } from '../scripts/class-hit-riders.mjs';
import { hasInitiativeAdvantage } from '../scripts/class-feature-mechanics.mjs';
import { hasItemAdvantage, magicWeaponData, magicWeaponRiders, needsBaseWeapon, needsResistanceChoice } from '../scripts/magic-items.mjs';

const open = (pack) => new DatabaseSync(new URL(`../packs/${pack}.sqlite`, import.meta.url), { readOnly: true });
const magic = open('magic-items');
const entry = (name, db = magic) => {
  const row = db.prepare('select type, data from entries where name = ?').get(name);
  return { type: row.type, data: JSON.parse(row.data) };
};
const longsword = entry('Longsword', open('equipment')).data;

test('every magic weapon is a weapon that either works or asks for its base weapon', () => {
  const weapons = magic.prepare('select name, type, data from entries').all()
    .map((row) => ({ ...row, data: JSON.parse(row.data) })).filter((row) => row.data.magicWeapon);
  assert.equal(weapons.length, 40);
  for (const { name, type, data } of weapons) {
    assert.equal(type, 'weapon', name);
    const ready = needsBaseWeapon(data) ? magicWeaponData(data, longsword) : data;
    assert.match(ready.damage.formula, /^\d+(d\d+)?$/, name);
    assert.equal(ready.attackBonus, data.magicWeapon.bonus, name);
    assert.ok(ready.identifier && ready.weaponType && ready.rangeType, name);
  }
});

test('extra dice keep their own type, double on a Critical Hit and respect the creature type', () => {
  const flame = magicWeaponData(entry('Flame Tongue').data, longsword);
  assert.deepEqual(applyClassHitRiders('1d8 + 3', 'slashing', magicWeaponRiders(flame, 'slashing')).components,
    [{ type: 'slashing', formula: '1d8 + 3' }, { type: 'fire', formula: '2d6' }]);
  assert.deepEqual(magicWeaponRiders(flame, 'slashing', '', true), [{ dice: '4d6', damageType: 'fire' }]);
  const slayer = entry('Dragon Slayer').data;
  assert.deepEqual(magicWeaponRiders(slayer, 'slashing', 'Dragon (Chromatic)'), [{ dice: '3d6', damageType: 'slashing' }]);
  assert.deepEqual(magicWeaponRiders(slayer, 'slashing', 'humanoid'), []);
  assert.equal(magicWeaponData(entry('Energy Bow').data, longsword).damage.type, 'force');
});

test('item Advantage counts only while the item is equipped', () => {
  const shield = (equipped) => [{ type: 'item', data: { ...entry('Sentinel Shield').data, equipped } }];
  assert.equal(hasItemAdvantage(shield(true), 'perception'), true);
  assert.equal(hasInitiativeAdvantage(shield(true)), true);
  assert.equal(hasInitiativeAdvantage(shield(false)), false);
  assert.equal(hasItemAdvantage(shield(true), 'stealth'), false);
});

test('resistance items ask for a damage type once', () => {
  const ring = entry('Ring of Resistance').data;
  assert.equal(needsResistanceChoice(ring), true);
  assert.equal(needsResistanceChoice({ ...ring, bonuses: { traits: { dr: ['fire'] } } }), false);
});

test('worn items reach movement, senses and spell attacks', async () => {
  const { prepMovement } = await import('../scripts/prepare-data.mjs');
  const { spellcastingStats } = await import('../scripts/magic-initiate.mjs');
  const sd = { attributes: { movement: { walk: 9, climb: 0, swim: 0, climbAsWalk: 1 }, senses: { darkvision: 0, darkvisionBonus: 18 } } };
  prepMovement(sd, [{ type: 'race', data: { movement: { walk: 9 }, senses: { darkvision: 18 } } }]);
  assert.equal(sd.attributes.movement.effective.climb, 9);
  assert.equal(sd.attributes.movement.effective.swim, 0);
  assert.equal(sd.attributes.senses.effective.darkvision, 36);
  const caster = { abilities: { cha: { modifier: 3 } }, attributes: { prof: { value: 2 }, spellcasting: { ability: 'int', itemAttack: 2, itemDc: 2 } } };
  assert.deepEqual(spellcastingStats(caster, { spellcastingAbility: 'cha' }), { ability: 'cha', dc: 15, attackBonus: 7 });
});
