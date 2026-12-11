// Every class × level × subclass, and every background × human origin feat, checked against the
// real pack data: whatever the wizard offers must be completable and accepted by validation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  classChoiceCantrips, classChoiceOptions, classChoiceSlots, expandClassChoiceSlots, resolveClassChoices,
} from '../scripts/creation-class-choices.mjs';
import { isFeatEligibleForProgression } from '../scripts/progression.mjs';
import { normalizeFeatChoiceName } from '../scripts/species-mechanics.mjs';
import { backgroundMechanicsFor } from '../scripts/background-mechanics.mjs';
import { magicInitiateAllowedLists, isMagicInitiate } from '../scripts/magic-initiate.mjs';

const entries = (pack) => JSON.parse(readFileSync(new URL(`../packs/source/${pack}.json`, import.meta.url), 'utf8'))
  .tables.find((table) => table.name === 'entries').rows
  .map((row) => ({ id: row.id, name: row.name, type: row.type, imgUrl: row.imgUrl, data: JSON.parse(row.data || '{}') }));

const spells = entries('spells');
const feats = entries('feats');
const beasts = entries('monsters');
const subclasses = entries('subclasses');
const backgrounds = entries('backgrounds');
const CLASSES = ['barbarian', 'bard', 'cleric', 'druid', 'fighter', 'monk', 'paladin', 'ranger', 'rogue', 'sorcerer', 'warlock', 'wizard'];

/** Pick the first allowed options for every slot, the way a player clicking down the list would. */
function fillEverySlot(baseSlots, ctx) {
  const selection = {};
  for (let pass = 0; pass < 3; pass += 1) {
    const slots = expandClassChoiceSlots(baseSlots, selection);
    ctx.slotKinds = Object.fromEntries(slots.map((slot) => [slot.id, slot.kind]));
    for (const slot of slots) {
      if (selection[slot.id]) continue;
      const values = [];
      for (let index = 0; index < slot.count; index += 1) {
        const option = classChoiceOptions(slot, ctx, { ...selection, [slot.id]: { values, cantrips: [] } })
          .find((candidate) => !candidate.disabled && !values.includes(candidate.value));
        if (option) values.push(option.value);
      }
      const picker = classChoiceCantrips(slot, values[0], ctx.spellEntries, ctx.baseCantripIds);
      selection[slot.id] = { values, cantrips: picker.options.slice(0, picker.count).map((entry) => entry.id) };
    }
  }
  return selection;
}

test('every class choice at every level and subclass can be completed from the installed packs', () => {
  const failures = [];
  for (const classId of CLASSES) {
    const subclassNames = ['', ...subclasses.filter((entry) => entry.data.classIdentifier === classId).map((entry) => entry.name)];
    for (const subclassName of subclassNames) {
      for (let level = 1; level <= 20; level += 1) {
        const slots = classChoiceSlots(classId, 0, level, subclassName);
        if (!slots.length) continue;
        const ctx = {
          classLevel: level,
          proficientSkills: ['arcana', 'history', 'perception', 'stealth', 'insight', 'religion'],
          expertiseSkills: [], knownLanguages: ['common'], baseCantripIds: [], ownedSpellNames: [], warlockCantrips: [],
          spellEntries: spells, fightingStyleEntries: feats, beastEntries: beasts, originFeatEntries: feats,
        };
        const selection = fillEverySlot(slots, ctx);
        const result = resolveClassChoices(slots, selection, ctx);
        if (!result.valid) failures.push(`${classId} ${subclassName || '(no subclass)'} L${level}: ${JSON.stringify(result.errors)}`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('human Versatile: every origin feat the picker offers is accepted, for every background', () => {
  const originFeats = feats.filter((entry) => /Category:\s*Origin Feat/i.test(entry.data.description || ''));
  assert.ok(originFeats.length >= 4);
  for (const background of backgrounds) {
    const backgroundFeat = backgroundMechanicsFor(background.data)?.feat;
    assert.ok(backgroundFeat, `${background.name} has an origin feat`);
    for (const feat of originFeats) {
      const allowed = isFeatEligibleForProgression(feat, 1, { existingNames: [normalizeFeatChoiceName(backgroundFeat)] });
      const sameFeat = normalizeFeatChoiceName(feat.name) === normalizeFeatChoiceName(backgroundFeat);
      const repeatable = /(?:^|\n)Repeatable:\s*Yes/i.test(feat.data.description || '');
      // SRD 5.2: a feat is taken once unless its own text says Repeatable.
      assert.equal(allowed, !sameFeat || repeatable, `${background.name} + ${feat.name}`);
    }
  }
});

test('a second Magic Initiate always has a different spell list with enough spells', () => {
  for (const background of backgrounds) {
    const backgroundFeat = backgroundMechanicsFor(background.data)?.feat;
    if (!isMagicInitiate(backgroundFeat)) continue;
    const used = magicInitiateAllowedLists(backgroundFeat);
    const remaining = magicInitiateAllowedLists('Magic Initiate').filter((list) => !used.includes(list));
    assert.ok(remaining.length >= 1, background.name);
    for (const list of remaining) {
      const ofLevel = (level) => spells.filter((entry) => entry.data.classes?.includes(list) && Number(entry.data.spellLevel) === level);
      assert.ok(ofLevel(0).length >= 2, `${background.name}: ${list} cantrips`);
      assert.ok(ofLevel(1).length >= 1, `${background.name}: ${list} level 1 spells`);
    }
  }
});
