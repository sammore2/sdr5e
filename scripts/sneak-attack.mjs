import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { activeSpellSlotTurn, sameSpellSlotTurn } from './spell-slot-turn.mjs';

const ACTIVE_SNEAK_ATTACK = new Set();

export function rogueLevelFromItems(items = []) {
  return Math.max(0, ...(Array.isArray(items) ? items : [])
    .filter((item) => item?.type === 'class' && (item.system || item.data || {}).classIdentifier === 'rogue')
    .map((item) => Math.max(0, Math.trunc(Number((item.system || item.data || {}).levels) || 0))));
}

export function sneakAttackDiceAtLevel(rogueLevel) {
  const level = Math.max(0, Math.min(20, Math.trunc(Number(rogueLevel) || 0)));
  return level > 0 ? Math.ceil(level / 2) : 0;
}

export function resolveSneakAttackEligibility({
  hit = false, hasFeature = false, rogueLevel = 0, finesse = false, ranged = false,
  rolledAdvantage = 0, attackTurn = null, currentTurn = null, lastUsedTurn = null,
  allyConditionConfirmed = false,
} = {}) {
  const dice = sneakAttackDiceAtLevel(rogueLevel);
  if (!hasFeature || dice <= 0) return { eligible: false, reason: 'feature-missing', dice: 0 };
  if (!hit) return { eligible: false, reason: 'attack-missed', dice: 0 };
  if (!finesse && !ranged) return { eligible: false, reason: 'weapon-ineligible', dice: 0 };
  if (!attackTurn || !currentTurn || !sameSpellSlotTurn(attackTurn, currentTurn)) {
    return { eligible: false, reason: 'turn-untracked-or-changed', dice: 0 };
  }
  if (sameSpellSlotTurn(lastUsedTurn, attackTurn)) return { eligible: false, reason: 'already-used-this-turn', dice: 0 };
  if (Number(rolledAdvantage) < 0) return { eligible: false, reason: 'disadvantage', dice: 0 };
  if (Number(rolledAdvantage) !== 1 && allyConditionConfirmed !== true) {
    return { eligible: false, reason: 'ally-confirmation-required', dice: 0 };
  }
  return { eligible: true, reason: '', dice };
}

/** Resolve Sneak Attack from the hit card, ask about board facts the VTT cannot prove, and enforce once per combat turn. */
export async function activateSneakAttack({ actorId, weaponId, attack = {}, targetCastId, dialog, rollDamage }) {
  const loom = globalThis.window?.Loom;
  if (!actorId || !weaponId || !targetCastId || typeof dialog?.wait !== 'function' || typeof rollDamage !== 'function') return false;
  const lockKey = `${actorId}:sneak-attack`;
  if (ACTIVE_SNEAK_ATTACK.has(lockKey)) return false;
  ACTIVE_SNEAK_ATTACK.add(lockKey);
  const localize = (key, fallback) => {
    const value = loom?.i18n?.localize?.(`SRD5E.ClassFeatures.${key}`);
    return value && value !== `SRD5E.ClassFeatures.${key}` ? value : fallback;
  };
  try {
    const actor = await loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    const feature = actor?.items?.find((item) => {
      const data = item.system || item.data || {};
      return item.type === 'feature' && data.classIdentifier === 'rogue' && classFeatureIdentifier(data) === 'sneak-attack';
    });
    const featureData = feature?.system || feature?.data || {};
    const finesse = Array.isArray(attack.weaponProperties) && attack.weaponProperties.includes('finesse');
    const ranged = attack.isRanged === true;
    const base = {
      hit: attack.hit === true,
      hasFeature: !!feature?.id,
      rogueLevel: rogueLevelFromItems(actor?.items || []),
      finesse,
      ranged,
      rolledAdvantage: Number(attack.rolledAdvantage) || 0,
      attackTurn: attack.turn,
      currentTurn: activeSpellSlotTurn(loom?.combat),
      lastUsedTurn: featureData.sneakAttackLastTurn || null,
    };
    let eligibility = resolveSneakAttackEligibility(base);
    if (!eligibility.eligible && eligibility.reason !== 'ally-confirmation-required') {
      const key = eligibility.reason === 'already-used-this-turn' ? 'SneakAttackAlreadyUsed'
        : eligibility.reason === 'turn-untracked-or-changed' ? 'SneakAttackTurnChanged' : 'SneakAttackNotEligible';
      loom?.showToast?.(localize(key, 'Sneak Attack is not available for this attack.'), 'warning');
      return false;
    }

    const content = document.createElement('p');
    content.textContent = Number(attack.rolledAdvantage) === 1
      ? localize('SneakAttackUseConfirm', 'Confirm using Sneak Attack on this hit. It adds the Rogue-level dice to this weapon damage and can be used once per turn.')
      : localize('SneakAttackAllyConfirm', 'Confirm an ally is within 5 feet of the target, is not Incapacitated, and you did not have Disadvantage on the attack roll. Sneak Attack adds its dice to this weapon damage once per turn.');
    const confirmed = await dialog.wait({
      window: { title: localize('SneakAttackTitle', 'Sneak Attack') },
      content,
      width: 460,
      buttons: [
        { action: 'cancel', label: localize('Cancel', 'Cancel'), variant: 'ghost', callback: () => false },
        { action: 'use', label: localize('ApplySneak', 'Apply Sneak Attack'), variant: 'primary', callback: () => true },
      ],
    });
    if (!confirmed) return false;

    const latestActor = await loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    const latestWeapon = latestActor?.items?.find((entry) => entry.type === 'weapon' && String(entry.id) === String(weaponId));
    if (!latestWeapon) return false;
    const latestFeature = latestActor?.items?.find((item) => {
      const data = item.system || item.data || {};
      return item.type === 'feature' && data.classIdentifier === 'rogue' && classFeatureIdentifier(data) === 'sneak-attack';
    });
    const latestData = latestFeature?.system || latestFeature?.data || {};
    eligibility = resolveSneakAttackEligibility({ ...base,
      hasFeature: !!latestFeature?.id,
      rogueLevel: rogueLevelFromItems(latestActor?.items || []),
      currentTurn: activeSpellSlotTurn(loom?.combat),
      lastUsedTurn: latestData.sneakAttackLastTurn || null,
      allyConditionConfirmed: Number(attack.rolledAdvantage) !== 1,
    });
    if (!eligibility.eligible) {
      loom?.showToast?.(localize('SneakAttackAlreadyUsed', 'Sneak Attack was already used this turn.'), 'warning');
      return false;
    }

    const useId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await loom.api.put(`/items/${encodeURIComponent(latestFeature.id)}`, {
      data: { ...latestData, sneakAttackLastTurn: { ...attack.turn, useId } },
    });
    try {
      const rolled = await rollDamage(latestActor, latestWeapon, eligibility.dice);
      if (!rolled) throw new Error('Sneak Attack damage roll did not start.');
      return true;
    } catch (error) {
      const freshFeature = await loom.api.get(`/items/${encodeURIComponent(latestFeature.id)}`).catch(() => null);
      const freshData = freshFeature?.system || freshFeature?.data || {};
      if (freshData.sneakAttackLastTurn?.useId === useId) {
        const reverted = { ...freshData };
        if (base.lastUsedTurn) reverted.sneakAttackLastTurn = base.lastUsedTurn;
        else delete reverted.sneakAttackLastTurn;
        await loom.api.put(`/items/${encodeURIComponent(latestFeature.id)}`, { data: reverted }).catch(() => {});
      }
      throw error;
    }
  } finally {
    ACTIVE_SNEAK_ATTACK.delete(lockKey);
  }
}
