import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { syncRageUses } from './rage-mechanics.mjs';
import { syncedClassUsePool } from './class-use-pools.mjs';

const dataOf = (item) => item?.system || item?.data || {};

function feature(items, classIdentifier, identifier) {
  return items.find((item) => {
    const data = dataOf(item);
    return item.type === 'feature' && data.classIdentifier === classIdentifier
      && classFeatureIdentifier(data) === identifier;
  });
}

function classLevel(items, classIdentifier) {
  return Math.max(0, ...items.filter((item) => item.type === 'class' && dataOf(item).classIdentifier === classIdentifier)
    .map((item) => Number(dataOf(item).levels) || 0));
}

/** Plans item writes rather than modifying the actor holding the affected pools. */
export function initiativeClassRecoveries(items = []) {
  const result = [];
  const barbarian = classLevel(items, 'barbarian');
  const rage = feature(items, 'barbarian', 'rage');
  const rageData = dataOf(rage);
  if (barbarian >= 15 && rage?.id && feature(items, 'barbarian', 'persistent-rage') && !rageData.persistentRageRecoveryUsed) {
    const uses = syncRageUses(rageData.uses, barbarian);
    if (uses.value < uses.max) result.push({ type: 'persistent-rage', itemId: rage.id, data: {
      ...rageData, uses: { ...uses, value: uses.max }, persistentRageRecoveryUsed: true,
    } });
  }
  const shape = feature(items, 'druid', 'wild-shape');
  if (shape?.id && classLevel(items, 'druid') >= 20 && feature(items, 'druid', 'archdruid')) {
    const data = dataOf(shape);
    const uses = syncedClassUsePool(data, items);
    if (uses?.value === 0) result.push({ type: 'archdruid', itemId: shape.id, data: { ...data, uses: { ...uses, value: 1 } } });
  }
  return result;
}
