/** Reckless Attack applies to Strength-based attack rolls. */
export function recklessAttackEligible({ hasFeature = false, attackAbility = '', isAttack = false } = {}) {
  return hasFeature === true && isAttack === true && attackAbility === 'str';
}

/** Advantage from Reckless Attack cancels an existing Disadvantage normally. */
export function recklessAttackAdvantage(currentAdvantage, options = {}) {
  if (!recklessAttackEligible(options)) return Number(currentAdvantage) || 0;
  return (Number(currentAdvantage) || 0) < 0 ? 0 : 1;
}

export function recklessAttackTurnMatches(saved, current) {
  return !!saved?.combatId && String(saved.combatId) === String(current?.combatId)
    && String(saved.castId) === String(current?.castId)
    && Number(saved.round) === Number(current?.round);
}

/** The defensive benefit lasts from activation through the turn before the Barbarian acts again. */
export function recklessDefenseWindowOpen(saved, combat) {
  if (!saved?.active || !saved?.combatId || String(saved.combatId) !== String(combat?.id)
    || !Array.isArray(combat?.combatants)) return false;
  const startIndex = Number(saved.turnIndex);
  const currentIndex = Number(combat.currentTurn);
  const roundDelta = Number(combat.round) - Number(saved.round);
  if (!Number.isInteger(startIndex) || !Number.isInteger(currentIndex) || !Number.isFinite(roundDelta)
    || String(combat.combatants[startIndex]?.id || '') !== String(saved.castId)) return false;
  if (roundDelta === 0) return currentIndex >= startIndex;
  return roundDelta === 1 && currentIndex < startIndex;
}

/** Incoming attacks of any type gain Advantage against a reckless defender. */
export function recklessDefenseAdvantage(currentAdvantage, active) {
  if (!active) return Number(currentAdvantage) || 0;
  return (Number(currentAdvantage) || 0) < 0 ? 0 : 1;
}
