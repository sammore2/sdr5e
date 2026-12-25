export function relentlessRageEligible({ hasFeature = false, raging = false, hpBefore = 0,
  hpAfter = 0, deathState = '' } = {}) {
  return hasFeature === true && raging === true && Number(hpBefore) > 0
    && Number(hpAfter) === 0 && String(deathState) !== 'dead';
}

export function relentlessRageDC(value = 10) {
  const dc = Math.trunc(Number(value));
  return Number.isInteger(dc) && dc >= 10 ? dc : 10;
}

export function nextRelentlessRageDC(value = 10) {
  return relentlessRageDC(value) + 5;
}

export function relentlessRageRecoveryHp(barbarianLevel = 0, maxHp = 0) {
  const recovery = Math.max(0, Math.trunc(Number(barbarianLevel) || 0) * 2);
  const maximum = Number(maxHp);
  return Number.isFinite(maximum) && maximum > 0 ? Math.min(recovery, Math.trunc(maximum)) : recovery;
}
