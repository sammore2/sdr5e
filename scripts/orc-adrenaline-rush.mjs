import { applyTempHp } from './roll-engine.mjs';

const ACTIVE_USES = new Set();

/** Keep the Orc's PB uses while preserving expended uses when PB changes. */
export function syncOrcAdrenalineUses(uses = {}, proficiencyBonus = 2, recover = false) {
  const max = Math.max(1, Math.trunc(Number(proficiencyBonus) || 0));
  const oldMax = Math.max(0, Math.trunc(Number(uses?.max) || 0));
  const oldValue = uses?.value == null ? oldMax : Math.max(0, Math.min(oldMax, Math.trunc(Number(uses.value) || 0)));
  return { ...(uses || {}), max, value: recover || oldMax <= 0 ? max : Math.max(0, max - (oldMax - oldValue)), recovery: 'sr' };
}

/** Take the mechanical portion of Adrenaline Rush; the player still performs Dash as a Bonus Action. */
export async function useOrcAdrenalineRush(actor, raceItem) {
  if (!actor?.id || !raceItem?.id || raceItem.type !== 'race' || (raceItem.system || raceItem.data || {}).identifier !== 'orc') return false;
  const key = `${actor.id}:${raceItem.id}`;
  if (ACTIVE_USES.has(key)) return false;
  ACTIVE_USES.add(key);
  try {
    const loom = window.Loom;
    const fresh = await loom.api.get(`/items/${encodeURIComponent(raceItem.id)}`);
    const data = fresh?.system || fresh?.data || {};
    if (data.identifier !== 'orc') return false;
    const pb = Math.max(1, Math.trunc(Number(actor.systemData?.attributes?.prof?.value) || 2));
    const uses = syncOrcAdrenalineUses(data.uses, pb);
    if (uses.value <= 0) {
      loom?.showToast?.(loom.i18n.localize('SRD5E.OrcAdrenaline.NoUses'), 'warning');
      return false;
    }
    const applied = await applyTempHp(actor, pb);
    if (applied == null) return false;
    try {
      await loom.api.put(`/items/${encodeURIComponent(raceItem.id)}`, { data: { ...data, uses: { ...uses, value: uses.value - 1 } } });
    } catch (error) {
      // No temp HP rollback API exists; tell the user the use was not recorded only if persistence failed.
      loom?.showToast?.(loom.i18n.localize('SRD5E.OrcAdrenaline.UseSaveFailed'), 'warning');
      throw error;
    }
    loom?.showToast?.(loom.i18n.localize('SRD5E.OrcAdrenaline.Reminder'), 'info');
    return true;
  } finally {
    ACTIVE_USES.delete(key);
  }
}
