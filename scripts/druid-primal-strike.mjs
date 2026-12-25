import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { activeSpellSlotTurn, sameSpellSlotTurn } from './spell-slot-turn.mjs';

const PRIMAL_STRIKE_TYPES = Object.freeze(['cold', 'fire', 'lightning', 'thunder']);
const PRIMAL_STRIKE_LOCKS = new Set();
const DIVINE_STRIKE_LOCKS = new Set();

/** Cleric and Druid Potent Spellcasting add Wisdom once to their own cantrip damage. */
export function potentSpellcastingBonus(items = [], spellData = {}, wisdomModifier = 0) {
  if (Number(spellData?.spellLevel) !== 0 || spellData?.itemCast
    || !['cleric', 'druid'].includes(spellData?.sourceClassIdentifier)) return 0;
  const classIdentifier = spellData.sourceClassIdentifier;
  const featureIdentifier = classIdentifier === 'cleric' ? 'blessed-strikes' : 'elemental-fury';
  const selected = (items || []).some((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === classIdentifier
    && classFeatureIdentifier(item.system || item.data || {}) === featureIdentifier
    && (item.system || item.data || {}).selectedOption === 'potent-spellcasting');
  return selected ? (Number(wisdomModifier) || 0) : 0;
}

export function improvedPotentSpellcastingTempHp(items = [], spellData = {}, wisdomModifier = 0) {
  const amount = Math.max(0, (Number(wisdomModifier) || 0) * 2);
  if (!amount || spellData.sourceClassIdentifier !== 'cleric'
    || potentSpellcastingBonus(items, spellData, wisdomModifier) === 0) return 0;
  const classIdentifier = spellData.sourceClassIdentifier;
  const improvedIdentifier = 'improved-blessed-strikes';
  return improvedIdentifier && (items || []).some((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === classIdentifier
    && classFeatureIdentifier(item.system || item.data || {}) === improvedIdentifier) ? amount : 0;
}

export function primalStrikeState(items = []) {
  const list = Array.isArray(items) ? items : [];
  const druidLevel = Math.max(0, ...list.filter((item) => item.type === 'class'
    && (item.system || item.data || {}).classIdentifier === 'druid')
    .map((item) => Number((item.system || item.data || {}).levels) || 0));
  const feature = list.find((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'druid'
    && classFeatureIdentifier(item.system || item.data || {}) === 'elemental-fury');
  const chosen = (feature?.system || feature?.data || {}).selectedOption === 'primal-strike';
  if (!feature?.id || !chosen || druidLevel < 7) return null;
  const improved = druidLevel >= 15 && list.some((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'druid'
    && classFeatureIdentifier(item.system || item.data || {}) === 'improved-elemental-fury');
  return { featureId: String(feature.id), dice: improved ? 2 : 1,
    lastTurn: (feature.system || feature.data || {}).primalStrikeLastTurn || null };
}

export function resolvePrimalStrike({ state = null, hit = false, weaponAttack = false,
  attackTurn = null, currentTurn = null, damageType = '' } = {}) {
  const type = String(damageType || '').toLowerCase();
  if (!state?.featureId || !hit || !weaponAttack || !sameSpellSlotTurn(attackTurn, currentTurn)
    || sameSpellSlotTurn(state.lastTurn, attackTurn) || !PRIMAL_STRIKE_TYPES.includes(type)) {
    return { eligible: false, dice: 0, damageType: '', reason: sameSpellSlotTurn(state?.lastTurn, attackTurn) ? 'already-used' : 'unavailable' };
  }
  return { eligible: true, dice: Math.max(1, Math.trunc(Number(state.dice) || 1)), damageType: type, reason: '' };
}

/** Persist Primal Strike's once-per-turn use after the player picks its damage type. */
export async function claimPrimalStrike(actorId, attackTurn, damageType, loom = window.Loom) {
  const currentTurn = activeSpellSlotTurn(loom?.combat);
  const lockKey = `${actorId}:${attackTurn?.combatId || ''}:${attackTurn?.round || ''}:${attackTurn?.castId || ''}`;
  if (!actorId || !sameSpellSlotTurn(attackTurn, currentTurn) || PRIMAL_STRIKE_LOCKS.has(lockKey)) return null;
  PRIMAL_STRIKE_LOCKS.add(lockKey);
  try {
    const actor = await loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    const state = primalStrikeState(actor?.items || []);
    const resolution = resolvePrimalStrike({ state, hit: true, weaponAttack: true,
      attackTurn, currentTurn: activeSpellSlotTurn(loom?.combat), damageType });
    if (!resolution.eligible) return null;
    const feature = (actor.items || []).find((item) => String(item.id) === state.featureId);
    const data = feature.system || feature.data || {};
    const useId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await loom.api.put(`/items/${encodeURIComponent(feature.id)}`, {
      data: { ...data, primalStrikeLastTurn: { ...attackTurn, useId } },
    });
    return { ...resolution, featureId: state.featureId, useId };
  } finally {
    PRIMAL_STRIKE_LOCKS.delete(lockKey);
  }
}

export function divineStrikeState(items = []) {
  const list = Array.isArray(items) ? items : [];
  const clericLevel = Math.max(0, ...list.filter((item) => item.type === 'class'
    && (item.system || item.data || {}).classIdentifier === 'cleric')
    .map((item) => Number((item.system || item.data || {}).levels) || 0));
  const feature = list.find((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'cleric'
    && classFeatureIdentifier(item.system || item.data || {}) === 'blessed-strikes');
  if (!feature?.id || clericLevel < 7 || (feature.system || feature.data || {}).selectedOption !== 'divine-strike') return null;
  const improved = clericLevel >= 14 && list.some((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'cleric'
    && classFeatureIdentifier(item.system || item.data || {}) === 'improved-blessed-strikes');
  return { featureId: String(feature.id), dice: improved ? 2 : 1,
    lastTurn: (feature.system || feature.data || {}).divineStrikeLastTurn || null };
}

export function resolveDivineStrike({ state = null, hit = false, weaponAttack = false,
  attackTurn = null, currentTurn = null, damageType = '' } = {}) {
  const type = String(damageType || '').toLowerCase();
  if (!state?.featureId || !hit || !weaponAttack || !sameSpellSlotTurn(attackTurn, currentTurn)
    || sameSpellSlotTurn(state.lastTurn, attackTurn) || !['necrotic', 'radiant'].includes(type)) {
    return { eligible: false, dice: 0, damageType: '', reason: sameSpellSlotTurn(state?.lastTurn, attackTurn) ? 'already-used' : 'unavailable' };
  }
  return { eligible: true, dice: Math.max(1, Math.trunc(Number(state.dice) || 1)), damageType: type, reason: '' };
}

export async function claimDivineStrike(actorId, attackTurn, damageType, loom = window.Loom) {
  const currentTurn = activeSpellSlotTurn(loom?.combat);
  const lockKey = `${actorId}:${attackTurn?.combatId || ''}:${attackTurn?.round || ''}:${attackTurn?.castId || ''}`;
  if (!actorId || !sameSpellSlotTurn(attackTurn, currentTurn) || DIVINE_STRIKE_LOCKS.has(lockKey)) return null;
  DIVINE_STRIKE_LOCKS.add(lockKey);
  try {
    const actor = await loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    const state = divineStrikeState(actor?.items || []);
    const resolution = resolveDivineStrike({ state, hit: true, weaponAttack: true,
      attackTurn, currentTurn: activeSpellSlotTurn(loom?.combat), damageType });
    if (!resolution.eligible) return null;
    const feature = (actor.items || []).find((item) => String(item.id) === state.featureId);
    const data = feature.system || feature.data || {};
    const useId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await loom.api.put(`/items/${encodeURIComponent(feature.id)}`, {
      data: { ...data, divineStrikeLastTurn: { ...attackTurn, useId } },
    });
    return { ...resolution, featureId: state.featureId, useId };
  } finally {
    DIVINE_STRIKE_LOCKS.delete(lockKey);
  }
}
