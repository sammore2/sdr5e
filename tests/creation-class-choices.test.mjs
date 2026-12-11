import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actorClassChoiceContext, applyClassChoiceInput, classChoiceOptions, classChoiceSlots, INVOCATIONS_BY_LEVEL, resolveClassChoices,
} from '../scripts/creation-class-choices.mjs';

const SRD = 'SRD 5.2 (CC-BY-4.0)';
const style = (identifier, name) => ({ id: identifier, name, data: { identifier, source: SRD,
  description: 'Category: Fighting Style Feat\nPrerequisite: Fighting Style Feature\n\nBenefit.' } });
const archery = style('archery', 'Archery');
const defense = style('defense', 'Defense');
const spell = (id, classes, extra = {}) => ({ id, name: id, type: 'spell', data: { identifier: id, spellLevel: 0, classes, source: SRD, ...extra } });
const light = spell('light', ['cleric']);
const guidance = spell('guidance', ['cleric', 'druid']);
const sacredFlame = spell('sacred-flame', ['cleric'], { damage: { formula: '1d8' } });
const eldritchBlast = spell('eldritch-blast', ['warlock'], { damage: { formula: '1d10' }, description: 'Make a ranged spell attack.' });
const pick = (...values) => ({ values, cantrips: [] });
const ids = (slots) => slots.map((slot) => `${slot.id}:${slot.count}`);

test('slots follow class, level range and subclass', () => {
  assert.deepEqual(ids(classChoiceSlots('fighter', 0, 1)), ['fighter-fighting-style:1']);
  assert.deepEqual(ids(classChoiceSlots('fighter', 0, 7)), ['fighter-fighting-style:1']);
  assert.deepEqual(ids(classChoiceSlots('fighter', 6, 7, 'Champion')), ['champion-additional-fighting-style:1']);
  assert.deepEqual(ids(classChoiceSlots('rogue', 0, 6)), ['rogue-expertise-1:2', 'rogue-expertise-6:2']);
  assert.deepEqual(ids(classChoiceSlots('rogue', 5, 6)), ['rogue-expertise-6:2']);
  assert.deepEqual(ids(classChoiceSlots('ranger', 1, 2)), ['ranger-fighting-style:1', 'ranger-deft-explorer-expertise:1', 'ranger-deft-explorer-languages:2']);
  assert.deepEqual(ids(classChoiceSlots('sorcerer', 0, 10)), ['sorcerer-metamagic:4']);
  assert.deepEqual(ids(classChoiceSlots('sorcerer', 10, 11)), []);
  assert.deepEqual(ids(classChoiceSlots('warlock', 0, 5)), ['warlock-invocations:5']);
  assert.deepEqual(ids(classChoiceSlots('warlock', 4, 5)), ['warlock-invocations:2']);
  assert.deepEqual(ids(classChoiceSlots('monk', 0, 20)), []);
  assert.equal(INVOCATIONS_BY_LEVEL[20], 10);
});

test('fighting style: Fighter takes a feat; Paladin may take Blessed Warrior with two Cleric cantrips', () => {
  const fighter = classChoiceSlots('fighter', 0, 1);
  const ok = resolveClassChoices(fighter, { 'fighter-fighting-style': pick('archery') }, { fightingStyleEntries: [archery, defense] });
  assert.equal(ok.valid, true);
  assert.equal(ok.items[0].type, 'feat');
  assert.deepEqual(ok.featurePatches['fighting-style'], { selectedFightingStyleIdentifier: 'archery' });
  const paladin = classChoiceSlots('paladin', 0, 2);
  const missing = resolveClassChoices(paladin, { 'paladin-fighting-style': { values: ['blessed-warrior'], cantrips: ['light'] } },
    { spellEntries: [light, guidance] });
  assert.equal(missing.valid, false);
  const warrior = resolveClassChoices(paladin, { 'paladin-fighting-style': { values: ['blessed-warrior'], cantrips: ['light', 'guidance'] } },
    { spellEntries: [light, guidance] });
  assert.equal(warrior.valid, true);
  assert.equal(warrior.items.filter((item) => item.type === 'spell').length, 2);
});

test('Champion cannot repeat an owned Fighting Style', () => {
  const slot = classChoiceSlots('fighter', 6, 7, 'Champion')[0];
  const options = classChoiceOptions(slot, { fightingStyleEntries: [archery, defense], ownedFightingStyles: ['archery'] });
  assert.deepEqual(options.map((option) => option.value), ['defense']);
});

test('Divine Order Protector proficiencies and Thaumaturge cantrip', () => {
  const slots = classChoiceSlots('cleric', 0, 1);
  const protector = resolveClassChoices(slots, { 'cleric-divine-order': pick('protector') });
  assert.deepEqual([protector.valid, protector.weapons, protector.armor], [true, ['martialM', 'martialR'], ['heavy']]);
  const thaum = resolveClassChoices(slots, { 'cleric-divine-order': { values: ['thaumaturge'], cantrips: ['light'] } },
    { spellEntries: [light], baseCantripIds: [] });
  assert.equal(thaum.valid, true);
  assert.equal(thaum.items[0].data.divineOrderCantrip, true);
  const dup = resolveClassChoices(slots, { 'cleric-divine-order': { values: ['thaumaturge'], cantrips: ['light'] } },
    { spellEntries: [light], baseCantripIds: ['light'] });
  assert.equal(dup.valid, false);
});

test('Expertise slots cannot pick the same skill twice or a non-proficient one', () => {
  const slots = classChoiceSlots('rogue', 0, 6);
  const ctx = { proficientSkills: ['stealth', 'sleightOfHand', 'perception', 'insight', 'acrobatics'] };
  const twice = resolveClassChoices(slots, { 'rogue-expertise-1': pick('stealth', 'perception'), 'rogue-expertise-6': pick('stealth', 'insight') }, ctx);
  assert.equal(twice.valid, false);
  const ok = resolveClassChoices(slots, { 'rogue-expertise-1': pick('stealth', 'perception'), 'rogue-expertise-6': pick('insight', 'acrobatics') }, ctx);
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.expertise, ['stealth', 'perception', 'insight', 'acrobatics']);
  assert.deepEqual(ok.featurePatches.expertise.selectedExpertiseSkills, ['stealth', 'perception', 'insight', 'acrobatics']);
  const already = classChoiceOptions(slots[0], { ...ctx, expertiseSkills: ['stealth'] }, {});
  assert.equal(already.some((option) => option.value === 'stealth'), false);
});

test('Ranger Deft Explorer: one Expertise and two new languages', () => {
  const slots = classChoiceSlots('ranger', 1, 2).filter((slot) => slot.kind !== 'fighting-style');
  const ctx = { proficientSkills: ['survival'], knownLanguages: ['Common', 'Elvish'] };
  const known = resolveClassChoices(slots, { 'ranger-deft-explorer-expertise': pick('survival'), 'ranger-deft-explorer-languages': pick('Elvish', 'Dwarvish') }, ctx);
  assert.equal(known.valid, false);
  const ok = resolveClassChoices(slots, { 'ranger-deft-explorer-expertise': pick('survival'), 'ranger-deft-explorer-languages': pick('Dwarvish', 'Draconic') }, ctx);
  assert.deepEqual([ok.valid, ok.languages, ok.expertise], [true, ['Dwarvish', 'Draconic'], ['survival']]);
});

test('Primal Knowledge and Lore Bonus Proficiencies grant new skills only', () => {
  const barbarian = classChoiceSlots('barbarian', 2, 3);
  assert.equal(resolveClassChoices(barbarian, { 'barbarian-primal-knowledge': pick('arcana') }, { proficientSkills: [] }).valid, false);
  const ok = resolveClassChoices(barbarian, { 'barbarian-primal-knowledge': pick('survival') }, { proficientSkills: ['athletics'] });
  assert.deepEqual(ok.grantedSkills, ['survival']);
  const lore = classChoiceSlots('bard', 2, 3, 'College of Lore');
  const loreOk = resolveClassChoices(lore, { 'lore-bonus-proficiencies': pick('arcana', 'history', 'nature') }, { proficientSkills: [] });
  assert.equal(loreOk.valid, true);
  assert.deepEqual(loreOk.subclassPatches['lore-bonus-proficiencies'], { skills: ['arcana', 'history', 'nature'] });
});

test('Warlock invocations respect level, pact and cantrip prerequisites', () => {
  const [slot] = classChoiceSlots('warlock', 0, 5);
  const ctx = { classLevel: 5, warlockCantrips: [] };
  const options = classChoiceOptions(slot, ctx, { [slot.id]: pick() });
  assert.equal(options.some((option) => option.value === 'witch-sight'), false);
  assert.equal(options.find((option) => option.value === 'thirsting-blade').disabled, true);
  assert.equal(options.find((option) => option.value === 'agonizing-blast').disabled, true);
  const withBlade = classChoiceOptions(slot, { ...ctx, warlockCantrips: [eldritchBlast] }, { [slot.id]: pick('pact-of-the-blade') });
  assert.equal(withBlade.find((option) => option.value === 'thirsting-blade').disabled, false);
  assert.equal(withBlade.find((option) => option.value === 'repelling-blast').disabled, false);
  const noAttack = classChoiceOptions(slot, { ...ctx, warlockCantrips: [sacredFlame] }, { [slot.id]: pick() });
  assert.equal(noAttack.find((option) => option.value === 'repelling-blast').disabled, true);
  const valid = resolveClassChoices([slot], { [slot.id]: pick('pact-of-the-blade', 'thirsting-blade', 'agonizing-blast', 'eldritch-mind', 'devils-sight') },
    { ...ctx, warlockCantrips: [eldritchBlast] });
  assert.equal(valid.valid, true);
  assert.equal(valid.featurePatches['eldritch-invocations'].selectedInvocationIdentifier, 'pact-of-the-blade');
  const orphan = resolveClassChoices([slot], { [slot.id]: pick('thirsting-blade', 'eldritch-mind', 'devils-sight', 'misty-visions', 'armor-of-shadows') }, ctx);
  assert.equal(orphan.valid, false);
});

test('fixed options and Metamagic', () => {
  const cleric7 = classChoiceSlots('cleric', 6, 7);
  assert.equal(resolveClassChoices(cleric7, { 'cleric-blessed-strikes': pick('potent-spellcasting') }).featurePatches['blessed-strikes'].selectedOption, 'potent-spellcasting');
  assert.equal(resolveClassChoices(cleric7, { 'cleric-blessed-strikes': pick('primal-strike') }).valid, false);
  const sorc = classChoiceSlots('sorcerer', 9, 10);
  const meta = resolveClassChoices(sorc, { 'sorcerer-metamagic': pick('quickened-spell', 'subtle-spell') }, { ownedMetamagic: ['careful-spell', 'twinned-spell'] });
  assert.equal(meta.valid, true);
  const repeat = resolveClassChoices(sorc, { 'sorcerer-metamagic': pick('careful-spell', 'subtle-spell') }, { ownedMetamagic: ['careful-spell'] });
  assert.equal(repeat.valid, false);
});

test('Level Up reads owned picks from the actor and applies form input', () => {
  const ctx = actorClassChoiceContext(
    { skills: { stealth: { proficient: true, multiplier: 2 }, insight: { proficient: true } }, classChoices: { 'sorcerer-metamagic': ['careful-spell'] } },
    [{ type: 'feature', system: { identifier: 'eldritch-invocations', selectedInvocationIdentifier: 'pact-of-the-blade' } }],
  );
  assert.deepEqual([ctx.proficientSkills, ctx.expertiseSkills, ctx.ownedInvocations, ctx.ownedMetamagic],
    [['stealth', 'insight'], ['stealth'], ['pact-of-the-blade'], ['careful-spell']]);
  const selection = {};
  applyClassChoiceInput(selection, 'classChoices.rogue-expertise-6', { type: 'checkbox', checked: true, value: 'insight' });
  applyClassChoiceInput(selection, 'classChoicesCantrip.paladin-fighting-style.1', { value: 'light' });
  assert.deepEqual(selection['rogue-expertise-6'].values, ['insight']);
  assert.equal(selection['paladin-fighting-style'].cantrips[1], 'light');
  assert.equal(applyClassChoiceInput(selection, 'hpMode', { value: 'x' }), false);
});
