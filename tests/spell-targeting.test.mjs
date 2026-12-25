import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { forgetSaves, recordSaveOutcome, repeatFormula, rolledSave, spellDrainsHalf, spellProjectiles, spellSaveIgnoresCover, spreadProjectiles } from '../scripts/spell-targeting.mjs';

const pack = new DatabaseSync(new URL('../packs/spells.sqlite', import.meta.url), { readOnly: true });
const spells = pack.prepare('select name, data from entries').all().map(({ name, data }) => { const parsed = JSON.parse(data); return { name, idata: parsed.system || parsed }; });
const named = (name) => spells.find((spell) => spell.name === name).idata;

test('only the right SRD spells split, drain or ignore cover', () => {
  const names = (check) => spells.filter(({ idata }) => check(idata)).map(({ name }) => name).sort();
  assert.deepEqual(names((idata) => spellProjectiles(idata, { characterLevel: 20, slotLevel: 9 })), ['Eldritch Blast', 'Magic Missile', 'Scorching Ray']);
  assert.deepEqual(names(spellDrainsHalf), ['Vampiric Touch']);
  assert.deepEqual(names(spellSaveIgnoresCover), ['Sacred Flame']);
});

test('ray and dart counts follow level and slot, in Portuguese too', () => {
  const beams = (idata) => [1, 4, 5, 11, 17].map((characterLevel) => spellProjectiles(idata, { characterLevel })?.count ?? 1);
  assert.deepEqual(beams(named('Eldritch Blast')), [1, 1, 2, 3, 4]);
  assert.deepEqual(beams({ description: 'Realize um ataque mágico à distância. A magia cria dois feixes no nível 5, três feixes no nível 11 e quatro feixes no nível 17.' }), [1, 1, 2, 3, 4]);
  assert.deepEqual(spellProjectiles(named('Scorching Ray'), { slotLevel: 4 }), { count: 5, attack: true });
  assert.deepEqual(spellProjectiles(named('Magic Missile'), { slotLevel: 3 }), { count: 5, attack: false });
  assert.deepEqual(spellProjectiles({ description: 'Você cria três dardos brilhantes. A magia cria um dardo adicional para cada círculo de espaço de magia acima de 1.' }, { slotLevel: 2 }), { count: 4, attack: false });
});

test('splitting, repeated dice and remembered saves', () => {
  assert.deepEqual(spreadProjectiles(5, 3), [2, 2, 1]);
  assert.equal(repeatFormula('1d4 + 1', 3), '3d4+3');
  recordSaveOutcome({ source: 'm', castId: 'a', dc: 15 }, 15);
  recordSaveOutcome({ source: 'm', castId: 'b', dc: 15 }, -Infinity);
  assert.deepEqual(['a', 'b', 'c'].map((id) => rolledSave('m', id)), [true, false, undefined]);
  forgetSaves('m', ['a']);
  assert.equal(rolledSave('m', 'a'), undefined);
});
