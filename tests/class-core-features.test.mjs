import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../scripts/class-core-features.mjs';

const klass = (classIdentifier, levels) => ({ type: 'class', data: { classIdentifier, levels } });
const feat = (classIdentifier, identifier, data = {}) => ({ id: identifier, type: 'feature', data: { classIdentifier, identifier, ...data } });

test('spell damage features add their modifier only to the spells they name', () => {
  const mods = { int: 4, cha: 3 };
  const wizard = [klass('wizard', 10), feat('wizard', 'evocacao-potencializada')];
  const fireball = { spellLevel: 3, school: 'evocation', sourceClassIdentifier: 'wizard' };
  assert.deepEqual(core.spellDamageFeatureBonuses(wizard, fireball, ['fire'], mods).map((b) => b.value), [4]);
  assert.deepEqual(core.spellDamageFeatureBonuses(wizard, { ...fireball, school: 'necromancy' }, [], mods), []);
  assert.deepEqual(core.spellDamageFeatureBonuses(wizard, { ...fireball, itemCast: {} }, [], mods), []);
  const warlock = [klass('warlock', 2), feat('warlock', 'eldritch-invocations', { selectedInvocationIdentifiers: ['agonizing-blast'] })];
  assert.deepEqual(core.spellDamageFeatureBonuses(warlock, { spellLevel: 0, sourceClassIdentifier: 'warlock' }, ['force'], mods).map((b) => b.value), [3]);
  const sorcerer = [klass('sorcerer', 6), feat('sorcerer', 'elemental-affinity', { selectedOption: 'fire' })];
  assert.equal(core.spellDamageFeatureBonuses(sorcerer, fireball, ['Fire'], mods).length, 1);
  assert.equal(core.spellDamageFeatureBonuses(sorcerer, fireball, ['cold'], mods).length, 0);
});

test('Foe Slayer upgrades only Hunter\'s Mark', () => {
  const ranger = [klass('ranger', 20), feat('ranger', 'foe-slayer')];
  assert.equal(core.foeSlayerFormula(ranger, 'Marca do Predador', '1d6'), '1d10');
  assert.equal(core.foeSlayerFormula(ranger, 'Fireball', '8d6'), '8d6');
});

test('Life Domain healing needs a spell slot and maximizes dice at level 17', () => {
  const life = (level) => [klass('cleric', level), feat('cleric', 'disciple-of-life'), feat('cleric', 'blessed-healer'), feat('cleric', 'supreme-healing')];
  assert.deepEqual(core.clericHealing(life(3), '2d8 + 3', { slotLevel: 1 }), { formula: '2d8 + 3 + 3', casterHealing: 0 });
  assert.deepEqual(core.clericHealing(life(6), '2d8', { slotLevel: 2 }), { formula: '2d8 + 4', casterHealing: 4 });
  assert.deepEqual(core.clericHealing(life(17), '2d8', { slotLevel: 0 }), { formula: '16', casterHealing: 0 });
  assert.equal(core.clericHealing(life(17), '2d8', { slotLevel: 1, itemCast: true }).formula, '2d8');
});

test('Aura of Protection: minimum +1, range by level, off while Incapacitated', () => {
  const paladin = (level) => [klass('paladin', level), feat('paladin', 'aura-de-protecao'), ...(level >= 18 ? [feat('paladin', 'aura-expandida')] : [])];
  assert.deepEqual(core.auraOfProtection(paladin(6), -1), { bonus: 1, rangeFeet: 10 });
  assert.deepEqual(core.auraOfProtection(paladin(18), 5), { bonus: 5, rangeFeet: 30 });
  assert.equal(core.auraOfProtection(paladin(6), 3, true), null);
  assert.equal(core.auraOfProtection(paladin(5), 3), null);
});

test('token distance converts metric grids to feet and refuses unmeasurable cases', () => {
  const at = (x, y, stageId = 's') => ({ x, y, stageId });
  assert.equal(core.tokenDistanceFeet(at(0, 0), at(100, 50), { gridSize: 50, gridDistance: 5, gridUnit: 'ft' }), 10);
  assert.equal(core.tokenDistanceFeet(at(0, 0), at(100, 0), { gridSize: 50, gridDistance: 1.5, gridUnit: 'm' }), 10);
  assert.equal(core.tokenDistanceFeet(at(0, 0), at(1, 1, 'other'), { gridSize: 50, gridDistance: 5 }), null);
  assert.equal(core.tokenDistanceFeet(at(0, 0), at(1, 1), { gridSize: 50 }), null);
});

test('defensive reactions require attack damage, a free Reaction and the right damage type', () => {
  const monk = [klass('monk', 5), feat('monk', 'defletir-ataques')];
  const open = { attackDamage: true, reactionReady: true };
  assert.deepEqual(core.defensiveReactions(monk, { ...open, types: ['fire', 'slashing'] }), ['deflect-attacks']);
  assert.deepEqual(core.defensiveReactions(monk, { ...open, types: ['fire'] }), []);
  assert.deepEqual(core.defensiveReactions([klass('monk', 13), monk[1], feat('monk', 'deflect-energy')], { ...open, types: ['fire'] }), ['deflect-attacks']);
  const rogue = [klass('rogue', 5), feat('rogue', 'esquiva-sobrenatural')];
  assert.deepEqual(core.defensiveReactions(rogue, open), ['uncanny-dodge']);
  assert.deepEqual(core.defensiveReactions(rogue, { ...open, attackDamage: false }), []);
  assert.deepEqual(core.defensiveReactions(rogue, { ...open, reactionReady: false }), []);
  assert.equal(core.defensiveReductionAmount('uncanny-dodge', { amount: 9 }), 5);
  assert.equal(core.defensiveReductionAmount('deflect-attacks', { amount: 30, d10: 4, dexterityModifier: 3, monkLevel: 5 }), 12);
  assert.deepEqual(core.reduceIncomingDamage(10, [{ type: 'a', amount: 4 }, { type: 'b', amount: 6 }], 5),
    { amount: 5, components: [{ type: 'a', amount: 0 }, { type: 'b', amount: 5 }] });
});

test('Martial Arts die needs no armor and only Monk weapons, and never lowers a weapon die', () => {
  const monk = [klass('monk', 5), feat('monk', 'artes-marciais')];
  const weapon = (weaponType, properties) => ({ type: 'weapon', data: { equipped: true, weaponType, rangeType: 'melee', properties } });
  assert.equal(core.martialArtsDie(monk), 'd8');
  assert.equal(core.martialArtsDie([...monk, weapon('martialM', ['Finesse', 'Light'])]), 'd8');
  assert.equal(core.martialArtsDie([...monk, weapon('martialM', ['Heavy'])]), null);
  assert.equal(core.martialArtsDie([...monk, { type: 'armor', data: { equipped: true, armorType: 'shield' } }]), null);
  assert.equal(core.martialWeaponFormula('1d6', 'd8'), '1d8');
  assert.equal(core.martialWeaponFormula('1d10', 'd8'), '1d10');
});

test('Cunning Strike pays its dice and respects the effect limit', () => {
  const rogue = (level) => [klass('rogue', level), feat('rogue', 'cunning-strike'), feat('rogue', 'improved-cunning-strike'), feat('rogue', 'devious-strikes')];
  assert.equal(core.planCunningStrike(rogue(5), 3, ['trip']).dice, 2);
  assert.equal(core.planCunningStrike(rogue(5), 3, ['trip', 'poison']), null);
  assert.equal(core.planCunningStrike(rogue(11), 6, ['trip', 'poison']).dice, 4);
  assert.equal(core.planCunningStrike(rogue(11), 6, ['knock-out']), null);
  assert.equal(core.planCunningStrike(rogue(14), 7, ['knock-out', 'daze']), null);
  assert.equal(core.planCunningStrike(rogue(14), 7, ['knock-out']).dice, 1);
});

test('Brutal Strike grows at levels 13 and 17', () => {
  const barbarian = (level) => core.brutalStrikeState([klass('barbarian', level), feat('barbarian', 'golpe-brutal')]);
  assert.equal(barbarian(8), null);
  assert.deepEqual(barbarian(9).effects, ['forceful', 'hamstring']);
  assert.deepEqual([barbarian(13).effects.length, barbarian(13).dice], [4, 1]);
  assert.deepEqual([barbarian(17).dice, barbarian(17).maximum], [2, 2]);
});
