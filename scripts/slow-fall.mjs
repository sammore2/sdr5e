import { classFeatureIdentifier } from './class-feature-identity.mjs';
/** True only when the character owns Monk's Slow Fall and has reached Monk 4. */
export function slowFallMonkLevel(items = []) {
  return Math.max(0, ...(Array.isArray(items) ? items : [])
    .filter((item) => item?.type === 'class' && (item.system || item.data || {}).classIdentifier === 'monk')
    .map((item) => Number((item.system || item.data || {}).levels) || 0));
}

export function hasSlowFall(items = []) {
  const owned = (Array.isArray(items) ? items : []).some((item) => {
    if (item?.type !== 'feature') return false;
    const data = item.system || item.data || {};
    return data.classIdentifier === 'monk'
      && (classFeatureIdentifier(data) === 'slow-fall' || String(item.name || '').trim().toLowerCase() === 'slow fall');
  });
  if (!owned) return false;
  return slowFallMonkLevel(items) >= 4;
}

/** Apply the reaction only to explicitly confirmed falling damage and a usable reaction. */
export function resolveSlowFallDamage({ amount = 0, monkLevel = 0, hasFeature = false,
  fallingDamage = false, reactionAvailable = false, conditions = [] } = {}) {
  const incoming = Math.max(0, Math.floor(Number(amount) || 0));
  const level = Math.max(0, Math.floor(Number(monkLevel) || 0));
  const incapacitated = (Array.isArray(conditions) ? conditions : []).some((condition) => {
    const value = typeof condition === 'string' ? condition : condition?.id || condition?.identifier || condition?.name;
    return String(value || '').trim().toLowerCase() === 'incapacitated';
  });
  if (!fallingDamage || !hasFeature || level < 4 || !reactionAvailable || incapacitated) {
    return { applies: false, amount: incoming, reduction: 0, reason: 'not-applicable' };
  }
  const reduction = 5 * level;
  return { applies: true, amount: Math.max(0, incoming - reduction), reduction, reason: 'slow-fall' };
}
