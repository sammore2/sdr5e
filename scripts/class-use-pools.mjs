import { classFeatureIdentifier } from './class-feature-identity.mjs';

const POOLS = {
  'cleric:channel-divinity': { thresholds: [2, 6, 18], initial: 2 },
  'paladin:channel-divinity': { thresholds: [3, 11], initial: 2 },
  'druid:wild-shape': { thresholds: [2, 6, 17], initial: 2 },
  'sorcerer:innate-sorcery': { thresholds: [1], initial: 2, shortRestRestore: 0 },
};

function descriptor(data) {
  const key = `${data.classIdentifier}:${classFeatureIdentifier(data)}`;
  return Object.hasOwn(POOLS, key) ? POOLS[key] : null;
}

export function isClassUsePool(data = {}) {
  return descriptor(data) !== null;
}

/** Bridge existing localized copies without replacing their identifiers or refilling spent uses. */
export function syncedClassUsePool(data = {}, items = []) {
  const profile = descriptor(data);
  if (!profile) return null;
  const level = Math.max(0, ...items.filter((item) => item.type === 'class')
    .map((item) => item.system || item.data || {})
    .filter((item) => item.classIdentifier === data.classIdentifier)
    .map((item) => Number(item.levels) || 0));
  const tiers = profile.thresholds.filter((threshold) => threshold <= level).length;
  if (!tiers) return null;
  const max = profile.initial + tiers - 1;
  const old = data.uses || {};
  const previousMax = Math.max(0, Number(old.max) || 0);
  const previousValue = Math.max(0, Math.min(previousMax, Number(old.value) || 0));
  return { ...old, max, value: Math.max(0, max - (previousMax - previousValue)),
    recovery: 'lr', shortRestRestore: profile.shortRestRestore ?? 1 };
}
