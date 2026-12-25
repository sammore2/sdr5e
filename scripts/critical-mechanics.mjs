import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { keptAttackD20 } from './attack-target-mechanics.mjs';

/** Natural critical range on the kept d20 of an attack roll; dropped dice do not count. */
export function attackRollIsCritical(roll = {}) {
  const natural = keptAttackD20(roll);
  const threshold = Math.min(20, Math.max(2, Math.trunc(Number(roll.meta?.srd5eCriticalThreshold) || 20)));
  return natural !== null && natural >= threshold;
}

/** Champion features lower the critical range for weapon attacks and Unarmed Strikes. */
export function fighterCriticalThreshold(items = []) {
  const fighterLevel = Math.max(0, ...(items || []).filter((item) => item?.type === 'class'
    && (item.system || item.data || {}).classIdentifier === 'fighter')
    .map((item) => Number((item.system || item.data || {}).levels) || 0));
  if (fighterLevel < 3) return 20;
  const features = new Set((items || []).filter((item) => item?.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'fighter')
    .map((item) => classFeatureIdentifier(item.system || item.data || {})));
  if (fighterLevel >= 15 && features.has('superior-critical')) return 18;
  if (features.has('improved-critical')) return 19;
  return 20;
}
