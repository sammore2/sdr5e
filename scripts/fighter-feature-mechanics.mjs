import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { resolveD20TestOutcome } from './d20-intervention-mechanics.mjs';

/** Champion's Remarkable Athlete initiative and Strength (Athletics) passive. */
export function hasRemarkableAthlete(items = []) {
  return (items || []).some((item) => {
    const data = item?.system || item?.data || {};
    return item?.type === 'feature' && data.classIdentifier === 'fighter'
      && classFeatureIdentifier(data) === 'remarkable-athlete';
  });
}

export function remarkableAthleteStrengthAthleticsApplies(items = [], skillKey = '', abilityKey = '') {
  return skillKey === 'athletics' && abilityKey === 'str' && hasRemarkableAthlete(items);
}

/** Build the exact second saving-throw formula for Fighter Indomitable. */
export function indomitableRerollPlan(snapshot, fighterLevel, usesAvailable) {
  const outcome = resolveD20TestOutcome(snapshot);
  const level = Math.max(0, Math.trunc(Number(fighterLevel) || 0));
  const checkBonus = Number(snapshot?.meta?.srd5eCheckBonus);
  if (snapshot?.meta?.srd5eTestType !== 'saving-throw' || snapshot?.meta?.srd5eIndomitableReroll === true
    || outcome?.outcome !== 'failure' || level < 9 || usesAvailable !== true || !Number.isFinite(checkBonus)) return null;
  const advantage = Number(snapshot.meta.srd5eRollAdvantage) || 0;
  const die = advantage > 0 ? '2d20kh1' : advantage < 0 ? '2d20kl1' : '1d20';
  return { formula: `${die} + ${checkBonus + level}`, bonus: level, outcome };
}

/** Survivor treats a kept natural 18-20 as a natural 20 on a death save. */
export function survivorDeathSaveResult(naturalRoll, hasSurvivor) {
  const roll = Math.max(1, Math.min(20, Math.trunc(Number(naturalRoll) || 1)));
  return { naturalRoll: roll, effectiveRoll: hasSurvivor && roll >= 18 ? 20 : roll };
}

/** Heroic Rally triggers only while Bloodied and conscious (at least 1 HP). */
export function survivorHeroicRallyAmount({ currentHp = 0, maxHp = 0, constitutionModifier = 0, hasSurvivor = false } = {}) {
  const hp = Math.max(0, Number(currentHp) || 0);
  const maximum = Math.max(0, Number(maxHp) || 0);
  if (!hasSurvivor || hp < 1 || maximum < 1 || hp > maximum / 2) return 0;
  return Math.max(0, 5 + (Number(constitutionModifier) || 0));
}
