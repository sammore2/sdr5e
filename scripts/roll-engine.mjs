// ══════════════════════════════════════════════════════════════════════════
// SRD5E — scripts/roll-engine.mjs
// Component Version: 0.1.0
//
// Real contract confirmed at wod5e/system/scripts/system-rolls.js:132
// (converted-system reference, not wod6e which is native from scratch):
//   Loom.dispatchRoll({ formula, actorId, mode, meta })
//
// Damage/heal/save equivalents to this system's first version
// (rollDamage/applyDamage/applyHeal/rollSave). Cut from scope: checkDamageMastery (feat/class bypass),
// triggerOnKill (feature-specific), canvas scrolling text (visual — Gemini's
// territory). Operates directly on the actor (not a token targetId — that
// comes with an "apply" button on the sheet).
// ══════════════════════════════════════════════════════════════════════════

import { resolveInitiativeAdvantage } from './initiative-mechanics.mjs';
import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { elusiveBlocksAdvantage } from './grouped-passives.mjs';
import { addFlatBonus, auraOfProtection, brutalStrikeState, classFeatureItem, classLevelOf, clericHealing, cunningStrikeOptions, defensiveReactions, defensiveReductionAmount, foeSlayerFormula, hasPotentCantrip, isMonkWeapon, martialArtsDie, martialWeaponFormula, ownsClassFeature, planCunningStrike, reduceIncomingDamage, spellDamageFeatureBonuses, tokenDistanceFeet } from './class-core-features.mjs';
import { reactionAvailable as reactionReady, spendReaction } from './reaction-economy.mjs';
import { METAMAGIC_COSTS, autoFeatureUses, classPowerId, divineSparkDice, fightingStyleAttackBonus, fightingStyleDamageBonus, hasFeat, isHuntersMark, largerDie, maximizeFormula, overchannelRecoil, permanentResistance, relentlessHunterKeeps, selfInterventions, unarmedFightingDie } from './class-powers.mjs';
import { METAMAGIC_OPTIONS } from './creation-class-choices.mjs';
import { isClassUsePool, syncedClassUsePool } from './class-use-pools.mjs';
import { planPreserveLife } from './preserve-life.mjs';
import { exchangeFontOfMagic, exchangeWildResurgence } from './class-resource-exchange.mjs';
import { consumeSteadyAim, steadyAimEligible, steadyAimRecord } from './steady-aim.mjs';
import { activeSacredWeapon, sacredWeaponActivation, sacredWeaponAttackBonus } from './sacred-weapon.mjs';
import { SRD_WEAPON_MASTERY_OPTIONS, masteryForTacticalAttack, tacticalMasterChoices } from './weapon-mastery.mjs';
import { applyClassHitRiders, resolveClassHitRiders } from './class-hit-riders.mjs';
import { ownedStrokeOfLuck, planStrokeOfLuck, resolvedStrokeOfLuckRoll, strokeOfLuckUses } from './class-d20-replacements.mjs';
import { initiativeClassRecoveries } from './initiative-class-recovery.mjs';
import { innateSorceryActive, innateSorceryActivation, innateSorceryApplies, innateSorceryFeature, isInnateSorcery } from './innate-sorcery.mjs';
import { readSheetSettings } from './sheet-settings.mjs';
import { currentAdvantageMode, isCriticalHeld, searchCompendiumEntries } from './utils.mjs';
import { itemSpellOptions, spendItemSpell, lastChargeOutcome, rollInitialItemCounts, itemSpellStats, spellScrollMode, spellScrollCheckDC, hasItemSpellcasting } from './item-spellcasting.mjs';
import { SPELLCASTING_ABILITY_BY_CLASS } from './class-spellcasting.mjs';
import { exhaustionD20Penalty } from './progression.mjs';
import { draconicAncestryDamage } from './species-mechanics.mjs';
import { hasPowerfulBuild } from './powerful-build.mjs';
import { hasSlowFall, resolveSlowFallDamage, slowFallMonkLevel } from './slow-fall.mjs';
import { getSetting } from './settings.mjs';
import { bonusesToChanges, applyTemporaryEffect, removeItemEffects, ensureItemEffectTemplates, applySpellOrItemEffects } from './effects.mjs';
import { ABILITY_LABELS, ITEM_TYPE_SINGULAR } from './config.mjs';
import { spellcastingStats } from './magic-initiate.mjs';
import { canUseWizardSignatureSpell } from './wizard-spell-mechanics.mjs';
import { addConcentrationSaveAttempt, concentrationSaveDc, pendingConcentrationSaveAttempts, resolveConcentrationAfterConditionUpdate, resolveConcentrationAfterDamage, resolveConcentrationEnd, resolveConcentrationSaveRoll } from './concentration-mechanics.mjs';
import { applyDamageThreshold, applyDamageTraits, resolveDamageConsequences } from './damage-mechanics.mjs';
import { canCastSpellsDuringRage, canEnterRage, createRageCombatState, heavyArmorRageEndTriggered, incapacitatedRageEndTriggered, rageDamageBonusForAttack, rageResistanceTypes, rageStrengthAdvantage, resolveRageCombatTurn, resolveRageExtension } from './rage-mechanics.mjs';
import { flurryOfBlowsStrikeCount, hasIncapacitatingCondition, martialArtsDieAtLevel, resolvePerfectFocusRecovery, selfRestorationConditions, selectSelfRestorationCondition, selfRestorationTurnMatches, SUPERIOR_DEFENSE_RESISTANCES, superiorDefenseActive, syncWholenessUses, uncannyMetabolismAvailable } from './monk-feature-mechanics.mjs';
import { syncMonkFocusUses } from './monk-focus.mjs';
import { syncTirelessUses, tirelessTemporaryHitPoints } from './ranger-feature-mechanics.mjs';
import { recklessAttackAdvantage, recklessAttackTurnMatches, recklessDefenseAdvantage, recklessDefenseWindowOpen } from './reckless-attack.mjs';
import { claimFrenzyDamage, rollbackFrenzyDamage } from './frenzy.mjs';
import { fighterCriticalThreshold } from './critical-mechanics.mjs';
import { divineStrikeState, improvedPotentSpellcastingTempHp, potentSpellcastingBonus, primalStrikeState } from './druid-primal-strike.mjs';
import { resolveUnarmedStrikeDamageType } from './empowered-strikes.mjs';
import { applyD20Intervention, resolveD20TestOutcome } from './d20-intervention-mechanics.mjs';
import { planTokenPush, pushSourceCast } from './push-token.mjs';
import { naturalRecoveryCastAvailable } from './subclass-spell-grants.mjs';
import { isSorceryPointsResourceLabel, syncSorceryPoints } from './sorcerous-restoration.mjs';
import { bardicInspirationDieAtLevel } from './bardic-inspiration.mjs';
import { nextRelentlessRageDC, relentlessRageDC, relentlessRageEligible, relentlessRageRecoveryHp } from './relentless-rage.mjs';
import { indomitableRerollPlan, survivorDeathSaveResult, survivorHeroicRallyAmount } from './fighter-feature-mechanics.mjs';
import { damageRollFormula } from './damage-formula.mjs';
import { hasItemAdvantage, magicWeaponData, magicWeaponRiders, needsBaseWeapon, needsResistanceChoice } from './magic-items.mjs';
import { expirePendingHitDie, registerPendingHitDie } from './hit-die-mechanics.mjs';
import { weaponProficiencyMatches } from './class-proficiencies.mjs';
import { rogueLevelFromItems, sneakAttackDiceAtLevel } from './sneak-attack.mjs';
import { resolveWeaponMasteryAttack, weaponMasteryForAttack, weaponMasteryDefinitionForItem, weaponMasteryNickAction, weaponMasteryPushTargetSizeEligible, weaponMasterySaveDC, weaponMasteryCleaveTurnAvailable, weaponMasteryNickTurnAvailable, weaponMasteryDamageAbilityModifier } from './weapon-mastery.mjs';
import { dangerSenseApplies, hasDangerSense, feralInstinctPreventsSurprise, fighterClassLevel, fighterFeatureOncePerTurn, grantedClassPassives, hasReliableTalent, resolveAdvantageSources, syncedFighterFeatureUses } from './class-feature-mechanics.mjs';
import { composeAbilityCheckConditionModifiers, composeAttackConditionModifiers, conditionsForSingleTarget, feralSensesPerceivesTarget, frightenedAppliesToRoll, invisibleSituationModifiers } from './advantage-mechanics.mjs';
import { LoomDialog } from '/_loom/sdk/index.js';
import { resolveSuperiorInspirationRecovery } from './bardic-inspiration.mjs';
import { ITEM_ACTION_COST_LABEL_KEYS, normalizeItemActionCost, itemActionCostNoticeKey, itemActionReminderKey } from './item-action-costs.mjs';
import { resolveHealersKitUse, HEALERS_KIT_USES } from './healers-kit-mechanics.mjs';
import { resolveLayOnHandsSpend, syncLayOnHandsPool } from './lay-on-hands.mjs';
import { rollPotionOfHealing, cappedHealingResult, consumableAfterUse, consumableHealingFormula } from './potion-mechanics.mjs';
import { charmerTargetBlocked, isSingleAttackTargetCount, resolveAttackAgainstTarget } from './attack-target-mechanics.mjs';
import { reconcileUnconsciousMarkers } from './unconscious-condition-mechanics.mjs';
import { resolveMonsterZeroHp } from './monster-death-mechanics.mjs';
import { canUseGrappleHand, recordGrapple, removeGrapple, resolveGrapplePrerequisites } from './grapple-mechanics.mjs';
import { resolveShovePrerequisites, resolveShoveOutcome, addProneMarker } from './shove-mechanics.mjs';
import { COVER_DEGREES, chooseDexteritySaveCoverBonus, resolveCoverForAttack, strongestMarkedCover } from './cover-mechanics.mjs';
import { wizardSpellCastOptions } from './wizard-spell-mechanics.mjs';
import { activeSpellSlotTurn, sameSpellSlotTurn, spellSlotTurnSpendRecord } from './spell-slot-turn.mjs';
import { attacksPerAttackAction } from './extra-attack-mechanics.mjs';
import { dodgeRecordCanAffect } from './dodge-mechanics.mjs';
import { evasionDamageOutcome, hasEvasion } from './evasion-mechanics.mjs';
import { hasStudiedAttacks, studiedAttackMiss } from './studied-attacks.mjs';
import { advanceCombatEffectRecords, appendCombatEffectRecord, clearAllCombatEffectRecords, combatEffectContextForActor, combatEffectRecordsForActiveCombat, combatEffectsAgainstTarget, combatEffectsForAttack, consumeCombatEffectRecords, createCombatEffectRecord, normalizeCombatEffectRecords } from './combat-effects.mjs';
import { executeFeatureResourceCosts } from './feature-resource-costs.mjs';
import { withPtSpellMechanics } from './spell-text-ptbr.mjs';
import { delayedBlastAfterTurn, effectDefaultsToCaster, effectNeedsFailedSave, endedTurn, isDelayedBlast, spellTargetLimit } from './spell-effect-targets.mjs';
import { endConcentrationEffects } from './concentration-effects.mjs';
import { ELEMENTAL_WEAPON_TYPES, activeWeaponEnchantment, spellDamageAddsAbility, spellTempHpFormula, upcastGain, weaponSpellBonus } from './spell-upcast.mjs';
import { repeatFormula, rolledSave, spellDrainsHalf, spellProjectiles, spellSaveIgnoresCover, spreadProjectiles } from './spell-targeting.mjs';
import { SPELL_HEALING_PRESETS, resolveSpellHealingFormula, isSpellAttackItem, isSpellHealingItem, getSpellSaveInfo, spellSaveDamageEffect, withSummarisedSpellSave } from './spell-action-mechanics.mjs';
export { SPELL_HEALING_PRESETS, resolveSpellHealingFormula, isSpellAttackItem, isSpellHealingItem, getSpellSaveInfo };

function localizeSpell(key) {
  return window.Loom?.i18n?.localize?.(`SRD5E.Spellcasting.${key}`);
}

function canCurrentUserManageActor(record) {
  if (window.Loom?.user?.isGM === true) return true;
  const userId = String(window.Loom?.user?.id || '');
  let ownership = record?.ownership || {};
  if (typeof ownership === 'string') { try { ownership = JSON.parse(ownership); } catch { ownership = {}; } }
  return !!userId && Math.max(Number(ownership?.[userId]) || 0, Number(ownership?.default) || 0) >= 3;
}

const PENDING_RELENTLESS_RAGE_ROLLS = new Map();
let relentlessRageRollListenerReady = false;
function ensureRelentlessRageRollListener() {
  const socket = window.Loom?.socket;
  if (relentlessRageRollListenerReady) return true;
  if (typeof socket?.on !== 'function') return false;
  socket.on('chat.roll', (message) => {
    const id = message?.roll?.meta?.srd5eRelentlessRageRequestId;
    const pending = id && PENDING_RELENTLESS_RAGE_ROLLS.get(String(id));
    if (!pending || String(message?.actorId || '') !== pending.actorId) return;
    clearTimeout(pending.timer);
    PENDING_RELENTLESS_RAGE_ROLLS.delete(String(id));
    pending.resolve(message.roll);
  });
  relentlessRageRollListenerReady = true;
  return true;
}

async function rollRelentlessRageSave(actor, dc) {
  if (!ensureRelentlessRageRollListener()) return null;
  const save = actor?.systemData?.saves?.con;
  if (!actor?.id || !save) return null;
  const requestId = `rr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const resultPromise = new Promise((resolve) => {
    const timer = setTimeout(() => {
      PENDING_RELENTLESS_RAGE_ROLLS.delete(requestId);
      resolve(null);
    }, 30_000);
    PENDING_RELENTLESS_RAGE_ROLLS.set(requestId, { actorId: String(actor.id), timer, resolve });
  });
  try {
    const dispatched = await srd5eRoll({
      label: localizeClassFeature('RelentlessRageSaveLabel').replace('{dc}', String(dc)),
      parts: [{ label: 'CON', value: Number(save.total) || 0 }], actor, dc,
      testType: 'saving-throw', extraMeta: { srd5eAbilityKey: 'con', srd5eRelentlessRageRequestId: requestId },
    });
    if (dispatched === null) {
      const pending = PENDING_RELENTLESS_RAGE_ROLLS.get(requestId);
      if (pending) clearTimeout(pending.timer);
      PENDING_RELENTLESS_RAGE_ROLLS.delete(requestId);
      return null;
    }
    return await resultPromise;
  } catch (error) {
    const pending = PENDING_RELENTLESS_RAGE_ROLLS.get(requestId);
    if (pending) clearTimeout(pending.timer);
    PENDING_RELENTLESS_RAGE_ROLLS.delete(requestId);
    throw error;
  }
}

export async function activeBardicInspiration(actorId) {
  if (!actorId) return null;
  const fx = window.Loom?.effects;
  try {
    let active = [];
    if (typeof fx?.list === 'function') {
      const listed = await fx.list({ actorId });
      if (Array.isArray(listed?.effects)) active = listed.effects;
    }
    if (!active.length && typeof fx?.forActor === 'function') active = await fx.forActor(actorId) || [];
    const candidates = active.filter((effect) => !effect.disabled
      && Array.isArray(effect.tags) && effect.tags.includes('bardic-inspiration')
      && effect.tags.some((tag) => /^d(?:6|8|10|12)$/.test(String(tag))) && effect.id);
    if (candidates.length !== 1) return null;
    return { id: String(candidates[0].id), die: candidates[0].tags.find((tag) => /^d(?:6|8|10|12)$/.test(String(tag))) };
  } catch {
    return null;
  }
}

async function itemEffectsReady(item) {
  const data = item?.system || item?.data || {};
  if (!Array.isArray(data.effects) || !data.effects.length) return true;
  const result = await ensureItemEffectTemplates(item);
  if (result.ready) return true;
  const message = window.Loom?.i18n?.localize?.('SRD5E.ItemUse.EffectTemplatesUnavailable')
    || 'The effects for this spell or item are not ready. Ask the GM to load or update the item, then try again.';
  window.Loom?.showToast?.(message.replace('{item}', String(item.name || '')), 'warning');
  return false;
}

function localizeClassFeature(key) {
  return window.Loom?.i18n?.localize?.(`SRD5E.ClassFeatures.${key}`) || key;
}

function localizeCombat(key) {
  return window.Loom?.i18n?.localize?.(`SRD5E.Combat.${key}`) || key;
}

function coverText(key) {
  return window.Loom?.i18n?.localize?.(`SRD5E.Cover.${key}`) || key;
}

function canRollAtMostOneAttackTarget() {
  const count = window.Loom?.user?.targets?.length || 0;
  if (isSingleAttackTargetCount(count)) return true;
  window.Loom?.showToast?.(localizeCombat('SelectOneAttackTarget'), 'warning');
  return false;
}

async function chooseSpellSlot(actor, item, spellLevel) {
  const resources = actor.systemData?.resources || {};
  const normal = resources.spellSlots || {};
  const candidates = [];
  for (let level = spellLevel; level <= 9; level++) {
    if ((Number(normal[level]?.value) || 0) > 0) candidates.push({ pool: 'spell', level });
  }
  const pact = resources.pactMagic;
  if (pact && !pact.needsReview && pact.spellLevel >= spellLevel && (Number(pact.value) || 0) > 0) {
    candidates.push({ pool: 'pact', level: Number(pact.spellLevel) });
  }
  if (!candidates.length) return null;
  if (candidates.length === 1) return candidates[0];

  const select = document.createElement('select');
  select.className = 'srdn-spell-slot-select';
  for (const candidate of candidates) {
    const option = document.createElement('option');
    option.value = `${candidate.pool}:${candidate.level}`;
    option.textContent = `${candidate.pool === 'pact' ? localizeSpell('PactMagic') : localizeSpell('Spellcasting')} — ${localizeSpell('SlotLevel')} ${candidate.level} (${candidate.pool === 'pact' ? pact.value : normal[candidate.level].value} ${localizeSpell('Remaining')})`;
    select.append(option);
  }
  const result = await LoomDialog.wait({
    window: { title: `${localizeSpell('ChooseSlot')} — ${item.name}` },
    content: select,
    buttons: [
      { action: 'cancel', label: localizeSpell('Cancel'), variant: 'ghost', callback: () => null },
      { action: 'cast', label: localizeSpell('Cast'), variant: 'primary', callback: () => select.value },
    ],
  });
  if (!result) return null;
  const [pool, level] = result.split(':');
  return { pool, level: Number(level) };
}

async function chooseFeatureSpellCastMode(item, freeCastLabelKey = 'MagicInitiateFreeCast') {
  const select = document.createElement('select');
  select.className = 'srdn-spell-slot-select';
  for (const [value, key] of [['free', freeCastLabelKey], ['slot', 'MagicInitiateUseSlot']]) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = localizeSpell(key) || key;
    select.append(option);
  }
  const result = await LoomDialog.wait({
    window: { title: `${localizeSpell('ChooseCastMode') || 'Choose casting method'} — ${item.name}` },
    content: select,
    buttons: [
      { action: 'cancel', label: localizeSpell('Cancel'), variant: 'ghost', callback: () => null },
      { action: 'cast', label: localizeSpell('Cast'), variant: 'primary', callback: () => select.value },
    ],
  });
  return result || null;
}

/**
 * Conditions live on Cast (token) records, not the Actor (`statusMarkers:
 * string[]`, confirmed in client/screens/game-hud/token-hud.ts — the GM
 * already has a real UI to toggle these per-token). An actor with no token
 * placed anywhere, or any lookup failure, resolves to `[]` — this must
 * never be able to block a roll; on any error it silently behaves exactly
 * as it did before this existed. Unioned across every token of this actor
 * if there's more than one on the board.
 */
export async function getActorConditions(actorId) {
  if (!actorId) return [];
  try {
    const worldId = window.Loom?.world?.id;
    if (!worldId) {
      const actor = await normalizeNpcDeathAtZero(actorId, await window.Loom.api.get(`/actors/${actorId}`));
      const hp = getHealthPool(actor?.systemData || {}, actor?.type);
      if (actor?.systemData?.resources?.knockedOut === true) return ['unconscious'];
      const characterStyle = actor?.type === 'character' || actor?.type === 'npc' && actor.systemData?.details?.useCharacterDeathSaves === true;
      return characterStyle && (Number(hp?.value) || 0) <= 0 && actor?.systemData?.resources?.deathState !== 'dead' ? ['unconscious'] : [];
    }
    const cast = await window.Loom.api.get(`/cast?worldId=${worldId}`);
    const list = Array.isArray(cast) ? cast : [];
    let actor = null;
    try {
      actor = await window.Loom.api.get(`/actors/${actorId}`);
    } catch (e) {
      console.error('[srd5e] actor HP lookup for Unconscious condition failed:', e);
    }
    if (actor) actor = await normalizeNpcDeathAtZero(actorId, actor);
    const actorHealth = getHealthPool(actor?.systemData || {}, actor?.type);
    if (actor?.systemData) {
      const systemData = await syncUnconsciousConditionMarkers(actorId, actor.systemData, list, null, actor.type);
      const owned = systemData.resources?.unconsciousConditionTokenIds || [];
      if (JSON.stringify(owned) !== JSON.stringify(actor.systemData.resources?.unconsciousConditionTokenIds || [])) {
        try {
          await window.Loom.api.put(`/actors/${actorId}`, { systemData: { resources: { unconsciousConditionTokenIds: owned } } });
        } catch (e) {
          console.error('[srd5e] failed to persist Unconscious marker ownership during condition read:', e);
        }
      }
    }
    const set = new Set();
    for (const c of list) {
      if (c.actorId !== actorId) continue;
      for (const m of (c.statusMarkers || [])) set.add(m);
    }
    for (const cond of (actor?.systemData?.conditions || [])) set.add(cond);
    const characterStyle = actor?.type === 'character' || actor?.type === 'npc' && actor.systemData?.details?.useCharacterDeathSaves === true;
    if (characterStyle && (Number(actorHealth?.value) || 0) <= 0 && actor?.systemData?.resources?.deathState !== 'dead') set.add('unconscious');
    if (actor?.systemData?.resources?.knockedOut === true) set.add('unconscious');
    return Array.from(set);
  } catch (e) {
    console.error('[srd5e] getActorConditions failed (roll proceeds unaffected):', e);
    return [];
  }
}

/** Persist Superior Defense's immediate termination when its owner becomes Incapacitated. */
export async function endSuperiorDefenseForIncapacitated(target = {}) {
  const actorId = String(target.type === 'cast' ? target.actorId || '' : target.id || target.actorId || '');
  const castId = String(target.type === 'cast' ? target.id || '' : target.castId || '');
  const path = actorId ? `/actors/${encodeURIComponent(actorId)}` : castId ? `/cast/${encodeURIComponent(castId)}` : '';
  if (!path) return false;
  try {
    const record = await window.Loom.api.get(path);
    const state = record?.systemData?.srd5eSuperiorDefense;
    if (state?.active !== true) return false;
    const conditions = [...(Array.isArray(target.statusMarkers) ? target.statusMarkers : []),
      ...(actorId ? await getActorConditions(actorId) : [])];
    if (!hasIncapacitatingCondition(conditions)) return false;
    await window.Loom.api.put(path, { systemData: { srd5eSuperiorDefense: { ...state, active: false, endedBy: 'incapacitated' } } });
    return true;
  } catch (error) {
    console.error('[srd5e] Superior Defense termination failed:', error);
    return false;
  }
}

async function normalizeNpcDeathAtZero(actorId, actor) {
  if (actor?.type !== 'npc' || actor.systemData?.details?.useCharacterDeathSaves === true) return actor;
  const hp = getHealthPool(actor.systemData || {}, actor.type);
  const result = resolveMonsterZeroHp({
    actorType: actor.type,
    useCharacterDeathSaves: false,
    hpAfter: hp?.value,
    deathState: actor.systemData?.resources?.deathState,
  });
  if (!result.diedNow) return actor;
  const systemData = {
    ...actor.systemData,
    resources: { ...(actor.systemData?.resources || {}), deathState: 'dead', deathSaves: { successes: 0, failures: 0 } },
  };
  const syncedSystemData = await syncUnconsciousConditionMarkers(actorId, systemData, null, null, actor.type);
  try {
    await window.Loom.api.put(`/actors/${actorId}`, {
      systemData: {
        resources: {
          deathState: 'dead',
          deathSaves: { successes: 0, failures: 0 },
          unconsciousConditionTokenIds: syncedSystemData.resources?.unconsciousConditionTokenIds || [],
        },
      },
    });
  } catch (e) {
    console.error('[srd5e] failed to apply the NPC-at-zero death rule:', e);
  }
  return { ...actor, systemData: syncedSystemData };
}

/** Keep automatic Unconscious markers on existing tokens while preserving GM-owned markers. */
async function syncUnconsciousConditionMarkers(actorId, systemData, castList = null, standaloneCast = null, actorType = 'character') {
  const resources = { ...(systemData?.resources || {}) };
  const health = getHealthPool(systemData || {}, 'character');
  const characterStyle = actorType === 'character' || actorType === 'npc' && systemData?.details?.useCharacterDeathSaves === true;
  const shouldBeUnconscious = resources.knockedOut === true || (characterStyle
    && (Number(health?.value) || 0) <= 0 && resources.deathState !== 'dead');
  const worldId = window.Loom?.world?.id;
  if (!worldId) return { ...systemData, resources };

  let list = Array.isArray(castList) ? castList : null;
  if (!list) {
    try {
      const response = await window.Loom.api.get(`/cast?worldId=${worldId}`);
      list = Array.isArray(response) ? response : [];
    } catch (e) {
      console.error('[srd5e] unconscious condition token lookup failed:', e);
      return { ...systemData, resources };
    }
  }
  const casts = standaloneCast
    ? [standaloneCast]
    : list.filter((token) => token.actorId === actorId);
  const ownedBefore = Array.isArray(resources.unconsciousConditionTokenIds) ? resources.unconsciousConditionTokenIds : [];
  const result = reconcileUnconsciousMarkers(casts, ownedBefore, shouldBeUnconscious);
  const owned = new Set(ownedBefore.map(String));
  for (const update of result.updates) {
    try {
      await window.Loom.api.put(`/cast/${update.id}`, { statusMarkers: update.statusMarkers });
      if (shouldBeUnconscious) owned.add(update.id);
      else owned.delete(update.id);
    } catch (e) {
      console.error(`[srd5e] unconscious condition update failed for cast ${update.id}:`, e);
    }
  }
  if (!shouldBeUnconscious) {
    for (const token of casts) {
      if (owned.has(String(token.id)) && !result.updates.some((entry) => entry.id === String(token.id))) {
        const markers = Array.isArray(token.statusMarkers) ? token.statusMarkers : [];
        if (!markers.includes('unconscious')) owned.delete(String(token.id));
      }
    }
  }
  resources.unconsciousConditionTokenIds = [...owned].sort();
  return { ...systemData, resources };
}

/**
 * Currently-targeted tokens' own conditions (`window.Loom.user.targets`
 * already returns full cast objects with `statusMarkers` inline — no extra
 * fetch needed, unlike `getActorConditions` which has to search the whole
 * cast collection by actorId). Used for "attacks against a
 * paralyzed/stunned/unconscious/restrained/prone creature have advantage" —
 * a rule about the TARGET's condition, not the roller's own.
 */
function getTargetConditions() {
  const targets = window.Loom?.user?.targets || [];
  return conditionsForSingleTarget(targets);
}

/**
 * CA fresca de cada alvo (não confia no `da.value` que já estiver no
 * objeto cast — pode nunca ter sido derivado, ver nota do Handout 36).
 * Mesmo fetch Cast-vs-Actor de `applyDamageToTargets`, mas só lendo CA,
 * sem tocar em HP.
 */
async function getTargetAcInfo(targets = window.Loom?.user?.targets || []) {
  if (!targets.length) return [];
  const { prepCharacter, prepNpc } = await import('./prepare-data.mjs');

  const out = [];
  for (const t of targets) {
    const castId = typeof t === 'string' ? t : t?.id;
    if (!castId) continue;
    try {
      const cast = await window.Loom.api.get(`/cast/${castId}`);
      if (!cast) continue;
      const isLinked = cast.isLinked === true;
      const record = isLinked && cast.actorId ? await window.Loom.api.get(`/actors/${cast.actorId}`) : cast;
      if (!record) continue;
      const sd = record.systemData || {};
      if (!sd.abilities) continue;
      const targetItems = await getRecordItems(isLinked, cast);
      if (record.type === 'npc') prepNpc(sd, targetItems);
      else prepCharacter(sd, targetItems);
      const ac = Number(sd.attributes?.da?.value ?? sd.attributes?.ac?.value ?? sd.attributes?.ac ?? 10);
      if (!Number.isFinite(ac)) continue;
      const markerConditions = new Set([...(cast.statusMarkers || []), ...(isLinked && cast.actorId ? await getActorConditions(cast.actorId) : [])]);
      const markedCover = strongestMarkedCover([...markerConditions]);
      const cover = await grappleSelect(coverText('AttackTitle'), [
        [COVER_DEGREES.NONE, coverText('None')],
        [COVER_DEGREES.HALF, coverText('Half')],
        [COVER_DEGREES.THREE_QUARTERS, coverText('ThreeQuarters')],
        [COVER_DEGREES.TOTAL, coverText('Total')],
      ], coverText('Confirm'), 'Cover', markedCover);
      if (!cover) return null;
      const outcome = resolveCoverForAttack(cover, ac);
      if (!outcome.valid) return null;
      if (!outcome.directlyTargetable) {
        window.Loom?.showToast?.(coverText('TotalBlocksTarget'), 'warning');
        return null;
      }
      // Per-target Invisible answer stored on the target cast (SRD "Invisible"); absent unless boolean.
      const seesInvisible = typeof cast.systemData?.srd5eSeesInvisible === 'boolean' ? cast.systemData.srd5eSeesInvisible : undefined;
      const recklessFeature = targetItems.find((item) => item.type === 'feature'
        && (item.system || item.data || {}).classIdentifier === 'barbarian'
        && classFeatureIdentifier(item.system || item.data || {}) === 'reckless-attack');
      const recklessState = recklessFeature && (recklessFeature.system || recklessFeature.data || {}).recklessAttackTurn;
      const walkSpeed = Number(sd.attributes?.movement?.effective?.walk ?? sd.attributes?.movement?.walk ?? 0);
      out.push({
        castId: String(castId), actorId: isLinked && cast.actorId ? String(cast.actorId) : '',
        name: cast.name || record.name || 'Target', ac: outcome.armorClass, conditions: [...markerConditions],
        dodgeActive: dodgeRecordCanAffect({ record: sd.srd5eDodgeRecord, currentTurn: activeSpellSlotTurn(window.Loom?.combat), conditions: [...markerConditions], walkSpeed }),
        recklessAttackActive: recklessDefenseWindowOpen(recklessState, window.Loom?.combat),
        blocksAttackAdvantage: elusiveBlocksAdvantage(targetItems, [...markerConditions]),
        combatEffects: cast.systemData?.srd5eCombatEffects || [],
        ...(seesInvisible !== undefined ? { seesInvisible } : {}),
      });
    } catch (e) {
      console.error(`[srd5e] getTargetAcInfo failed for cast ${castId}:`, e);
    }
  }
  return out;
}

/** Advantage (Stunning Strike) and +5 (Sundering Blow) waiting for the next attack against this target. */
function targetOpening(targets, attackerCastId) {
  const target = targets[0];
  const combatId = String(window.Loom?.combat?.id || '');
  const effects = combatEffectsAgainstTarget(target?.combatEffects, { combatId, targetCastId: target?.castId, attackerCastId });
  for (const entry of targets) delete entry.combatEffects; // keep the roll metadata small
  return {
    advantage: effects.some((effect) => effect.type === 'opening') ? 1 : 0,
    bonus: effects.some((effect) => effect.type === 'sundering') ? 5 : 0,
    meta: effects.length ? { srd5eTargetEffectConsumption: { combatId, castId: target.castId, effectIds: effects.map((effect) => effect.id) } } : {},
  };
}

const AUTOMATIC_CRITICAL_CONDITIONS = ['paralyzed', 'unconscious'];

function attackRuleText(key, fallback) {
  return window.Loom?.i18n?.localize?.(`SRD5E.Combat.${key}`) || fallback;
}

/** Stat block attacks share the target and condition rules of weapon attacks. */
export async function npcAttackContext(actor, attackKind) {
  if (!actor?.id || !canRollAtMostOneAttackTarget()) return null;
  const targets = await getTargetAcInfo();
  if (!targets) return null;
  const conditions = await getActorConditions(actor.id);
  if (await charmerBlocksAttack(actor, conditions, targets)) return null;
  const situation = await resolveAttackSituation(actor, conditions, targets);
  if (!situation) return null;
  const target = targets[0];
  const isRanged = String(attackKind || '').toLowerCase() === 'ranged';
  const advantage = applyWeaponAttackConditionModifiers(currentAdvantageMode(), conditions, isRanged,
    actor.systemData?.resources?.exhaustion ?? 0, false, 0, target?.recklessAttackActive ? 1 : 0,
    { ...situation, blocksAttackAdvantage: target?.blocksAttackAdvantage });
  return { advantage, targets, isRanged };
}

/**
 * Asks the attacking user a distance question the system cannot measure
 * (SRD "Prone" and "Paralyzed"/"Unconscious" both use 5 feet). Returns
 * true (within 5 ft), false (farther), or null (cancelled).
 */
async function askAttackerWithinFiveFeet(title, message) {
  const content = document.createElement('p');
  content.textContent = message;
  const answer = await LoomDialog.wait({
    window: { title }, content,
    buttons: [
      { action: 'cancel', label: attackRuleText('Cancel', 'Cancel'), variant: 'ghost', callback: () => 'cancel' },
      { action: 'far', label: attackRuleText('MoreThan5Feet', 'More than 5 feet'), variant: 'ghost', callback: () => 'far' },
      { action: 'near', label: attackRuleText('Within5Feet', 'Within 5 feet'), variant: 'primary', callback: () => 'near' },
    ],
  });
  if (answer === 'near') return true;
  if (answer === 'far') return false;
  return null;
}

/**
 * Asks the attacking user a Yes/No question the system cannot evaluate on its
 * own (SRD "Invisible": whether a creature can see the invisible creature).
 * Returns true (Yes), false (No), or null (cancelled).
 */
async function askAttackerYesNo(title, message) {
  const content = document.createElement('p');
  content.textContent = message;
  const answer = await LoomDialog.wait({
    window: { title }, content,
    buttons: [
      { action: 'cancel', label: attackRuleText('Cancel', 'Cancel'), variant: 'ghost', callback: () => 'cancel' },
      { action: 'no', label: 'No', variant: 'ghost', callback: () => 'no' },
      { action: 'yes', label: 'Yes', variant: 'primary', callback: () => 'yes' },
    ],
  });
  if (answer === 'yes') return true;
  if (answer === 'no') return false;
  return null;
}

async function askAttackerWithinFeralSensesRange() {
  const content = document.createElement('p');
  content.textContent = attackRuleText('FeralSensesWithinRange', 'Is the unseen target within 30 feet and not behind Total Cover?');
  const answer = await LoomDialog.wait({
    window: { title: attackRuleText('FeralSensesTitle', 'Feral Senses') }, content,
    buttons: [
      { action: 'cancel', label: attackRuleText('Cancel', 'Cancel'), variant: 'ghost', callback: () => 'cancel' },
      { action: 'no', label: 'No', variant: 'ghost', callback: () => 'no' },
      { action: 'yes', label: 'Yes', variant: 'primary', callback: () => 'yes' },
    ],
  });
  return answer === 'yes' ? true : answer === 'no' ? false : null;
}

/** Grappler identity recorded on the grappled creature's cast by persistGrapple; null when absent. */
async function getGrappledRecord(actorId) {
  const worldId = window.Loom?.world?.id;
  if (!actorId || !worldId) return null;
  const list = await window.Loom.api.get(`/cast?worldId=${worldId}`);
  const cast = (Array.isArray(list) ? list : []).find((entry) => entry.actorId === actorId && entry.systemData?.srd5eGrapple);
  const grapple = cast?.systemData?.srd5eGrapple;
  if (!grapple) return null;
  return { grapplerActorId: String(grapple.grapplerActorId || ''), grapplerCastId: String(grapple.grapplerCastId || '') };
}

/**
 * Attack rules that depend on the single captured target's identity or the
 * attacker's distance (SRD "Grappled", "Prone") or on whether the creatures
 * can see an Invisible creature (SRD "Invisible"). Each question is asked only
 * when its condition is present. Returns the `situational` object for
 * composeAttackConditionModifiers, or null when a required answer was cancelled.
 */
async function resolveAttackSituation(actor, selfConditions, targets) {
  const situational = {};
  if (!Array.isArray(targets) || targets.length === 0) return situational;
  if (targets.length > 1) {
    // Invisible answers are per target and cannot ride on one shared roll; the
    // attack must be split. The attack paths already gate on one target, so this
    // refuses loudly rather than silently dropping the Invisible clause.
    window.Loom?.showToast?.(localizeCombat('SelectOneAttackTarget'), 'warning');
    return null;
  }
  const [target] = targets;
  if (selfConditions.includes('grappled')) {
    const grapple = await getGrappledRecord(actor.id);
    if (grapple) {
      const isGrappler = (!!grapple.grapplerActorId && grapple.grapplerActorId === target.actorId)
        || (!!grapple.grapplerCastId && grapple.grapplerCastId === String(target.castId));
      situational.grappledAgainstOther = !isGrappler;
    } else {
      console.warn('[srd5e] Grappled attacker has no recorded grappler; Disadvantage against non-grappler targets was not applied.');
    }
  }
  // SRD 5.2: an Unconscious creature also has the Prone condition.
  if (['prone', 'unconscious'].some((condition) => (target.conditions || []).includes(condition))) {
    const within = await askAttackerWithinFiveFeet(
      attackRuleText('ProneTitle', 'Prone target'),
      attackRuleText('ProneWithin5Ft', 'Is the attacker within 5 feet of the Prone target? Yes: Advantage. No: Disadvantage.'),
    );
    if (within === null) return null;
    situational.targetProneWithin5ft = within;
  }
  if (target.dodgeActive === true) {
    const canSeeAttacker = await askAttackerYesNo(
      attackRuleText('DodgeTitle', 'Dodging target'),
      attackRuleText('DodgeCanSeeAttacker', 'Can the dodging target see the attacker? If yes, this attack has Disadvantage.'),
    );
    if (canSeeAttacker === null) return null;
    situational.targetDodging = canSeeAttacker;
  }
  // Two Invisible answers are stored separately so each one is reused only for its own question:
  // - srd5eSeesInvisible on the target cast: can the attacker see the invisible target (targetInvisible).
  // - srd5eInvisibleAttackerSeen on the attacker's cast: can the target see the invisible attacker (selfInvisible).
  // Answers are turned into Advantage/Disadvantage by applyWeaponAttackConditionModifiers (invisibleSituationModifiers).
  const selfInvisible = selfConditions.includes('invisible');
  const targetInvisible = (target.conditions || []).includes('invisible');
  const attackerCast = selfInvisible ? await getAttackerCast(actor.id) : null;
  const attackerCastId = attackerCast?.id != null ? String(attackerCast.id) : '';
  const storedTargetSees = attackerCast?.systemData?.srd5eInvisibleAttackerSeen;
  const attackerSeenFlagged = typeof storedTargetSees === 'boolean';
  const targetSeenFlagged = typeof target.seesInvisible === 'boolean';
  const answersToSave = {};
  if (selfInvisible) {
    const targetSees = attackerSeenFlagged ? storedTargetSees : await askAttackerYesNo(
      'Invisible',
      attackRuleText('InvisibleAttackerSeen', 'Can the target see you?'),
    );
    if (targetSees === null) return null;
    situational.targetSeesAttacker = targetSees;
    if (!attackerSeenFlagged) answersToSave.attackerCast = targetSees;
  }
  if (targetInvisible) {
    let attackerSees = targetSeenFlagged ? target.seesInvisible : await askAttackerYesNo(
      'Invisible',
      attackRuleText('InvisibleTargetSeen', 'Can you see the invisible target?'),
    );
    if (attackerSees === null) return null;
    const feralSensesFeet = grantedClassPassives(actor?.items || []).blindsightFeet;
    if (!attackerSees && feralSensesFeet >= 30) {
      const withinRange = await askAttackerWithinFeralSensesRange();
      if (withinRange === null) return null;
      if (feralSensesPerceivesTarget({ hasFeature: true, attackerSeesTarget: attackerSees,
        withinRange, totalCover: false })) attackerSees = true;
    }
    situational.attackerSeesTarget = attackerSees;
    if (!targetSeenFlagged) answersToSave.targetCast = attackerSees;
  }
  if (answersToSave.targetCast !== undefined) await persistCastFlag(target.castId, 'srd5eSeesInvisible', answersToSave.targetCast);
  if (answersToSave.attackerCast !== undefined && attackerCastId) {
    await persistCastFlag(attackerCastId, 'srd5eInvisibleAttackerSeen', answersToSave.attackerCast);
  }
  return situational;
}

/** The attacker's cast: matched by actorId (linked) or by cast id (unlinked); null when not found. */
async function getAttackerCast(actorId) {
  const worldId = window.Loom?.world?.id;
  if (!actorId || !worldId) return null;
  const list = await window.Loom.api.get(`/cast?worldId=${worldId}`);
  const entries = Array.isArray(list) ? list : [];
  return entries.find((entry) => String(entry.id) === String(actorId))
    || entries.find((entry) => entry.actorId === actorId)
    || null;
}

/** Saves one boolean Invisible answer on a cast's systemData so later attacks do not ask again (SRD "Invisible"). */
async function persistCastFlag(castId, field, value) {
  if (!castId) return;
  try {
    const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(castId)}`);
    if (!cast) return;
    await window.Loom.api.put(`/cast/${encodeURIComponent(castId)}`, {
      systemData: { ...(cast.systemData || {}), [field]: value === true },
    });
  } catch (e) {
    console.error(`[srd5e] could not save the Invisible answer ${field} on cast ${castId}:`, e);
  }
}

/**
 * SRD "Paralyzed" / "Unconscious": a hit on the bound target is a Critical
 * Hit when the attacker is within 5 feet. Applied only after the attacking
 * user confirms the distance; otherwise the incoming `critical` is kept.
 */
async function resolveAutomaticCritical(options, critical) {
  if (critical || options.targetBound !== true || !options.targetId) return critical;
  let conditions = [];
  try {
    const cast = await window.Loom.api.get(`/cast/${options.targetId}`);
    if (!cast) return critical;
    const actorConditions = cast.isLinked === true && cast.actorId ? await getActorConditions(cast.actorId) : [];
    conditions = [...new Set([...(cast.statusMarkers || []), ...actorConditions])];
  } catch (e) {
    console.error('[srd5e] automatic critical target lookup failed:', e);
    return critical;
  }
  if (!AUTOMATIC_CRITICAL_CONDITIONS.some((condition) => conditions.includes(condition))) return critical;
  const within = await askAttackerWithinFiveFeet(
    attackRuleText('AutoCriticalTitle', 'Automatic Critical Hit'),
    attackRuleText('AutoCriticalWithin5Ft', 'Is the attacker within 5 feet of the Paralyzed or Unconscious target? Yes: the hit is a Critical Hit.'),
  );
  return within === true ? true : critical;
}

/**
 * Poisoned imposes disadvantage on ability checks. SRD 5.2 Exhaustion is a
 * numeric penalty to D20 Tests and is applied by the shared roll path; it is
 * not translated into disadvantage here.
 */
export function applyAbilityCheckConditionModifiers(explicitMode, selfConditions, exhaustionLevel = 0, armorPenalty = false, strengthAdvantage = false) {
  return composeAbilityCheckConditionModifiers(explicitMode, selfConditions || [], armorPenalty, strengthAdvantage);
}

/**
 * Attack rolls. Attacker-side disadvantage: poisoned, restrained, prone, or
 * blinded (a prone creature's own attacks have Disadvantage). Target-side,
 * checked via `window.Loom.user.targets` since this is the attacker's roll
 * reacting to the TARGET's state: paralyzed/petrified/stunned/unconscious/
 * restrained/blinded targets grant advantage. A Prone target depends on the
 * attacker's distance (SRD "Prone": Advantage within 5 ft, otherwise
 * Disadvantage), so it is passed in `situational.targetProneWithin5ft` after
 * the attacking user answers; `isRanged` does not decide it.
 */
export function applyWeaponAttackConditionModifiers(explicitMode, selfConditions, isRanged = false, exhaustionLevel = 0, armorPenalty = false, extraDisadvantageSources = 0, extraAdvantageSources = 0, situational = {}) {
  const targetConditions = getTargetConditions();
  // Invisible (attacker or target) is counted here from the per-target visibility answers in `situational`.
  const invisible = invisibleSituationModifiers(selfConditions || [], targetConditions, situational.attackerSeesTarget, situational.targetSeesAttacker);
  return composeAttackConditionModifiers(explicitMode, selfConditions || [], isRanged, armorPenalty, targetConditions,
    extraDisadvantageSources + invisible.disadvantage, extraAdvantageSources + invisible.advantage, situational);
}

// Backwards-compatible name used at existing ability/skill-check call sites.
export function applyPoisonedDisadvantage(explicitMode, conditions) {
  return applyAbilityCheckConditionModifiers(explicitMode, conditions);
}

/**
 * Saving throws: restrained imposes disadvantage on Dexterity saves
 * specifically; paralyzed/stunned/unconscious force an AUTOMATIC FAILURE on
 * Strength and Dexterity saves (SRD 5.1) — the roll never happens at all in
 * that case, matching real dnd5e's behavior of skipping straight to
 * "fails" rather than rolling a d20 that can't matter.
 */
export function getSaveConditionOutcome(abilityKey, conditions, exhaustionLevel = 0, armorPenalty = false, featureState = {}) {
  const isStrOrDex = abilityKey === 'str' || abilityKey === 'dex';
  const autoFail = isStrOrDex && ['paralyzed', 'petrified', 'stunned', 'unconscious'].some((c) => conditions?.includes(c));
  // SRD 5.2 Exhaustion is applied as a numeric D20 Test penalty elsewhere.
  // SRD (Equipment/Armor.md): armadura sem proficiência dá desvantagem em
  // saves de Força/Destreza especificamente — por isso reaproveita `isStrOrDex`.
  const disadvantage = (abilityKey === 'dex' && conditions?.includes('restrained'))
    || (isStrOrDex && armorPenalty);
  const advantage = dangerSenseApplies(abilityKey, conditions, featureState.dangerSense)
    || rageStrengthAdvantage(featureState.items || [], abilityKey)
    || (featureState.items || []).some((item) => {
      if (!['race', 'feature', 'feat', 'class', 'subclass', 'background'].includes(item.type)) return false;
      const data = item.system || item.data || {};
      const saves = data.bonuses?.saveAdvantage;
      if (Array.isArray(saves)) return saves.includes(abilityKey);
      // Existing world copies predate the structured bonus.
      return item.type === 'race' && ['gnome', 'gnome-forest', 'gnome-rock'].includes(data.identifier)
        && ['int', 'wis', 'cha'].includes(abilityKey);
    });
  return { autoFail, advantage, disadvantage, bonus: 0 };
}

export async function getSaveCoverBonus(abilityKey, conditions, targetName = '') {
  return chooseDexteritySaveCoverBonus(abilityKey, conditions, ({ defaultDegree }) => grappleSelect(`${coverText('SaveTitle')}${targetName ? ` — ${targetName}` : ''}`, [
    [COVER_DEGREES.NONE, coverText('SaveNone')],
    [COVER_DEGREES.HALF, coverText('SaveHalf')],
    [COVER_DEGREES.THREE_QUARTERS, coverText('SaveThreeQuarters')],
  ], coverText('Confirm'), 'Cover', defaultDegree));
}

/**
 * Perícias: Deafened força AUTO-FALHA em Perception especificamente (SRD:
 * "automatically fails any ability check that requires hearing" — a única
 * perícia do SRD inequivocamente ligada a audição). Outras perícias não são
 * afetadas — não tem granularidade de "requer audição" no schema pra
 * generalizar sem chutar.
 */
/** Skills whose checks require hearing (explicit per-skill flag; Perception is the only one flagged in SRD 5.2 text). */
export const HEARING_SKILLS = Object.freeze(['perception']);

export function getSkillConditionOutcome(skillKey, conditions) {
  const autoFail = HEARING_SKILLS.includes(skillKey) && !!conditions?.includes('deafened');
  return { autoFail };
}

export function isToolProficient(sd, item) {
  const profs = sd.proficiencies?.tools || [];
  if (!profs.length) return false;
  const idata = item?.system || item?.data || {};
  const identifier = String(idata.identifier || '').trim().toLowerCase();
  const name = String(item?.name || '').trim().toLowerCase();
  return profs.some((p) => {
    const v = String(p).trim().toLowerCase();
    return v === identifier || v === name;
  });
}

export async function rollToolCheck(actor, item, extraMeta = {}) {
  if (!actor || !item) return null;
  const sd = actor.systemData;
  const idata = item.system || item.data || {};
  const abilityKey = (idata.ability || 'dex').toLowerCase();
  const abilityMod = sd.abilities?.[abilityKey]?.modifier ?? 0;
  const prof = sd.attributes?.prof?.value ?? 0;
  const proficient = isToolProficient(sd, item);
  const bonus = Number(idata.bonus) || 0;
  const parts = [
    { label: abilityKey.toUpperCase(), value: abilityMod },
    { label: 'Proficiency', value: proficient ? prof : 0 },
    { label: 'Tool', value: bonus },
  ];
  const conditions = await getActorConditions(actor.id);
  const advantage = applyAbilityCheckConditionModifiers(currentAdvantageMode(), conditions, sd.resources?.exhaustion ?? 0, !!sd.attributes?.armor?.penalty && (abilityKey === 'str' || abilityKey === 'dex'));
  return srd5eRoll({ label: `Tool Check: ${item.name}`, parts, actor, advantage, testType: 'ability-check', extraMeta,
    reliableTalent: proficient && hasReliableTalent(actor.items || []) });
}

/**
 * Rolls 1d20 + parts/bonus, with advantage/disadvantage dialog and optional DC.
 * Handout 36 (extraMeta / targets) & Handout 37 (roll dialog + situational bonus).
 */
const FRIGHTENED_CHECK_LABEL = /^(Ability Check|Skill Check|Tool Check):/;

/**
 * SRD "Frightened": Disadvantage on ability checks and attack rolls while the source of fear is in
 * line of sight. Asked per roll, and only when the rolling actor has the Frightened condition.
 * Returns the adjusted advantage mode, or null when the question was cancelled.
 */
async function applyFrightenedToRoll(actor, label, extraMeta, advantage) {
  const isCheckOrAttack = extraMeta?.isAttack === true || extraMeta?.srd5eGrappleEscape === true
    || FRIGHTENED_CHECK_LABEL.test(String(label || ''));
  if (!isCheckOrAttack || !actor?.id) return advantage;
  const conditions = await getActorConditions(actor.id);
  if (!conditions.includes('frightened')) return advantage;
  const inLineOfSight = await askAttackerYesNo(
    attackRuleText('FrightenedTitle', 'Frightened'),
    attackRuleText('FrightenedSourceInSight', 'Is the source of fear in line of sight? Yes: Disadvantage on this check or attack.'),
  );
  if (inLineOfSight === null) return null;
  if (!frightenedAppliesToRoll(conditions, inLineOfSight)) return advantage;
  return resolveAdvantageSources(advantage === 1 ? 1 : 0, (advantage === -1 ? 1 : 0) + 1);
}

/**
 * Charmer ids recorded on the actor's cast (`systemData.srd5eCharmerIds`); empty when none are recorded.
 * The cast is matched by actorId (linked) or by cast id (unlinked, where the actor id is the cast id).
 */
async function getCharmerIds(actorId) {
  const worldId = window.Loom?.world?.id;
  if (!actorId || !worldId) return [];
  const list = await window.Loom.api.get(`/cast?worldId=${worldId}`);
  const cast = (Array.isArray(list) ? list : []).find((entry) => (entry.actorId === actorId || String(entry.id) === String(actorId))
    && Array.isArray(entry.systemData?.srd5eCharmerIds));
  return (cast?.systemData?.srd5eCharmerIds || []).map(String).filter(Boolean);
}

/** Charmed casts already prompted for a charmer this session; cleared when the Charmed marker ends. */
const charmerPromptedCastIds = new Set();

/**
 * Charmed has no source on the marker itself, so the GM picks the charmer from the scene's tokens.
 * Returns the chosen token/cast id, or null when cancelled or no other token is on the scene.
 */
async function pickCharmerFromScene(charmedCastId) {
  const options = [];
  for (const [id, data] of (window.Loom?.canvas?.active?.tokenData?.entries?.() || [])) {
    if (String(id) === String(charmedCastId)) continue;
    options.push([String(id), data?.name || data?.actorId || String(id)]);
  }
  if (options.length === 0) {
    window.Loom?.showToast?.(attackRuleText('CharmerNoScene', 'No other tokens on this scene to pick as the charmer.'), 'warning');
    return null;
  }
  return grappleSelect(
    attackRuleText('CharmerPickTitle', 'Who charmed this creature?'),
    options,
    attackRuleText('CharmerPickConfirm', 'Set charmer'),
    'Combat',
  );
}

/**
 * cast.updated handler (GM client only, since the socket relays to every client). When a cast gains
 * Charmed and no charmer is recorded yet, asks the GM for the charmer and stores it in srd5eCharmerIds.
 */
async function promptCharmerForCast(castPayload) {
  const cast = castPayload?.data || castPayload;
  const castId = cast?.id != null ? String(cast.id) : '';
  if (!castId || !window.Loom?.user?.isGM) return false;
  const markers = Array.isArray(cast.statusMarkers) ? cast.statusMarkers : [];
  if (!markers.includes('charmed')) {
    charmerPromptedCastIds.delete(castId);
    return false;
  }
  if (charmerPromptedCastIds.has(castId)) return false;
  if (Array.isArray(cast.systemData?.srd5eCharmerIds) && cast.systemData.srd5eCharmerIds.length > 0) return false;
  charmerPromptedCastIds.add(castId);
  try {
    const charmerId = await pickCharmerFromScene(castId);
    if (!charmerId) return false;
    // Store the chosen token's cast id and, when it has one, its actorId, so either identity matches.
    const charmerCast = await window.Loom.api.get(`/cast/${encodeURIComponent(charmerId)}`).catch(() => null);
    const charmerIds = [...new Set([String(charmerId), String(charmerCast?.actorId || '')].filter(Boolean))];
    const fresh = await window.Loom.api.get(`/cast/${castId}`);
    if (!fresh) return false;
    await window.Loom.api.put(`/cast/${castId}`, {
      systemData: { ...(fresh.systemData || {}), srd5eCharmerIds: charmerIds },
    });
    return true;
  } catch (e) {
    console.error('[srd5e] could not record the Charmed charmer:', e);
    return false;
  }
}

// Registered once the socket exists, so the Charmed prompt runs without touching srd5e.mjs.
// If Loom.socket is not ready at module load, poll until it appears, then register exactly once.
let charmerSocketRegistered = false;
function registerCharmerSocketListener() {
  if (charmerSocketRegistered) return true;
  const socket = window.Loom?.socket;
  if (typeof socket?.on !== 'function') return false;
  socket.on('cast.updated', (cast) => { void promptCharmerForCast(cast); });
  charmerSocketRegistered = true;
  return true;
}
if (!registerCharmerSocketListener()) {
  const charmerSocketTimer = setInterval(() => {
    if (registerCharmerSocketListener()) clearInterval(charmerSocketTimer);
  }, 250);
}

/**
 * SRD "Charmed": a Charmed creature can't attack its charmer. True means the attack must stop. The GM
 * may proceed (charmerTargetBlocked gmOverride); a player is stopped with a warning toast.
 */
async function charmerBlocksAttack(actor, conditions, targets) {
  if (!conditions.includes('charmed') || !Array.isArray(targets) || targets.length === 0) return false;
  const gmOverride = window.Loom?.user?.isGM === true;
  const charmerIds = await getCharmerIds(actor.id);
  const blocked = targets.some((target) => charmerTargetBlocked(conditions, charmerIds, target.actorId, gmOverride)
    || charmerTargetBlocked(conditions, charmerIds, target.castId, gmOverride));
  if (!blocked) return false;
  window.Loom?.showToast?.(localizeCombat('CharmerTargetBlocked'), 'warning');
  return true;
}

function abilityModifierOf(systemData, key) {
  const ability = systemData?.abilities?.[key] || {};
  return Number.isFinite(Number(ability.modifier ?? NaN)) ? Number(ability.modifier) : Math.floor(((Number(ability.value) || 10) - 10) / 2);
}

/** Character data with derived values; records read from the API do not carry proficiency or item bonuses. */
async function preparedCharacterData(actor) {
  const { prepCharacter } = await import('./prepare-data.mjs');
  const systemData = structuredClone(actor?.systemData || {});
  prepCharacter(systemData, actor?.items || []);
  return systemData;
}

async function classSaveDC(actor, ability) {
  const systemData = await preparedCharacterData(actor);
  return 8 + abilityModifierOf(systemData, ability) + (Number(systemData.attributes?.prof?.value) || 0);
}

/** Best Aura of Protection covering this character: its own, or a Paladin character's token in range on the same stage. */
async function auraOfProtectionBonus(actorId) {
  if (!actorId) return 0;
  const { api, world } = window.Loom;
  try {
    const self = await api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`).catch(() => null);
    // shortcut: tokens carry no friend/foe field, so only player characters share auras; add NPC allies when Loom exposes it.
    if (self?.type !== 'character') return 0;
    const casts = world?.id ? await api.get(`/cast?worldId=${encodeURIComponent(world.id)}`) : [];
    const linked = (Array.isArray(casts) ? casts : []).filter((cast) => cast.actorId);
    const auraOf = async (actor, markers) => auraOfProtection(actor.items || [], abilityModifierOf(await preparedCharacterData(actor), 'cha'),
      (Number(actor.systemData?.resources?.health?.value) || 0) <= 0
      || hasIncapacitatingCondition([...(markers || []), ...(actor.systemData?.conditions || [])]));
    const ownCasts = linked.filter((cast) => String(cast.actorId) === String(actorId));
    let best = (await auraOf(self, ownCasts.flatMap((cast) => cast.statusMarkers || [])))?.bonus || 0;
    const stages = new Map();
    for (const own of ownCasts) {
      for (const other of linked) {
        if (String(other.actorId) === String(actorId) || String(other.stageId) !== String(own.stageId)) continue;
        if (!stages.has(own.stageId)) stages.set(own.stageId, await api.get(`/stages/${encodeURIComponent(own.stageId)}`).catch(() => null));
        const distance = tokenDistanceFeet(own, other, stages.get(own.stageId));
        if (distance === null || distance > 30) continue;
        const actor = await api.get(`/actors/${encodeURIComponent(other.actorId)}?populate=true`).catch(() => null);
        const aura = actor?.type === 'character' ? await auraOf(actor, other.statusMarkers) : null;
        if (aura && distance <= aura.rangeFeet) best = Math.max(best, aura.bonus);
      }
    }
    return best;
  } catch (error) {
    console.error('[srd5e] Aura of Protection could not be checked; the save rolls without it:', error);
    return 0;
  }
}

export async function srd5eRoll({ label, parts = [], bonus = 0, actor, advantage: baseAdvantage = 0, initiative = false, dc = null, forcePublic = false, testType = null, reliableTalent = false, extraMeta = {} }) {
  const advantage = await applyFrightenedToRoll(actor, label, extraMeta, baseAdvantage);
  if (advantage === null) return null; // Frightened question cancelled
  const effectiveParts = parts.length > 0 ? parts.map((part) => ({ ...part })) : (bonus !== 0 ? [{ label: 'Modifier', value: Number(bonus) || 0 }] : []);
  if (testType === 'saving-throw' || extraMeta.srd5eTestType === 'saving-throw' || extraMeta.srd5eConcentrationSave === true) {
    const auraBonus = await auraOfProtectionBonus(actor?.id);
    if (auraBonus) effectiveParts.push({ label: localizeClassFeature('AuraOfProtection'), value: auraBonus });
  }
  const exhaustion = Math.max(0, Math.min(6, Number(actor?.systemData?.resources?.exhaustion) || 0));
  if (exhaustion > 0) effectiveParts.push({ label: 'Exhaustion', value: exhaustionD20Penalty(exhaustion) });
  const prefs = readSheetSettings(actor?.systemData);
  const { showRollDialog } = await import('./roll-dialog.mjs');
  const initiativeConditions = initiative && actor?.id ? await getActorConditions(actor.id) : [];
  const canBeSurprised = !initiative || !feralInstinctPreventsSurprise(actor?.items || [], initiativeConditions);
  // "Roll without the box" (sheet gear tab): normal roll, automatic advantage only, no situational bonus.
  const choice = prefs.rollSkipDialog
    ? { advantage: resolveInitiativeAdvantage(advantage, 0, false), situational: 0, rollMode: prefs.rollMode, surprised: false }
    : await showRollDialog({ title: label, parts: effectiveParts, advantage, initiative, rollMode: prefs.rollMode, canBeSurprised,
      blockAdvantage: extraMeta.isAttack === true && extraMeta.targets?.[0]?.blocksAttackAdvantage === true });
  if (!choice) return null; // cancelado

  if (initiative) {
    await processInitiativeClassFeatures(actor);
  }

  const baseBonus = effectiveParts.reduce((sum, p) => sum + (Number(p.value) || 0), 0);
  const totalBonus = baseBonus + choice.situational;
  // Reliable Talent treats each eligible d20 result below 10 as 10. max() is
  // monotonic, so applying it around the selected advantaged/disadvantaged
  // d20 gives the same result as flooring each die before keep-high/low.
  const die = reliableTalent
    ? (choice.advantage === 1 ? 'max(10,2d20kh1)' : choice.advantage === -1 ? 'max(10,2d20kl1)' : 'max(10,1d20)')
    : (choice.advantage === 1 ? '2d20kh1' : choice.advantage === -1 ? '2d20kl1' : '1d20');
  const formula = totalBonus !== 0 ? `${die} + ${totalBonus}` : die;

  const meta = { label, ...(actor?.id ? { actorId: actor.id } : {}), ...(actor?.name ? { attackerName: actor.name } : {}),
    ...(testType ? { srd5eTestType: testType } : {}), srd5eRollAdvantage: choice.advantage, srd5eCheckBonus: totalBonus, ...extraMeta };
  if (reliableTalent) meta.srd5eReliableTalent = true;
  const stroke = ownedStrokeOfLuck(actor?.items || []);
  if (stroke && strokeOfLuckUses(stroke).value > 0) meta.srd5eStrokeOfLuckAvailable = true;
  if (meta.isAttack === true && meta.srd5eAttackTurn && meta.targets?.length === 1
    && hasStudiedAttacks(actor?.items || [])) {
    meta.srd5eStudiedAttackId = createCombatEffectOperationId('studied-attacks');
  }
  if (testType === 'saving-throw') {
    const fighterLevel = fighterClassLevel(actor?.items || []);
    const indomitable = (actor?.items || []).find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'fighter'
      && classFeatureIdentifier((item.system || item.data || {})) === 'indomitable');
    const uses = indomitable ? syncedFighterFeatureUses(indomitable.system || indomitable.data || {}, fighterLevel) : null;
    if (fighterLevel >= 9 && indomitable && (Number(uses?.value) || 0) > 0) meta.srd5eIndomitableAvailable = true;
  }
  if (testType === 'ability-check') {
    const fighterLevel = fighterClassLevel(actor?.items || []);
    const tacticalMind = (actor?.items || []).some((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'fighter'
      && classFeatureIdentifier((item.system || item.data || {})) === 'tactical-mind');
    const secondWind = (actor?.items || []).find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'fighter'
      && classFeatureIdentifier((item.system || item.data || {})) === 'second-wind');
    const uses = secondWind ? syncedFighterFeatureUses(secondWind.system || secondWind.data || {}, fighterLevel) : null;
    if (fighterLevel >= 2 && tacticalMind && (Number(uses?.value) || 0) > 0) meta.srd5eTacticalMindAvailable = true;
  }
  if (testType === 'saving-throw') {
    const monkLevel = Math.max(0, ...(actor?.items || []).filter((item) => item.type === 'class'
      && (item.system || item.data || {}).classIdentifier === 'monk')
      .map((item) => Number((item.system || item.data || {}).levels) || 0));
    const disciplined = (actor?.items || []).some((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'monk'
      && classFeatureIdentifier((item.system || item.data || {})) === 'disciplined-survivor');
    const focus = (actor?.items || []).find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'monk'
      && classFeatureIdentifier((item.system || item.data || {})) === 'monks-focus');
    const focusUses = focus && monkLevel >= 2 ? syncMonkFocusUses((focus.system || focus.data || {}).uses || {}, monkLevel) : null;
    if (monkLevel >= 14 && disciplined && (Number(focusUses?.value) || 0) > 0) meta.srd5eDisciplinedSurvivorAvailable = true;
  }
  if (actor?.id && (testType || extraMeta.isAttack === true)) {
    const inspiration = await activeBardicInspiration(actor.id);
    if (inspiration) meta.srd5eBardicInspiration = {
      effectId: inspiration.id, die: inspiration.die,
    };
  }
  if (actor?.type === 'character') {
    const available = selfInterventions(actor.items || [], extraMeta.isAttack === true ? 'attack' : testType, selfInterventionUses(actor));
    if (available.length) meta.srd5eSelfInterventions = available;
  }
  if (dc !== null && dc !== undefined) meta.dc = dc;
  if (choice.situational) meta.situational = choice.situational;
  if (choice.surprised) meta.surprised = true;

  const finalFormula = formula;
  window.Loom.dispatchRoll({
    formula: finalFormula,
    actorId: actor?.id,
    mode: forcePublic ? 'public' : choice.rollMode || 'public',
    meta,
  });
  return true;
}

export async function processInitiativeClassFeatures(actor) {
  if (!actor?.id) return;
  await withCombatEffectCastQueue(`initiative:${actor.id}`, async () => {
    await restoreSuperiorInspiration(actor);
    const usedUncannyMetabolism = await offerUncannyMetabolism(actor);
    await restorePerfectFocus(actor, usedUncannyMetabolism);
    const fresh = async () => window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    const owned = await fresh();
    if (owned?.type !== 'character') return;
    const apply = (plan) => window.Loom.api.put(`/items/${encodeURIComponent(plan.itemId)}`, { data: plan.data });
    const plans = initiativeClassRecoveries(owned.items || []);
    const wildShape = plans.find((plan) => plan.type === 'archdruid');
    if (wildShape) {
      await apply(wildShape);
      window.Loom?.showToast?.(localizeClassFeature('ArchdruidWildShapeRecovered'), 'info');
    }
    if (!plans.some((plan) => plan.type === 'persistent-rage')) return;
    const confirmed = await grappleConfirm(localizeClassFeature('PersistentRageRecovery'),
      localizeClassFeature('PersistentRageRecovery'), localizeClassFeature('PersistentRageUse'), 'ClassFeatures');
    if (!confirmed) return;
    const rage = initiativeClassRecoveries((await fresh())?.items || []).find((plan) => plan.type === 'persistent-rage');
    if (rage) {
      await apply(rage);
      window.Loom?.showToast?.(localizeClassFeature('PersistentRageRecovered'), 'info');
    }
  }).catch((error) => console.warn('[srd5e] Could not apply initiative class features:', error));
}

async function restoreSuperiorInspiration(actor) {
  if (!actor?.id) return false;
  try {
    const freshActor = await window.Loom.api.get(`/actors/${actor.id}?populate=true`);
    const bard = freshActor?.items?.find((item) => item.type === 'class'
      && (item.system || item.data || {}).classIdentifier === 'bard');
    const bardLevel = Number((bard?.system || bard?.data || {}).levels) || 0;
    const feature = freshActor?.items?.find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'bard'
      && classFeatureIdentifier((item.system || item.data || {})) === 'superior-inspiration'
      && Number((item.system || item.data || {}).levelGained) === 18);
    const inspiration = freshActor?.items?.find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'bard'
      && (item.system || item.data || {}).identifier === 'bardic-inspiration');
    if (freshActor?.type !== 'character' || bardLevel < 18 || !feature || !inspiration) return false;
    const data = inspiration.system || inspiration.data || {};
    const recovery = resolveSuperiorInspirationRecovery({ bardLevel, hasFeature: true, currentUses: data.uses?.value });
    if (!recovery.eligible || !recovery.restored) return false;
    await window.Loom.api.put(`/items/${inspiration.id}`, { data: { ...data, uses: { ...data.uses, value: recovery.uses } } });
    window.Loom?.showToast?.(localizeClassFeature('SuperiorInspirationRecovered'), 'success');
    return true;
  } catch (error) {
    console.warn('[srd5e] Superior Inspiration could not be reconciled before Initiative:', error);
    window.Loom?.showToast?.(localizeClassFeature('SuperiorInspirationUnavailable'), 'warning');
    return false;
  }
}

const UNCANNY_METABOLISM_LOCKS = new Set();

async function offerUncannyMetabolism(actor) {
  if (!actor?.id || UNCANNY_METABOLISM_LOCKS.has(String(actor.id))) return false;
  UNCANNY_METABOLISM_LOCKS.add(String(actor.id));
  try {
    let freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    const monkLevel = Math.max(0, ...(freshActor?.items || []).filter((entry) => entry.type === 'class'
      && (entry.system || entry.data || {}).classIdentifier === 'monk')
      .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
    const feature = (freshActor?.items || []).find((entry) => entry.type === 'feature'
      && (entry.system || entry.data || {}).classIdentifier === 'monk'
      && classFeatureIdentifier((entry.system || entry.data || {})) === 'uncanny-metabolism');
    const focus = (freshActor?.items || []).find((entry) => entry.type === 'feature'
      && (entry.system || entry.data || {}).classIdentifier === 'monk'
      && classFeatureIdentifier((entry.system || entry.data || {})) === 'monks-focus');
    if (freshActor?.type !== 'character' || monkLevel < 2 || !feature || !focus
      || !uncannyMetabolismAvailable(freshActor.items)) return false;
    const featureData = feature.system || feature.data || {};
    if ((Number(featureData.uses?.value) || 0) <= 0) return false;
    const useIt = await LoomDialog.wait({
      window: { title: localizeClassFeature('UncannyMetabolismTitle') },
      content: localizeClassFeature('UncannyMetabolismPrompt'),
      width: 420,
      buttons: [
        { action: 'skip', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => false },
        { action: 'use', label: localizeClassFeature('UseUncannyMetabolism'), variant: 'primary', callback: () => true },
      ],
    });
    if (useIt !== true) return false;
    freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    const freshFeature = (freshActor?.items || []).find((entry) => String(entry.id) === String(feature.id));
    const freshFocus = (freshActor?.items || []).find((entry) => String(entry.id) === String(focus.id));
    const latestFeatureData = freshFeature?.system || freshFeature?.data || {};
    const latestFocusData = freshFocus?.system || freshFocus?.data || {};
    const currentLevel = Math.max(0, ...(freshActor?.items || []).filter((entry) => entry.type === 'class'
      && (entry.system || entry.data || {}).classIdentifier === 'monk')
      .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
    if (!freshFeature || !freshFocus || currentLevel < 2 || (Number(latestFeatureData.uses?.value) || 0) <= 0) return false;
    const focusUses = syncMonkFocusUses(latestFocusData.uses || {}, currentLevel);
    const nextFeature = { ...latestFeatureData, uses: { ...latestFeatureData.uses, value: Number(latestFeatureData.uses.value) - 1 } };
    const nextFocus = { ...latestFocusData, uses: { ...focusUses, value: focusUses.max } };
    await window.Loom.api.put(`/items/${encodeURIComponent(freshFeature.id)}`, { data: nextFeature });
    try {
      await window.Loom.api.put(`/items/${encodeURIComponent(freshFocus.id)}`, { data: nextFocus });
    } catch (error) {
      await window.Loom.api.put(`/items/${encodeURIComponent(freshFeature.id)}`, { data: latestFeatureData }).catch(() => {});
      throw error;
    }
    const formula = `1${martialArtsDieAtLevel(currentLevel)} + ${currentLevel}`;
    window.Loom.dispatchRoll({ formula, actorId: actor.id, mode: 'public', meta: {
      label: localizeClassFeature('UncannyMetabolism'), srd5eHeal: { targetActorId: String(actor.id) },
      srd5eUncannyMetabolism: { focusRestored: focusUses.max, monkLevel: currentLevel },
    } });
    await postItemToChat(actor, feature);
    return true;
  } catch (error) {
    console.error('[srd5e] Uncanny Metabolism activation failed:', error);
    window.Loom?.showToast?.(localizeClassFeature('UncannyMetabolismFailed'), 'warning');
    return false;
  } finally {
    UNCANNY_METABOLISM_LOCKS.delete(String(actor.id));
  }
}

async function restorePerfectFocus(actor, usedUncannyMetabolism) {
  if (!actor?.id || usedUncannyMetabolism) return false;
  try {
    const freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    const monkLevel = Math.max(0, ...(freshActor?.items || []).filter((item) => item.type === 'class'
      && (item.system || item.data || {}).classIdentifier === 'monk')
      .map((item) => Number((item.system || item.data || {}).levels) || 0));
    const feature = (freshActor?.items || []).some((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'monk'
      && classFeatureIdentifier((item.system || item.data || {})) === 'perfect-focus');
    const focus = (freshActor?.items || []).find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'monk'
      && classFeatureIdentifier((item.system || item.data || {})) === 'monks-focus');
    if (freshActor?.type !== 'character' || monkLevel < 15 || !focus) return false;
    const data = focus.system || focus.data || {};
    const uses = syncMonkFocusUses(data.uses || {}, monkLevel);
    const recovery = resolvePerfectFocusRecovery({ monkLevel, hasFeature: feature, focusValue: uses.value, maxFocus: uses.max });
    if (!recovery.eligible) return false;
    await window.Loom.api.put(`/items/${encodeURIComponent(focus.id)}`, {
      data: { ...data, uses: { ...uses, value: recovery.value } },
    });
    window.Loom?.showToast?.(localizeClassFeature('PerfectFocusRecovered').replace('{amount}', String(recovery.restored)), 'success');
    return true;
  } catch (error) {
    console.error('[srd5e] Perfect Focus recovery failed:', error);
    return false;
  }
}

export function getHealthPool(sd, actorType) {
  // character: resources.health · npc: resources.health (same shape, already unified)
  return sd.resources?.health || null;
}

/**
 * Rolls a simple additive dice formula ("1d6 + 5", "2d8", "1d4") LOCALLY and
 * returns the resolved total synchronously. `window.Loom.dispatchRoll` never
 * gives the total back to the caller (server-resolved, broadcast later) —
 * fine for a roll that's just displayed, useless when the number is needed
 * immediately (Apply Damage button). `window.Loom.Roll` looked like the
 * obvious fit but turned out to be WOD5E's dice-pool engine (comment in its
 * own source says so) — it silently drops any bare flat modifier term
 * (`new Roll('5').evaluate()` → total 0, confirmed live), which would have
 * quietly produced wrong damage numbers. Hand-rolled instead, scoped to the
 * additive `NdM (+/-) K` shape every SRD5E damage formula actually uses.
 */
export function evaluateDamageFormula(formula, critical = false) {
  const terms = String(formula || '0').replace(/\s+/g, '').match(/[+-]?\d*d?\d+/gi) || [];
  let total = 0;
  for (const term of terms) {
    const sign = term.startsWith('-') ? -1 : 1;
    const body = term.replace(/^[+-]/, '');
    const dieMatch = body.match(/^(\d*)d(\d+)$/i);
    if (dieMatch) {
      // SRD (Combat.md, "Critical Hits"): "Roll all of the attack's damage
      // dice twice" — dobra a CONTAGEM de dados, nunca o modificador fixo
      // (Handout 30). Só o ramo com `d` (dado) é afetado.
      let count = Number(dieMatch[1]) || 1;
      const faces = Number(dieMatch[2]) || 1;
      if (critical) {
        count *= 2;
        for (let i = 0; i < count; i++) total += sign * (Math.floor(Math.random() * faces) + 1);
      } else {
        for (let i = 0; i < count; i++) total += sign * (Math.floor(Math.random() * faces) + 1);
      }
    } else {
      total += sign * (Number(body) || 0);
    }
  }
  return Math.max(0, total);
}

/**
 * Finds the token/cast ID for an actor on the active canvas scene.
 */
export function findTokenIdForActor(actorId) {
  if (!actorId) return null;
  const targets = window.Loom?.user?.targets || [];
  for (const t of targets) {
    if (t?.actorId === actorId) return t.id;
  }
  const cm = window.Loom?.canvas?.active;
  if (cm?.tokenData) {
    for (const [id, data] of cm.tokenData.entries()) {
      if (data?.actorId === actorId) return id;
    }
  }
  return null;
}

/**
 * Displays floating text (damage in red, healing in green) on a token with broadcast.
 */
export function showFloatingDamageOrHeal(targetId, amount, isHeal = false) {
  if (!window.Loom?.canvas?.showFloatingText || !targetId || amount === 0) return;
  const sign = isHeal ? `+${amount}` : `-${amount}`;
  const color = isHeal ? '#2ecc71' : '#e74c3c';
  try {
    window.Loom.canvas.showFloatingText(targetId, sign, color, { broadcast: true });
  } catch (err) {
    console.warn('[srd5e] Failed to display floating text:', err);
  }
}

/**
 * Damage-to-targets, driven by `window.Loom.user.targets` (real, live
 * targeting concept — confirmed via `client/core/apply-to-targets.ts`,
 * which already resolves Cast vs Actor persistence). Not reused directly:
 * that helper does a flat subtraction at a fixed path with no idea about
 * SRD5E's damage-type resistance/immunity/vulnerability — wiring the Apply
 * Damage button straight to it would have silently skipped the exact trait
 * math fixed earlier this session. This duplicates the minimal trait/HP
 * logic from `applyDamage` against a fetched cast/actor record instead of a
 * live sheet's `actor` object, and keeps the same Cast-vs-Actor branch
 * `apply-to-targets.ts` and CLAUDE.md's Rule 6 both require.
 */
/**
 * Owned items for trait lookup in `applyDamageToTargets`. Linked actors
 * keep items on the actor record (`GET /actors/:id/items`); unlinked cast
 * snapshots own none, so they resolve to `[]`. Best-effort: any failure
 * means damage falls back to actor-level traits only, never blocks.
 */
async function getRecordItems(isLinked, cast) {
  if (!isLinked || !cast?.actorId) return [];
  try {
    const items = await window.Loom.api.get(`/actors/${cast.actorId}/items`);
    return Array.isArray(items) ? items : [];
  } catch (e) {
    console.error('[srd5e] getRecordItems failed (actor traits only):', e);
    return [];
  }
}

/**
 * SRD 5.2 "Knocking Out a Creature": a melee attack that would reduce a creature
 * to 0 HP may instead reduce it to 1 HP and give it the Unconscious condition.
 * Only applies when the attacker opted in (`knockOut` + `melee`, set by the
 * unchecked card toggle), the creature was above 0 HP, the damage would have
 * brought it to 0, and the target has a health pool (not a vehicle). Returns the
 * replacement damage result, or null when the normal consequences apply.
 */
function resolveKnockOutDamage({ damageResult, hpBefore, options = {}, actorType }) {
  if (options.knockOut !== true || options.melee !== true) return null;
  if (actorType === 'vehicle') return null;
  if (!(Number(hpBefore) > 0) || damageResult.hpAfter !== 0) return null;
  return {
    ...damageResult,
    health: { ...damageResult.health, value: 1 },
    hpAfter: 1,
    deathState: 'alive',
    deathSaves: { successes: 0, failures: 0 },
  };
}

/** Ask, on the client applying attack damage, whether the defender spends its Reaction (same flow as Slow Fall). */
async function offerDefensiveReaction({ record, castId, items, conditions, amount, types }) {
  const combat = window.Loom?.combat;
  const spent = record.systemData?.resources?.srd5eReactionSpent || null;
  const available = defensiveReactions(items, { attackDamage: true, types,
    incapacitated: hasIncapacitatingCondition(conditions), reactionReady: reactionReady(spent, combat) });
  if (!available.length) return null;
  const labels = { 'uncanny-dodge': 'UncannyDodge', 'deflect-attacks': 'DeflectAttacks' };
  const content = document.createElement('p');
  content.textContent = localizeClassFeature('DefensiveReactionPrompt').replace('{name}', record.name || '').replace('{amount}', String(amount));
  const id = await LoomDialog.wait({
    window: { title: localizeClassFeature('DefensiveReactionTitle') }, content,
    buttons: [
      { action: 'none', label: localizeClassFeature('SlowFallApplyNormally'), variant: 'ghost', callback: () => null },
      ...available.map((option) => ({ action: option, label: localizeClassFeature(labels[option]), variant: 'primary', callback: () => option })),
    ],
  });
  if (!available.includes(id)) return null;
  const reduction = defensiveReductionAmount(id, { amount, d10: 1 + Math.floor(Math.random() * 10),
    dexterityModifier: abilityModifierOf(await preparedCharacterData({ systemData: record.systemData, items }), 'dex'), monkLevel: classLevelOf(items, 'monk') });
  return { id, reduction, label: localizeClassFeature(labels[id]), reactionSpent: spendReaction(spent, combat, record.id, castId) };
}

/** Deflect Attacks reduced the damage to 0: 1 Focus Point sends it to another creature (Dexterity save negates). */
async function offerDeflectRedirect(record, items, damageType, melee) {
  const focus = classFeatureItem(items, 'monk', 'monks-focus');
  if (!focus) return;
  const focusData = focus.system || focus.data || {};
  const uses = syncMonkFocusUses(focusData.uses || {}, classLevelOf(items, 'monk'));
  if (uses.value < 1 || !await grappleConfirm(localizeClassFeature('DeflectAttacks'),
    localizeClassFeature('DeflectRedirectPrompt').replace('{range}', melee ? '5' : '60'), localizeClassFeature('DeflectRedirectUse'), 'ClassFeatures')) return;
  await window.Loom.api.put(`/items/${encodeURIComponent(focus.id)}`, { data: { ...focusData, uses: { ...uses, value: uses.value - 1 } } });
  const sd = await preparedCharacterData({ systemData: record.systemData, items });
  const dc = await classSaveDC({ systemData: record.systemData, items }, 'wis');
  window.Loom.dispatchRoll({
    formula: damageRollFormula(addFlatBonus(`2${martialArtsDieAtLevel(classLevelOf(items, 'monk'))}`, abilityModifierOf(sd, 'dex'))),
    actorId: record.id, mode: 'public',
    meta: { label: localizeClassFeature('DeflectRedirectLabel').replace('{dc}', String(dc)), srd5eDamage: { type: damageType, critical: false } },
  });
}

/**
 * SRD 5.2: each creature in an area makes its own save. Asks who saved, starting from the saves already rolled.
 * Returns the saved token ids, undefined when the card's own checkbox is enough, or null when cancelled.
 */
export async function chooseSavedTargets(source, checked = false) {
  const targets = (window.Loom?.user?.targets || []).map((target) => ({ id: String(target?.id || target), name: target?.name || String(target?.id || target) }));
  const rolled = targets.map((target) => rolledSave(source, target.id));
  if (!targets.length || (targets.length === 1 && (rolled[0] === undefined || rolled[0] === checked))) return undefined;
  const content = document.createElement('div');
  const hint = document.createElement('p');
  hint.textContent = localizeCombat('WhoSavedHint');
  content.append(hint);
  const boxes = targets.map((target, index) => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    Object.assign(box, { type: 'checkbox', checked: rolled[index] ?? checked });
    const note = localizeCombat(rolled[index] === undefined ? 'SaveNotRolled' : rolled[index] ? 'SaveRolledSuccess' : 'SaveRolledFailure');
    label.append(box, ` ${target.name} — ${note}`);
    const row = document.createElement('div');
    row.append(label);
    content.append(row);
    return box;
  });
  const saved = await LoomDialog.wait({
    window: { title: localizeCombat('WhoSavedTitle') }, content,
    buttons: [
      { action: 'cancel', label: coverText('Cancel'), variant: 'ghost', callback: () => null },
      { action: 'apply', label: localizeCombat('WhoSavedApply'), variant: 'primary', callback: () => targets.filter((_, index) => boxes[index].checked).map((target) => target.id) },
    ],
  });
  return Array.isArray(saved) ? saved : null;
}

export async function applyDamageToTargets(amount, type, targetIds, options = {}) {
  const worldId = window.Loom?.world?.id;
  const targets = Array.isArray(targetIds)
    ? targetIds.map((id) => ({ id: String(id) }))
    : window.Loom?.user?.targets || [];
  if (!worldId || !targets.length || amount <= 0) return [];

  const results = [];
  for (const t of targets) {
    // `user.targets` (main.ts:166) returns full cast OBJECTS filtered from
    // the live `gameContext.cast` collection, not bare id strings — confirmed
    // live while testing (a plain-string assumption would have called
    // `/cast/[object Object]`). Re-fetched anyway for a fresh HP value
    // instead of trusting the collection's possibly-stale snapshot.
    const castId = typeof t === 'string' ? t : t?.id;
    if (!castId) continue;
    try {
      const cast = await window.Loom.api.get(`/cast/${castId}`);
      if (!cast) continue;
      const isLinked = cast.isLinked === true;
      const record = isLinked && cast.actorId ? await window.Loom.api.get(`/actors/${cast.actorId}`) : cast;
      if (!record) continue;

      const sd = record.systemData || {};
      const actorType = record.type === 'npc' ? 'npc' : 'character';
      const hp = getHealthPool(sd, actorType);
      if (!hp) continue;

      const targetConditions = [...(cast.statusMarkers || []), ...(isLinked && cast.actorId ? await getActorConditions(cast.actorId) : [])];
      const targetItems = await getRecordItems(isLinked, cast);
      const traits = getTraits(sd, actorType, targetItems, targetConditions) || {};
      let reactionAvailable = false;
      if (options.fallingDamage === true && hasSlowFall(targetItems)
        && !targetConditions.some((condition) => String(typeof condition === 'string' ? condition : condition?.id || condition?.identifier || condition?.name || '').toLowerCase() === 'incapacitated')) {
        const monkLevel = slowFallMonkLevel(targetItems);
        const content = document.createElement('p');
        content.textContent = localizeClassFeature('SlowFallReactionPrompt')
          .replace('{reduction}', String(5 * monkLevel));
        reactionAvailable = await LoomDialog.wait({
          window: { title: localizeClassFeature('SlowFallTitle') }, content,
          buttons: [
            { action: 'normal', label: localizeClassFeature('SlowFallApplyNormally'), variant: 'ghost', callback: () => false },
            { action: 'use', label: localizeClassFeature('SlowFallUseReaction'), variant: 'primary', callback: () => true },
          ],
        }) === true;
      }
      const slowFall = resolveSlowFallDamage({ amount, monkLevel: slowFallMonkLevel(targetItems),
        hasFeature: hasSlowFall(targetItems), fallingDamage: options.fallingDamage === true,
        reactionAvailable, conditions: targetConditions });
      const saved = options.savedTargetIds ? options.savedTargetIds.includes(String(castId)) : options.halfOnSave === true;
      const halved = saved && !options.saveNegates;
      let incomingDamage = slowFall.amount;
      let incomingComponents = options.components;
      if (saved && options.saveNegates === 'extra' && incomingComponents?.length) {
        incomingComponents = incomingComponents.slice(0, 1);
        incomingDamage = Number(incomingComponents[0].amount) || 0;
      }
      const reaction = options.attackDamage === true ? await offerDefensiveReaction({
        record, castId, items: targetItems, conditions: targetConditions, amount: incomingDamage,
        types: incomingComponents?.length ? incomingComponents.map((component) => component.type) : [type],
      }) : null;
      if (reaction) ({ amount: incomingDamage, components: incomingComponents } = reduceIncomingDamage(incomingDamage, incomingComponents, reaction.reduction));
      const evasion = evasionDamageOutcome({ amount: incomingDamage, hasFeature: hasEvasion(targetItems),
        saveAbility: options.saveAbility, halfOnSuccessfulSave: options.halfOnSuccessfulSave,
        saveSucceeded: saved, conditions: targetConditions });
      const evasionAvoidedAllDamage = evasion.reason === 'evasion-success';
      // Multi-type spell: each component is its own damage instance (own type, threshold, traits).
      const componentOutcome = evasionAvoidedAllDamage ? { amount: 0, label: 'Evasion' }
        : saved && options.saveNegates === 'all' ? { amount: 0, label: 'Save' }
        : resolveComponentDamageOutcome(incomingComponents, traits, sd.attributes?.damageThreshold,
          evasion.applies || halved);
      let traitLabel;
      let finalAmount;
      if (componentOutcome) {
        finalAmount = componentOutcome.amount;
        traitLabel = componentOutcome.label;
      } else {
        // SRD 5.2 "Half Damage": a target that succeeds on the save takes half the damage (round down).
        // It is an adjustment, so it applies before the threshold and Resistance/Vulnerability.
        const dealtAmount = evasion.applies ? evasion.amount : halved ? Math.floor(Number(incomingDamage) / 2) : incomingDamage;
        // SRD 5.2: the damage threshold is checked on the incoming instance, before Resistance/Vulnerability.
        const thresholdResult = applyDamageThreshold(dealtAmount, sd.attributes?.damageThreshold);
        const traitResult = thresholdResult.blocked ? { amount: 0, label: '' } : applyDamageTraits(thresholdResult.amount, traits, type);
        traitLabel = thresholdResult.blocked ? `below damage threshold (${thresholdResult.threshold})` : traitResult.label;
        finalAmount = traitResult.amount;
      }
      if (reaction) traitLabel = [traitLabel, `${reaction.label} -${reaction.reduction}`].filter(Boolean).join(', ');
      // Mesma regra da Parte A (SRD Combat.md, "Temporary Hit Points") — essa
      // função duplica o cálculo de `applyDamage`, então duplica o fix também.
      const normalDamageResult = resolveDamageConsequences({
        health: hp,
        finalDamage: finalAmount,
        deathState: sd.resources?.deathState,
        deathSaves: sd.resources?.deathSaves,
        critical: options.critical === true,
      });
      const knockOutResult = resolveKnockOutDamage({ damageResult: normalDamageResult, hpBefore: hp.value, options, actorType: record.type });
      let damageResult = knockOutResult || normalDamageResult;
      if (!knockOutResult && actorType === 'character' && canCurrentUserManageActor(record)) {
        const rage = targetItems.find((entry) => entry.type === 'feature'
          && (entry.system || entry.data || {}).classIdentifier === 'barbarian'
          && classFeatureIdentifier(entry.system || entry.data || {}) === 'rage');
        const relentless = targetItems.find((entry) => entry.type === 'feature'
          && (entry.system || entry.data || {}).classIdentifier === 'barbarian'
          && classFeatureIdentifier(entry.system || entry.data || {}) === 'relentless-rage');
        const barbarianLevel = Math.max(0, ...targetItems.filter((entry) => entry.type === 'class'
          && (entry.system || entry.data || {}).classIdentifier === 'barbarian')
          .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
        if (rage && relentless && barbarianLevel > 0 && (rage.system || rage.data || {}).rageActive === true
          && relentlessRageEligible({ hasFeature: true, raging: true, hpBefore: hp.value,
            hpAfter: normalDamageResult.hpAfter, deathState: normalDamageResult.deathState })) {
          const featureData = relentless.system || relentless.data || {};
          const dc = relentlessRageDC(featureData.relentlessRageDC);
          const prompt = document.createElement('p');
          prompt.textContent = localizeClassFeature('RelentlessRagePrompt').replace('{dc}', String(dc));
          const useFeature = await LoomDialog.wait({
            window: { title: localizeClassFeature('RelentlessRageTitle') }, content: prompt,
            buttons: [
              { action: 'decline', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => false },
              { action: 'use', label: localizeClassFeature('RelentlessRageUse'), variant: 'primary', callback: () => true },
            ],
          });
          if (useFeature === true) {
            const saveRoll = await rollRelentlessRageSave(record, dc);
            const saveOutcome = saveRoll ? resolveD20TestOutcome(saveRoll) : null;
            if (saveOutcome) {
              const latestFeature = await window.Loom.api.get(`/items/${encodeURIComponent(relentless.id)}`);
              if (latestFeature) {
                const latestData = latestFeature.system || latestFeature.data || featureData;
                await window.Loom.api.put(`/items/${encodeURIComponent(relentless.id)}`, {
                  data: { ...latestData, relentlessRageDC: nextRelentlessRageDC(latestData.relentlessRageDC) },
                });
              }
              if (saveOutcome.outcome === 'success') {
                const recoveredHp = relentlessRageRecoveryHp(barbarianLevel, hp.max);
                damageResult = { ...normalDamageResult,
                  health: { ...normalDamageResult.health, value: recoveredHp },
                  hpAfter: recoveredHp, deathState: 'alive',
                  deathSaves: { successes: 0, failures: 0 },
                };
              }
            }
          }
        }
      }
      const monsterDeath = resolveMonsterZeroHp({
        actorType: record.type,
        useCharacterDeathSaves: sd.details?.useCharacterDeathSaves === true,
        hpAfter: damageResult.hpAfter,
        deathState: damageResult.deathState,
      });
      const deathSaves = monsterDeath.diedNow ? { successes: 0, failures: 0 } : damageResult.deathSaves;
      const newValue = damageResult.hpAfter;
      const concentration = resolveConcentrationAfterDamage({
        finalDamage: relentlessHunterKeeps(targetItems, spellNameById(targetItems, sd.resources?.concentratingOn)) ? 0 : finalAmount,
        hpAfter: newValue,
        resources: sd.resources,
      });
      const nextResources = {
        ...sd.resources,
        health: damageResult.health,
        deathSaves,
        deathState: monsterDeath.deathState,
        ...(knockOutResult ? { knockedOut: true } : {}),
        ...(reaction?.reactionSpent ? { srd5eReactionSpent: reaction.reactionSpent } : {}),
      };
      if (concentration.clear) {
        nextResources.concentrating = false;
        nextResources.concentratingOn = '';
        nextResources.concentrationId = '';
        nextResources.concentrationSaveAttemptId = '';
        nextResources.concentrationSaveAttemptIds = [];
      }
      let nextSystemData = { ...sd, resources: nextResources };
      const savePath = isLinked && cast.actorId ? `/actors/${cast.actorId}` : `/cast/${castId}`;
      await window.Loom.api.put(savePath, { systemData: nextSystemData });
      nextSystemData = await syncUnconsciousConditionMarkers(
        isLinked && cast.actorId ? cast.actorId : castId,
        nextSystemData,
        null,
        isLinked ? null : cast,
        record.type,
      );
      const ownedTokenIds = nextSystemData.resources?.unconsciousConditionTokenIds || [];
      if (JSON.stringify(ownedTokenIds) !== JSON.stringify(sd.resources?.unconsciousConditionTokenIds || [])) {
        try {
          await window.Loom.api.put(savePath, { systemData: { resources: { unconsciousConditionTokenIds: ownedTokenIds } } });
        } catch (e) {
          console.error('[srd5e] failed to persist Unconscious marker ownership:', e);
        }
      }

      if (concentration.originToRemove) await removeItemEffects({ id: concentration.originToRemove });
      if (concentration.saveDamage !== null) {
        const concentrationActor = {
          id: cast.actorId || castId,
          concentrationRecordType: isLinked && cast.actorId ? 'actor' : 'cast',
          systemData: nextSystemData,
          update: async (update) => {
            const resources = { ...(concentrationActor.systemData.resources || {}) };
            for (const [path, value] of Object.entries(update || {})) {
              const key = path.startsWith('system.resources.') ? path.slice('system.resources.'.length) : path;
              resources[key] = value;
            }
            concentrationActor.systemData = { ...concentrationActor.systemData, resources };
            return window.Loom.api.put(
              isLinked && cast.actorId ? `/actors/${cast.actorId}` : `/cast/${castId}`,
              { systemData: concentrationActor.systemData },
            );
          },
        };
        await rollConcentrationSave(concentrationActor, concentration.saveDamage);
      }

      if (finalAmount > 0) {
        showFloatingDamageOrHeal(castId, finalAmount, false);
      }

      if (reaction?.id === 'deflect-attacks' && incomingDamage === 0) {
        await offerDeflectRedirect(record, targetItems, options.components?.[0]?.type || type, options.melee === true);
      }
      if (finalAmount > 0) await endMarkersOnDamage(castId);

      results.push({ castId: String(castId), name: record.name, finalAmount, traitLabel });
    } catch (e) {
      console.error(`[srd5e] applyDamageToTargets failed for cast ${castId}:`, e);
    }
  }

  if (results.length) {
    const lines = results.map((r) => `${r.name}${r.traitLabel ? ` (${r.traitLabel})` : ''}: -${r.finalAmount} HP`).join('<br>');
    await window.Loom.chat.post({
      content: 'Damage applied',
      flags: { srd5e: { name: 'Damage Applied', description: `<div>${lines}</div>` } },
    });
  }
  return results;
}

export function getTraits(sd, actorType, items = [], conditions = []) {
  // character: traits.{di,dr,dv} · npc: details.traits.{di,dr,dv}
  const base = actorType === 'npc' ? sd.details?.traits : sd.traits;
  const itemTraits = getItemTraits(items);
  const rageResistances = rageResistanceTypes(items);
  const superiorDefenseResistances = superiorDefenseActive(sd.srd5eSuperiorDefense, conditions)
    ? SUPERIOR_DEFENSE_RESISTANCES : [];
  const petrified = conditions.includes('petrified') ? ['all'] : []; // SRD 5.2: Resistance to all damage
  if (!itemTraits && !rageResistances.length && !superiorDefenseResistances.length && !petrified.length) return base;
  // Union actor-level traits with item-granted ones (resistance rings,
  // racial traits, class features...). Engine buffs are numeric-only
  // (effects.ts `add` does base + Number), so arrays can't ride a buff —
  // they resolve here, at damage time, instead.
  const out = {};
  for (const cat of ['di', 'dr', 'dv', 'ci']) {
    const merged = [...(base?.[cat] || []), ...(itemTraits?.[cat] || []), ...(cat === 'dr' ? [...rageResistances, ...superiorDefenseResistances, ...petrified] : [])];
    if (merged.length) out[cat] = [...new Set(merged.map((v) => String(v)))];
  }
  return out;
}

/** Toggles Barbarian Rage; its turn-based end conditions remain player-managed. */
function parseCastRange(idata) {
  const raw = idata?.range?.value ?? idata?.range;
  const val = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.match(/[\d.]+/)?.[0]) : NaN;
  return Number.isFinite(val) && val > 0 ? val : undefined;
}

export async function toggleRage(actor, item) {
  if (!actor || !item?.id) return false;
  const data = item.system || item.data || {};
  if (item.type !== 'feature' || data.classIdentifier !== 'barbarian' || classFeatureIdentifier(data) !== 'rage') return false;
  if (data.rageActive) {
    await window.Loom.api.put(`/items/${item.id}`, { data: { ...data, rageActive: false, rageTurnState: null } });
    await postItemToChat(actor, item);
    return true;
  }
  if (!canEnterRage(actor.items)) {
    window.Loom?.showToast?.(localizeClassFeature('RageCannotActivateHeavyArmor'), 'warning');
    return false;
  }
  const uses = data.uses || {};
  const value = Number(uses.value) || 0;
  if (value <= 0) {
    window.Loom?.showToast?.(localizeClassFeature('NoRageUsesRemaining'), 'warning');
    return false;
  }
  const rageTurnState = await createRageCombatStateForActor(actor);
  await window.Loom.api.put(`/items/${item.id}`, { data: { ...data, uses: { ...uses, value: value - 1 }, rageActive: true, rageTurnState } });
  const concentration = resolveConcentrationEnd(actor.systemData?.resources || {});
  if (concentration.ended) {
    if (concentration.originToRemove) await removeItemEffects({ id: concentration.originToRemove });
    await actor.update({
      'system.resources.concentrating': concentration.patch.concentrating,
      'system.resources.concentratingOn': concentration.patch.concentratingOn,
        'system.resources.concentrationId': concentration.patch.concentrationId,
        'system.resources.concentrationSaveAttemptId': concentration.patch.concentrationSaveAttemptId,
        'system.resources.concentrationSaveAttemptIds': concentration.patch.concentrationSaveAttemptIds,
    });
  }
  await postItemToChat(actor, { ...item, system: { ...data, uses: { ...uses, value: value - 1 }, rageActive: true, rageTurnState } });
  window.Loom?.itemUsed?.(actor.id, item.id);
  return true;
}

async function createRageCombatStateForActor(actor) {
  const combat = window.Loom?.combat;
  const combatant = combat?.combatants?.[Number(combat?.currentTurn)];
  if (!actor?.id || !combatant?.id) return null;
  try {
    const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(combatant.id)}`);
    if (cast?.actorId !== actor.id) return null;
    const barbarianLevel = Math.max(0, ...(actor.items || []).filter((entry) => entry.type === 'class'
      && (entry.system || entry.data || {}).classIdentifier === 'barbarian')
      .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
    return createRageCombatState(combat, combatant.id, barbarianLevel >= 15);
  } catch {
    return null;
  }
}

/** End an active Rage after an equipped Heavy armor update (SRD early-end condition). */
export async function endRageForHeavyArmor(item) {
  if (!heavyArmorRageEndTriggered(item) || !item.actorId) return false;
  return endActiveRage(item.actorId);
}

/** End active Rage when any token for its actor receives an incapacitating condition. */
export async function endRageForIncapacitatedCast(castPayload) {
  const cast = castPayload?.data || castPayload;
  if (!cast?.actorId || !incapacitatedRageEndTriggered(cast)) return false;
  try {
    const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(cast.actorId)}?populate=true`);
    const barbarianLevel = Math.max(0, ...(actor?.items || []).filter((entry) => entry.type === 'class'
      && (entry.system || entry.data || {}).classIdentifier === 'barbarian')
      .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
    if (!incapacitatedRageEndTriggered(cast, barbarianLevel >= 15)) return false;
    return endActiveRage(cast.actorId);
  } catch (error) {
    console.error('[srd5e] Could not check Rage after an incapacitating condition update:', error);
    return false;
  }
}

/** End Concentration when an updated linked token gains an incapacitating condition. */
export async function endConcentrationForIncapacitatedCast(castPayload) {
  const cast = castPayload?.data || castPayload;
  // cast.updated is relayed to several world clients. Restrict writes to the
  // GM client so the same transition cannot race through multiple owners.
  if (!window.Loom?.user?.isGM || !cast?.actorId) return false;
  try {
    const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(cast.actorId)}?populate=true`);
    if (!actor?.id || String(actor.id) !== String(cast.actorId)) return false;
    const concentration = resolveConcentrationAfterConditionUpdate(actor.systemData?.resources || {}, cast);
    if (!concentration.triggered || !concentration.ended) return false;
    if (concentration.originToRemove) await removeItemEffects({ id: concentration.originToRemove });
    const systemData = actor.systemData || {};
    await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, {
      systemData: { ...systemData, resources: {
        ...(systemData.resources || {}),
        concentrating: concentration.patch.concentrating,
        concentratingOn: concentration.patch.concentratingOn,
        concentrationId: concentration.patch.concentrationId,
        concentrationSaveAttemptId: concentration.patch.concentrationSaveAttemptId,
        concentrationSaveAttemptIds: concentration.patch.concentrationSaveAttemptIds,
      } },
    });
    return true;
  } catch (error) {
    console.error('[srd5e] Could not end Concentration after an incapacitating condition update:', error);
    return false;
  }
}

async function endActiveRage(actorId) {
  try {
    const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    const rage = (actor?.items || []).find((entry) => {
      const data = entry.system || entry.data || {};
      return entry.type === 'feature' && data.classIdentifier === 'barbarian'
        && classFeatureIdentifier(data) === 'rage' && data.rageActive === true;
    });
    if (!rage) return false;
    const data = rage.system || rage.data || {};
    await window.Loom.api.put(`/items/${encodeURIComponent(rage.id)}`, { data: { ...data, rageActive: false, rageTurnState: null } });
    return true;
  } catch (error) {
    console.error('[srd5e] Could not end active Rage after a required early-end condition:', error);
    return false;
  }
}

/** Apply turn-bound Rage expiration from the SDK's authoritative combatTurn event. */
export async function processRageCombatTurn(combat) {
  if (!window.Loom?.user?.isGM || !combat?.id || !Array.isArray(combat.combatants) || !combat.combatants.length) return;
  const currentIndex = Number(combat.currentTurn);
  if (!Number.isInteger(currentIndex) || currentIndex < 0 || currentIndex >= combat.combatants.length) return;
  const previousIndex = (currentIndex - 1 + combat.combatants.length) % combat.combatants.length;
  const castIds = [...new Set([combat.combatants[currentIndex]?.id, combat.combatants[previousIndex]?.id].filter(Boolean).map(String))];
  const actorIds = new Set();
  for (const castId of castIds) {
    try {
      const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(castId)}`);
      if (cast?.actorId) actorIds.add(String(cast.actorId));
    } catch (error) {
      console.error('[srd5e] Could not resolve combatant while updating Rage duration:', error);
    }
  }
  for (const actorId of actorIds) {
    try {
      const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
      const rage = (actor?.items || []).find((entry) => {
        const data = entry.system || entry.data || {};
        return entry.type === 'feature' && data.classIdentifier === 'barbarian'
          && classFeatureIdentifier(data) === 'rage' && data.rageActive === true
          && data.rageTurnState?.combatId === String(combat.id);
      });
      if (!rage) continue;
      const data = rage.system || rage.data || {};
      const transition = resolveRageCombatTurn(data.rageTurnState, combat);
      if (transition.action === 'ignore') continue;
      await window.Loom.api.put(`/items/${encodeURIComponent(rage.id)}`, {
        data: { ...data, rageActive: transition.action !== 'end', rageTurnState: transition.state },
      });
    } catch (error) {
      console.error('[srd5e] Could not update Rage duration for combat turn:', error);
    }
  }
}

const SELF_RESTORATION_LOCKS = new Set();

/** Self-Restoration removes one chosen condition at the end of the Monk's turn. */
export async function processMonkSelfRestorationTurn(combat) {
  if (!window.Loom?.user?.isGM || !combat?.id || !Array.isArray(combat.combatants) || !combat.combatants.length) return false;
  const currentIndex = Number(combat.currentTurn);
  if (!Number.isInteger(currentIndex) || currentIndex < 0 || currentIndex >= combat.combatants.length) return false;
  const previous = combat.combatants[(currentIndex - 1 + combat.combatants.length) % combat.combatants.length];
  if (!previous?.id) return false;
  try {
    const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(previous.id)}`);
    if (!cast?.actorId) return false;
    const actorId = String(cast.actorId);
    const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    const monkLevel = Math.max(0, ...(actor?.items || []).filter((item) => item.type === 'class'
      && (item.system || item.data || {}).classIdentifier === 'monk')
      .map((item) => Number((item.system || item.data || {}).levels) || 0));
    const feature = (actor?.items || []).some((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'monk'
      && classFeatureIdentifier((item.system || item.data || {})) === 'self-restoration');
    if (actor?.type !== 'character' || monkLevel < 10 || !feature) return false;
    const actorData = actor.systemData || {};
    const turn = { combatId: String(combat.id), round: Number(combat.round), castId: String(previous.id) };
    if (!Number.isInteger(turn.round) || selfRestorationTurnMatches(actorData.srd5eSelfRestorationTurn, turn)) return false;
    const lockKey = `${actorId}:${turn.combatId}:${turn.round}:${turn.castId}`;
    if (SELF_RESTORATION_LOCKS.has(lockKey)) return false;
    SELF_RESTORATION_LOCKS.add(lockKey);
    try {
      const actorConditions = Array.isArray(actorData.conditions) ? actorData.conditions : [];
      const worldId = window.Loom?.world?.id;
      const list = worldId ? await window.Loom.api.get(`/cast?worldId=${encodeURIComponent(worldId)}`) : [cast];
      const actorCasts = (Array.isArray(list) ? list : []).filter((target) => String(target.actorId || '') === actorId);
      const markers = actorCasts.flatMap((target) => Array.isArray(target.statusMarkers) ? target.statusMarkers : []);
      const eligible = selfRestorationConditions([...actorConditions, ...markers]);
      if (!eligible.length) return false;
      let selected = eligible.length === 1 ? eligible[0] : null;
      if (eligible.length > 1) {
        const conditionNames = { charmed: 'Charmed', frightened: 'Frightened', poisoned: 'Poisoned' };
        const selection = await LoomDialog.wait({
          window: { title: localizeClassFeature('SelfRestorationTitle') },
          content: localizeClassFeature('SelfRestorationChoose'),
          buttons: [
            { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => null },
            ...eligible.map((condition) => ({
              action: condition,
              label: window.Loom?.i18n?.localize?.(`SRD5E.Conditions.${conditionNames[condition]}`) || condition,
              variant: 'primary', callback: () => condition,
            })),
          ],
        });
        selected = selectSelfRestorationCondition(eligible, selection);
      }
      if (!selected) return false;
      let changed = false;
      for (const target of actorCasts) {
        const targetMarkers = Array.isArray(target.statusMarkers) ? target.statusMarkers : [];
        if (!targetMarkers.some((marker) => String(marker).toLowerCase() === selected)) continue;
        await window.Loom.api.put(`/cast/${encodeURIComponent(target.id)}`, {
          statusMarkers: targetMarkers.filter((marker) => String(marker).toLowerCase() !== selected),
        });
        changed = true;
      }
      if (changed || actorConditions.some((condition) => String(condition).toLowerCase() === selected)) {
        await window.Loom.api.put(`/actors/${encodeURIComponent(actorId)}`, {
          systemData: { ...actorData,
            conditions: actorConditions.filter((condition) => String(condition).toLowerCase() !== selected),
            srd5eSelfRestorationTurn: turn,
          },
        });
        changed = true;
      }
      return changed;
    } finally {
      SELF_RESTORATION_LOCKS.delete(lockKey);
    }
  } catch (error) {
    console.error('[srd5e] Could not apply Monk Self-Restoration at end of turn:', error);
    return false;
  }
}

/** Fighter Survivor: Heroic Rally heals the active linked Fighter at turn start. */
export async function processFighterSurvivorTurn(combat) {
  if (!window.Loom?.user?.isGM || !combat?.id || !Array.isArray(combat.combatants)) return false;
  const index = Number(combat.currentTurn);
  const combatant = Number.isInteger(index) ? combat.combatants[index] : null;
  if (!combatant?.id) return false;
  try {
    const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(combatant.id)}`);
    if (!cast?.isLinked || !cast.actorId) return false;
    const actorId = String(cast.actorId);
    const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    if (actor?.type !== 'character') return false;
    const items = actor.items || [];
    const fighterLevel = Math.max(0, ...items.filter((item) => item.type === 'class'
      && (item.system || item.data || {}).classIdentifier === 'fighter')
      .map((item) => Number((item.system || item.data || {}).levels) || 0));
    const hasSurvivor = fighterLevel >= 18 && items.some((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'fighter'
      && classFeatureIdentifier(item.system || item.data || {}) === 'survivor');
    const sd = actor.systemData || {};
    const hp = getHealthPool(sd, actor.type);
    const healing = survivorHeroicRallyAmount({ currentHp: hp?.value, maxHp: hp?.effectiveMax ?? hp?.max,
      constitutionModifier: sd.abilities?.con?.modifier, hasSurvivor });
    if (!healing || !hp) return false;
    const nextValue = Math.min(Number(hp.effectiveMax ?? hp.max) || 0, Number(hp.value) + healing);
    if (nextValue <= Number(hp.value)) return false;
    await window.Loom.api.put(`/actors/${encodeURIComponent(actorId)}`, {
      systemData: { resources: { health: { ...hp, value: nextValue } } },
    });
    await window.Loom.chat.post({
      speaker: window.Loom.chat.author({ actor }),
      content: `Heroic Rally: ${nextValue - Number(hp.value)} HP regained`,
      flags: { srd5e: { name: `${actor.name} — Heroic Rally`, amount: nextValue - Number(hp.value),
        description: `<span>Survivor restored ${nextValue - Number(hp.value)} HP at the start of the turn.</span>` } },
    });
    return true;
  } catch (error) {
    console.error('[srd5e] Could not apply Fighter Survivor Heroic Rally:', error);
    return false;
  }
}

/** Stop using turn tracking when combat ends; Rage itself may continue outside combat. */
export async function clearRageCombatTrackingOnEnd(event) {
  const worldId = event?.worldId;
  if (!window.Loom?.user?.isGM || !worldId) return;
  try {
    const actors = await window.Loom.api.get(`/actors?worldId=${encodeURIComponent(worldId)}&populate=true`);
    for (const actor of actors || []) {
      for (const rage of actor.items || []) {
        const data = rage.system || rage.data || {};
        if (rage.type !== 'feature' || data.classIdentifier !== 'barbarian' || classFeatureIdentifier(data) !== 'rage'
          || data.rageActive !== true || !data.rageTurnState) continue;
        await window.Loom.api.put(`/items/${encodeURIComponent(rage.id)}`, { data: { ...data, rageTurnState: null } });
      }
    }
  } catch (error) {
    console.error('[srd5e] Could not clear Rage turn tracking after combat ended:', error);
  }
}

/** Confirm a qualifying attack, forced save, or Bonus Action maintained Rage this turn. */
export async function extendRage(actor, item) {
  if (!actor?.id || !item?.id) return false;
  try {
    const current = await window.Loom.api.get(`/items/${encodeURIComponent(item.id)}`);
    const data = current?.system || current?.data || {};
    const result = resolveRageExtension(data.rageTurnState, window.Loom?.combat);
    if (!data.rageActive || !result.valid) {
      window.Loom?.showToast?.(localizeClassFeature('RageExtensionUnavailable'), 'warning');
      return false;
    }
    await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: { ...data, rageTurnState: result.state } });
    window.Loom?.showToast?.(localizeClassFeature('RageExtended'), 'info');
    return true;
  } catch (error) {
    console.error('[srd5e] Could not extend Rage:', error);
    window.Loom?.showToast?.(localizeClassFeature('RageExtensionUnavailable'), 'warning');
    return false;
  }
}

/** Re-roll a failed save under Fighter Indomitable and add Fighter level. */
export async function useIndomitableSaveReroll(snapshot) {
  const actorId = snapshot?.meta?.actorId;
  const outcome = resolveD20TestOutcome(snapshot);
  const checkBonus = Number(snapshot?.meta?.srd5eCheckBonus);
  const dc = Number(snapshot?.meta?.dc);
  if (!actorId || snapshot?.meta?.srd5eTestType !== 'saving-throw' || snapshot?.meta?.srd5eIndomitableReroll === true
    || outcome?.outcome !== 'failure' || !Number.isFinite(checkBonus) || !Number.isFinite(dc)) return false;
  const freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
  const fighterLevel = fighterClassLevel(freshActor?.items || []);
  const feature = (freshActor?.items || []).find((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'fighter'
    && classFeatureIdentifier((item.system || item.data || {})) === 'indomitable');
  if (freshActor?.type !== 'character' || fighterLevel < 9 || !feature) return false;
  const data = feature.system || feature.data || {};
  const uses = syncedFighterFeatureUses(data, fighterLevel);
  if (!uses || (Number(uses.value) || 0) <= 0) return false;
  const confirmed = await LoomDialog.wait({
    window: { title: localizeClassFeature('IndomitableTitle') },
    content: localizeClassFeature('IndomitablePrompt').replace('{level}', String(fighterLevel)),
    width: 420,
    buttons: [
      { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => false },
      { action: 'use', label: localizeClassFeature('IndomitableUse'), variant: 'primary', callback: () => true },
    ],
  });
  if (confirmed !== true) return false;
  const latest = await window.Loom.api.get(`/items/${encodeURIComponent(feature.id)}`);
  const latestData = latest?.system || latest?.data || {};
  const latestUses = syncedFighterFeatureUses(latestData, fighterLevel);
  if (!latestUses || (Number(latestUses.value) || 0) <= 0) return false;
  const reroll = indomitableRerollPlan(snapshot, fighterLevel, true);
  if (!reroll) return false;
  const nextData = { ...latestData, uses: { ...latestUses, value: Number(latestUses.value) - 1 } };
  await window.Loom.api.put(`/items/${encodeURIComponent(feature.id)}`, { data: nextData });
  try {
    window.Loom.dispatchRoll({ formula: reroll.formula, actorId, mode: snapshot.mode || 'public', meta: {
      label: localizeClassFeature('Indomitable'), srd5eTestType: 'saving-throw',
      srd5eAbilityKey: snapshot.meta.srd5eAbilityKey, srd5eCheckBonus: reroll.bonus + checkBonus,
      srd5eIndomitableReroll: true, dc, ...(snapshot.meta.srd5eSave ? { srd5eSave: snapshot.meta.srd5eSave } : {}), srd5eIndomitableOriginalTotal: Number(snapshot.total),
    } });
    return true;
  } catch (error) {
    await window.Loom.api.put(`/items/${encodeURIComponent(feature.id)}`, { data: { ...latestData, uses: latestUses } }).catch(() => {});
    throw error;
  }
}

const TACTICAL_MIND_LOCKS = new Set();

/** Replace the d20 on a public roll read from the original Loom chat message. */
export async function useStrokeOfLuck(messageId) {
  const snapshot = window.Loom?.messages?.get?.(String(messageId || ''))?.roll;
  const actorId = snapshot?.meta?.actorId;
  const plan = planStrokeOfLuck(snapshot);
  const user = window.Loom?.user;
  if (!plan || !actorId || !(user?.isGM || String(user?.character?.id || '') === String(actorId))) return false;
  return withCombatEffectCastQueue(`stroke-of-luck:${actorId}`, async () => {
    const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    const feature = ownedStrokeOfLuck(actor?.items || []);
    if (!feature?.id) return false;
    const data = feature.system || feature.data || {};
    const uses = strokeOfLuckUses(feature);
    if (!uses.value || data.strokeOfLuckMessageId === messageId) return false;
    await window.Loom.api.put(`/items/${encodeURIComponent(feature.id)}`, { data: {
      ...data, uses: { ...uses, value: 0 }, strokeOfLuckMessageId: messageId,
    } });
    try {
      const { srd5eCombatEffectConsumption, srd5eStudiedAttackId, srd5eStrokeOfLuckAvailable, ...meta } = snapshot.meta;
      await window.Loom.dispatchRoll({ actorId, mode: 'public', formula: String(plan.total), meta: {
        ...meta, label: localizeClassFeature('StrokeOfLuck'), srd5eStrokeOfLuck: { modifier: plan.modifier },
      } });
      return true;
    } catch (error) {
      await window.Loom.api.put(`/items/${encodeURIComponent(feature.id)}`, { data }).catch(() => {});
      throw error;
    }
  });
}

/** Tactical Mind: add 1d10 to a failed ability check; spend Second Wind only
 * when the added roll turns that check into a success. */
export async function useTacticalMind(snapshot) {
  const actorId = snapshot?.meta?.actorId;
  if (!actorId || snapshot?.meta?.srd5eTestType !== 'ability-check'
    || snapshot?.meta?.srd5eTacticalMind === true) return false;
  const lockKey = String(actorId);
  if (TACTICAL_MIND_LOCKS.has(lockKey)) return false;
  TACTICAL_MIND_LOCKS.add(lockKey);
  try {
  let dc = Number(snapshot?.meta?.dc);
  if (!Number.isFinite(dc)) {
    const label = localizeClassFeature('TacticalMindDcPrompt');
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '1';
    input.max = '40';
    input.step = '1';
    input.className = 'srdn-rest-hd-input';
    input.setAttribute('aria-label', label);
    const content = document.createElement('label');
    content.textContent = label;
    content.append(input);
    const selectedDc = await LoomDialog.wait({
      window: { title: localizeClassFeature('TacticalMind') }, content,
      buttons: [
        { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => null },
        { action: 'confirm', label: localizeClassFeature('TacticalMindUse'), variant: 'primary', callback: () => Number(input.value) },
      ],
    });
    dc = Number(selectedDc);
  }
  if (!Number.isFinite(dc) || dc < 1 || dc > 40 || (Number(snapshot.total) || 0) >= dc) return false;
  const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
  const fighterLevel = fighterClassLevel(actor?.items || []);
  const feature = (actor?.items || []).find((entry) => entry.type === 'feature'
    && (entry.system || entry.data || {}).classIdentifier === 'fighter'
    && classFeatureIdentifier((entry.system || entry.data || {})) === 'tactical-mind');
  const secondWind = (actor?.items || []).find((entry) => entry.type === 'feature'
    && (entry.system || entry.data || {}).classIdentifier === 'fighter'
    && classFeatureIdentifier((entry.system || entry.data || {})) === 'second-wind');
  if (actor?.type !== 'character' || fighterLevel < 2 || !feature || !secondWind) return false;
  const confirmed = await LoomDialog.wait({
    window: { title: feature.name }, content: feature.name,
    buttons: [
      { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => false },
      { action: 'use', label: feature.name, variant: 'primary', callback: () => true },
    ],
  });
  if (confirmed !== true) return false;
  const latest = await window.Loom.api.get(`/items/${encodeURIComponent(secondWind.id)}`);
  const data = latest?.system || latest?.data || {};
  const uses = syncedFighterFeatureUses(data, fighterLevel);
  if (!uses || (Number(uses.value) || 0) <= 0) return false;
  const die = evaluateDamageFormula('1d10');
  const total = (Number(snapshot.total) || 0) + die;
  const success = total >= dc;
  if (success) {
    await window.Loom.api.put(`/items/${encodeURIComponent(secondWind.id)}`, {
      data: { ...data, uses: { ...uses, value: Number(uses.value) - 1 } },
    });
  }
  window.Loom.dispatchRoll({ formula: `${die} + ${Number(snapshot.total) || 0}`, actorId,
    mode: snapshot.mode || 'public', meta: {
      label: feature.name, srd5eTestType: 'ability-check', srd5eAbilityKey: snapshot.meta.srd5eAbilityKey,
      dc, srd5eTacticalMind: true, srd5eCheckBonus: total - die,
      srd5eTacticalMindSpent: success,
    } });
  return true;
  } finally {
    TACTICAL_MIND_LOCKS.delete(lockKey);
  }
}

const DISCIPLINED_SURVIVOR_LOCKS = new Set();

/** Re-roll a failed saving throw by spending one Monk Focus Point. */
export async function useDisciplinedSurvivor(snapshot) {
  const actorId = snapshot?.meta?.actorId;
  if (!actorId || snapshot?.meta?.srd5eTestType !== 'saving-throw'
    || snapshot?.meta?.srd5eDisciplinedSurvivorReroll === true) return false;
  const lockKey = String(actorId);
  if (DISCIPLINED_SURVIVOR_LOCKS.has(lockKey)) return false;
  DISCIPLINED_SURVIVOR_LOCKS.add(lockKey);
  try {
    const freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    const monkLevel = Math.max(0, ...(freshActor?.items || []).filter((item) => item.type === 'class'
      && (item.system || item.data || {}).classIdentifier === 'monk')
      .map((item) => Number((item.system || item.data || {}).levels) || 0));
    const feature = (freshActor?.items || []).find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'monk'
      && classFeatureIdentifier((item.system || item.data || {})) === 'disciplined-survivor');
    const focus = (freshActor?.items || []).find((item) => item.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'monk'
      && classFeatureIdentifier((item.system || item.data || {})) === 'monks-focus');
    if (freshActor?.type !== 'character' || monkLevel < 14 || !feature || !focus) return false;
    const data = focus.system || focus.data || {};
    const uses = syncMonkFocusUses(data.uses || {}, monkLevel);
    if ((Number(uses.value) || 0) <= 0) return false;
    let dc = Number(snapshot?.meta?.dc);
    if (!Number.isFinite(dc)) {
      const label = localizeClassFeature('DisciplinedSurvivorDcPrompt');
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '1';
      input.max = '40';
      input.step = '1';
      input.className = 'srdn-rest-hd-input';
      input.setAttribute('aria-label', label);
      const content = document.createElement('label');
      content.textContent = label;
      content.append(input);
      const selectedDc = await LoomDialog.wait({
        window: { title: localizeClassFeature('DisciplinedSurvivor') }, content,
        buttons: [
          { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => null },
          { action: 'confirm', label: localizeClassFeature('DisciplinedSurvivorUse'), variant: 'primary', callback: () => Number(input.value) },
        ],
      });
      dc = Number(selectedDc);
    }
    if (!Number.isFinite(dc) || dc < 1 || dc > 40 || (Number(snapshot.total) || 0) >= dc) return false;
    const confirmed = await LoomDialog.wait({
      window: { title: localizeClassFeature('DisciplinedSurvivor') },
      content: localizeClassFeature('DisciplinedSurvivorPrompt'),
      buttons: [
        { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => false },
        { action: 'use', label: localizeClassFeature('DisciplinedSurvivorUse'), variant: 'primary', callback: () => true },
      ],
    });
    if (confirmed !== true) return false;
    const latest = await window.Loom.api.get(`/items/${encodeURIComponent(focus.id)}`);
    const latestData = latest?.system || latest?.data || {};
    const latestUses = syncMonkFocusUses(latestData.uses || {}, monkLevel);
    if ((Number(latestUses.value) || 0) <= 0) return false;
    const checkBonus = Number(snapshot?.meta?.srd5eCheckBonus);
    if (!Number.isFinite(checkBonus) || !Number.isFinite(dc)) return false;
    const advantage = Number(snapshot.meta.srd5eRollAdvantage) || 0;
    const die = advantage > 0 ? '2d20kh1' : advantage < 0 ? '2d20kl1' : '1d20';
    const nextData = { ...latestData, uses: { ...latestUses, value: Number(latestUses.value) - 1 } };
    await window.Loom.api.put(`/items/${encodeURIComponent(focus.id)}`, { data: nextData });
    try {
      window.Loom.dispatchRoll({ formula: checkBonus !== 0 ? `${die} + ${checkBonus}` : die, actorId,
        mode: snapshot.mode || 'public', meta: {
          label: localizeClassFeature('DisciplinedSurvivor'), srd5eTestType: 'saving-throw',
          srd5eAbilityKey: snapshot.meta.srd5eAbilityKey, srd5eCheckBonus: checkBonus, dc,
          ...(snapshot.meta.srd5eSave ? { srd5eSave: snapshot.meta.srd5eSave } : {}),
          srd5eRollAdvantage: advantage, srd5eDisciplinedSurvivorReroll: true,
        } });
      return true;
    } catch (error) {
      await window.Loom.api.put(`/items/${encodeURIComponent(focus.id)}`, { data: { ...latestData, uses: latestUses } }).catch(() => {});
      throw error;
    }
  } finally {
    DISCIPLINED_SURVIVOR_LOCKS.delete(lockKey);
  }
}

const LAY_ON_HANDS_LOCKS = new Set();
const RESTORING_TOUCH_CONDITIONS = ['blinded', 'charmed', 'deafened', 'frightened', 'paralyzed', 'stunned'];

async function removeLayOnHandsConditions(actorId, castId, conditions) {
  const wanted = new Set(conditions);
  if (actorId) {
    const record = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}`);
    const data = record?.systemData || {};
    const current = Array.isArray(data.conditions) ? data.conditions : [];
    const next = current.filter((condition) => !wanted.has(String(condition).toLowerCase()));
    if (next.length !== current.length) {
      await window.Loom.api.put(`/actors/${encodeURIComponent(actorId)}`, { systemData: { ...data, conditions: next } });
    }
  }
  let casts = [];
  if (actorId && window.Loom?.world?.id) {
    const list = await window.Loom.api.get(`/cast?worldId=${encodeURIComponent(window.Loom.world.id)}`);
    casts = (Array.isArray(list) ? list : []).filter((cast) => String(cast.actorId || '') === String(actorId));
  } else if (castId) {
    const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(castId)}`);
    if (cast) casts = [cast];
  }
  for (const cast of casts) {
    const markers = Array.isArray(cast.statusMarkers) ? cast.statusMarkers : [];
    const next = markers.filter((marker) => !wanted.has(String(marker).toLowerCase()));
    if (next.length !== markers.length) {
      await window.Loom.api.put(`/cast/${encodeURIComponent(cast.id)}`, { statusMarkers: next });
    }
  }
}

/** Paladin Lay on Hands: pool-based healing and condition removal as a Bonus Action. */
export async function useLayOnHands(actor, item) {
  if (!actor?.id || !item?.id) return false;
  const lockKey = `${actor.id}:${item.id}`;
  if (LAY_ON_HANDS_LOCKS.has(lockKey)) return false;
  LAY_ON_HANDS_LOCKS.add(lockKey);
  try {
    const paladinLevel = Math.max(0, ...(actor.items || []).filter((entry) => entry.type === 'class'
      && (entry.system || entry.data || {}).classIdentifier === 'paladin')
      .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
    if (paladinLevel < 1) return false;
    const freshItem = await window.Loom.api.get(`/items/${encodeURIComponent(item.id)}`);
    const data = freshItem?.system || freshItem?.data || item.system || item.data || {};
    const pool = syncLayOnHandsPool(data.uses || {}, paladinLevel);
    const selectedTargets = window.Loom?.user?.targets || [];
    if (selectedTargets.length > 1) {
      window.Loom?.showToast?.(localizeClassFeature('LayOnHandsOneTarget'), 'warning');
      return false;
    }
    const selected = selectedTargets[0];
    const castId = selected ? String(typeof selected === 'string' ? selected : (selected.castId || selected.id || '')) : '';
    const targetCast = castId ? await window.Loom.api.get(`/cast/${encodeURIComponent(castId)}`) : null;
    if (castId && !targetCast) return false;
    const targetActorId = targetCast?.isLinked && targetCast.actorId ? String(targetCast.actorId) : '';
    const conditions = (targetActorId ? await getActorConditions(targetActorId)
      : targetCast ? (targetCast.statusMarkers || []) : await getActorConditions(actor.id)).map((condition) => String(condition).toLowerCase());
    const hasRestoringTouch = paladinLevel >= 14 && (actor.items || []).some((entry) => entry.type === 'feature'
      && (entry.system || entry.data || {}).classIdentifier === 'paladin'
      && classFeatureIdentifier(entry.system || entry.data || {}) === 'restoring-touch');
    const removable = [...(conditions.includes('poisoned') ? ['poisoned'] : []),
      ...(hasRestoringTouch ? RESTORING_TOUCH_CONDITIONS.filter((condition) => conditions.includes(condition)) : [])];
    const healingInput = document.createElement('input');
    healingInput.type = 'number';
    healingInput.min = '0';
    healingInput.max = String(pool.value);
    healingInput.step = '1';
    healingInput.value = '0';
    healingInput.className = 'srdn-rest-hd-input';
    const content = document.createElement('div');
    const healingLabel = document.createElement('label');
    healingLabel.textContent = localizeClassFeature('LayOnHandsHealingAmount');
    healingLabel.append(healingInput);
    content.append(healingLabel);
    const conditionInputs = [];
    for (const condition of removable) {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = condition;
      const conditionLabel = window.Loom?.i18n?.localize?.(`SRD5E.Conditions.${condition[0].toUpperCase()}${condition.slice(1)}`) || condition;
      label.append(checkbox, document.createTextNode(` ${conditionLabel}`));
      content.append(label);
      conditionInputs.push(checkbox);
    }
    const choice = await LoomDialog.wait({
      window: { title: localizeClassFeature('LayOnHands') }, content, width: 380,
      buttons: [
        { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => null },
        { action: 'use', label: localizeClassFeature('LayOnHandsUse'), variant: 'primary', callback: () => ({
          healing: Number(healingInput.value), removeConditions: conditionInputs.filter((input) => input.checked).map((input) => input.value),
        }) },
      ],
    });
    if (!choice) return false;
    const spend = resolveLayOnHandsSpend(pool.value, choice);
    if (!spend.valid || spend.spent <= 0) {
      window.Loom?.showToast?.(localizeClassFeature(spend.reason === 'insufficient-pool' ? 'LayOnHandsInsufficientPool' : 'LayOnHandsChooseEffect'), 'warning');
      return false;
    }
    const nextUses = { ...pool, value: spend.remaining };
    await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: { ...data, uses: nextUses } });
    try {
      if (spend.healing > 0) {
        const results = targetCast
          ? await applyHealToTargets(spend.healing, [castId])
          : await applyHealToTargets(spend.healing, [], { actor });
        if (!results.length) throw new Error('Lay on Hands healing could not be applied to the selected creature.');
      }
      if (spend.removedConditions.length) await removeLayOnHandsConditions(targetActorId || (!targetCast ? String(actor.id) : ''), castId, spend.removedConditions);
      await postItemToChat(actor, item);
      window.Loom?.itemUsed?.(actor.id, item.id);
      return true;
    } catch (error) {
      await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: { ...data, uses: pool } }).catch(() => {});
      throw error;
    }
  } finally {
    LAY_ON_HANDS_LOCKS.delete(lockKey);
  }
}

/**
 * Item-granted damage/condition traits (`bonuses.traits` on the item schema).
 * Only counts when the item is actually "active" on the actor: equipped
 * gear (weapon/armor/magic item with `equipped`), or permanent types whose bonus
 * applies from ownership alone (feature/race/class/subclass/background/
 * feat — same set `syncPermanentBonusEffect` listens to in effects.mjs).
 */
export function getItemTraits(items = []) {
  const out = { di: [], dr: [], dv: [], ci: [] };
  let found = false;
  for (const item of items || []) {
    const idata = item?.system ?? item?.data ?? {};
    const active =
      (['weapon', 'armor', 'item'].includes(item?.type) && !!idata.equipped) ||
      ['feature', 'race', 'class', 'subclass', 'background', 'feat'].includes(item?.type);
    if (!active) continue;
    const subclassResistance = item.type === 'feature' ? permanentResistance(idata) : null;
    if (subclassResistance) {
      out.dr.push(subclassResistance);
      found = true;
    }
    const ancestryResistance = item.type === 'race' ? draconicAncestryDamage(idata) : null;
    if (ancestryResistance) {
      out.dr.push(ancestryResistance);
      found = true;
    }
    for (const cat of ['di', 'dr', 'dv', 'ci']) {
      for (const v of idata?.bonuses?.traits?.[cat] || []) {
        out[cat].push(String(v));
        found = true;
      }
    }
  }
  return found ? out : null;
}

export async function applyHeal(actor, amount, options = {}) {
  if (!actor || amount <= 0) return null;
  const sd = actor.systemData;
  const currentHp = getHealthPool(sd, actor.type);
  if (actor.type === 'npc' && (Number(currentHp?.value) || 0) <= 0 && sd.details?.useCharacterDeathSaves !== true) {
    await normalizeNpcDeathAtZero(actor.id, actor);
    return null;
  }
  if (sd.resources?.deathState === 'dead') return null;
  const hp = getHealthPool(sd, actor.type);
  if (!hp) return null;

  const healing = cappedHealingResult(hp.value, hp.effectiveMax ?? hp.max, amount);
  const { newValue, actualHealing } = healing;
  const healUpdate = { 'system.resources.health.value': newValue, 'system.resources.knockedOut': false };
  let nextResources = { ...(sd.resources || {}), health: { ...hp, value: newValue }, knockedOut: false };
  if (newValue > 0 && (Number(hp.value) || 0) <= 0) {
    healUpdate['system.resources.deathState'] = 'alive';
    healUpdate['system.resources.deathSaves.successes'] = 0;
    healUpdate['system.resources.deathSaves.failures'] = 0;
    nextResources = { ...nextResources, deathState: 'alive', deathSaves: { successes: 0, failures: 0 } };
  }
  await actor.update(healUpdate);
  const nextSystemData = await syncUnconsciousConditionMarkers(actor.id, { ...sd, resources: nextResources }, null, null, actor.type);
  const ownedTokenIds = nextSystemData.resources?.unconsciousConditionTokenIds || [];
  if (JSON.stringify(ownedTokenIds) !== JSON.stringify(sd.resources?.unconsciousConditionTokenIds || [])) {
    try {
      await actor.update({ 'system.resources.unconsciousConditionTokenIds': ownedTokenIds });
    } catch (e) {
      console.error('[srd5e] failed to persist Unconscious marker ownership after healing:', e);
    }
  }

  const tokenId = findTokenIdForActor(actor.id);
  if (tokenId && actualHealing > 0) {
    showFloatingDamageOrHeal(tokenId, actualHealing, true);
  }

  // `flags.<system>.{name,description}` is the shape the chat card actually
  // knows how to render as HTML (`chat-message-card.ts:infoFlags`) — `content`
  // with raw HTML is always escaped for safety (the literal `<div>` tag showed
  // up as text in chat before this was found while testing the sheet).
  const label = options.label || 'Heal';

  return window.Loom.chat.post({
    speaker: window.Loom.chat.author({ actor }),
    content: `${label}: +${actualHealing}`,
    flags: { srd5e: { name: `${actor.name} — ${label}`, isHeal: true, amount: actualHealing, description: `<span style="color:#10b981">+${actualHealing} HP</span>` } },
  });
}

/**
 * SRD "Temporary Hit Points": when you already have Temporary Hit Points and
 * receive more, you decide whether to keep the ones you have or gain the new
 * ones. Returns 'keep', 'gain', or null (cancelled, grant aborted).
 */
export async function applyHealToTargets(amount, targetIds, options = {}) {
  const targets = Array.isArray(targetIds) && targetIds.length
    ? targetIds.map((target) => typeof target === 'string' ? { id: target }
      : { id: String(target?.id || ''), ...(target?.isActor === true ? { isActor: true } : {}) })
    : (window.Loom?.user?.targets?.length ? window.Loom.user.targets : (options.actor ? [{ id: options.actor.id, isActor: true }] : []));
  if (!targets.length || amount <= 0) return [];
  const results = [];
  for (const t of targets) {
    const castId = typeof t === 'string' ? t : t?.id;
    if (!castId) continue;
    try {
      let isLinked = false;
      let record = null;
      let cast = null;
      if (t.isActor) {
        record = await window.Loom.api.get(`/actors/${castId}`);
      } else {
        cast = await window.Loom.api.get(`/cast/${castId}`);
        if (!cast) continue;
        isLinked = cast.isLinked === true;
        record = isLinked && cast.actorId ? await window.Loom.api.get(`/actors/${cast.actorId}`) : cast;
      }
      if (!record) continue;
      const sd = record.systemData || {};
      const hp = getHealthPool(sd, record.type || 'character');
      if (!hp) continue;
      const effectiveMax = Number(hp.effectiveMax ?? hp.max) || 0;
      const resultMax = Number.isFinite(Number(options.maxHp))
        ? Math.min(effectiveMax, Math.max(0, Number(options.maxHp))) : effectiveMax;
      const healingCap = Math.max(0, resultMax - (Number(hp.value) || 0));
      const { newValue, actualHealing } = cappedHealingResult(hp.value, effectiveMax, Math.min(amount, healingCap));
      const healUpdate = { 'system.resources.health.value': newValue, 'system.resources.knockedOut': false };
      let nextResources = { ...(sd.resources || {}), health: { ...hp, value: newValue }, knockedOut: false };
      if (newValue > 0 && (Number(hp.value) || 0) <= 0) {
        healUpdate['system.resources.deathState'] = 'alive';
        healUpdate['system.resources.deathSaves.successes'] = 0;
        healUpdate['system.resources.deathSaves.failures'] = 0;
        nextResources = { ...nextResources, deathState: 'alive', deathSaves: { successes: 0, failures: 0 } };
      }
      const savePath = (isLinked && cast?.actorId) || t.isActor ? `/actors/${cast?.actorId || castId}` : `/cast/${castId}`;
      await window.Loom.api.put(savePath, { systemData: { ...sd, resources: nextResources } });
      await syncUnconsciousConditionMarkers(
        (isLinked && cast?.actorId) || castId,
        { ...sd, resources: nextResources },
        null,
        isLinked || t.isActor ? null : cast,
        record.type,
      );
      if (actualHealing > 0) {
        showFloatingDamageOrHeal(castId, actualHealing, true);
      }
      results.push({ castId, actualHealing, newValue });
    } catch (e) {
      console.error(`[srd5e] applyHealToTargets failed for ${castId}:`, e);
    }
  }
  return results;
}

async function askTempHpChoice(current, incoming) {
  const content = document.createElement('p');
  content.textContent = attackRuleText('TempHpChoose', 'You already have {current} Temporary Hit Points. Keep them or gain the new {incoming}?')
    .replace('{current}', String(current)).replace('{incoming}', String(incoming));
  const answer = await LoomDialog.wait({
    window: { title: attackRuleText('TempHpTitle', 'Temporary Hit Points') }, content,
    buttons: [
      { action: 'cancel', label: attackRuleText('Cancel', 'Cancel'), variant: 'ghost', callback: () => 'cancel' },
      { action: 'gain', label: attackRuleText('TempHpGainNew', 'Gain new ({m})').replace('{m}', String(incoming)), variant: 'ghost', callback: () => 'gain' },
      { action: 'keep', label: attackRuleText('TempHpKeepCurrent', 'Keep current ({n})').replace('{n}', String(current)), variant: 'primary', callback: () => 'keep' },
    ],
  });
  if (answer === 'keep') return 'keep';
  if (answer === 'gain') return 'gain';
  return null;
}

/**
 * Grants temporary hit points. With no current Temporary HP the new amount is
 * applied directly. When the actor already has Temporary HP, the player picks
 * which value to keep (see askTempHpChoice); Cancel aborts the grant.
 */
export async function applyTempHp(actor, amount) {
  if (!actor || amount <= 0) return null;
  const sd = actor.systemData;
  const hp = getHealthPool(sd, actor.type);
  if (!hp) return null;

  const current = hp.temp || 0;
  if (current > 0) {
    const choice = await askTempHpChoice(current, amount);
    if (choice === null) return null;
    if (choice === 'keep') {
      return window.Loom.chat.post({
        speaker: window.Loom.chat.author({ actor }),
        content: `Temporary HP kept: ${current}`,
        flags: { srd5e: { name: `${actor.name} — Temporary HP`, description: `<span>Kept ${current} temp HP — new ${amount} temp HP not gained</span>` } },
      });
    }
  }

  await actor.update({ 'system.resources.health.temp': amount });

  return window.Loom.chat.post({
    speaker: window.Loom.chat.author({ actor }),
    content: `Temporary HP: ${amount}`,
    flags: { srd5e: { name: `${actor.name} — Temporary HP`, amount, description: `<span style="color:#10b981">${amount} Temporary HP</span>` } },
  });
}

export async function applyDamage(actor, amount, type = '', options = {}) {
  if (!actor) return null;
  const sd = actor.systemData;
  const hp = getHealthPool(sd, actor.type);
  if (!hp) return null;

  const traits = getTraits(sd, actor.type, actor.items, await getActorConditions(actor.id)) || {};
  const t = (type || '').toLowerCase();
  // traits.{di,dr,dv} is a flat array on the schema (schema.mjs's
  // getDefaultData, and both sheets' `_traits` context read it the same
  // way) — reading `.value` here (an assumed {value:[...]} shape that
  // nothing else ever used) always fell through to `[]`, so resistance/
  // immunity/vulnerability never applied no matter what a GM set. Found
  // while wiring up the character sheet's trait editor.
  // SRD 5.2: the damage threshold is checked on the incoming instance, before Resistance/Vulnerability.
  const thresholdResult = applyDamageThreshold(amount, sd.attributes?.damageThreshold);
  const traitResult = thresholdResult.blocked ? { amount: 0, label: '' } : applyDamageTraits(thresholdResult.amount, traits, t);
  let traitLabel = thresholdResult.blocked ? `below damage threshold (${thresholdResult.threshold})` : traitResult.label;
  const finalAmount = traitResult.amount;
  // SRD (Combat.md, "Temporary Hit Points"): "the temporary hit points are
  // lost first, and any leftover damage carries over to your normal hit
  // points" — desconta de `temp` até zerar, só o excedente vai pro `value`.
  const normalDamageResult = resolveDamageConsequences({
    health: hp,
    finalDamage: finalAmount,
    deathState: sd.resources?.deathState,
    deathSaves: sd.resources?.deathSaves,
    critical: options.critical === true,
  });
  const knockOutResult = resolveKnockOutDamage({ damageResult: normalDamageResult, hpBefore: hp.value, options, actorType: actor.type });
  const damageResult = knockOutResult || normalDamageResult;
  const monsterDeath = resolveMonsterZeroHp({
    actorType: actor.type,
    useCharacterDeathSaves: sd.details?.useCharacterDeathSaves === true,
    hpAfter: damageResult.hpAfter,
    deathState: damageResult.deathState,
  });
  const deathSaves = monsterDeath.diedNow ? { successes: 0, failures: 0 } : damageResult.deathSaves;
  const newValue = damageResult.hpAfter;
  const nextResources = {
    ...(sd.resources || {}),
    health: damageResult.health,
    deathSaves,
    deathState: monsterDeath.deathState,
    ...(knockOutResult ? { knockedOut: true } : {}),
  };
  const knockedOutUpdate = knockOutResult ? { 'system.resources.knockedOut': true } : {};
  const update = {
    'system.resources.health.value': newValue,
    'system.resources.health.temp': damageResult.health.temp,
    'system.resources.deathSaves.successes': deathSaves.successes,
    'system.resources.deathSaves.failures': deathSaves.failures,
    'system.resources.deathState': monsterDeath.deathState,
    ...knockedOutUpdate,
  };
  const concentration = resolveConcentrationAfterDamage({
    finalDamage: relentlessHunterKeeps(actor.items || [], spellNameById(actor.items || [], sd.resources?.concentratingOn)) ? 0 : finalAmount,
    hpAfter: newValue,
    resources: sd.resources,
  });
  if (concentration.clear) {
    update['system.resources.concentrating'] = false;
    update['system.resources.concentratingOn'] = '';
    update['system.resources.concentrationId'] = '';
    update['system.resources.concentrationSaveAttemptId'] = '';
    update['system.resources.concentrationSaveAttemptIds'] = [];
    if (concentration.originToRemove) await removeItemEffects({ id: concentration.originToRemove });
  }
  await actor.update(update);
  const nextSystemData = await syncUnconsciousConditionMarkers(actor.id, { ...sd, resources: nextResources }, null, null, actor.type);
  const ownedTokenIds = nextSystemData.resources?.unconsciousConditionTokenIds || [];
  if (JSON.stringify(ownedTokenIds) !== JSON.stringify(sd.resources?.unconsciousConditionTokenIds || [])) {
    try {
      await actor.update({ 'system.resources.unconsciousConditionTokenIds': ownedTokenIds });
    } catch (e) {
      console.error('[srd5e] failed to persist Unconscious marker ownership after damage:', e);
    }
  }

  const tokenId = findTokenIdForActor(actor.id);
  if (tokenId && finalAmount > 0) {
    showFloatingDamageOrHeal(tokenId, finalAmount, false);
  }

  const suffix = traitLabel ? ` (${traitLabel})` : '';
  const message = await window.Loom.chat.post({
    speaker: window.Loom.chat.author({ actor }),
    content: `Damage${suffix}: -${finalAmount}`,
    flags: { srd5e: { name: `${actor.name} — Damage${suffix}`, isDamage: true, amount: finalAmount, type, description: `<span style="color:#ef4444">-${finalAmount} HP</span>` } },
  });

  // Same automation as real dnd5e: taking damage while concentrating prompts
  // a CON save (DC = greater of 10 / half the damage) — no manual step needed.
  if (concentration.saveDamage !== null) {
    await rollConcentrationSave(actor, concentration.saveDamage);
  }

  return message;
}

/** Roll the Concentration save on the Loom server; a failed result is resolved from its posted chat card. */
export async function rollConcentrationSave(actor, damage) {
  if (!actor?.id) return null;
  const dc = concentrationSaveDc(damage);
  const resources = actor.systemData?.resources || {};
  const originId = String(resources.concentratingOn || '');
  let concentrationId = String(resources.concentrationId || '');
  const save = actor.systemData?.saves?.con;
  if (dc === null || resources.concentrating !== true || !originId || !save) return null;
  if (!concentrationId) {
    concentrationId = createCombatEffectOperationId('concentration');
  }
  const attemptId = createCombatEffectOperationId('concentration-save');
  const priorAttemptIds = pendingConcentrationSaveAttempts(resources);
  const attemptPatch = addConcentrationSaveAttempt(resources, attemptId);
  const exhaustion = Math.max(0, Math.min(6, Number(actor.systemData?.resources?.exhaustion) || 0));
  const conditions = await getActorConditions(actor.id);
  const saveState = getSaveConditionOutcome('con', conditions, exhaustion, false, { items: actor.items || [] });
  const advantage = combineAdvantageSources(currentAdvantageMode(), saveState.advantage, saveState.disadvantage);
  try {
    await actor.update({
      'system.resources.concentrationId': concentrationId,
      'system.resources.concentrationSaveAttemptId': attemptId,
      'system.resources.concentrationSaveAttemptIds': attemptPatch.concentrationSaveAttemptIds,
    });
    actor.systemData.resources = {
      ...resources, concentrationId, ...attemptPatch,
    };
  } catch (error) {
    console.error('[srd5e] Could not register pending Concentration save:', error);
    return null;
  }
  const saveRoll = await srd5eRoll({
    label: `${window.Loom?.i18n?.localize?.('SRD5E.ConcentrationSave.Title') || 'Concentration save'} (DC ${dc})`,
    parts: [{ label: window.Loom?.i18n?.localize?.('SRD5E.ConcentrationSave.Constitution') || 'Constitution', value: Number(save.total) || 0 }],
    actor, advantage, dc, forcePublic: true,
    extraMeta: {
      srd5eAbilityKey: 'con', srd5eConcentrationSave: true,
      srd5eConcentrationRecordType: actor.concentrationRecordType === 'cast' ? 'cast' : 'actor',
      srd5eConcentrationOriginId: originId, srd5eConcentrationId: concentrationId,
      srd5eConcentrationSaveAttemptId: attemptId,
      srd5eConcentrationDamage: Number(damage),
    },
  });
  if (saveRoll === null) {
    const path = actor.concentrationRecordType === 'cast' ? `/cast/${encodeURIComponent(actor.id)}` : `/actors/${encodeURIComponent(actor.id)}`;
    try {
      const latest = await window.Loom.api.get(path);
      const latestResources = latest?.systemData?.resources || {};
      if (String(latestResources.concentrationId || '') === concentrationId
        && String(latestResources.concentrationSaveAttemptId || '') === attemptId) {
        const remaining = pendingConcentrationSaveAttempts(latestResources).filter((id) => id !== attemptId);
        await window.Loom.api.put(path, { systemData: { resources: {
          concentrationSaveAttemptId: remaining.at(-1) || '', concentrationSaveAttemptIds: remaining,
        } } });
      }
    } catch (error) {
      console.error('[srd5e] Could not clear canceled Concentration save:', error);
    }
    return null;
  }
  return saveRoll === null ? null : { pending: true, dc, originId, concentrationId };
}

/** Clear the exact concentration only after a GM resolves the posted server roll. */
export async function resolveConcentrationSaveMessage(messageId) {
  if (!window.Loom?.user?.isGM) return { resolved: false, reason: 'gm-required' };
  const message = window.Loom?.messages?.get?.(String(messageId || ''));
  const result = resolveConcentrationSaveRoll(message?.roll || message?.getFlag?.('srd5e', 'concentrationSaveRoll'));
  if (!result || result.success) return { resolved: false, reason: 'not-failed-save' };
  const path = result.recordType === 'cast'
    ? `/cast/${encodeURIComponent(result.actorId)}`
    : `/actors/${encodeURIComponent(result.actorId)}?populate=true`;
  const actor = await window.Loom.api.get(path);
  const resources = actor?.systemData?.resources || {};
  if (resources.concentrating !== true
    || String(resources.concentratingOn || '') !== result.originId
    || String(resources.concentrationId || '') !== result.concentrationId
    || !pendingConcentrationSaveAttempts(resources).includes(result.attemptId)) {
    return { resolved: false, reason: 'concentration-changed' };
  }
  await removeItemEffects({ id: result.originId });
  const latest = await window.Loom.api.get(result.recordType === 'cast'
    ? `/cast/${encodeURIComponent(result.actorId)}`
    : `/actors/${encodeURIComponent(result.actorId)}`);
  const latestResources = latest?.systemData?.resources || {};
  if (latestResources.concentrating !== true
    || String(latestResources.concentratingOn || '') !== result.originId
    || String(latestResources.concentrationId || '') !== result.concentrationId
    || !pendingConcentrationSaveAttempts(latestResources).includes(result.attemptId)) {
    return { resolved: false, reason: 'concentration-changed' };
  }
  await window.Loom.api.put(result.recordType === 'cast' ? path : `/actors/${encodeURIComponent(result.actorId)}`, {
    systemData: { resources: { concentrating: false, concentratingOn: '', concentrationId: '', concentrationSaveAttemptId: '', concentrationSaveAttemptIds: [] } },
  });
  return { resolved: true, actorId: result.actorId, originId: result.originId, dc: result.dc, total: result.total };
}

/**
 * Death saving throw (SRD: 1d20 vs DC 10, no bonuses). `dispatchRoll` is
 * fire-and-forget over the websocket — the die is rolled server-side and the
 * client never gets the total back, so it can't drive `deathSaves` counters
 * off it. Rolling locally and dispatching the result as a literal-number
 * formula (a dice engine evaluates a bare integer to itself, no randomness
 * involved) keeps the chat display and the mechanical outcome the same
 * number, without needing a round-trip to the server.
 */
const DEATH_SAVE_DC = 10;

export async function rollDeathSave(actor) {
  if (!actor) return null;
  const sd = actor.systemData;
  if (actor.type === 'npc' && sd.details?.useCharacterDeathSaves !== true) {
    if ((Number(sd.resources?.health?.value) || 0) <= 0) await normalizeNpcDeathAtZero(actor.id, actor);
    return null;
  }
  if (sd.resources?.deathState === 'dead' || sd.resources?.deathState === 'stable') return null;
  const ds = sd.resources?.deathSaves || { successes: 0, failures: 0 };
  const fighterLevel = Math.max(0, ...(actor.items || []).filter((item) => item.type === 'class'
    && (item.system || item.data || {}).classIdentifier === 'fighter')
    .map((item) => Number((item.system || item.data || {}).levels) || 0));
  const hasSurvivor = fighterLevel >= 18 && (actor.items || []).some((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'fighter'
    && classFeatureIdentifier(item.system || item.data || {}) === 'survivor');
  const naturalRoll = hasSurvivor ? Math.max(1 + Math.floor(Math.random() * 20), 1 + Math.floor(Math.random() * 20))
    : 1 + Math.floor(Math.random() * 20);
  const roll = survivorDeathSaveResult(naturalRoll, hasSurvivor).effectiveRoll;
  // SRD 5.2 (Death Saving Throws): a 10 or higher succeeds. Exhaustion reduces
  // D20 Tests (ability checks, attacks, saves), and a Death Saving Throw is not one of them.
  const total = roll + await auraOfProtectionBonus(actor.id);

  let successes = ds.successes || 0;
  let failures = ds.failures || 0;
  let outcome = '';

  if (roll === 20) {
    // Critical success: back to 1 HP, conscious, saves reset.
    successes = 0; failures = 0;
    await actor.update({
      'system.resources.health.value': 1,
      'system.resources.deathSaves.successes': 0,
      'system.resources.deathSaves.failures': 0,
      'system.resources.deathState': 'alive',
    });
    outcome = 'Critical Success — regains 1 HP';
  } else {
    if (roll === 1) failures += 2;
    else if (total >= DEATH_SAVE_DC) successes += 1;
    else failures += 1;
    successes = Math.min(3, successes);
    failures = Math.min(3, failures);
    await actor.update({
      'system.resources.deathSaves.successes': successes,
      'system.resources.deathSaves.failures': failures,
      ...(failures >= 3 ? { 'system.resources.deathState': 'dead' } : successes >= 3 ? { 'system.resources.deathState': 'stable' } : {}),
    });
    if (failures >= 3) outcome = 'Dead';
    else if (successes >= 3) outcome = 'Stabilized';
    else outcome = roll === 1 ? 'Critical Failure (2 failures)' : total >= DEATH_SAVE_DC ? 'Success' : 'Failure';
  }

  const deathState = roll === 20 ? 'alive' : failures >= 3 ? 'dead' : successes >= 3 ? 'stable' : (sd.resources?.deathState || 'alive');
  const nextResources = {
    ...(sd.resources || {}),
    health: { ...(sd.resources?.health || {}), value: roll === 20 ? 1 : Number(sd.resources?.health?.value) || 0 },
    deathSaves: { successes, failures },
    deathState,
  };
  const nextSystemData = await syncUnconsciousConditionMarkers(actor.id, { ...sd, resources: nextResources }, null, null, actor.type);
  const ownedTokenIds = nextSystemData.resources?.unconsciousConditionTokenIds || [];
  if (JSON.stringify(ownedTokenIds) !== JSON.stringify(sd.resources?.unconsciousConditionTokenIds || [])) {
    try {
      await actor.update({ 'system.resources.unconsciousConditionTokenIds': ownedTokenIds });
    } catch (e) {
      console.error('[srd5e] failed to persist Unconscious marker ownership after death save:', e);
    }
  }

  window.Loom.dispatchRoll({
    formula: String(total),
    actorId: actor.id,
    mode: 'public',
    meta: { label: `Death Saving Throw — ${outcome}`, naturalRoll, ...(hasSurvivor ? { srd5eSurvivor: true } : {}) },
  });
  return { roll, naturalRoll, total, successes, failures, outcome };
}

/**
 * Which ability drives a weapon's attack/damage roll — melee uses STR, ranged
 * uses DEX, finesse weapons use whichever modifier is higher (SRD rule).
 */
function weaponAbilityKey(sd, idata, items = []) {
  const abilities = sd.abilities || {};
  if (isMonkWeapon(idata) && martialArtsDie(items)) return unarmedAbilityKey(sd, items);
  const isRanged = idata.rangeType === 'ranged';
  const isFinesse = (idata.properties || []).some((p) => String(p).toLowerCase().includes('finesse'));
  if (isFinesse) {
    return (abilities.dex?.modifier ?? 0) > (abilities.str?.modifier ?? 0) ? 'dex' : 'str';
  }
  return isRanged ? 'dex' : 'str';
}

function unarmedAbilityKey(sd, items = []) {
  return martialArtsDie(items) && (sd.abilities?.dex?.modifier ?? 0) > (sd.abilities?.str?.modifier ?? 0) ? 'dex' : 'str';
}

/** Ask once on the Barbarian's first attack roll of the turn and persist the choice. */
async function resolveRecklessAttackDecision(actor) {
  const turn = activeSpellSlotTurn(window.Loom?.combat);
  if (!actor?.id || !turn?.combatId || !turn?.castId) return false;
  const barbarianLevel = Math.max(0, ...(actor.items || []).filter((entry) => entry.type === 'class'
    && (entry.system || entry.data || {}).classIdentifier === 'barbarian')
    .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
  const feature = (actor.items || []).find((entry) => entry.type === 'feature'
    && (entry.system || entry.data || {}).classIdentifier === 'barbarian'
    && classFeatureIdentifier(entry.system || entry.data || {}) === 'reckless-attack');
  if (barbarianLevel < 2 || !feature) return false;
  const data = feature.system || feature.data || {};
  if (recklessAttackTurnMatches(data.recklessAttackTurn, turn)) return data.recklessAttackTurn.active === true;
  const active = typeof window.confirm === 'function' && window.confirm(localizeClassFeature('RecklessAttackPrompt'));
  const turnIndex = Number(window.Loom?.combat?.currentTurn);
  await window.Loom.api.put(`/items/${encodeURIComponent(feature.id)}`, { data: { ...data,
    recklessAttackTurn: { combatId: turn.combatId, round: turn.round, castId: turn.castId,
      turnIndex: Number.isInteger(turnIndex) ? turnIndex : -1, active: active === true } } });
  return active === true;
}

/**
 * `proficiencies.weapons` holds two kinds of entries: an exact SRD category
 * code (see WEAPON_CATEGORY_CODES in config.mjs — 'simpleM'/'simpleR'/
 * 'martialM'/'martialR', matched against the weapon item's own `weaponType`
 * field) for "proficient with all simple/martial weapons", and plain weapon
 * names (e.g. "Longsword") for named exceptions on top of that. Category
 * match is exact, not substring — a prior heuristic here treated any
 * substring overlap as a match, which silently proficiency-matched unrelated
 * weapons that happened to share a few letters.
 */
function isWeaponProficient(sd, item, idata) {
  const profs = sd.proficiencies?.weapons || [];
  if (!profs.length) return false;
    // A magic weapon has its own name; proficiency comes from the weapon it is made from.
    const name = idata.magicWeapon ? weaponMasteryDefinitionForItem(item)?.name || item.name : item.name;
    return profs.some((entry) => weaponProficiencyMatches(entry, idata, name));
}

const combatEffectWriteQueues = new Map();

async function withCombatEffectCastQueue(castId, operation) {
  const id = String(castId || '');
  if (!id || typeof operation !== 'function') return null;
  const previous = combatEffectWriteQueues.get(id) || Promise.resolve();
  const current = previous.catch(() => {}).then(operation);
  combatEffectWriteQueues.set(id, current);
  try {
    return await current;
  } finally {
    if (combatEffectWriteQueues.get(id) === current) combatEffectWriteQueues.delete(id);
  }
}

function attackSequenceId(actorId, turn) {
  return `${String(actorId)}:${turn.combatId}:${turn.round}:${turn.castId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
}

async function reserveAttackActionRoll(actor, turn, maximum, nickExtraAttack = false) {
  if (!actor?.id || !turn) return null;
  return withCombatEffectCastQueue(actor.id, async () => {
    const fresh = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    if (!fresh) return null;
    const resources = fresh.systemData?.resources || {};
    const current = resources.srd5eAttackAction || null;
    const surgeGranted = sameSpellSlotTurn(resources.srd5eActionSurgeGrantedTurn, turn);
    const surgeSpent = sameSpellSlotTurn(resources.srd5eActionSurgeExtraActionUsed, turn);
    const sameTurn = sameSpellSlotTurn(current?.turn, turn);
    const attacksAllowed = Math.max(
      sameTurn ? (Math.trunc(Number(current.attacksAllowed)) || 0) : 0,
      maximum * (surgeGranted ? 2 : 1) + (nickExtraAttack ? 1 : 0),
    );
    const previousTaken = sameTurn ? Math.max(0, Math.trunc(Number(current.attacksTaken)) || 0) : 0;
    if (previousTaken >= attacksAllowed) return { valid: false, maximum: attacksAllowed };
    const sequenceId = sameTurn && current.sequenceId
      ? String(current.sequenceId) : attackSequenceId(actor.id, turn);
    const attacksTaken = previousTaken + 1;
    const state = { turn, sequenceId, attacksPerAction: maximum, attacksAllowed, attacksTaken };
    await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: {
      srd5eAttackAction: state,
      ...(surgeGranted && !surgeSpent ? { srd5eActionSurgeExtraActionUsed: turn } : {}),
    } } });
    return { valid: true, state, previous: current, surgeSpent: surgeGranted && !surgeSpent };
  });
}

async function actorOwnsActiveAttackTurn(actorId, turn) {
  if (!actorId || !turn?.castId) return false;
  try {
    const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(turn.castId)}`);
    return String(cast?.actorId || cast?.id || '') === String(actorId);
  } catch {
    return false;
  }
}

async function rollbackAttackActionRoll(actorId, reservation) {
  if (!actorId || !reservation?.valid) return;
  await withCombatEffectCastQueue(actorId, async () => {
    const fresh = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}`);
    const current = fresh?.systemData?.resources?.srd5eAttackAction;
    if (current?.sequenceId !== reservation.state.sequenceId
      || Number(current.attacksTaken) !== Number(reservation.state.attacksTaken)) return;
    await window.Loom.api.put(`/actors/${encodeURIComponent(actorId)}`, { systemData: { resources: {
      srd5eAttackAction: reservation.previous,
      ...(reservation.surgeSpent ? { srd5eActionSurgeExtraActionUsed: null } : {}),
    } } });
  }).catch(() => {});
}

async function combatEffectContextForCurrentActor(actorId) {
  const combat = window.Loom?.combat;
  const combatants = Array.isArray(combat?.combatants) ? combat.combatants : [];
  if (!actorId || !combat?.id || !combatants.length) return null;
  const ids = [...new Set(combatants.map((entry) => String(entry?.id || '')).filter(Boolean))];
  const casts = [];
  const activeIndex = Number(combat.currentTurn);
  const activeId = Number.isInteger(activeIndex) && activeIndex >= 0 ? String(combatants[activeIndex]?.id || '') : '';
  const isActorCast = (cast) => cast && (String(cast.actorId || '') === String(actorId)
    || (!cast.actorId && String(cast.id) === String(actorId)));
  if (activeId) {
    try {
      const active = await window.Loom.api.get(`/cast/${encodeURIComponent(activeId)}`);
      if (active) casts.push(active);
      if (!isActorCast(active)) {
        for (const id of ids) {
          if (id === activeId) continue;
          try {
            const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(id)}`);
            if (cast) casts.push(cast);
          } catch (error) {
            console.error(`[srd5e] Could not resolve combat Cast ${id} for temporary effects:`, error);
          }
        }
      }
    } catch (error) {
      console.error('[srd5e] Could not resolve active combat Cast for temporary effects:', error);
      return null;
    }
  } else {
    return null;
  }
  const context = combatEffectContextForActor(combat, casts, actorId);
  if (!context) return null;
  const cast = casts.find((entry) => String(entry.id) === context.sourceCastId);
  return cast ? { combat, cast, context } : null;
}

async function combatAttackEffectState(actorId, targetCastId = '') {
  const source = await combatEffectContextForCurrentActor(actorId);
  if (!source) return { source: null, effects: [] };
  const effects = combatEffectsForAttack(source.cast.systemData?.srd5eCombatEffects, {
    combatId: source.context.combatId,
    sourceCastId: source.context.sourceCastId,
    targetCastId,
  });
  return { source, effects };
}

const processedStudiedAttacks = new Set();

/** Record Fighter Studied Attacks after a verified miss against one combatant. */
export async function recordStudiedAttackMiss(roll) {
  if (!window.Loom?.user?.isGM) return false;
  const actorId = String(roll?.meta?.actorId || '');
  const operationId = roll?.meta?.srd5eStudiedAttackId;
  if (!actorId || typeof operationId !== 'string' || !operationId.startsWith('studied-attacks-')) return false;
  const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`).catch(() => null);
  const miss = studiedAttackMiss(roll, hasStudiedAttacks(actor?.items || []));
  const attackTurn = roll?.meta?.srd5eAttackTurn;
  if (!miss || !attackTurn || !sameSpellSlotTurn(activeSpellSlotTurn(window.Loom?.combat), attackTurn)) return false;
  const source = await combatEffectContextForCurrentActor(actorId);
  if (!source || source.context.combatId !== attackTurn.combatId
    || source.context.appliedTurn.round !== attackTurn.round
    || source.context.appliedTurn.castId !== attackTurn.castId) return false;
  const targetCastId = miss.targetCastId;
  const combatantIds = new Set((source.combat.combatants || []).map((entry) => String(entry?.id || '')));
  if (!combatantIds.has(targetCastId) || !combatantIds.has(source.context.sourceCastId)) return false;
  const record = createCombatEffectRecord({
    id: operationId, type: 'studied-attacks',
    sourceCastId: source.context.sourceCastId, targetCastId,
    combatId: source.context.combatId, appliedTurn: source.context.appliedTurn,
  });
  if (!record) return false;
  return withCombatEffectCastQueue(source.context.sourceCastId, async () => {
    if (processedStudiedAttacks.has(operationId)) return false;
    const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(source.context.sourceCastId)}`);
    if (!cast?.id || !sameCombatTurn(window.Loom?.combat, record.combatId, record.appliedTurn)) return false;
    const records = normalizeCombatEffectRecords(cast.systemData?.srd5eCombatEffects);
    const alreadyArmed = records.some((entry) => entry.type === 'studied-attacks'
      && entry.combatId === record.combatId && entry.sourceCastId === record.sourceCastId
      && entry.targetCastId === record.targetCastId);
    if (!alreadyArmed) {
      const update = appendCombatEffectRecord(records, record);
      if (!update.valid) return false;
      if (update.added) await writeCombatEffectRecords(source.context.sourceCastId, update.records);
    }
    processedStudiedAttacks.add(operationId);
    if (processedStudiedAttacks.size > 512) {
      processedStudiedAttacks.delete(processedStudiedAttacks.values().next().value);
    }
    return true;
  }).catch((error) => {
    console.error('[srd5e] Could not record Studied Attacks:', error);
    return false;
  });
}

function combatEffectConsumptionMeta(source, effects) {
  const oneShot = (effects || []).filter((effect) => ['sap', 'vex', 'studied-attacks'].includes(effect.type));
  if (!source || !oneShot.length) return {};
  return { srd5eCombatEffectConsumption: {
    combatId: source.context.combatId,
    castId: source.context.sourceCastId,
    effectIds: oneShot.map((effect) => effect.id),
  } };
}

/** Apply Vex only after the exact target received weapon damage and the GM confirms. */
export async function applyWeaponVex(actor, item, request) {
  if (!window.Loom?.user?.isGM) return { applied: false, reason: 'gm-required' };
  const context = request?.context;
  const targetCastId = String(request?.targetCastId || '');
  const operationId = String(request?.operationId || '');
  if (!actor?.id || !item?.id || String(request?.actorId || '') !== String(actor.id)
    || String(request?.itemId || '') !== String(item.id) || !targetCastId || !operationId || !context?.combatId
    || !context?.sourceCastId || !Number.isInteger(Number(context?.appliedTurn?.round))
    || Number(context.appliedTurn.round) < 1 || !context?.appliedTurn?.castId) {
    return { applied: false, reason: 'invalid-request' };
  }
  const diceTerms = Array.isArray(request.attack?.terms) ? request.attack.terms.filter((term) => term?.kind === 'dice') : [];
  const d20 = diceTerms[0];
  const rolls = Array.isArray(d20?.rolls) ? d20.rolls : [];
  const dropped = Array.isArray(d20?.dropped) ? d20.dropped : [];
  if (typeof request.attack?.total !== 'number' || !Number.isFinite(request.attack.total)
    || typeof request.attack?.targetAC !== 'number' || !Number.isFinite(request.attack.targetAC)
    || diceTerms.length !== 1 || Number(d20.faces) !== 20 || !rolls.length
    || rolls.some((value) => !Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 20)
    || (dropped.length > 0 && dropped.length !== rolls.length)
    || (dropped.length > 0 && dropped.every(Boolean))) return { applied: false, reason: 'invalid-request' };
  const outcome = resolveAttackAgainstTarget({ meta: { isAttack: true }, total: request.attack.total, terms: request.attack.terms }, request.attack.targetAC);
  if (!outcome.resolved || !outcome.hit) return { applied: false, reason: 'not-a-hit' };

  const freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
  const freshItem = await window.Loom.api.get(`/items/${encodeURIComponent(item.id)}`);
  const ownsWeapon = (freshActor?.items || []).some((entry) => String(entry.id) === String(freshItem?.id));
  const mastery = ownsWeapon
    ? weaponMasteryForAttack(freshActor.items || [], freshItem, freshActor.systemData?.proficiencies?.weapons || []) : null;
  if (mastery?.property !== 'vex') return { applied: false, reason: 'mastery-changed' };

  const current = await combatEffectContextForCurrentActor(freshActor.id);
  if (!current || current.context.combatId !== String(context.combatId)
    || current.context.sourceCastId !== String(context.sourceCastId)
    || !sameCombatTurn(current.combat, context.combatId, context.appliedTurn)) return { applied: false, reason: 'turn-changed' };
  const combatants = new Set((current.combat.combatants || []).map((entry) => String(entry?.id || '')));
  if (!combatants.has(targetCastId) || !combatants.has(String(context.sourceCastId))) return { applied: false, reason: 'combatant-missing' };
  const sourceCastId = String(context.sourceCastId);
  const sourceCast = await window.Loom.api.get(`/cast/${encodeURIComponent(sourceCastId)}`);
  const sourceMatchesActor = sourceCast && (String(sourceCast.actorId || '') === String(freshActor.id)
    || (!sourceCast.actorId && String(sourceCast.id) === String(freshActor.id)));
  if (!sourceMatchesActor) return { applied: false, reason: 'cast-changed' };
  const record = createCombatEffectRecord({
    id: operationId, type: 'vex', sourceCastId, targetCastId,
    combatId: context.combatId, appliedTurn: context.appliedTurn,
  });
  if (!record) return { applied: false, reason: 'invalid-effect' };
  return withCombatEffectCastQueue(sourceCastId, async () => {
    const latest = await window.Loom.api.get(`/cast/${encodeURIComponent(sourceCastId)}`);
    if (!latest?.id) return { applied: false, reason: 'source-missing' };
    const update = appendCombatEffectRecord(latest.systemData?.srd5eCombatEffects, record);
    if (!update.valid) return { applied: false, reason: update.reason };
    if (!update.added) return { applied: true, duplicate: true };
    await writeCombatEffectRecords(sourceCastId, update.records);
    return { applied: true, duplicate: false };
  });
}

/** Apply optional Slow after positive damage and an explicit GM action. */
export async function applyWeaponSlow(actor, item, request) {
  if (!window.Loom?.user?.isGM) return { applied: false, reason: 'gm-required' };
  const context = request?.context;
  const targetCastId = String(request?.targetCastId || '');
  const operationId = String(request?.operationId || '');
  const appliedDamage = Number(request?.appliedDamage);
  if (!actor?.id || !item?.id || String(request?.actorId || '') !== String(actor.id)
    || String(request?.itemId || '') !== String(item.id) || !targetCastId || !operationId || !context?.combatId
    || !context?.sourceCastId || !Number.isInteger(Number(context?.appliedTurn?.round))
    || Number(context.appliedTurn.round) < 1 || !context?.appliedTurn?.castId
    || !Number.isFinite(appliedDamage) || appliedDamage <= 0) return { applied: false, reason: 'invalid-request' };
  const diceTerms = Array.isArray(request.attack?.terms) ? request.attack.terms.filter((term) => term?.kind === 'dice') : [];
  const d20 = diceTerms[0];
  const rolls = Array.isArray(d20?.rolls) ? d20.rolls : [];
  const dropped = Array.isArray(d20?.dropped) ? d20.dropped : [];
  if (typeof request.attack?.total !== 'number' || !Number.isFinite(request.attack.total)
    || typeof request.attack?.targetAC !== 'number' || !Number.isFinite(request.attack.targetAC)
    || diceTerms.length !== 1 || Number(d20.faces) !== 20 || !rolls.length
    || rolls.some((value) => !Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 20)
    || (dropped.length > 0 && dropped.length !== rolls.length)
    || (dropped.length > 0 && dropped.every(Boolean))) return { applied: false, reason: 'invalid-request' };
  const outcome = resolveAttackAgainstTarget({ meta: { isAttack: true }, total: request.attack.total, terms: request.attack.terms }, request.attack.targetAC);
  if (!outcome.resolved || !outcome.hit) return { applied: false, reason: 'not-a-hit' };

  const freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
  const freshItem = await window.Loom.api.get(`/items/${encodeURIComponent(item.id)}`);
  if (!(freshActor?.items || []).some((entry) => String(entry.id) === String(freshItem?.id))) return { applied: false, reason: 'weapon-not-owned' };
  const mastery = masteryForTacticalAttack(freshActor.items || [], freshItem,
    freshActor.systemData?.proficiencies?.weapons || [], request.tacticalReplacement === true ? 'slow' : '');
  if (mastery?.property !== 'slow') return { applied: false, reason: 'mastery-changed' };
  const current = await combatEffectContextForCurrentActor(freshActor.id);
  if (!current || current.context.combatId !== String(context.combatId)
    || current.context.sourceCastId !== String(context.sourceCastId)
    || !sameCombatTurn(current.combat, context.combatId, context.appliedTurn)) return { applied: false, reason: 'turn-changed' };
  const combatants = new Set((current.combat.combatants || []).map((entry) => String(entry?.id || '')));
  if (!combatants.has(targetCastId) || !combatants.has(String(context.sourceCastId))) return { applied: false, reason: 'combatant-missing' };
  const [sourceCast, targetCast] = await Promise.all([
    window.Loom.api.get(`/cast/${encodeURIComponent(context.sourceCastId)}`),
    window.Loom.api.get(`/cast/${encodeURIComponent(targetCastId)}`),
  ]);
  const sourceMatchesActor = sourceCast && (String(sourceCast.actorId || '') === String(freshActor.id)
    || (!sourceCast.actorId && String(sourceCast.id) === String(freshActor.id)));
  if (!sourceMatchesActor || !targetCast?.id) return { applied: false, reason: 'cast-changed' };
  const record = createCombatEffectRecord({ id: operationId, type: 'slow', sourceCastId: context.sourceCastId,
    targetCastId, combatId: context.combatId, appliedTurn: context.appliedTurn });
  if (!record) return { applied: false, reason: 'invalid-effect' };
  return withCombatEffectCastQueue(targetCastId, async () => {
    const latest = await window.Loom.api.get(`/cast/${encodeURIComponent(targetCastId)}`);
    if (!latest?.id) return { applied: false, reason: 'target-missing' };
    const update = appendCombatEffectRecord(latest.systemData?.srd5eCombatEffects, record);
    if (!update.valid) return { applied: false, reason: update.reason };
    if (!update.added) return { applied: true, duplicate: true };
    await writeCombatEffectRecords(targetCastId, update.records);
    return { applied: true, duplicate: false };
  });
}

function createCombatEffectOperationId(prefix = 'srd5e-effect') {
  const randomId = globalThis.crypto?.randomUUID?.();
  return `${prefix}-${randomId || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;
}

function sameCombatTurn(leftCombat, combatId, turn) {
  const combat = leftCombat;
  const index = Number(combat?.currentTurn);
  const currentCastId = Number.isInteger(index) && index >= 0 ? String(combat?.combatants?.[index]?.id || '') : '';
  return String(combat?.id || '') === String(combatId || '')
    && Number(combat?.round) === Number(turn?.round)
    && currentCastId === String(turn?.castId || '');
}

async function writeCombatEffectRecords(castId, records) {
  await window.Loom.api.put(`/cast/${encodeURIComponent(castId)}`, {
    systemData: { srd5eCombatEffects: records },
  });
}

/** Consume only the exact one-shot effect IDs after a completed attack roll. */
export async function consumeCombatEffectsAfterRoll(roll) {
  const own = await consumeCombatEffectRequest(roll?.meta?.srd5eCombatEffectConsumption);
  const onTarget = await consumeCombatEffectRequest(roll?.meta?.srd5eTargetEffectConsumption);
  return own || onTarget;
}

async function consumeCombatEffectRequest(request) {
  if (!window.Loom?.user?.isGM || !request?.combatId || !request?.castId || !Array.isArray(request.effectIds)) return false;
  return withCombatEffectCastQueue(request.castId, async () => {
    try {
      const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(request.castId)}`);
      if (!cast?.id) return false;
      const before = normalizeCombatEffectRecords(cast.systemData?.srd5eCombatEffects);
      const eligibleIds = before.filter((effect) => effect.combatId === String(request.combatId)
        && request.effectIds.map(String).includes(effect.id)).map((effect) => effect.id);
      if (!eligibleIds.length) return false;
      const next = consumeCombatEffectRecords(before, eligibleIds);
      if (JSON.stringify(before) === JSON.stringify(next)) return false;
      await writeCombatEffectRecords(request.castId, next);
      return true;
    } catch (error) {
      console.error('[srd5e] Could not consume temporary combat effects after the attack roll:', error);
      window.Loom?.showToast?.(weaponMasteryText('CombatEffectTrackingFailed'), 'warning');
      return false;
    }
  });
}

/** Apply a finalized, single-target Sap hit after the GM confirms the card result. */
export async function applyWeaponSap(actor, item, request) {
  if (!window.Loom?.user?.isGM) return { applied: false, reason: 'gm-required' };
  const context = request?.context;
  const targetCastId = String(request?.targetCastId || '');
  const operationId = String(request?.operationId || '');
  if (!actor?.id || !item?.id || String(request?.actorId || '') !== String(actor.id)
    || String(request?.itemId || '') !== String(item.id) || !targetCastId || !operationId || !context?.combatId
    || !context?.sourceCastId || !Number.isInteger(Number(context?.appliedTurn?.round))
    || Number(context.appliedTurn.round) < 1 || !context?.appliedTurn?.castId) {
    return { applied: false, reason: 'invalid-request' };
  }
  const diceTerms = Array.isArray(request.attack?.terms) ? request.attack.terms.filter((term) => term?.kind === 'dice') : [];
  const d20 = diceTerms[0];
  const rolls = Array.isArray(d20?.rolls) ? d20.rolls : [];
  const dropped = Array.isArray(d20?.dropped) ? d20.dropped : [];
  if (typeof request.attack?.total !== 'number' || !Number.isFinite(request.attack.total)
    || typeof request.attack?.targetAC !== 'number' || !Number.isFinite(request.attack.targetAC)
    || diceTerms.length !== 1 || Number(d20.faces) !== 20 || !rolls.length
    || rolls.some((value) => !Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 20)
    || (dropped.length > 0 && dropped.length !== rolls.length)
    || (dropped.length > 0 && dropped.every(Boolean))) return { applied: false, reason: 'invalid-request' };
  const roll = { meta: { isAttack: true }, total: Number(request.attack?.total), terms: request.attack?.terms };
  const attackOutcome = resolveAttackAgainstTarget(roll, request.attack?.targetAC);
  if (!attackOutcome.resolved || !attackOutcome.hit) return { applied: false, reason: 'not-a-hit' };

  const freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
  const freshItem = await window.Loom.api.get(`/items/${encodeURIComponent(item.id)}`);
  const ownsWeapon = (freshActor?.items || []).some((entry) => String(entry.id) === String(freshItem?.id));
  const mastery = ownsWeapon ? masteryForTacticalAttack(freshActor.items || [], freshItem,
    freshActor.systemData?.proficiencies?.weapons || [], request.tacticalReplacement === true ? 'sap' : '') : null;
  if (mastery?.property !== 'sap') return { applied: false, reason: 'mastery-changed' };

  const current = await combatEffectContextForCurrentActor(freshActor.id);
  if (!current || current.context.combatId !== String(context.combatId)
    || current.context.sourceCastId !== String(context.sourceCastId)
    || !sameCombatTurn(current.combat, context.combatId, context.appliedTurn)) {
    return { applied: false, reason: 'turn-changed' };
  }
  const combatantIds = new Set((current.combat.combatants || []).map((combatant) => String(combatant?.id || '')));
  if (!combatantIds.has(targetCastId) || !combatantIds.has(String(context.sourceCastId))) {
    return { applied: false, reason: 'combatant-missing' };
  }
  const [sourceCast, targetCast] = await Promise.all([
    window.Loom.api.get(`/cast/${encodeURIComponent(context.sourceCastId)}`),
    window.Loom.api.get(`/cast/${encodeURIComponent(targetCastId)}`),
  ]);
  const sourceMatchesActor = sourceCast && (String(sourceCast.actorId || '') === String(freshActor.id)
    || (!sourceCast.actorId && String(sourceCast.id) === String(freshActor.id)));
  if (!sourceMatchesActor || !targetCast?.id) return { applied: false, reason: 'cast-changed' };
  const record = createCombatEffectRecord({
    id: operationId, type: 'sap', sourceCastId: context.sourceCastId, targetCastId,
    combatId: context.combatId, appliedTurn: context.appliedTurn,
  });
  if (!record) return { applied: false, reason: 'invalid-effect' };

  return withCombatEffectCastQueue(targetCastId, async () => {
    const latest = await window.Loom.api.get(`/cast/${encodeURIComponent(targetCastId)}`);
    if (!latest?.id) return { applied: false, reason: 'target-missing' };
    const update = appendCombatEffectRecord(latest.systemData?.srd5eCombatEffects, record);
    if (!update.valid) return { applied: false, reason: update.reason };
    if (!update.added) return { applied: true, duplicate: true };
    await writeCombatEffectRecords(targetCastId, update.records);
    return { applied: true, duplicate: false };
  });
}

/** Expire effects on the GM client from the native combatTurn event. */
export async function processCombatEffectsTurn(combat) {
  if (!window.Loom?.user?.isGM || !combat?.id || !Array.isArray(combat.combatants) || !combat.combatants.length) return false;
  const index = Number(combat.currentTurn);
  const currentCastId = Number.isInteger(index) && index >= 0 ? String(combat.combatants[index]?.id || '') : '';
  if (!currentCastId || !Number.isInteger(Number(combat.round)) || Number(combat.round) < 1) return false;
  let changed = false;
  for (const castId of [...new Set(combat.combatants.map((entry) => String(entry?.id || '')).filter(Boolean))]) {
    const didUpdate = await withCombatEffectCastQueue(castId, async () => {
      try {
        const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(castId)}`);
        if (!cast?.id) return false;
        const storedRecords = normalizeCombatEffectRecords(cast.systemData?.srd5eCombatEffects);
        const currentRecords = combatEffectRecordsForActiveCombat(storedRecords, combat.id);
        const transition = advanceCombatEffectRecords(currentRecords, {
          combatId: combat.id, round: Number(combat.round), currentCastId,
        });
        if (!transition.valid || JSON.stringify(storedRecords) === JSON.stringify(transition.records)) return false;
        await writeCombatEffectRecords(castId, transition.records);
        const wasStunned = storedRecords.some((record) => record.type === 'stunned');
        if (wasStunned && !transition.records.some((record) => record.type === 'stunned')) {
          await window.Loom.api.put(`/cast/${encodeURIComponent(castId)}`, {
            statusMarkers: (cast.statusMarkers || []).filter((marker) => String(marker).toLowerCase() !== 'stunned'),
          });
        }
        return true;
      } catch (error) {
        console.error(`[srd5e] Could not advance temporary combat effects for Cast ${castId}:`, error);
        window.Loom?.showToast?.(weaponMasteryText('CombatEffectTrackingFailed'), 'warning');
        return false;
      }
    });
    changed = changed || didUpdate === true;
  }
  return changed;
}

/** Remove all combat-duration records from Casts when native combat ends. */
export async function clearCombatEffectsOnEnd(event) {
  const worldId = event?.worldId;
  if (!window.Loom?.user?.isGM || !worldId) return false;
  try {
    const casts = await window.Loom.api.get(`/cast?worldId=${encodeURIComponent(worldId)}`);
    for (const cast of casts || []) {
      if (!cast?.id || !Array.isArray(cast.systemData?.srd5eCombatEffects) || !cast.systemData.srd5eCombatEffects.length) continue;
      await withCombatEffectCastQueue(cast.id, async () => {
        const latest = await window.Loom.api.get(`/cast/${encodeURIComponent(cast.id)}`);
        if (!latest?.systemData?.srd5eCombatEffects?.length) return false;
        await writeCombatEffectRecords(cast.id, clearAllCombatEffectRecords());
        if (latest.systemData.srd5eCombatEffects.some((record) => record?.type === 'stunned')) {
          await window.Loom.api.put(`/cast/${encodeURIComponent(cast.id)}`, {
            statusMarkers: (latest.statusMarkers || []).filter((marker) => String(marker).toLowerCase() !== 'stunned'),
          });
        }
        return true;
      });
    }
    return true;
  } catch (error) {
    console.error('[srd5e] Could not clear temporary combat effects after combat ended:', error);
    window.Loom?.showToast?.(weaponMasteryText('CombatEffectTrackingFailed'), 'warning');
    return false;
  }
}

export async function rollWeaponAttack(actor, item, options = {}) {
  if (!actor || !item || warnMissingBaseWeapon(item)) return null;
  if (!canRollAtMostOneAttackTarget()) return null;
  const sd = actor.systemData;
  const idata = item.system || item.data || {};
  const abilityKey = weaponAbilityKey(sd, idata, actor.items || []);
  const abilityMod = sd.abilities?.[abilityKey]?.modifier ?? 0;
  const prof = sd.attributes?.prof?.value ?? 0;
  const proficient = isWeaponProficient(sd, item, idata);
  const isRanged = idata.rangeType === 'ranged';
  const attackTypeBonus = Number((isRanged ? sd.attributes?.rangedBonus : sd.attributes?.meleeBonus)) || 0;
  const parts = [
    { label: abilityKey.toUpperCase(), value: abilityMod },
    { label: 'Proficiency', value: proficient ? prof : 0 },
    { label: 'Item', value: Number(idata.attackBonus) || 0 },
    { label: isRanged ? 'Ranged' : 'Melee', value: attackTypeBonus },
    { label: localizeClassFeature('FightingStyle'), value: fightingStyleAttackBonus(actor.items || [], idata) },
  ];
  const sacredBonus = sacredWeaponAttackBonus(actor.items || [], item, Number(sd.abilities?.cha?.modifier) || 0);
  if (sacredBonus) parts.push({ label: localizeClassFeature('SacredWeaponBonus'), value: sacredBonus });
  const enchantment = await weaponEnchantment(actor, item);
  if (enchantment) parts.push({ label: enchantment.name, value: Number(enchantment.attack) || 0 });
  const conditions = await getActorConditions(actor.id);
  const armorPenalty = (abilityKey === 'str' || abilityKey === 'dex') && !!sd.attributes?.armor?.penalty;
  const targets = await getTargetAcInfo();
  if (targets === null) return null;
  if (await charmerBlocksAttack(actor, conditions, targets)) return null;
  if (options.targetCastId && (targets.length !== 1 || String(targets[0]?.castId) !== String(options.targetCastId))) {
    window.Loom?.showToast?.(weaponMasteryText('SelectCleaveTarget'), 'warning');
    return null;
  }
  if (options.cleaveAttack?.turn && !sameSpellSlotTurn(activeSpellSlotTurn(window.Loom?.combat), options.cleaveAttack.turn)) {
    window.Loom?.showToast?.(weaponMasteryText('CleaveExpired'), 'warning');
    return null;
  }
  const effectState = await combatAttackEffectState(actor.id, targets[0]?.castId || '');
  const sapCount = effectState.effects.filter((effect) => effect.type === 'sap').length;
  const vexCount = effectState.effects.filter((effect) => effect.type === 'vex').length;
  const studiedCount = effectState.effects.filter((effect) => effect.type === 'studied-attacks').length;
  const opening = targetOpening(targets, effectState.source?.context.sourceCastId);
  if (opening.bonus) parts.push({ label: localizeClassFeature('BrutalStrikesundering'), value: opening.bonus });
  const situation = await resolveAttackSituation(actor, conditions, targets);
  if (situation === null) return null;
  let advantage = applyWeaponAttackConditionModifiers(currentAdvantageMode(), conditions, isRanged,
    sd.resources?.exhaustion ?? 0, armorPenalty, sapCount, vexCount + studiedCount + opening.advantage,
    { ...situation, blocksAttackAdvantage: targets[0]?.blocksAttackAdvantage });
  if (!targets[0]?.blocksAttackAdvantage && targets[0]?.recklessAttackActive) advantage = recklessDefenseAdvantage(advantage, true);
  const recklessActive = await resolveRecklessAttackDecision(actor);
  const brutalStrike = recklessActive && abilityKey === 'str' && advantage >= 0 && targets.length === 1
    ? await chooseBrutalStrike(actor) : null;
  if (!targets[0]?.blocksAttackAdvantage && recklessActive && abilityKey === 'str') {
    advantage = recklessAttackAdvantage(advantage, { hasFeature: true, attackAbility: abilityKey, isAttack: true });
  }
  if (!targets[0]?.blocksAttackAdvantage && preciseHunterApplies(actor, targets)) advantage = combineAdvantageSources(advantage, true, false);
  const steadyAim = applySteadyAimAdvantage(actor, advantage, targets);
  advantage = brutalStrike ? 0 : steadyAim.advantage;
  const items = actor.items || [];
  const weaponProficiencies = sd.proficiencies?.weapons || [];
  let mastery = weaponMasteryForAttack(items, item, weaponProficiencies);
  const masteryChoices = tacticalMasterChoices(items, mastery);
  if (masteryChoices.length > 1 && !options.nickAttack && !options.cleaveAttack) {
    const labels = { push: 'TacticalMasterPush', sap: 'TacticalMasterSap', slow: 'TacticalMasterSlow' };
    const selected = await grappleSelect(localizeClassFeature('TacticalMaster'),
      masteryChoices.map((property) => [property, property === mastery.property
        ? localizeClassFeature('TacticalMasterKeep').replace('{property}', property)
        : localizeClassFeature(labels[property])]),
      localizeClassFeature('TacticalMaster'), 'ClassFeatures', mastery.property);
    if (!selected) return null;
    mastery = masteryForTacticalAttack(items, item, weaponProficiencies, selected);
    if (!mastery) return null;
  }
  const nickTurn = activeSpellSlotTurn(window.Loom?.combat);
  const weaponDefinition = weaponMasteryDefinitionForItem(item);
  const nickCandidates = options.attackAction === true && !options.nickAttack && idata.equipped === true
    && weaponDefinition?.properties.includes('light') && nickTurn?.combatId && nickTurn?.castId
    ? (actor.items || []).filter((entry) => {
      const data = entry.system || entry.data || {};
      return entry.type === 'weapon' && String(entry.id) !== String(item.id)
        && data.equipped === true && data.primarySlot === 'offHand'
        && weaponMasteryDefinitionForItem(entry)?.properties.includes('light')
        && weaponMasteryForAttack(actor.items || [], entry, sd.proficiencies?.weapons || [])?.property === 'nick';
    }).map((entry) => ({ id: String(entry.id), name: String(entry.name || '') })).filter((entry) => entry.name)
    : [];
  if (options.cleaveAttack && mastery?.property !== 'cleave') {
    window.Loom?.showToast?.(weaponMasteryText('Unavailable'), 'warning');
    return null;
  }
  if (options.nickAttack?.turn && !sameSpellSlotTurn(activeSpellSlotTurn(window.Loom?.combat), options.nickAttack.turn)) {
    window.Loom?.showToast?.(weaponMasteryText('NickExpired'), 'warning');
    return null;
  }
  const masteryDc = mastery?.property === 'topple' ? weaponMasterySaveDC(abilityMod, prof) : null;
  const attackRange = parseCastRange(idata);
  const weaponProperties = Array.isArray(weaponDefinition?.properties) && weaponDefinition.properties.length
    ? weaponDefinition.properties : Array.isArray(idata.properties) ? idata.properties.map((value) => String(value).toLowerCase()) : [];
  const rogueLevel = rogueLevelFromItems(actor.items || []);
  const sneakAttackFeature = (actor.items || []).some((entry) => {
    const data = entry.system || entry.data || {};
    return entry.type === 'feature' && data.classIdentifier === 'rogue' && classFeatureIdentifier(data) === 'sneak-attack';
  });
  const sneakAttackDice = sneakAttackFeature && (isRanged || weaponProperties.includes('finesse')) ? sneakAttackDiceAtLevel(rogueLevel) : 0;
  const primalStrike = primalStrikeState(actor.items || []);
  const divineStrike = divineStrikeState(actor.items || []);
  const attackTurn = activeSpellSlotTurn(window.Loom?.combat);
  const attackMaximum = attacksPerAttackAction(actor.items || []);
  const isAttackAction = options.attackAction === true || !!options.nickAttack;
  let attackReservation = null;
  if (isAttackAction && attackTurn) {
    if (!await actorOwnsActiveAttackTurn(actor.id, attackTurn)) {
      window.Loom?.showToast?.(localizeClassFeature('ExtraAttackOwnTurn'), 'warning');
      return null;
    }
    attackReservation = await reserveAttackActionRoll(actor, attackTurn, attackMaximum, !!options.nickAttack);
    if (!attackReservation?.valid) {
      window.Loom?.showToast?.(localizeClassFeature('ExtraAttackLimitReached'), 'warning');
      return null;
    }
  }
  const roll = await srd5eRoll({ label: `Attack: ${item.name}`, parts, actor, advantage, extraMeta: {
    srd5eTestType: 'attack', isAttack: true, isRanged, srd5eAttackAction: isAttackAction, srd5eAttackAbility: abilityKey,
    srd5eCriticalThreshold: fighterCriticalThreshold(actor.items || []),
    srd5eWeaponProperties: weaponProperties,
    ...(sneakAttackDice > 0 ? { srd5eSneakAttack: { dice: sneakAttackDice } } : {}),
    ...(primalStrike ? { srd5ePrimalStrike: { dice: primalStrike.dice } } : {}),
    ...(divineStrike ? { srd5eDivineStrike: { dice: divineStrike.dice } } : {}),
    ...(brutalStrike ? { srd5eBrutalStrike: { dice: brutalStrike.dice, type: String(idata.damage?.type || '') } } : {}),
    ...(isMonkWeapon(idata) && stunningStrikeReady(actor.items || []) ? { srd5eStunningStrike: true } : {}),
    srd5eAttackTurn: attackTurn,
    ...(attackReservation?.valid ? { srd5eAttackActionProgress: {
      attacksPerAction: attackReservation.state.attacksPerAction,
      maximum: attackReservation.state.attacksAllowed,
      attacksTaken: attackReservation.state.attacksTaken,
      remaining: Math.max(0, attackReservation.state.attacksAllowed - attackReservation.state.attacksTaken),
    } } : {}),
    ...combatEffectConsumptionMeta(effectState.source, effectState.effects),
    ...opening.meta,
    ...(mastery?.property === 'sap' && effectState.source ? {
      srd5eSapContext: effectState.source.context,
      srd5eSapOperationId: createCombatEffectOperationId(),
    } : {}),
    ...(mastery?.property === 'vex' && effectState.source ? {
      srd5eVexContext: effectState.source.context,
      srd5eVexOperationId: createCombatEffectOperationId('vex'),
    } : {}),
    ...(mastery?.property === 'slow' && effectState.source ? {
      srd5eSlowContext: effectState.source.context,
      srd5eSlowOperationId: createCombatEffectOperationId('slow'),
    } : {}),
    ...(mastery ? { srd5eWeaponMastery: {
      ...mastery, abilityKey, abilityModifier: Number(abilityMod),
      proficiencyBonus: Number(prof),
      damageType: String(idata.damage?.type || idata.damageType || '').toLowerCase(),
      ...(masteryDc !== null ? { saveDC: masteryDc } : {}),
    } } : {}),
    ...(mastery?.property === 'cleave' ? { srd5eCleaveTurn: activeSpellSlotTurn(window.Loom?.combat) } : {}),
    ...(nickCandidates.length ? { srd5eNickAction: { turn: nickTurn, sourceItemId: String(item.id), candidates: nickCandidates } } : {}),
    ...(options.nickAttack ? { srd5eNickAttack: {
      sourceMessageId: String(options.nickAttack.sourceMessageId || ''),
      turn: options.nickAttack.turn,
    } } : {}),
    ...(options.cleaveAttack ? { srd5eCleaveAttack: {
      sourceMessageId: String(options.cleaveAttack.sourceMessageId || ''),
      turn: options.cleaveAttack.turn,
      originalTargetId: String(options.cleaveAttack.originalTargetId || ''),
      damageType: String(idata.damage?.type || idata.damageType || '').toLowerCase(),
    } } : {}),
    ...(targets.length ? { targets } : {}), actorId: actor.id, itemId: item.id,
    ...(attackRange ? { range: attackRange } : {}),
  } });
  if (roll && steadyAim.record) await consumeSteadyAimRecord(actor, steadyAim.record);
  if (roll && brutalStrike) await markClassFeatureTurn(brutalStrike.featureId, 'brutalStrikeLastTurn', attackTurn);
  if (!roll && attackReservation?.valid) await rollbackAttackActionRoll(actor.id, attackReservation);
  return roll;
}

function weaponMasteryActionFromMessage(messageId, property, expectedHit) {
  const message = window.Loom?.messages?.get?.(String(messageId || ''));
  const roll = message?.roll || message?.getFlag?.('srd5e', 'weaponMasteryAttackRoll');
  return resolveWeaponMasteryAttack(resolvedStrokeOfLuckRoll(roll), property, expectedHit);
}

async function freshWeaponMasteryAction(messageId, property, expectedHit) {
  const action = weaponMasteryActionFromMessage(messageId, property, expectedHit);
  if (!action) return null;
  const [actor, item] = await Promise.all([
    window.Loom.api.get(`/actors/${encodeURIComponent(action.actorId)}?populate=true`),
    window.Loom.api.get(`/items/${encodeURIComponent(action.itemId)}`),
  ]);
  if (!actor?.id || !item?.id || !(actor.items || []).some((entry) => String(entry.id) === String(item.id))) return null;
  const mastery = masteryForTacticalAttack(actor.items || [], item, actor.systemData?.proficiencies?.weapons || [],
    action.tacticalReplacement === true ? property : '');
  if (mastery?.property !== property) return null;
  const target = await window.Loom.api.get(`/cast/${encodeURIComponent(action.targetCastId)}`);
  if (!target?.id) return null;
  return { action, actor, item, target };
}

/** Roll one save for a token and return the outcome the table confirms: 'success', 'failure' or null (cancelled). */
async function rollTargetSave(targetCast, ability, dc, title, extraMeta = {}) {
  const targetRecord = targetCast.isLinked === true && targetCast.actorId
    ? await window.Loom.api.get(`/actors/${targetCast.actorId}?populate=true`) : targetCast;
  if (!targetRecord?.systemData) return null;
  const { prepCharacter, prepNpc } = await import('./prepare-data.mjs');
  if (targetRecord.type === 'npc') prepNpc(targetRecord.systemData);
  else prepCharacter(targetRecord.systemData, targetRecord.items || []);
  const save = targetRecord.systemData.saves?.[ability];
  if (!save) {
    window.Loom?.showToast?.(weaponMasteryText('SaveUnavailable'), 'warning');
    return null;
  }

  const targetActorId = targetCast.isLinked === true ? targetCast.actorId : '';
  const conditions = new Set([...(targetCast.statusMarkers || []), ...(targetActorId ? await getActorConditions(targetActorId) : [])]);
  const targetData = targetRecord.systemData;
  const saveState = getSaveConditionOutcome(ability, [...conditions], targetData.resources?.exhaustion || 0,
    !!targetData.attributes?.armor?.penalty, { items: targetRecord.items || [] });
  if (saveState.autoFail) return 'failure';
  const coverBonus = await getSaveCoverBonus(ability, conditions);
  if (coverBonus === null) return null;
  const saveRoll = await srd5eRoll({
    label: `${title} (${ability.toUpperCase()}, DC ${dc})`,
    parts: [{ label: ability.toUpperCase(), value: (Number(save.total) || 0) + coverBonus }],
    actor: targetRecord,
    advantage: combineAdvantageSources(currentAdvantageMode(), saveState.advantage, saveState.disadvantage),
    dc,
    extraMeta: { srd5eTestType: 'saving-throw', ...extraMeta, srd5eAbilityKey: ability },
  });
  if (saveRoll === null) return null;
  return grappleSelect(weaponMasteryText('AdjudicateSave'), [
    ['success', weaponMasteryText('SaveSucceeded')], ['failure', weaponMasteryText('SaveFailed')],
  ], weaponMasteryText('ApplyOutcome'), 'WeaponMastery');
}

const FORCED_SAVE_MARKERS = new Set(['stunned', 'poisoned', 'prone', 'unconscious', 'blinded', 'frightened', 'incapacitated']);
const FORCED_SAVE_EFFECTS = new Set(['stunned', 'opening', 'hamstring', 'sundering']);

function featureTurnRecord(turn) {
  return { combatId: turn.combatId, round: turn.round, castId: turn.castId };
}

async function markClassFeatureTurn(featureId, field, turn) {
  if (!featureId || !turn) return;
  const feature = await window.Loom.api.get(`/items/${encodeURIComponent(featureId)}`);
  if (feature) await window.Loom.api.put(`/items/${encodeURIComponent(featureId)}`, {
    data: { ...(feature.system || feature.data || {}), [field]: featureTurnRecord(turn) },
  });
}

/**
 * Resolve a class feature that acts on a token: an optional save, then a condition and timed effects.
 * request: { title, targetCastId, ability?, dc?, marker?|markers?, endsOnDamage?, damage?: { amount, type, half? }, effects?, successEffects?, context }
 */
export async function resolveForcedSave(request) {
  const targetCastId = String(request?.targetCastId || '');
  const target = targetCastId ? await window.Loom.api.get(`/cast/${encodeURIComponent(targetCastId)}`) : null;
  if (!target?.id) return null;
  if (!canCurrentUserManageActor(target)) {
    window.Loom?.showToast?.(localizeClassFeature('ForcedSaveNeedsGM'), 'warning');
    return null;
  }
  const outcome = request.ability
    ? await rollTargetSave(target, request.ability, Number(request.dc), String(request.title || '')) : 'failure';
  if (!outcome) return null;
  const effects = ((outcome === 'failure' ? request.effects : request.successEffects) || []).filter((type) => FORCED_SAVE_EFFECTS.has(type));
  const { context } = request;
  if (effects.length && context?.sourceCastId && String(window.Loom?.combat?.id || '') === String(context.combatId)) {
    await withCombatEffectCastQueue(targetCastId, async () => {
      const latest = await window.Loom.api.get(`/cast/${encodeURIComponent(targetCastId)}`);
      let records = normalizeCombatEffectRecords(latest?.systemData?.srd5eCombatEffects);
      for (const type of effects) {
        const record = createCombatEffectRecord({ id: createCombatEffectOperationId(type), type, targetCastId,
          sourceCastId: context.sourceCastId, combatId: context.combatId, appliedTurn: context.appliedTurn });
        const update = record ? appendCombatEffectRecord(records, record) : null;
        if (update?.valid) records = update.records;
      }
      await writeCombatEffectRecords(targetCastId, records);
    });
  }
  const damage = request.damage;
  if (Number(damage?.amount) > 0 && (outcome === 'failure' || damage.half === true)) {
    await applyDamageToTargets(Number(damage.amount), String(damage.type || ''), [targetCastId],
      { saveAbility: request.ability, halfOnSuccessfulSave: damage.half === true, halfOnSave: outcome !== 'failure' });
  }
  const markers = (request.markers || [request.marker]).filter((marker) => FORCED_SAVE_MARKERS.has(marker));
  if (outcome === 'failure' && markers.length) {
    const latest = await window.Loom.api.get(`/cast/${encodeURIComponent(targetCastId)}`);
    await window.Loom.api.put(`/cast/${encodeURIComponent(targetCastId)}`, {
      statusMarkers: [...new Set([...(latest?.statusMarkers || []), ...markers])],
      ...(request.endsOnDamage === true ? { systemData: { srd5eEndsOnDamage: markers } } : {}),
    });
  }
  return outcome;
}

/** Resolve now when this user controls the target; otherwise leave a card button for the GM. */
async function offerForcedSave(request) {
  const target = await window.Loom.api.get(`/cast/${encodeURIComponent(request.targetCastId)}`);
  if (canCurrentUserManageActor(target) && await resolveForcedSave(request)) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'srd5e-apply-dmg-btn';
  button.setAttribute('data-srd5e-action', 'card-forced-save');
  button.setAttribute('data-request', encodeURIComponent(JSON.stringify(request)));
  button.textContent = localizeClassFeature('ForcedSaveResolve');
  const description = `<div class="activation-card-buttons">${button.outerHTML}</div>`;
  await window.Loom.chat.post({ content: description, flags: { srd5e: { name: `${request.title} — ${target?.name || ''}`, description } } });
}

/**
 * Move a pushed token straight away from its attacker. request: { title, sourceCastId, targetCastId, feet }.
 * Returns { done, manual }: manual means the map could not be used and the table moves the token.
 */
export async function resolveTokenPush(request) {
  const { api } = window.Loom;
  const target = await api.get(`/cast/${encodeURIComponent(String(request?.targetCastId || ''))}`);
  if (!target?.id) return { done: false };
  if (!canCurrentUserManageActor(target)) {
    window.Loom?.showToast?.(localizeClassFeature('ForcedSaveNeedsGM'), 'warning');
    return { done: false };
  }
  const [stage, casts, walls] = await Promise.all([
    api.get(`/stages/${encodeURIComponent(target.stageId)}`).catch(() => null),
    api.get(`/cast?stageId=${encodeURIComponent(target.stageId)}`).catch(() => null),
    api.get(`/walls/stage/${encodeURIComponent(target.stageId)}`).catch(() => null),
  ]);
  const source = Array.isArray(casts) ? casts.find((cast) => String(cast.id) === String(request.sourceCastId)) : null;
  const plan = Array.isArray(walls) && !target.locked
    ? planTokenPush({ source, target, stage, walls, casts, feet: Number(request.feet) || 0 }) : null;
  const say = (key, type) => window.Loom?.showToast?.(localizeClassFeature(key)
    .replace('{target}', String(target.name || '')).replace('{distance}', pushDistanceLabel(plan ? plan.feet : Number(request.feet))), type);
  if (!plan) {
    say('TokenPushManual', 'info');
    return { done: true, manual: true };
  }
  if (plan.feet > 0) await api.put(`/cast/${encodeURIComponent(target.id)}`, { x: plan.x, y: plan.y });
  say(plan.blocked ? 'TokenPushBlocked' : 'TokenPushMoved', 'info');
  return { done: true, manual: false, feet: plan.feet };
}

function pushDistanceLabel(feet) {
  return localizeClassFeature('TokenPushDistance').replace('{feet}', String(feet))
    .replace('{meters}', String(Math.round(feet * 3) / 10).replace('.', ','));
}

/** Push now when this user controls the target; otherwise leave a card button for the GM. */
async function offerTokenPush(actor, targetCastId, feet, title) {
  const target = await window.Loom.api.get(`/cast/${encodeURIComponent(targetCastId)}`);
  if (!target?.id) return { done: false };
  const casts = await window.Loom.api.get(`/cast?stageId=${encodeURIComponent(target.stageId)}`).catch(() => []);
  const source = pushSourceCast(Array.isArray(casts) ? casts : [], actor.id, target, activeSpellSlotTurn(window.Loom?.combat)?.castId);
  const request = { title, sourceCastId: String(source?.id || ''), targetCastId: String(target.id), feet };
  if (canCurrentUserManageActor(target)) return resolveTokenPush(request);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'srd5e-apply-dmg-btn';
  button.setAttribute('data-srd5e-action', 'card-token-push');
  button.setAttribute('data-request', encodeURIComponent(JSON.stringify(request)));
  button.textContent = localizeClassFeature('TokenPushResolve').replace('{distance}', pushDistanceLabel(feet));
  const description = `<div class="activation-card-buttons">${button.outerHTML}</div>`;
  await window.Loom.chat.post({ content: description, flags: { srd5e: { name: `${title} — ${target.name || ''}`, description } } });
  return { done: true, offered: true };
}

function stunningStrikeReady(items) {
  const focus = classFeatureItem(items, 'monk', 'monks-focus');
  return !!focus && ownsClassFeature(items, 'monk', 'stunning-strike', 5)
    && syncMonkFocusUses((focus.system || focus.data || {}).uses || {}, classLevelOf(items, 'monk')).value > 0;
}

const CLASS_HIT_OPTION_LOCKS = new Set();
async function withClassHitOption(actorId, attackTurn, callback) {
  if (CLASS_HIT_OPTION_LOCKS.has(actorId)) return false;
  CLASS_HIT_OPTION_LOCKS.add(actorId);
  try {
    const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    const source = await combatEffectContextForCurrentActor(actorId);
    const used = !actor || !source || !sameSpellSlotTurn(attackTurn, activeSpellSlotTurn(window.Loom?.combat))
      || await callback(actor, source.context) !== true;
    if (used) window.Loom?.showToast?.(localizeClassFeature('HitOptionUnavailable'), 'warning');
    return !used;
  } finally {
    CLASS_HIT_OPTION_LOCKS.delete(actorId);
  }
}

/** Stunning Strike: once per turn, 1 Focus Point, Constitution save against the token that was hit. */
export function useStunningStrike({ actorId, targetCastId, attackTurn }) {
  return withClassHitOption(actorId, attackTurn, async (actor, context) => {
    const items = actor.items || [];
    const feature = classFeatureItem(items, 'monk', 'stunning-strike');
    if (!stunningStrikeReady(items) || sameSpellSlotTurn((feature.system || feature.data || {}).stunningStrikeLastTurn, attackTurn)) return false;
    const focus = classFeatureItem(items, 'monk', 'monks-focus');
    const focusData = focus.system || focus.data || {};
    const uses = syncMonkFocusUses(focusData.uses || {}, classLevelOf(items, 'monk'));
    await window.Loom.api.put(`/items/${encodeURIComponent(focus.id)}`, { data: { ...focusData, uses: { ...uses, value: uses.value - 1 } } });
    await markClassFeatureTurn(feature.id, 'stunningStrikeLastTurn', attackTurn);
    await offerForcedSave({ title: localizeClassFeature('StunningStrike'), targetCastId, ability: 'con',
      dc: await classSaveDC(actor, 'wis'),
      marker: 'stunned', effects: ['stunned'], successEffects: ['opening'], context });
    return true;
  });
}

/** Brutal Strike is declared before the roll: it gives up Advantage on one attack per turn. */
async function chooseBrutalStrike(actor) {
  const state = brutalStrikeState(actor.items || []);
  const turn = activeSpellSlotTurn(window.Loom?.combat);
  if (!state || !turn || sameSpellSlotTurn(state.lastTurn, turn)) return null;
  return await grappleConfirm(localizeClassFeature('BrutalStrike'), localizeClassFeature('BrutalStrikePrompt'),
    localizeClassFeature('BrutalStrikeUse'), 'ClassFeatures') ? state : null;
}

export function applyBrutalStrike({ actorId, targetCastId, attackTurn, damageType, critical }) {
  return withClassHitOption(actorId, attackTurn, async (actor, context) => {
    const state = brutalStrikeState(actor.items || []);
    const feature = classFeatureItem(actor.items || [], 'barbarian', 'brutal-strike');
    if (!state || sameSpellSlotTurn((feature.system || feature.data || {}).brutalStrikeAppliedTurn, attackTurn)) return false;
    const chosen = [];
    while (chosen.length < state.maximum) {
      const pick = await grappleSelect(localizeClassFeature('BrutalStrike'), [
        ...(chosen.length ? [['none', localizeClassFeature('HitOptionNone')]] : []),
        ...state.effects.filter((id) => !chosen.includes(id)).map((id) => [id, localizeClassFeature(`BrutalStrike${id}`)]),
      ], localizeClassFeature('BrutalStrikeUse'), 'ClassFeatures');
      if (!pick && !chosen.length) return false;
      if (!pick || pick === 'none') break;
      chosen.push(pick);
    }
    await markClassFeatureTurn(feature.id, 'brutalStrikeAppliedTurn', attackTurn);
    const formula = damageRollFormula(`${state.dice}d10`, critical === true);
    window.Loom.dispatchRoll({ formula, actorId, mode: 'public', meta: {
      label: `${localizeClassFeature('BrutalStrike')}: ${chosen.map((id) => localizeClassFeature(`BrutalStrike${id}`)).join('; ')}`,
      srd5eDamage: { type: damageType, critical: critical === true, melee: true, targetBound: true, targetId: targetCastId },
    } });
    const effects = chosen.filter((id) => FORCED_SAVE_EFFECTS.has(id));
    if (effects.length) await offerForcedSave({ title: localizeClassFeature('BrutalStrike'), targetCastId, effects, context });
    if (chosen.includes('forceful')) await offerTokenPush(actor, targetCastId, 15, localizeClassFeature('BrutalStrike'));
    return true;
  });
}

/** Ask which Cunning Strike effects replace Sneak Attack dice. Cancelling keeps every die. */
export async function chooseCunningStrike(actor, sneakDice) {
  const items = actor.items || [];
  const { maximum } = cunningStrikeOptions(items, sneakDice);
  let plan = { dice: sneakDice, effects: [] };
  for (const chosen = []; chosen.length < maximum;) {
    const options = cunningStrikeOptions(items, sneakDice).options.filter((option) => planCunningStrike(items, sneakDice, [...chosen, option.id]));
    if (!options.length) break;
    const pick = await grappleSelect(localizeClassFeature('CunningStrike'), [['none', localizeClassFeature('HitOptionNone')],
      ...options.map((option) => [option.id, `${localizeClassFeature(`CunningStrike${option.id}`)} (-${option.cost}d6)`])],
    localizeClassFeature('Confirm'), 'ClassFeatures');
    if (!pick || pick === 'none') break;
    chosen.push(pick);
    plan = planCunningStrike(items, sneakDice, chosen);
  }
  return plan;
}

export async function resolveCunningStrike(actor, targetCastId, effects = []) {
  const dc = await classSaveDC(actor, 'dex');
  for (const effect of effects) {
    const title = `${localizeClassFeature('CunningStrike')}: ${localizeClassFeature(`CunningStrike${effect.id}`)}`;
    if (effect.ability) await offerForcedSave({ title, targetCastId, ability: effect.ability, dc, marker: effect.marker || '' });
    else await window.Loom.chat.post({ speaker: window.Loom.chat.author({ actor }), content: title, flags: { srd5e: { name: title, description: title } } });
  }
}

/** Roll the off-hand Nick attack as part of the captured Attack action, once per active turn. */
export async function rollWeaponNick(messageId, nickItemId) {
  const source = window.Loom?.messages?.get?.(String(messageId || ''));
  const roll = source?.roll || source?.getFlag?.('srd5e', 'weaponMasteryAttackRoll');
  const action = weaponMasteryNickAction(roll?.meta);
  const candidate = action?.candidates.find((entry) => String(entry.id) === String(nickItemId || ''));
  if (!action || !candidate) {
    window.Loom?.showToast?.(weaponMasteryText('NickUnavailable'), 'warning');
    return null;
  }
  const turn = activeSpellSlotTurn(window.Loom?.combat);
  if (!sameSpellSlotTurn(turn, action.turn)) {
    window.Loom?.showToast?.(weaponMasteryText('NickExpired'), 'warning');
    return null;
  }
  const targets = await getTargetAcInfo();
  if (!targets || targets.length !== 1) {
    window.Loom?.showToast?.(weaponMasteryText('SelectCleaveTarget'), 'warning');
    return null;
  }
  const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(action.actorId)}?populate=true`);
  const sourceItem = actor?.items?.find((entry) => String(entry.id) === action.sourceItemId);
  const nickItem = actor?.items?.find((entry) => String(entry.id) === String(candidate.id));
  const sourceData = sourceItem?.system || sourceItem?.data || {};
  const nickData = nickItem?.system || nickItem?.data || {};
  const proficiencies = actor?.systemData?.proficiencies?.weapons || [];
  if (!actor?.id || !sourceItem || !nickItem || sourceData.equipped !== true
    || nickData.equipped !== true || nickData.primarySlot !== 'offHand'
    || !weaponMasteryDefinitionForItem(sourceItem)?.properties.includes('light')
    || !weaponMasteryDefinitionForItem(nickItem)?.properties.includes('light')
    || weaponMasteryForAttack(actor.items || [], nickItem, proficiencies)?.property !== 'nick'
    || String(sourceItem.id) === String(nickItem.id)) {
    window.Loom?.showToast?.(weaponMasteryText('NickUnavailable'), 'warning');
    return null;
  }

  const operationId = createCombatEffectOperationId('nick');
  const reservation = await withCombatEffectCastQueue(actor.id, async () => {
    const freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    const resources = freshActor?.systemData?.resources || {};
    if (!weaponMasteryNickTurnAvailable(resources.weaponMasteryNickTurn, turn)) return null;
    const previous = resources.weaponMasteryNickTurn || null;
    await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: {
      weaponMasteryNickTurn: { ...turn, operationId, state: 'pending' },
    } } });
    return { previous, operationId };
  });
  if (!reservation) {
    window.Loom?.showToast?.(weaponMasteryText('NickAlreadyUsed'), 'warning');
    return null;
  }

  let dispatched = false;
  try {
    const result = await rollWeaponAttack(actor, nickItem, {
      targetCastId: String(targets[0].castId),
      nickAttack: { sourceMessageId: String(messageId), turn },
    });
    if (result !== null) {
      dispatched = true;
      await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: {
        weaponMasteryNickTurn: { ...turn, operationId, state: 'used' },
      } } });
      return { rolled: true, targetCastId: String(targets[0].castId) };
    }
  } catch (error) {
    console.error('[srd5e] Nick attack could not be rolled:', error);
  }
  if (dispatched) {
    window.Loom?.showToast?.(weaponMasteryText('NickTrackingFailed'), 'warning');
    return { rolled: true, trackingFailed: true, targetCastId: String(targets[0].castId) };
  }
  await withCombatEffectCastQueue(actor.id, async () => {
    const latest = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}`);
    if (latest?.systemData?.resources?.weaponMasteryNickTurn?.operationId !== reservation.operationId) return false;
    await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: {
      weaponMasteryNickTurn: reservation.previous,
    } } });
    return true;
  });
  return null;
}

/** Make the optional once-per-turn Cleave attack against a confirmed second target. */
export async function rollWeaponCleave(messageId) {
  const resolved = await freshWeaponMasteryAction(messageId, 'cleave', true);
  if (!resolved) {
    window.Loom?.showToast?.(weaponMasteryText('Unavailable'), 'warning');
    return null;
  }
  const { action, actor, item } = resolved;
  const turn = activeSpellSlotTurn(window.Loom?.combat);
  if (!sameSpellSlotTurn(turn, action.cleaveTurn)) {
    window.Loom?.showToast?.(weaponMasteryText('CleaveExpired'), 'warning');
    return null;
  }
  const combatantIds = new Set((window.Loom?.combat?.combatants || []).map((entry) => String(entry?.id || '')));
  if (!combatantIds.has(action.targetCastId) || !combatantIds.has(turn.castId)) return null;
  const selected = window.Loom?.user?.targets || [];
  if (selected.length !== 1) {
    window.Loom?.showToast?.(weaponMasteryText('SelectCleaveTarget'), 'warning');
    return null;
  }
  const target = (await getTargetAcInfo())?.[0];
  if (!target?.castId || String(target.castId) === action.targetCastId || !combatantIds.has(String(target.castId))) {
    window.Loom?.showToast?.(weaponMasteryText('SelectCleaveTarget'), 'warning');
    return null;
  }
  const inReach = await grappleConfirm(weaponMasteryText('CleaveRangeTitle'), weaponMasteryText('CleaveRangeConfirm'),
    weaponMasteryText('CleaveRangeAccept'), 'WeaponMastery');
  if (!inReach) return null;

  const operationId = createCombatEffectOperationId('cleave');
  const reservation = await withCombatEffectCastQueue(actor.id, async () => {
    const freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    const resources = freshActor?.systemData?.resources || {};
    if (!weaponMasteryCleaveTurnAvailable(resources.weaponMasteryCleaveTurn, turn)) return null;
    const previous = resources.weaponMasteryCleaveTurn || null;
    await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: {
      weaponMasteryCleaveTurn: { ...turn, operationId, state: 'pending' },
    } } });
    return { previous, operationId };
  });
  if (!reservation) {
    window.Loom?.showToast?.(weaponMasteryText('CleaveAlreadyUsed'), 'warning');
    return null;
  }
  let dispatched = false;
  try {
    const result = await rollWeaponAttack(actor, item, {
      targetCastId: String(target.castId),
      cleaveAttack: { sourceMessageId: String(messageId), turn, originalTargetId: action.targetCastId },
    });
    if (result !== null) {
      dispatched = true;
      await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: {
        weaponMasteryCleaveTurn: { ...turn, operationId, state: 'used' },
      } } });
      return { rolled: true, targetCastId: String(target.castId) };
    }
  } catch (error) {
    console.error('[srd5e] Cleave attack could not be rolled:', error);
  }
  if (dispatched) {
    window.Loom?.showToast?.(weaponMasteryText('CleaveTrackingFailed'), 'warning');
    return { rolled: true, trackingFailed: true, targetCastId: String(target.castId) };
  }
  await withCombatEffectCastQueue(actor.id, async () => {
    const latest = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}`);
    if (latest?.systemData?.resources?.weaponMasteryCleaveTurn?.operationId !== reservation.operationId) return false;
    await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: {
      weaponMasteryCleaveTurn: reservation.previous,
    } } });
    return true;
  });
  return null;
}

/** Resolve an already-hit Topple target; the save result is explicitly adjudicated by the table. */
export async function rollWeaponTopple(messageId) {
  const resolved = await freshWeaponMasteryAction(messageId, 'topple', true);
  if (!resolved) {
    window.Loom?.showToast?.(weaponMasteryText('Unavailable'), 'warning');
    return null;
  }
  const { action, target: targetCast } = resolved;
  const dc = Number(action.saveDC);
  if (!Number.isInteger(dc) || dc < 1 || dc > 40) return null;

  const outcome = await rollTargetSave(targetCast, 'con', dc, weaponMasteryText('SaveTitle'), { srd5eWeaponMasterySave: true });
  if (!outcome) return null;
  if (outcome !== 'failure') return { outcome, applied: false, targetCastId: String(action.targetCastId) };

  const latestCast = await window.Loom.api.get(`/cast/${action.targetCastId}`);
  if (!latestCast) return null;
  const statusMarkers = addProneMarker(latestCast.statusMarkers, { valid: true, applyProne: true });
  await window.Loom.api.put(`/cast/${action.targetCastId}`, { statusMarkers });
  window.Loom?.showToast?.(weaponMasteryText('ProneApplied'), 'success');
  return { outcome, applied: true, targetCastId: action.targetCastId };
}

/** Apply SRD Graze damage to the exact token captured by the missed attack. */
export async function rollWeaponGraze(messageId) {
  const resolved = await freshWeaponMasteryAction(messageId, 'graze', false);
  if (!resolved) {
    window.Loom?.showToast?.(weaponMasteryText('Unavailable'), 'warning');
    return null;
  }
  const { action } = resolved;
  return applyDamageToTargets(action.abilityModifier, action.damageType, [action.targetCastId]);
}

/** Resolve SRD Push after a hit: the attacker picks the distance and the target's token moves straight away. */
export async function rollWeaponPush(messageId) {
  const resolved = await freshWeaponMasteryAction(messageId, 'push', true);
  if (!resolved) {
    window.Loom?.showToast?.(weaponMasteryText('Unavailable'), 'warning');
    return null;
  }
  const { action, target: targetCast } = resolved;
  const targetRecord = targetCast.isLinked === true && targetCast.actorId
    ? await window.Loom.api.get(`/actors/${targetCast.actorId}?populate=true`) : targetCast;
  if (!targetRecord?.systemData) return null;
  const eligible = weaponMasteryPushTargetSizeEligible(actorSize(targetRecord));
  if (eligible === false) {
    window.Loom?.showToast?.(weaponMasteryText('PushTargetTooLarge'), 'warning');
    return { manual: false, reason: 'target-too-large' };
  }
  if (eligible === null && !await grappleConfirm(
    weaponMasteryText('PushConfirmSizeTitle'), weaponMasteryText('PushConfirmSize'),
    weaponMasteryText('PushConfirmed'), 'WeaponMastery',
  )) return null;
  const feet = Number(await grappleSelect(weaponMasteryText('PushTitle'), ['10', '5'].map((value) => [value, pushDistanceLabel(Number(value))]),
    weaponMasteryText('PushConfirm'), 'WeaponMastery'));
  if (!feet) return { done: false, cancelled: true };
  return offerTokenPush(resolved.actor, action.targetCastId, feet, weaponMasteryText('PushTitle'));
}

function weaponMasteryText(key) {
  return window.Loom?.i18n?.localize?.(`SRD5E.WeaponMastery.${key}`) || key;
}

export async function rollWeaponDamage(actor, item, options = {}) {
  if (!actor || !item || warnMissingBaseWeapon(item)) return null;
  const sd = actor.systemData;
  const idata = item.system || item.data || {};
  const abilityKey = weaponAbilityKey(sd, idata, actor.items || []);
  const abilityMod = sd.abilities?.[abilityKey]?.modifier ?? 0;

  // SRD (Combat, "Two-Weapon Fighting"): ataque da mão secundária (bônus de
  // ação) só soma modificador de habilidade no dano se for negativo — a não
  // ser que o personagem tenha o estilo de luta Two-Weapon Fighting
  // (feature com flags.isTWF), que remove essa restrição.
  const isOffHand = idata.primarySlot === 'offHand';
  const hasTWFStyle = (actor.items || []).some((i) => {
    const fdata = i.system || i.data || {};
    return i.type === 'feature' && fdata.flags?.isTWF;
  }) || hasFeat(actor.items || [], 'two-weapon-fighting');
  const effectiveMod = weaponMasteryDamageAbilityModifier(abilityMod, {
    cleaveAttack: options.cleaveAttack === true, offHand: isOffHand, twoWeaponFightingStyle: hasTWFStyle,
  });

  const formula = isMonkWeapon(idata) ? martialWeaponFormula(idata.damage?.formula || '1d4', martialArtsDie(actor.items || []))
    : idata.damage?.formula || '1d4';
  const rageBonus = rageDamageBonusForAttack(actor.items, options.attackAbility, options.rageEligible, options.targetCount, idata.rangeType !== 'ranged');
  const sneakAttackDice = Math.max(0, Math.trunc(Number(options.sneakAttackDice) || 0));
  const damageDiceFormula = sneakAttackDice > 0 ? `${formula} + ${sneakAttackDice}d6` : formula;
  const masteryProperties = weaponMasteryDefinitionForItem(item)?.properties;
  const styleBonus = fightingStyleDamageBonus(actor.items || [], item, (masteryProperties?.length ? masteryProperties
    : Array.isArray(idata.properties) ? idata.properties : []).map((value) => String(value).toLowerCase()));
  const enchantment = await weaponEnchantment(actor, item);
  const flatBonus = effectiveMod + rageBonus + styleBonus + (Number(idata.magicWeapon?.bonus) || 0) + (Number(enchantment?.damage) || 0);
  const rollFormula = flatBonus !== 0 ? `${damageDiceFormula} ${flatBonus > 0 ? '+' : '-'} ${Math.abs(flatBonus)}` : damageDiceFormula;
  let type = idata.damage?.type || '';
  if (activeSacredWeapon(actor.items || [], item)) {
    const damageType = await chooseSacredWeaponDamageType(type);
    if (!damageType) return null;
    type = damageType;
  }
  const typeSuffix = type ? ` (${type})` : '';
  // Handout 30: Alt segurado na hora do clique = crítico (dados em dobro,
  // SRD Combat.md "Critical Hits"). Sem estado compartilhado com o attack
  // roll — o jogador sinaliza manualmente, motivo completo no handout.
  const critical = await resolveAutomaticCritical(options, typeof options.critical === 'boolean' ? options.critical : isCriticalHeld());
  // Keep the actual dice in the server roll so the resolved card can be
  // rerolled with Heroic Inspiration and the same result can drive Apply
  // Damage. The ruleset's local damage formulas support only additive terms.
  const frenzyClaim = await claimFrenzyDamage(actor, options);
  const frenzyDiceFormula = frenzyClaim?.dice ? `${rollFormula} + ${frenzyClaim.dice}d6` : rollFormula;
  const riders = resolveClassHitRiders({
    items: actor.items || [], hit: options.targetBound === true && !!options.targetId, critical,
    weaponType: weaponMasteryDefinitionForItem(item)?.rangeType || idata.rangeType,
  });
  const targetCastId = options.targetId || window.Loom.user?.targets?.[0]?.id;
  const creatureType = targetCastId && idata.magicWeapon?.extra?.some(({ vs }) => vs) ? await creatureTypeOf(targetCastId) : '';
  riders.push(...magicWeaponRiders(idata, type, creatureType, critical));
  if (enchantment?.dice) riders.push({ dice: damageRollFormula(enchantment.dice, critical), damageType: enchantment.damageType });
  const { formula: finalFormula, components } = applyClassHitRiders(damageRollFormula(frenzyDiceFormula, critical), type, riders);
  try {
    window.Loom.dispatchRoll({
      formula: finalFormula,
      actorId: actor.id,
      mode: 'public',
      meta: { label: `Damage: ${item.name}${sneakAttackDice ? ` + Sneak Attack (${sneakAttackDice}d6)` : ''}${rageBonus ? ` (${localizeClassFeature('RageDamageBonus').replace('{amount}', String(rageBonus))})` : ''}${frenzyClaim?.dice ? ` + Frenzy (${frenzyClaim.dice}d6)` : ''}${critical ? ' (Critical!)' : ''}${typeSuffix}`, ...(rageBonus ? { rageDamageBonus: rageBonus } : {}), ...(sneakAttackDice ? { sneakAttackDice } : {}), ...(frenzyClaim?.dice ? { frenzyDamageDice: frenzyClaim.dice } : {}), srd5eDamage: {
      type, critical, ...(components ? { components } : {}),
      melee: idata.rangeType !== 'ranged', attack: true,
      ...(options.targetBound === true && options.targetId ? { targetBound: true, targetId: String(options.targetId) } : {}),
      ...(options.vexRequest && typeof options.vexRequest === 'object' ? { vexRequest: options.vexRequest } : {}),
      ...(options.slowRequest && typeof options.slowRequest === 'object' ? { slowRequest: options.slowRequest } : {}),
    } },
    });
  } catch (error) {
    if (frenzyClaim) await rollbackFrenzyDamage(actor, frenzyClaim);
    throw error;
  }
  return { pending: true, formula: finalFormula };
}

function magicItemText(key) {
  return window.Loom?.i18n?.localize?.(`SRD5E.MagicItem.${key}`) || key;
}

function warnMissingBaseWeapon(item) {
  if (!needsBaseWeapon(item.system || item.data || {})) return false;
  window.Loom?.showToast?.(magicItemText('EquipFirst'), 'warning');
  return true;
}

/** Asks what a generic magic item needs before it works (base weapon, damage type). Returns { name, data }, or null when cancelled. */
export async function resolveMagicItemChoice(item) {
  let data = item.system || item.data || {};
  let { name } = item;
  if (needsBaseWeapon(data)) {
    const picked = await grappleSelect(magicItemText('ChooseWeapon'),
      SRD_WEAPON_MASTERY_OPTIONS.map((option) => [option.name, option.name]), magicItemText('Confirm'));
    if (!picked) return null;
    const base = (await searchCompendiumEntries('weapon', picked, true))
      .find((entry) => entry.name === picked && entry.data?.damage?.formula && !entry.data.magicWeapon);
    if (!base) {
      window.Loom?.showToast?.(magicItemText('WeaponNotFound'), 'error');
      return null;
    }
    data = magicWeaponData(data, base.data);
    name = `${name} (${picked})`;
  }
  if (needsResistanceChoice(data)) {
    const picked = await grappleSelect(magicItemText('ChooseResistance'),
      data.resistanceChoices.map((type) => [type, type]), magicItemText('Confirm'));
    if (!picked) return null;
    data = { ...data, bonuses: { ...data.bonuses, traits: { ...data.bonuses?.traits, dr: [picked] } } };
    name = `${name} (${picked})`;
  }
  return { name, data };
}

async function chooseSacredWeaponDamageType(normalType = '') {
  const options = [...new Set([String(normalType || '').toLowerCase(), 'radiant'].filter(Boolean))];
  if (options.length < 2) return 'radiant';
  const select = document.createElement('select');
  select.className = 'srdn-spell-slot-select';
  for (const type of options) {
    const option = document.createElement('option');
    option.value = type;
    option.textContent = type === 'radiant' ? localizeClassFeature('SacredWeaponRadiant')
      : localizeClassFeature('SacredWeaponNormal').replace('{type}', type);
    select.append(option);
  }
  return LoomDialog.wait({
    window: { title: localizeClassFeature('SacredWeaponTitle') }, content: select,
    buttons: [
      { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => null },
      { action: 'roll', label: localizeClassFeature('Confirm'), variant: 'primary', callback: () => select.value },
    ],
  });
}

/**
 * Unarmed strike (SRD Combat.md:293) — "1 + your Strength modifier"
 * bludgeoning, sempre proficiente, sem item nenhum envolvido. Mais simples
 * que rollWeaponAttack: sem lookup de proficiência por nome/categoria, sem
 * finesse (unarmed é sempre Força), sem bônus de item (Handout 32).
 */
export async function rollUnarmedStrike(actor) {
  if (!actor) return null;
  if (!canRollAtMostOneAttackTarget()) return null;
  const sd = actor.systemData;
  const abilityKey = unarmedAbilityKey(sd, actor.items || []);
  const prof = sd.attributes?.prof?.value ?? 0;
  const parts = [
    { label: abilityKey.toUpperCase(), value: sd.abilities?.[abilityKey]?.modifier ?? 0 },
    { label: 'Proficiency', value: prof },
    { label: 'Melee', value: Number(sd.attributes?.meleeBonus) || 0 },
  ];
  const conditions = await getActorConditions(actor.id);
  const armorPenalty = !!sd.attributes?.armor?.penalty;
  const targets = await getTargetAcInfo();
  if (targets === null) return null;
  if (await charmerBlocksAttack(actor, conditions, targets)) return null;
  const effectState = await combatAttackEffectState(actor.id, targets[0]?.castId || '');
  const sapCount = effectState.effects.filter((effect) => effect.type === 'sap').length;
  const vexCount = effectState.effects.filter((effect) => effect.type === 'vex').length;
  const studiedCount = effectState.effects.filter((effect) => effect.type === 'studied-attacks').length;
  const opening = targetOpening(targets, effectState.source?.context.sourceCastId);
  if (opening.bonus) parts.push({ label: localizeClassFeature('BrutalStrikesundering'), value: opening.bonus });
  const situation = await resolveAttackSituation(actor, conditions, targets);
  if (situation === null) return null;
  const advantage = applyWeaponAttackConditionModifiers(currentAdvantageMode(), conditions, false,
    sd.resources?.exhaustion ?? 0, armorPenalty, sapCount, vexCount + studiedCount + opening.advantage,
    { ...situation, blocksAttackAdvantage: targets[0]?.blocksAttackAdvantage });
  const recklessActive = await resolveRecklessAttackDecision(actor);
  const finalAdvantage = recklessActive && abilityKey === 'str' && !targets[0]?.blocksAttackAdvantage
    ? recklessAttackAdvantage(advantage, { hasFeature: true, attackAbility: 'str', isAttack: true }) : advantage;
  const steadyAim = applySteadyAimAdvantage(actor, finalAdvantage, targets);
  const roll = await srd5eRoll({ label: 'Attack: Unarmed Strike', parts, actor, advantage: steadyAim.advantage, extraMeta: {
    srd5eTestType: 'attack', isAttack: true, isUnarmed: true, srd5eAttackAbility: abilityKey, actorId: actor.id,
    ...(stunningStrikeReady(actor.items || []) ? { srd5eStunningStrike: true } : {}),
    srd5eCriticalThreshold: fighterCriticalThreshold(actor.items || []),
    srd5eAttackTurn: activeSpellSlotTurn(window.Loom?.combat),
    ...combatEffectConsumptionMeta(effectState.source, effectState.effects),
    ...opening.meta,
    ...(targets.length ? { targets } : {}),
  } });
  if (roll && steadyAim.record) await consumeSteadyAimRecord(actor, steadyAim.record);
  return roll;
}

function grappleText(key) {
  return window.Loom?.i18n?.localize?.(`SRD5E.Grapple.${key}`) || key;
}

function shoveText(key) {
  return window.Loom?.i18n?.localize?.(`SRD5E.Shove.${key}`) || key;
}

function actorSize(actor) {
  const sd = actor?.systemData || {};
  return sd.details?.size || sd.attributes?.size?.value || sd.traits?.size
    || actor?.items?.find((item) => item.type === 'race')?.system?.size || '';
}

async function grappleConfirm(title, message, confirmLabel, namespace = 'Grapple') {
  const content = document.createElement('p');
  content.textContent = message;
  const text = (key) => window.Loom?.i18n?.localize?.(`SRD5E.${namespace}.${key}`) || key;
  return await LoomDialog.wait({
    window: { title }, content,
    buttons: [
      { action: 'cancel', label: text('Cancel'), variant: 'ghost', callback: () => false },
      { action: 'confirm', label: confirmLabel, variant: 'primary', callback: () => true },
    ],
  }) === true;
}

async function grappleSelect(title, options, confirmLabel, namespace = 'Grapple', defaultValue = null) {
  const select = document.createElement('select');
  select.className = 'srdn-spell-slot-select';
  for (const [value, label] of options) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.append(option);
  }
  if (defaultValue && options.some(([value]) => value === defaultValue)) select.value = defaultValue;
  const text = (key) => window.Loom?.i18n?.localize?.(`SRD5E.${namespace}.${key}`) || key;
  return LoomDialog.wait({
    window: { title }, content: select,
    buttons: [
      { action: 'cancel', label: text('Cancel'), variant: 'ghost', callback: () => null },
      { action: 'confirm', label: confirmLabel, variant: 'primary', callback: () => select.value },
    ],
  });
}

async function persistGrapple(targetCast, targetRecord, grappler, hand, escapeDC) {
  const grapplerCastId = findTokenIdForActor(grappler.id);
  const targetData = {
    ...(targetCast.systemData || {}),
    srd5eGrapple: { grapplerActorId: grappler.id, grapplerCastId, escapeDC, hand },
  };
  const existingMarkers = Array.isArray(targetCast.statusMarkers) ? targetCast.statusMarkers : [];
  await window.Loom.api.put(`/cast/${targetCast.id}`, {
    statusMarkers: [...new Set([...existingMarkers, 'grappled'])],
    systemData: targetData,
  });

  const resources = grappler.systemData?.resources || {};
  const active = recordGrapple(resources.srd5eGrapples, { targetCastId: targetCast.id, hand, escapeDC });
  if (!active) throw new Error('invalid-grapple-record');
  await window.Loom.api.put(`/actors/${grappler.id}`, {
    systemData: { ...grappler.systemData, resources: { ...resources, srd5eGrapples: active } },
  });
}

async function endGrapple(targetCast, targetRecord) {
  const data = { ...(targetCast.systemData || {}) };
  delete data.srd5eGrapple;
  const markers = (targetCast.statusMarkers || []).filter((marker) => marker !== 'grappled');
  await window.Loom.api.put(`/cast/${targetCast.id}`, { statusMarkers: markers, systemData: data });
  const grapplerId = targetCast.systemData?.srd5eGrapple?.grapplerActorId;
  if (grapplerId) {
    const grappler = await window.Loom.api.get(`/actors/${grapplerId}`);
    const resources = grappler?.systemData?.resources || {};
    await window.Loom.api.put(`/actors/${grapplerId}`, {
      systemData: { ...grappler.systemData, resources: { ...resources, srd5eGrapples: removeGrapple(resources.srd5eGrapples, targetCast.id) } },
    });
  }
}

function combineAdvantageSources(explicitMode, advantage, disadvantage) {
  const advantageCount = (explicitMode === 1 ? 1 : 0) + (advantage ? 1 : 0);
  const disadvantageCount = (explicitMode === -1 ? 1 : 0) + (disadvantage ? 1 : 0);
  return advantageCount === disadvantageCount ? 0 : advantageCount > disadvantageCount ? 1 : -1;
}

/** SRD Unarmed Strike: Grapple; server roll is dispatched, outcome remains an explicit table adjudication. */
export async function rollUnarmedGrapple(actor) {
  if (!actor || !canRollAtMostOneAttackTarget()) return null;
  const selected = window.Loom?.user?.targets?.[0];
  if (!selected?.id) {
    window.Loom?.showToast?.(grappleText('SelectOneTarget'), 'warning');
    return null;
  }
  const targetCast = await window.Loom.api.get(`/cast/${selected.id}`);
  if (!targetCast) return null;
  const targetRecord = targetCast.isLinked === true && targetCast.actorId
    ? await window.Loom.api.get(`/actors/${targetCast.actorId}`) : targetCast;
  if (!targetRecord?.systemData) return null;

  const existingGrapple = targetCast.systemData?.srd5eGrapple;
  if (existingGrapple && (targetCast.statusMarkers || []).includes('grappled')) {
    const isGrappler = existingGrapple.grapplerActorId === actor.id;
    const action = await grappleSelect(grappleText('ActiveTitle'), [
      ['escape', grappleText('EscapeAction')],
      ...(isGrappler ? [['release', grappleText('ReleaseAction')]] : []),
    ], grappleText('Continue'));
    if (!action) return null;
    if (action === 'release') {
      await endGrapple(targetCast, targetRecord);
      return { ended: true, reason: 'released' };
    }
    const ability = await grappleSelect(grappleText('EscapeTitle'), [
      ['athletics', grappleText('AthleticsCheck')], ['acrobatics', grappleText('AcrobaticsCheck')],
    ], grappleText('Roll'));
    if (!ability) return null;
    const skill = targetRecord.systemData.skills?.[ability];
    const targetActorId = targetCast.isLinked === true ? targetCast.actorId : '';
    const escapeConditions = new Set([...(targetCast.statusMarkers || []), ...(targetActorId ? await getActorConditions(targetActorId) : [])]);
    const escapeAbility = ability === 'athletics' ? 'str' : 'dex';
    const armorPenalty = !!targetRecord.systemData.attributes?.armor?.penalty;
    const escapeItems = targetRecord.items || await getRecordItems(targetCast.isLinked === true, targetCast);
    const advantage = applyAbilityCheckConditionModifiers(
      currentAdvantageMode(), [...escapeConditions], targetRecord.systemData.resources?.exhaustion || 0,
      armorPenalty && (escapeAbility === 'str' || escapeAbility === 'dex'),
      hasPowerfulBuild(escapeItems),
    );
    const escapeRoll = await srd5eRoll({
      label: `${grappleText('EscapeTitle')} (DC ${existingGrapple.escapeDC})`,
      parts: [{ label: grappleText(ability === 'athletics' ? 'Athletics' : 'Acrobatics'), value: Number(skill?.total) || 0 }],
      actor: targetRecord, advantage, dc: existingGrapple.escapeDC,
    extraMeta: { srd5eTestType: 'ability-check', srd5eGrappleEscape: true, srd5eAbilityKey: ability === 'athletics' ? 'str' : 'dex' },
    });
    if (escapeRoll === null) return null;
    const outcome = await grappleSelect(grappleText('AdjudicateEscape'), [
      ['success', grappleText('EscapeSucceeded')], ['failure', grappleText('EscapeFailed')],
    ], grappleText('ApplyOutcome'));
    if (outcome === 'success') await endGrapple(targetCast, targetRecord);
    return { ended: outcome === 'success', outcome };
  }

  const grapplerSize = actorSize(actor);
  const targetSize = actorSize(targetRecord);
  if (grapplerSize && targetSize) {
    const preflight = resolveGrapplePrerequisites({ grapplerSize, targetSize, sizeConfirmed: true, freeHandConfirmed: true, withinRangeConfirmed: true });
    if (!preflight.valid) {
      window.Loom?.showToast?.(grappleText('TargetTooLarge'), 'warning');
      return null;
    }
  } else if (!await grappleConfirm(grappleText('ConfirmSizeTitle'), grappleText('ConfirmSize'), grappleText('Confirmed'))) return null;

  if (!await grappleConfirm(grappleText('ConfirmRangeTitle'), grappleText('ConfirmRange'), grappleText('WithinRange'))) return null;
  const hand = await grappleSelect(grappleText('ChooseHand'), [['left', grappleText('LeftHand')], ['right', grappleText('RightHand')]], grappleText('Grapple'));
  if (!hand) return null;
  const activeGrapples = actor.systemData?.resources?.srd5eGrapples || [];
  if (!canUseGrappleHand(activeGrapples, hand, targetCast.id)) {
    window.Loom?.showToast?.(grappleText('HandOccupied'), 'warning');
    return null;
  }
  const valid = resolveGrapplePrerequisites({ grapplerSize, targetSize, sizeConfirmed: true, freeHandConfirmed: true, withinRangeConfirmed: true });
  if (!valid.valid) return null;
  const ability = await grappleSelect(grappleText('TargetSave'), [['str', grappleText('StrengthSave')], ['dex', grappleText('DexteritySave')]], grappleText('Roll'));
  if (!ability) return null;
  const save = targetRecord.systemData.saves?.[ability];
  if (!save) {
    window.Loom?.showToast?.(grappleText('TargetSaveUnavailable'), 'warning');
    return null;
  }
  const escapeDC = 8 + (Number(actor.systemData?.abilities?.str?.modifier) || 0) + (Number(actor.systemData?.attributes?.prof?.value) || 0);
  const targetActorId = targetCast.isLinked === true ? targetCast.actorId : '';
  const conditions = new Set([...(targetCast.statusMarkers || []), ...(targetActorId ? await getActorConditions(targetActorId) : [])]);
  const targetData = targetRecord.systemData;
  const saveOutcome = getSaveConditionOutcome(
    ability,
    [...conditions],
    targetData.resources?.exhaustion || 0,
    !!targetData.attributes?.armor?.penalty,
  );
  const coverBonus = await getSaveCoverBonus(ability, conditions);
  if (coverBonus === null) return null;
  let outcome;
  if (saveOutcome.autoFail) {
    outcome = 'failure';
  } else {
    const advantage = combineAdvantageSources(currentAdvantageMode(), saveOutcome.advantage, saveOutcome.disadvantage);
      const saveRoll = await srd5eRoll({
      label: `${grappleText('TargetSave')} (${ability.toUpperCase()})`,
      parts: [{ label: ability.toUpperCase(), value: (Number(save.total) || 0) + coverBonus }],
      actor: targetRecord, advantage, dc: escapeDC,
      extraMeta: { srd5eTestType: 'saving-throw', srd5eGrappleSave: true, srd5eAbilityKey: ability },
    });
      if (saveRoll === null) return null;
    outcome = await grappleSelect(grappleText('AdjudicateSave'), [
      ['success', grappleText('SaveSucceeded')], ['failure', grappleText('SaveFailed')],
    ], grappleText('ApplyOutcome'));
  }
  if (outcome === 'failure') await persistGrapple(targetCast, targetRecord, actor, hand, escapeDC);
  return { outcome, escapeDC, applied: outcome === 'failure' };
}

/** SRD Unarmed Strike: Shove; server roll is dispatched, with explicit GM adjudication. */
export async function rollUnarmedShove(actor) {
  if (!actor || !canRollAtMostOneAttackTarget()) return null;
  const selected = window.Loom?.user?.targets?.[0];
  if (!selected?.id) {
    window.Loom?.showToast?.(shoveText('SelectOneTarget'), 'warning');
    return null;
  }
  const targetCast = await window.Loom.api.get(`/cast/${selected.id}`);
  if (!targetCast) return null;
  const targetRecord = targetCast.isLinked === true && targetCast.actorId
    ? await window.Loom.api.get(`/actors/${targetCast.actorId}`) : targetCast;
  if (!targetRecord?.systemData) return null;

  const attackerSize = actorSize(actor);
  const targetSize = actorSize(targetRecord);
  const preflight = resolveShovePrerequisites({ attackerSize, targetSize });
  if (!preflight.valid && preflight.reason === 'target-too-large') {
    window.Loom?.showToast?.(shoveText('TargetTooLarge'), 'warning');
    return null;
  }
  if (preflight.reason === 'confirm-size' && !await grappleConfirm(
    shoveText('ConfirmSizeTitle'), shoveText('ConfirmSize'), shoveText('Confirmed'), 'Shove',
  )) return null;
  if (!await grappleConfirm(
    shoveText('ConfirmRangeTitle'), shoveText('ConfirmRange'), shoveText('WithinRange'), 'Shove',
  )) return null;

  const ability = await grappleSelect(shoveText('TargetSave'), [
    ['str', shoveText('StrengthSave')], ['dex', shoveText('DexteritySave')],
  ], shoveText('Roll'), 'Shove');
  if (!ability) return null;
  const save = targetRecord.systemData.saves?.[ability];
  if (!save) {
    window.Loom?.showToast?.(shoveText('TargetSaveUnavailable'), 'warning');
    return null;
  }

  const dc = 8 + (Number(actor.systemData?.abilities?.str?.modifier) || 0)
    + (Number(actor.systemData?.attributes?.prof?.value) || 0);
  const targetActorId = targetCast.isLinked === true ? targetCast.actorId : '';
  const conditions = new Set([...(targetCast.statusMarkers || []), ...(targetActorId ? await getActorConditions(targetActorId) : [])]);
  const targetData = targetRecord.systemData;
  const saveOutcome = getSaveConditionOutcome(
    ability, [...conditions], targetData.resources?.exhaustion || 0,
    !!targetData.attributes?.armor?.penalty,
  );
  const coverBonus = await getSaveCoverBonus(ability, conditions);
  if (coverBonus === null) return null;
  let outcome;
  if (saveOutcome.autoFail) {
    outcome = 'failure';
  } else {
    const advantage = combineAdvantageSources(currentAdvantageMode(), saveOutcome.advantage, saveOutcome.disadvantage);
    const saveRoll = await srd5eRoll({
      label: `${shoveText('TargetSave')} (${ability.toUpperCase()})`,
      parts: [{ label: ability.toUpperCase(), value: (Number(save.total) || 0) + coverBonus }],
      actor: targetRecord, advantage, dc,
      extraMeta: { srd5eTestType: 'saving-throw', srd5eShoveSave: true, srd5eAbilityKey: ability },
    });
    if (saveRoll === null) return null;
    outcome = await grappleSelect(shoveText('AdjudicateSave'), [
      ['success', shoveText('SaveSucceeded')], ['failure', shoveText('SaveFailed')],
    ], shoveText('ApplyOutcome'), 'Shove');
  }

  if (outcome !== 'failure') return { outcome: outcome || 'cancelled', dc, applied: false };
  const effect = await grappleSelect(shoveText('ChooseEffectTitle'), [
    ['prone', shoveText('ProneEffect')], ['push_5ft', shoveText('PushEffect')],
  ], shoveText('ApplyOutcome'), 'Shove');
  if (!effect) return { outcome, dc, applied: false, effect: null };

  if (effect === 'prone') {
    const statusMarkers = addProneMarker(targetCast.statusMarkers, resolveShoveOutcome(outcome, effect));
    await window.Loom.api.put(`/cast/${targetCast.id}`, { statusMarkers });
    return { outcome, dc, effect, applied: true, manualMovement: false };
  }

  const shoveResult = resolveShoveOutcome(outcome, effect);
  if (!shoveResult.valid) return { outcome, dc, effect, applied: false };
  const push = await offerTokenPush(actor, targetCast.id, 5, shoveText('PushTitle'));
  return { outcome, dc, effect, applied: push.done && !push.manual && !push.offered, manualMovement: push.manual === true };
}

export async function rollUnarmedDamage(actor, options = {}) {
  if (!actor) return null;
  const sd = actor.systemData;
  const abilityMod = sd.abilities?.[unarmedAbilityKey(sd, actor.items || [])]?.modifier ?? 0;
  const martialDie = largerDie(martialArtsDie(actor.items || []), unarmedFightingDie(actor.items || []));
  const damageType = resolveUnarmedStrikeDamageType(actor.items || [], options.damageType);
  const rageBonus = rageDamageBonusForAttack(actor.items, options.attackAbility, options.rageEligible, options.targetCount);
  const total = martialDie ? addFlatBonus(`1${martialDie}`, abilityMod + rageBonus) : String(Math.max(0, 1 + abilityMod + rageBonus));
  const frenzyClaim = await claimFrenzyDamage(actor, { ...options, meleeAttack: true });
  const critical = options.critical === true;
  const riders = resolveClassHitRiders({
    items: actor.items || [], hit: options.targetBound === true && !!options.targetId,
    weaponType: 'unarmed', critical,
  });
  const baseFormula = damageRollFormula(frenzyClaim?.dice ? `${total} + ${frenzyClaim.dice}d6` : total, critical);
  const { formula, components } = applyClassHitRiders(baseFormula, damageType, riders);
  try {
    window.Loom.dispatchRoll({
    formula,
    actorId: actor.id,
    mode: 'public',
    meta: { label: `Damage: Unarmed Strike${rageBonus ? ` (${localizeClassFeature('RageDamageBonus').replace('{amount}', String(rageBonus))})` : ''}${frenzyClaim?.dice ? ` + Frenzy (${frenzyClaim.dice}d6)` : ''}${options.critical ? ' (Critical!)' : ''} (${damageType})`, ...(rageBonus ? { rageDamageBonus: rageBonus } : {}), ...(frenzyClaim?.dice ? { frenzyDamageDice: frenzyClaim.dice } : {}), srd5eDamage: {
      type: damageType, melee: true, attack: true, critical, ...(components ? { components } : {}),
      ...(options.targetBound === true && options.targetId ? { targetBound: true, targetId: String(options.targetId) } : {}),
    } },
    });
  } catch (error) {
    if (frenzyClaim) await rollbackFrenzyDamage(actor, frenzyClaim);
    throw error;
  }
  return total;
}

/**
 * Spend one Hit Die during a short rest: roll the die + CON modifier, heal
 * that much (capped at max HP), decrement the pool. The die itself (e.g.
 * "d8") comes from `resources.hitDice.die` — set from the class item's own
 * `hitDie` field when the class is attached (see prepare-data.mjs), not
 * hardcoded here.
 */
export async function spendHitDie(actor, poolId = '') {
  if (!actor) return null;
  const sd = actor.systemData;
  const hd = sd.resources?.hitDice;
  if (!hd || (hd.value ?? 0) <= 0) {
    globalThis.Loom?.showToast?.('No Hit Dice remaining.', 'warning');
    return null;
  }
  const pools = hd.pools || {};
  const eligiblePools = Object.entries(pools).filter(([, pool]) => !pool.needsReview && (Number(pool.value) || 0) > 0);
  let selectedPool = null;
  let selectedPoolId = '';
  if (eligiblePools.length) {
    const match = poolId ? eligiblePools.find(([id]) => id === poolId) : eligiblePools.length === 1 ? eligiblePools[0] : null;
    if (!match) {
      globalThis.Loom?.showToast?.(eligiblePools.length > 1 ? 'Choose which Hit Die pool to spend.' : 'This Hit Die pool needs GM review.');
      return { needsSelection: eligiblePools.length > 1 };
    }
    [selectedPoolId, selectedPool] = match;
  } else if (Object.keys(pools).length) {
    globalThis.Loom?.showToast?.('Hit Die pools need GM review before they can be spent.', 'warning');
    return null;
  }
  const die = selectedPool?.die || hd.die || 'd8';
  const conMod = sd.abilities?.con?.modifier ?? 0;
  const formula = conMod !== 0 ? `1${die} + ${conMod}` : `1${die}`;
  const requestId = globalThis.crypto?.randomUUID?.() || `hd-${Date.now()}-${Math.random()}`;
  const resultPromise = new Promise((resolve) => {
    const timeout = setTimeout(() => expirePendingHitDie(requestId), 120000);
    registerPendingHitDie(requestId, { resolve: (value) => { clearTimeout(timeout); resolve(value); }, actorId: String(actor.id), poolId: selectedPoolId });
  });
  window.Loom.dispatchRoll({
    formula,
    actorId: actor.id,
    mode: 'public',
    meta: { label: 'Spend Hit Die', actorId: String(actor.id), srd5eHitDieRequestId: requestId },
  });
  const settled = await resultPromise;
  if (!settled) return null;
  const { healAmount, newValue } = settled;

  const tokenId = findTokenIdForActor(actor.id);
  if (tokenId && healAmount > 0) {
    showFloatingDamageOrHeal(tokenId, healAmount, true);
  }

  return { healAmount, newValue };
}

/** Rays or darts of this casting; an item's cantrip uses the lowest caster level, like its damage. */
function projectilesOf(actor, item, idata, options) {
  return spellProjectiles(idata, {
    characterLevel: idata.itemCast ? 1 : Number(actor.systemData?.details?.level) || 1,
    slotLevel: resolveSpellSlotLevel(actor, item, options),
  });
}

/** Ask how many rays or darts go to each selected target. Returns [{ target, count }], or null when cancelled. */
async function allocateProjectiles(item, { count, attack }) {
  const targets = window.Loom?.user?.targets || [];
  if (targets.length < 2 && !attack) return [{ target: targets[0] || null, count }];
  const rows = targets.length ? targets : [null];
  let counts = spreadProjectiles(count, rows.length);
  for (;;) {
    const content = document.createElement('div');
    const hint = document.createElement('p');
    hint.textContent = localizeSpellDamage(attack ? 'RaysHint' : 'DartsHint', '{count} to split between the targets.').replace('{count}', String(count));
    content.append(hint);
    const inputs = rows.map((target, index) => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      Object.assign(input, { type: 'number', min: '0', max: String(count), value: String(counts[index]) });
      label.append(input, ` ${target ? target.name || target.id : localizeSpellDamage('NoTarget', 'No target selected')}`);
      const row = document.createElement('div');
      row.append(label);
      content.append(row);
      return input;
    });
    const chosen = await LoomDialog.wait({
      window: { title: item.name }, content,
      buttons: [
        { action: 'cancel', label: localizeSpell('Cancel'), variant: 'ghost', callback: () => null },
        { action: 'roll', label: localizeSpellDamage('RollProjectiles', 'Roll'), variant: 'primary',
          callback: () => inputs.map((input) => Math.max(0, Math.floor(Number(input.value) || 0))) },
      ],
    });
    if (!Array.isArray(chosen)) return null;
    counts = chosen;
    const total = counts.reduce((sum, value) => sum + value, 0);
    // Rays may be sent one at a time (see a result, then choose again); darts strike together, so all are placed.
    if (total <= count && (attack ? total > 0 : total === count)) {
      return rows.map((target, index) => ({ target, count: counts[index] })).filter((entry) => entry.count > 0);
    }
    window.Loom?.showToast?.(localizeSpellDamage('ProjectileTotal', 'This casting has {count}.').replace('{count}', String(count)), 'warning');
  }
}

/** SRD 5.2 Eldritch Blast and Scorching Ray: one separate attack roll for each ray, at the same target or at several. */
export async function rollSpellAttack(actor, item, options = {}) {
  if (!actor || !item) return null;
  const idata = withPtSpellMechanics(item.system || item.data || {});
  const projectiles = projectilesOf(actor, item, idata, options);
  if (!projectiles?.attack) return canRollAtMostOneAttackTarget() ? rollOneSpellAttack(actor, item, options) : null;
  const plan = await allocateProjectiles(item, projectiles);
  if (!plan) return null;
  const total = plan.reduce((sum, entry) => sum + entry.count, 0);
  const spent = new Set();
  let index = 0;
  let last = null;
  for (const { target, count } of plan) {
    // Cover and position are asked once per target, not once per ray.
    const targets = await getTargetAcInfo(target ? [target] : []);
    if (targets === null) return last;
    const known = {};
    for (let ray = 0; ray < count; ray++) {
      index += 1;
      const roll = await rollOneSpellAttack(actor, item, { ...options, targets: structuredClone(targets), known, spent, suffix: total > 1 ? ` (${index}/${total})` : '' });
      if (!roll) return last;
      last = roll;
    }
  }
  return last;
}

async function rollOneSpellAttack(actor, item, options = {}) {
  const idata = withPtSpellMechanics(item.system || item.data || {});
  // Advantage and penalties that last for one attack roll are used up by the first ray they apply to.
  const spent = options.spent || new Set();
  const spellStats = spellcastingStats(actor.systemData, idata, actor.items || [], window.Loom?.combat);
  const parts = [{ label: 'Spellcasting', value: spellStats.attackBonus }];
  const conditions = await getActorConditions(actor.id);
  const targets = options.targets || await getTargetAcInfo();
  if (targets === null) return null;
  if (await charmerBlocksAttack(actor, conditions, targets)) return null;
  const effectState = await combatAttackEffectState(actor.id, targets[0]?.castId || '');
  effectState.effects = effectState.effects.filter((effect) => !spent.has(effect.id));
  for (const target of targets) target.combatEffects = (target.combatEffects || []).filter((effect) => !spent.has(effect.id));
  const sapCount = effectState.effects.filter((effect) => effect.type === 'sap').length;
  const vexCount = effectState.effects.filter((effect) => effect.type === 'vex').length;
  const studiedCount = effectState.effects.filter((effect) => effect.type === 'studied-attacks').length;
  const opening = targetOpening(targets, effectState.source?.context.sourceCastId);
  if (opening.bonus) parts.push({ label: localizeClassFeature('BrutalStrikesundering'), value: opening.bonus });
  const innateSorceryAdvantage = innateSorceryApplies(idata, actor.items || [], window.Loom?.combat) ? 1 : 0;
  const situation = options.known?.situation || await resolveAttackSituation(actor, conditions, targets);
  if (situation === null) return null;
  if (options.known) options.known.situation = situation;
  let advantage = applyWeaponAttackConditionModifiers(currentAdvantageMode(), conditions, false,
    actor.systemData?.resources?.exhaustion ?? 0, false, sapCount, vexCount + studiedCount + opening.advantage + innateSorceryAdvantage,
    { ...situation, blocksAttackAdvantage: targets[0]?.blocksAttackAdvantage });
  if (!targets[0]?.blocksAttackAdvantage && targets[0]?.recklessAttackActive) advantage = recklessDefenseAdvantage(advantage, true);
  const recklessActive = spellStats.ability === 'str' && await resolveRecklessAttackDecision(actor);
  if (!targets[0]?.blocksAttackAdvantage && recklessActive) advantage = recklessAttackAdvantage(advantage, { hasFeature: true, attackAbility: 'str', isAttack: true });
  if (!targets[0]?.blocksAttackAdvantage && preciseHunterApplies(actor, targets)) advantage = combineAdvantageSources(advantage, true, false);
  const steadyAim = spent.has('steady-aim') ? { advantage, record: null } : applySteadyAimAdvantage(actor, advantage, targets);
  advantage = steadyAim.advantage;
  const castSlotLevel = options.castAtLevel ?? options.slotLevel;
  const spellRange = parseCastRange(idata);
  const roll = await srd5eRoll({ label: `Spell Attack: ${item.name}${options.suffix || ''}`, parts, actor, advantage, extraMeta: {
    srd5eTestType: 'attack', isAttack: true, ...(targets.length ? { targets } : {}), actorId: actor.id, itemId: item.id,
    isSpell: true, srd5eAttackAbility: spellStats.ability,
    srd5eAttackTurn: activeSpellSlotTurn(window.Loom?.combat),
    ...(idata.itemCast ? { itemSpell: idata.itemCast } : {}),
    ...(hasPotentCantrip(actor.items || [], idata) && idata.damage?.formula ? { srd5ePotentCantrip: true } : {}),
    ...(spellRange ? { range: spellRange } : {}),
    ...(castSlotLevel != null ? { castSlotLevel: Number(castSlotLevel) } : {}),
    ...combatEffectConsumptionMeta(effectState.source, effectState.effects),
    ...opening.meta,
  } });
  if (roll) {
    for (const effect of effectState.effects) if (['sap', 'vex', 'studied-attacks'].includes(effect.type)) spent.add(effect.id);
    for (const id of opening.meta.srd5eTargetEffectConsumption?.effectIds || []) spent.add(id);
    if (steadyAim.record) spent.add('steady-aim');
  }
  if (roll && steadyAim.record) await consumeSteadyAimRecord(actor, steadyAim.record);
  return roll;
}

/**
 * SRD 5.2 spells whose damage type the caster chooses (spells.md). Keyed by
 * spell name. Conjure Elemental is intentionally absent: its type follows the
 * element chosen (air Lightning, earth Thunder, fire Fire, water Cold), so no
 * type prompt is shown for it.
 */
export const SPELL_DAMAGE_TYPE_CHOICES = Object.freeze({
  'Chromatic Orb': Object.freeze(['Acid', 'Cold', 'Fire', 'Lightning', 'Poison', 'Thunder']),
  'Sorcerous Burst': Object.freeze(['Acid', 'Cold', 'Fire', 'Lightning', 'Poison', 'Psychic', 'Thunder']),
  'Glyph of Warding': Object.freeze(['Acid', 'Cold', 'Fire', 'Lightning', 'Thunder']),
  'Conjure Minor Elementals': Object.freeze(['Acid', 'Cold', 'Fire', 'Lightning']),
  "Dragon's Breath": Object.freeze(['Acid', 'Cold', 'Fire', 'Lightning', 'Poison']),
  Forbiddance: Object.freeze(['Radiant', 'Necrotic']),
});

/** Caster picks the damage type for a choice-based spell; resolves null on cancel. */
async function chooseSpellDamageType(item, allowed = SPELL_DAMAGE_TYPE_CHOICES[item.name] || []) {
  const select = document.createElement('select');
  select.className = 'srdn-spell-slot-select';
  for (const type of allowed) {
    const option = document.createElement('option');
    option.value = type;
    option.textContent = type;
    select.append(option);
  }
  const result = await LoomDialog.wait({
    window: { title: `${window.Loom?.i18n?.localize?.('SRD5E.Spell.DamageTypeChoose') || 'Choose damage type'} — ${item.name}` },
    content: select,
    buttons: [
      { action: 'cancel', label: localizeSpell('Cancel'), variant: 'ghost', callback: () => null },
      { action: 'roll', label: localizeSpell('Cast'), variant: 'primary', callback: () => select.value },
    ],
  });
  return result || null;
}

// Fallback only: slot level of the latest cast per actor+spell in this client. The primary source
// is the cast card's persisted `castSlotLevel` flag (passed as options.castAtLevel by the damage button).
const lastSpellCastSlotLevel = new Map();

function localizeSpellDamage(key, fallback) {
  const text = window.Loom?.i18n?.localize?.(`SRD5E.Spell.${key}`);
  return text && text !== `SRD5E.Spell.${key}` ? text : fallback;
}

/**
 * Slot level a spell's damage or stress roll uses. The card's persisted castSlotLevel wins. A card
 * without one (a legacy card, options.fromCard) uses the spell's base level and warns that upcast
 * damage cannot be recovered for it. Non-card calls keep the in-session cast level as before.
 */
function resolveSpellSlotLevel(actor, item, options = {}) {
  const idata = item.system || item.data || {};
  const persistedLevel = options.castAtLevel === undefined || options.castAtLevel === null || options.castAtLevel === ''
    ? NaN : Number(options.castAtLevel);
  if (Number.isFinite(persistedLevel) && persistedLevel >= 0) return persistedLevel;
  const baseLevel = Number(idata.spellLevel) || 0;
  if (options.fromCard === true) {
    window.Loom?.showToast?.(localizeSpellDamage('LegacyCardNoUpcast',
      'This card has no stored cast level: the spell base level is used and upcast damage cannot be recovered for it.'), 'warning');
    return baseLevel;
  }
  return lastSpellCastSlotLevel.get(`${actor.id}:${item.id}`) ?? baseLevel;
}

function scaleSpellDamageTerm(term, steps) {
  if (!term || steps <= 0) return '';
  const dice = term.match(/^(\d*)d(\d+)$/i);
  if (dice) return `${(Number(dice[1]) || 1) * steps}d${dice[2]}`;
  if (/^\d+$/.test(term)) return String(Number(term) * steps);
  return '';
}

/**
 * Damage formula for a cast. Cantrips: the highest scalingByCharacterLevel tier at or below
 * characterLevel replaces the base formula. Spells: scaling.perLevel is added once per
 * atSlotLevel step above scaling.fromLevel (SRD "Using a Higher-Level Spell Slot").
 */
function scaleSpellDamageFormula(formula, scaling, slotLevel) {
  const fromLevel = Number(scaling?.fromLevel);
  const step = Math.max(1, Number(scaling?.atSlotLevel) || 1);
  if (!scaling?.perLevel || !Number.isFinite(fromLevel) || !(slotLevel > fromLevel)) return formula;
  const extra = scaleSpellDamageTerm(String(scaling.perLevel).replace(/\s+/g, ''), Math.floor((slotLevel - fromLevel) / step));
  return extra ? `${formula}+${extra}` : formula;
}

export function resolveSpellDamageFormula(idata, { characterLevel = 1, slotLevel = 0 } = {}) {
  const damage = idata?.damage || {};
  // Multi-component spells (e.g. Ice Knife piercing + cold): each component carries its own SRD
  // increment; the cast total is the sum of the scaled components.
  const components = (Array.isArray(damage.components) ? damage.components : []).filter((c) => c?.formula);
  if (components.length) {
    return components.map((c) => scaleSpellDamageFormula(String(c.formula), c.scaling, slotLevel)).join('+');
  }
  let formula = String(damage.formula || '');
  if (!formula) return '';
  const tier = (Array.isArray(damage.scalingByCharacterLevel) ? damage.scalingByCharacterLevel : [])
    .filter((entry) => entry?.formula && Number(entry.level) <= characterLevel)
    .sort((a, b) => Number(a.level) - Number(b.level))
    .pop();
  if (tier) formula = String(tier.formula);
  const scaling = damage.scaling;
  const fromLevel = Number(scaling?.fromLevel);
  const step = Math.max(1, Number(scaling?.atSlotLevel) || 1);
  if (scaling?.perLevel && Number.isFinite(fromLevel) && slotLevel > fromLevel) {
    const extra = scaleSpellDamageTerm(String(scaling.perLevel).replace(/\s+/g, ''), Math.floor((slotLevel - fromLevel) / step));
    if (extra) formula = `${formula}+${extra}`;
  }
  return formula;
}

function hasSpellDamageComponents(idata) {
  return (Array.isArray(idata?.damage?.components) ? idata.damage.components : []).some((c) => c?.formula);
}

/**
 * Per-component damage for a multi-type spell (SRD 5.2, e.g. Flame Strike fire + radiant, Ice Knife
 * piercing + cold). Each component keeps its own type and its scaled, critical-adjusted formula.
 */
function resolveSpellDamageComponents(idata, { slotLevel = 0, critical = false } = {}) {
  return idata.damage.components.filter((c) => c?.formula).map((c) => ({
    type: String(c.type || ''),
    formula: damageRollFormula(scaleSpellDamageFormula(String(c.formula), c.scaling, slotLevel), critical),
  }));
}

/**
 * Splits a rolled multi-type spell total into one amount per component. Dice terms are consumed in
 * formula order; each component's flat modifiers come from its own formula. Returns null when the rolled
 * terms do not match the component formulas or do not add up to the total, so no guessed split is applied.
 */
export function splitSpellDamageComponents(components, terms, total) {
  if (!Array.isArray(components) || !components.length) return null;
  const diceTerms = (Array.isArray(terms) ? terms : []).filter((term) => term?.kind === 'dice');
  let diceIndex = 0;
  let rawSum = 0;
  const amounts = [];
  for (const component of components) {
    const compact = String(component?.formula || '').replace(/\s+/g, '');
    const tokens = [...compact.matchAll(/[+-]?(?:\d*d\d+|\d+)/gi)].map((match) => match[0]);
    if (!tokens.length || tokens.join('') !== compact) return null;
    let amount = 0;
    for (const token of tokens) {
      const sign = token.startsWith('-') ? -1 : 1;
      const body = token.replace(/^[+-]/, '');
      const die = body.match(/^(\d*)d(\d+)$/i);
      if (!die) { amount += sign * Number(body); continue; }
      const term = diceTerms[diceIndex++];
      if (!term || Number(term.faces) !== Number(die[2])) return null;
      const rolls = Array.isArray(term.rolls) ? term.rolls.map(Number) : [];
      const dropped = Array.isArray(term.dropped) ? term.dropped : [];
      amount += sign * rolls.reduce((sum, value, index) => (dropped[index] ? sum : sum + value), 0);
    }
    rawSum += amount;
    amounts.push({ type: String(component.type || ''), amount: Math.max(0, amount) });
  }
  if (diceIndex !== diceTerms.length || rawSum !== Number(total)) return null;
  return amounts;
}

/**
 * Applies a multi-type spell's components one by one through the same Resistance/Vulnerability/Immunity
 * and damage-threshold pipeline. Half on save is applied to each component (SRD: "half as much damage").
 * Returns the summed HP loss and a per-type label, or null for single-type spells (legacy path).
 */
function resolveComponentDamageOutcome(components, traits, threshold, halfOnSave) {
  if (!Array.isArray(components) || !components.length) return null;
  let amount = 0;
  const parts = [];
  for (const component of components) {
    const type = String(component?.type || '');
    const raw = Math.max(0, Math.floor(Number(component?.amount) || 0));
    const dealt = halfOnSave ? Math.floor(raw / 2) : raw;
    const thresholdResult = applyDamageThreshold(dealt, threshold);
    const traitResult = thresholdResult.blocked ? { amount: 0, label: '' } : applyDamageTraits(thresholdResult.amount, traits, type);
    const label = thresholdResult.blocked ? `below damage threshold (${thresholdResult.threshold})` : traitResult.label;
    amount += traitResult.amount;
    parts.push(`${type || 'untyped'} ${traitResult.amount}${label ? ` ${label}` : ''}`);
  }
  return { amount, label: parts.join(' / ') };
}

export async function rollSpellDamage(actor, item, options = {}) {
  if (!actor || !item) return null;
  const idata = withPtSpellMechanics(item.system || item.data || {});
  // SRD "Spells Cast from Items": lowest caster level, so an item's cantrip does not scale.
  const characterLevel = idata.itemCast ? 1 : Number(actor.systemData?.details?.level) || 1;
  const slotLevel = resolveSpellSlotLevel(actor, item, options);
  const multiType = hasSpellDamageComponents(idata);
  const potentBonus = multiType ? 0 : potentSpellcastingBonus(actor.items || [], idata,
    actor.systemData?.abilities?.wis?.modifier);
  const improvedPotentTempHp = potentBonus ? improvedPotentSpellcastingTempHp(actor.items || [], idata,
    actor.systemData?.abilities?.wis?.modifier) : 0;
  const heldDice = await delayedBlastDice(actor, item);
  if (heldDice === null) return null;
  const spellFormula = resolveSpellDamageFormula(idata, { characterLevel, slotLevel });
  const baseFormula = foeSlayerFormula(actor.items || [], item.name, spellFormula && heldDice ? `${spellFormula}+${heldDice}d6` : spellFormula);
  const abilityBonus = baseFormula && spellDamageAddsAbility(idata)
    ? abilityModifierOf(actor.systemData, spellcastingStats(actor.systemData || {}, idata, actor.items || [], window.Loom?.combat).ability) : 0;
  const formula = addFlatBonus(baseFormula && potentBonus ? `${baseFormula} + ${potentBonus}` : baseFormula, abilityBonus);
  if (!formula) {
    globalThis.Loom?.showToast?.(`No damage formula configured for ${item.name || 'this spell'}.`, 'info');
    return null;
  }
  // Multi-type spells carry one type per component (Flame Strike: fire + radiant); the single
  // top-level damage.type is only the first component and is not used for them.
  let type = multiType ? '' : (idata.damage?.type || '');
  const typeChoices = SPELL_DAMAGE_TYPE_CHOICES[item.name] || idata.damage?.typeChoices;
  if (!multiType && !type && typeChoices) {
    type = await chooseSpellDamageType(item, typeChoices);
    if (!type) return null;
  }
  const saveInfo = getSpellSaveInfo(withSummarisedSpellSave(item.name, idata));
  const isAttack = isSpellAttackItem(idata);
  const critical = await resolveAutomaticCritical(options, typeof options.critical === 'boolean' ? options.critical : isCriticalHeld());
  const components = multiType ? resolveSpellDamageComponents(idata, { slotLevel, critical }) : null;
  let featureBonuses = spellDamageFeatureBonuses(actor.items || [], idata, components ? components.map((c) => c.type) : [type],
    { cha: abilityModifierOf(actor.systemData, 'cha'), int: abilityModifierOf(actor.systemData, 'int') });
  const projectiles = projectilesOf(actor, item, idata, { castAtLevel: slotLevel });
  // SRD: these features add to one damage roll of the spell, so with several rays the player says which one.
  if (projectiles?.attack && featureBonuses.some((bonus) => bonus.once)) {
    const names = featureBonuses.filter((bonus) => bonus.once).map((bonus) => `${bonus.label} +${bonus.value}`).join(', ');
    if (!await grappleConfirm(item.name, localizeSpellDamage('OnceBonusPrompt', 'Add {bonus} to this ray? It applies to one damage roll of the spell.').replace('{bonus}', names),
      localizeSpellDamage('OnceBonusAdd', 'Add'), 'Cover')) featureBonuses = featureBonuses.filter((bonus) => !bonus.once);
  }
  const darts = projectiles && !projectiles.attack && options.targetBound !== true ? await allocateProjectiles(item, projectiles) : undefined;
  if (darts === null) return null;
  const featureBonus = featureBonuses.reduce((sum, bonus) => sum + bonus.value, 0);
  if (components) components[0].formula = addFlatBonus(components[0].formula, featureBonus);
  let finalFormula = components ? components.map((c) => c.formula).join('+') : damageRollFormula(addFlatBonus(formula, featureBonus), critical);
  const potentCantrip = hasPotentCantrip(actor.items || [], idata);
  const saveEffect = saveInfo ? spellSaveDamageEffect(withSummarisedSpellSave(item.name, idata)) : 'none';
  // Attack + save spells (Ice Knife): the save only avoids the components after the attack's own damage.
  const saveNegates = potentCantrip || saveEffect !== 'negates' ? '' : !isAttack ? 'all' : components?.length > 1 ? 'extra' : '';
  const saveAffectsDamage = saveEffect !== 'none' && (!isAttack || saveNegates === 'extra');
  const overchannelled = await claimOverchannel(actor, idata, slotLevel);
  if (overchannelled) {
    finalFormula = maximizeFormula(finalFormula);
    for (const component of components || []) component.formula = maximizeFormula(component.formula);
  }
  const typeSuffix = components
    ? ` (${components.map((c) => c.type).filter(Boolean).join(' + ')})`
    : (type ? ` (${type})` : '');
  // An unlinked token has its own Hit Points, so the drain heals that token and not its base actor.
  const drainCast = spellDrainsHalf(idata)
    ? (await combatEffectContextForCurrentActor(actor.id))?.cast || await getAttackerCast(actor.id) : null;
  const drain = !spellDrainsHalf(idata) ? null
    : drainCast && drainCast.isLinked !== true ? { id: String(drainCast.id) } : { id: String(actor.id), isActor: true };
  // Darts strike together: one roll per target for all of its darts. The feature bonus goes to the first one only.
  const rolls = darts ? darts.map(({ target, count }, index) => {
    const all = addFlatBonus(repeatFormula(formula, count), index ? 0 : featureBonus);
    return { formula: overchannelled ? maximizeFormula(all) : damageRollFormula(all, critical), count, targetId: String(target?.id || target || '') };
  }) : [{ formula: finalFormula, targetId: options.targetBound === true && options.targetId ? String(options.targetId) : '' }];
  for (const [index, entry] of rolls.entries()) window.Loom.dispatchRoll({
    formula: entry.formula,
    actorId: actor.id,
    mode: 'public',
    meta: { label: `Spell Damage: ${item.name}${potentBonus ? ` (+${potentBonus} Potent Spellcasting)` : ''}${entry.count ? ` ×${entry.count}` : ''}${(index ? [] : featureBonuses).map((bonus) => ` (${bonus.value > 0 ? '+' : ''}${bonus.value} ${bonus.label})`).join('')}${overchannelled ? ` (${localizeClassFeature('Overchannel')})` : ''}${critical ? ' (Critical!)' : ''}${typeSuffix}`,
      ...(options.halfOnSave === true ? { isHalfOnSave: true } : {}),
      ...(potentBonus ? { potentSpellcastingBonus: potentBonus } : {}), srd5eDamage: {
      type, critical,
      ...(saveAffectsDamage ? { saveAbility: saveInfo.ability } : {}),
      ...(saveAffectsDamage && (saveEffect === 'half' || potentCantrip) ? { halfOnSuccessfulSave: true } : {}),
      ...(saveNegates ? { saveNegates } : {}),
      ...((isAttack || (options.targetBound === true && options.targetId)) && options.halfOnSave !== true ? { attack: true } : {}),
      ...(improvedPotentTempHp > 0 ? { improvedPotentSpellcastingTempHp: improvedPotentTempHp, sourceActorId: String(actor.id) } : {}),
      ...(components ? { components } : {}),
      ...(saveAffectsDamage && options.saveSource ? { saveSource: String(options.saveSource) } : {}),
      ...(drain ? { drain } : {}),
      ...(entry.targetId ? { targetBound: true, targetId: entry.targetId } : {}),
    } },
  });
  return { pending: true, formula: rolls[0].formula };
}

/**
 * Rolls one of a spell's triggered damage entries (damage.triggered[index]) as its own roll, separate
 * from the cast and from the main damage button (e.g. Wall of Ice passage damage). The slot level scales
 * the entry like the main damage (scaling.perLevel per atSlotLevel above fromLevel). An entry with
 * addSpellcastingModifier adds the caster's spellcasting ability modifier at roll time (SRD Grasping Hand);
 * that is a flag on the entry, never part of its stored formula.
 */
export async function rollSpellTriggeredDamage(actor, item, index, options = {}) {
  if (!actor || !item) return null;
  const idata = item.system || item.data || {};
  const entries = Array.isArray(idata.damage?.triggered) ? idata.damage.triggered : [];
  const entry = entries[Number(index)];
  if (!entry?.formula) {
    globalThis.Loom?.showToast?.(`No triggered damage configured for ${item.name || 'this spell'}.`, 'info');
    return null;
  }
  const slotLevel = resolveSpellSlotLevel(actor, item, options);
  let formula = scaleSpellDamageFormula(String(entry.formula), entry.scaling, slotLevel);
  let modifierNote = '';
  if (entry.addSpellcastingModifier === true) {
    const sd = actor.systemData || {};
    const { ability } = spellcastingStats(sd, idata, actor.items || [], window.Loom?.combat);
    const abilityData = sd.abilities?.[ability] || {};
    const modifier = Number.isFinite(Number(abilityData.modifier))
      ? Number(abilityData.modifier) : Math.floor(((Number(abilityData.value) || 10) - 10) / 2);
    if (modifier) formula = `${formula}${modifier > 0 ? '+' : ''}${modifier}`;
    modifierNote = ' + spellcasting modifier';
  }
  const type = String(entry.type || '');
  const finalFormula = damageRollFormula(formula, false);
  window.Loom.dispatchRoll({
    formula: finalFormula,
    actorId: actor.id,
    mode: 'public',
    meta: { label: `Triggered Damage: ${item.name} — ${entry.label || 'effect'}${modifierNote}${type ? ` (${type})` : ''}`, srd5eDamage: {
      type, critical: false,
      ...(options.targetBound === true && options.targetId ? { targetBound: true, targetId: String(options.targetId) } : {}),
    } },
  });
  return { pending: true, formula: finalFormula };
}

/**
 * Optional Wish stress roll from the Wish chat card (damage.stress on the spell). The stress formula is
 * multiplied per spell level (1d10 Necrotic per level of the cast). It is never run automatically: the
 * card draws the button only, and this roll happens only when the button is clicked.
 */
export async function rollWishStress(actor, item, options = {}) {
  if (!actor || !item) return null;
  const idata = item.system || item.data || {};
  const stress = idata.damage?.stress;
  if (!stress?.formula) {
    globalThis.Loom?.showToast?.(`No stress configured for ${item.name || 'this spell'}.`, 'info');
    return null;
  }
  const slotLevel = resolveSpellSlotLevel(actor, item, options);
  const formula = scaleSpellDamageTerm(String(stress.formula).replace(/\s+/g, ''), slotLevel);
  if (!formula) {
    globalThis.Loom?.showToast?.(`No stress to roll at level ${slotLevel}.`, 'info');
    return null;
  }
  const type = String(stress.type || '');
  window.Loom.dispatchRoll({
    formula: damageRollFormula(formula, false),
    actorId: actor.id,
    mode: 'public',
    meta: { label: `Wish Stress: ${item.name} (level ${slotLevel})${type ? ` (${type})` : ''}`, srd5eDamage: {
      type, critical: false,
    } },
  });
  return { pending: true, formula };
}

/**
 * Casts a spell: consumes a slot at its level (cantrips are free/unlimited —
 * SRD rule), posts a chat card with the spell's stat block (DC/attack/
 * concentration), and rolls the save DC as informational text (the target
 * makes the actual save, not the caster — no auto-apply). Level-up slots
 * ("cast at a higher level") aren't modeled yet — always consumes at the
 * spell's own level.
 */
export async function rollSpellHealing(actor, item, options = {}) {
  if (!actor || !item) return null;
  const idata = withPtSpellMechanics(item.system || item.data || {});
  const slotLevel = resolveSpellSlotLevel(actor, item, options);
  const sd = actor.systemData || {};
  const spellStats = spellcastingStats(sd, idata, actor.items || [], window.Loom?.combat);
  const abilityData = sd.abilities?.[spellStats.ability] || {};
  const abilityMod = Number.isFinite(Number(abilityData.modifier))
    ? Number(abilityData.modifier)
    : Math.floor(((Number(abilityData.value) || 10) - 10) / 2);
  const baseFormula = resolveSpellHealingFormula({ ...idata, name: item.name }, { slotLevel, abilityMod });
  const { formula, casterHealing } = baseFormula
    ? clericHealing(actor.items || [], baseFormula, { slotLevel: Number(idata.spellLevel) > 0 ? slotLevel : 0, itemCast: !!idata.itemCast })
    : { formula: null, casterHealing: 0 };
  if (!formula) {
    globalThis.Loom?.showToast?.(`No healing formula configured for ${item.name || 'this spell'}.`, 'info');
    return null;
  }
  const targets = window.Loom?.user?.targets || [];
  const boundTargetId = options.targetId || (targets.length === 1 ? (targets[0].castId || targets[0].id) : '');
  window.Loom.dispatchRoll({
    formula,
    actorId: actor.id,
    mode: 'public',
    meta: {
      label: `Healing: ${item.name}`,
      srd5eHeal: {
        targetBound: !!boundTargetId,
        ...(casterHealing ? { casterHealing, casterActorId: String(actor.id) } : {}),
        ...(boundTargetId ? { targetId: String(boundTargetId) } : {}),
      },
    },
  });
  return { pending: true, formula };
}

export async function rollActorSave(record, ability, dc, targetName = '', cast = null, fromSpell = false, { source = '', ignoresCover = false } = {}) {
  const sd = record.type === 'character' ? await preparedCharacterData(record) : record.systemData || {};
  const save = sd.saves?.[ability];
  let mod = Number(save?.total ?? sd.abilities?.[ability]?.modifier ?? 0) + await auraOfProtectionBonus(record.actorId || record.id)
    + (Number(sd.resources?.exhaustion) > 0 ? exhaustionD20Penalty(sd.resources.exhaustion) : 0);
  const name = targetName || record.name || 'Target';
  const ablLabel = ABILITY_LABELS[ability] || ability.toUpperCase();
  const items = record.items || [];
  // An unlinked token keeps its own conditions; the base actor's would leak in from its other tokens.
  const conditions = cast && cast.isLinked !== true ? cast.statusMarkers || []
    : [...new Set([...(cast?.statusMarkers || []), ...await getActorConditions(record.id)])];
  const saveState = getSaveConditionOutcome(ability, conditions, sd.resources?.exhaustion, !!sd.attributes?.armor?.penalty,
    { items, dangerSense: hasDangerSense(items) });
  const saveLink = source && cast?.id ? { source, castId: String(cast.id) } : {};
  if (saveState.autoFail) {
    return window.Loom.chat.post({
      speaker: window.Loom.chat.author({ actor: record }),
      content: `Save: ${ablLabel} — automatic failure`,
      flags: { srd5e: { name: `${name} — Save: ${ablLabel}`, description: '<span style="color:#ef4444">Automatic failure (condition)</span>',
        ...(saveLink.source ? { failedSave: { ...saveLink, dc } } : {}) } },
    });
  }
  const coverBonus = ignoresCover ? 0 : await getSaveCoverBonus(ability, conditions, name);
  if (coverBonus === null) return null;
  mod += coverBonus;
  const dodgeActive = ability === 'dex' && dodgeRecordCanAffect({
    record: sd.srd5eDodgeRecord, currentTurn: activeSpellSlotTurn(window.Loom?.combat), conditions,
    walkSpeed: Number(sd.attributes?.movement?.effective?.walk ?? sd.attributes?.movement?.walk ?? 0),
  });
  const advantage = resolveAdvantageSources(Number(!!saveState.advantage) + Number(dodgeActive)
    + Number(fromSpell && hasItemAdvantage(items, 'spell-saves')), Number(!!saveState.disadvantage));
  const die = advantage > 0 ? '2d20kh1' : advantage < 0 ? '2d20kl1' : '1d20';
  const formula = mod !== 0 ? `${die} ${mod > 0 ? '+' : '-'} ${Math.abs(mod)}` : die;
  const inspiration = await activeBardicInspiration(record.id);
  const monkLevel = Math.max(0, ...(items || []).filter((item) => item.type === 'class'
    && (item.system || item.data || {}).classIdentifier === 'monk')
    .map((item) => Number((item.system || item.data || {}).levels) || 0));
  const disciplined = monkLevel >= 14 && (items || []).some((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'monk'
    && classFeatureIdentifier((item.system || item.data || {})) === 'disciplined-survivor');
  const focus = (items || []).find((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'monk'
    && classFeatureIdentifier((item.system || item.data || {})) === 'monks-focus');
  const focusUses = focus && monkLevel >= 2 ? syncMonkFocusUses((focus.system || focus.data || {}).uses || {}, monkLevel) : null;
  const fighterLevel = fighterClassLevel(items);
  const indomitable = (items || []).find((item) => item.type === 'feature'
    && (item.system || item.data || {}).classIdentifier === 'fighter'
    && classFeatureIdentifier((item.system || item.data || {})) === 'indomitable');
  const indomitableUses = indomitable ? syncedFighterFeatureUses(indomitable.system || indomitable.data || {}, fighterLevel) : null;
  const stroke = ownedStrokeOfLuck(items);
  return window.Loom.dispatchRoll({
    formula,
    actorId: record.id,
    mode: 'public',
    meta: {
      label: `${name} \u2014 Save: ${ablLabel}`,
      actorId: record.id,
      srd5eTestType: 'saving-throw',
      srd5eAbilityKey: ability,
      srd5eRollAdvantage: advantage,
      srd5eCheckBonus: mod,
      ...(fighterLevel >= 9 && indomitable && (Number(indomitableUses?.value) || 0) > 0
        ? { srd5eIndomitableAvailable: true } : {}),
      ...(disciplined && (Number(focusUses?.value) || 0) > 0 ? { srd5eDisciplinedSurvivorAvailable: true } : {}),
      ...(stroke && strokeOfLuckUses(stroke).value > 0 ? { srd5eStrokeOfLuckAvailable: true } : {}),
      ...(inspiration ? { srd5eBardicInspiration: { effectId: inspiration.id, die: inspiration.die } } : {}),
      srd5eSave: { ability, dc, ...saveLink },
      dc,
    },
  });
}

export async function rollSpellSave(ability, dc, fromSpell = false, options = {}) {
  const targets = window.Loom?.user?.targets || [];
  if (!targets.length) {
    const char = window.Loom?.user?.character;
    if (char) {
      const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(char.id)}?populate=true`);
      return rollActorSave(actor || char, ability, dc, '', null, fromSpell, options);
    }
    window.Loom?.showToast?.('Select target tokens to roll saving throw.', 'info');
    return null;
  }
  for (const t of targets) {
    const castId = typeof t === 'string' ? t : t?.id;
    if (!castId) continue;
    try {
      const cast = await window.Loom.api.get(`/cast/${castId}`);
      if (!cast) continue;
      const isLinked = cast.isLinked === true;
      const record = isLinked && cast.actorId ? await window.Loom.api.get(`/actors/${cast.actorId}?populate=true`) : cast;
      if (!record) continue;
      await rollActorSave(record, ability, dc, cast.name || record.name, cast, fromSpell, options);
    } catch (e) {
      console.error('[srd5e] rollSpellSave failed for cast:', e);
    }
  }
}

export async function castSpell(actor, item, options = {}) {
  if (!actor || !item) return null;
  const sd = actor.systemData;
  const idata = withPtSpellMechanics(item.system || item.data || {});
  if (!canCastSpellsDuringRage(actor.items || [])) {
    globalThis.Loom?.showToast?.(localizeClassFeature('RageCannotCastSpells'), 'warning');
    return null;
  }
  const level = idata.spellLevel ?? 0;
  const wizardLevel = Math.max(0, ...(actor.items || []).filter((entry) => entry.type === 'class'
    && (entry.system || entry.data || {}).classIdentifier === 'wizard')
    .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
  const spellMasteryFeature = wizardLevel >= 18 ? (actor.items || []).find((entry) => entry.type === 'feature'
    && (entry.system || entry.data || {}).classIdentifier === 'wizard'
    && classFeatureIdentifier((entry.system || entry.data || {})) === 'spell-mastery') : null;
  const spellMasteryData = spellMasteryFeature?.system || spellMasteryFeature?.data || {};
  const spellMasteryIds = [spellMasteryData.levelOneSpellId, spellMasteryData.levelTwoSpellId].filter(Boolean).map(String);
  const isSpellMasterySpell = spellMasteryIds.includes(String(item.id)) && Number(level) > 0;
  const signatureFeature = wizardLevel >= 20 ? (actor.items || []).find((entry) => entry.type === 'feature'
    && (entry.system || entry.data || {}).classIdentifier === 'wizard'
    && classFeatureIdentifier((entry.system || entry.data || {})) === 'signature-spells') : null;
  const signatureData = signatureFeature?.system || signatureFeature?.data || {};
  const isSignatureSpell = Number(level) === 3 && canUseWizardSignatureSpell(signatureData, item.id);
  const castModes = wizardSpellCastOptions({ ...idata, ...((isSpellMasterySpell || isSignatureSpell) ? { prepared: true } : {}) }, wizardLevel);
  if (options.ritual === true && !castModes.canCastAsRitual) {
    globalThis.Loom?.showToast?.(localizeSpell('WizardRitualUnavailable'), 'warning');
    return null;
  }
  if (options.ritual !== true && !castModes.canCastNormally) {
    globalThis.Loom?.showToast?.(localizeSpell('WizardSpellNotPrepared'), 'warning');
    return null;
  }
  const isMysticArcanum = Number(idata.mysticArcanumCircle) > 0
    && Number(idata.mysticArcanumCircle) === Number(level)
    && idata.sourceClassIdentifier === 'warlock';
  const spellStats = spellcastingStats(sd, idata, actor.items || [], window.Loom?.combat);

  if (sd.attributes?.armor?.canCastSpells === false) {
    globalThis.Loom?.showToast?.('Wearing armor you are not proficient with — you can\'t cast spells.', 'warning');
    return null;
  }

  // SRD (Spellcasting, "Rituals"): magia ritual preparada não gasta slot
  // (leva 10min a mais, não rastreado aqui — narrativo). Simplificação
  // assumida: usa a regra geral (precisa `prepared: true`), não replica a
  // exceção do Wizard (ritual direto do grimório sem preparar).
  const isFreeRitual = options.ritual === true && castModes.canCastAsRitual;
  const isFreeScroll = !!options.free;
  if (Number(idata.mysticArcanumCircle) > 0 && !isMysticArcanum) {
    globalThis.Loom?.showToast?.(localizeSpell('MysticArcanumInvalid'), 'warning');
    return null;
  }
  if (isMysticArcanum && (Number(idata.uses?.value) || 0) <= 0) {
    globalThis.Loom?.showToast?.(localizeSpell('NoEligibleSlots'), 'warning');
    return null;
  }
  let featureFreeCast = false;
  let featureFreeCastSource = item;
  let signatureFreeCast = false;
  let wizardSpellMasteryFreeCast = false;
  let naturalRecoveryFreeCast = false;
  let selectedSlot = null;
  let spellSlotTurn = null;
  let spellSlotTurnOverride = false;

  const hasAvailableSlot = Object.entries(sd.resources?.spellSlots || {}).some(([slotLevel, slot]) => Number(slotLevel) >= level && (Number(slot?.value) || 0) > 0)
    || (sd.resources?.pactMagic && !sd.resources.pactMagic.needsReview
      && Number(sd.resources.pactMagic.spellLevel) >= level && (Number(sd.resources.pactMagic.value) || 0) > 0);
  const isRangerFavoredEnemySpell = isHuntersMark(item.name)
    && Array.isArray(idata.classes) && idata.classes.includes('ranger');
  const rangerFeature = isRangerFavoredEnemySpell
    ? (actor.items || []).find((entry) => entry.type === 'feature'
      && (entry.system || entry.data || {}).classIdentifier === 'ranger'
      && classFeatureIdentifier((entry.system || entry.data || {})) === 'favored-enemy')
    : null;
  const rangerFeatureUses = rangerFeature?.system?.uses || rangerFeature?.data?.uses;
  const hasRangerFavoredEnemyUses = Number(rangerFeatureUses?.max) > 0 && Number(rangerFeatureUses?.value) > 0;
  const hasMagicInitiateUses = !!idata.magicInitiate?.freeCast && (Number(idata.uses?.value) || 0) > 0;
  if (level > 0 && (hasMagicInitiateUses || hasRangerFavoredEnemyUses) && !isFreeScroll && !isFreeRitual) {
    const freeLabel = hasRangerFavoredEnemyUses ? 'RangerFavoredEnemyFreeCast' : 'MagicInitiateFreeCast';
    if (hasRangerFavoredEnemyUses) featureFreeCastSource = rangerFeature;
    if (!hasAvailableSlot) featureFreeCast = true;
    else {
      const castMode = await chooseFeatureSpellCastMode(item, freeLabel);
      if (!castMode) return null;
      featureFreeCast = castMode === 'free';
    }
  }

  if (level > 0 && !isFreeScroll && !isFreeRitual && !featureFreeCast
    && !options.castAtLevel && (isSpellMasterySpell || isSignatureSpell)) {
    const canUseSlot = hasAvailableSlot;
    if (!canUseSlot) {
      featureFreeCast = true;
      signatureFreeCast = isSignatureSpell;
      wizardSpellMasteryFreeCast = isSpellMasterySpell;
    } else {
      const mode = await chooseFeatureSpellCastMode(item, isSpellMasterySpell ? 'WizardSpellMasteryCastFree' : 'WizardSignatureSpellCastFree');
      if (!mode) return null;
      if (mode === 'free') {
        featureFreeCast = true;
        signatureFreeCast = isSignatureSpell;
        wizardSpellMasteryFreeCast = isSpellMasterySpell;
      }
    }
  }

  if (!isFreeScroll && !isFreeRitual && !featureFreeCast && !options.castAtLevel && naturalRecoveryCastAvailable(actor, item)) {
    const mode = hasAvailableSlot ? await chooseFeatureSpellCastMode(item, 'NaturalRecoveryFreeCast') : 'free';
    if (!mode) return null;
    naturalRecoveryFreeCast = mode === 'free';
    featureFreeCast = naturalRecoveryFreeCast;
  }

  if (level > 0 && !isMysticArcanum && !isFreeRitual && !isFreeScroll && !featureFreeCast) {
    selectedSlot = options.slotPool && options.castAtLevel
      ? { pool: options.slotPool, level: Number(options.castAtLevel) }
      : await chooseSpellSlot(actor, item, level);
    if (!selectedSlot) return null;
    const available = selectedSlot.pool === 'pact'
      ? sd.resources?.pactMagic?.value
      : sd.resources?.spellSlots?.[selectedSlot.level]?.value;
    if (selectedSlot.level < level || (Number(available) || 0) <= 0) {
      globalThis.Loom?.showToast?.(localizeSpell('NoEligibleSlots'), 'warning');
      return null;
    }
    spellSlotTurn = activeSpellSlotTurn(window.Loom?.combat);
    if (spellSlotTurn && sameSpellSlotTurn(sd.resources?.spellSlotTurnSpent, spellSlotTurn)) {
      if (!window.Loom?.user?.isGM) {
        globalThis.Loom?.showToast?.(localizeSpell('OneSpellSlotPerTurnBlocked'), 'warning');
        return null;
      }
      const message = document.createElement('p');
      message.textContent = localizeSpell('OneSpellSlotPerTurnOverridePrompt');
      const confirmed = await LoomDialog.wait({
        window: { title: localizeSpell('OneSpellSlotPerTurnTitle') },
        content: message,
        buttons: [
          { action: 'cancel', label: localizeSpell('Cancel'), variant: 'ghost', callback: () => false },
          { action: 'override', label: localizeSpell('OneSpellSlotPerTurnOverride'), variant: 'primary', callback: () => true },
        ],
      });
      if (confirmed !== true) return null;
      spellSlotTurnOverride = true;
    }
  }

  // Spells cast from a magic item use the level the item gives (options.itemCastLevel), never a slot.
  const castLevel = selectedSlot ? Number(selectedSlot.level) : Number(options.itemCastLevel ?? level) || 0;
  const targetLimit = spellTargetLimit(idata, castLevel);
  const marked = targetIds();
  if (targetLimit !== null && marked.length > targetLimit && !await grappleConfirm(item.name,
    localizeSpellDamage('TooManyTargets', '{marked} targets marked, but this casting reaches {limit}. Cast anyway? Its effect goes to the first {limit}.')
      .replaceAll('{limit}', String(targetLimit)).replace('{marked}', String(marked.length)), localizeSpell('Cast'), 'Spellcasting')) return null;

  // Effects must have their Loom templates before any use or slot is spent.
  if (!await itemEffectsReady(item)) return null;

  // Validate the complete cast before spending any use or slot.
  if (isFreeScroll || (featureFreeCast && !signatureFreeCast && !wizardSpellMasteryFreeCast && !naturalRecoveryFreeCast) || isMysticArcanum) {
    const usable = await consumeUse(actor, featureFreeCast ? featureFreeCastSource : item);
    if (!usable) return null;
  }
  if (naturalRecoveryFreeCast) {
    const latest = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    if (!naturalRecoveryCastAvailable(latest, item)) {
      globalThis.Loom?.showToast?.(localizeSpell('NoEligibleSlots'), 'warning');
      return null;
    }
    await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, {
      flags: { ...latest.flags, srd5e: { ...latest.flags?.srd5e, naturalRecoveryCastUsed: true } },
    });
  }
  if (signatureFreeCast && signatureFeature?.id) {
    const latestUses = signatureData.signatureSpellUses || {};
    if (!canUseWizardSignatureSpell({ ...signatureData, signatureSpellUses: latestUses }, item.id)) {
      globalThis.Loom?.showToast?.(localizeSpell('NoEligibleSlots'), 'warning');
      return null;
    }
    await window.Loom.api.put(`/items/${signatureFeature.id}`, { data: {
      ...signatureData,
      signatureSpellUses: { ...latestUses, [String(item.id)]: 1 },
    } });
  }
  if (selectedSlot) {
    const path = selectedSlot.pool === 'pact'
      ? 'system.resources.pactMagic.value'
      : `system.resources.spellSlots.${selectedSlot.level}.value`;
    const current = selectedSlot.pool === 'pact'
      ? Number(sd.resources.pactMagic.value) || 0
      : Number(sd.resources.spellSlots?.[selectedSlot.level]?.value) || 0;
    const turnRecord = spellSlotTurn ? spellSlotTurnSpendRecord(spellSlotTurn, {
      spellId: item.id, overridden: spellSlotTurnOverride, userId: window.Loom?.user?.id,
    }) : null;
    await actor.update({
      [path]: current - 1,
      ...(turnRecord ? { 'system.resources.spellSlotTurnSpent': turnRecord } : {}),
    });
  }

  // Concentration + a mechanical effect (Passo 4 — see schema.mjs's note on
  // `durationRounds`/`bonuses` on the spell item): applies the effect for
  // `durationRounds` rounds and remembers which spell it came from so a
  // failed concentration save (rollConcentrationSave) can find and remove
  // it. Every other spell (durationRounds === 0, i.e. every spell until a
  // GM fills those fields in) is unaffected — same as before this existed.
  if (idata.concentration) {
    const concentrationId = createCombatEffectOperationId('concentration');
    const previousOrigin = sd.resources?.concentratingOn;
    if (previousOrigin) await removeItemEffects({ id: previousOrigin });
    const changes = bonusesToChanges(idata.bonuses);
    if (changes.length && Number(idata.durationRounds) > 0) {
      await applyTemporaryEffect(actor, { changes, duration: Number(idata.durationRounds), origin: item.id, label: `${item.name} (Concentration)` });
    }
    await actor.update({
      'system.resources.concentrating': true,
      'system.resources.concentratingOn': item.id,
      'system.resources.concentrationId': concentrationId,
      // shortcut: a player recasting the same spell on the same target waits for the GM client to clear the old effect.
      ...(isDelayedBlast(item.name) ? { 'system.resources.delayedBlast': { spellId: String(item.id), concentrationId, dice: 0, turns: [] } } : {}),
      'system.resources.concentrationSaveAttemptId': '',
      'system.resources.concentrationSaveAttemptIds': [],
    });
    if (isHuntersMark(item.name)) await markHuntersTarget(actor);
    await endConcentrationEffects({ id: actor.id, systemData: { resources: { ...sd.resources, concentrating: true, concentrationId } } });
  }

  // Apply Active Effects declared on the spell (Loom.effects.apply native architecture)
  if (Array.isArray(idata.effects) && idata.effects.length) {
    const selfOnly = /^(?:self|pessoal)\b/i.test(String(idata.range || ''));
    const castIds = options.targetCastId ? [options.targetCastId] : selfOnly ? [] : marked.slice(0, targetLimit ?? undefined);
    if (options.targetActorId) await applySpellOrItemEffects(actor, item, { targetActorId: options.targetActorId, castLevel });
    else if (!effectNeedsFailedSave(idata)) {
      for (const targetCastId of castIds) await applySpellOrItemEffects(actor, item, { targetCastId, castLevel });
      if (!castIds.length && effectDefaultsToCaster(idata, castLevel)) await applySpellOrItemEffects(actor, item, { targetActorId: actor.id, castLevel });
    }
  }

  const castKey = `${actor.id}:${item.id}`;
  if (selectedSlot || options.itemCastLevel != null) lastSpellCastSlotLevel.set(castKey, castLevel);
  else lastSpellCastSlotLevel.delete(castKey);

  const dc = spellStats.dc;
  const attack = spellStats.attackBonus;
  const saveInfo = getSpellSaveInfo(withSummarisedSpellSave(item.name, idata), spellStats);
  const parts = [`Level ${castLevel === 0 ? 'Cantrip' : castLevel}`];
  if (selectedSlot) parts.push(`${selectedSlot.pool === 'pact' ? localizeSpell('PactMagic') : localizeSpell('Spellcasting')} slot level ${selectedSlot.level}`);
  if (idata.concentration) parts.push('Concentration');
  if (isFreeRitual) parts.push(localizeSpell('RitualCastNotice'));
  if (idata.itemCast) parts.push(`${localizeItemSpell('CastFromItem', 'Cast from')} ${idata.itemCast.source || ''}`.trim());
  parts.push(`Save DC ${dc}`, `Attack ${attack >= 0 ? '+' : ''}${attack}`);
  const gain = upcastNote(idata, item.name, castLevel);
  if (gain) parts.push(gain);

  const castRange = parseCastRange(idata);
  window.Loom?.itemUsed?.(actor.id, idata.itemCast?.sourceItemId || item.id, castRange ? { range: castRange } : undefined);

  const card = await window.Loom.chat.post({
    speaker: window.Loom.chat.author({ actor }),
    content: `Casts ${item.name}`,
    flags: {
      srd5e: {
        name: `${actor.name} — Casts ${item.name}`,
        isSpellCast: true,
        actorId: actor.id,
        itemId: item.id,
        // Slot level spent by this cast, persisted on the card so the damage roll survives a reload
        // or a roll from another client. Free casts store the spell's own level (no upcast).
        castSlotLevel: castLevel,
        ...(idata.itemCast ? { itemSpell: idata.itemCast } : {}),

        saveDC: saveInfo?.dc ?? dc,

        saveAbility: saveInfo?.ability ?? '',
        ...(spellSaveIgnoresCover(idata) ? { saveIgnoresCover: true } : {}),

        isHalfOnSave: saveInfo?.isHalfOnSave ?? false,

        hasAttack: isSpellAttackItem(idata),

        hasDamage: !!(idata.damage?.formula || (Array.isArray(idata.damage?.parts) && idata.damage.parts.length)),

        hasHealing: isSpellHealingItem(idata, item.name),
        ...(spellSlotTurnOverride ? { spellSlotTurnOverride: {
          combatId: spellSlotTurn.combatId, round: spellSlotTurn.round, castId: spellSlotTurn.castId,
          userId: String(window.Loom?.user?.id || ''), spellId: String(item.id),
        } } : {}),
        // The bonus dice of Elemental Weapon go on the weapon, not on a damage roll of the spell.
        hasDamage: !!idata.damage?.formula && !weaponSpellBonus(item.name, castLevel),
        // The effect waits for the saves: the card applies it to the targets that failed.
        hasSaveEffect: !!idata.effects?.length && effectNeedsFailedSave(idata),
        // Optional stress button (Wish): the card draws it only when the spell defines damage.stress.
        hasWishStress: !!idata.damage?.stress?.formula,
        // Labels of the spell's triggered damage entries; the card draws one button per index.
        triggeredDamage: (Array.isArray(idata.damage?.triggered) ? idata.damage.triggered : []).map((entry) => String(entry?.label || '')),
        description: `<div>${parts.join(' &middot; ')}</div>${idata.description ? `<div style="margin-top:4px;font-style:italic">${idata.description}</div>` : ''}`,
      },
    },
  });
  const tempHp = spellTempHpFormula(idata, castLevel);
  if (tempHp) await applyTempHp(actor, evaluateDamageFormula(tempHp));
  const weaponBonus = weaponSpellBonus(item.name, castLevel);
  if (weaponBonus) await enchantWeapon(actor, item, weaponBonus);
  return card;
}

function targetIds() {
  return (window.Loom?.user?.targets || []).map((target) => String(target?.castId || target?.id || target || '')).filter(Boolean);
}

/** Card button of Hold Person, Bane and the like: put the effect on the marked targets that failed the save. */
export async function applySpellEffectToFailedSaves(actor, item, { castAtLevel, saveSource = '' } = {}) {
  const idata = withPtSpellMechanics(item.system || item.data || {});
  const castLevel = Number(castAtLevel) || Number(idata.spellLevel) || 0;
  if (!targetIds().length) {
    window.Loom?.showToast?.(localizeSpellDamage('EffectNeedsTargets', 'Mark the targets that rolled the save first.'), 'warning');
    return false;
  }
  const saved = await chooseSavedTargets(saveSource);
  if (saved === null) return false;
  const failed = targetIds().filter((id) => !(saved || []).includes(id));
  const limit = spellTargetLimit(idata, castLevel);
  if (limit !== null && failed.length > limit) {
    window.Loom?.showToast?.(localizeSpellDamage('EffectTooMany', 'This casting reaches {limit} target(s).').replace('{limit}', String(limit)), 'warning');
    return false;
  }
  for (const targetCastId of failed) await applySpellOrItemEffects(actor, item, { targetCastId, castLevel });
  return failed.length > 0;
}

/** Delayed Blast Fireball gains 1d6 when its caster's turn ends. */
export async function processDelayedBlastTurn(combat) {
  if (!window.Loom?.user?.isGM) return false;
  const turn = endedTurn(combat);
  if (!turn) return false;
  const { api } = window.Loom;
  const cast = await api.get(`/cast/${encodeURIComponent(turn.castId)}`).catch(() => null);
  const actor = cast?.actorId ? await api.get(`/actors/${encodeURIComponent(cast.actorId)}`).catch(() => null) : null;
  const next = delayedBlastAfterTurn(actor?.systemData?.resources, turn);
  if (!next) return false;
  await api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: { delayedBlast: next } } });
  window.Loom?.showToast?.(localizeSpellDamage('DelayedBlastGrew', 'Delayed Blast Fireball: +{dice}d6 stored.').replace('{dice}', String(next.dice)), 'info');
  return true;
}

/** Extra d6 of Delayed Blast Fireball: counted in combat, asked outside it. null when cancelled. */
async function delayedBlastDice(actor, item) {
  if (!isDelayedBlast(item.name)) return 0;
  const state = actor.systemData?.resources?.delayedBlast;
  const counted = String(state?.spellId) === String(item.id) ? Number(state.dice) || 0 : 0;
  if (counted || activeSpellSlotTurn(window.Loom?.combat)) return counted;
  const chosen = await grappleSelect(item.name, Array.from({ length: 11 }, (_, turns) => [String(turns),
    localizeSpellDamage('DelayedBlastTurns', '{turns} turn(s) held (+{turns}d6)').replaceAll('{turns}', String(turns))]), localizeSpell('Cast'), 'Spellcasting');
  return chosen === null ? null : Number(chosen) || 0;
}

/** The part of a higher slot that no roll shows, for the cast card: extra targets, or the spell's own sentence. */
function upcastNote(idata, name, castLevel) {
  const gain = upcastGain(idata, castLevel);
  if (!gain) return '';
  if (gain.targets) return localizeSpellDamage('UpcastTargets', '+{count} target(s) from the higher slot').replace('{count}', String(gain.targets));
  const base = Number(idata.spellLevel);
  const rolls = (slotLevel) => [resolveSpellDamageFormula(idata, { slotLevel }), resolveSpellHealingFormula({ ...idata, name }, { slotLevel }),
    spellProjectiles(idata, { slotLevel })?.count, spellTempHpFormula(idata, slotLevel)].join('|');
  if (rolls(base) !== rolls(castLevel)) return '';
  const text = document.createElement('span');
  text.textContent = gain.text;
  return `${localizeSpellDamage('UpcastText', 'Higher slot')}: ${text.innerHTML}`;
}

/** Magic Weapon and Elemental Weapon: put the bonus on a nonmagical weapon of the caster or of a target this user controls. */
async function enchantWeapon(actor, spell, bonus) {
  const { api } = window.Loom;
  const dataOf = (entry) => entry?.system || entry?.data || {};
  const text = (key) => window.Loom?.i18n?.localize?.(`SRD5E.Spell.${key}`) || key;
  const spellItem = await api.get(`/items/${encodeURIComponent(spell.id)}`).catch(() => null);
  const previous = dataOf(spellItem).enchantedWeaponId;
  if (previous) {
    const weapon = await api.get(`/items/${encodeURIComponent(previous)}`).catch(() => null);
    if (weapon) await api.put(`/items/${encodeURIComponent(previous)}`, { data: { ...dataOf(weapon), spellEnchantment: null } });
  }
  const owners = [await api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`)];
  for (const target of window.Loom?.user?.targets || []) {
    const cast = await api.get(`/cast/${encodeURIComponent(target.castId || target.id)}`).catch(() => null);
    if (!cast?.actorId || owners.some((owner) => String(owner?.id) === String(cast.actorId))) continue;
    const owner = await api.get(`/actors/${encodeURIComponent(cast.actorId)}?populate=true`).catch(() => null);
    if (owner && canCurrentUserManageActor(owner)) owners.push(owner);
  }
  const weapons = owners.flatMap((owner) => (owner?.items || []).filter((entry) => entry.type === 'weapon'
    && !dataOf(entry).magicWeapon && !(Number(dataOf(entry).attackBonus) > 0)).map((entry) => ({ owner, entry })));
  if (!weapons.length) {
    window.Loom?.showToast?.(text('EnchantNoWeapon'), 'warning');
    return;
  }
  const chosen = await grappleSelect(spell.name, weapons.map(({ owner, entry }) => [String(entry.id), `${entry.name} — ${owner.name}`]), text('EnchantConfirm'), 'Spellcasting');
  const weapon = weapons.find(({ entry }) => String(entry.id) === String(chosen))?.entry;
  if (!weapon) return;
  const damageType = bonus.dice ? await chooseSpellDamageType(spell, ELEMENTAL_WEAPON_TYPES) : '';
  if (bonus.dice && !damageType) return;
  await api.put(`/items/${encodeURIComponent(weapon.id)}`, { data: { ...dataOf(weapon), spellEnchantment: {
    ...bonus, damageType: String(damageType).toLowerCase(), name: spell.name, spellId: String(spell.id), casterId: String(actor.id) } } });
  if (spellItem) await api.put(`/items/${encodeURIComponent(spell.id)}`, { data: { ...dataOf(spellItem), enchantedWeaponId: String(weapon.id) } });
  window.Loom?.showToast?.(text('EnchantDone').replace('{weapon}', weapon.name).replace('{bonus}', String(bonus.attack)), 'success');
}

/** The spell bonus active on a weapon; Concentration is the caster's, who may be another character. */
async function weaponEnchantment(actor, weapon) {
  const state = (weapon?.system || weapon?.data || {}).spellEnchantment;
  if (!state?.spellId) return null;
  const caster = !state.concentration || String(state.casterId) === String(actor.id) ? actor
    : await window.Loom.api.get(`/actors/${encodeURIComponent(state.casterId)}`).catch(() => null);
  return activeWeaponEnchantment(caster, weapon);
}

export async function toggleInspiration(actor) {
  if (!actor) return null;
  const current = !!actor.systemData?.resources?.inspiration;
  return actor.update({ 'system.resources.inspiration': !current });
}

export async function setExhaustion(actor, level) {
  if (!actor) return null;
  const clamped = Math.max(0, Math.min(6, Number(level) || 0));
  const current = actor.systemData?.resources?.exhaustion ?? 0;
  // Clicking the already-active top level clears it back to 0 (same toggle
  // pattern as the death-save pips / real dnd5e's exhaustion track).
  const next = Math.max(0, clamped === current ? clamped - 1 : clamped);
  const result = await actor.update({
    'system.resources.exhaustion': next,
    ...(next === 6 ? { 'system.resources.deathState': 'dead' } : {}),
  });
  // SRD (Conditions.md, Exhaustion nível 6): "Death". Só mensagem de chat —
  // este sistema não tem estado "morto" persistente em lugar nenhum
  // (rollDeathSave também só posta "Dead" no chat, nunca seta uma flag),
  // então nível 6 segue a MESMA convenção em vez de inventar uma nova
  // (Handout 27).
  if (next === 6 && current !== 6) {
    await window.Loom.chat.post({
      speaker: window.Loom.chat.author({ actor }),
      content: `${actor.name} reaches Exhaustion level 6 — Death`,
      flags: { srd5e: { name: `${actor.name} — Exhaustion`, description: '<span style="color:#ef4444">Exhaustion level 6 — the character dies (SRD)</span>' } },
    });
  }
  return result;
}

/**
 * Posts an item's description as a chat card — real dnd5e has this
 * on every item (click the icon in the inventory list; the card shows name,
 * type, description and attunement/equipped/proficiency pills, e.g. "Belt
 * of Frost Giant Strength"). Nothing in SRD5E did this before — items were
 * only viewable by opening their sheet. Pure chat/UI automation, no dice.
 */
export async function postItemToChat(actor, item) {
  if (!actor || !item) return null;
  const idata = item.system || item.data || {};
  const pills = [];
  if (idata.attunement === 'required' || idata.attunement === 'attuned') {
    pills.push(idata.attunement === 'attuned' ? 'Attuned' : 'Attunement Required');
  }
  if (item.type === 'weapon' || item.type === 'armor') {
    pills.push(idata.equipped ? 'Equipped' : 'Not Equipped');
  }
  if (item.type === 'weapon') {
    pills.push(isWeaponProficient(actor.systemData, item, idata) ? 'Proficient' : 'Not Proficient');
  }
  const subtitleParts = [ITEM_TYPE_SINGULAR[item.type] || 'Item'];
  if (idata.rarity && idata.rarity !== 'common') subtitleParts.push(idata.rarity);
  // The generic chat renderer (chat-message-card.ts:136-154) only reads
  // `flags.<x>.{name,img,description}` off an info card — no `subtitle`
  // field exists, so it has to fold into `description` instead or it's
  // silently dropped (found by reading the actual renderer, not assumed).
  const subtitleHtml = `<div class="srd5e-item-chat-subtitle">${subtitleParts.join(' — ')}</div>`;
  const description = idata.description ? `<div class="srd5e-item-chat-desc">${idata.description}</div>` : '';
  const pillsHtml = pills.length
    ? `<div class="srd5e-item-chat-pills">${pills.map((p) => `<span>${p}</span>`).join('')}</div>` : '';

  return window.Loom.chat.post({
    speaker: window.Loom.chat.author({ actor }),
    content: item.name,
    flags: {
      srd5e: {
        name: item.name,
        isItemCard: true,
        description: `${subtitleHtml}${description}${pillsHtml}`,
        ...(item.type === 'weapon' ? { isWeaponCard: true, actorId: actor.id, itemId: item.id } : {}),
        ...(item.type === 'spell' ? { isSpellCast: true, actorId: actor.id, itemId: item.id, hasDamage: true } : {}),
      },
    },
  });
}

/**
 * Generic class-resource pool (Rage/Ki/Sorcery Points/Lay on Hands/Channel
 * Divinity — whatever the sheet's `resources.primary` slot is currently
 * labeled). Ported from the original system's proven, working consumption
 * logic ("Route D: Flow Modifiers (Agnostic Pools)") —
 * check balance, decrement, warn if insufficient. One shared pool rather
 * than a separate named field per class: this ruleset has no class content
 * to key a per-class field off of, and in practice a character only draws
 * from one such resource at a time anyway.
 */
export async function spendClassResource(actor, cost) {
  if (!actor || !cost) return true;
  const pool = actor.systemData?.resources?.primary;
  if (!pool) return true;
  if ((pool.value ?? 0) < cost) {
    window.Loom?.showToast?.(`Not enough ${pool.label || 'Resource'}`, 'warning');
    return false;
  }
  await window.Loom.api.put(`/actors/${actor.id}`, {
    systemData: { resources: { primary: { ...pool, value: Math.max(0, pool.value - cost) } } },
  });
  return true;
}

/**
 * Checks and spends one limited use off `item.uses` (shared shape on both
 * `feature` and `item` types — see schema.mjs). Items with no `uses.max`
 * (or `max` <= 0) are unlimited and always pass through. Shared by
 * `activateFeature` and `castSpell` so the "out of uses" check and the
 * decrement only exist in one place.
 */
/**
 * Fighter Action Surge / Indomitable: re-sync max uses to the actor's current
 * Fighter level before any use check, so a level-17 Fighter sees 2 Action
 * Surge uses even if the stored row was written at level 2. Other items are
 * returned unchanged.
 */
function itemWithClassUsesSynced(actor, item) {
  const idata = item?.system || item?.data || {};
  const items = actor?.items || [];
  const synced = syncedFighterFeatureUses(idata, fighterClassLevel(items))
    || (item?.type === 'feature' ? syncedClassUsePool(idata, items)
      || autoFeatureUses(idata, items, (key) => abilityModifierOf(actor?.systemData, key)) : null);
  if (!synced) return item;
  const next = { ...idata, uses: synced };
  return { ...item, system: next, data: next };
}

export async function consumeUse(actor, rawItem) {
  if (!rawItem) return true;
  const item = itemWithClassUsesSynced(actor, rawItem);
  const idata = item.system || item.data || {};
  const uses = idata.uses;
  const max = Number(uses?.max) || 0;
  if (!uses || max <= 0) return true;

  const value = Number(uses.value) || 0;
  if (value <= 0) {
    window.Loom?.showToast?.(`${item.name}: no uses remaining.`, 'warning');
    return false;
  }

  // SRD 5.2 Action Surge (Fighter 17+): one use per turn. Same turn identity
  // as the spell-slot per-turn rule; no active combat turn means no turn limit.
  const turn = idata.classIdentifier === 'fighter'
    && fighterFeatureOncePerTurn(classFeatureIdentifier(idata), fighterClassLevel(actor?.items || []))
    ? activeSpellSlotTurn(window.Loom?.combat)
    : null;
  if (turn && sameSpellSlotTurn(uses.turnSpent, turn)) {
    window.Loom?.showToast?.(`${item.name}: already used this turn.`, 'warning');
    return false;
  }

  const turnSpent = turn ? { combatId: turn.combatId, round: turn.round, castId: turn.castId } : null;
  await window.Loom.api.put(`/items/${item.id}`, { data: { ...idata, uses: { ...uses, value: value - 1, ...(turnSpent ? { turnSpent } : {}) } } });
  return true;
}

/**
 * Start-of-turn recharge roll (monster "Recharge 5-6" abilities): 1d6, item
 * refills to `uses.max` on a roll >= `uses.recharge`. No-op for items with
 * `recharge` 0 (not a rechargeable ability) or already at full uses.
 */
export async function rollRecharge(actor, item) {
  if (!item) return null;
  const idata = item.system || item.data || {};
  const uses = idata.uses;
  const threshold = Number(uses?.recharge) || 0;
  const max = Number(uses?.max) || 0;
  if (!uses || threshold <= 0 || max <= 0) return null;
  if ((Number(uses.value) || 0) >= max) return null;

  const roll = 1 + Math.floor(Math.random() * 6);
  const success = roll >= threshold;
  if (success) {
    await window.Loom.api.put(`/items/${item.id}`, { data: { ...idata, uses: { ...uses, value: max } } });
  }

  await window.Loom.chat.post({
    speaker: actor ? window.Loom.chat.author({ actor }) : undefined,
    content: `${item.name} Recharge: ${roll} (needs ${threshold}+)`,
    flags: { srd5e: { name: `${item.name} — Recharge`, description: `<span>${roll} vs ${threshold}+ — ${success ? 'Recharged' : 'No recharge'}</span>` } },
  });
  return { roll, success };
}

/**
 * Activates a feature that costs class-resource points (Rage, Channel
 * Divinity, etc.) — spends the cost (if any) and a limited use (if any),
 * then posts the same kind of item chat card `postItemToChat` already
 * builds for a plain "post to chat" click, so an activated feature shows
 * up the same way in the log.
 */
const MONK_FLURRY_LOCKS = new Set();
const PRESERVE_LIFE_LOCKS = new Set();
const CLASS_RESOURCE_EXCHANGE_LOCKS = new Set();

function applySteadyAimAdvantage(actor, advantage, targets = []) {
  const currentTurn = activeSpellSlotTurn(window.Loom?.combat);
  const record = actor?.systemData?.srd5eSteadyAim;
  const effect = consumeSteadyAim({ aimTurn: record, attackTurn: currentTurn, isAttackRoll: true });
  if (!effect) return { advantage, record: null };
  if (targets?.[0]?.blocksAttackAdvantage) return { advantage, record: effect.turn };
  return {
    advantage: resolveAdvantageSources(Math.max(0, Number(advantage) || 0) + 1,
      Math.max(0, -(Number(advantage) || 0))),
    record: effect.turn,
  };
}

async function consumeSteadyAimRecord(actor, turn) {
  if (!actor?.id || !turn) return false;
  try {
    const fresh = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}`);
    if (!sameSpellSlotTurn(fresh?.systemData?.srd5eSteadyAim, turn)) return false;
    await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { srd5eSteadyAim: null } });
    return true;
  } catch (error) {
    console.error('[srd5e] Steady Aim use could not be recorded:', error);
    return false;
  }
}

async function activateSteadyAim(actor, item) {
  if (!actor?.id || item?.type !== 'feature') return false;
  const rogueLevel = Math.max(0, ...(actor.items || []).filter((entry) => entry.type === 'class'
    && (entry.system || entry.data || {}).classIdentifier === 'rogue')
    .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
  const currentTurn = activeSpellSlotTurn(window.Loom?.combat);
  const movedContent = document.createElement('p');
  movedContent.textContent = localizeClassFeature('SteadyAimConfirm');
  const confirmed = await LoomDialog.wait({
    window: { title: localizeClassFeature('SteadyAimConfirmTitle') }, content: movedContent,
    buttons: [
      { action: 'cancel', label: 'Cancel', variant: 'ghost', callback: () => false },
      { action: 'use', label: localizeClassFeature('SteadyAimUse'), variant: 'primary', callback: () => true },
    ],
  });
  if (confirmed !== true || !currentTurn || !await actorOwnsActiveAttackTurn(actor.id, currentTurn)) return false;
  const eligible = steadyAimEligible({ feature: item, rogueLevel, currentTurn,
    movedThisTurn: false, aimTurn: actor.systemData?.srd5eSteadyAimUsedTurn });
  if (!eligible) {
    window.Loom?.showToast?.(localizeClassFeature('SteadyAimUnavailable'), 'warning');
    return false;
  }
  const record = steadyAimRecord(currentTurn);
  if (!record) return false;
  await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: {
    srd5eSteadyAim: record, srd5eSteadyAimUsedTurn: record,
  } });
  window.Loom?.showToast?.(localizeClassFeature('SteadyAimActive'), 'info');
  return true;
}

/** Spend one Focus Point and roll the strikes granted by Flurry of Blows. */
export async function useMonkFlurryOfBlows(actor, item) {
  if (!actor?.id || item?.type !== 'feature') return false;
  const data = item.system || item.data || {};
  if (data.classIdentifier !== 'monk' || data.identifier !== 'flurry-of-blows') return false;
  const strikeCount = flurryOfBlowsStrikeCount(actor.items || []);
  const focus = (actor.items || []).find((entry) => entry.type === 'feature'
    && (entry.system || entry.data || {}).classIdentifier === 'monk'
    && classFeatureIdentifier((entry.system || entry.data || {})) === 'monks-focus');
  if (!strikeCount || !focus) return false;
  const lockKey = String(actor.id);
  if (MONK_FLURRY_LOCKS.has(lockKey)) return false;
  MONK_FLURRY_LOCKS.add(lockKey);
  try {
    const focusData = focus.system || focus.data || {};
    const monkLevel = Math.max(0, ...(actor.items || []).filter((entry) => entry.type === 'class'
      && (entry.system || entry.data || {}).classIdentifier === 'monk')
      .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
    const uses = syncMonkFocusUses(focusData.uses || {}, monkLevel);
    if (uses.value < 1) {
      window.Loom?.showToast?.(localizeClassFeature('MonkFocusNoPoints'), 'warning');
      return false;
    }
    const nextUses = { ...uses, value: uses.value - 1 };
    await window.Loom.api.put(`/items/${encodeURIComponent(focus.id)}`, { data: { ...focusData, uses: nextUses } });
    let rolled = 0;
    try {
      for (let index = 0; index < strikeCount; index += 1) {
        if (await rollUnarmedStrike(actor) === null) break;
        rolled += 1;
      }
    } catch (error) {
      if (rolled === 0) await window.Loom.api.put(`/items/${encodeURIComponent(focus.id)}`, { data: { ...focusData, uses } }).catch(() => {});
      throw error;
    }
    if (rolled === 0) {
      await window.Loom.api.put(`/items/${encodeURIComponent(focus.id)}`, { data: { ...focusData, uses } }).catch(() => {});
      return false;
    }
    return true;
  } finally {
    MONK_FLURRY_LOCKS.delete(lockKey);
  }
}

async function activateInnateSorcery(actor, item) {
  if (!actor.id || !item.id) return false;
  return withCombatEffectCastQueue(`innate-sorcery:${actor.id}`, async () => {
    const fresh = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    const items = fresh?.items || [];
    const feature = innateSorceryFeature(items);
    if (!feature || String(feature.id) !== String(item.id)) return false;
    const data = feature.system || feature.data || {};
    const uses = syncedClassUsePool(data, items);
    const combat = window.Loom?.combat;
    if (innateSorceryActive(items, combat)) {
      window.Loom?.showToast?.(localizeClassFeature('InnateSorceryActive'), 'info');
      return false;
    }
    if (!uses?.value) {
      window.Loom?.showToast?.(localizeClassFeature('InnateSorceryNoUses'), 'warning');
      return false;
    }
    const turn = activeSpellSlotTurn(combat);
    if (turn && !await actorOwnsActiveAttackTurn(actor.id, turn)) {
      window.Loom?.showToast?.(localizeClassFeature('InnateSorceryOwnTurn'), 'warning');
      return false;
    }
    await window.Loom.api.put(`/items/${encodeURIComponent(feature.id)}`, { data: {
      ...data, uses: { ...uses, value: uses.value - 1 }, innateSorcery: innateSorceryActivation(combat),
    } });
    await postItemToChat(fresh, feature).catch((error) => console.warn('[srd5e] Could not post Innate Sorcery to chat:', error));
    return true;
  });
}

async function usePreserveLife(actor, item) {
  const lockKey = String(actor?.id || '');
  if (!lockKey || PRESERVE_LIFE_LOCKS.has(lockKey)) return false;
  PRESERVE_LIFE_LOCKS.add(lockKey);
  try {
    const clericLevel = Math.max(0, ...(actor.items || []).filter((entry) => entry.type === 'class'
      && (entry.system || entry.data || {}).classIdentifier === 'cleric')
      .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
    const channelDivinity = (actor.items || []).find((entry) => entry.type === 'feature'
      && (entry.system || entry.data || {}).classIdentifier === 'cleric'
      && classFeatureIdentifier(entry.system || entry.data || {}) === 'channel-divinity');
    if (clericLevel < 3 || !channelDivinity) return false;
    const channelData = channelDivinity.system || channelDivinity.data || {};
    const channelUses = syncedClassUsePool(channelData, actor.items || []);
    if (!channelUses || Number(channelUses.value) <= 0) {
      window.Loom?.showToast?.(localizeClassFeature('PreserveLifeNoUses'), 'warning');
      return false;
    }

    const selected = Array.isArray(window.Loom?.user?.targets) ? window.Loom.user.targets : [];
    const targetRows = [];
    const seen = new Set();
    const seenActors = new Set();
    let selfSelected = false;
    for (const selectedTarget of selected) {
      const castId = typeof selectedTarget === 'string' ? selectedTarget
        : String(selectedTarget?.castId || selectedTarget?.id || '');
      if (!castId || seen.has(castId)) continue;
      seen.add(castId);
      try {
        const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(castId)}`);
        if (!cast) continue;
        const linkedActorId = cast.isLinked === true ? String(cast.actorId || '') : '';
        if (linkedActorId && seenActors.has(linkedActorId)) continue;
        if (linkedActorId) seenActors.add(linkedActorId);
        if (linkedActorId === String(actor.id)) selfSelected = true;
        const record = cast.isLinked === true && cast.actorId
          ? await window.Loom.api.get(`/actors/${encodeURIComponent(cast.actorId)}`) : cast;
        const health = getHealthPool(record?.systemData || {}, record?.type || 'character');
        const targetMax = Number(health?.effectiveMax ?? health?.max) || 0;
        if (!health || targetMax <= 0 || Number(health.value) >= targetMax / 2) continue;
        targetRows.push({ id: castId, name: String(cast.name || record?.name || 'Creature'),
          current: Number(health.value) || 0, max: targetMax,
          target: { id: castId } });
      } catch (error) {
        console.warn('[srd5e] Preserve Life could not read a selected target:', error);
      }
    }
    if (!selfSelected) {
      const health = getHealthPool(actor.systemData || {}, actor.type || 'character');
      const selfMax = Number(health?.effectiveMax ?? health?.max) || 0;
      if (health && selfMax > 0 && Number(health.value) < selfMax / 2) targetRows.push({
        id: String(actor.id), name: String(actor.name || 'Self'), current: Number(health.value) || 0,
        max: selfMax, target: { id: String(actor.id), isActor: true },
      });
    }
    if (!targetRows.length) {
      window.Loom?.showToast?.(localizeClassFeature('PreserveLifeSelectTargets'), 'warning');
      return false;
    }

    const budget = clericLevel * 5;
    const dialog = document.createElement('div');
    const explanation = document.createElement('p');
    explanation.textContent = localizeClassFeature('PreserveLifeBudget').replace('{budget}', String(budget));
    dialog.append(explanation);
    const controls = [];
    let remaining = budget;
    for (const target of targetRows) {
      const cap = Math.max(0, Math.floor(target.max / 2) - target.current);
      const label = document.createElement('label');
      label.textContent = `${target.name} (${target.current}/${target.max} HP, up to ${cap}) `;
      const input = document.createElement('input');
      input.type = 'number'; input.min = '0'; input.max = String(cap); input.step = '1';
      input.value = String(Math.min(cap, remaining)); input.className = 'srdn-rest-hd-input';
      remaining = Math.max(0, remaining - Number(input.value));
      label.append(input); dialog.append(label); controls.push({ target, input });
    }
    const selectedAmounts = await LoomDialog.wait({
      window: { title: localizeClassFeature('PreserveLife') }, content: dialog, width: 390,
      buttons: [
        { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => null },
        { action: 'heal', label: localizeClassFeature('PreserveLifeApply'), variant: 'primary', callback: () => controls.map(({ target, input }) => ({
          target, requested: Math.max(0, Math.trunc(Number(input.value) || 0)),
        })) },
      ],
    });
    if (!selectedAmounts) return false;
    const plan = planPreserveLife(clericLevel, targetRows.map((target) => ({ ...target,
      requested: selectedAmounts.find((entry) => entry.target.id === target.id)?.requested ?? 0,
    })));
    if (!plan.spent) return false;

    if (!await consumeUse(actor, channelDivinity)) return false;
    let applied = 0;
    for (const allocation of plan.allocations) {
      const target = targetRows.find((entry) => entry.id === allocation.id);
      if (!target) continue;
      const results = await applyHealToTargets(allocation.amount, [target.target], { maxHp: Math.floor(target.max / 2) });
      applied += results.reduce((sum, result) => sum + (Number(result.actualHealing) || 0), 0);
    }
    if (applied > 0) {
      await postItemToChat(actor, item);
      window.Loom?.itemUsed?.(actor.id, item.id);
      return true;
    }
    window.Loom?.showToast?.(localizeClassFeature('PreserveLifeFailed'), 'warning');
    return false;
  } finally {
    PRESERVE_LIFE_LOCKS.delete(lockKey);
  }
}

function classResourceExchangeDialog(title, modes, slotLevels, note = '', pools = [], fixedLevelByMode = {}) {
  const content = document.createElement('div');
  if (note) {
    const hint = document.createElement('p'); hint.textContent = note; content.append(hint);
  }
  const modeLabel = document.createElement('label');
  modeLabel.textContent = localizeClassFeature('ResourceExchangeDirection');
  const mode = document.createElement('select'); mode.className = 'srdn-rest-hd-input';
  for (const [value, label] of modes) {
    const option = document.createElement('option'); option.value = value; option.textContent = label; mode.append(option);
  }
  modeLabel.append(mode); content.append(modeLabel);
  const levelLabel = document.createElement('label');
  levelLabel.textContent = localizeClassFeature('ResourceExchangeSlotLevel');
  const level = document.createElement('select'); level.className = 'srdn-rest-hd-input';
  for (const value of slotLevels) {
    const option = document.createElement('option'); option.value = String(value); option.textContent = String(value); level.append(option);
  }
  levelLabel.append(level); content.append(levelLabel);
  const updateLevelControl = () => {
    const fixedLevel = fixedLevelByMode[mode.value];
    level.disabled = Number.isFinite(Number(fixedLevel));
    if (level.disabled) level.value = String(fixedLevel);
  };
  mode.addEventListener('change', updateLevelControl);
  updateLevelControl();
  let pool = null;
  let poolLabel = null;
  if (pools.length) {
    poolLabel = document.createElement('label');
    poolLabel.textContent = localizeClassFeature('ResourceExchangePool');
    pool = document.createElement('select'); pool.className = 'srdn-rest-hd-input';
    for (const [value, label] of pools) {
      const option = document.createElement('option'); option.value = value; option.textContent = label; pool.append(option);
    }
    poolLabel.append(pool); content.append(poolLabel);
    const updatePoolControl = () => { poolLabel.hidden = mode.value !== 'slot-to-points'; };
    mode.addEventListener('change', updatePoolControl);
    updatePoolControl();
  }
  return LoomDialog.wait({
    window: { title }, content, width: 360,
    buttons: [
      { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => null },
      { action: 'confirm', label: localizeClassFeature('ResourceExchangeApply'), variant: 'primary', callback: () => ({
        direction: mode.value, spellLevel: Number(level.value), ...(pool ? { pool: pool.value } : {}),
      }) },
    ],
  });
}

async function withClassResourceExchangeLock(actor, callback) {
  const key = String(actor?.id || '');
  if (!key || CLASS_RESOURCE_EXCHANGE_LOCKS.has(key)) return false;
  CLASS_RESOURCE_EXCHANGE_LOCKS.add(key);
  try { return await callback(); }
  finally { CLASS_RESOURCE_EXCHANGE_LOCKS.delete(key); }
}

async function useFontOfMagic(actor, item) {
  if (!actor?.id || item?.type !== 'feature') return false;
  return withClassResourceExchangeLock(actor, async () => {
  const resources = actor.systemData?.resources || {};
  const levels = [...new Set([...Object.keys(resources.spellSlots || {}).map(Number), 1, 2, 3, 4, 5])]
    .filter((level) => level >= 1 && level <= 5).sort((a, b) => a - b);
  const choice = await classResourceExchangeDialog(localizeClassFeature('FontOfMagic'), [
    ['slot-to-points', localizeClassFeature('FontOfMagicConvertToPoints')],
    ['points-to-slot', localizeClassFeature('FontOfMagicCreateSlot')],
  ], levels, localizeClassFeature('FontOfMagicActionNote'), [
    ['spell', localizeClassFeature('ResourceExchangeNormalSlots')],
    ...((resources.pactMagic && !resources.pactMagic.needsReview && Number(resources.pactMagic.value) > 0)
      ? [['pact', localizeClassFeature('ResourceExchangePactSlots')]] : []),
  ]);
  if (!choice) return false;
  const fresh = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
  if (!fresh) return false;
  syncSorceryPoints(fresh.systemData?.resources, fresh.items || []);
  const result = exchangeFontOfMagic({ items: fresh.items || [], resources: fresh.systemData?.resources || {},
    direction: choice.direction, spellLevel: choice.spellLevel, pool: choice.pool || 'spell' });
  if (!result.eligible) {
    window.Loom?.showToast?.(localizeClassFeature(result.reason === 'resource-not-sorcery-points'
      ? 'FontOfMagicResourceUnavailable' : 'ResourceExchangeUnavailable'), 'warning');
    return false;
  }
  const nextResources = { ...(fresh.systemData?.resources || {}), ...result.patch };
  await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: nextResources } });
  await postItemToChat(fresh, item);
  return true;
  });
}

async function useWildResurgence(actor, item) {
  if (!actor?.id || item?.type !== 'feature') return false;
  return withClassResourceExchangeLock(actor, async () => {
  const resources = actor.systemData?.resources || {};
  const wildShape = (actor.items || []).find((entry) => entry.type === 'feature'
    && (entry.system || entry.data || {}).classIdentifier === 'druid'
    && classFeatureIdentifier(entry.system || entry.data || {}) === 'wild-shape');
  if (!wildShape) return false;
  const turn = activeSpellSlotTurn(window.Loom?.combat);
  const usedThisTurn = !!turn && sameSpellSlotTurn(actor.systemData?.srd5eWildResurgenceTurn, turn);
  const usedSlotToRecover = actor.flags?.srd5e?.wildResurgenceUsed === true;
  const choices = [
    ['slot-to-shape', localizeClassFeature('WildResurgenceRestoreShape')],
    ['shape-to-slot', localizeClassFeature('WildResurgenceRestoreSlot')],
  ];
  const levels = [...new Set(Object.keys(resources.spellSlots || {}).map(Number).filter((level) => level > 0))].sort((a, b) => a - b);
  if (!levels.length) return false;
  const choice = await classResourceExchangeDialog(localizeClassFeature('WildResurgence'), choices, levels,
    localizeClassFeature('WildResurgenceActionNote'), [], { 'shape-to-slot': 1 });
  if (!choice) return false;
  const fresh = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
  if (!fresh) return false;
  const currentShape = (fresh.items || []).find((entry) => String(entry.id) === String(wildShape.id));
  const currentData = currentShape?.system || currentShape?.data || {};
  const currentUses = syncedClassUsePool(currentData, fresh.items || []);
  const currentTurn = activeSpellSlotTurn(window.Loom?.combat);
  if (choice.direction === 'slot-to-shape' && (!currentTurn || !await actorOwnsActiveAttackTurn(actor.id, currentTurn))) {
    window.Loom?.showToast?.(localizeClassFeature('WildResurgenceOwnTurn'), 'warning');
    return false;
  }
  const plan = exchangeWildResurgence({ items: fresh.items || [], wildShapeFeature: { ...currentShape,
    system: { ...currentData, uses: currentUses || currentData.uses } }, resources: fresh.systemData?.resources || {},
    direction: choice.direction, spellLevel: choice.spellLevel,
    usedThisTurn: !!currentTurn && sameSpellSlotTurn(fresh.systemData?.srd5eWildResurgenceTurn, currentTurn),
    usedSlotToRecover: fresh.flags?.srd5e?.wildResurgenceUsed === true,
  });
  if (!plan.eligible) {
    window.Loom?.showToast?.(localizeClassFeature('WildResurgenceUnavailable'), 'warning');
    return false;
  }
  const oldUses = currentData.uses || {};
  await window.Loom.api.put(`/items/${encodeURIComponent(currentShape.id)}`, {
    data: { ...currentData, uses: plan.patch.wildShapeUses },
  });
  try {
    await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, {
      systemData: {
        resources: { ...(fresh.systemData?.resources || {}), spellSlots: plan.patch.spellSlots },
        ...(choice.direction === 'slot-to-shape' ? { srd5eWildResurgenceTurn: currentTurn } : {}),
      },
      ...(choice.direction === 'shape-to-slot' ? { flags: { ...(fresh.flags || {}), srd5e: {
        ...(fresh.flags?.srd5e || {}), wildResurgenceUsed: true,
      } } } : {}),
    });
  } catch (error) {
    await window.Loom.api.put(`/items/${encodeURIComponent(currentShape.id)}`, {
      data: { ...currentData, uses: oldUses },
    }).catch(() => {});
    throw error;
  }
  await postItemToChat(fresh, item);
  return true;
  });
}

async function useSacredWeapon(actor, item) {
  if (!actor?.id || item?.type !== 'feature') return false;
  const existingData = item.system || item.data || {};
  if (Number(existingData.sacredWeapon?.expiresAt) > Date.now()) {
    const content = document.createElement('p'); content.textContent = localizeClassFeature('SacredWeaponEndPrompt');
    const confirmed = await LoomDialog.wait({
      window: { title: localizeClassFeature('SacredWeaponTitle') }, content,
      buttons: [
        { action: 'keep', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => false },
        { action: 'end', label: localizeClassFeature('SacredWeaponEnd'), variant: 'primary', callback: () => true },
      ],
    });
    if (confirmed !== true) return false;
    await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: { ...existingData, sacredWeapon: null } });
    return true;
  }
  const channelDivinity = (actor.items || []).find((entry) => entry.type === 'feature'
    && (entry.system || entry.data || {}).classIdentifier === 'paladin'
    && classFeatureIdentifier(entry.system || entry.data || {}) === 'channel-divinity');
  const weapons = (actor.items || []).filter((entry) => entry.type === 'weapon'
    && (entry.system || entry.data || {}).equipped === true);
  if (!channelDivinity || !weapons.length) {
    window.Loom?.showToast?.(localizeClassFeature('SacredWeaponUnavailable'), 'warning');
    return false;
  }
  const content = document.createElement('div');
  const prompt = document.createElement('p'); prompt.textContent = localizeClassFeature('SacredWeaponConfirm'); content.append(prompt);
  let weapon = weapons[0];
  if (weapons.length > 1) {
    const select = document.createElement('select'); select.className = 'srdn-rest-hd-input';
    for (const candidate of weapons) {
      const option = document.createElement('option'); option.value = String(candidate.id); option.textContent = String(candidate.name || candidate.id); select.append(option);
    }
    content.append(select);
    const choice = await LoomDialog.wait({
      window: { title: localizeClassFeature('SacredWeaponTitle') }, content, width: 360,
      buttons: [
        { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => null },
        { action: 'use', label: localizeClassFeature('SacredWeaponUse'), variant: 'primary', callback: () => select.value },
      ],
    });
    if (!choice) return false;
    weapon = weapons.find((candidate) => String(candidate.id) === String(choice));
  } else {
    const confirmed = await LoomDialog.wait({
      window: { title: localizeClassFeature('SacredWeaponTitle') }, content,
      buttons: [
        { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => false },
        { action: 'use', label: localizeClassFeature('SacredWeaponUse'), variant: 'primary', callback: () => true },
      ],
    });
    if (confirmed !== true) return false;
  }
  const record = sacredWeaponActivation({ items: actor.items || [], feature: item, weapon });
  if (!record.valid || !weapon) return false;
  const channelData = channelDivinity.system || channelDivinity.data || {};
  const uses = syncedClassUsePool(channelData, actor.items || []);
  if (!uses?.value || !await consumeUse(actor, channelDivinity)) return false;
  try {
    const featureData = item.system || item.data || {};
    await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, {
      data: { ...featureData, sacredWeapon: record.state },
    });
  } catch (error) {
    await window.Loom.api.put(`/items/${encodeURIComponent(channelDivinity.id)}`, {
      data: { ...channelData, uses },
    }).catch(() => {});
    throw error;
  }
  await postItemToChat(actor, item);
  window.Loom?.itemUsed?.(actor.id, item.id);
  return true;
}

const spellNameById = (items, id) => (id ? items.find((entry) => String(entry.id) === String(id))?.name || '' : '');

/** Conditions such as Turned end as soon as the creature takes damage. */
async function endMarkersOnDamage(castId) {
  const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(castId)}`);
  const ending = cast?.systemData?.srd5eEndsOnDamage;
  if (!Array.isArray(ending) || !ending.length) return;
  await window.Loom.api.put(`/cast/${encodeURIComponent(castId)}`, {
    statusMarkers: (cast.statusMarkers || []).filter((marker) => !ending.includes(marker)), systemData: { srd5eEndsOnDamage: [] },
  });
}

const selectedCastIds = () => [...new Set((window.Loom?.user?.targets || [])
  .map((target) => String(typeof target === 'string' ? target : target?.castId || target?.id || '')).filter(Boolean))];

function preciseHunterApplies(actor, targets) {
  const mark = actor.systemData?.srd5eHuntersMarkTarget;
  return !!mark && targets.length === 1 && String(targets[0].castId) === String(mark)
    && ownsClassFeature(actor.items || [], 'ranger', 'precise-hunter', 17)
    && isHuntersMark(spellNameById(actor.items || [], actor.systemData?.resources?.concentratingOn));
}

/** Remembers which token carries Hunter's Mark; also used when the mark moves. */
async function markHuntersTarget(actor) {
  const targets = selectedCastIds();
  if (targets.length !== 1) return false;
  await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { srd5eHuntersMarkTarget: targets[0] } });
  return true;
}

/** An armed Overchannel is spent on the next damaging Wizard spell of levels 1-5. */
async function claimOverchannel(actor, spell, slotLevel) {
  const feature = classFeatureItem(actor.items || [], 'wizard', 'overchannel');
  const isWizardSpell = spell.sourceClassIdentifier ? spell.sourceClassIdentifier === 'wizard' : (spell.classes || []).includes('wizard');
  if (!feature || !(Number(spell.spellLevel) > 0) || slotLevel > 5 || spell.itemCast || !isWizardSpell) return false;
  const latest = await window.Loom.api.get(`/items/${encodeURIComponent(feature.id)}`);
  const data = latest?.system || latest?.data || {};
  if (data.overchannelArmed !== true) return false;
  const previous = Number(data.overchannelUses) || 0;
  await window.Loom.api.put(`/items/${encodeURIComponent(feature.id)}`, { data: { ...data, overchannelArmed: false, overchannelUses: previous + 1 } });
  const recoil = overchannelRecoil(previous, slotLevel);
  // No damage type: this damage ignores Resistance and Immunity.
  if (recoil) window.Loom.dispatchRoll({ formula: recoil, actorId: actor.id, mode: 'public', meta: {
    label: localizeClassFeature('OverchannelRecoil'), srd5eDamage: { type: '', critical: false } } });
  return true;
}

function selfInterventionUses(actor) {
  const items = actor.items || [];
  const valueOf = (item) => {
    const synced = item ? itemWithClassUsesSynced(actor, item) : null;
    return Number((synced?.system || synced?.data || {}).uses?.value) || 0;
  };
  return { bardicUses: valueOf(classFeatureItem(items, 'bard', 'bardic-inspiration')),
    luckUses: valueOf(classFeatureItem(items, 'warlock', 'dark-ones-own-luck')) };
}

const SELF_INTERVENTION_LOCKS = new Set();
/** Peerless Skill and Dark One's Own Luck: add a die to the roller's own failed D20 Test. */
export async function useSelfIntervention(snapshot, id) {
  const actorId = snapshot?.meta?.actorId || snapshot?.actorId;
  const known = resolveD20TestOutcome(snapshot);
  if (!actorId || SELF_INTERVENTION_LOCKS.has(actorId) || known?.outcome === 'success') return false;
  SELF_INTERVENTION_LOCKS.add(actorId);
  try {
    const actor = await window.Loom.api.get(`/actors/${encodeURIComponent(actorId)}?populate=true`);
    const testType = snapshot.meta?.isAttack === true ? 'attack' : snapshot.meta?.srd5eTestType;
    if (!actor || !selfInterventions(actor.items || [], testType, selfInterventionUses(actor)).includes(id)) return false;
    const peerless = id === 'peerless-skill';
    const pool = peerless ? classFeatureItem(actor.items, 'bard', 'bardic-inspiration') : classFeatureItem(actor.items, 'warlock', 'dark-ones-own-luck');
    const die = peerless ? bardicInspirationDieAtLevel(classLevelOf(actor.items, 'bard')) : 'd10';
    const bonus = evaluateDamageFormula(`1${die}`);
    const title = localizeClassFeature(peerless ? 'PeerlessSkill' : 'DarkOnesOwnLuck');
    let outcome = applyD20Intervention(snapshot, bonus)?.outcome;
    if (!outcome || outcome === 'unknown') {
      const total = (Number(snapshot.total) || 0) + bonus;
      outcome = await grappleConfirm(title, localizeClassFeature('SelfInterventionAsk').replace('{total}', String(total)),
        localizeClassFeature('TestSuccess'), 'ClassFeatures') ? 'success' : 'failure';
    }
    // Peerless Skill keeps the Bardic Inspiration use when the test still fails.
    if ((!peerless || outcome === 'success') && !await consumeUse(actor, pool)) return false;
    window.Loom.dispatchRoll({ formula: String(bonus), actorId, mode: snapshot.mode || 'public',
      meta: { label: `${title} (${die})`, actorId, srd5eBardicIntervention: { requestId: crypto.randomUUID(), snapshot, die, title } } });
    return true;
  } finally {
    SELF_INTERVENTION_LOCKS.delete(actorId);
  }
}

const CLASS_POWER_LOCKS = new Set();
async function useClassPower(actor, item, id) {
  if (!actor.id || CLASS_POWER_LOCKS.has(actor.id)) return false;
  CLASS_POWER_LOCKS.add(actor.id);
  try {
    const data = item.system || item.data || {};
    if (!await CLASS_POWERS[id]({ actor, item, data, items: actor.items || [], mod: (key) => abilityModifierOf(actor.systemData, key) })) return false;
    await postItemToChat(actor, item);
    window.Loom?.itemUsed?.(actor.id, item.id);
    return true;
  } finally {
    CLASS_POWER_LOCKS.delete(actor.id);
  }
}

function requireTargets(maximum = Infinity) {
  const targets = selectedCastIds();
  if (targets.length && targets.length <= maximum) return targets;
  window.Loom?.showToast?.(localizeClassFeature('PowerSelectTargets').replace('{max}', maximum === Infinity ? '∞' : String(maximum)), 'warning');
  return null;
}

function rollPowerAmount(actor, label, formula) {
  const amount = evaluateDamageFormula(formula);
  window.Loom.dispatchRoll({ formula: String(amount), actorId: actor.id, mode: 'public', meta: { label: `${label} (${formula})` } });
  return amount;
}

const putFeature = (item, data) => window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data });

async function creatureTypeOf(castId) {
  const cast = await window.Loom.api.get(`/cast/${encodeURIComponent(castId)}`);
  const record = cast?.isLinked === true && cast.actorId ? await window.Loom.api.get(`/actors/${encodeURIComponent(cast.actorId)}`) : cast;
  const details = record?.systemData?.details || {};
  return String(details.creatureType || details.type?.value || (typeof details.type === 'string' ? details.type : '')).toLowerCase();
}

async function useClericChannelDivinity({ actor, item, items, mod }) {
  const level = classLevelOf(items, 'cleric');
  const choice = await grappleSelect(item.name, [
    ['heal', localizeClassFeature('DivineSparkHeal')], ['radiant', localizeClassFeature('DivineSparkRadiant')],
    ['necrotic', localizeClassFeature('DivineSparkNecrotic')], ['turn', localizeClassFeature('TurnUndead')],
    ['other', localizeClassFeature('ChannelDivinityOther')],
  ], localizeClassFeature('Confirm'), 'ClassFeatures', 'heal');
  if (!choice) return false;
  if (choice === 'other') return await consumeUse(actor, item);
  let targets = requireTargets(choice === 'turn' ? Infinity : 1);
  if (!targets) return false;
  if (choice === 'turn') {
    // A creature with no recorded type stays in: the GM can still decide.
    const types = await Promise.all(targets.map(creatureTypeOf));
    targets = targets.filter((_, index) => !types[index] || /undead|morto/.test(types[index]));
    if (!targets.length) {
      window.Loom?.showToast?.(localizeClassFeature('TurnUndeadNone'), 'warning');
      return false;
    }
  }
  if (!await consumeUse(actor, item)) return false;
  const dc = await classSaveDC(actor, 'wis');
  if (choice === 'turn') {
    const sear = ownsClassFeature(items, 'cleric', 'sear-undead', 5)
      ? rollPowerAmount(actor, localizeClassFeature('SearUndead'), `${Math.max(1, mod('wis'))}d8`) : 0;
    for (const targetCastId of targets) await offerForcedSave({ title: localizeClassFeature('TurnUndead'), targetCastId, ability: 'wis', dc,
      markers: ['frightened', 'incapacitated'], endsOnDamage: true, ...(sear ? { damage: { amount: sear, type: 'radiant' } } : {}) });
    return true;
  }
  const amount = rollPowerAmount(actor, localizeClassFeature('DivineSpark'), addFlatBonus(`${divineSparkDice(level)}d8`, mod('wis')));
  if (choice === 'heal') await applyHealToTargets(amount, targets);
  else await offerForcedSave({ title: localizeClassFeature('DivineSpark'), targetCastId: targets[0], ability: 'con', dc,
    damage: { amount, type: choice, half: true } });
  return true;
}

const CLASS_POWERS = {
  'channel-divinity': useClericChannelDivinity,
  'abjure-foes': async ({ actor, items, mod }) => {
    const targets = requireTargets(Math.max(1, mod('cha')));
    const channel = classFeatureItem(items, 'paladin', 'channel-divinity');
    if (!targets || !channel || !await consumeUse(actor, channel)) return false;
    const dc = await classSaveDC(actor, 'cha');
    for (const targetCastId of targets) await offerForcedSave({ title: localizeClassFeature('AbjureFoes'), targetCastId, ability: 'wis', dc,
      markers: ['frightened'], endsOnDamage: true });
    return true;
  },
  'cutting-words': async ({ actor, items }) => {
    const bardic = classFeatureItem(items, 'bard', 'bardic-inspiration');
    const combat = window.Loom?.combat;
    const spent = actor.systemData?.resources?.srd5eReactionSpent || null;
    if (!bardic) return false;
    if (!reactionReady(spent, combat)) {
      window.Loom?.showToast?.(localizeClassFeature('PowerNoReaction'), 'warning');
      return false;
    }
    if (!await consumeUse(actor, bardic)) return false;
    const record = spendReaction(spent, combat, actor.id, findTokenIdForActor(actor.id));
    if (record) await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: { srd5eReactionSpent: record } } });
    rollPowerAmount(actor, localizeClassFeature('CuttingWordsSubtract'), `1${bardicInspirationDieAtLevel(classLevelOf(items, 'bard'))}`);
    return true;
  },
  'dark-ones-blessing': async ({ actor, items, mod }) =>
    await applyTempHp(actor, Math.max(1, mod('cha') + classLevelOf(items, 'warlock'))) !== null,
  'fiendish-resilience': async ({ item, data }) => {
    const types = ['acid', 'bludgeoning', 'cold', 'fire', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'];
    const type = await grappleSelect(item.name, types.map((value) => [value, window.Loom?.i18n?.localize?.(`SRD5E.Damage.${value[0].toUpperCase()}${value.slice(1)}`) || value]),
      localizeClassFeature('Confirm'), 'ClassFeatures', data.bonuses?.traits?.dr?.[0]);
    if (!types.includes(type)) return false;
    await putFeature(item, { ...data, bonuses: { ...(data.bonuses || {}), traits: { ...(data.bonuses?.traits || {}), dr: [type] } } });
    return true;
  },
  'hurl-through-hell': async ({ actor, item }) => {
    const targets = requireTargets(1);
    if (!targets) return false;
    const synced = itemWithClassUsesSynced(actor, item);
    const pact = actor.systemData?.resources?.pactMagic;
    if (Number((synced.system || synced.data).uses?.value) <= 0 && Number(pact?.value) > 0 && !pact.needsReview) {
      if (!await grappleConfirm(item.name, localizeClassFeature('PowerSpendPactSlot'), localizeClassFeature('Confirm'), 'ClassFeatures')) return false;
      await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: { pactMagic: { ...pact, value: Number(pact.value) - 1 } } } });
    } else if (!await consumeUse(actor, item)) return false;
    const fiend = /fiend|infero|ínfero/.test(await creatureTypeOf(targets[0]));
    const amount = fiend ? 0 : rollPowerAmount(actor, item.name, '8d10');
    await offerForcedSave({ title: item.name, targetCastId: targets[0], ability: 'cha', dc: await classSaveDC(actor, 'cha'),
      markers: ['incapacitated'], damage: { amount, type: 'psychic' } });
    return true;
  },
  overchannel: async ({ item, data }) => {
    const armed = data.overchannelArmed === true;
    if (!armed && Number(data.overchannelUses) > 0 && !await grappleConfirm(item.name,
      localizeClassFeature('OverchannelWarning').replace('{dice}', `${Number(data.overchannelUses) + 1}d12`), localizeClassFeature('Confirm'), 'ClassFeatures')) return false;
    await putFeature(item, { ...data, overchannelArmed: !armed });
    window.Loom?.showToast?.(localizeClassFeature(armed ? 'OverchannelOff' : 'OverchannelOn'), 'info');
    return !armed;
  },
  'precise-hunter': async ({ actor }) => {
    if (!requireTargets(1) || !await markHuntersTarget(actor)) return false;
    window.Loom?.showToast?.(localizeClassFeature('PreciseHunterMarked'), 'info');
    return true;
  },
  metamagic: async ({ actor, item, items }) => {
    const known = new Set(items.filter((entry) => entry.type === 'feature').flatMap((entry) => (entry.system || entry.data || {}).selectedMetamagic || []));
    const options = METAMAGIC_OPTIONS.filter((option) => !known.size || known.has(option.identifier));
    const chosen = await grappleSelect(item.name, options.map((option) => [option.identifier,
      `${localizeClassFeature(`Metamagic.${option.identifier}`)} (${METAMAGIC_COSTS[option.identifier] || 1})`]), localizeClassFeature('Confirm'), 'ClassFeatures');
    const option = options.find((entry) => entry.identifier === chosen);
    if (!option) return false;
    const cost = METAMAGIC_COSTS[option.identifier] || 1;
    if (!isSorceryPointsResourceLabel(actor.systemData?.resources?.primary?.label)) {
      window.Loom?.showToast?.(localizeClassFeature('FontOfMagicResourceUnavailable'), 'warning');
      return false;
    }
    if (!await spendClassResource(actor, cost)) return false;
    await window.Loom.chat.post({ speaker: window.Loom.chat.author({ actor }), content: option.name, flags: { srd5e: {
      name: `${actor.name} — ${localizeClassFeature(`Metamagic.${option.identifier}`)}`, description: `<p>${localizeClassFeature(`MetamagicText.${option.identifier}`)}</p>` } } });
    return true;
  },
};

export async function activateFeature(actor, item) {
  if (!actor || !item) return false;
  syncSorceryPoints(actor.systemData?.resources, actor.items || []);
  const idata = item.system || item.data || {};
  const powerId = classPowerId(item, actor.items || []);
  if (powerId) return useClassPower(actor, item, powerId);
  if (item.type === 'feature' && isInnateSorcery(idata)) return activateInnateSorcery(actor, item);
  if (item.type === 'feature' && idata.classIdentifier === 'sorcerer'
    && classFeatureIdentifier(idata) === 'font-of-magic') return useFontOfMagic(actor, item);
  if (item.type === 'feature' && idata.classIdentifier === 'druid'
    && classFeatureIdentifier(idata) === 'wild-resurgence') return useWildResurgence(actor, item);
  if (item.type === 'feature' && idata.classIdentifier === 'paladin'
    && classFeatureIdentifier(idata) === 'sacred-weapon') return useSacredWeapon(actor, item);
  if (item.type === 'feature' && idata.classIdentifier === 'cleric'
    && classFeatureIdentifier(idata) === 'preserve-life') return usePreserveLife(actor, item);
  if (item.type === 'feature' && idata.classIdentifier === 'rogue'
    && classFeatureIdentifier(idata) === 'steady-aim') return activateSteadyAim(actor, item);
  if (item.type === 'feature' && isClassUsePool(idata) && !syncedClassUsePool(idata, actor.items || [])) return false;
  if (!await itemEffectsReady(item)) return false;
  if (item.type === 'feature' && idata.classIdentifier === 'barbarian' && classFeatureIdentifier(idata) === 'rage') {
    return toggleRage(actor, item);
  }
  if (item.type === 'feature' && idata.classIdentifier === 'monk' && idata.identifier === 'flurry-of-blows') {
    return useMonkFlurryOfBlows(actor, item);
  }
  if (item.type === 'feature' && idata.classIdentifier === 'ranger' && classFeatureIdentifier(idata) === 'tireless') {
    const rangerLevel = Math.max(0, ...(actor.items || []).filter((entry) => entry.type === 'class'
      && (entry.system || entry.data || {}).classIdentifier === 'ranger')
      .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
    if (rangerLevel < 10) return false;
    const wisdomModifier = Number(actor.systemData?.abilities?.wis?.modifier) || 0;
    const uses = syncTirelessUses(idata.uses || {}, wisdomModifier);
    if (uses.value <= 0) {
      window.Loom?.showToast?.(localizeClassFeature('TirelessNoUses'), 'warning');
      return false;
    }
    const roll = 1 + Math.floor(Math.random() * 8);
    const amount = tirelessTemporaryHitPoints(roll, wisdomModifier);
    const nextUses = { ...uses, value: uses.value - 1 };
    await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: { ...idata, uses: nextUses } });
    try {
      const applied = await applyTempHp(actor, amount);
      if (applied === null) {
        await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: { ...idata, uses } });
        return false;
      }
      return true;
    } catch (error) {
      await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: { ...idata, uses } }).catch(() => {});
      throw error;
    }
  }
  if (item.type === 'feature' && idata.classIdentifier === 'monk' && classFeatureIdentifier(idata) === 'wholeness-of-body') {
    const lockKey = `${actor.id}:wholeness-of-body`;
    if (UNCANNY_METABOLISM_LOCKS.has(lockKey)) return false;
    UNCANNY_METABOLISM_LOCKS.add(lockKey);
    try {
    const monkLevel = Math.max(0, ...(actor.items || []).filter((entry) => entry.type === 'class'
      && (entry.system || entry.data || {}).classIdentifier === 'monk')
      .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
    if (monkLevel < 6) return false;
    const wisdomModifier = Number(actor.systemData?.abilities?.wis?.modifier) || 0;
    const uses = syncWholenessUses(idata.uses || {}, wisdomModifier);
    if (uses.value <= 0) {
      window.Loom?.showToast?.(localizeClassFeature('WholenessOfBodyNoUses'), 'warning');
      return false;
    }
    const nextUses = { ...uses, value: uses.value - 1 };
    await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: { ...idata, uses: nextUses } });
    try {
      const formula = `1${martialArtsDieAtLevel(monkLevel)} + ${wisdomModifier}`;
      window.Loom.dispatchRoll({ formula, actorId: actor.id, mode: 'public', meta: {
        label: localizeClassFeature('WholenessOfBody'),
        srd5eHeal: { targetActorId: String(actor.id) },
      } });
      await postItemToChat(actor, item);
      return true;
    } catch (error) {
      await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: { ...idata, uses } }).catch(() => {});
      throw error;
    }
    } finally {
      UNCANNY_METABOLISM_LOCKS.delete(lockKey);
    }
  }

  const costResult = await executeFeatureResourceCosts(actor, itemWithClassUsesSynced(actor, item), { consumeUse, spendClassResource });
  if (!costResult.valid) {
    const message = costResult.reason === 'uses-depleted'
      ? `${item.name}: no uses remaining.`
      : costResult.reason === 'resource-unavailable'
        ? `${item.name}: ${costResult.resource} pool is not configured.`
        : `Not enough ${costResult.resource}.`;
    window.Loom?.showToast?.(message, 'warning');
    return false;
  }

  // Generic "heal yourself with a class die" mechanic (Second Wind is the
  // SRD's only Fighter example, but the shape isn't Fighter-specific — any
  // future feature with the same `selfHeal: {die, addLevel}` data gets the
  // same automation for free). Same average-roll convention as spendHitDie
  // (die/2 rounded up) — dispatchRoll is fire-and-forget, see that
  // function's comment for why the mechanical amount doesn't wait on it.
  const selfHeal = idata.selfHeal ?? (idata.classIdentifier === 'fighter'
    && classFeatureIdentifier(idata) === 'second-wind' ? { die: 'd10', addLevel: true } : null);
  if (selfHeal?.die) {
    const classLevel = idata.classIdentifier
      ? Math.max(0, ...(actor.items || []).filter((entry) => entry.type === 'class'
        && (entry.system || entry.data || {}).classIdentifier === idata.classIdentifier)
        .map((entry) => Number((entry.system || entry.data || {}).levels) || 0))
      : Number(actor.systemData?.details?.level) || 1;
    const level = classLevel || Number(actor.systemData?.details?.level) || 1;
    const bonus = selfHeal.addLevel ? level : 0;
    const formula = bonus !== 0 ? `1${selfHeal.die} + ${bonus}` : `1${selfHeal.die}`;
    const amount = evaluateDamageFormula(formula);
    window.Loom?.dispatchRoll?.({ formula: String(amount), actorId: actor.id, mode: 'public', meta: { label: `${item.name}: ${amount}` } });
    await applyHeal(actor, amount, { label: item.name });
  }

  if (Array.isArray(idata.effects) && idata.effects.length) {
    await applySpellOrItemEffects(actor, item, { targetActorId: actor.id });
  }

  await postItemToChat(actor, item);
  const featRange = parseCastRange(idata);
  window.Loom?.itemUsed?.(actor.id, item.id, featRange ? { range: featRange } : undefined);
  return true;
}

const BARDIC_GRANT_LOCKS = new Set();
const PENDING_BARDIC_GRANTS = new Map();

/** Font of Inspiration: spend a spell slot of any level to restore one use. */
export async function recoverBardicInspiration(actor, item) {
  if (!actor?.id || !item?.id) return false;
  const lockKey = `${actor.id}:${item.id}:font`;
  if (BARDIC_GRANT_LOCKS.has(lockKey)) return false;
  BARDIC_GRANT_LOCKS.add(lockKey);
  try {
    const freshActor = await window.Loom.api.get(`/actors/${encodeURIComponent(actor.id)}?populate=true`);
    const bardLevel = Math.max(0, ...(freshActor?.items || []).filter((entry) => entry.type === 'class'
      && (entry.system || entry.data || {}).classIdentifier === 'bard')
      .map((entry) => Number((entry.system || entry.data || {}).levels) || 0));
    const freshItem = await window.Loom.api.get(`/items/${encodeURIComponent(item.id)}`);
    const data = freshItem?.system || freshItem?.data || {};
    const uses = data.uses || {};
    const current = Number(uses.value) || 0;
    const max = Number(uses.max) || 0;
    if (bardLevel < 5 || data.identifier !== 'bardic-inspiration' || current >= max) return false;
    const resources = freshActor.systemData?.resources || {};
    const options = Object.entries(resources.spellSlots || {}).filter(([, slot]) => (Number(slot?.value) || 0) > 0)
      .map(([level, slot]) => ({ level, pool: 'spell', value: Number(slot.value) }));
    const pact = resources.pactMagic;
    if (pact && !pact.needsReview && (Number(pact.value) || 0) > 0) {
      options.push({ level: String(pact.spellLevel), pool: 'pact', value: Number(pact.value) });
    }
    if (!options.length) return false;
    let choice = options[0];
    if (options.length > 1) {
      const result = await LoomDialog.wait({
        window: { title: localizeClassFeature('BardicFontUseTitle') },
        content: localizeClassFeature('BardicFontUsePrompt'),
        width: 440,
        buttons: [
          { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => null },
          ...options.map((option) => ({ action: `${option.pool}-${option.level}`, label: `${option.pool === 'pact' ? 'Pact' : 'Level'} ${option.level}`, variant: 'primary', callback: () => option })),
        ],
      });
      if (!result) return false;
      choice = result;
    }
    const nextResources = { ...resources };
    if (choice.pool === 'pact') {
      nextResources.pactMagic = { ...pact, value: choice.value - 1 };
    } else {
      const slot = resources.spellSlots?.[choice.level];
      nextResources.spellSlots = { ...(resources.spellSlots || {}), [choice.level]: { ...slot, value: choice.value - 1 } };
    }
    await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources: nextResources } });
    try {
      await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, {
        data: { ...data, uses: { ...uses, value: Math.min(max, current + 1) } },
      });
    } catch (error) {
      await window.Loom.api.put(`/actors/${encodeURIComponent(actor.id)}`, { systemData: { resources } }).catch(() => {});
      throw error;
    }
    await postItemToChat(actor, item);
    return true;
  } catch (error) {
    console.warn('[srd5e] Font of Inspiration recovery failed:', error);
    window.Loom?.showToast?.(error.message || 'Font of Inspiration could not restore a use.', 'warning');
    return false;
  } finally {
    BARDIC_GRANT_LOCKS.delete(lockKey);
  }
}

/** Grant one Bardic Inspiration die to exactly one selected cast. */
export async function grantBardicInspiration(actor, item, targetCastId) {
  if (!actor?.id || !item?.id || !targetCastId) return false;
  const data = item.system || item.data || {};
  if (item.type !== 'feature' || data.classIdentifier !== 'bard' || data.identifier !== 'bardic-inspiration') return false;
  const lockKey = `${actor.id}:${item.id}`;
  if (BARDIC_GRANT_LOCKS.has(lockKey)) return false;
  BARDIC_GRANT_LOCKS.add(lockKey);
  let refundUse = false;
  try {
    const target = await window.Loom.api.get(`/cast/${encodeURIComponent(targetCastId)}`);
    if (!target?.id || String(target.actorId || target.id) === String(actor.id)) return false;
    const eligible = await LoomDialog.wait({
      window: { title: localizeClassFeature('BardicInspirationUse') },
      content: localizeClassFeature('BardicInspirationEligibilityConfirm'),
      width: 440,
      buttons: [
        { action: 'cancel', label: localizeClassFeature('Cancel'), variant: 'ghost', callback: () => false },
        { action: 'confirm', label: localizeClassFeature('Confirm'), variant: 'primary', callback: () => true },
      ],
    });
    if (eligible !== true) return false;
    const fresh = await window.Loom.api.get(`/items/${encodeURIComponent(item.id)}`);
    const freshData = fresh?.system || fresh?.data || {};
    if (freshData.identifier !== 'bardic-inspiration' || Number(freshData.uses?.value) <= 0) return false;
    const die = String(freshData.bardicInspirationDie || 'd6').toLowerCase();
    if (!/^d(?:6|8|10|12)$/.test(die)) return false;
    const { templates } = await ensureItemEffectTemplates(fresh);
    const template = templates.find((entry) => !entry.disabled && entry.tags?.includes('bardic-inspiration') && entry.tags.includes(die));
    if (!template) throw new Error('Bardic Inspiration template unavailable.');
    const uses = freshData.uses;
    const nextData = { ...freshData, uses: { ...uses, value: Number(uses.value) - 1 } };
    await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: nextData });
    refundUse = true;
    const result = await window.Loom.effects.apply({ templateId: template.id, targetCastId: target.id });
    if (result.status === 'pending' && result.requestId) {
      const requestId = String(result.requestId);
      const pending = { itemId: item.id, actorId: actor.id, castId: target.id, templateId: template.id };
      PENDING_BARDIC_GRANTS.set(requestId, pending);
      try { globalThis.localStorage?.setItem(`srd5e:bardic-pending:${requestId}`, JSON.stringify(pending)); } catch {}
      return true;
    }
    if (result.status !== 'applied') throw new Error(result.error || result.status || 'Bardic Inspiration was not applied.');
    refundUse = false;
    await postItemToChat(actor, item).catch((error) => console.warn('[srd5e] Could not post Bardic Inspiration:', error));
    return true;
  } catch (error) {
    console.warn('[srd5e] Bardic Inspiration grant failed:', error);
    if (refundUse) {
      const latest = await window.Loom.api.get(`/items/${encodeURIComponent(item.id)}`).catch(() => null);
      const latestData = latest?.system || latest?.data;
      if (latestData?.uses) await window.Loom.api.put(`/items/${encodeURIComponent(item.id)}`, { data: { ...latestData,
        uses: { ...latestData.uses, value: Math.min(Number(latestData.uses.max) || 0, (Number(latestData.uses.value) || 0) + 1) } } })
        .catch((error) => console.warn('[srd5e] Bardic Inspiration refund failed:', error));
    }
    window.Loom?.showToast?.(error.message || 'Bardic Inspiration could not be granted.', 'warning');
    return false;
  } finally {
    BARDIC_GRANT_LOCKS.delete(lockKey);
  }
}

export async function settleBardicGrantDenied(requestId) {
  const key = `srd5e:bardic-pending:${String(requestId)}`;
  let pending = PENDING_BARDIC_GRANTS.get(String(requestId));
  if (!pending) {
    try { pending = JSON.parse(globalThis.localStorage?.getItem(key) || 'null'); } catch { pending = null; }
  }
  if (!pending) return false;
  PENDING_BARDIC_GRANTS.delete(String(requestId));
  try { globalThis.localStorage?.removeItem(key); } catch {}
  const item = await window.Loom.api.get(`/items/${encodeURIComponent(pending.itemId)}`).catch(() => null);
  const data = item?.system || item?.data;
  if (!data?.uses) return false;
  await window.Loom.api.put(`/items/${encodeURIComponent(pending.itemId)}`, { data: { ...data,
    uses: { ...data.uses, value: Math.min(Number(data.uses.max) || 0, (Number(data.uses.value) || 0) + 1) } } });
  window.Loom?.showToast?.('Bardic Inspiration was denied; the use was restored.', 'warning');
  return true;
}

export function settleBardicGrantApplied(event) {
  const effect = event?.data || event;
  const castId = effect?.castId || effect?.targetCastId;
  if (!castId || !effect?.templateId) return false;
  let settled = false;
  for (const [requestId, pending] of PENDING_BARDIC_GRANTS) {
    if (String(pending.castId) !== String(castId) || String(pending.templateId) !== String(effect.templateId)) continue;
    PENDING_BARDIC_GRANTS.delete(requestId);
    try { globalThis.localStorage?.removeItem(`srd5e:bardic-pending:${requestId}`); } catch {}
    settled = true;
  }
  return settled;
}

export async function useConsumable(actor, item) {
  if (!actor || !item) return null;
  const idata = item.system || item.data || {};
  if (hasItemSpellcasting(idata)) return useSpellItem(actor, item);
  const healingFormula = consumableHealingFormula(idata);
  const actionCost = normalizeItemActionCost(idata.actionCost ?? (idata.identifier === 'pocao-de-cura' ? 'bonus_action' : null));
  const localizeItemUse = (key) => window.Loom?.i18n?.localize?.(`SRD5E.ItemUse.${key}`) || key;
  if ((idata.healing?.formulasByRarity || idata.identifier === 'pocao-de-cura') && !healingFormula) {
    window.Loom?.showToast?.(localizeItemUse('HealingPotionRarityInvalid'), 'warning');
    return null;
  }
  const dialogContent = document.createElement('p');
  const costLabel = localizeItemUse(ITEM_ACTION_COST_LABEL_KEYS[actionCost]);
  const dialogTitle = localizeItemUse('UseItemTitle').replace('{item}', item.name);
  dialogContent.textContent = itemActionCostNoticeKey(actionCost) === 'UnknownCostWarning'
    ? localizeItemUse('UnknownCostWarning').replace('{item}', item.name)
    : localizeItemUse('KnownCostConfirmation').replace('{item}', item.name).replace('{cost}', costLabel);
  const reminderKey = itemActionReminderKey(actionCost);
  if (reminderKey) dialogContent.textContent += ` ${localizeItemUse(reminderKey)}`;
  const healingPotion = healingFormula && (idata.healing?.formulasByRarity || [
    'potion-of-healing', 'potion-of-greater-healing', 'potion-of-superior-healing',
    'potion-of-supreme-healing', 'pocao-de-cura',
  ].includes(idata.identifier));
  const targets = window.Loom?.user?.targets || [];
  const target = healingPotion && targets.length === 1 ? targets[0] : null;
  const recipientId = typeof target === 'string' ? target : target?.castId || target?.id;
  if (recipientId) dialogContent.textContent += ` ${localizeItemUse('HealingPotionRange')}`;
  const confirmed = await LoomDialog.wait({
    window: { title: dialogTitle },
    content: dialogContent,
    width: 420,
    buttons: [
      { action: 'cancel', label: localizeItemUse('Cancel'), variant: 'ghost', callback: () => null },
      { action: 'confirm', label: localizeItemUse(healingPotion ? 'HealingPotionDrink' : 'Continue'), variant: 'primary', callback: () => true },
      ...(recipientId ? [{
        action: 'administer', label: localizeItemUse('HealingPotionAdminister'),
        variant: 'primary', callback: () => 'administer',
      }] : []),
    ],
  });
  if (confirmed !== true && confirmed !== 'administer') return null;
  if (!await itemEffectsReady(item)) return null;
  // 1) uses
  const uses = idata.uses;
  const max = Number(uses?.max) || 0;
  if (max > 0) {
    const ok = await consumeUse(actor, item);
    if (!ok) return null;
  }
  // 2) healing
  if (healingFormula) {
    const total = idata.identifier === 'potion-of-healing'
      ? rollPotionOfHealing()
      : evaluateDamageFormula(healingFormula);
    const administer = confirmed === 'administer';
    if (!administer) await applyHeal(actor, total);
    window.Loom.dispatchRoll({
      formula: String(total), actorId: actor.id, mode: 'public',
      meta: { label: `Healing: ${item.name}`, ...(administer ? { srd5eHeal: { targetBound: true, targetId: String(recipientId) } } : {}) },
    });
  }
  // 3) damage
  if (idata.damage?.formula) {
    const type = idata.damage?.type || '';
    const total = evaluateDamageFormula(idata.damage.formula);
    window.Loom.dispatchRoll({ formula: String(total), actorId: actor.id, mode: 'public', meta: { label: `Damage: ${item.name}${type ? ` (${type})` : ''}`, srd5eDamage: { amount: total, type } } });
  }
  // 4) spell (scroll)
  if (idata.spell?.name) {
    const spellName = String(idata.spell.name).trim().toLowerCase();
    const spellItem = (actor.items || []).find((i) => i.type === 'spell' && String(i.name || '').toLowerCase() === spellName);
    if (spellItem) {
      await castSpell(actor, spellItem, { free: true });
    }
  }

  // Active Effects declared on consumable (potions, scrolls, wondrous items)
  if (Array.isArray(idata.effects) && idata.effects.length) {
    await applySpellOrItemEffects(actor, item, { targetActorId: actor.id });
  }

  // 5-6) quantity / destroy and post card (post before delete so card has data)
  await postItemToChat(actor, item);
  const itemRange = parseCastRange(idata);
  window.Loom?.itemUsed?.(actor.id, item.id, itemRange ? { range: itemRange } : undefined);
  const after = consumableAfterUse(idata);
  if (after?.delete) await window.Loom.api.delete(`/items/${item.id}`);
  else if (after?.data) await window.Loom.api.put(`/items/${item.id}`, { data: after.data });
  return true;
}

function localizeItemSpell(key, fallback) {
  const text = window.Loom?.i18n?.localize?.(`SRD5E.ItemSpell.${key}`);
  return text && text !== `SRD5E.ItemSpell.${key}` ? text : fallback;
}

/** Spell entry from the compendium by exact name (the item casts it, not the actor's spell list). */
async function findCompendiumSpell(name) {
  const wanted = String(name || '').trim().toLocaleLowerCase();
  const entries = await searchCompendiumEntries('spell', name, true);
  return entries.find((entry) => String(entry.name || '').trim().toLocaleLowerCase() === wanted) || null;
}

/** Spell-like item the cast card and its buttons work with, carrying the item's resolved stats. */
function itemCastSpell(entry, itemCast) {
  const data = { ...(entry.data || {}), prepared: true, uses: { value: 0, max: 0 }, itemCast };
  return { id: entry.id, name: entry.name, type: 'spell', system: data, data };
}

/** Rebuilds a cast-from-item spell for a chat card button (the spell is not on the actor). */
export async function loadItemCastSpell(itemCast) {
  const entry = itemCast?.name ? await findCompendiumSpell(itemCast.name) : null;
  return entry ? itemCastSpell(entry, itemCast) : null;
}

function wielderSpellcasting(actor) {
  const sd = actor.systemData || {};
  const items = actor.items || [];
  const classes = items.filter((i) => i.type === 'class').map((i) => (i.system || i.data || {}).classIdentifier).filter(Boolean);
  const casterClass = classes.some((c) => Object.hasOwn(SPELLCASTING_ABILITY_BY_CLASS, c));
  const ability = casterClass ? spellcastingStats(sd, {}, items).ability : '';
  const abilityData = sd.abilities?.[ability] || {};
  const abilityMod = Number.isFinite(Number(abilityData.modifier)) ? Number(abilityData.modifier)
    : Math.floor(((Number(abilityData.value) || 10) - 10) / 2);
  const slotLevels = Object.entries(sd.resources?.spellSlots || {}).filter(([, slot]) => (Number(slot?.max) || 0) > 0).map(([lvl]) => Number(lvl));
  const pactLevel = Number(sd.resources?.pactMagic?.max) > 0 ? Number(sd.resources.pactMagic.spellLevel) || 0 : 0;
  return { classes, ability, abilityMod, prof: Number(sd.attributes?.prof?.value) || 0, maxCastableLevel: Math.max(0, pactLevel, ...slotLevels) };
}

/** Local d20 + modifier, shown in chat; returns the total. */
function rollItemCheck(actor, modifier, label) {
  const d20 = evaluateDamageFormula('1d20');
  const total = d20 + modifier;
  window.Loom?.dispatchRoll?.({ formula: String(total), actorId: actor.id, mode: 'public', meta: { label: `${label}: ${d20} ${modifier >= 0 ? '+' : '-'} ${Math.abs(modifier)} = ${total}` } });
  return total;
}

async function chooseItemSpell(item, idata) {
  const options = itemSpellOptions(idata);
  const content = document.createElement('div');
  const select = document.createElement('select');
  select.className = 'srdn-spell-slot-select';
  for (const { index, spell, reason } of options) {
    const option = document.createElement('option');
    option.value = String(index);
    const cost = Number(spell.cost) || 0;
    const usesText = spell.uses && spell.uses.max !== undefined ? ` · ${spell.uses.value ?? 0}/${spell.uses.max}` : '';
    option.textContent = `${spell.name || '?'} (${localizeItemSpell('Level', 'level')} ${spell.level}${cost ? ` · ${cost} ${localizeItemSpell('Charges', 'charges')}` : ''}${usesText})${spell.note ? ` — ${spell.note}` : ''}`;
    option.disabled = !!reason;
    select.append(option);
  }
  const firstUsable = options.find((o) => !o.reason);
  if (firstUsable) select.value = String(firstUsable.index);
  const extraLabel = document.createElement('label');
  extraLabel.textContent = `${localizeItemSpell('ExtraCharges', 'Extra charges (higher level)')} `;
  const extra = document.createElement('input');
  extra.type = 'number';
  extra.min = '0';
  extra.value = '0';
  extraLabel.append(extra);
  const syncExtra = () => {
    const max = options[Number(select.value)]?.maxExtra || 0;
    extra.max = String(max);
    extra.value = '0';
    extraLabel.hidden = max <= 0;
  };
  select.addEventListener('change', syncExtra);
  syncExtra();
  content.append(select, extraLabel);
  const charges = idata.charges;
  const chargesText = Number(charges?.max) > 0 ? ` (${charges.value ?? 0}/${charges.max} ${localizeItemSpell('Charges', 'charges')})` : '';
  return LoomDialog.wait({
    window: { title: `${item.name}${chargesText}` },
    content,
    buttons: [
      { action: 'cancel', label: localizeItemSpell('Cancel', 'Cancel'), variant: 'ghost', callback: () => null },
      { action: 'cast', label: localizeItemSpell('Cast', 'Cast'), variant: 'primary', callback: () => (firstUsable
        ? { index: Number(select.value), extra: Math.trunc(Number(extra.value) || 0) } : null) },
    ],
  });
}

/** Blank Spell Scroll: the player writes which spell of the scroll's level it holds. */
async function chooseScrollSpell(level) {
  const entries = (await searchCompendiumEntries('spell', '', true))
    .filter((entry) => Number(entry.data?.spellLevel) === Number(level))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  if (!entries.length) return null;
  const select = document.createElement('select');
  select.className = 'srdn-spell-slot-select';
  for (const entry of entries) {
    const option = document.createElement('option');
    option.value = entry.name;
    option.textContent = entry.name;
    select.append(option);
  }
  return LoomDialog.wait({
    window: { title: localizeItemSpell('ScrollChooseSpell', 'Which spell is on this scroll?') },
    content: select,
    buttons: [
      { action: 'cancel', label: localizeItemSpell('Cancel', 'Cancel'), variant: 'ghost', callback: () => null },
      { action: 'save', label: localizeItemSpell('Save', 'Save'), variant: 'primary', callback: () => select.value },
    ],
  });
}

async function postItemSpellNotice(actor, item, text) {
  return window.Loom.chat.post({
    speaker: window.Loom.chat.author({ actor }),
    content: item.name,
    flags: { srd5e: { name: item.name, description: `<div>${text}</div>` } },
  });
}

/** Scrolls and potions: one is used up (stack decrements, last one is deleted). */
async function consumeOneItem(item, idata) {
  const qty = Number(idata.quantity) || 1;
  if (qty > 1) await window.Loom.api.put(`/items/${item.id}`, { data: { ...idata, quantity: qty - 1 } });
  else await window.Loom.api.delete(`/items/${item.id}`);
}

/**
 * SRD 5.2 "Spells Cast from Items": cast a spell an item holds (wand, staff, ring, scroll...).
 * The spell comes from the compendium, at the item's level, with the item's fixed DC/attack when
 * it has one; charges are spent only after the cast goes through and are never refilled here.
 */
export async function useSpellItem(actor, item) {
  if (!actor || !item) return null;
  let idata = item.system || item.data || {};
  if (!await itemEffectsReady(item)) return null;
  const save = async (data) => {
    await window.Loom.api.put(`/items/${item.id}`, { data });
    idata = data;
  };
  const initial = rollInitialItemCounts(idata, (formula) => evaluateDamageFormula(formula));
  if (initial) await save(initial);
  let sc = idata.spellcasting;
  if (sc.inert) {
    window.Loom?.showToast?.(localizeItemSpell('Inert', 'This item has lost its magic.'), 'warning');
    return null;
  }
  if (sc.scroll && !sc.spells[0].name) {
    // A spell typed in the sheet's "Spell Name (for scrolls)" field counts as the scroll's spell.
    const name = String(idata.spell?.name || '').trim() || await chooseScrollSpell(sc.spells[0].level);
    if (!name) return null;
    await save({ ...idata, spellcasting: { ...sc, spells: [{ ...sc.spells[0], name }] } });
    sc = idata.spellcasting;
  }
  const choice = await chooseItemSpell(item, idata);
  if (!choice) return null;
  const spent = spendItemSpell(idata, choice.index, choice.extra);
  if (spent.error) {
    window.Loom?.showToast?.(localizeItemSpell(spent.error === 'no-charges' ? 'NoCharges' : 'CannotCast', 'Not enough charges.'), 'warning');
    return null;
  }
  const spell = sc.spells[choice.index];
  const entry = await findCompendiumSpell(spell.name);
  if (!entry) {
    window.Loom?.showToast?.(localizeItemSpell('SpellNotFound', 'Spell not found in the compendium: {spell}').replace('{spell}', spell.name), 'warning');
    return null;
  }
  const wielder = wielderSpellcasting(actor);

  if (sc.scroll) {
    const mode = spellScrollMode({ spellClasses: entry.data?.classes || [], actorClasses: wielder.classes,
      spellLevel: spell.level, maxCastableLevel: wielder.maxCastableLevel });
    if (mode === 'unintelligible') {
      window.Loom?.showToast?.(localizeItemSpell('ScrollUnintelligible', 'This spell is not on your spell list: the scroll is unintelligible.'), 'warning');
      return null;
    }
    if (mode === 'check') {
      const dc = spellScrollCheckDC(spell.level);
      const total = rollItemCheck(actor, wielder.abilityMod, `${item.name} (DC ${dc})`);
      if (total < dc) {
        await postItemSpellNotice(actor, item, localizeItemSpell('ScrollCheckFailed', 'Check failed: the spell disappears from the scroll.'));
        await consumeOneItem(item, idata);
        return null;
      }
    }
  }
  if (spell.check) {
    const sd = actor.systemData || {};
    const modifier = spell.check.skill ? Number(sd.skills?.[spell.check.skill]?.total) || 0
      : Number(sd.abilities?.[spell.check.ability]?.modifier) || 0;
    const total = rollItemCheck(actor, modifier, `${item.name} (DC ${spell.check.dc})`);
    if (total < Number(spell.check.dc)) {
      await postItemSpellNotice(actor, item, localizeItemSpell('ItemCheckFailed', 'Check failed: the spell is not cast (see the item description).'));
      return null;
    }
  }

  const stats = itemSpellStats(idata, spell, wielder);
  const itemCast = { name: entry.name, source: item.name, sourceItemId: item.id, ...stats };
  const cast = await castSpell(actor, itemCastSpell(entry, itemCast), { free: true, itemCastLevel: spent.castLevel });
  if (!cast) return null;

  if (sc.consumable) {
    await consumeOneItem(item, idata);
    return true;
  }
  await save(spent.data);
  if (!spent.emptied) return true;
  const charges = spent.data.charges || {};
  const d20 = charges.lastCharge ? evaluateDamageFormula('1d20') : null;
  if (d20 !== null) {
    window.Loom?.dispatchRoll?.({ formula: String(d20), actorId: actor.id, mode: 'public', meta: { label: `${item.name}: ${localizeItemSpell('LastChargeRoll', 'last charge')} (d20)` } });
  }
  const outcome = lastChargeOutcome(charges, d20);
  if (outcome === 'destroyed') {
    await postItemSpellNotice(actor, item, localizeItemSpell('Destroyed', 'The last charge is gone: the item is destroyed.'));
    await window.Loom.api.delete(`/items/${item.id}`);
  } else if (outcome === 'inert') {
    await postItemSpellNotice(actor, item, localizeItemSpell('BecameInert', 'The item loses its magic.'));
    await save({ ...spent.data, spellcasting: { ...spent.data.spellcasting, inert: true } });
  } else if (outcome === 'regain') {
    const value = Math.min(Number(charges.max) || 0, evaluateDamageFormula(charges.lastCharge.regain));
    await postItemSpellNotice(actor, item, localizeItemSpell('Regained', 'The item regains {n} charges.').replace('{n}', String(value)));
    await save({ ...spent.data, charges: { ...charges, value } });
  }
  return true;
}

const pendingHealersKitUses = new Set();

/** Record a Healer's Kit use after the GM manually confirms the SRD target requirements. */
export async function useHealersKit(actor, item) {
  if (!actor || !item) return null;
  const useKey = `${actor.id}:${item.id}`;
  if (pendingHealersKitUses.has(useKey)) return null;
  pendingHealersKitUses.add(useKey);
  try {
  const idata = item.system || item.data || {};
  const localizeItemUse = (key) => window.Loom?.i18n?.localize?.(`SRD5E.ItemUse.${key}`) || key;
  const storedMax = Number(idata.uses?.max) || 0;
  const hasStoredCount = idata.uses?.value !== null && idata.uses?.value !== undefined && Number.isInteger(Number(idata.uses.value));
  const asksForRemainingUses = storedMax !== HEALERS_KIT_USES || !hasStoredCount;
  const form = document.createElement('div');
  const targetLabel = document.createElement('label');
  targetLabel.textContent = localizeItemUse('HealersKitTarget');
  const targetInput = document.createElement('input');
  targetInput.type = 'text';
  targetInput.maxLength = 120;
  targetInput.autocomplete = 'off';
  targetLabel.append(targetInput);
  form.append(targetLabel);

  let usesInput;
  if (asksForRemainingUses) {
    const usesLabel = document.createElement('label');
    usesLabel.textContent = localizeItemUse('HealersKitRemainingUses').replace('{max}', String(HEALERS_KIT_USES));
    usesInput = document.createElement('input');
    usesInput.type = 'number';
    usesInput.min = '0';
    usesInput.max = String(HEALERS_KIT_USES);
    usesInput.step = '1';
    usesLabel.append(usesInput);
    form.append(usesLabel);
  }

  const confirmLabel = document.createElement('label');
  const prerequisiteCheckbox = document.createElement('input');
  prerequisiteCheckbox.type = 'checkbox';
  confirmLabel.append(prerequisiteCheckbox, document.createTextNode(` ${localizeItemUse('HealersKitConfirmTarget')}`));
  form.append(confirmLabel);
  const note = document.createElement('p');
  note.textContent = localizeItemUse('HealersKitManualNote');
  form.append(note);

  const confirmation = await LoomDialog.wait({
    window: { title: `${localizeItemUse('HealersKitTitle')} — ${item.name}` },
    content: form,
    width: 440,
    buttons: [
      { action: 'cancel', label: localizeItemUse('Cancel'), variant: 'ghost', callback: () => null },
      {
        action: 'confirm', label: localizeItemUse('Continue'), variant: 'primary',
        callback: () => ({
          targetName: targetInput.value.trim(),
          confirmedUnconsciousAtZeroHp: prerequisiteCheckbox.checked,
          remainingUses: usesInput?.value,
        }),
      },
    ],
  });
  if (!confirmation) return null;

  const plan = resolveHealersKitUse(idata, confirmation);
  if (!plan.valid) {
    const errorKey = {
      'wrong-item': 'HealersKitWrongItem',
      'action-cost-unverified': 'HealersKitCostUnverified',
      'target-required': 'HealersKitTargetRequired',
      'target-prerequisite-unconfirmed': 'HealersKitConfirmRequired',
      'remaining-uses-invalid': 'HealersKitUsesInvalid',
    }[plan.error] || 'HealersKitUsesInvalid';
    window.Loom?.showToast?.(localizeItemUse(errorKey), 'warning');
    return null;
  }

  await window.Loom.api.put(`/items/${item.id}`, { data: { ...idata, uses: plan.uses, actionCost: plan.actionCost } });
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const target = escapeHtml(plan.targetName);
  try {
    await window.Loom.chat.post({
      speaker: window.Loom.chat.author({ actor }),
      content: item.name,
      flags: {
        srd5e: {
          name: localizeItemUse('HealersKitTitle'),
          description: `<p>${localizeItemUse('HealersKitUseRecord').replace('{target}', target).replace('{remaining}', String(plan.remainingUses))}</p>`,
        },
      },
    });
  } catch {
    window.Loom?.showToast?.(localizeItemUse('HealersKitRecordFailed'), 'warning');
  }
  return plan;
  } finally {
    pendingHealersKitUses.delete(useKey);
  }
}
