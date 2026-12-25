import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { activeSpellSlotTurn, sameSpellSlotTurn } from './spell-slot-turn.mjs';
import { rageDamageBonusAtLevel } from './rage-mechanics.mjs';

const FRENZY_LOCKS = new Set();

export function frenzyDamageDice({ hasFeature = false, raging = false, recklessAttack = false,
  strengthAttack = false, hit = false, targetCount = 0,
  attackTurn = null, currentTurn = null, lastTurn = null, rageBonus = 0 } = {}) {
  if (!hasFeature || !raging || !recklessAttack || !strengthAttack || !hit
    || Number(targetCount) !== 1 || !sameSpellSlotTurn(attackTurn, currentTurn)
    || sameSpellSlotTurn(lastTurn, attackTurn)) return 0;
  return Math.max(0, Math.trunc(Number(rageBonus) || 0));
}

/** Claims the once-per-turn Frenzy rider before dispatching its damage roll. */
export async function claimFrenzyDamage(actor, options = {}, loom = window.Loom) {
  const attackTurn = options.frenzyTurn;
  const currentTurn = activeSpellSlotTurn(loom?.combat);
  const lockKey = `${actor?.id || ''}:${attackTurn?.combatId || ''}:${attackTurn?.round || ''}:${attackTurn?.castId || ''}`;
  if (!actor?.id || options.attackAbility !== 'str'
    || options.targetBound !== true || Number(options.targetCount) !== 1
    || !sameSpellSlotTurn(attackTurn, currentTurn)
    || FRENZY_LOCKS.has(lockKey)) return null;
  FRENZY_LOCKS.add(lockKey);
  let claim = null;
  try {
    const freshActor = await loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    const items = freshActor?.items || [];
    const feature = items.find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'barbarian'
      && classFeatureIdentifier(item.system || item.data || {}) === 'frenzy');
    const rage = items.find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'barbarian'
      && classFeatureIdentifier(item.system || item.data || {}) === 'rage');
    const reckless = items.find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'barbarian'
      && classFeatureIdentifier(item.system || item.data || {}) === 'reckless-attack');
    const barbarianLevel = Math.max(0, ...items.filter((item) => item.type === 'class'
      && (item.system || item.data || {}).classIdentifier === 'barbarian')
      .map((item) => Number((item.system || item.data || {}).levels) || 0));
    const featureData = feature?.system || feature?.data || {};
    const recklessData = reckless?.system || reckless?.data || {};
    const dice = frenzyDamageDice({ hasFeature: !!feature?.id, raging: (rage?.system || rage?.data || {}).rageActive === true,
      recklessAttack: sameSpellSlotTurn(recklessData.recklessAttackTurn, attackTurn)
        && recklessData.recklessAttackTurn.active === true,
      strengthAttack: options.attackAbility === 'str',
      hit: true, targetCount: 1, attackTurn, currentTurn: activeSpellSlotTurn(loom?.combat),
      lastTurn: featureData.frenzyLastTurn, rageBonus: rageDamageBonusAtLevel(barbarianLevel) });
    if (!feature || barbarianLevel < 3 || dice < 1) return null;
    const useId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await loom.api.put(`/items/${encodeURIComponent(feature.id)}`, {
      data: { ...featureData, frenzyLastTurn: { ...attackTurn, useId } },
    });
    claim = { featureId: String(feature.id), useId, dice };
    return claim;
  } finally {
    FRENZY_LOCKS.delete(lockKey);
  }
}

export async function rollbackFrenzyDamage(actor, claim, loom = window.Loom) {
  if (!actor?.id || !claim?.featureId || !claim?.useId) return false;
  const feature = await loom.api.get(`/items/${encodeURIComponent(claim.featureId)}`).catch(() => null);
  const data = feature?.system || feature?.data || {};
  if (data.frenzyLastTurn?.useId !== claim.useId) return false;
  const restored = { ...data };
  delete restored.frenzyLastTurn;
  await loom.api.put(`/items/${encodeURIComponent(claim.featureId)}`, { data: restored }).catch(() => {});
  return true;
}
