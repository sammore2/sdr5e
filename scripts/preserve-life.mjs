/** Pure Preserve Life allocation. Inputs are current/max HP pairs; only bloodied
 * creatures can receive healing, capped at half their maximum HP. */
export function preserveLifeBudget(clericLevel) {
  return Math.max(0, Math.trunc(Number(clericLevel) || 0)) * 5;
}

export function planPreserveLife(clericLevel, targets = []) {
  const budget = preserveLifeBudget(clericLevel);
  const allocations = [];
  let remaining = budget;
  for (const target of Array.isArray(targets) ? targets : []) {
    const current = Math.max(0, Number(target?.current) || 0);
    const max = Math.max(0, Number(target?.max) || 0);
    const cap = Math.max(0, Math.floor(max / 2) - current);
    const requested = target?.requested === undefined ? remaining : Math.max(0, Math.trunc(Number(target.requested) || 0));
    const amount = Math.min(remaining, cap, requested);
    if (max > 0 && current < max / 2 && amount > 0) allocations.push({ id: String(target.id), amount });
    remaining -= amount;
    if (remaining <= 0) break;
  }
  return { budget, spent: budget - remaining, allocations };
}
