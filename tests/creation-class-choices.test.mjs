import test from 'node:test';
import assert from 'node:assert/strict';
import {
  creationClassChoiceKinds, emptyCreationClassChoices, resolveCreationClassChoices, rogueExpertiseCount, wizardScholarOptions,
} from '../scripts/creation-class-choices.mjs';

const SRD = 'SRD 5.2 (CC-BY-4.0)';
const archery = { id: 'f1', name: 'Archery', data: { identifier: 'archery', source: SRD,
  description: 'Category: Fighting Style Feat\nPrerequisite: Fighting Style Feature\n\n+2 ranged.' } };
const alert = { id: 'f2', name: 'Alert', data: { identifier: 'alert', source: SRD, description: 'Category: Origin Feat' } };
const guidance = { id: 's1', name: 'Guidance', type: 'spell', data: { identifier: 'guidance', spellLevel: 0, classes: ['cleric', 'druid'], source: SRD } };
const light = { id: 's2', name: 'Light', type: 'spell', data: { identifier: 'light', spellLevel: 0, classes: ['cleric'], source: SRD } };

test('choice steps follow class and level', () => {
  assert.deepEqual(creationClassChoiceKinds('fighter', 1), ['fighting-style']);
  assert.deepEqual(creationClassChoiceKinds('wizard', 1), []);
  assert.deepEqual(creationClassChoiceKinds('wizard', 2), ['wizard-scholar']);
  assert.deepEqual(creationClassChoiceKinds('monk', 5), []);
  assert.equal(rogueExpertiseCount(5), 2);
  assert.equal(rogueExpertiseCount(6), 4);
});

test('fighter must pick a Fighting Style feat, not any feat', () => {
  const base = { classIdentifier: 'fighter', level: 1, fightingStyleEntries: [archery, alert] };
  assert.equal(resolveCreationClassChoices({ ...base, selection: { fightingStyle: 'f2' } }).valid, false);
  const ok = resolveCreationClassChoices({ ...base, selection: { fightingStyle: 'f1' } });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.featurePatches['fighting-style'], { selectedFightingStyleIdentifier: 'archery' });
  assert.equal(ok.items[0].type, 'feat');
});

test('Divine Order: Protector adds martial weapons and heavy armor; Thaumaturge adds a cantrip', () => {
  const protector = resolveCreationClassChoices({ classIdentifier: 'cleric', level: 1, selection: { divineOrder: 'protector' } });
  assert.equal(protector.valid, true);
  assert.deepEqual(protector.weapons, ['martialM', 'martialR']);
  assert.deepEqual(protector.armor, ['heavy']);
  const noCantrip = resolveCreationClassChoices({ classIdentifier: 'cleric', level: 1, selection: { divineOrder: 'thaumaturge' }, spellEntries: [light] });
  assert.equal(noCantrip.valid, false);
  const duplicate = resolveCreationClassChoices({ classIdentifier: 'cleric', level: 1,
    selection: { divineOrder: 'thaumaturge', divineOrderCantrip: 's2' }, spellEntries: [light], baseCantripIds: ['s2'] });
  assert.equal(duplicate.valid, false);
  const thaum = resolveCreationClassChoices({ classIdentifier: 'cleric', level: 1,
    selection: { divineOrder: 'thaumaturge', divineOrderCantrip: 's2' }, spellEntries: [light] });
  assert.equal(thaum.valid, true);
  assert.equal(thaum.items[0].data.divineOrderCantrip, true);
  assert.equal(thaum.featurePatches['divine-order'].selectedCantripIdentifier, 'light');
});

test('Primal Order: Warden adds martial weapons and medium armor', () => {
  const warden = resolveCreationClassChoices({ classIdentifier: 'druid', level: 1, selection: { primalOrder: 'warden' } });
  assert.deepEqual([warden.valid, warden.armor], [true, ['medium']]);
  const magician = resolveCreationClassChoices({ classIdentifier: 'druid', level: 1,
    selection: { primalOrder: 'magician', primalOrderCantrip: 's1' }, spellEntries: [guidance] });
  assert.equal(magician.valid, true);
  assert.equal(magician.items[0].data.primalOrderCantrip, true);
});

test('Rogue Expertise uses proficient skills: two, then four from level 6', () => {
  const skills = ['stealth', 'sleightOfHand', 'perception', 'insight'];
  const lvl1 = resolveCreationClassChoices({ classIdentifier: 'rogue', level: 1, proficientSkills: skills,
    selection: { rogueExpertise: ['stealth', 'sleightOfHand'] } });
  assert.deepEqual(lvl1.expertise, ['stealth', 'sleightOfHand']);
  const notProficient = resolveCreationClassChoices({ classIdentifier: 'rogue', level: 1, proficientSkills: skills,
    selection: { rogueExpertise: ['stealth', 'arcana'] } });
  assert.equal(notProficient.valid, false);
  const lvl6 = resolveCreationClassChoices({ classIdentifier: 'rogue', level: 6, proficientSkills: skills,
    selection: { rogueExpertise: ['stealth', 'sleightOfHand'] } });
  assert.equal(lvl6.valid, false);
});

test('Warlock invocation and Wizard Scholar', () => {
  assert.equal(resolveCreationClassChoices({ classIdentifier: 'warlock', level: 1, selection: emptyCreationClassChoices() }).valid, false);
  const warlock = resolveCreationClassChoices({ classIdentifier: 'warlock', level: 1, selection: { invocation: 'pact-of-the-tome' } });
  assert.equal(warlock.featurePatches['eldritch-invocations'].selectedInvocationIdentifier, 'pact-of-the-tome');
  assert.deepEqual(wizardScholarOptions(['arcana', 'stealth']), { options: ['arcana'], fallback: false });
  const scholar = resolveCreationClassChoices({ classIdentifier: 'wizard', level: 2, proficientSkills: ['arcana'], selection: { scholarSkill: 'history' } });
  assert.equal(scholar.valid, false);
  const fallback = resolveCreationClassChoices({ classIdentifier: 'wizard', level: 2, proficientSkills: [], selection: { scholarSkill: 'history' } });
  assert.deepEqual([fallback.valid, fallback.grantedSkills], [true, ['history']]);
});
