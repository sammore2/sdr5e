import test from 'node:test';
import assert from 'node:assert/strict';
import { subclassFeatureGrants } from '../scripts/subclass-features.mjs';
import { resolveSubclassAlwaysPreparedSpells } from '../scripts/subclass-spell-grants.mjs';
import { ADDON_SUBCLASS_FEATURES } from '../scripts/addon-subclass-features.mjs';
import { ADDON_SUBCLASS_SPELLS } from '../scripts/addon-subclass-spells.mjs';

const entry = (name, classIdentifier, identifier, levelGained, source = 'Livro do Jogador 2024 (5.5e)') => ({ name, data: { classIdentifier, identifier, levelGained, source } });
const pack = [
  entry('Superioridade em Combate', 'fighter', 'superioridade-em-combate', 3), entry('Superioridade em', 'fighter', 'superioridade-em', 10),
  entry('Superioridade em', 'fighter', 'superioridade-em', 18), entry('Surto de Ação', 'fighter', 'surto-de-acao', 2),
  entry('Crítico Aprimorado', 'fighter', 'critico-aprimorado', 3), entry('Improved Critical', 'fighter', 'improved-critical', 3, 'SRD 5.2 (CC-BY-4.0)'),
  entry('Form of Dread', 'rogue', 'phantom-form', 3, 'Ravenloft: The Horrors Within'),
];
const names = (...args) => subclassFeatureGrants(...args).map((grant) => `${grant.name} ${grant.data.levelGained}`);

test('an addon subclass grants its own features by level, and only once', () => {
  assert.deepEqual(names('fighter', 'Mestre da Batalha', 10, [], pack), ['Superioridade em Combate 3', 'Superioridade em 10']);
  const owned = subclassFeatureGrants('fighter', 'Mestre da Batalha', 10, [], pack);
  assert.deepEqual(names('fighter', 'Mestre da Batalha', 18, owned, pack), ['Superioridade em 18']);
  assert.deepEqual(names('fighter', 'Campeão', 3, [], pack), ['Crítico Aprimorado 3']);
});

test('a feature the pack filed under another class is granted as the right class', () => {
  const [grant] = subclassFeatureGrants('warlock', 'Undead', 3, [], pack);
  assert.equal(grant.data.classIdentifier, 'warlock');
});

test('addon always-prepared spells resolve by level and never block when a book is missing', () => {
  const spells = ['Arma Espiritual', 'Raio Guia', 'Guardiões Espirituais'].map((name) => ({ name, data: { spellLevel: 2 } }));
  const result = resolveSubclassAlwaysPreparedSpells('cleric', 'Domínio da Guerra', 3, spells);
  assert.equal(result.valid, true);
  assert.deepEqual(result.grants.map((grant) => grant.name), ['Arma Espiritual', 'Raio Guia']);
});

test('spell tables belong to known subclasses', () => {
  for (const key of Object.keys(ADDON_SUBCLASS_SPELLS)) assert.ok(ADDON_SUBCLASS_FEATURES[key], key);
});
