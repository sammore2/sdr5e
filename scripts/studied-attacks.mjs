import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { resolveAttackAgainstTarget } from './attack-target-mechanics.mjs';

/** Fighter 13 Studied Attacks is available only from the owned class feature. */
export function hasStudiedAttacks(items = []) {
  const fighterLevel = Math.max(0, ...(Array.isArray(items) ? items : [])
    .filter((item) => item?.type === 'class' && (item.system || item.data || {}).classIdentifier === 'fighter')
    .map((item) => Math.max(0, Math.trunc(Number((item.system || item.data || {}).levels) || 0))));
  return fighterLevel >= 13 && (Array.isArray(items) ? items : []).some((item) => item?.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'fighter'
    && classFeatureIdentifier(item.system || item.data || {}) === 'studied-attacks'
    && Number((item.system || item.data || {}).levelGained) === 13);
}

/** Resolve a single captured miss without consulting mutable canvas targets. */
export function studiedAttackMiss(roll, featureGranted = false) {
  if (!featureGranted || roll?.meta?.isAttack !== true || !roll.meta.actorId
    || !Array.isArray(roll.meta.targets) || roll.meta.targets.length !== 1) return null;
  const target = roll.meta.targets[0];
  if (!target?.castId || !Number.isFinite(Number(target.ac))) return null;
  const outcome = resolveAttackAgainstTarget({
    meta: roll.meta,
    total: Number(roll.total),
    terms: Array.isArray(roll.terms) ? roll.terms : [],
  }, Number(target.ac));
  if (!outcome.resolved || outcome.hit) return null;
  return { actorId: String(roll.meta.actorId), targetCastId: String(target.castId) };
}
