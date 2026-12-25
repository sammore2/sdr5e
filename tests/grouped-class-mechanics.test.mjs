import test from 'node:test';
import assert from 'node:assert/strict';
import { syncedClassUsePool } from '../scripts/class-use-pools.mjs';
import { restoredFeatureUses } from '../scripts/rage-mechanics.mjs';
import { draconicResilienceHitPoints, elusiveBlocksAdvantage, hasRoving } from '../scripts/grouped-passives.mjs';
import { classKnowledgeOrderCheckBonus, unarmoredDefenseOptions } from '../scripts/class-feature-mechanics.mjs';
import { composeAttackConditionModifiers } from '../scripts/advantage-mechanics.mjs';
import { prepMovement, prepSkills } from '../scripts/prepare-data.mjs';
import { innateSorceryActivation, innateSorceryActive, innateSorceryApplies } from '../scripts/innate-sorcery.mjs';
import { spellcastingStats } from '../scripts/magic-initiate.mjs';
import { resolveWizardSpellMasteryChoices } from '../scripts/wizard-spell-mechanics.mjs';
import { masteryForTacticalAttack, tacticalMasterChoices } from '../scripts/weapon-mastery.mjs';
import { planMagicalCunningAction } from '../scripts/pact-recovery-action.mjs';
import { classFeatureToSupersede } from '../scripts/class-feature-grants.mjs';
import { attacksPerAttackAction } from '../scripts/extra-attack-mechanics.mjs';

const klass = (classIdentifier, levels) => ({ type: 'class', data: { classIdentifier, levels } });
const feature = (classIdentifier, identifier, levelGained) => ({
  type: 'feature', data: { classIdentifier, identifier, levelGained },
});

test('Fighter attack tiers replace equivalent Libro del Jugador records and require the granted feature', () => {
  const previous = feature('fighter', 'ataque-extra', 5);
  const higher = { classIdentifier: 'fighter', identifier: 'dois-ataques-extras', levelGained: 11, source: 'Livro do Jogador 2024 (5.5e)' };
  assert.equal(classFeatureToSupersede(higher, [previous]), previous);
  assert.equal(attacksPerAttackAction([klass('fighter', 11), { type: 'feature', data: higher }]), 3);
  assert.equal(attacksPerAttackAction([klass('fighter', 11), feature('fighter', 'second-wind', 1)]), 1);
});

test('localized knowledge orders add the prepared bonus once to the appropriate Intelligence skills', () => {
  const cleric = feature('cleric', 'ordem-divina', 1);
  cleric.data.selectedOrder = 'thaumaturge';
  const druid = feature('druid', 'ordem-primal', 1);
  druid.data.selectedOrder = 'magician';
  const items = [cleric, druid, structuredClone(cleric)];
  const data = { abilities: { int: { modifier: 2 }, wis: { modifier: 3 } },
    skills: { arcana: { ability: 'int' }, religion: { ability: 'int' }, nature: { ability: 'wis' } } };
  prepSkills(data, 2, items);
  assert.equal(data.skills.arcana.total, 8);
  assert.equal(data.skills.religion.total, 5);
  assert.equal(data.skills.nature.total, 3);
  assert.equal(classKnowledgeOrderCheckBonus(items, 'arcana', 'str', 3), 0);
});

test('Magical Cunning recovers Pact Magic only and consumes its long-rest allowance', () => {
  const cunning = { ...feature('warlock', 'astucia-magica', 2), id: 'rite' };
  const master = feature('warlock', 'mestre-mistico', 20);
  const actor = { items: [klass('warlock', 20), cunning], flags: { other: 3 },
    systemData: { resources: { spellSlots: { 1: { value: 0, max: 4 } }, pactMagic: { max: 4, value: 1, spellLevel: 5 } } } };
  const plan = planMagicalCunningAction(actor, 'rite');
  assert.equal(plan.recovered, 2);
  assert.deepEqual(plan.patch, { systemData: { resources: { pactMagic: { max: 4, value: 3, spellLevel: 5 } } },
    flags: { other: 3, srd5e: { magicalCunningUsed: true } } });
  assert.equal(planMagicalCunningAction({ ...actor, items: [...actor.items, master] }, 'rite').recovered, 3);
  assert.equal(planMagicalCunningAction({ ...actor, flags: plan.patch.flags }, 'rite').eligible, false);
  actor.systemData.resources.pactMagic.needsReview = true;
  assert.equal(planMagicalCunningAction(actor, 'rite').patch, null);
});

test('class use pools scale by the correct class level and preserve spent uses on older localized records', () => {
  const cleric = { classIdentifier: 'cleric', identifier: 'canalizar-divindade', uses: { max: 2, value: 0 } };
  const pool = syncedClassUsePool(cleric, [klass('cleric', 6), klass('paladin', 12)]);
  assert.deepEqual(pool, { max: 3, value: 1, recovery: 'lr', shortRestRestore: 1 });
  assert.equal(restoredFeatureUses(pool, 'short'), 2);
  assert.equal(restoredFeatureUses(pool, 'long'), 3);
  assert.equal(syncedClassUsePool({ classIdentifier: 'paladin', identifier: 'canalizar-divindade' }, [klass('paladin', 2)]), null);
  assert.equal(syncedClassUsePool({ classIdentifier: 'paladin', identifier: 'canalizar-divindade' }, [klass('paladin', 11)]).max, 3);
  assert.equal(syncedClassUsePool({ classIdentifier: 'druid', identifier: 'forma-selvagem' }, [klass('druid', 17)]).max, 4);
});

test('Roving grants climb and swim from speed and the walking bonus derives only with eligible armor', () => {
  const roving = feature('ranger', 'errante', 6);
  assert.equal(hasRoving([klass('ranger', 5), roving]), false);
  const items = [klass('ranger', 6), roving];
  const data = { attributes: { armor: { category: 'light' }, movement: { walk: 9, swim: 15 } } };
  prepMovement(data, items);
  assert.equal(data.attributes.movement.effective.walk, 12);
  assert.equal(data.attributes.movement.effective.climb, 12);
  assert.equal(data.attributes.movement.effective.swim, 15);
  data.attributes.armor.category = 'heavy';
  prepMovement(data, items);
  assert.equal(data.attributes.movement.effective.walk, 9);
  assert.equal(data.attributes.movement.effective.climb, 9);
});

test('Draconic Resilience scales by Sorcerer level and offers its own unarmored AC formula', () => {
  const items = [klass('sorcerer', 4), klass('fighter', 5), feature('sorcerer', 'resiliencia-draconica', 3)];
  assert.equal(draconicResilienceHitPoints(items), 4);
  assert.deepEqual(unarmoredDefenseOptions(items, { dexterityModifier: 2, charismaModifier: 4 }),
    [{ classIdentifier: 'sorcerer', baseAC: 16 }]);
  assert.deepEqual(unarmoredDefenseOptions(items, { bodyArmorWorn: true }), []);
});

test('Elusive removes advantage sources without cancelling disadvantage and stops while incapacitated', () => {
  const items = [klass('rogue', 18), feature('rogue', 'elusivo', 18)];
  assert.equal(elusiveBlocksAdvantage(items), true);
  assert.equal(elusiveBlocksAdvantage(items, ['stunned']), false);
  assert.equal(composeAttackConditionModifiers(1, ['poisoned'], false, false, ['restrained'], 0, 2,
    { blocksAttackAdvantage: true }), -1);
});

test('Innate Sorcery tracks ten combat rounds and modifies only Sorcerer spells', () => {
  const combat = { id: 'combat', round: 2, currentTurn: 1, combatants: [{ id: 'other' }, { id: 'sorcerer' }] };
  const innate = feature('sorcerer', 'feiticaria-inata', 1);
  innate.data.innateSorcery = innateSorceryActivation(combat, 500);
  const items = [klass('sorcerer', 1), innate];
  assert.equal(syncedClassUsePool(innate.data, items).shortRestRestore, 0);
  assert.equal(innateSorceryActive(items, null, 60_499), true);
  assert.equal(innateSorceryActive(items, null, 60_500), false);
  assert.equal(innateSorceryActive(items, { ...combat, round: 12, currentTurn: 0 }, 100_000), true);
  assert.equal(innateSorceryActive(items, { ...combat, round: 12 }, 100_000), false);
  const data = { abilities: { cha: { modifier: 3 } }, attributes: { prof: { value: 2 } } };
  const spell = { sourceClassIdentifier: 'sorcerer' };
  assert.equal(innateSorceryApplies(spell, items, combat), true);
  assert.equal(spellcastingStats(data, spell, items, combat).dc, 14);
  assert.equal(innateSorceryApplies({ ...spell, sourceClassIdentifier: 'bard' }, items, combat), false);
  assert.equal(innateSorceryApplies({ ...spell, itemCast: {} }, items, combat), false);
});

test('Wizard Spell Mastery accepts single-action casting times from the Livro do Jogador', () => {
  const spell = (id, spellLevel, castingTime) => ({
    id, type: 'spell', data: { sourceClassIdentifier: 'wizard', wizardSpellbook: true, classes: ['wizard'], spellLevel, castingTime },
  });
  const book = [spell('one', 1, 'Ação'), spell('two', 2, 'Uma ação'), spell('bonus', 2, 'Ação Bônus')];
  assert.equal(resolveWizardSpellMasteryChoices(18, book, 'one', 'two').valid, true);
  assert.equal(resolveWizardSpellMasteryChoices(18, book, 'one', 'bonus').valid, false);
});

test('Tactical Master overrides a mastered localized weapon only for that attack', () => {
  const saved = feature('fighter', 'maestria-em-arma', 1);
  saved.data.masteredWeaponIdentifiers = ['quarterstaff', 'greatsword', 'dagger', 'greatclub'];
  const talent = feature('fighter', 'mestre-tatico', 9);
  const items = [klass('fighter', 9), saved, talent];
  const staff = { name: 'Cajado', data: { identifier: 'cajado' } };
  const proficiencies = ['simpleM', 'martialM'];
  const base = masteryForTacticalAttack(items, staff, proficiencies);
  assert.equal(base.property, 'topple');
  assert.deepEqual(tacticalMasterChoices(items, base), ['topple', 'push', 'sap', 'slow']);
  assert.equal(masteryForTacticalAttack(items, staff, proficiencies, 'sap').tacticalReplacement, true);
  assert.equal(masteryForTacticalAttack(items, staff, proficiencies).property, 'topple');
  assert.equal(masteryForTacticalAttack([klass('fighter', 8), saved, talent], staff, proficiencies, 'sap'), null);
  assert.equal(masteryForTacticalAttack(items, { data: { identifier: 'malho' } }, proficiencies, 'sap'), null);
});
