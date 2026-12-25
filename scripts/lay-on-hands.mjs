export const LAY_ON_HANDS_CURE_COST = 1;
export const LAY_ON_HANDS_CONDITION_COST = 5;

export function layOnHandsPoolMax(paladinLevel) {
  const level = Math.max(0, Math.trunc(Number(paladinLevel) || 0));
  return level * 5;
}

export function syncLayOnHandsPool(uses = {}, paladinLevel = 0) {
  const max = layOnHandsPoolMax(paladinLevel);
  const oldMax = Math.max(0, Number(uses.max) || 0);
  const oldValue = Math.max(0, Math.min(oldMax, Number(uses.value) || 0));
  const value = oldMax === 0 || oldValue >= oldMax ? max : Math.min(max, oldValue + Math.max(0, max - oldMax));
  return { ...uses, max, value, recovery: 'lr' };
}

export function resolveLayOnHandsSpend(poolValue, { healing = 0, removeConditions = [] } = {}) {
  const available = Math.max(0, Math.trunc(Number(poolValue) || 0));
  const requestedHealing = Math.max(0, Math.trunc(Number(healing) || 0));
  const conditions = [...new Set((Array.isArray(removeConditions) ? removeConditions : []).map(String))];
  const conditionCost = conditions.length * LAY_ON_HANDS_CONDITION_COST;
  if (requestedHealing + conditionCost > available) return { valid: false, reason: 'insufficient-pool', available };
  return {
    valid: true,
    healing: requestedHealing,
    removedConditions: conditions,
    spent: requestedHealing + conditionCost,
    remaining: available - requestedHealing - conditionCost,
  };
}

export function resolveLayOnHandsPoisonRemoval(poolValue, poisoned) {
  if (!poisoned) return { valid: false, reason: 'not-poisoned' };
  const available = Math.max(0, Math.trunc(Number(poolValue) || 0));
  if (available < LAY_ON_HANDS_CONDITION_COST) return { valid: false, reason: 'insufficient-pool', available };
  return { valid: true, healing: 0, removedConditions: ['poisoned'], spent: LAY_ON_HANDS_CONDITION_COST, remaining: available - LAY_ON_HANDS_CONDITION_COST };
}
