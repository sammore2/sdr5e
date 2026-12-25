import test from 'node:test';
import assert from 'node:assert/strict';
import { initiativeClassRecoveries } from '../scripts/initiative-class-recovery.mjs';

const feature = (classIdentifier, identifier, data = {}) => ({ id: identifier, type: 'feature', system: { classIdentifier, identifier, ...data } });
const klass = (classIdentifier, levels) => ({ type: 'class', data: { classIdentifier, levels } });

test('Persistent Rage restores expended Rage on initiative once until long rest', () => {
  const rage = feature('barbarian', 'furia', { uses: { value: 0, max: 5 } });
  const items = [klass('barbarian', 15), feature('barbarian', 'furia-persistente'), rage];
  const [plan] = initiativeClassRecoveries(items);
  assert.equal(plan.data.uses.value, 5);
  assert.equal(plan.data.persistentRageRecoveryUsed, true);
  assert.equal(plan.data.identifier, 'furia');
  assert.equal(rage.system.uses.value, 0);
  assert.deepEqual(initiativeClassRecoveries([items[0], items[1], { ...rage, system: plan.data }]), []);
  assert.deepEqual(initiativeClassRecoveries([klass('barbarian', 14), items[1], rage]), []);
});

test('Archdruid restores one Wild Shape use only when empty', () => {
  const shape = feature('druid', 'forma-selvagem', { uses: { value: 0, max: 4 } });
  const items = [klass('druid', 20), feature('druid', 'arquidruida'), shape];
  const [plan] = initiativeClassRecoveries(items);
  assert.equal(plan.data.uses.value, 1);
  assert.equal(plan.data.identifier, 'forma-selvagem');
  assert.deepEqual(initiativeClassRecoveries([items[0], items[1], { ...shape, system: plan.data }]), []);
});

test('requires the matching class feature and never mutates inputs', () => {
  const item = feature('fighter', 'heroic-warrior');
  const rage = feature('barbarian', 'rage', { uses: { value: 0, max: 5 } });
  assert.deepEqual(initiativeClassRecoveries([item, klass('barbarian', 15), rage]), []);
  assert.equal(rage.system.uses.value, 0);
});
