import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { sameSpellSlotTurn } from './spell-slot-turn.mjs';

export const STEADY_AIM_IDENTIFIER = 'steady-aim';

/** Steady Aim is available to a Rogue 3+ who has not moved this turn. */
export function steadyAimEligible({ feature = {}, rogueLevel = 0, currentTurn = null,
  movedThisTurn = false, aimTurn = null } = {}) {
  const data = feature.system || feature.data || feature;
  return classFeatureIdentifier({ ...data, classIdentifier: 'rogue' }) === STEADY_AIM_IDENTIFIER
    && Number(rogueLevel) >= 3 && movedThisTurn !== true && !!currentTurn
    && !sameSpellSlotTurn(aimTurn, currentTurn);
}

/** Marker for an aim action; persist on the feature or Actor and attach its turn to the Cast. */
export function steadyAimRecord(turn, { useId = '' } = {}) {
  if (!turn?.combatId || !turn?.castId || !Number.isInteger(Number(turn.round)) || Number(turn.round) < 1) return null;
  return { combatId: String(turn.combatId), round: Number(turn.round), castId: String(turn.castId),
    ...(useId ? { useId: String(useId) } : {}) };
}

/** Returns the roll modifier only for an attack made in the aimed turn, consuming the marker once. */
export function consumeSteadyAim({ aimTurn = null, attackTurn = null, isAttackRoll = false,
  consumed = false, movedThisTurn = false } = {}) {
  if (!isAttackRoll || consumed || movedThisTurn || !sameSpellSlotTurn(aimTurn, attackTurn)) return null;
  return { advantage: 1, consume: true, turn: { combatId: aimTurn.combatId, round: Number(aimTurn.round), castId: aimTurn.castId } };
}

/** Speed 0 lasts only while the exact tracked turn is active. */
export function steadyAimMovementSpeeds(speeds = {}, aimTurn = null, currentTurn = null) {
  if (!sameSpellSlotTurn(aimTurn, currentTurn)) return { ...speeds };
  return Object.fromEntries(Object.keys(speeds || {}).map((mode) => [mode, 0]));
}
