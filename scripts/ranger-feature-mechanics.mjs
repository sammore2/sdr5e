/** Wisdom-scaled Ranger Tireless feature mechanics. */
export function tirelessUses(wisdomModifier) {
  return Math.max(1, Math.trunc(Number(wisdomModifier) || 0));
}

/** Keep expended uses when Wisdom changes; a Long Rest restores the pool. */
export function syncTirelessUses(uses = {}, wisdomModifier = 0, restoreAll = false) {
  const max = tirelessUses(wisdomModifier);
  const oldMax = Math.max(0, Math.trunc(Number(uses.max) || 0));
  const oldValue = Math.max(0, Math.min(oldMax, Math.trunc(Number(uses.value) || 0)));
  const spent = oldMax ? oldMax - oldValue : 0;
  return { ...uses, max, value: restoreAll || !oldMax ? max : Math.max(0, max - spent), recovery: 'lr' };
}

/** Resolve Tireless' Temporary HP roll with its minimum-one Wisdom modifier. */
export function tirelessTemporaryHitPoints(d8, wisdomModifier) {
  const die = Math.max(1, Math.min(8, Math.trunc(Number(d8) || 1)));
  return Math.max(1, die + (Number(wisdomModifier) || 0));
}
