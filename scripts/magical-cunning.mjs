/** Resolve Magical Cunning's Pact Magic recovery after its one-minute rite. */
export function resolveMagicalCunning({ hasFeature = false, hasEldritchMaster = false, warlockLevel = 0,
  current = 0, maximum = 0, used = false } = {}) {
  const level = Math.max(0, Math.trunc(Number(warlockLevel) || 0));
  const max = Math.max(0, Math.trunc(Number(maximum) || 0));
  const value = Math.max(0, Math.min(max, Math.trunc(Number(current) || 0)));
  const spent = max - value;
  if (!hasFeature || level < 2 || used || spent < 1) {
    return { eligible: false, current: value, maximum: max, restored: 0, value, reason: used ? 'already-used' : 'unavailable' };
  }
  const limit = hasEldritchMaster && level >= 20 ? spent : Math.ceil(max / 2);
  const restored = Math.min(spent, limit);
  return { eligible: restored > 0, current: value, maximum: max, restored, value: value + restored, reason: '' };
}
