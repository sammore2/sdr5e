// The tests an active tile of the Loom can ask for (`LoomSystem.tileTests`): saving throws, ability checks, skills and passive
// scores. Rolled like the sheet does, except that nobody is asked about cover: a trap has no attacker to hide from.
import { ABILITY_KEYS, SKILL_LABELS } from './config.mjs';
import { currentAdvantageMode, passiveScore } from './utils.mjs';
import { fetchPreparedActor, prepareActorRow } from './prepare-data.mjs';
import { classKnowledgeOrderCheckBonus, hasDangerSense, hasIndomitableMight, hasReliableTalent, primalKnowledgeAbility, resolveAdvantageSources } from './class-feature-mechanics.mjs';
import { remarkableAthleteStrengthAthleticsApplies } from './fighter-feature-mechanics.mjs';
import { hasItemAdvantage } from './magic-items.mjs';
import { rageStrengthAdvantage } from './rage-mechanics.mjs';
import { applyAbilityCheckConditionModifiers, getActorConditions, getSaveConditionOutcome, getSkillConditionOutcome, srd5eRoll } from './roll-engine.mjs';

const localize = (key) => window.Loom?.i18n?.localize?.(key) || key;
const PASSIVE_SKILLS = ['perception', 'insight', 'investigation'];

export function listTileTests() {
  const abilities = ABILITY_KEYS.map((key) => ({ key, label: localize(`srd5e.Abilities.${key}Long`) }));
  const skill = (key) => localize(`srd5e.Skills.${key}`);
  const [save, skillGroup, ability, passive] = ['Save', 'Skill', 'Ability', 'Passive'].map((key) => localize(`SRD5E.TileTests.${key}`));
  return [
    ...abilities.map(({ key, label }) => ({ id: `save:${key}`, group: save, label })),
    ...Object.keys(SKILL_LABELS).map((key) => ({ id: `skill:${key}`, group: skillGroup, label: skill(key) })).sort((a, b) => a.label.localeCompare(b.label)),
    ...abilities.map(({ key, label }) => ({ id: `check:${key}`, group: ability, label })),
    ...PASSIVE_SKILLS.map((key) => ({ id: `passive:${key}`, group: passive, label: skill(key), passive: true })),
  ];
}

/** The character of a token and its conditions. An unlinked token has its own data and conditions, not the base actor's. */
async function characterOf(tokenId) {
  const cast = await window.Loom.api.get(`/cast/${tokenId}`);
  if (!cast) return null;
  if (cast.isLinked === true && cast.actorId) {
    const actor = await fetchPreparedActor(cast.actorId);
    return actor && { actor, conditions: [...new Set([...(cast.statusMarkers || []), ...await getActorConditions(actor.id)])] };
  }
  const base = cast.actorId ? await window.Loom.api.get(`/actors/${cast.actorId}?populate=true`).catch(() => null) : null;
  const actor = prepareActorRow(structuredClone({ ...(base || {}), id: cast.actorId, name: cast.name || base?.name, type: base?.type || 'npc', items: base?.items || [], systemData: cast.systemData || {} }));
  return { actor, conditions: cast.statusMarkers || [] };
}

function saveOf(actor, key, conditions) {
  const sd = actor.systemData || {};
  const state = getSaveConditionOutcome(key, conditions, sd.resources?.exhaustion ?? 0, !!sd.attributes?.armor?.penalty, { dangerSense: hasDangerSense(actor.items), items: actor.items });
  const held = currentAdvantageMode();
  return {
    autoFail: state.autoFail, value: Number(sd.saves?.[key]?.total ?? sd.abilities?.[key]?.modifier) || 0, ability: key, testType: 'saving-throw',
    advantage: resolveAdvantageSources(Number(held === 1) + Number(!!state.advantage), Number(held === -1) + Number(!!state.disadvantage)),
  };
}

function checkOf(actor, ability, conditions, { value, advantage = false }) {
  const sd = actor.systemData || {};
  const armorPenalty = (ability === 'str' || ability === 'dex') && !!sd.attributes?.armor?.penalty;
  return {
    value, ability, testType: 'ability-check',
    advantage: applyAbilityCheckConditionModifiers(currentAdvantageMode(), conditions, sd.resources?.exhaustion ?? 0, armorPenalty, rageStrengthAdvantage(actor.items, ability) || advantage),
  };
}

function skillOf(actor, key, conditions) {
  const { abilities, skills } = actor.systemData || {};
  const items = actor.items || [];
  const skill = skills?.[key];
  const ability = primalKnowledgeAbility(items, key) || skill?.ability;
  const modifier = (k) => Number(abilities?.[k]?.modifier) || 0;
  const order = (k) => classKnowledgeOrderCheckBonus(items, key, k, abilities?.wis?.modifier);
  return {
    ...checkOf(actor, ability, conditions, {
      value: (Number(skill?.total) || 0) - modifier(skill?.ability) + modifier(ability) - order(skill?.ability) + order(ability),
      advantage: remarkableAthleteStrengthAthleticsApplies(items, key, ability) || hasItemAdvantage(items, key),
    }),
    autoFail: getSkillConditionOutcome(key, conditions).autoFail,
    reliableTalent: skill?.proficient === true && hasReliableTalent(items),
  };
}

export async function rollTileTest({ testId, tokenId, difficulty, tag }) {
  const found = await characterOf(tokenId);
  if (!found) return false;
  const { actor, conditions } = found;
  const [kind, key] = String(testId).split(':');
  if (kind === 'passive') {
    const total = passiveScore(actor.systemData?.skills?.[key]?.total, applyAbilityCheckConditionModifiers(0, conditions, 0, false, hasItemAdvantage(actor.items, key)));
    return { passed: total >= difficulty, total };
  }
  const roll = kind === 'save' ? saveOf(actor, key, conditions)
    : kind === 'skill' ? skillOf(actor, key, conditions)
      : checkOf(actor, key, conditions, { value: Number(actor.systemData?.abilities?.[key]?.modifier) || 0 });
  if (roll.autoFail) return { passed: false };
  const test = listTileTests().find((entry) => entry.id === testId);
  return (await srd5eRoll({
    label: `${test?.group}: ${test?.label}`, parts: [{ label: 'Modifier', value: roll.value }], actor, advantage: roll.advantage, testType: roll.testType,
    reliableTalent: roll.reliableTalent === true,
    extraMeta: { tileTest: tag, srd5eAbilityKey: roll.ability,
      ...(roll.ability === 'str' && kind !== 'skill' && hasIndomitableMight(actor.items) ? { srd5eIndomitableMightScore: actor.systemData?.abilities?.str?.value } : {}) },
  })) === true;
}

export const tileTests = {
  get difficulty() { return { label: localize('SRD5E.TileTests.DC'), default: 12 }; },
  list: listTileTests,
  roll: rollTileTest,
};
