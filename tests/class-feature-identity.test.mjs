import test from 'node:test';
import assert from 'node:assert/strict';
import { classFeatureData, classFeatureIdentifier } from '../scripts/class-feature-identity.mjs';
import { selectClassFeaturesToGrant } from '../scripts/class-feature-grants.mjs';
import { fighterClassLevel, syncedFighterFeatureUses } from '../scripts/class-feature-mechanics.mjs';
import { hasStudiedAttacks } from '../scripts/studied-attacks.mjs';
import { hasEvasion } from '../scripts/evasion-mechanics.mjs';

const feature = (classIdentifier, identifier, levelGained, data = {}) => ({
  type: 'feature', system: { classIdentifier, identifier, levelGained, ...data },
});
const klass = (classIdentifier, levels) => ({ type: 'class', data: { classIdentifier, levels } });

test('localized class feature reads preserve the source identity and saved uses', () => {
  const item = feature('fighter', 'recuperar-folego', 1, { uses: { max: 3, value: 0, recovery: 'lr' } });
  assert.equal(classFeatureData(item.system).identifier, 'second-wind');
  assert.equal(item.system.identifier, 'recuperar-folego');
  assert.equal(syncedFighterFeatureUses(item.system, fighterClassLevel([klass('fighter', 4)])).value, 0);
  assert.equal(classFeatureIdentifier({ classIdentifier: 'rogue', identifier: 'recuperar-folego' }), 'recuperar-folego');
});

test('localized features use level gates and do not require English display names', () => {
  const studied = feature('fighter', 'ataques-estudados', 13);
  assert.equal(hasStudiedAttacks([klass('fighter', 13), studied]), true);
  assert.equal(hasStudiedAttacks([klass('fighter', 12), studied]), false);
  assert.equal(hasEvasion([klass('rogue', 7), feature('rogue', 'evasao', 7)]), true);
});

test('progression grants one official feature when both packs are enabled or the localized item is owned', () => {
  const core = { name: 'Rage', data: { identifier: 'rage', classIdentifier: 'barbarian', levelGained: 1, source: 'SRD 5.2 (CC-BY-4.0)' } };
  const book = { name: 'Fúria', data: { ...core.data, identifier: 'furia', source: 'Livro do Jogador 2024 (5.5e)' } };
  const select = (owned) => selectClassFeaturesToGrant([book, core], 'barbarian', 0, 1, owned).selected;
  assert.deepEqual(select([]), [core]);
  assert.deepEqual(select([book]), []);
});

test('canonical localized copies suppress duplicate grants across source packs', () => {
  const core = { name: 'Rage', data: { identifier: 'rage', classIdentifier: 'barbarian', levelGained: 1, source: 'SRD 5.2 (CC-BY-4.0)' } };
  const ownedLocalized = feature('barbarian', 'furia', 1, { source: 'Livro do Jogador 2024 (5.5e)' });
  const result = selectClassFeaturesToGrant([core], 'barbarian', 0, 1, [ownedLocalized]);
  assert.deepEqual(result.selected, []);
});
