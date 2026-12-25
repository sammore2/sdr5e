function combatPoint(combat) {
  const round = Math.max(1, Math.trunc(Number(combat?.round) || 0));
  const index = Math.trunc(Number(combat?.currentTurn));
  const count = Array.isArray(combat?.combatants) ? combat.combatants.length : 0;
  if (!combat?.id || !Number.isInteger(index) || index < 0 || index >= count || count < 1) return null;
  return { combatId: String(combat.id), serial: (round - 1) * count + index, round, index, count };
}

function nextOwnTurnSerial(combat, actorId, castId) {
  const point = combatPoint(combat);
  if (!point) return null;
  const combatants = combat.combatants;
  const ownIndex = castId
    ? combatants.findIndex((entry) => String(entry?.id || '') === String(castId))
    : combatants.findIndex((entry) => actorId && String(entry?.actorId || '') === String(actorId));
  if (ownIndex < 0) return null;
  for (let step = 1; step <= point.count; step += 1) {
    const absolute = point.index + step;
    const index = absolute % point.count;
    if (index === ownIndex) return point.serial + step;
  }
  return null;
}

/** Reaction is spent until the start of the actor's next turn, not merely until the next round. */
export function reactionAvailable(state, combat) {
  if (!state?.combatId) return true;
  const point = combatPoint(combat);
  if (!point || point.combatId !== String(state.combatId)) return true;
  return Number.isFinite(Number(state.readySerial)) && point.serial >= Number(state.readySerial);
}

export function spendReaction(state, combat, actorId, castId) {
  if (!reactionAvailable(state, combat)) return null;
  const point = combatPoint(combat);
  if (!point) return null;
  const readySerial = nextOwnTurnSerial(combat, actorId, castId);
  if (!Number.isFinite(readySerial)) return null;
  return { combatId: point.combatId, readySerial, spentAtSerial: point.serial };
}

export { combatPoint as reactionCombatPoint, nextOwnTurnSerial };
