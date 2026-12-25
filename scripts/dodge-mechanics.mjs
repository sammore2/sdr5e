export function normalizeDodgeRecord(value) {
  return value === true || value?.active === true ? {
    active: true,
    ...(value?.combatId ? { combatId: String(value.combatId) } : {}),
    ...(value?.castId ? { castId: String(value.castId) } : {}),
    ...(Number.isInteger(Number(value?.round)) ? { round: Number(value.round) } : {}),
  } : { active: false };
}

export function setDodgeRecord(turn = null) {
  return {
    active: true,
    ...(turn?.combatId && turn?.castId && Number.isInteger(Number(turn.round))
      ? { combatId: String(turn.combatId), castId: String(turn.castId), round: Number(turn.round) } : {}),
  };
}

/** Dodge remains active through other combatants' turns and expires at its owner's next turn. */
export function dodgeRecordIsActive(value, currentTurn) {
  const record = normalizeDodgeRecord(value);
  if (!record.active) return false;
  if (!record.combatId || !record.castId || !Number.isInteger(record.round)) return true;
  if (!currentTurn || String(currentTurn.combatId || '') !== record.combatId) return false;
  return !(String(currentTurn.castId || '') === record.castId && Number(currentTurn.round) > record.round);
}

export function dodgeRecordCanAffect({ record, currentTurn, conditions = [], walkSpeed = 0 } = {}) {
  if (!dodgeRecordIsActive(record, currentTurn) || Number(walkSpeed) <= 0) return false;
  const blocked = new Set(['incapacitated', 'paralyzed', 'petrified', 'restrained', 'stunned', 'unconscious']);
  return !(Array.isArray(conditions) ? conditions : []).some((condition) => blocked.has(String(condition).toLowerCase()));
}

export function clearDodgeRecord() {
  return { active: false };
}

export function dodgeActionView(value, localize = (key) => key, currentTurn = null) {
  const active = dodgeRecordIsActive(value, currentTurn);
  return {
    active,
    title: localize('SRD5E.DodgeAction.Title'),
    note: localize('SRD5E.DodgeAction.Note'),
    recordLabel: localize(active ? 'SRD5E.DodgeAction.Recorded' : 'SRD5E.DodgeAction.Record'),
    clearLabel: localize('SRD5E.DodgeAction.Clear'),
    endTurnNote: localize('SRD5E.DodgeAction.EndTurn'),
  };
}
