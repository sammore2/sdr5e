import { LoomDialog } from '/_loom/sdk/index.js';
import { draconicAncestryDamage } from './species-mechanics.mjs';

const inFlight = new Set();
const label = (key) => window.Loom.i18n.localize(`SRD5E.DragonbornBreath.${key}`);

export function dragonbornBreathState(actorData, raceData) {
  if (raceData?.identifier !== 'dragonborn') return null;
  const level = Math.max(1, Number(actorData?.details?.level) || 1);
  const baseProficiency = 2 + Math.floor((level - 1) / 4);
  const expended = Math.max(0, Math.trunc(Number(raceData.srd5eBreathUsesSpent) || 0));
  const con = actorData?.abilities?.con;
  const modifier = Number(con?.modifier ?? Math.floor(((Number(con?.value) || 10) - 10) / 2));
  const proficiency = Number(actorData?.attributes?.prof?.value) || baseProficiency;
  const max = Math.max(0, Math.trunc(proficiency));
  return {
    max, expended, remaining: Math.max(0, max - expended),
    dc: 8 + modifier + proficiency,
    formula: `${level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1}d10`,
    type: draconicAncestryDamage(raceData),
  };
}

export async function activateDragonbornBreath(actor, raceId) {
  if (!actor?.id || !raceId || inFlight.has(raceId)) return false;
  inFlight.add(raceId);
  try {
    const shape = await LoomDialog.wait({
      window: { title: label('Name') },
      content: label('ChooseArea'),
      buttons: [
        { action: 'cone', label: label('Cone'), variant: 'primary', callback: () => 'Cone' },
        { action: 'line', label: label('Line'), variant: 'primary', callback: () => 'Line' },
        { action: 'cancel', label: label('Cancel'), variant: 'ghost', callback: () => null },
      ],
    });
    if (shape !== 'Cone' && shape !== 'Line') return false;
    const loom = window.Loom;
    const url = `/items/${encodeURIComponent(raceId)}`;
    const race = await loom.api.get(url);
    if (race?.type !== 'race' || String(race.actorId) !== String(actor.id)) return false;
    const raceData = race.system || race.data;
    const state = dragonbornBreathState(actor.systemData, raceData);
    if (!state?.type || !state.remaining) {
      loom.showToast?.(label(state?.type ? 'NoUses' : 'NoAncestry'), 'warning');
      return false;
    }
    await loom.api.put(url, { data: { ...raceData, srd5eBreathUsesSpent: state.expended + 1 } });
    const name = label('Name');
    const description = label('Resolution').replace('{area}', label(shape));
    try {
      await loom.chat.post({
        speaker: loom.chat.author({ actor }),
        content: `${name} · ${description}`,
        flags: { srd5e: { name, description, isSpellCast: true, notASpell: true, hasAttack: false, hasDamage: false, saveDC: state.dc, saveAbility: 'dex' } },
      });
    } catch (error) {
      await loom.api.put(url, { data: raceData });
      throw error;
    }
    loom.dispatchRoll({
      formula: state.formula, actorId: actor.id, mode: 'public',
      meta: { label: name, srd5eDamage: { type: state.type, saveAbility: 'dex', halfOnSuccessfulSave: true } },
    });
    return true;
  } catch (error) {
    console.warn('[srd5e] Breath Weapon did not complete:', error);
    window.Loom.showToast?.(label('Failed'), 'warning');
    return false;
  } finally {
    inFlight.delete(raceId);
  }
}
