import { classFeatureIdentifier } from './class-feature-identity.mjs';

function data(item) { return item?.system || item?.data || {}; }
function paladinLevel(items = []) {
  return Math.max(0, ...(Array.isArray(items) ? items : []).filter((item) => item?.type === 'class'
    && data(item).classIdentifier === 'paladin').map((item) => Number(data(item).levels) || 0));
}

export function sacredWeaponActivation({ items = [], feature = {}, weapon = {}, now = Date.now() } = {}) {
  const featureData = data(feature);
  const weaponData = data(weapon);
  const hasFeature = (Array.isArray(items) ? items : []).some((item) => item?.type === 'feature'
    && data(item).classIdentifier === 'paladin' && classFeatureIdentifier(data(item)) === 'sacred-weapon');
  if (!hasFeature || paladinLevel(items) < 3 || featureData.classIdentifier !== 'paladin'
    || classFeatureIdentifier(featureData) !== 'sacred-weapon') return { valid: false, reason: 'feature-unavailable' };
  if (weapon?.type !== 'weapon' || weaponData.equipped !== true || !weapon?.id) return { valid: false, reason: 'weapon-not-held' };
  return { valid: true, state: { weaponId: String(weapon.id), activatedAt: Number(now) || Date.now(), expiresAt: (Number(now) || Date.now()) + 600_000 } };
}

export function activeSacredWeapon(items = [], weapon = {}, now = Date.now()) {
  const weaponData = data(weapon);
  if (weapon?.type !== 'weapon' || weaponData.equipped !== true) return null;
  const feature = (Array.isArray(items) ? items : []).find((item) => item?.type === 'feature'
    && data(item).classIdentifier === 'paladin' && classFeatureIdentifier(data(item)) === 'sacred-weapon');
  const state = data(feature).sacredWeapon || {};
  if (!feature || paladinLevel(items) < 3 || String(state.weaponId || '') !== String(weapon.id || '')
    || Number(state.expiresAt) <= Number(now)) return null;
  return { ...state };
}

export function sacredWeaponAttackBonus(items = [], weapon = {}, charismaModifier = 0, now = Date.now()) {
  const state = activeSacredWeapon(items, weapon, now);
  return state ? Math.max(1, Number(charismaModifier) || 0) : 0;
}
