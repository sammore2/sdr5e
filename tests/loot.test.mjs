import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../scripts/loot.mjs', import.meta.url), 'utf8').replace(/^import .*$/gm, '');
const { findThievesTools } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
const manifest = JSON.parse(readFileSync(new URL('../ruleset.json', import.meta.url), 'utf8'));

test('thieves tools are found by identifier or by name, in both languages', () => {
  assert.ok(findThievesTools([{ name: 'x', data: { identifier: 'thieves-tools' } }]));
  assert.ok(findThievesTools([{ name: "Thieves' Tools" }]));
  assert.ok(findThievesTools([{ name: 'Ferramentas de ladrão' }]));
  assert.equal(findThievesTools([{ name: 'Rope' }]), null);
});

test('every label of the loot block exists in both languages', () => {
  for (const lang of ['en', 'pt-BR']) {
    const texts = JSON.parse(readFileSync(new URL(`../lang/${lang}.json`, import.meta.url), 'utf8'));
    for (const { label } of [...manifest.loot.coins, ...manifest.loot.checks]) {
      assert.equal(typeof label.split('.').reduce((o, k) => o?.[k], texts), 'string', `${lang} ${label}`);
    }
  }
});
