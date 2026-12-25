/**
 * Hit Points a token shows, from resources.health: the pool damage, healing and rests write. attributes.hp is a copy
 * that falls behind. An unlinked token has its own Hit Points, a linked one shows its actor's.
 */
export function tokenHealth({ actor, cast } = {}) {
  const record = cast && !cast.isLinked ? cast : actor || cast;
  const health = (record?.systemData || record?.system)?.resources?.health;
  if (typeof health?.value !== 'number') return null;
  // shortcut: a stored effectiveMax can outlive the effect that raised it until the sheet is saved again.
  const max = Math.max(Number(health.effectiveMax) || 0, (Number(health.max) || 0) + (Number(health.bonus) || 0));
  return max > 0 ? { id: 'hp', value: health.value, max } : null;
}

const HEALTH_PATHS = new Set(['resources.health', 'attributes.hp', 'hp', 'health', 'attributes.health', 'attributes.hitPoints']);

/** Damage or healing a map tile asks for, or null when it changes something other than Hit Points. */
export function tileHealthChange({ attribute = '', delta = 0, setTo = null } = {}, currentHp = 0) {
  if (!HEALTH_PATHS.has(String(attribute).replace(/^system\./, '').replace(/\.(?:value|current)$/, ''))) return null;
  const amount = Math.trunc(setTo === null ? Number(delta) || 0 : (Number(setTo) || 0) - currentHp);
  return { damage: Math.max(0, -amount), healing: Math.max(0, amount) };
}
