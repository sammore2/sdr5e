import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tileHealthChange, tokenHealth } from '../scripts/token-resources.mjs';

const data = (value, extra = {}) => ({ systemData: { resources: { health: { value, max: 33, ...extra } }, attributes: { hp: { value: 33, max: 33 } } } });

test('the token bar follows resources.health, not the attributes.hp copy', () => {
  assert.deepEqual(tokenHealth({ actor: data(23), cast: { isLinked: true, ...data(33) } }), { id: 'hp', value: 23, max: 33 });
  assert.equal(tokenHealth({ actor: data(33), cast: { isLinked: false, ...data(5) } }).value, 5, 'an unlinked token has its own Hit Points');
  assert.equal(tokenHealth({ actor: data(38, { bonus: 5 }) }).max, 38, 'Aid raises the maximum');
  assert.equal(tokenHealth({ actor: data(0) }).value, 0);
  assert.equal(tokenHealth({ actor: { systemData: {} } }), null);
});

test('loot reads the same Hit Points to know a monster is down', () => {
  const ruleset = JSON.parse(readFileSync(new URL('../ruleset.json', import.meta.url), 'utf8'));
  assert.match(JSON.stringify(ruleset), /"hpPath":"resources\.health\.value"/);
});

test('a map tile asks for damage or healing on Hit Points only', () => {
  assert.deepEqual(tileHealthChange({ attribute: 'attributes.hp', delta: -7 }, 23), { damage: 7, healing: 0 });
  assert.deepEqual(tileHealthChange({ attribute: 'resources.health.value', delta: 4 }, 23), { damage: 0, healing: 4 });
  assert.deepEqual(tileHealthChange({ attribute: 'attributes.hp', delta: -33, setTo: 0 }, 23), { damage: 23, healing: 0 }, '"= 0" counts from the real Hit Points');
  assert.equal(tileHealthChange({ attribute: 'resources.health.temp', delta: 5 }), null);
  assert.equal(tileHealthChange({ attribute: 'currency.gp', delta: -5 }), null);
});
