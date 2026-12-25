/** Rolls the common Potion of Healing's exact SRD 5.2 2d4+2 hit points. */
export function rollPotionOfHealing(random = Math.random) {
  const rollD4 = () => {
    const sample = Number(random());
    if (!Number.isFinite(sample)) throw new TypeError('Random source must return a finite number.');
    return Math.min(4, Math.max(1, Math.floor(sample * 4) + 1));
  };
  return rollD4() + rollD4() + 2;
}

const HEALING_BY_RARITY = Object.freeze({
  common: '2d4+2',
  uncommon: '4d4+4',
  rare: '8d4+8',
  'very rare': '10d4+20',
});

/** Resolves source data, including copies from before the Portuguese pack stored formulas. */
export function consumableHealingFormula(data = {}) {
  const byRarity = data.healing?.formulasByRarity;
  const rarity = String(data.rarity || 'common').trim().toLowerCase();
  if (byRarity) return Object.hasOwn(byRarity, rarity) ? byRarity[rarity] : '';
  if (data.healing?.formula) return data.healing.formula;
  return data.identifier === 'pocao-de-cura' && Object.hasOwn(HEALING_BY_RARITY, rarity)
    ? HEALING_BY_RARITY[rarity]
    : '';
}

/** Apply healing up to the actor's effective HP cap and report the actual amount. */
export function cappedHealingResult(currentHp, maxHp, amount) {
  const current = Number(currentHp) || 0;
  const healing = Number(amount) || 0;
  const cap = maxHp !== null && maxHp !== undefined && Number.isFinite(Number(maxHp))
    ? Number(maxHp)
    : current + healing;
  const newValue = Math.min(cap, current + healing);
  return { newValue, actualHealing: Math.max(0, newValue - current) };
}

/**
 * Item state after one use of a consumable, from its data before the use: { data } to save,
 * { delete: true }, or null (unchanged). Uses go down by one; at 0 the next item of a stack starts
 * full, the last one is destroyed when destroyOnEmpty, and anything else stays at 0 (no refill).
 */
export function consumableAfterUse(idata = {}) {
  const max = Number(idata.uses?.max) || 0;
  const value = max > 0 ? (Number(idata.uses?.value) || 0) - 1 : 0;
  if (max > 0 && value > 0) return { data: { ...idata, uses: { ...idata.uses, value } } };
  const qty = Number(idata.quantity) || 1;
  if (qty > 1) return { data: { ...idata, quantity: qty - 1, ...(max > 0 ? { uses: { ...idata.uses, value: max } } : {}) } };
  if (idata.destroyOnEmpty) return { delete: true };
  return max > 0 ? { data: { ...idata, uses: { ...idata.uses, value: 0 } } } : null;
}
