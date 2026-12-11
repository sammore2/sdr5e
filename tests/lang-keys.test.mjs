import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
// Helpers that prepend a namespace to the key they receive.
const PREFIX_HELPERS = {
  localizeCharacterWizard: 'SDR5E.CharacterWizard.',
  localizeSlot: 'SDR5E.CharacterWizard.',
  localizeEncounter: 'SDR5E.Encounter.',
  localizeWizard: 'SDR5E.Wizard.LevelUp.',
  localizeSpell: 'SDR5E.Spellcasting.',
  localizeClassFeature: 'SDR5E.ClassFeatures.',
  localizeCombat: 'SDR5E.Combat.',
  localizeSpellDamage: 'SDR5E.Spell.',
  localizeItemUse: 'SDR5E.ItemUse.',
  localizeItemSpell: 'SDR5E.ItemSpell.',
};

function flatKeys(object, prefix = '', out = new Set()) {
  for (const [key, value] of Object.entries(object)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object') flatKeys(value, full, out);
    else out.add(full);
  }
  return out;
}

function sourceFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) sourceFiles(file, out);
    else if (/\.(mjs|hbs)$/.test(name)) out.push(file);
  }
  return out;
}

export function usedLangKeys() {
  const files = [...sourceFiles(path.join(root, 'scripts')), ...sourceFiles(path.join(root, 'templates')), path.join(root, 'srd5e.mjs')];
  const used = new Map();
  const helperCall = new RegExp(`\\b(${Object.keys(PREFIX_HELPERS).join('|')})\\(\\s*['"]([A-Za-z0-9_.]+)['"]`, 'g');
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const [, key] of text.matchAll(/['"`](SDR5E\.[A-Za-z0-9_.-]*[A-Za-z0-9_])['"`]/g)) if (!used.has(key)) used.set(key, file);
    for (const [, helper, key] of text.matchAll(helperCall)) {
      const full = PREFIX_HELPERS[helper] + key;
      if (!used.has(full)) used.set(full, file);
    }
  }
  return used;
}

for (const lang of ['pt-BR', 'en']) {
  test(`every SDR5E text key used in the code exists in lang/${lang}.json`, () => {
    const keys = flatKeys(JSON.parse(readFileSync(path.join(root, 'lang', `${lang}.json`), 'utf8')));
    const used = usedLangKeys();
    assert.ok(used.size > 400, `found ${used.size} keys; the scan is broken`);
    // A key that names a whole group (e.g. a prefix later joined with a variable) counts as present.
    const missing = [...used].filter(([key]) => !keys.has(key) && ![...keys].some((k) => k.startsWith(`${key}.`)))
      .map(([key, file]) => `${key}  (${path.relative(root, file)})`);
    assert.deepEqual(missing, []);
  });
}
