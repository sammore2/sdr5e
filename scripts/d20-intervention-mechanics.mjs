/** Pure helpers for interventions that modify a resolved D20 Test. */

const D20_TYPES = new Set(['ability-check', 'saving-throw', 'attack']);

/**
 * Classifies only rolls with explicit SRD5E metadata. Returns null when the
 * card does not provide enough context to safely treat the result as a test.
 */
export function classifyD20Test(roll) {
  if (!roll || typeof roll !== 'object' || !roll.meta || typeof roll.meta !== 'object') return null;
  const meta = roll.meta;
  if (meta.isAttack === true) return { type: 'attack' };
  if (meta.srd5eTestType === 'saving-throw' || meta.srd5eConcentrationSave === true
    || meta.srd5eWeaponMasterySave === true || meta.srd5eGrappleSave === true
    || meta.srd5eShoveSave === true) return { type: 'saving-throw' };
  if (meta.srd5eTestType === 'ability-check') return { type: 'ability-check' };
  if (meta.srd5eActivity === 'ability-check') return { type: 'ability-check' };
  return null;
}

/**
 * Determines a result from the roll card's explicit DC or captured target AC.
 * Attack tests are failed if any captured target is hit; no target means
 * unknown, not failure. D20 natural 1/20 rules are honored for attacks.
 */
export function resolveD20TestOutcome(roll) {
  const classified = classifyD20Test(roll);
  const total = Number(roll?.total);
  if (!classified || !Number.isFinite(total)) return null;

  if (classified.type === 'attack') {
    const targets = Array.isArray(roll.meta.targets) ? roll.meta.targets : [];
    if (!targets.length) return { ...classified, outcome: 'unknown', total };
    const natural = keptNaturalD20(roll);
    const results = targets.map((target) => {
      const ac = Number(target?.ac);
      if (!Number.isFinite(ac)) return null;
      const success = natural === 20 || (natural !== 1 && total >= ac);
      return { castId: target.castId == null ? null : String(target.castId), success, ac };
    });
    if (results.some((result) => result === null)) return null;
    return { ...classified, outcome: results.some((result) => result.success) ? 'success' : 'failure', total, targets: results };
  }

  const dc = Number(roll.meta.dc);
  if (!Number.isFinite(dc)) return null;
  return { ...classified, outcome: total >= dc ? 'success' : 'failure', total, dc };
}

/** Calculates a flat additive die result against a failed resolved test. */
export function applyD20Intervention(roll, bonus) {
  const outcome = resolveD20TestOutcome(roll);
  const amount = Number(bonus);
  if (!outcome || outcome.outcome !== 'failure' || !Number.isFinite(amount) || amount < 0) return null;
  const total = outcome.total + amount;
  const targets = outcome.type === 'attack'
    ? outcome.targets.map((target) => ({ ...target, success: keptNaturalD20(roll) === 20
      || (keptNaturalD20(roll) !== 1 && total >= target.ac) }))
    : undefined;
  return {
    ...outcome,
    total,
    bonus: amount,
    outcome: outcome.type === 'attack'
      ? targets.some((target) => target.success) ? 'success' : 'failure'
      : total >= outcome.dc ? 'success' : 'failure',
    ...(targets ? { targets } : {}),
  };
}

function keptNaturalD20(roll) {
  const term = (roll?.terms || []).find((entry) => entry?.kind === 'dice' && Number(entry.faces) === 20);
  if (!term || !Array.isArray(term.rolls) || term.rolls.length === 0) return null;
  const values = term.rolls.map(Number);
  const kept = values.filter((value, index) => !term.dropped?.[index]);
  return kept.length === 1 && Number.isInteger(kept[0]) && kept[0] >= 1 && kept[0] <= 20 ? kept[0] : null;
}
