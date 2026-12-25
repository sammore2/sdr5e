// How a character opens a locked chest of the Loom's loot (`loot.checks` in ruleset.json). The Loom keeps the lock and its
// DC. Rolls are made by the server and come back through the chat; the tag in the roll's meta tells the Loom which one it is.
// SRD 5.2: Thieves' Tools, "Utilize: Pick a lock (DC 15)"; Athletics (Strength), "break something".
import { currentAdvantageMode } from './utils.mjs';
import { fetchPreparedActor } from './prepare-data.mjs';
import { applyAbilityCheckConditionModifiers, getActorConditions, rollToolCheck, srd5eRoll } from './roll-engine.mjs';

const localize = (key) => window.Loom?.i18n?.localize?.(key) || key;

/** The character's thieves' tools, by identifier or, for hand-made items, by name. */
export function findThievesTools(items) {
  return (items || []).find((item) => {
    const data = item.system || item.data || {};
    return String(data.identifier || '').startsWith('thieves-tools') || /thieves.? tools|ferramentas de ladr/i.test(item.name || '');
  }) || null;
}

export async function rollLootCheck(actorId, checkId, tag) {
  const actor = await fetchPreparedActor(actorId);
  if (!actor) return false;
  if (checkId === 'pick') {
    const tools = findThievesTools(actor.items);
    if (!tools) {
      const { showToast } = await import('/_loom/sdk/index.js');
      showToast?.(localize('SRD5E.Loot.NeedTools'), 'info');
      return false;
    }
    return (await rollToolCheck(actor, tools, { lootCheck: tag })) === true;
  }
  if (checkId === 'force') {
    const sd = actor.systemData || {};
    const conditions = await getActorConditions(actor.id);
    const advantage = applyAbilityCheckConditionModifiers(currentAdvantageMode(), conditions, sd.resources?.exhaustion ?? 0, !!sd.attributes?.armor?.penalty);
    const value = Number(sd.skills?.athletics?.total ?? sd.abilities?.str?.modifier) || 0;
    return (await srd5eRoll({ label: 'Skill Check: Athletics', parts: [{ label: 'Modifier', value }], actor, advantage, testType: 'ability-check',
      extraMeta: { lootCheck: tag } })) === true;
  }
  return false;
}

export function registerLoot() {
  window.Loom?.loot?.registerRoller?.(rollLootCheck);
}
