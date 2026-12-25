import { classFeatureIdentifier } from './class-feature-identity.mjs';
/** Countercharm is available only to a Bard who owns the level-7 feature. */
export function hasCountercharm(items = []) {
  const feature = (Array.isArray(items) ? items : []).some((item) => {
    if (item?.type !== 'feature') return false;
    const data = item.system || item.data || {};
    return data.classIdentifier === 'bard' && (classFeatureIdentifier(data) === 'countercharm'
      || String(item.name || '').trim().toLowerCase() === 'countercharm');
  });
  if (!feature) return false;
  const level = Math.max(0, ...(Array.isArray(items) ? items : [])
    .filter((item) => item?.type === 'class' && (item.system || item.data || {}).classIdentifier === 'bard')
    .map((item) => Number((item.system || item.data || {}).levels) || 0));
  return level >= 7;
}

/** The feature is a reaction reroll after a confirmed failed save. */
export function countercharmCanReroll({ failed = false, conditionConfirmed = false,
  bardInRange = false, targetCanHear = false, reactionAvailable = false } = {}) {
  return failed === true && conditionConfirmed === true && bardInRange === true
    && targetCanHear === true && reactionAvailable === true;
}

/** Countercharm grants Advantage to the reroll; a pre-existing Disadvantage cancels it. */
export function countercharmRerollFormula(modifier = 0, priorAdvantage = 0) {
  const prior = Math.max(-1, Math.min(1, Number(priorAdvantage) || 0));
  const die = prior < 0 ? '1d20' : '2d20kh1';
  const bonus = Math.trunc(Number(modifier) || 0);
  return `${die}${bonus > 0 ? ` + ${bonus}` : bonus < 0 ? ` - ${Math.abs(bonus)}` : ''}`;
}
