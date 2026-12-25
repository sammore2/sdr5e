// ══════════════════════════════════════════════════════════════════════════
// SRD5E — client entry point (LoomVTT native ruleset)
// Ruleset Version: 0.1.0 — keep aligned with package.json and ruleset.json
// ══════════════════════════════════════════════════════════════════════════
//
// This file registers the Loom-native ruleset and wires implementations from
// scripts/*.mjs. Rules and content coverage are tracked in .dev/ and are not
// implied by successful registration.

import { SystemRegistry, defineSystem, sheets, statusEffects, api, LoomHooks, LoomDialog } from '/_loom/sdk/index.js';
import { prepareActorRow } from './scripts/prepare-data.mjs';
import { getSheetSchema, getItemSheetSchema } from './scripts/sheet-schemas.mjs';
import { getDefaultData } from './scripts/schema.mjs';
import { useSelfIntervention, applyDamageToTargets, applyHealToTargets, applyTempHp, rollSpellHealing, rollSpellSave, applyWeaponSap, applyWeaponSlow, applyWeaponVex, consumeCombatEffectsAfterRoll, recordStudiedAttackMiss, processCombatEffectsTurn, clearCombatEffectsOnEnd, rollWeaponAttack, rollWeaponNick, rollWeaponDamage, rollWeaponGraze, rollWeaponPush, rollWeaponTopple, rollWeaponCleave, resolveConcentrationSaveMessage, rollSpellAttack, rollSpellDamage, rollSpellTriggeredDamage, rollWishStress, splitSpellDamageComponents, loadItemCastSpell, rollUnarmedDamage, castSpell, activateFeature, postItemToChat, useConsumable, rollToolCheck, endRageForHeavyArmor, endRageForIncapacitatedCast, endConcentrationForIncapacitatedCast, endSuperiorDefenseForIncapacitated, processRageCombatTurn, processMonkSelfRestorationTurn, processFighterSurvivorTurn, clearRageCombatTrackingOnEnd, settleBardicGrantDenied, settleBardicGrantApplied, useIndomitableSaveReroll, useTacticalMind, useDisciplinedSurvivor } from './scripts/roll-engine.mjs';
import { syncEquippedEffect, syncPermanentBonusEffect, syncItemEffectTemplates, removeItemEffects } from './scripts/effects.mjs';
import { Srd5eCharacterSheet } from './scripts/character-sheet.mjs';
import { Srd5eNpcSheet } from './scripts/npc-sheet.mjs';
import { Srd5eGroupSheet } from './scripts/group-sheet.mjs';
import { Srd5eVehicleSheet } from './scripts/vehicle-sheet.mjs';
import { Srd5eEncounterSheet } from './scripts/encounter-sheet.mjs';
import { Srd5eItemSheet } from './scripts/item-sheet.mjs';
import { getItemType } from './scripts/utils.mjs';
import { SRD5EApi } from './scripts/api.mjs';
import { registerSettings } from './scripts/settings.mjs';
import { registerCombatInitiative } from './scripts/combat-initiative.mjs';
import { registerMerchantService } from './scripts/merchant-service.mjs';
import { registerLoot } from './scripts/loot.mjs';
import { tileTests } from './scripts/tile-tests.mjs';
import { registerItemTooltips } from './scripts/item-tooltips.mjs';
import { CONDITIONS } from './scripts/config.mjs';
import { attackRollIsCritical } from './scripts/critical-mechanics.mjs';
import { attackDamageBinding, resolveAttackAgainstTarget } from './scripts/attack-target-mechanics.mjs';
import { planStrokeOfLuck, resolvedStrokeOfLuckRoll } from './scripts/class-d20-replacements.mjs';
import { useStrokeOfLuck } from './scripts/roll-engine.mjs';
import { clearHeroicInspirationReroll, getHeroicInspirationReroll, inspectHeroicInspirationReroll, registerHeroicInspirationReroll, resolveHeroicInspirationReroll } from './scripts/inspiration-mechanics.mjs';
import { clearPendingHitDie, getPendingHitDie, hitDieCommitPatch, hitDieHealing } from './scripts/hit-die-mechanics.mjs';
import { hasIndomitableMight, indomitableMightReplacement } from './scripts/class-feature-mechanics.mjs';
import { countercharmCanReroll, countercharmRerollFormula, hasCountercharm } from './scripts/countercharm.mjs';
import { reactionAvailable, spendReaction } from './scripts/reaction-economy.mjs';
import { weaponMasteryGrazeAction, weaponMasteryPushAction, weaponMasterySapAction, weaponMasterySlowAction, weaponMasterySlowDamageRequest, weaponMasteryToppleAction, weaponMasteryVexAction, weaponMasteryCleaveAction, weaponMasteryNickAction } from './scripts/weapon-mastery.mjs';
import { pendingConcentrationSaveAttempts, replaceConcentrationSaveAttempt, resolveConcentrationSaveRoll, restoreConcentrationSaveAttempt as restoreConcentrationAttempt } from './scripts/concentration-mechanics.mjs';
import { forgetSaves, recordSaveOutcome } from './scripts/spell-targeting.mjs';
import { applyD20Intervention, classifyD20Test, resolveD20TestOutcome } from './scripts/d20-intervention-mechanics.mjs';
import { tileHealthChange, tokenHealth } from './scripts/token-resources.mjs';
import { aidApplied, aidEnded } from './scripts/aid-hit-points.mjs';
import { endConcentrationEffects, trackConcentrationEffect } from './scripts/concentration-effects.mjs';
import { activeBardicInspiration, applyBrutalStrike, applySpellEffectToFailedSaves, processDelayedBlastTurn, chooseCunningStrike, chooseSavedTargets, resolveCunningStrike, resolveForcedSave, resolveTokenPush, useStunningStrike } from './scripts/roll-engine.mjs';
import { activateSneakAttack } from './scripts/sneak-attack.mjs';
import { claimDivineStrike, claimPrimalStrike } from './scripts/druid-primal-strike.mjs';
import { damageRollFormula } from './scripts/damage-formula.mjs';
import { chooseUnarmedStrikeDamageType } from './scripts/empowered-strikes.mjs';

const localizeCard = (key) => window.Loom?.i18n?.localize?.(key) || key;
const COUNTERCHARM_LOCKS = new Set();
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const canUserActForRollActor = (actorId) => window.Loom?.user?.isGM === true
  || (!!window.Loom?.user?.character?.id && String(window.Loom.user.character.id) === String(actorId));
// SRD 5.2 "Half Damage": spell damage cards get a "Target succeeded on save" toggle.
// Its state is written to the Apply button as data-half-on-save (read by the click handler).
const localizeCardOr = (key, fallback) => {
  const text = window.Loom?.i18n?.localize?.(key);
  return text && text !== key ? text : fallback;
};
// Multi-type spell damage (SRD 5.2, e.g. Flame Strike fire + radiant): the card label lists each component's type.
const damageComponentsTypeLabel = (components) => components.map((c) => c.type).filter(Boolean).join(' + ');
const halfOnSaveToggleHtml = (meta) => (meta?.srd5eDamage?.saveAbility || meta?.srd5eDamage?.halfOnSuccessfulSave === true)
  ? `<label class="srd5e-half-on-save"><input type="checkbox" data-srd5e-action="half-on-save-toggle"${meta.isHalfOnSave === true ? " checked" : ""}> ${escapeCardHtml(localizeCardOr("SRD5E.Combat.TargetSucceededSave", "Target succeeded on save"))}</label>`
  : "";
const saveDamageAttrs = (meta) => ` data-half-on-save="${meta?.isHalfOnSave === true}" data-half-on-successful-save="${meta?.srd5eDamage?.halfOnSuccessfulSave === true}" data-save-ability="${escapeCardHtml(meta?.srd5eDamage?.saveAbility || '')}" data-save-negates="${escapeCardHtml(meta?.srd5eDamage?.saveNegates || '')}" data-save-source="${escapeCardHtml(meta?.srd5eDamage?.saveSource || '')}" data-drain-id="${escapeCardHtml(meta?.srd5eDamage?.drain?.id || '')}" data-drain-is-actor="${meta?.srd5eDamage?.drain?.isActor === true}" data-attack-damage="${meta?.srd5eDamage?.attack === true}"`;
const escapeCardHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

async function offerImprovedBlessedTempHp(sourceActorId, amount) {
  if (!sourceActorId || !(Number(amount) > 0)) return;
  const key = 'SRD5E.ClassFeatures.';
  const text = (name, fallback) => localizeCardOr(`${key}ImprovedBlessedStrike${name}`, fallback);
  const targets = window.Loom?.user?.targets || [];
  let targetCast = null;
  let targetRecord = null;
  if (targets.length === 1) {
    const targetId = typeof targets[0] === 'string' ? targets[0] : targets[0]?.id;
    if (targetId) {
      targetCast = await api.get(`/cast/${encodeURIComponent(String(targetId))}`).catch(() => null);
      if (targetCast) targetRecord = targetCast.isLinked === true && targetCast.actorId
        ? await api.get(`/actors/${encodeURIComponent(String(targetCast.actorId))}`).catch(() => null)
        : targetCast;
    }
  }
  const select = document.createElement('select');
  select.className = 'srdn-spell-slot-select';
  const selfOption = document.createElement('option');
  selfOption.value = 'self'; selfOption.textContent = text('Self', 'Grant to self'); select.append(selfOption);
  if (targetCast?.id && targetRecord?.systemData?.resources?.health) {
    const targetOption = document.createElement('option');
    targetOption.value = 'target'; targetOption.textContent = text('Target', 'Grant to selected creature'); select.append(targetOption);
  }
  const answer = await LoomDialog.wait({
    window: { title: text('Title', 'Improved Blessed Strikes') },
    content: select,
    buttons: [
      { action: 'cancel', label: localizeCard('SRD5E.ClassFeatures.Cancel'), variant: 'ghost', callback: () => null },
      { action: 'confirm', label: localizeCard('SRD5E.ClassFeatures.Confirm'), variant: 'primary', callback: () => select.value },
    ],
  });
  if (!answer) return;
  let record;
  let path;
  if (answer === 'target' && targetCast && targetRecord) {
    const confirmed = await LoomDialog.wait({
      window: { title: text('Title', 'Improved Blessed Strikes') },
      content: text('Prompt', 'Confirm the selected creature is within 60 feet.' ).replace('{amount}', String(amount)),
      buttons: [
        { action: 'cancel', label: localizeCard('SRD5E.ClassFeatures.Cancel'), variant: 'ghost', callback: () => false },
        { action: 'confirm', label: localizeCard('SRD5E.ClassFeatures.Confirm'), variant: 'primary', callback: () => true },
      ],
    });
    if (!confirmed) return;
    record = targetRecord;
    path = targetCast.isLinked === true && targetCast.actorId
      ? `/actors/${encodeURIComponent(String(targetCast.actorId))}`
      : `/cast/${encodeURIComponent(String(targetCast.id))}`;
  } else {
    record = await api.get(`/actors/${encodeURIComponent(String(sourceActorId))}?populate=true`).catch(() => null);
    path = `/actors/${encodeURIComponent(String(sourceActorId))}`;
  }
  if (!record?.systemData?.resources?.health) return;
  await applyTempHp({ ...record, update: (update) => api.put(path, { systemData: { resources: { health: { temp: update['system.resources.health.temp'] } } } }) }, Number(amount));
}
// SRD 5.2 "Knocking Out a Creature": melee damage cards get an opt-in toggle (unchecked by default).
// Its state is written to the Apply button as data-knock-out (read by the click handler).
const knockOutToggleHtml = (meta) => meta?.srd5eDamage?.melee === true
  ? `<label class="srd5e-knock-out"><input type="checkbox" data-srd5e-action="knock-out-toggle"> ${escapeCardHtml(localizeCardOr("SRD5E.Combat.KnockOut", "Knock out instead of 0 HP"))}</label>`
  : "";

function weaponMasteryToppleButton(meta, target, hit) {
  const action = weaponMasteryToppleAction(meta, target, hit);
  if (!action) return '';
  return `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-weapon-topple">${escapeCardHtml(localizeCard('SRD5E.WeaponMastery.ToppleButton'))}</button></div>`;
}

function weaponMasteryCleaveButton(meta, target, hit) {
  const action = weaponMasteryCleaveAction(meta, target, hit);
  if (!action || meta?.srd5eCleaveAttack) return '';
  return `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-weapon-cleave">${escapeCardHtml(localizeCard('SRD5E.WeaponMastery.CleaveButton'))}</button></div>`;
}

function weaponMasteryNickButtons(meta) {
  const action = weaponMasteryNickAction(meta);
  if (!action) return '';
  return action.candidates.map((candidate) => `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-weapon-nick" data-item-id="${escapeCardHtml(candidate.id)}">${escapeCardHtml(localizeCard('SRD5E.WeaponMastery.NickButton').replace('{weapon}', candidate.name))}</button></div>`).join('');
}

function weaponMasteryGrazeButton(meta, target, hit) {
  const action = weaponMasteryGrazeAction(meta, target, hit);
  if (!action) return '';
  const damageKey = `SRD5E.Damage.${action.damageType[0].toUpperCase()}${action.damageType.slice(1)}`;
  const localizedDamageType = localizeCard(damageKey);
  const damageType = localizedDamageType === damageKey ? action.damageType : localizedDamageType;
  const label = localizeCard('SRD5E.WeaponMastery.GrazeButton')
    .replaceAll('{amount}', String(action.abilityModifier))
    .replaceAll('{type}', damageType);
  return `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-weapon-graze">${escapeCardHtml(label)}</button></div>`;
}

function weaponMasteryPushButton(meta, target, hit) {
  const action = weaponMasteryPushAction(meta, target, hit);
  if (!action) return '';
  return `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-weapon-push">${escapeCardHtml(localizeCard('SRD5E.WeaponMastery.PushButton'))}</button></div>`;
}

function weaponMasterySapButton(meta, target, hit, roll) {
  const action = weaponMasterySapAction(meta, target, hit);
  if (!action || !roll) return '';
  const request = {
    ...action,
    attack: {
      total: Number(roll.total),
      targetAC: Number(target.ac),
      terms: (roll.terms || []).filter((term) => term.kind === 'dice').map((term) => ({
        kind: 'dice', faces: Number(term.faces), rolls: Array.isArray(term.rolls) ? term.rolls.map(Number) : [],
        dropped: Array.isArray(term.dropped) ? term.dropped.map(Boolean) : [],
      })),
    },
  };
  const payload = encodeURIComponent(JSON.stringify(request));
  return `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-weapon-sap" data-actor-id="${escapeCardHtml(action.actorId)}" data-item-id="${escapeCardHtml(action.itemId)}" data-sap-request="${escapeCardHtml(payload)}">${escapeCardHtml(localizeCard('SRD5E.WeaponMastery.SapButton'))}</button></div>`;
}

function weaponMasteryVexPayload(meta, target, hit, roll) {
  const request = weaponMasteryVexAction(meta, target, hit, roll);
  return request ? encodeURIComponent(JSON.stringify(request)) : '';
}

function weaponMasterySlowNotice(meta, target, hit, roll) {
  const action = weaponMasterySlowAction(meta, target, hit, roll);
  if (!action) return '';
  return `<div class="target-vs-row hit">${escapeCardHtml(localizeCard('SRD5E.WeaponMastery.SlowPending'))}</div>`;
}

function weaponMasterySlowPayload(meta, target, hit, roll) {
  const action = weaponMasterySlowAction(meta, target, hit, roll);
  if (!action) return '';
  return encodeURIComponent(JSON.stringify({ ...action, attack: {
    total: Number(roll.total), targetAC: Number(target.ac),
    terms: (roll.terms || []).filter((term) => term.kind === 'dice').map((term) => ({
      kind: 'dice', faces: Number(term.faces), rolls: Array.isArray(term.rolls) ? term.rolls.map(Number) : [],
      dropped: Array.isArray(term.dropped) ? term.dropped.map(Boolean) : [],
    })),
  } }));
}

function sneakAttackButton(meta, target, hit, critical) {
  if (!hit || !meta?.srd5eSneakAttack?.dice || !meta?.actorId || !meta?.itemId || !meta?.srd5eAttackTurn || !target?.castId
    || meta.isSpell || meta.srd5eRollAdvantage < 0) return '';
  const request = {
    hit: true,
    turn: meta.srd5eAttackTurn,
    weaponProperties: meta.srd5eWeaponProperties || [],
    isRanged: meta.isRanged === true,
    rolledAdvantage: Number(meta.srd5eRollAdvantage) || 0,
    attackAbility: meta.srd5eAttackAbility,
    critical: critical === true,
  };
  const payload = encodeURIComponent(JSON.stringify(request));
  return `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-sneak-damage" data-actor-id="${escapeCardHtml(meta.actorId)}" data-item-id="${escapeCardHtml(meta.itemId)}" data-target-id="${escapeCardHtml(target.castId)}" data-sneak-attack="${escapeCardHtml(payload)}">${escapeCardHtml(localizeCardOr('SRD5E.ClassFeatures.ApplySneak', 'Apply Sneak Attack'))} (${Number(meta.srd5eSneakAttack.dice)}d6)</button></div>`;
}

function primalStrikeButton(meta, target, hit, critical = false) {
  if (!hit || !meta?.srd5ePrimalStrike?.dice || !meta?.actorId || !meta?.srd5eAttackTurn || !target?.castId) return '';
  const payload = encodeURIComponent(JSON.stringify(meta.srd5eAttackTurn));
  return `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-primal-strike" data-actor-id="${escapeCardHtml(meta.actorId)}" data-target-id="${escapeCardHtml(target.castId)}" data-attack-turn="${escapeCardHtml(payload)}" data-primal-dice="${Number(meta.srd5ePrimalStrike.dice)}" data-critical="${critical === true}">${escapeCardHtml(localizeCardOr('SRD5E.ClassFeatures.PrimalStrikeApply', 'Apply Primal Strike'))} (${Number(meta.srd5ePrimalStrike.dice)}d8)</button></div>`;
}

function classHitButtons(meta, target, hit, critical = false) {
  if (!meta?.actorId || !target?.castId) return '';
  const button = (action, key, extra) => `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="${action}" data-actor-id="${escapeCardHtml(meta.actorId)}" data-target-id="${escapeCardHtml(target.castId)}"${extra}>${escapeCardHtml(localizeCard(key))}</button></div>`;
  if (!hit) {
    return meta.srd5ePotentCantrip === true && meta.itemId
      ? button('card-spell-damage', 'SRD5E.ClassFeatures.PotentCantripMiss', ` data-item-id="${escapeCardHtml(meta.itemId)}" data-critical="false" data-half-on-save="true" data-attack-target-bound="true"`) : '';
  }
  if (!meta.srd5eAttackTurn) return '';
  const turn = ` data-attack-turn="${escapeCardHtml(encodeURIComponent(JSON.stringify(meta.srd5eAttackTurn)))}"`;
  return (meta.srd5eStunningStrike === true ? button('card-stunning-strike', 'SRD5E.ClassFeatures.StunningStrikeUse', turn) : '')
    + (meta.srd5eBrutalStrike ? button('card-brutal-strike', 'SRD5E.ClassFeatures.BrutalStrikeUse', `${turn} data-critical="${critical === true}" data-type="${escapeCardHtml(meta.srd5eBrutalStrike.type || '')}"`) : '');
}

document.addEventListener('click', async (event) => {
  const btn = event.target instanceof Element ? event.target.closest('[data-srd5e-action="card-stunning-strike"], [data-srd5e-action="card-brutal-strike"], [data-srd5e-action="card-forced-save"], [data-srd5e-action="card-token-push"]') : null;
  if (!btn) return;
  btn.disabled = true;
  let done = false;
  try {
    if (btn.dataset.srd5eAction === 'card-forced-save') {
      done = !!await resolveForcedSave(JSON.parse(decodeURIComponent(btn.dataset.request || '')));
    } else if (btn.dataset.srd5eAction === 'card-token-push') {
      done = (await resolveTokenPush(JSON.parse(decodeURIComponent(btn.dataset.request || '')))).done;
    } else {
      const request = { actorId: btn.dataset.actorId, targetCastId: btn.dataset.targetId, attackTurn: JSON.parse(decodeURIComponent(btn.dataset.attackTurn || '')) };
      done = btn.dataset.srd5eAction === 'card-stunning-strike' ? await useStunningStrike(request)
        : await applyBrutalStrike({ ...request, damageType: btn.dataset.type || '', critical: btn.dataset.critical === 'true' });
    }
  } catch (error) {
    console.error('[srd5e] Class hit option failed:', error);
    window.Loom?.showToast?.(localizeCard('SRD5E.ClassFeatures.HitOptionUnavailable'), 'warning');
  } finally {
    btn.disabled = done;
  }
});

function divineStrikeButton(meta, target, hit, critical = false) {
  if (!hit || !meta?.srd5eDivineStrike?.dice || !meta?.actorId || !meta?.srd5eAttackTurn || !target?.castId) return '';
  const payload = encodeURIComponent(JSON.stringify(meta.srd5eAttackTurn));
  return `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-divine-strike" data-actor-id="${escapeCardHtml(meta.actorId)}" data-target-id="${escapeCardHtml(target.castId)}" data-attack-turn="${escapeCardHtml(payload)}" data-divine-dice="${Number(meta.srd5eDivineStrike.dice)}" data-critical="${critical === true}">${escapeCardHtml(localizeCardOr('SRD5E.ClassFeatures.DivineStrikeApply', 'Apply Divine Strike'))} (${Number(meta.srd5eDivineStrike.dice)}d8)</button></div>`;
}

// ── System registration ──────────────────────────────────────────────────

// `prepareData` is the SDK's first-class declarative hook (LoomSystem.prepareData,
// checked BEFORE anything else in `_runPrepareData`/document-sheet.ts) and the
// ONLY path that runs derived-data prep — the ruleset used to also register a
// `CONFIG.Actor.documentClass` subclass with its own `prepareDerivedData()`
// (a VTT legado `documentClass` pattern) as a defensive fallback, but confirmed
// dead: nothing in the sheets calls `this.document.rollAbilityTest(...)` or
// any of its other methods (every roll goes through the module-level
// `srd5eRoll()` functions directly), and that path only ever runs if
// `prepareData` is missing as an own property — never true here. Removed
// per the project rule against VTT legado compatibility/emulation surface.
function prepareData(row) {
  return prepareActorRow(row);
}

registerSettings();
registerCombatInitiative();
registerMerchantService();
registerLoot();
registerItemTooltips();

/**
 * `LoomSystem.useItem` — the generic entry point a ruleset-agnostic caller
 * (the macro hotbar's `use-item` macro, macro-runner.ts) invokes without
 * knowing SRD5E exists by name. Dispatches by item type to whatever
 * "using" that item already means on the sheet (same functions the sheet's
 * own `data-action` buttons call) — weapon attacks, casts a spell,
 * activates a feature (spends its resource/use), otherwise just posts the
 * item's card to chat (armor/race/class/etc aren't really "usable").
 * Fetches fresh actor/item by id, same reasoning as the card-attack chat
 * button listener below: whoever triggers this isn't necessarily the one
 * with the sheet open.
 */
async function useItem(actorId, itemId) {
  const actor = await window.Loom.api.get(`/actors/${actorId}?populate=true`);
  if (!actor) return;
  const item = await window.Loom.api.get(`/items/${itemId}`);
  if (!item) return;
  const itemType = getItemType(item);
  switch (itemType) {
    case 'weapon':
      await rollWeaponAttack(actor, item);
      break;
    case 'spell':
      await castSpell(actor, item);
      break;
    case 'feature':
      await activateFeature(actor, item);
      break;
    case 'consumable':
      await useConsumable(actor, item);
      break;
    case 'tool':
      await rollToolCheck(actor, item);
      break;
    default:
      await postItemToChat(actor, item);
  }
}

SystemRegistry.register(defineSystem({
  id: 'srd5e',
  title: 'SRD5E (Modern SRD)',
  version: '0.1.0',
  actorTypes: ['character', 'npc', 'group', 'vehicle', 'encounter'],
  itemTypes: ['weapon', 'armor', 'feature', 'item', 'language', 'race', 'class', 'subclass', 'background', 'feat', 'spell', 'consumable', 'tool', 'loot', 'container'],
  getDefaultData,
  getSheetSchema,
  getItemSheetSchema,
  prepareData,
  useItem,
  tileTests,
}));

for (const cond of CONDITIONS) {
  if (!statusEffects.get?.(cond.id)) statusEffects.register(cond);
}

// Public system API — a real centralized facade (equivalent to the API
// class of this system's first version), kept in its own module (scripts/api.mjs) instead of built inline
// here so this entry point stays focused on system registration/wiring, not
// the API surface itself.
window.SRD5E = SRD5EApi;
window.SDR5E = SRD5EApi; // old misspelled name, kept for existing addons and macros

document.addEventListener("change", (event) => {
  const toggle = event.target instanceof Element ? event.target.closest("[data-srd5e-action=\"half-on-save-toggle\"]") : null;
  if (!toggle) return;
  const apply = toggle.closest(".damage-button-section")?.querySelector("[data-srd5e-action=\"apply-damage\"]");
  if (apply) apply.dataset.halfOnSave = toggle.checked ? "true" : "false";
});

document.addEventListener("change", (event) => {
  const toggle = event.target instanceof Element ? event.target.closest("[data-srd5e-action=\"knock-out-toggle\"]") : null;
  if (!toggle) return;
  const apply = toggle.closest(".damage-button-section")?.querySelector("[data-srd5e-action=\"apply-damage\"]");
  if (apply) apply.dataset.knockOut = toggle.checked ? "true" : "false";
});

document.addEventListener('click', async (event) => {
  const btn = event.target instanceof Element ? event.target.closest('[data-srd5e-action="apply-fall-damage"]') : null;
  if (!btn || btn.disabled) return;
  const targetId = String(btn.dataset.targetId || '');
  const amount = Math.max(0, Number(btn.dataset.amount) || 0);
  if (!targetId || amount <= 0) return;
  btn.disabled = true;
  try {
    const confirmed = await LoomDialog.wait({
      window: { title: localizeCard('SRD5E.ClassFeatures.SlowFallTitle') },
      content: localizeCard('SRD5E.ClassFeatures.SlowFallConfirmFall'),
      buttons: [
        { action: 'cancel', label: localizeCard('SRD5E.ClassFeatures.Cancel'), variant: 'ghost', callback: () => false },
        { action: 'apply', label: localizeCard('SRD5E.ClassFeatures.SlowFallApply'), variant: 'primary', callback: () => true },
      ],
    });
    if (confirmed !== true) return;
    await applyDamageToTargets(amount, btn.dataset.type || '', [targetId], { fallingDamage: true });
  } catch (error) {
    console.error('[srd5e] Fall damage application did not complete:', error);
    window.Loom?.showToast?.(error.message || localizeCard('SRD5E.ClassFeatures.SlowFallFailed'), 'warning');
  } finally { btn.disabled = false; }
});

// Click handler for the "Apply Damage" button rendered into roll cards (see
// the `renderRollCard` wrapper below) — a ruleset-owned delegated listener,
// NOT a case added to the core sidebar's
// click switch (client/screens/game-hud/sidebar.ts is a closed if/else chain
// with no fallback for unrecognized actions; extending it would mean editing
// shared core code for one ruleset). `data-srd5e-action` is a deliberately
// separate attribute from the core's own `data-action`, so this listener
// only ever reacts to buttons SRD5E itself renders into chat HTML.
document.addEventListener('click', async (event) => {
  const btn = event.target instanceof Element ? event.target.closest('[data-srd5e-action="apply-damage"]') : null;
  if (!btn) return;
  const amount = Number(btn.dataset.amount) || 0;
  const type = btn.dataset.type || '';
  const targetIds = btn.hasAttribute('data-target-id') ? [btn.dataset.targetId] : undefined;
  const critical = btn.dataset.critical === 'true';
  const halfOnSave = btn.dataset.halfOnSave === 'true';
  const melee = btn.dataset.melee === 'true';
  const knockOut = melee && btn.dataset.knockOut === 'true';
  let vexRequest = null;
  let slowRequest = null;
  let components = null;
  try { vexRequest = btn.dataset.vexRequest ? JSON.parse(decodeURIComponent(btn.dataset.vexRequest)) : null; } catch {}
  try { slowRequest = btn.dataset.slowRequest ? JSON.parse(decodeURIComponent(btn.dataset.slowRequest)) : null; } catch {}
  try { components = btn.dataset.components ? JSON.parse(btn.dataset.components) : null; } catch {}
  btn.disabled = true;
  try {
    const savedTargetIds = !targetIds && (btn.dataset.saveAbility || btn.dataset.halfOnSuccessfulSave === 'true')
      ? await chooseSavedTargets(btn.dataset.saveSource, halfOnSave) : undefined;
    if (savedTargetIds === null) return;
    const results = await applyDamageToTargets(amount, type, targetIds, {
      critical, halfOnSave, savedTargetIds, knockOut, melee, attackDamage: btn.dataset.attackDamage === 'true',
      saveAbility: btn.dataset.saveAbility || '',
      saveNegates: btn.dataset.saveNegates || '',
      halfOnSuccessfulSave: btn.dataset.halfOnSuccessfulSave === 'true',
      components: Array.isArray(components) && components.length ? components : null,
    });
    if (btn.dataset.saveSource) forgetSaves(btn.dataset.saveSource, results.map((result) => result.castId));
    const drained = btn.dataset.drainId ? Math.floor(results.reduce((sum, result) => sum + Number(result.finalAmount), 0) / 2) : 0;
    if (drained > 0) {
      const healed = await applyHealToTargets(drained, [{ id: btn.dataset.drainId, isActor: btn.dataset.drainIsActor === 'true' }]);
      window.Loom?.showToast?.(localizeCard(healed.length ? 'SRD5E.Spell.DrainHealed' : 'SRD5E.Spell.DrainManual').replace('{amount}', String(drained)), healed.length ? 'info' : 'warning');
    }
    const blessedAmount = Number(btn.dataset.improvedBlessedTempHp) || 0;
    if (blessedAmount > 0 && results.some((result) => Number(result.finalAmount) > 0)) {
      await offerImprovedBlessedTempHp(btn.dataset.sourceActorId, blessedAmount);
    }
    const confirmedDamage = vexRequest && results.some((result) => String(result.castId) === String(vexRequest.targetCastId)
      && Number(result.finalAmount) > 0);
    if (confirmedDamage) {
      const payload = encodeURIComponent(JSON.stringify(vexRequest));
      const action = `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-weapon-vex" data-actor-id="${escapeCardHtml(vexRequest.actorId)}" data-item-id="${escapeCardHtml(vexRequest.itemId)}" data-vex-request="${escapeCardHtml(payload)}">${escapeCardHtml(localizeCard('SRD5E.WeaponMastery.VexButton'))}</button></div>`;
      await window.Loom.chat.post({
        content: action,
        flags: { srd5e: { name: localizeCard('SRD5E.WeaponMastery.VexTitle'), description: action } },
      });
    }
    const request = weaponMasterySlowDamageRequest(slowRequest, results);
    if (request) {
      const payload = encodeURIComponent(JSON.stringify(request));
      const action = `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-weapon-slow" data-actor-id="${escapeCardHtml(request.actorId)}" data-item-id="${escapeCardHtml(request.itemId)}" data-slow-request="${escapeCardHtml(payload)}">${escapeCardHtml(localizeCard('SRD5E.WeaponMastery.SlowApplyButton'))}</button></div>`;
      await window.Loom.chat.post({
        content: action,
        flags: { srd5e: { name: localizeCard('SRD5E.WeaponMastery.SlowTitle'), description: action } },
      });
    }
  } catch (error) {
    console.error('[srd5e] Damage application did not complete:', error);
  } finally { btn.disabled = false; }
});

const SELF_INTERVENTION_LABELS = { 'peerless-skill': 'PeerlessSkill', 'dark-ones-own-luck': 'DarkOnesOwnLuck' };
document.addEventListener('click', async (event) => {
  const button = event.target instanceof Element
    ? event.target.closest('[data-srd5e-action="use-self-intervention"]') : null;
  if (!button || button.disabled) return;
  button.disabled = true;
  let used = false;
  try {
    used = await useSelfIntervention(JSON.parse(button.dataset.rollSnapshot || 'null'), button.dataset.intervention);
  } catch (error) {
    console.error('[srd5e] Roll intervention failed:', error);
  }
  if (used) return;
  button.disabled = false;
  window.Loom?.showToast?.(localizeCard('SRD5E.ClassFeatures.HitOptionUnavailable'), 'warning');
});

document.addEventListener('click', async (event) => {
  const button = event.target instanceof Element
    ? event.target.closest('[data-srd5e-action="use-bardic-inspiration"]') : null;
  if (!button || button.disabled) return;
  if (!window.Loom.user?.isGM) {
    window.Loom.showToast?.(localizeCard('SRD5E.ClassFeatures.BardicInspirationAskGM'), 'info');
    return;
  }
  button.disabled = true;
  try {
    const snapshot = JSON.parse(button.dataset.rollSnapshot || 'null');
    const actorId = snapshot?.meta?.actorId || snapshot?.actorId;
    const source = snapshot?.meta?.srd5eBardicInspiration;
    const outcome = snapshot ? resolveD20TestOutcome(snapshot) : null;
    if (!actorId || !source?.effectId || (!outcome && !classifyD20Test(snapshot)) || outcome?.outcome === 'success') {
      throw new Error(localizeCardOr('SRD5E.ClassFeatures.BardicInspirationNoLongerEligible', 'This roll is no longer eligible.'));
    }
    if (!outcome || outcome.outcome === 'unknown') {
      const confirmed = await LoomDialog.wait({
        window: { title: localizeCard('SRD5E.ClassFeatures.UseBardicInspirationDie') },
        content: localizeCard('SRD5E.ClassFeatures.BardicInspirationConfirmFailure'),
        buttons: [
          { action: 'cancel', label: localizeCard('SRD5E.ClassFeatures.Cancel'), variant: 'ghost', callback: () => false },
          { action: 'confirm', label: localizeCard('SRD5E.ClassFeatures.Confirm'), variant: 'primary', callback: () => true },
        ],
      });
      if (confirmed !== true) { button.disabled = false; return; }
    }
    const die = String(source.die || '').toLowerCase();
    const sides = Number(die.slice(1));
    if (!/^d(?:6|8|10|12)$/.test(die)) throw new Error('The Bardic Inspiration die is unavailable.');
    const active = await activeBardicInspiration(actorId);
    if (active?.id !== source.effectId || active.die !== die) throw new Error(localizeCardOr('SRD5E.ClassFeatures.BardicInspirationNoLongerEligible', 'This roll is no longer eligible.'));
    const removed = await window.Loom.effects.delete(source.effectId);
    if (removed?.success !== true) throw new Error('The Bardic Inspiration die could not be consumed.');
    const requestId = crypto.randomUUID();
    window.Loom.dispatchRoll({
      formula: `1d${sides}`,
      actorId,
      mode: snapshot.mode || 'public',
      meta: { label: `Bardic Inspiration (${die})`, actorId,
        srd5eBardicIntervention: { requestId, snapshot, die } },
    });
  } catch (error) {
    button.disabled = false;
    window.Loom?.showToast?.(error.message || 'Bardic Inspiration could not be used.', 'warning');
  }
});

document.addEventListener('click', async (event) => {
  const btn = event.target instanceof Element ? event.target.closest('[data-srd5e-action="apply-heal"]') : null;
  if (!btn) return;
  const amount = Number(btn.dataset.amount) || 0;
  const targetIds = btn.hasAttribute('data-target-id') && btn.dataset.targetId ? [btn.dataset.targetId] : undefined;
  const actorTarget = btn.dataset.targetActorId ? { actor: { id: btn.dataset.targetActorId } } : undefined;
  btn.disabled = true;
  try {
    const results = await applyHealToTargets(amount, targetIds, actorTarget);
    const casterHealing = Number(btn.dataset.casterHealing) || 0;
    if (casterHealing > 0 && results?.length) {
      const healed = await Promise.all(results.map((result) => api.get(`/cast/${encodeURIComponent(result.castId)}`).catch(() => null)));
      if (healed.some((cast) => cast && String(cast.actorId || '') !== btn.dataset.casterActorId)) {
        await applyHealToTargets(casterHealing, [{ id: btn.dataset.casterActorId, isActor: true }]);
      }
    }
    if (!results || !results.length) {
      window.Loom?.showToast?.(localizeCardOr('SRD5E.Combat.SelectTargetToHeal', 'Select a target token on the canvas to apply healing.'), 'info');
    }
  } catch (error) {
    console.error('[srd5e] Healing application did not complete:', error);
  } finally {
    btn.disabled = false;
  }
});

document.addEventListener('click', async (event) => {
  const btn = event.target instanceof Element ? event.target.closest('[data-srd5e-action="indomitable-might"]') : null;
  if (!btn) return;
  btn.disabled = true;
  try {
    const actor = await api.get(`/actors/${btn.dataset.actorId}?populate=true`);
    if (actor?.type !== 'character' || !hasIndomitableMight(actor.items)) throw new Error('Feature unavailable.');
    const score = Number(actor.systemData?.abilities?.str?.value);
    const total = Number(btn.dataset.total);
    const replacement = indomitableMightReplacement('str', total, score, true);
    if (replacement === null) throw new Error('This result is not eligible.');
    const escapedName = String(actor.name || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const text = localizeCard('SRD5E.ClassFeatures.IndomitableMightUsed')
      .replaceAll('{original}', String(total)).replaceAll('{score}', String(replacement));
    await window.Loom.chat.post({
      speaker: window.Loom.chat.author({ actor }),
      content: `<div class="srd5e-roll-card"><div class="card-header">${escapedName} — ${localizeCard('SRD5E.ClassFeatures.IndomitableMight')}</div><div class="dice-total">${replacement}</div><div>${text}</div></div>`,
      flags: { srd5e: { name: localizeCard('SRD5E.ClassFeatures.IndomitableMight'), description: text } },
    });
    btn.disabled = true;
    btn.textContent = localizeCard('SRD5E.ClassFeatures.IndomitableMightUsedButton');
  } catch {
    btn.disabled = false;
    window.Loom?.showToast?.(localizeCard('SRD5E.ClassFeatures.IndomitableMightUnavailable'), 'warning');
  }
});

// Handout 40 — botões Attack/Damage embutidos no card de ativação
// (Passo 3). Busca actor/item frescos via API porque quem clica pode ser
// QUALQUER cliente vendo a mensagem no chat, não só quem tem a ficha aberta.
/** Card button attribute for a spell cast from a magic item (see loadItemCastSpell). */
function itemSpellAttr(itemSpell) {
  return itemSpell ? ` data-item-spell="${encodeURIComponent(JSON.stringify(itemSpell))}"` : '';
}

document.addEventListener('click', async (event) => {
  const button = event.target instanceof Element ? event.target.closest('[data-srd5e-action="use-stroke-of-luck"]') : null;
  if (!button || button.disabled) return;
  const messageId = button.closest('[data-message-id]')?.dataset.messageId;
  if (!messageId) return;
  button.disabled = true;
  let used = false;
  try {
    used = await useStrokeOfLuck(messageId);
    if (used) button.textContent = localizeCard('SRD5E.ClassFeatures.StrokeOfLuckUsed');
  } catch (error) {
    console.error('[srd5e] Stroke of Luck could not replace the roll:', error);
  } finally {
    if (!used) {
      button.disabled = false;
      window.Loom?.showToast?.(localizeCard('SRD5E.ClassFeatures.StrokeOfLuckUnavailable'), 'warning');
    }
  }
});

document.addEventListener('click', async (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const btn = target?.closest('[data-srd5e-action="use-countercharm"], [data-srd5e-action="card-primal-strike"], [data-srd5e-action="card-divine-strike"], [data-srd5e-action="card-spell-triggered"], [data-srd5e-action="card-spell-effect"], [data-srd5e-action="resolve-concentration-save"], [data-srd5e-action="use-indomitable-save"], [data-srd5e-action="use-tactical-mind"], [data-srd5e-action="use-disciplined-survivor"], [data-srd5e-action="card-attack"], [data-srd5e-action="card-damage"], [data-srd5e-action="card-sneak-damage"], [data-srd5e-action="card-cleave-damage"], [data-srd5e-action="card-spell-attack"], [data-srd5e-action="card-spell-damage"], [data-srd5e-action="card-spell-heal"], [data-srd5e-action="card-spell-save"], [data-srd5e-action="card-unarmed-damage"], [data-srd5e-action="card-weapon-topple"], [data-srd5e-action="card-weapon-graze"], [data-srd5e-action="card-weapon-push"], [data-srd5e-action="card-weapon-cleave"], [data-srd5e-action="card-weapon-nick"], [data-srd5e-action="card-weapon-sap"], [data-srd5e-action="card-weapon-vex"], [data-srd5e-action="card-weapon-slow"], [data-srd5e-action="card-wish-stress"]');
  if (!btn) return;
  const action = btn.dataset.srd5eAction;
  if (action === 'use-countercharm') {
    btn.disabled = true;
    const lockKey = String(window.Loom?.user?.character?.id || '');
    if (!lockKey || COUNTERCHARM_LOCKS.has(lockKey)) return;
    COUNTERCHARM_LOCKS.add(lockKey);
    try {
      const snapshot = JSON.parse(decodeURIComponent(btn.dataset.rollSnapshot || ''));
      const meta = snapshot?.meta || {};
      const outcome = snapshot ? resolveD20TestOutcome(snapshot) : null;
      const bardId = window.Loom?.user?.character?.id;
      if (meta.srd5eTestType !== 'saving-throw' || outcome?.outcome !== 'failure' || !meta.actorId
        || !bardId || meta.srd5eCountercharmReroll === true) throw new Error(localizeCard('SRD5E.ClassFeatures.CountercharmUnavailable'));
      const bard = await api.get(`/actors/${encodeURIComponent(bardId)}?populate=true`);
      if (bard?.type !== 'character' || !hasCountercharm(bard.items || [])) {
        throw new Error(localizeCard('SRD5E.ClassFeatures.CountercharmUnavailable'));
      }
      const ability = String(meta.srd5eSave?.ability || meta.srd5eAbilityKey || '');
      const dc = Number(meta.srd5eSave?.dc ?? meta.dc);
      if (!['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(ability) || !Number.isFinite(dc)) {
        throw new Error(localizeCard('SRD5E.ClassFeatures.CountercharmUnavailable'));
      }
      const combat = window.Loom?.combat;
      const worldId = window.Loom?.world?.id;
      const casts = worldId ? await api.get(`/cast?worldId=${encodeURIComponent(worldId)}`) : [];
      const bardCast = (Array.isArray(casts) ? casts : []).find((cast) => cast.isLinked === true
        && String(cast.actorId || '') === String(bard.id));
      const reactionState = bard.systemData?.resources?.srd5eReactionSpent || null;
      if (!bardCast || !reactionAvailable(reactionState, combat)) {
        throw new Error(localizeCard('SRD5E.ClassFeatures.CountercharmUnavailable'));
      }
      const confirmed = await LoomDialog.wait({
        window: { title: localizeCard('SRD5E.ClassFeatures.CountercharmTitle') },
        content: localizeCard('SRD5E.ClassFeatures.CountercharmConfirm'),
        buttons: [
          { action: 'cancel', label: localizeCard('SRD5E.ClassFeatures.Cancel'), variant: 'ghost', callback: () => false },
          { action: 'reroll', label: localizeCard('SRD5E.ClassFeatures.CountercharmUse'), variant: 'primary', callback: () => true },
        ],
      });
      if (confirmed !== true || !countercharmCanReroll({ failed: outcome.outcome === 'failure', conditionConfirmed: confirmed,
        bardInRange: confirmed, targetCanHear: confirmed, reactionAvailable: confirmed })) {
        btn.disabled = false;
        return;
      }
      const freshBard = await api.get(`/actors/${encodeURIComponent(bard.id)}?populate=true`);
      if (!freshBard || !hasCountercharm(freshBard.items || [])) {
        throw new Error(localizeCard('SRD5E.ClassFeatures.CountercharmUnavailable'));
      }
      const nextReactionState = spendReaction(freshBard.systemData?.resources?.srd5eReactionSpent || null,
        window.Loom?.combat, freshBard.id, bardCast.id);
      if (!nextReactionState) throw new Error(localizeCard('SRD5E.ClassFeatures.CountercharmUnavailable'));
      const priorReactionState = freshBard.systemData?.resources?.srd5eReactionSpent || null;
      const freshResources = { ...(freshBard.systemData?.resources || {}), srd5eReactionSpent: nextReactionState };
      await api.put(`/actors/${encodeURIComponent(freshBard.id)}`, { systemData: { resources: freshResources } });
      const formula = countercharmRerollFormula(meta.srd5eCheckBonus, meta.srd5eRollAdvantage);
      try {
        window.Loom.dispatchRoll({
          formula, actorId: meta.actorId, mode: snapshot.mode || 'public',
          meta: { label: localizeCard('SRD5E.ClassFeatures.CountercharmRerollLabel'), actorId: meta.actorId,
            srd5eTestType: 'saving-throw', srd5eAbilityKey: ability, srd5eRollAdvantage: formula.startsWith('2d20') ? 1 : 0,
            srd5eCheckBonus: Number(meta.srd5eCheckBonus) || 0, srd5eSave: { ...meta.srd5eSave, ability, dc }, dc,
            srd5eCountercharmReroll: true, srd5eCountercharmBardId: String(bard.id) },
        });
      } catch (error) {
        await api.put(`/actors/${encodeURIComponent(freshBard.id)}`, { systemData: { resources: {
          ...freshResources, srd5eReactionSpent: priorReactionState,
        } } }).catch(() => {});
        throw error;
      }
    } catch (error) {
      btn.disabled = false;
      window.Loom?.showToast?.(error.message || localizeCard('SRD5E.ClassFeatures.CountercharmUnavailable'), 'warning');
    } finally {
      COUNTERCHARM_LOCKS.delete(lockKey);
    }
    return;
  }
  if (action === 'card-spell-save') {
    const ability = btn.dataset.ability;
    const dc = Number(btn.dataset.dc);
    if (['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(ability) && Number.isFinite(dc) && dc > 0) {
      await rollSpellSave(ability, dc, btn.dataset.fromSpell === 'true', {
        source: btn.closest('[data-message-id]')?.dataset.messageId || '', ignoresCover: btn.dataset.ignoresCover === 'true',
      });
    }
    return;
  }
  if (action === 'resolve-concentration-save') {
    const messageId = btn.closest('[data-message-id]')?.dataset.messageId;
    if (!messageId) return;
    btn.disabled = true;
    let resolved = false;
    try {
      const result = await resolveConcentrationSaveMessage(messageId);
      resolved = result?.resolved === true;
      if (!resolved) window.Loom?.showToast?.(localizeCard('SRD5E.ConcentrationSave.NoLongerActive'), 'warning');
    } catch (error) {
      console.error('[srd5e] failed to resolve Concentration save:', error);
      window.Loom?.showToast?.(localizeCard('SRD5E.ConcentrationSave.ResolveFailed'), 'warning');
    } finally {
      btn.disabled = resolved;
    }
    return;
  }
  if (action === 'use-indomitable-save') {
    btn.disabled = true;
    try {
      const snapshot = JSON.parse(decodeURIComponent(btn.dataset.rollSnapshot || ''));
      const used = await useIndomitableSaveReroll(snapshot);
      if (!used) btn.disabled = false;
      else btn.textContent = localizeCard('SRD5E.ClassFeatures.IndomitableUsed');
    } catch (error) {
      console.error('[srd5e] Indomitable reroll failed:', error);
      btn.disabled = false;
      window.Loom?.showToast?.(localizeCard('SRD5E.ClassFeatures.IndomitableFailed'), 'warning');
    }
    return;
  }
  if (action === 'use-tactical-mind') {
    btn.disabled = true;
    try {
      const snapshot = JSON.parse(decodeURIComponent(btn.dataset.rollSnapshot || ''));
      const used = await useTacticalMind(snapshot);
      if (!used) btn.disabled = false;
      else btn.textContent = localizeCard('SRD5E.ClassFeatures.TacticalMindUsed');
    } catch (error) {
      console.error('[srd5e] Tactical Mind failed:', error);
      btn.disabled = false;
      window.Loom?.showToast?.(localizeCard('SRD5E.ClassFeatures.TacticalMindFailed'), 'warning');
    }
    return;
  }
  if (action === 'use-disciplined-survivor') {
    btn.disabled = true;
    try {
      const snapshot = JSON.parse(decodeURIComponent(btn.dataset.rollSnapshot || ''));
      const used = await useDisciplinedSurvivor(snapshot);
      if (!used) btn.disabled = false;
      else btn.textContent = localizeCard('SRD5E.ClassFeatures.DisciplinedSurvivorUsed');
    } catch (error) {
      console.error('[srd5e] Disciplined Survivor reroll failed:', error);
      btn.disabled = false;
      window.Loom?.showToast?.(localizeCard('SRD5E.ClassFeatures.DisciplinedSurvivorFailed'), 'warning');
    }
    return;
  }
  if (action === 'card-weapon-nick') {
    const messageId = btn.closest('[data-message-id]')?.dataset.messageId;
    if (!messageId) return;
    btn.disabled = true;
    try {
      const result = await rollWeaponNick(messageId, btn.dataset.itemId);
      if (result?.rolled) btn.textContent = localizeCard(result.trackingFailed
        ? 'SRD5E.WeaponMastery.NickTrackingFailed' : 'SRD5E.WeaponMastery.NickUsed');
      else window.Loom?.showToast?.(localizeCard('SRD5E.WeaponMastery.NickFailed'), 'warning');
      btn.disabled = result?.rolled === true;
    } catch (error) {
      console.error('[srd5e] Nick attack could not be completed:', error);
      btn.disabled = false;
      window.Loom?.showToast?.(localizeCard('SRD5E.WeaponMastery.NickFailed'), 'warning');
    }
    return;
  }
  if (['card-weapon-topple', 'card-weapon-graze', 'card-weapon-push', 'card-weapon-cleave'].includes(action)) {
    const messageId = btn.closest('[data-message-id]')?.dataset.messageId;
    if (!messageId) {
      window.Loom?.showToast?.(localizeCard('SRD5E.WeaponMastery.FlowFailed'), 'warning');
      return;
    }
    btn.disabled = true;
    let consume = false;
    try {
      if (action === 'card-weapon-cleave') {
        const result = await rollWeaponCleave(messageId);
        consume = result?.rolled === true;
      } else if (action === 'card-weapon-topple') {
        const result = await rollWeaponTopple(messageId);
        consume = !!result?.outcome;
      } else if (action === 'card-weapon-graze') {
        const result = await rollWeaponGraze(messageId);
        consume = Array.isArray(result) && result.length > 0;
      } else {
        const result = await rollWeaponPush(messageId);
        if (result?.cancelled) return;
        consume = result?.done === true;
        if (result?.manual) btn.textContent = localizeCard('SRD5E.WeaponMastery.PushOffered');
      }
      if (!consume) window.Loom?.showToast?.(localizeCard('SRD5E.WeaponMastery.FlowFailed'), 'warning');
    } catch (error) {
      console.error('[srd5e] Weapon mastery action could not be completed:', error);
      window.Loom?.showToast?.(localizeCard('SRD5E.WeaponMastery.FlowFailed'), 'warning');
    } finally {
      btn.disabled = consume;
    }
    return;
  }
  const actorId = btn.dataset.actorId;
  const itemId = btn.dataset.itemId;
  if (!actorId) return;
  btn.disabled = true;
  let consumeButton = false;
  try {
    const actor = await window.Loom.api.get(`/actors/${actorId}?populate=true`);
    if (!actor) return;
    const damageOptions = {
      ...(btn.hasAttribute('data-critical') ? { critical: btn.dataset.critical === 'true' } : {}),
      ...(btn.dataset.attackTargetBound === 'true' ? {
        targetBound: true,
        ...(btn.dataset.targetId ? { targetId: btn.dataset.targetId } : {}),
      } : {}),
      ...(btn.dataset.rageEligible === 'true' ? { rageEligible: true } : {}),
      ...(btn.dataset.attackAbility ? { attackAbility: btn.dataset.attackAbility, targetCount: Number(btn.dataset.targetCount) } : {}),
      ...(btn.dataset.frenzyTurn ? { frenzyTurn: JSON.parse(decodeURIComponent(btn.dataset.frenzyTurn)) } : {}),
      ...(btn.dataset.vexRequest ? { vexRequest: JSON.parse(decodeURIComponent(btn.dataset.vexRequest)) } : {}),
      ...(btn.dataset.slowRequest ? { slowRequest: JSON.parse(decodeURIComponent(btn.dataset.slowRequest)) } : {}),
      ...(btn.dataset.cleaveAttack === 'true' ? { cleaveAttack: true } : {}),
    };
    if (action === 'card-primal-strike') {
      const select = document.createElement('select');
      select.className = 'srdn-spell-slot-select';
      for (const [value, label] of [['cold', 'Cold'], ['fire', 'Fire'], ['lightning', 'Lightning'], ['thunder', 'Thunder']]) {
        const option = document.createElement('option'); option.value = value; option.textContent = label; select.append(option);
      }
      const picked = await LoomDialog.wait({
        window: { title: localizeCard('SRD5E.ClassFeatures.PrimalStrike') },
        content: select,
        buttons: [
          { action: 'cancel', label: localizeCard('SRD5E.ClassFeatures.Cancel'), variant: 'ghost', callback: () => null },
          { action: 'apply', label: localizeCard('SRD5E.ClassFeatures.PrimalStrikeApply'), variant: 'primary', callback: () => select.value },
        ],
      });
      if (!picked) return;
      const attackTurn = JSON.parse(decodeURIComponent(btn.dataset.attackTurn || ''));
      const claimed = await claimPrimalStrike(actorId, attackTurn, picked);
      if (!claimed) {
        window.Loom?.showToast?.(localizeCard('SRD5E.ClassFeatures.PrimalStrikeUnavailable'), 'warning');
        return;
      }
      const formula = damageRollFormula(`${claimed.dice}d8`, btn.dataset.critical === 'true');
      window.Loom.dispatchRoll({ formula, actorId, mode: 'public', meta: {
        label: `${localizeCard('SRD5E.ClassFeatures.PrimalStrike')} (${formula} ${picked})`,
        srd5eDamage: { type: picked, critical: btn.dataset.critical === 'true', melee: false,
          targetBound: true, targetId: btn.dataset.targetId },
      } });
      consumeButton = true;
      btn.textContent = localizeCard('SRD5E.ClassFeatures.PrimalStrikeApplied');
      return;
    }
    if (action === 'card-divine-strike') {
      const select = document.createElement('select');
      select.className = 'srdn-spell-slot-select';
      for (const [value, label] of [['necrotic', 'Necrotic'], ['radiant', 'Radiant']]) {
        const option = document.createElement('option'); option.value = value; option.textContent = label; select.append(option);
      }
      const picked = await LoomDialog.wait({
        window: { title: localizeCard('SRD5E.ClassFeatures.DivineStrike') }, content: select,
        buttons: [
          { action: 'cancel', label: localizeCard('SRD5E.ClassFeatures.Cancel'), variant: 'ghost', callback: () => null },
          { action: 'apply', label: localizeCard('SRD5E.ClassFeatures.DivineStrikeApply'), variant: 'primary', callback: () => select.value },
        ],
      });
      if (!picked) return;
      const attackTurn = JSON.parse(decodeURIComponent(btn.dataset.attackTurn || ''));
      const claimed = await claimDivineStrike(actorId, attackTurn, picked);
      if (!claimed) {
        window.Loom?.showToast?.(localizeCard('SRD5E.ClassFeatures.DivineStrikeUnavailable'), 'warning');
        return;
      }
      const formula = damageRollFormula(`${claimed.dice}d8`, btn.dataset.critical === 'true');
      window.Loom.dispatchRoll({ formula, actorId, mode: 'public', meta: {
        label: `${localizeCard('SRD5E.ClassFeatures.DivineStrike')} (${formula} ${picked})`,
        srd5eDamage: { type: picked, critical: btn.dataset.critical === 'true', melee: false,
          targetBound: true, targetId: btn.dataset.targetId },
      } });
      consumeButton = true;
      btn.textContent = localizeCard('SRD5E.ClassFeatures.DivineStrikeApplied');
      return;
    }
    if (action === 'card-unarmed-damage') {
      const damageType = await chooseUnarmedStrikeDamageType(actor, LoomDialog, localizeCard);
      if (damageType) await rollUnarmedDamage(actor, { ...damageOptions, damageType });
      return;
    }
    if (!itemId) return;
    // A spell cast from a magic item is not on the actor: the card carries its name and stats.
    const itemSpell = btn.dataset.itemSpell ? JSON.parse(decodeURIComponent(btn.dataset.itemSpell)) : null;
    const item = itemSpell ? await loadItemCastSpell(itemSpell) : await window.Loom.api.get(`/items/${itemId}`);
    if (!item) return;
    if (action === 'card-attack') await rollWeaponAttack(actor, item, { attackAction: true });
    else if (action === 'card-cleave-damage') await rollWeaponDamage(actor, item, {
      ...damageOptions, cleaveAttack: true, critical: btn.dataset.critical === 'true',
    });
    else if (action === 'card-sneak-damage') {
      const attack = JSON.parse(decodeURIComponent(btn.dataset.sneakAttack || ''));
      const applied = await activateSneakAttack({
        actorId, weaponId: itemId, attack, targetCastId: btn.dataset.targetId, dialog: LoomDialog,
        rollDamage: async (freshActor, freshWeapon, sneakAttackDice) => {
          const cunning = await chooseCunningStrike(freshActor, sneakAttackDice);
          const rolled = await rollWeaponDamage(freshActor, freshWeapon, {
            ...damageOptions, sneakAttackDice: cunning.dice, attackAbility: attack.attackAbility,
            rageEligible: attack.attackAbility === 'str' && attack.isRanged !== true,
            targetCount: 1, targetBound: true, targetId: btn.dataset.targetId,
            frenzyTurn: attack.turn,
          });
          // The damage is already rolled: a failed effect must not hand Sneak Attack back.
          if (rolled) await resolveCunningStrike(freshActor, btn.dataset.targetId, cunning.effects)
            .catch((error) => console.error('[srd5e] Cunning Strike effect failed:', error));
          return rolled;
        },
      });
      consumeButton = applied;
      if (applied) btn.textContent = localizeCardOr('SRD5E.ClassFeatures.SneakAttackApplied', 'Sneak Attack applied');
    }
    else if (action === 'card-damage') await rollWeaponDamage(actor, item, damageOptions);
    else if (action === 'card-weapon-sap') {
      try {
        const request = JSON.parse(decodeURIComponent(btn.dataset.sapRequest || ''));
        const result = await applyWeaponSap(actor, item, request);
        if (result?.applied) {
          consumeButton = true;
          btn.textContent = localizeCard(result.duplicate ? 'SRD5E.WeaponMastery.SapAlreadyApplied' : 'SRD5E.WeaponMastery.SapApplied');
        } else {
          const message = result?.reason === 'gm-required' ? 'SapNeedsGM'
            : result?.reason === 'turn-changed' ? 'SapExpired' : 'SapFailed';
          window.Loom?.showToast?.(localizeCard(`SRD5E.WeaponMastery.${message}`), 'warning');
        }
      } catch (error) {
        console.error('[srd5e] Sap could not be applied:', error);
        window.Loom?.showToast?.(localizeCard('SRD5E.WeaponMastery.SapFailed'), 'warning');
      }
    }
    else if (action === 'card-weapon-vex') {
      try {
        const request = JSON.parse(decodeURIComponent(btn.dataset.vexRequest || ''));
        const result = await applyWeaponVex(actor, item, request);
        if (result?.applied) {
          consumeButton = true;
          btn.textContent = localizeCard(result.duplicate ? 'SRD5E.WeaponMastery.VexAlreadyApplied' : 'SRD5E.WeaponMastery.VexApplied');
        } else {
          const message = result?.reason === 'gm-required' ? 'VexNeedsGM'
            : result?.reason === 'turn-changed' ? 'VexExpired' : 'VexFailed';
          window.Loom?.showToast?.(localizeCard(`SRD5E.WeaponMastery.${message}`), 'warning');
        }
      } catch (error) {
        console.error('[srd5e] Vex could not be applied:', error);
        window.Loom?.showToast?.(localizeCard('SRD5E.WeaponMastery.VexFailed'), 'warning');
      }
    }
    else if (action === 'card-weapon-slow') {
      try {
        const request = JSON.parse(decodeURIComponent(btn.dataset.slowRequest || ''));
        const result = await applyWeaponSlow(actor, item, request);
        if (result?.applied) {
          consumeButton = true;
          btn.textContent = localizeCard(result.duplicate ? 'SRD5E.WeaponMastery.SlowAlreadyApplied' : 'SRD5E.WeaponMastery.SlowApplied');
        } else {
          const message = result?.reason === 'gm-required' ? 'SlowNeedsGM'
            : result?.reason === 'turn-changed' ? 'SlowExpired' : 'SlowFailed';
          window.Loom?.showToast?.(localizeCard(`SRD5E.WeaponMastery.${message}`), 'warning');
        }
      } catch (error) {
        console.error('[srd5e] Slow could not be applied:', error);
        window.Loom?.showToast?.(localizeCard('SRD5E.WeaponMastery.SlowFailed'), 'warning');
      }
    }
    else if (action === 'card-spell-attack') await rollSpellAttack(actor, item, {
      ...(btn.hasAttribute('data-cast-at-level') ? { castAtLevel: Number(btn.dataset.castAtLevel) } : {}),
    });
    else if (action === 'card-spell-damage') await rollSpellDamage(actor, item, {
      ...damageOptions,
      ...(btn.hasAttribute('data-cast-at-level') ? { castAtLevel: Number(btn.dataset.castAtLevel) } : {}),
      ...(btn.dataset.fromCard === 'true' ? { fromCard: true, saveSource: btn.closest('[data-message-id]')?.dataset.messageId || '' } : {}),
      ...(btn.dataset.halfOnSave === 'true' ? { halfOnSave: true } : {}),
    });
    else if (action === 'card-spell-heal') await rollSpellHealing(actor, item, {
      ...(btn.hasAttribute('data-cast-at-level') ? { castAtLevel: Number(btn.dataset.castAtLevel) } : {}),
      ...(btn.dataset.fromCard === 'true' ? { fromCard: true } : {}),
    });
    else if (action === 'card-spell-effect') {
      await applySpellEffectToFailedSaves(actor, item, { castAtLevel: Number(btn.dataset.castAtLevel),
        saveSource: btn.closest('[data-message-id]')?.dataset.messageId || '' });
    }
    else if (action === 'card-spell-triggered') await rollSpellTriggeredDamage(actor, item, Number(btn.dataset.triggerIndex), {
      ...damageOptions,
      ...(btn.hasAttribute('data-cast-at-level') ? { castAtLevel: Number(btn.dataset.castAtLevel) } : {}),
      ...(btn.dataset.fromCard === 'true' ? { fromCard: true } : {}),
    });
    else if (action === 'card-wish-stress') {
      // Optional, one roll per card: the button is disabled after it is used.
      consumeButton = true;
      await rollWishStress(actor, item, {
        ...(btn.hasAttribute('data-cast-at-level') ? { castAtLevel: Number(btn.dataset.castAtLevel) } : {}),
        ...(btn.dataset.fromCard === 'true' ? { fromCard: true } : {}),
      });
    }
  } finally {
    btn.disabled = consumeButton;
  }
});

const inspirationRerollTimeouts = new Map();
const finalizingInspirationRerolls = new Set();
const inspirationRerollOriginCards = new Map();

function restoreInspirationRerollCard(requestId) {
  const card = inspirationRerollOriginCards.get(requestId);
  card?.querySelectorAll('button').forEach((control) => { control.disabled = false; });
  inspirationRerollOriginCards.delete(requestId);
}

async function restoreConcentrationSaveAttempt(snapshot) {
  const meta = snapshot?.meta;
  if (!meta?.srd5eConcentrationSave || !meta.srd5eConcentrationPreviousAttemptId) return;
  try {
    const actor = await api.get(`/actors/${encodeURIComponent(meta.actorId)}`);
    const resources = actor?.systemData?.resources || {};
    if (resources.concentrating !== true
      || String(resources.concentrationId || '') !== String(meta.srd5eConcentrationId)
      || String(resources.concentratingOn || '') !== String(meta.srd5eConcentrationOriginId)
      || !pendingConcentrationSaveAttempts(resources).includes(String(meta.srd5eConcentrationSaveAttemptId))) return;
    const rollback = restoreConcentrationAttempt(resources, meta.srd5eConcentrationSaveAttemptId,
      meta.srd5eConcentrationPreviousAttemptId, meta.srd5eConcentrationPreviousAttemptIds || [],
      meta.srd5eConcentrationPreviousLatestAttemptId);
    if (!rollback) return;
    await api.put(`/actors/${encodeURIComponent(meta.actorId)}`, {
      systemData: { resources: rollback },
    });
  } catch (error) {
    console.error('[srd5e] could not restore the pending Concentration save after an unused reroll:', error);
  }
}

document.addEventListener('click', async (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const btn = target?.closest('[data-srd5e-action="reroll-inspiration"]');
  if (!btn) return;
  btn.disabled = true;
  let requestId = '';
  // Declared outside try: the catch block restores the same snapshot.
  let snapshot = null;
  let replacement = null;
  try {
    snapshot = JSON.parse(btn.dataset.rollSnapshot || 'null');
    if (!snapshot || snapshot.actorId !== btn.dataset.actorId) throw new Error('Unsupported Heroic Inspiration roll context.');
    const actor = await api.get(`/actors/${snapshot.actorId}`);
    if (actor?.type !== 'character' || !actor.systemData?.resources?.inspiration) {
      window.Loom?.showToast?.(localizeCard('SRD5E.HeroicInspiration.NoResource'), 'warning');
      return;
    }
    if (snapshot.meta?.srd5eConcentrationSave === true) {
      const resources = actor.systemData?.resources || {};
      if (resources.concentrating !== true
        || String(resources.concentrationId || '') !== String(snapshot.meta.srd5eConcentrationId)
        || String(resources.concentratingOn || '') !== String(snapshot.meta.srd5eConcentrationOriginId)
        || !pendingConcentrationSaveAttempts(resources).includes(String(snapshot.meta.srd5eConcentrationSaveAttemptId))) {
        throw new Error('This Concentration save is no longer current.');
      }
      const nextAttemptId = crypto.randomUUID();
      const previousAttemptId = String(snapshot.meta.srd5eConcentrationSaveAttemptId);
      const previousLatestAttemptId = String(resources.concentrationSaveAttemptId || '');
      replacement = replaceConcentrationSaveAttempt(resources, previousAttemptId, nextAttemptId);
      if (!replacement) throw new Error('This Concentration save is no longer pending.');
      snapshot = { ...snapshot, meta: {
        ...snapshot.meta,
        srd5eConcentrationPreviousAttemptId: previousAttemptId,
        srd5eConcentrationPreviousAttemptIds: pendingConcentrationSaveAttempts(resources),
        srd5eConcentrationPreviousLatestAttemptId: previousLatestAttemptId,
        srd5eConcentrationSaveAttemptId: nextAttemptId,
      } };
    }
    requestId = crypto.randomUUID();
    if (!registerHeroicInspirationReroll(requestId, snapshot)) {
      window.Loom?.showToast?.(localizeCard('SRD5E.HeroicInspiration.Pending'), 'warning');
      return;
    }
    if (snapshot.meta?.srd5eConcentrationSave === true) {
      await api.put(`/actors/${encodeURIComponent(snapshot.actorId)}`, {
        systemData: { resources: replacement },
      });
    }
    btn.closest('.srd-roll-card')?.querySelectorAll('[data-srd5e-action^="card-"]').forEach((control) => { control.disabled = true; });
    const timeout = setTimeout(() => {
      if (clearHeroicInspirationReroll(requestId)) {
        void restoreConcentrationSaveAttempt(snapshot);
        window.Loom?.showToast?.(localizeCard('SRD5E.HeroicInspiration.Unsupported'), 'warning');
      }
      inspirationRerollOriginCards.delete(requestId);
      inspirationRerollTimeouts.delete(requestId);
    }, 60000);
    inspirationRerollTimeouts.set(requestId, timeout);
    const originCard = btn.closest('.srd-roll-card');
    if (originCard) {
      inspirationRerollOriginCards.set(requestId, originCard);
      originCard.querySelectorAll('button').forEach((control) => { control.disabled = true; });
    }
    window.Loom.dispatchRoll({
      formula: `1d${snapshot.faces}`,
      actorId: snapshot.actorId,
      mode: snapshot.mode,
      meta: {
        label: localizeCard('SRD5E.HeroicInspiration.RerollCard'),
        actorId: snapshot.actorId,
        ...snapshot.meta,
        srd5eHeroicInspirationReroll: { requestId, snapshot },
      },
    });
  } catch (error) {
    if (requestId) {
      const timeout = inspirationRerollTimeouts.get(requestId);
      if (timeout) clearTimeout(timeout);
      inspirationRerollTimeouts.delete(requestId);
      await restoreConcentrationSaveAttempt(snapshot);
      restoreInspirationRerollCard(requestId);
      clearHeroicInspirationReroll(requestId);
    }
    window.Loom?.showToast?.(localizeCard('SRD5E.HeroicInspiration.Unsupported'), 'warning');
  } finally {
    if (!requestId || !getHeroicInspirationReroll(requestId)) btn.disabled = false;
  }
});

async function settleHeroicInspirationReroll(requestId, snapshot, resolution) {
  const finalTotal = snapshot.meta.srd5eDamage ? Math.max(0, resolution.total) : resolution.total;
  const timeout = inspirationRerollTimeouts.get(requestId);
  if (timeout) clearTimeout(timeout);
  inspirationRerollTimeouts.delete(requestId);
  let actor;
  try {
    actor = await api.get(`/actors/${snapshot.actorId}`);
    if (actor?.type !== 'character' || !actor.systemData?.resources?.inspiration) {
      throw new Error('Heroic Inspiration is no longer available.');
    }
    if (snapshot.meta.srd5eConcentrationSave === true) {
      const resources = actor.systemData.resources || {};
      if (resources.concentrating !== true
        || String(resources.concentrationId || '') !== String(snapshot.meta.srd5eConcentrationId)
        || String(resources.concentratingOn || '') !== String(snapshot.meta.srd5eConcentrationOriginId)
        || !pendingConcentrationSaveAttempts(resources).includes(String(snapshot.meta.srd5eConcentrationSaveAttemptId))) {
        throw new Error('Concentration changed before the reroll completed.');
      }
    }
    if (snapshot.meta.srd5eHitDieRequestId) {
      const pending = getPendingHitDie(snapshot.meta.srd5eHitDieRequestId);
      if (!pending || pending.actorId !== String(snapshot.actorId)) throw new Error('Hit Die choice is no longer pending.');
      const fresh = await api.get(`/actors/${snapshot.actorId}`);
      const patch = hitDieCommitPatch(fresh.systemData, hitDieHealing(finalTotal), { spendInspiration: true, poolId: pending.poolId });
      await api.put(`/actors/${snapshot.actorId}`, { systemData: Object.fromEntries(Object.entries(patch).reduce((result, [path, value]) => {
        const keys = path.replace(/^system\./, '').split('.'); let cursor = result;
        keys.slice(0, -1).forEach((key) => { cursor[key] ||= {}; cursor = cursor[key]; }); cursor[keys.at(-1)] = value; return result;
      }, {})) });
      clearPendingHitDie(snapshot.meta.srd5eHitDieRequestId);
      pending.resolve({ healAmount: hitDieHealing(finalTotal), newValue: patch['system.resources.health.value'] });
    } else {
      await api.put(`/actors/${snapshot.actorId}`, { systemData: { resources: { inspiration: false } } });
    }
  } catch {
    await restoreConcentrationSaveAttempt(snapshot);
    const content = localizeCard('SRD5E.HeroicInspiration.NotAccepted').replaceAll('{original}', String(snapshot.total));
    try {
      await window.Loom.chat.post({
        content: `<div class="srd5e-inspiration-result">${content}</div>`,
        flags: { srd5e: { name: localizeCard('SRD5E.HeroicInspiration.RerollCard'), isInspirationReroll: true, description: content } },
      });
    } catch {}
    restoreInspirationRerollCard(requestId);
    clearHeroicInspirationReroll(requestId);
    return;
  }
  try {
    const format = (key, values) => Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), localizeCard(key));
    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
    const content = format('SRD5E.HeroicInspiration.Spent', { total: finalTotal, original: snapshot.total });
    const targetRows = (snapshot.meta.targets || []).map((target) => {
      const { hit } = resolveAttackAgainstTarget({ meta: snapshot.meta, total: finalTotal, terms: resolution.terms }, target.ac);
      return `<div class="target-vs-row ${hit ? 'hit' : 'miss'}">${escapeHtml(target.name)} (${escapeHtml(localizeCard('SRD5E.HeroicInspiration.ArmorClass'))} ${target.ac}) — ${escapeHtml(localizeCard(hit ? 'SRD5E.HeroicInspiration.Hit' : 'SRD5E.HeroicInspiration.Miss'))}</div>`;
    }).join('');
    const critical = attackRollIsCritical({ meta: snapshot.meta, terms: resolution.terms });
    const capturedTargets = snapshot.meta.targets || [];
    const singleTargetHit = capturedTargets.length === 1
      && resolveAttackAgainstTarget({ meta: snapshot.meta, total: finalTotal, terms: resolution.terms }, capturedTargets[0].ac).hit;
    const attackBinding = attackDamageBinding(capturedTargets, singleTargetHit);
    const rageContext = singleTargetHit && snapshot.meta.srd5eAttackAbility === 'str' && snapshot.meta.isRanged !== true && snapshot.meta.isSpell !== true
      ? ` data-rage-eligible="true" data-attack-ability="str" data-target-count="1"` : '';
    const frenzyContext = singleTargetHit && snapshot.meta.srd5eAttackAbility === 'str' && snapshot.meta.isSpell !== true && snapshot.meta.srd5eAttackTurn
      ? ` data-attack-ability="str" data-target-count="1" data-frenzy-turn="${escapeHtml(encodeURIComponent(JSON.stringify(snapshot.meta.srd5eAttackTurn)))}"` : '';
    const cleaveContext = snapshot.meta.srd5eCleaveAttack ? ' data-cleave-attack="true"' : '';
    const vexPayload = capturedTargets.length === 1
      ? weaponMasteryVexPayload(snapshot.meta, capturedTargets[0], singleTargetHit, { total: finalTotal, terms: resolution.terms }) : '';
    const vexContext = vexPayload ? ` data-vex-request="${escapeHtml(vexPayload)}"` : '';
    const slowPayload = capturedTargets.length === 1
      ? weaponMasterySlowPayload(snapshot.meta, capturedTargets[0], singleTargetHit, { total: finalTotal, terms: resolution.terms }) : '';
    const slowContext = slowPayload ? ` data-slow-request="${escapeHtml(slowPayload)}"` : '';
    const boundAttackAttributes = ` data-attack-target-bound="true"${attackBinding.targetId ? ` data-target-id="${escapeHtml(attackBinding.targetId)}"` : ''}`;
    const canRollAttackDamage = attackBinding.canRollDamage;
    let damageButton = canRollAttackDamage && snapshot.meta.itemId
      ? snapshot.meta.srd5eCleaveAttack
        ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-cleave-damage" data-actor-id="${escapeHtml(snapshot.actorId)}" data-item-id="${escapeHtml(snapshot.meta.itemId)}"${itemSpellAttr(snapshot.meta.itemSpell)} data-critical="${critical}" data-cleave-attack="true"${boundAttackAttributes}${rageContext}${frenzyContext}>${escapeHtml(localizeCard('SRD5E.WeaponMastery.CleaveDamageButton'))}</button></div>`
        : `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="${snapshot.meta.isSpell ? 'card-spell-damage' : 'card-damage'}" data-actor-id="${escapeHtml(snapshot.actorId)}" data-item-id="${escapeHtml(snapshot.meta.itemId)}"${itemSpellAttr(snapshot.meta.itemSpell)} data-critical="${critical}"${boundAttackAttributes}${rageContext}${frenzyContext}${vexContext}${slowContext}${cleaveContext}>${escapeHtml(localizeCard('SRD5E.HeroicInspiration.RollDamage'))}${critical ? ` (${escapeHtml(localizeCard('SRD5E.HeroicInspiration.Critical'))})` : ''}</button></div>`
      : canRollAttackDamage && snapshot.meta.isUnarmed
        ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-unarmed-damage" data-actor-id="${escapeHtml(snapshot.actorId)}" data-critical="${critical}"${boundAttackAttributes}${rageContext}>${escapeHtml(localizeCard('SRD5E.HeroicInspiration.RollDamage'))}${critical ? ` (${escapeHtml(localizeCard('SRD5E.HeroicInspiration.Critical'))})` : ''}</button></div>`
        : '';
    if (capturedTargets.length === 1) {
      damageButton += sneakAttackButton(snapshot.meta, capturedTargets[0], singleTargetHit, critical);
      damageButton += primalStrikeButton(snapshot.meta, capturedTargets[0], singleTargetHit, critical);
      damageButton += divineStrikeButton(snapshot.meta, capturedTargets[0], singleTargetHit, critical);
    }
    const concentrationSave = resolveConcentrationSaveRoll({ total: finalTotal, terms: resolution.terms, meta: snapshot.meta });
    const concentrationSaveAction = concentrationSave && !concentrationSave.success && window.Loom?.user?.isGM
      ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="resolve-concentration-save">${escapeHtml(localizeCard('SRD5E.ConcentrationSave.EndOnFailure'))}</button></div>`
      : '';
    const toppleButton = capturedTargets.length === 1
      ? weaponMasteryToppleButton(snapshot.meta, capturedTargets[0], singleTargetHit) : '';
    const grazeButton = capturedTargets.length === 1
      ? weaponMasteryGrazeButton(snapshot.meta, capturedTargets[0], !singleTargetHit) : '';
    const pushButton = capturedTargets.length === 1
      ? weaponMasteryPushButton(snapshot.meta, capturedTargets[0], singleTargetHit) : '';
    const cleaveButton = capturedTargets.length === 1
      ? weaponMasteryCleaveButton(snapshot.meta, capturedTargets[0], singleTargetHit) : '';
    const sapButton = capturedTargets.length === 1
      ? weaponMasterySapButton(snapshot.meta, capturedTargets[0], singleTargetHit, { total: finalTotal, terms: resolution.terms }) : '';
    const slowButton = capturedTargets.length === 1
      ? weaponMasterySlowNotice(snapshot.meta, capturedTargets[0], singleTargetHit, { total: finalTotal, terms: resolution.terms }) : '';
    const damageBound = snapshot.meta.srd5eDamage?.targetBound === true;
    const applyTargetId = damageBound ? snapshot.meta.srd5eDamage.targetId : '';
    const slowFallButton = damageBound && applyTargetId && !snapshot.meta.srd5eDamage?.components?.length
      && snapshot.meta.srd5eDamage?.attack !== true && snapshot.meta.srd5eDamage?.type === 'bludgeoning'
      ? `<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="apply-fall-damage" data-target-id="${escapeHtml(applyTargetId)}" data-amount="${finalTotal}" data-type="${escapeHtml(snapshot.meta.srd5eDamage.type || '')}">${escapeHtml(localizeCard('SRD5E.ClassFeatures.SlowFallApply'))}</button>`
      : '';
    const selectedTargetCount = window.Loom?.user?.targets?.length || 0;
    const canApplyDamage = damageBound ? !!applyTargetId : selectedTargetCount > 0;
    const rerollComponents = snapshot.meta.srd5eDamage?.components;
    const rerollComponentAmounts = rerollComponents?.length ? splitSpellDamageComponents(rerollComponents, resolution.terms, resolution.total) : null;
    const rerollAmount = rerollComponentAmounts?.reduce((sum, component) => sum + component.amount, 0) ?? finalTotal;
    const applyDamageButton = snapshot.meta.srd5eDamage && canApplyDamage && (!rerollComponents?.length || rerollComponentAmounts)
      ? `<div class="damage-button-section">${halfOnSaveToggleHtml(snapshot.meta)}${knockOutToggleHtml(snapshot.meta)}<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="apply-damage"${saveDamageAttrs(snapshot.meta)} data-knock-out="false" data-melee="${snapshot.meta.srd5eDamage.melee === true}" data-amount="${rerollAmount}" data-type="${escapeHtml(snapshot.meta.srd5eDamage.type)}"${rerollComponentAmounts ? ` data-components="${escapeHtml(JSON.stringify(rerollComponentAmounts))}"` : ''} data-critical="${snapshot.meta.srd5eDamage.critical === true}"${snapshot.meta.srd5eDamage.improvedPotentSpellcastingTempHp ? ` data-improved-blessed-temp-hp="${Number(snapshot.meta.srd5eDamage.improvedPotentSpellcastingTempHp)}" data-source-actor-id="${escapeHtml(snapshot.meta.srd5eDamage.sourceActorId || snapshot.actorId)}"` : ''}${damageBound ? ` data-target-id="${escapeHtml(applyTargetId)}"` : ''}${snapshot.meta.srd5eDamage.vexRequest ? ` data-vex-request="${escapeHtml(encodeURIComponent(JSON.stringify(snapshot.meta.srd5eDamage.vexRequest)))}"` : ''}>${escapeHtml(localizeCard('SRD5E.HeroicInspiration.ApplyDamage').replace('{amount}', String(rerollAmount)))}</button>${slowFallButton}</div>`
      : '';
    await window.Loom.chat.post({
      speaker: window.Loom.chat.author({ actor }),
      content: `<div class="srd-roll-card srd5e-roll-card srd5e-inspiration-result"><div class="card-header">${escapeHtml(localizeCard('SRD5E.HeroicInspiration.RerollCard'))}</div><div class="dice-total">${finalTotal}</div><div>${content}</div>${targetRows}${toppleButton}${grazeButton}${pushButton}${cleaveButton}${sapButton}${slowButton}${concentrationSaveAction}${damageButton}${applyDamageButton}</div>`,
      flags: { srd5e: {
        name: localizeCard('SRD5E.HeroicInspiration.RerollCard'), isInspirationReroll: true, description: content,
        weaponMasteryAttackRoll: { total: finalTotal, terms: resolution.terms, meta: snapshot.meta },
        ...(concentrationSave ? { concentrationSaveRoll: { total: finalTotal, terms: resolution.terms, meta: snapshot.meta } } : {}),
      } },
    });
  } catch {
    window.Loom?.showToast?.(localizeCard('SRD5E.HeroicInspiration.Spent').replace('{total}', String(resolution.total)).replace('{original}', String(snapshot.total)), 'warning');
  } finally {
    clearHeroicInspirationReroll(requestId);
    inspirationRerollOriginCards.delete(requestId);
  }
}

async function confirmHitDieRoll(requestId, total, spendInspiration = false) {
  const pending = getPendingHitDie(requestId);
  if (!pending) return;
  try {
    const actor = await api.get(`/actors/${pending.actorId}`);
    if (!actor || actor.type !== 'character') throw new Error('Character unavailable.');
    const healAmount = hitDieHealing(total);
    const patch = hitDieCommitPatch(actor.systemData, healAmount, { spendInspiration, poolId: pending.poolId });
    const resources = {};
    for (const [path, value] of Object.entries(patch)) {
      const keys = path.replace(/^system\./, '').split('.'); let cursor = resources;
      keys.slice(0, -1).forEach((key) => { cursor[key] ||= {}; cursor = cursor[key]; }); cursor[keys.at(-1)] = value;
    }
    await api.put(`/actors/${pending.actorId}`, { systemData: { resources } });
    clearPendingHitDie(requestId);
    pending.resolve({ healAmount, newValue: patch['system.resources.health.value'] });
  } catch {
    window.Loom?.showToast?.('Hit Die result could not be committed; no resources were spent.', 'warning');
  }
}

document.addEventListener('click', (event) => {
  const btn = event.target instanceof Element ? event.target.closest('[data-srd5e-action="confirm-hit-die"]') : null;
  if (!btn) return;
  btn.disabled = true;
  void confirmHitDieRoll(btn.dataset.requestId, Number(btn.dataset.total), false).then(() => { if (getPendingHitDie(btn.dataset.requestId)) btn.disabled = false; });
});

// Injects the Apply Damage button directly INTO the roll card itself
// (Loom.wraps.renderRollCard — the system-hook hosting core's own generic
// reroll/apply mechanisms already use, per chat-message-card.ts's own
// comments) instead of a separate companion message. Core already has a
// built-in `data-action="apply-roll"` + `meta.applyTo` mechanism for this,
// but it's a flat subtraction (sidebar.ts:2202, calls apply-to-targets.ts
// directly) with no idea about damage-type resistance/immunity/vulnerability
// — using it as-is would have silently dropped the trait math already
// fixed earlier. `data-srd5e-action="apply-damage"` reuses the exact
// listener above; only rolls that set `meta.srd5eDamage` (weapon/spell
// damage) get the button — every other roll card (ability checks, saves,
// initiative) is untouched, falling straight through to the original
// renderer.
window.Loom.wraps.renderRollCard.addWrapper((wrapped, roll, esc) => {
  // Card completo estilo dnd5e (papiro/pergaminho, header escuro,
  // total grande, detalhe expansível ao clicar) — reaproveita o CSS
  // `.srd5e-roll-card` já existente em styles/srd5e.css (sobra do
  // ChatManager.mjs do VTT legado original, nunca conectado na versão nativa).
  // Substitui o card genérico do core inteiro em vez de só adicionar um
  // botão em cima dele — `wrapped` não é mais chamado aqui.
  const inspirationRequest = roll.meta?.srd5eHeroicInspirationReroll;
  if (!inspirationRequest && !roll.meta?.srd5eStrokeOfLuck) {
    void consumeCombatEffectsAfterRoll(roll).finally(() => { void recordStudiedAttackMiss(roll); });
  }
  const inspirationSnapshot = inspirationRequest?.snapshot || null;
  const bardicRequest = roll.meta?.srd5eBardicIntervention || null;
  const bardicResolution = bardicRequest?.snapshot
    ? applyD20Intervention(bardicRequest.snapshot, Number(roll.total))
      || (classifyD20Test(bardicRequest.snapshot) && Number.isFinite(Number(bardicRequest.snapshot.total))
        ? { total: Number(bardicRequest.snapshot.total) + Number(roll.total), bonus: Number(roll.total), outcome: 'unknown' } : null)
    : null;
  const inspirationResolution = inspirationSnapshot ? resolveHeroicInspirationReroll(inspirationSnapshot, roll) : null;
  const displayRoll = inspirationResolution ? {
    ...roll,
    formula: inspirationSnapshot.formula,
    total: inspirationSnapshot.meta.srd5eDamage ? Math.max(0, inspirationResolution.total) : inspirationResolution.total,
    terms: inspirationResolution.terms,
    meta: {
      ...roll.meta, ...inspirationSnapshot.meta,
      ...(inspirationSnapshot.meta.srd5eDamage ? { srd5eDamage: { ...inspirationSnapshot.meta.srd5eDamage, amount: Math.max(0, inspirationResolution.total) } } : {}),
      label: inspirationSnapshot.meta.originalLabel || roll.meta?.label,
    },
  } : resolvedStrokeOfLuckRoll(roll);
  if (inspirationRequest?.requestId && inspirationResolution && getHeroicInspirationReroll(inspirationRequest.requestId)
      && !finalizingInspirationRerolls.has(inspirationRequest.requestId)) {
    finalizingInspirationRerolls.add(inspirationRequest.requestId);
    void settleHeroicInspirationReroll(inspirationRequest.requestId, inspirationSnapshot, inspirationResolution)
      .finally(() => finalizingInspirationRerolls.delete(inspirationRequest.requestId));
  } else if (inspirationRequest?.requestId && getHeroicInspirationReroll(inspirationRequest.requestId) && !inspirationResolution) {
    const timeout = inspirationRerollTimeouts.get(inspirationRequest.requestId);
    if (timeout) clearTimeout(timeout);
    inspirationRerollTimeouts.delete(inspirationRequest.requestId);
    void restoreConcentrationSaveAttempt(inspirationSnapshot);
    restoreInspirationRerollCard(inspirationRequest.requestId);
    clearHeroicInspirationReroll(inspirationRequest.requestId);
  }

  const dmg = displayRoll.meta?.srd5eDamage;
  const damageAmount = dmg && Number.isFinite(Number(dmg.amount)) ? Number(dmg.amount) : Number(displayRoll.total) || 0;
  const attackerPrefix = displayRoll.meta?.attackerName && !String(displayRoll.meta?.label || '').includes(displayRoll.meta.attackerName)
    ? `${esc(displayRoll.meta.attackerName)}: ` : '';
  const label = `${attackerPrefix}${esc(String(displayRoll.meta?.label || displayRoll.flavor || 'Roll'))}`;
  const modeTag = displayRoll.mode !== 'public' ? `<span class="status-badge">${esc(displayRoll.mode)}</span>` : '';

  // Handout 31: nat 20 / nat 1 em d20 (ataque, save, ability check,
  // iniciativa) — nunca em dano (dano chega como total já resolvido, sem
  // termo de dado, ver roll-engine.mjs `dispatchRoll({formula: String(total)})`).
  // Dado descartado por vantagem/desvantagem não conta.
  let natClass = '';
  const diceBreakdown = (displayRoll.terms || [])
    .flatMap((term, termIndex) => term.kind === 'dice' ? (term.rolls || []).map((value, dieIndex) => {
      const dropped = !!term.dropped?.[dieIndex];
      const isD20 = term.faces === 20;
      const nat = isD20 && !dropped ? (value === 20 ? ' nat20' : value === 1 ? ' nat1' : '') : '';
      if (nat && !dropped) natClass = nat;
      const reroll = displayRoll.meta?.actorId && !displayRoll.meta?.srd5eHeroicInspirationReroll
        ? inspectHeroicInspirationReroll(displayRoll, termIndex, dieIndex) : null;
      const action = reroll
        ? `<button type="button" class="srdn-add-btn" data-srd5e-action="reroll-inspiration" data-actor-id="${esc(reroll.actorId)}" data-roll-snapshot="${esc(JSON.stringify(reroll))}" aria-label="${esc(localizeCard('SRD5E.HeroicInspiration.RerollDie'))}" title="${esc(localizeCard('SRD5E.HeroicInspiration.RerollDie'))}">↻</button>`
        : '';
      return `<span class="dice-roll-pip${dropped ? ' dropped' : ''}${nat}">${value}</span>${action}`;
    }) : [])
    .join('');
  const modifierTerms = (displayRoll.terms || [])
    .filter((t) => t.kind === 'modifier')
    .map((t) => `<span class="dice-roll-pip dice-roll-mod">${t.value > 0 ? '+' : ''}${t.value}</span>`)
    .join('');

  // Handout 36 — Acertou/Errou por alvo, comparando o total já resolvido
  // (roll.total, disponível aqui no momento do render) contra a CA
  // capturada em meta.targets ANTES do dado ser rolado (Passo 1).
  const targetsList = inspirationRequest ? [] : (displayRoll.meta?.targets || []);
  const criticalAttack = attackRollIsCritical(displayRoll);
  const targetOutcomes = targetsList.map((target) => ({ target, ...resolveAttackAgainstTarget(displayRoll, target.ac) }));
  const anyHit = targetOutcomes.some(({ hit }) => hit);
  const targetsSection = targetsList.map((t) => {
    const hit = resolveAttackAgainstTarget(displayRoll, t.ac).hit;
    return `<div class="target-vs-row ${hit ? 'hit' : 'miss'}">vs ${esc(t.name)} (AC ${t.ac}) — ${hit ? 'HIT' : 'MISS'}</div>`;
  }).join('');
  const attackActionProgress = displayRoll.meta?.srd5eAttackActionProgress;
  const attackActionProgressSection = attackActionProgress
    ? `<div class="damage-section">${escapeHtml(localizeCard('SRD5E.ClassFeatures.ExtraAttackProgress')
      .replace('{taken}', String(attackActionProgress.attacksTaken))
      .replace('{maximum}', String(attackActionProgress.maximum))
      .replace('{remaining}', String(attackActionProgress.remaining)))}</div>`
    : '';
  const concentrationSave = resolveConcentrationSaveRoll(displayRoll);
  const concentrationSaveAction = concentrationSave && !concentrationSave.success && window.Loom?.user?.isGM
    ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="resolve-concentration-save">${esc(localizeCard('SRD5E.ConcentrationSave.EndOnFailure'))}</button></div>`
    : '';
  const d20Outcome = !bardicRequest ? resolveD20TestOutcome(displayRoll) : null;
  if (!inspirationRequest || inspirationResolution) {
    recordSaveOutcome((bardicRequest?.snapshot || displayRoll).meta?.srd5eSave, bardicRequest ? bardicResolution?.total : displayRoll.total);
  }
  const hasD20Context = !bardicRequest && !!classifyD20Test(displayRoll);
  const bardicSource = displayRoll.meta?.srd5eBardicInspiration;
  const bardicButton = (d20Outcome?.outcome === 'failure' || (!d20Outcome && hasD20Context)) && bardicSource?.effectId
    ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="use-bardic-inspiration" data-roll-snapshot="${esc(JSON.stringify(displayRoll))}">${esc(localizeCard('SRD5E.ClassFeatures.UseBardicInspirationDie'))}</button></div>`
    : '';
  const selfInterventionButtons = d20Outcome?.outcome === 'failure' || (!d20Outcome && hasD20Context)
    ? (displayRoll.meta?.srd5eSelfInterventions || []).filter((id) => SELF_INTERVENTION_LABELS[id]).map((id) => `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="use-self-intervention" data-intervention="${esc(id)}" data-roll-snapshot="${esc(JSON.stringify(displayRoll))}">${esc(localizeCard(`SRD5E.ClassFeatures.${SELF_INTERVENTION_LABELS[id]}`))}</button></div>`).join('')
    : '';
  const bardicInterventionNotice = bardicResolution
    ? `<div class="damage-section">${esc((bardicRequest.title ? localizeCard('SRD5E.ClassFeatures.BardicInspirationResult').replace(/^[^:]+/, () => bardicRequest.title) : localizeCard('SRD5E.ClassFeatures.BardicInspirationResult'))
      .replace('{original}', String(bardicResolution.total - bardicResolution.bonus))
      .replace('{die}', String(bardicResolution.bonus))
      .replace('{total}', String(bardicResolution.total))
      .replace('{outcome}', localizeCard(`SRD5E.ClassFeatures.Test${bardicResolution.outcome === 'success' ? 'Success' : bardicResolution.outcome === 'failure' ? 'Failure' : 'Unknown'}`)))}</div>`
    : '';
  const toppleButton = !inspirationRequest && targetOutcomes.length === 1
    ? weaponMasteryToppleButton(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit) : '';
  const nickButtons = !inspirationRequest ? weaponMasteryNickButtons(displayRoll.meta) : '';
  const grazeButton = !inspirationRequest && targetOutcomes.length === 1
    ? weaponMasteryGrazeButton(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit) : '';
  const pushButton = !inspirationRequest && targetOutcomes.length === 1
    ? weaponMasteryPushButton(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit) : '';
  const cleaveButton = !inspirationRequest && targetOutcomes.length === 1
    ? weaponMasteryCleaveButton(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit) : '';
  const sapButton = !inspirationRequest && targetOutcomes.length === 1
    ? weaponMasterySapButton(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit, displayRoll) : '';
  const slowButton = !inspirationRequest && targetOutcomes.length === 1
    ? weaponMasterySlowNotice(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit, displayRoll) : '';
  const slowPayload = !inspirationRequest && targetOutcomes.length === 1
    ? weaponMasterySlowPayload(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit, displayRoll) : '';
  const slowContext = slowPayload ? ` data-slow-request="${esc(slowPayload)}"` : '';
  const cleaveContext = displayRoll.meta?.srd5eCleaveAttack ? ' data-cleave-attack="true"' : '';
  const vexPayload = targetOutcomes.length === 1
    ? weaponMasteryVexPayload(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit, displayRoll) : '';
  const vexContext = vexPayload ? ` data-vex-request="${esc(vexPayload)}"` : '';

  let inlineDamageBtn = '';
  const attackBinding = attackDamageBinding(targetsList, targetsList.length === 1 && anyHit);
  const boundAttackAttributes = ` data-attack-target-bound="true"${attackBinding.targetId ? ` data-target-id="${esc(attackBinding.targetId)}"` : ''}`;
  const canRollAttackDamage = attackBinding.canRollDamage;
  if (!inspirationRequest && canRollAttackDamage && displayRoll.meta?.actorId && displayRoll.meta?.itemId) {
    const isSpell = !!displayRoll.meta.isSpell;
    const rageContext = targetsList.length === 1 && anyHit && displayRoll.meta.srd5eAttackAbility === 'str' && displayRoll.meta.isRanged !== true && displayRoll.meta.isSpell !== true
      ? ` data-rage-eligible="true" data-attack-ability="str" data-target-count="1"` : '';
    const frenzyContext = targetsList.length === 1 && anyHit && displayRoll.meta.srd5eAttackAbility === 'str' && displayRoll.meta.isSpell !== true && displayRoll.meta.srd5eAttackTurn
      ? ` data-attack-ability="str" data-target-count="1" data-frenzy-turn="${esc(encodeURIComponent(JSON.stringify(displayRoll.meta.srd5eAttackTurn)))}"` : '';
    inlineDamageBtn = displayRoll.meta?.srd5eCleaveAttack
      ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-cleave-damage" data-actor-id="${esc(displayRoll.meta.actorId)}" data-item-id="${esc(displayRoll.meta.itemId)}"${itemSpellAttr(displayRoll.meta.itemSpell)} data-critical="${criticalAttack}" data-cleave-attack="true"${boundAttackAttributes}${rageContext}${frenzyContext}><i class="fas fa-burst"></i> ${esc(localizeCard('SRD5E.WeaponMastery.CleaveDamageButton'))}</button></div>`
      : `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="${isSpell ? 'card-spell-damage' : 'card-damage'}" data-actor-id="${esc(displayRoll.meta.actorId)}" data-item-id="${esc(displayRoll.meta.itemId)}"${itemSpellAttr(displayRoll.meta.itemSpell)} data-critical="${criticalAttack}"${boundAttackAttributes}${rageContext}${frenzyContext}${vexContext}${slowContext}${cleaveContext}${displayRoll.meta.castSlotLevel != null ? ` data-cast-at-level="${esc(String(displayRoll.meta.castSlotLevel))}"` : ''}><i class="fas fa-burst"></i> Roll Damage${criticalAttack ? ' (Critical)' : ''}</button></div>`;
  } else if (!inspirationRequest && canRollAttackDamage && displayRoll.meta?.isUnarmed && displayRoll.meta?.actorId) {
    const rageContext = targetsList.length === 1 && anyHit && displayRoll.meta.srd5eAttackAbility === 'str'
      ? ` data-rage-eligible="true" data-attack-ability="str" data-target-count="1"` : '';
    const frenzyContext = rageContext && displayRoll.meta.srd5eAttackTurn
      ? ` data-frenzy-turn="${esc(encodeURIComponent(JSON.stringify(displayRoll.meta.srd5eAttackTurn)))}"` : '';
    inlineDamageBtn = `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-unarmed-damage" data-actor-id="${esc(displayRoll.meta.actorId)}" data-critical="${criticalAttack}"${boundAttackAttributes}${rageContext}${frenzyContext}><i class="fas fa-burst"></i> Roll Damage${criticalAttack ? ' (Critical)' : ''}</button></div>`;
  }

  if (!inspirationRequest && targetOutcomes.length === 1) {
    inlineDamageBtn += sneakAttackButton(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit, criticalAttack);
    inlineDamageBtn += primalStrikeButton(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit, criticalAttack);
    inlineDamageBtn += divineStrikeButton(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit, criticalAttack);
    inlineDamageBtn += classHitButtons(displayRoll.meta, targetOutcomes[0].target, targetOutcomes[0].hit, criticalAttack);
  }
  const dmgComponentAmounts = dmg?.components?.length
    ? splitSpellDamageComponents(dmg.components, displayRoll.terms, damageAmount) : null;
  const dmgTypeText = dmg?.components?.length ? damageComponentsTypeLabel(dmg.components) : (dmg?.type || '');
  const damageSection = dmg
    ? `<div class="damage-section">${esc(dmgTypeText ? `${dmgTypeText} damage` : 'Damage')}</div>`
    : '';

  const hitDieRequestId = displayRoll.meta?.srd5eHitDieRequestId;
  const hitDieChoiceSection = hitDieRequestId && getPendingHitDie(hitDieRequestId)
    ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="confirm-hit-die" data-request-id="${esc(hitDieRequestId)}" data-total="${Number(displayRoll.total) || 0}">${esc(localizeCard('SRD5E.HeroicInspiration.ConfirmHitDie').replace('{amount}', String(Math.max(0, Number(displayRoll.total) || 0))))}</button></div>`
    : '';
  const indomitableTotal = displayRoll.mode === 'public' && displayRoll.meta?.actorId && displayRoll.meta?.srd5eAbilityKey === 'str'
    ? indomitableMightReplacement('str', displayRoll.total, displayRoll.meta.srd5eIndomitableMightScore, !!displayRoll.meta.srd5eIndomitableMightScore)
    : null;
  const indomitableMightSection = indomitableTotal !== null
    ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="indomitable-might" data-actor-id="${esc(displayRoll.meta.actorId)}" data-total="${Number(displayRoll.total)}">${esc(localizeCard('SRD5E.ClassFeatures.IndomitableMightUse').replace('{score}', String(indomitableTotal)))}</button></div>`
    : '';
  const failedSave = displayRoll.meta?.srd5eTestType === 'saving-throw' ? resolveD20TestOutcome(displayRoll) : null;
  const indomitableSaveSection = failedSave?.outcome === 'failure' && displayRoll.meta?.actorId
    && canUserActForRollActor(displayRoll.meta.actorId)
    && displayRoll.meta?.srd5eIndomitableAvailable === true && displayRoll.meta?.srd5eIndomitableReroll !== true
    && Number.isFinite(Number(displayRoll.meta?.srd5eCheckBonus))
    ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="use-indomitable-save" data-roll-snapshot="${esc(encodeURIComponent(JSON.stringify(displayRoll)))}">${esc(localizeCard('SRD5E.ClassFeatures.IndomitableUse'))}</button></div>`
    : '';
  const countercharmSection = failedSave?.outcome === 'failure' && displayRoll.meta?.srd5eTestType === 'saving-throw'
    && displayRoll.meta?.actorId && displayRoll.meta?.srd5eCountercharmReroll !== true
    ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="use-countercharm" data-roll-snapshot="${esc(encodeURIComponent(JSON.stringify(displayRoll)))}">${esc(localizeCard('SRD5E.ClassFeatures.CountercharmUse'))}</button></div>`
    : '';
  const disciplinedSurvivorSection = displayRoll.meta?.srd5eTestType === 'saving-throw' && displayRoll.meta?.actorId
    && canUserActForRollActor(displayRoll.meta.actorId)
    && displayRoll.meta?.srd5eDisciplinedSurvivorAvailable === true
    && displayRoll.meta?.srd5eDisciplinedSurvivorReroll !== true
    && (!Number.isFinite(Number(displayRoll.meta?.dc)) || failedSave?.outcome === 'failure')
    ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="use-disciplined-survivor" data-roll-snapshot="${esc(encodeURIComponent(JSON.stringify(displayRoll)))}">${esc(localizeCard('SRD5E.ClassFeatures.DisciplinedSurvivorUse'))}</button></div>`
    : '';
  const failedCheck = displayRoll.meta?.srd5eTestType === 'ability-check' ? resolveD20TestOutcome(displayRoll) : null;
  const tacticalMindSection = displayRoll.meta?.srd5eTestType === 'ability-check' && displayRoll.meta?.actorId
    && canUserActForRollActor(displayRoll.meta.actorId)
    && displayRoll.meta?.srd5eTacticalMindAvailable === true
    && displayRoll.meta?.srd5eTacticalMind !== true
    && (!Number.isFinite(Number(displayRoll.meta?.dc)) || failedCheck?.outcome === 'failure')
    ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="use-tactical-mind" data-roll-snapshot="${esc(encodeURIComponent(JSON.stringify(displayRoll)))}">${esc(localizeCard('SRD5E.ClassFeatures.TacticalMindUse'))}</button></div>`
    : '';
  const tacticalMindNotice = displayRoll.meta?.srd5eTacticalMind === true && displayRoll.meta?.srd5eTacticalMindSpent === false
    ? `<div class="damage-section">${esc(localizeCard('SRD5E.ClassFeatures.TacticalMindUnspent'))}</div>` : '';
  const strokeOfLuckSection = !inspirationRequest && displayRoll.meta?.srd5eStrokeOfLuckAvailable === true
    && canUserActForRollActor(displayRoll.meta.actorId) && planStrokeOfLuck(displayRoll)
    ? `<div class="activation-card-buttons"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="use-stroke-of-luck">${esc(localizeCard('SRD5E.ClassFeatures.StrokeOfLuckUse'))}</button></div>`
    : '';

  const targetCount = window.Loom?.user?.targets?.length || 0;
  const damageBound = dmg?.targetBound === true && !!dmg.targetId;
  const applyTargetId = damageBound ? dmg.targetId : '';
  const canApplyDamage = true;
  // Falling is bludgeoning damage and never an attack: the button has no place on a sword or a punch.
  const slowFallButton = damageBound && !dmg.components?.length && dmg.attack !== true && dmg.type === 'bludgeoning'
    ? `<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="apply-fall-damage" data-target-id="${esc(applyTargetId)}" data-amount="${damageAmount}" data-type="${esc(dmg.type || '')}">${esc(localizeCard('SRD5E.ClassFeatures.SlowFallApply'))}</button>`
    : '';
  // A multi-type spell whose rolled dice cannot be split per component gets no Apply button rather than a guessed split.
  const applicableDamage = dmgComponentAmounts?.reduce((sum, component) => sum + component.amount, 0) ?? damageAmount;
  const applyBtnSection = (dmg && canApplyDamage && !inspirationRequest && (!dmg.components?.length || dmgComponentAmounts))
    ? `<div class="damage-button-section">${halfOnSaveToggleHtml(displayRoll.meta)}${knockOutToggleHtml(displayRoll.meta)}<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="apply-damage"${saveDamageAttrs(displayRoll.meta)} data-knock-out="false" data-melee="${dmg.melee === true}" data-amount="${applicableDamage}" data-type="${dmg.type || ''}"${dmgComponentAmounts ? ` data-components="${esc(JSON.stringify(dmgComponentAmounts))}"` : ''} data-critical="${dmg.critical === true}"${dmg.improvedPotentSpellcastingTempHp ? ` data-improved-blessed-temp-hp="${Number(dmg.improvedPotentSpellcastingTempHp)}" data-source-actor-id="${esc(dmg.sourceActorId || displayRoll.actorId)}"` : ''}${damageBound ? ` data-target-id="${esc(applyTargetId)}"` : ''}${dmg.vexRequest ? ` data-vex-request="${esc(encodeURIComponent(JSON.stringify(dmg.vexRequest)))}"` : ''}${dmg.slowRequest ? ` data-slow-request="${esc(encodeURIComponent(JSON.stringify(dmg.slowRequest)))}"` : ''}>${esc(localizeCard('SRD5E.Combat.ApplyDamage').replace('{amount}', String(applicableDamage)))}${!damageBound && targetCount > 1 ? ` (${targetCount})` : ''}</button>${slowFallButton}</div>`
    : '';

  const heal = displayRoll.meta?.srd5eHeal;
  const healAmount = heal ? Math.max(0, Number(displayRoll.total) || 0) : 0;
  const healTargetId = heal?.targetId || '';
  const healBtnSection = (heal && !inspirationRequest)
    ? `<div class="damage-button-section"><button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="apply-heal" data-amount="${healAmount}"${heal.casterHealing ? ` data-caster-healing="${Number(heal.casterHealing)}" data-caster-actor-id="${esc(heal.casterActorId)}"` : ''}${healTargetId ? ` data-target-id="${esc(healTargetId)}"` : heal.targetActorId ? ` data-target-actor-id="${esc(heal.targetActorId)}"` : ''}>Apply ${healAmount} healing to ${heal.targetActorId ? 'self' : 'target'}</button></div>`
    : '';

  const inspirationNotice = inspirationResolution
    ? `<div class="damage-section">${esc(localizeCard('SRD5E.HeroicInspiration.Resolving').replace('{replacement}', String(inspirationResolution.replacement)).replace('{total}', String(inspirationResolution.total)))}</div>`
    : '';

  return `<div class="srd-roll-card srd5e-roll-card" data-srd5e-toggle="roll-details">
    <div class="card-header">
      <span>${label}</span>
      ${modeTag}
    </div>
    <div class="roll-main">
      <div class="dice-total${natClass}">${displayRoll.total}</div>
      <div class="roll-details">
        <span class="formula">${esc(displayRoll.formula)}</span>
        ${displayRoll.flavor && displayRoll.flavor !== label ? `<span class="vs">${esc(displayRoll.flavor)}</span>` : ''}
        <span class="click-to-see">Click to see breakdown</span>
      </div>
    </div>
    <div class="roll-details-expanded hidden">
      <div class="dice-breakdown">${diceBreakdown}${modifierTerms}</div>
    </div>
    ${targetsSection}
    ${attackActionProgressSection}
    ${concentrationSaveAction}
    ${toppleButton}
    ${nickButtons}
    ${grazeButton}
    ${pushButton}
    ${cleaveButton}
    ${sapButton}
    ${slowButton}
    ${inlineDamageBtn}
    ${inspirationNotice}
    ${hitDieChoiceSection}
    ${indomitableMightSection}
    ${indomitableSaveSection}
    ${countercharmSection}
    ${disciplinedSurvivorSection}
    ${tacticalMindSection}
    ${strokeOfLuckSection}
    ${tacticalMindNotice}
    ${bardicButton}
    ${selfInterventionButtons}
    ${bardicInterventionNotice}
    ${damageSection}
    ${applyBtnSection}
    ${healBtnSection}
  </div>`.replace(/<\/button><\/div>\s*<div class="activation-card-buttons">/g, '</button>'); // buttons in a row share one bar
});

// Clique no card (fora do botão de aplicar dano) alterna o detalhe da
// rolagem — mesmo padrão do `click-to-see` do CSS original.
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  if (event.target.closest('[data-srd5e-action]')) return;
  // The half-on-save checkbox lives inside the card; clicking it must not expand the details.
  if (event.target.closest('.damage-button-section')) return;
  const card = event.target.closest('[data-srd5e-toggle="roll-details"]');
  if (!card) return;
  const expanded = card.querySelector('.roll-details-expanded');
  expanded?.classList.toggle('hidden');
});

// Card de info estilo dnd5e pras mensagens que não são rolagem
// (descanso, cura, dano aplicado) — mesma família visual do card de rolagem
// da Parte A, com ícone/cor por tipo (isRest/isHeal/isDamage, flags que
// `_takeRest`/`applyHeal`/`applyDamage`/`applyDamageToTargets` já mandam).
window.Loom.wraps.renderMessage.addWrapper((wrapped, msg, ctx) => {
  const outer = wrapped(msg, ctx);
  const flags = msg.flags?.srd5e;
  if (!flags || msg.isRoll) return outer;
  if (flags.failedSave) recordSaveOutcome(flags.failedSave, -Infinity);
  const esc = ctx.esc;

  let cardHtml = '';
  // Handout 40 — card de ativação com botões embutidos (Attack/Damage),
  // referência real do dnd5e (Rod of Lordly Might / Acid Splash).
  if (flags.isWeaponCard) {
    cardHtml = `<div class="srd5e-roll-card srd5e-info-card">
      <div class="card-header"><span><i class="fas fa-sword"></i> ${esc(flags.name || '')}</span></div>
      ${flags.description ? `<div class="damage-section">${flags.description}</div>` : ''}
      <div class="activation-card-buttons">
        <button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-attack" data-actor-id="${esc(flags.actorId)}" data-item-id="${esc(flags.itemId)}"${itemSpellAttr(flags.itemSpell)}>Attack</button>
        <button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-damage" data-actor-id="${esc(flags.actorId)}" data-item-id="${esc(flags.itemId)}"${itemSpellAttr(flags.itemSpell)}>Damage</button>
      </div>
    </div>`;
  } else if (flags.isSpellCast) {
    const buttons = [];
    if (flags.hasAttack !== false) {
      buttons.push(`<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-spell-attack" data-actor-id="${esc(flags.actorId)}" data-item-id="${esc(flags.itemId)}"${itemSpellAttr(flags.itemSpell)}${flags.castSlotLevel != null ? ` data-cast-at-level="${esc(String(flags.castSlotLevel))}"` : ''}><i class="fas fa-sword"></i> Attack</button>`);
    }
    if (flags.saveAbility) {
      const abl = flags.saveAbility.toUpperCase();
      buttons.push(`<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-spell-save" data-from-spell="${flags.notASpell !== true}" data-ignores-cover="${flags.saveIgnoresCover === true}" data-ability="${esc(flags.saveAbility)}" data-dc="${esc(String(flags.saveDC))}"><i class="fas fa-shield"></i> Save (${abl} DC ${flags.saveDC})</button>`);
    }
    if (flags.hasDamage !== false) {
      buttons.push(`<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-spell-damage" data-from-card="true" data-actor-id="${esc(flags.actorId)}" data-item-id="${esc(flags.itemId)}"${itemSpellAttr(flags.itemSpell)}${flags.castSlotLevel != null && Number.isFinite(Number(flags.castSlotLevel)) ? ` data-cast-at-level="${esc(String(Number(flags.castSlotLevel)))}"` : ''}><i class="fas fa-burst"></i> Damage</button>`);
    }
    if (flags.hasHealing) {
      buttons.push(`<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-spell-heal" data-from-card="true" data-actor-id="${esc(flags.actorId)}" data-item-id="${esc(flags.itemId)}"${itemSpellAttr(flags.itemSpell)}${flags.castSlotLevel != null && Number.isFinite(Number(flags.castSlotLevel)) ? ` data-cast-at-level="${esc(String(Number(flags.castSlotLevel)))}"` : ''}><i class="fas fa-heart"></i> Heal</button>`);
    }
    if (flags.hasSaveEffect === true) {
      buttons.push(`<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-spell-effect" data-actor-id="${esc(flags.actorId)}" data-item-id="${esc(flags.itemId)}"${itemSpellAttr(flags.itemSpell)} data-cast-at-level="${esc(String(Number(flags.castSlotLevel) || 0))}"><i class="fas fa-person-falling"></i> ${esc(localizeCard('SRD5E.Spell.EffectApplyFailed'))}</button>`);
    }
    if (flags.hasWishStress === true) {
      buttons.push(`<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-wish-stress" data-from-card="true" data-actor-id="${esc(flags.actorId)}" data-item-id="${esc(flags.itemId)}"${itemSpellAttr(flags.itemSpell)}${flags.castSlotLevel != null && Number.isFinite(Number(flags.castSlotLevel)) ? ` data-cast-at-level="${esc(String(Number(flags.castSlotLevel)))}"` : ''}><i class="fas fa-skull"></i> ${esc(localizeCardOr('SRD5E.Spell.WishStressButton', 'Roll stress (1d10 Necrotic per spell level)'))}</button>`);
    }
    for (let index = 0; index < (Array.isArray(flags.triggeredDamage) ? flags.triggeredDamage.length : 0); index++) {
      const label = flags.triggeredDamage[index];
      buttons.push(`<button type="button" class="srd5e-apply-dmg-btn" data-srd5e-action="card-spell-triggered" data-from-card="true" data-trigger-index="${index}" data-actor-id="${esc(flags.actorId)}" data-item-id="${esc(flags.itemId)}"${itemSpellAttr(flags.itemSpell)}${flags.castSlotLevel != null && Number.isFinite(Number(flags.castSlotLevel)) ? ` data-cast-at-level="${esc(String(Number(flags.castSlotLevel)))}"` : ''}><i class="fas fa-burst"></i> ${esc(localizeCardOr('SRD5E.Spell.TriggeredDamageButton', 'Roll {label}').replace('{label}', String(label)))}</button>`);
    }
    cardHtml = `<div class="srd5e-roll-card srd5e-info-card">
      <div class="card-header"><span><i class="fas fa-wand-sparkles"></i> ${esc(flags.name || '')}</span></div>
      ${flags.description ? `<div class="damage-section">${flags.description}</div>` : ''}
      <div class="activation-card-buttons">
        ${buttons.join('\n')}
      </div>
    </div>`;
  } else {
    const kind = flags.isRest ? 'rest' : flags.isHeal ? 'heal' : (flags.isDamage || flags.name === 'Damage Applied') ? 'damage' : null;
    if (kind) {
      const icon = { rest: 'fa-campground', heal: 'fa-heart', damage: 'fa-burst' }[kind];
      cardHtml = `<div class="srd5e-roll-card srd5e-info-card srd5e-info-card-${kind}">
        <div class="card-header"><span><i class="fas ${icon}"></i> ${esc(flags.name || '')}</span></div>
        ${flags.description ? `<div class="damage-section">${flags.description}</div>` : ''}
      </div>`;
    }
  }

  if (cardHtml) {
    return outer.replace(/<div class="sidebar-message-body">[\s\S]*?<\/div>\s*<\/div>$/, `<div class="sidebar-message-body">${cardHtml}</div></div>`);
  }
  return outer;
});

window.Loom.socket.on('item.updated', (item) => {
  void syncEquippedEffect(item);
  void endRageForHeavyArmor(item);
  if (window.Loom?.user?.isGM && Array.isArray((item.system || item.data || {}).effects)) {
    void syncItemEffectTemplates(item);
  }
});
window.Loom.socket.on('cast.updated', (cast) => {
  void endRageForIncapacitatedCast(cast);
  void endConcentrationForIncapacitatedCast(cast);
  void endSuperiorDefenseForIncapacitated({ ...cast, type: 'cast' });
});
window.Loom.socket.on('actor.updated', (actor) => {
  void endSuperiorDefenseForIncapacitated(actor);
  void endConcentrationEffects(actor);
});
window.Loom.socket.on('effect.denied', (event) => {
  const requestId = event?.requestId || event?.data?.requestId;
  if (requestId) void settleBardicGrantDenied(requestId);
});
window.Loom.socket.on('buff.created', (effect) => {
  settleBardicGrantApplied(effect);
  void trackConcentrationEffect(effect);
  void aidApplied(effect).catch((error) => console.error('[srd5e] Aid could not raise current Hit Points:', error));
});
window.Loom.socket.on('buff.deleted', (event) => {
  void aidEnded(event?.id, (record) => {
    const row = prepareActorRow(structuredClone(record));
    const health = row.systemData.resources.health;
    return Number(health.effectiveMax ?? health.max) || 0;
  }).catch((error) => console.error('[srd5e] Aid could not be ended:', error));
});
LoomHooks.on('actorResources', (ctx) => {
  const health = tokenHealth(ctx);
  if (health) ctx.resources.push(health);
});
// A trap or healing tile follows the system's rules: temporary HP, traits, Unconscious and Concentration.
LoomHooks.on('preTileAttribute', (change) => {
  if (!tileHealthChange(change)) return true;
  void applyTileHealthChange(change).catch((error) => console.error('[srd5e] Tile damage could not be applied:', error));
  return false;
});

async function applyTileHealthChange(change) {
  const cast = await api.get(`/cast/${encodeURIComponent(change.castId)}`);
  const actor = change.actorId ? await api.get(`/actors/${encodeURIComponent(change.actorId)}`) : null;
  const { damage, healing } = tileHealthChange(change, tokenHealth({ actor, cast })?.value ?? 0);
  if (damage) await applyDamageToTargets(damage, '', [change.castId]);
  if (healing) await applyHealToTargets(healing, [change.castId]);
}

LoomHooks.on('combatTurn', (combat) => {
  void processRageCombatTurn(combat);
  void processCombatEffectsTurn(combat);
  void processDelayedBlastTurn(combat);
  void processMonkSelfRestorationTurn(combat);
  void processFighterSurvivorTurn(combat);
});
LoomHooks.on('combatEnd', (event) => {
  void clearRageCombatTrackingOnEnd(event);
  void clearCombatEffectsOnEnd(event);
});
// Feature/Background/Raça/Classe/Subclasse/Feat não têm toggle "Equipado"
// — o bônus deles é permanente assim que o item existe no personagem, por
// isso o gatilho é ganhar/perder o item, não atualizar ele. Ver Handout 11.
window.Loom.socket.on('item.created', (item) => {
  void syncPermanentBonusEffect(item);
  if (window.Loom?.user?.isGM && Array.isArray((item.system || item.data || {}).effects)) {
    void syncItemEffectTemplates(item);
  }
});
window.Loom.socket.on('item.deleted', (item) => { void removeItemEffects(item); });

// ── Native sheets ─────────────────────────────────────────────────────────

sheets.catalog('actor', 'character', Srd5eCharacterSheet);
sheets.catalog('actor', 'npc', Srd5eNpcSheet);
sheets.catalog('actor', 'group', Srd5eGroupSheet);
sheets.catalog('actor', 'vehicle', Srd5eVehicleSheet);
sheets.catalog('actor', 'encounter', Srd5eEncounterSheet);
sheets.catalog('item', '*', Srd5eItemSheet);
