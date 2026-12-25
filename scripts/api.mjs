// ══════════════════════════════════════════════════════════════════════════
// SRD5E — scripts/api.mjs
// Component Version: 0.1.0
//
// The public system API — a real centralized facade (equivalent to the
// API class of this system's first version), not a scatter of loose exports. Sheets and macros alike
// call `window.SRD5E.rollWeaponAttack(actor, item)`, never reach into
// roll-engine.mjs/effects.mjs directly, so the actual mechanic — which file
// it lives in, how it's implemented — stays free to move without breaking
// callers. Split out of srd5e.mjs (the entry point) so the entry point stays
// focused on system registration/wiring, not the API surface itself.
//
// Grouped to mirror the sections that first version used (roll/damage/heal,
// resources, conditions, effects, wizard).
// ══════════════════════════════════════════════════════════════════════════

import { windowManager } from '/_loom/sdk/index.js';
import {
  srd5eRoll, applyHeal, applyDamage, applyTempHp, rollConcentrationSave, applyDamageToTargets, applyHealToTargets,
  rollWeaponAttack, rollWeaponDamage, rollSpellAttack, rollSpellDamage, rollSpellHealing, rollSpellSave, castSpell,
  rollDeathSave, spendHitDie, spendClassResource, activateFeature, consumeUse, rollRecharge,
  toggleInspiration, setExhaustion, getActorConditions, getSaveConditionOutcome,
  applyAbilityCheckConditionModifiers, applyWeaponAttackConditionModifiers,
  isToolProficient, rollToolCheck,
  postItemToChat, useConsumable,
} from './roll-engine.mjs';
import { applyItemEffect, removeItemEffects, applyTemporaryEffect } from './effects.mjs';
import { Srd5eCharacterWizard } from './character-wizard.mjs';

export const SRD5EApi = {
  // Rolls
  roll: srd5eRoll,
  rollWeaponAttack, rollWeaponDamage, rollSpellAttack, rollSpellDamage, rollSpellHealing, rollSpellSave, castSpell,
  rollDeathSave, rollConcentrationSave,
  // Damage / healing
  applyHeal, applyDamage, applyTempHp, applyDamageToTargets, applyHealToTargets,
  // Resources (Hit Dice, the generic class-resource pool ported from the
  // first version's "Route D: Flow Modifiers (Agnostic Pools)")
  spendHitDie, spendClassResource, activateFeature, consumeUse, rollRecharge,
  // Toggles
  toggleInspiration, setExhaustion,
  // Conditions (poisoned/restrained/paralyzed/etc — SRD 5.1 advantage/
  // disadvantage rules, not VTT legado's condition system)
  getActorConditions, getSaveConditionOutcome,
  applyAbilityCheckConditionModifiers, applyWeaponAttackConditionModifiers,
  isToolProficient, rollToolCheck,
  // Active Effects (equip/unequip buffs — ported from EffectAutomation.mjs,
  // scoped down to what doesn't need a combat tracker)
  applyItemEffect, removeItemEffects, applyTemporaryEffect,
  // Chat
  postItemToChat, useConsumable, rollToolCheck,
  // Character creation
  openCharacterWizard: ({ actorId = null, existingActor = null } = {}) => {
    const wid = `srd5e-wizard-${Math.random().toString(36).slice(2, 9)}`;
    windowManager.open(wid, Srd5eCharacterWizard, { id: wid, actorId, existingActor });
  },
};
