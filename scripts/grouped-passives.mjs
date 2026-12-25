import { classFeatureIdentifier } from './class-feature-identity.mjs';

function classLevel(items, classIdentifier) {
  return Math.max(0, ...items.filter((item) => item?.type === 'class')
    .map((item) => item.system || item.data || {})
    .filter((data) => data.classIdentifier === classIdentifier)
    .map((data) => Number(data.levels) || 0));
}

function hasFeature(items, classIdentifier, level, identifier) {
  return classLevel(items, classIdentifier) >= level && items.some((item) => {
    if (item?.type !== 'feature') return false;
    const data = item.system || item.data || {};
    return data.classIdentifier === classIdentifier && Number(data.levelGained) === level
      && classFeatureIdentifier(data) === identifier;
  });
}

export function hasRoving(items = []) {
  return hasFeature(items, 'ranger', 6, 'roving');
}

export function hasDraconicResilience(items = []) {
  return hasFeature(items, 'sorcerer', 3, 'draconic-resilience');
}

export function draconicResilienceHitPoints(items = []) {
  return hasDraconicResilience(items) ? classLevel(items, 'sorcerer') : 0;
}

const INCAPACITATING_CONDITIONS = new Set(['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious']);

export function elusiveBlocksAdvantage(items = [], conditions = []) {
  return hasFeature(items, 'rogue', 18, 'elusive') && !conditions.some((condition) => {
    const id = typeof condition === 'string' ? condition : condition?.id || condition?.identifier;
    return INCAPACITATING_CONDITIONS.has(String(id || '').toLowerCase());
  });
}
