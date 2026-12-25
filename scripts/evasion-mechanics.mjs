import { classFeatureIdentifier } from './class-feature-identity.mjs';
/** Evasion applies only to the Monk or Rogue feature at class level 7+. */
export function hasEvasion(items = []) {
  const feature = (items || []).find((item) => item?.type === 'feature'
    && classFeatureIdentifier(item.system || item.data || {}) === 'evasion'
    && ['monk', 'rogue'].includes((item.system || item.data || {}).classIdentifier));
  if (!feature) return false;
  const classId = (feature.system || feature.data || {}).classIdentifier;
  const level = Math.max(0, ...(items || []).filter((item) => item?.type === 'class'
    && (item.system || item.data || {}).classIdentifier === classId)
    .map((item) => Number((item.system || item.data || {}).levels) || 0));
  return level >= 7;
}

/** Resolve the Evasion branch for a Dex save against an effect that normally halves damage on success. */
export function evasionDamageOutcome({ amount = 0, hasFeature = false, saveAbility = '', halfOnSuccessfulSave = false, saveSucceeded = false, conditions = [] } = {}) {
  const incoming = Math.max(0, Math.floor(Number(amount) || 0));
  const incapacitated = (Array.isArray(conditions) ? conditions : []).some((condition) =>
    ['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious'].includes(String(condition).toLowerCase()));
  if (!hasFeature || incapacitated || String(saveAbility).toLowerCase() !== 'dex' || halfOnSuccessfulSave !== true) {
    return { applies: false, amount: incoming, reason: 'not-applicable' };
  }
  return saveSucceeded === true
    ? { applies: true, amount: 0, reason: 'evasion-success' }
    : { applies: true, amount: Math.floor(incoming / 2), reason: 'evasion-failure' };
}
