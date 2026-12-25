/** Resolve Sorcerous Restoration: regain up to half Sorcerer level in spent Sorcery Points. */
export function isSorceryPointsResourceLabel(label = '') {
  const normalized = String(label || '').trim().toLocaleLowerCase();
  return /sorcery\s*points?/.test(normalized) || /pontos?\s+de\s+feit(?:i)?çaria/.test(normalized);
}

/** Give a level 2+ Sorcerer the Sorcery Point pool in place; a pool used for another resource is left alone. */
export function syncSorceryPoints(resources, items = []) {
  if (!resources) return;
  const level = Math.max(0, ...items.filter((item) => item.type === 'class')
    .map((item) => item.system || item.data || {})
    .filter((data) => data.classIdentifier === 'sorcerer').map((data) => Math.trunc(Number(data.levels)) || 0));
  if (level < 2) return;
  const pool = resources.primary || {};
  const max = Math.max(0, Number(pool.max) || 0);
  if (!isSorceryPointsResourceLabel(pool.label)) {
    if (max > 0) return;
    const label = globalThis.window?.Loom?.i18n?.localize?.('srd5e.Resources.SorceryPoints') || 'Sorcery Points';
    resources.primary = { ...pool, value: level, max: level, label, reset: 'long' };
  } else if (max < level) {
    resources.primary = { ...pool, value: Math.max(0, Number(pool.value) || 0) + level - max, max: level };
  }
}

export function resolveSorcerousRestoration({ hasFeature = false, sorcererLevel = 0, current = 0, maximum = 0, used = false } = {}) {
  const level = Math.max(0, Math.trunc(Number(sorcererLevel) || 0));
  const max = Math.max(0, Math.trunc(Number(maximum) || 0));
  const value = Math.max(0, Math.min(max, Math.trunc(Number(current) || 0)));
  if (!hasFeature || level < 5 || used || max <= value) {
    return { eligible: false, current: value, maximum: max, restored: 0, value, reason: used ? 'already-used' : 'unavailable' };
  }
  const restored = Math.min(Math.floor(level / 2), max - value);
  return { eligible: restored > 0, current: value, maximum: max, restored, value: value + restored, reason: '' };
}
