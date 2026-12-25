// Effects a concentration spell put on creatures end with the Concentration. The GM client keeps their ids on the caster.
import { isWritingGm } from './aid-hit-points.mjs';

const dataOf = (item) => item?.system || item?.data || {};
let queue = Promise.resolve();
const inOrder = (task) => { queue = queue.then(task).catch((error) => console.error('[srd5e] Concentration effects:', error)); return queue; };

/** Ids whose Concentration is over, and the ones still held. */
export function splitConcentrationEffects(resources = {}) {
  const entries = Array.isArray(resources.concentrationEffects) ? resources.concentrationEffects : [];
  const held = (entry) => resources.concentrating === true && String(entry.concentrationId) === String(resources.concentrationId || '');
  return { ended: entries.filter((entry) => !held(entry)), held: entries.filter(held) };
}

/** A new effect came from a spell its caster is concentrating on: remember it. */
export function trackConcentrationEffect(effect) {
  if (!effect?.id || effect.sourceType !== 'item' || !effect.sourceId || !(effect.actorId || effect.castId) || !isWritingGm()) return Promise.resolve();
  return inOrder(async () => {
    const { api } = window.Loom;
    const spell = await api.get(`/items/${encodeURIComponent(effect.sourceId)}`).catch(() => null);
    if (spell?.type !== 'spell' || !spell.actorId || !dataOf(spell).concentration) return;
    const path = `/actors/${encodeURIComponent(spell.actorId)}`;
    const resources = (await api.get(path))?.systemData?.resources || {};
    if (resources.concentrating !== true || String(resources.concentratingOn) !== String(spell.id)) return;
    await api.put(path, { systemData: { resources: { concentrationEffects: [
      ...(resources.concentrationEffects || []), { id: String(effect.id), concentrationId: String(resources.concentrationId || '') }] } } });
  });
}

/** The caster changed: drop the effects whose Concentration ended. */
export function endConcentrationEffects(actor) {
  if (!actor?.id || !splitConcentrationEffects(actor.systemData?.resources).ended.length || !isWritingGm()) return Promise.resolve();
  return inOrder(async () => {
    const { api, effects } = window.Loom;
    const path = `/actors/${encodeURIComponent(actor.id)}`;
    const { ended, held } = splitConcentrationEffects((await api.get(path))?.systemData?.resources);
    if (!ended.length) return;
    for (const { id } of ended) await effects.delete(id).catch(() => {}); // already expired or removed by hand
    await api.put(path, { systemData: { resources: { concentrationEffects: held } } });
  });
}
