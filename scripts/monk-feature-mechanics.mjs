import { classFeatureIdentifier } from './class-feature-identity.mjs';
export function monkClassLevel(items = []) {
  return Math.max(0, ...(items || []).filter((item) => item?.type === 'class'
    && (item.system || item.data || {}).classIdentifier === 'monk')
    .map((item) => Number((item.system || item.data || {}).levels) || 0));
}

export function hasMonkFeature(items = [], identifier, minimumLevel) {
  return monkClassLevel(items) >= minimumLevel && (items || []).some((item) => {
    const data = item?.system || item?.data || {};
    return item?.type === 'feature' && data.classIdentifier === 'monk' && classFeatureIdentifier(data) === identifier;
  });
}

/** Number of Unarmed Strikes in Flurry of Blows after Heightened Focus. */
export function flurryOfBlowsStrikeCount(items = []) {
  if (!hasMonkFeature(items, 'flurry-of-blows', 2)) return 0;
  return hasMonkFeature(items, 'heightened-focus', 10) ? 3 : 2;
}

/** Resolve the Monk's bonus-action option without conflating its free and Focus-cost variants. */
export function monkBonusActionPlan(identifier, spendFocus, items = []) {
  const heightened = hasMonkFeature(items, 'heightened-focus', 10);
  if (identifier === 'patient-defense') {
    if (spendFocus !== true) return { valid: true, actions: ['disengage'], focusCost: 0, temporaryHitPoints: null };
    return { valid: true, actions: ['disengage', 'dodge'], focusCost: 1,
      temporaryHitPoints: heightened ? `2${martialArtsDieAtLevel(monkClassLevel(items))}` : null };
  }
  if (identifier === 'step-of-the-wind') {
    return { valid: true, actions: spendFocus === true ? ['disengage', 'dash'] : ['dash'],
      focusCost: spendFocus === true ? 1 : 0, jumpDistanceMultiplier: spendFocus === true ? 2 : 1,
      canMoveCompanion: heightened };
  }
  return { valid: false, actions: [], focusCost: 0 };
}

export function martialArtsDieAtLevel(level) {
  const monkLevel = Math.max(1, Math.trunc(Number(level) || 1));
  return monkLevel >= 17 ? 'd12' : monkLevel >= 11 ? 'd10' : monkLevel >= 5 ? 'd8' : 'd6';
}

export const SUPERIOR_DEFENSE_RESISTANCES = Object.freeze([
  'acid', 'bludgeoning', 'cold', 'fire', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder',
]);

export function hasIncapacitatingCondition(conditions = []) {
  const incapacitating = new Set(['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious']);
  return (Array.isArray(conditions) ? conditions : []).some((condition) => incapacitating.has(String(condition).toLowerCase()));
}

export function superiorDefenseActive(state, conditions = [], now = Date.now()) {
  if (state?.active !== true || !Number.isFinite(Number(state.expiresAt)) || Number(state.expiresAt) <= now) return false;
  return !hasIncapacitatingCondition(conditions);
}

export function wholenessOfBodyHealing(martialArtsDie, wisdomModifier) {
  return Math.max(1, Number(martialArtsDie) + (Number(wisdomModifier) || 0));
}

export function uncannyMetabolismAvailable(items = []) {
  return hasMonkFeature(items, 'uncanny-metabolism', 2)
    && hasMonkFeature(items, 'monks-focus', 2)
    && (items || []).some((item) => item?.type === 'feature'
      && (item.system || item.data || {}).classIdentifier === 'monk'
      && classFeatureIdentifier(item.system || item.data || {}) === 'uncanny-metabolism'
      && (Number((item.system || item.data || {}).uses?.value) || 0) > 0);
}

export function wholenessUses(wisdomModifier) {
  return Math.max(1, Math.trunc(Number(wisdomModifier) || 0));
}

const SELF_RESTORATION_CONDITIONS = Object.freeze(new Set(['charmed', 'frightened', 'poisoned']));

/** Conditions the Monk can clear from themself at the end of each turn. */
export function selfRestorationConditions(conditions = []) {
  return [...new Set((Array.isArray(conditions) ? conditions : [])
    .map((condition) => String(condition).toLowerCase())
    .filter((condition) => SELF_RESTORATION_CONDITIONS.has(condition)))];
}

/** Self-Restoration removes at most one eligible condition at each turn end. */
export function selectSelfRestorationCondition(conditions = [], selected = null) {
  const eligible = selfRestorationConditions(conditions);
  if (!eligible.length) return null;
  if (selected == null && eligible.length === 1) return eligible[0];
  const value = String(selected || '').toLowerCase();
  return eligible.includes(value) ? value : null;
}

export function selfRestorationTurnMatches(saved, current) {
  return !!saved?.combatId && String(saved.combatId) === String(current?.combatId)
    && String(saved.castId || '') === String(current?.castId || '')
    && Number.isInteger(Number(saved.round)) && Number(saved.round) === Number(current?.round);
}

/** Perfect Focus restores Monk Focus up to 4 on Initiative when Uncanny Metabolism wasn't used. */
export function resolvePerfectFocusRecovery({ monkLevel = 0, hasFeature = false, focusValue = 0, maxFocus = 0, usedUncannyMetabolism = false } = {}) {
  const level = Math.max(0, Math.trunc(Number(monkLevel) || 0));
  const current = Math.max(0, Math.trunc(Number(focusValue) || 0));
  const maximum = Math.max(0, Math.trunc(Number(maxFocus) || 0));
  if (level < 15 || !hasFeature || usedUncannyMetabolism || current > 3 || maximum < 4) {
    return { eligible: false, current, restored: 0, value: current };
  }
  const value = Math.min(4, maximum);
  return { eligible: value > current, current, restored: Math.max(0, value - current), value };
}

export function syncWholenessUses(uses = {}, wisdomModifier = 0, restoreAll = false) {
  const max = wholenessUses(wisdomModifier);
  const oldMax = Math.max(0, Number(uses.max) || 0);
  const oldValue = Math.max(0, Math.min(oldMax, Number(uses.value) || 0));
  const spent = oldMax ? oldMax - oldValue : 0;
  return { ...uses, max, value: restoreAll || !oldMax ? max : Math.max(0, max - spent), recovery: 'lr' };
}
