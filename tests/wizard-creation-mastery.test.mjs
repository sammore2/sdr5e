import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveWizardCreationMastery, wizardMasteryFeaturePatches } from '../scripts/wizard-spell-mechanics.mjs';

const entry = (id, spellLevel, castingTime = '1 action') => ({ id, name: id, data: { spellLevel, castingTime, classes: ['wizard'] } });
const book = [entry('shield', 1, '1 reaction'), entry('magic-missile', 1), entry('misty-step', 2, '1 bonus action'),
  entry('invisibility', 2), entry('fireball', 3), entry('counterspell', 3, '1 reaction'), entry('fly', 3)];

test('Spell Mastery needs action-cast level 1 and 2 spellbook spells; Signature needs two level 3 spells', () => {
  const at18 = resolveWizardCreationMastery(18, book, { levelOne: 'magic-missile', levelTwo: 'invisibility' });
  assert.equal(at18.valid, true);
  assert.deepEqual(at18.options.levelOne.map((item) => item.id), ['magic-missile']);
  assert.equal(resolveWizardCreationMastery(18, book, { levelOne: 'shield', levelTwo: 'invisibility' }).valid, false);
  assert.equal(resolveWizardCreationMastery(20, book, { levelOne: 'magic-missile', levelTwo: 'invisibility', signature: ['fireball', ''] }).valid, false);
  const at20 = resolveWizardCreationMastery(20, book, { levelOne: 'magic-missile', levelTwo: 'invisibility', signature: ['fireball', 'fly'] });
  assert.deepEqual(at20.names, { levelOne: 'magic-missile', levelTwo: 'invisibility', signature: ['fireball', 'fly'] });
  assert.equal(resolveWizardCreationMastery(17, book, {}).valid, true);
});

test('feature patches use the created spellbook item ids', () => {
  const items = ['magic-missile', 'invisibility', 'fireball', 'fly'].map((name, index) => ({ id: `i${index}`, name, type: 'spell', data: { wizardSpellbook: true } }));
  const patches = wizardMasteryFeaturePatches({ levelOne: 'magic-missile', levelTwo: 'invisibility', signature: ['fireball', 'fly'] }, items);
  assert.deepEqual(patches['spell-mastery'], { levelOneSpellId: 'i0', levelTwoSpellId: 'i1' });
  assert.deepEqual(patches['signature-spells'].signatureSpellIds, ['i2', 'i3']);
  assert.deepEqual(wizardMasteryFeaturePatches(undefined, items), {});
  assert.throws(() => wizardMasteryFeaturePatches({ levelOne: 'x', levelTwo: 'y' }, items));
});
