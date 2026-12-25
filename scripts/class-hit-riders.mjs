import { classFeatureIdentifier } from './class-feature-identity.mjs';

const itemData = (item) => item?.system || item?.data || {};

/** Resolve passive damage riders from explicit attack facts and actor inventory. */
export function resolveClassHitRiders({ hit = false, critical = false, weaponType = '', items = [] } = {}) {
  if (!hit) return [];
  const riders = [];
  const paladin = items.some((item) => item?.type === 'class' && itemData(item).classIdentifier === 'paladin'
    && Number(itemData(item).levels) >= 11);
  const radiantFeature = items.some((item) => item?.type === 'feature' && itemData(item).classIdentifier === 'paladin'
    && classFeatureIdentifier(itemData(item)) === 'radiant-strikes');
  if (radiantFeature && paladin && ['melee', 'unarmed'].includes(weaponType)) {
    riders.push({ feature: 'radiant-strikes', dice: `${critical ? 2 : 1}d8`, damageType: 'radiant' });
  }
  return riders;
}

/** Keep different damage types separate while adding the rider to the same hit. */
export function applyClassHitRiders(formula, type, riders = []) {
  const base = String(formula);
  if (!riders.length) return { formula: base };
  const parts = new Map([[type, base]]);
  for (const { dice, damageType } of riders) {
    const existing = parts.get(damageType);
    parts.set(damageType, existing ? `${existing} + ${dice}` : dice);
  }
  const components = Array.from(parts, ([type, formula]) => ({ type, formula }));
  return {
    formula: components.map((part) => part.formula).join(' + '),
    ...(components.length > 1 ? { components } : {}),
  };
}
