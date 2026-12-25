const ACTIVE_USES = new Set();

/** Proficiency-bonus uses for the 2024 Aasimar Healing Hands trait. */
export function syncAasimarHealingHandsUses(uses = {}, proficiencyBonus = 2, recover = false) {
  const max = Math.max(1, Math.trunc(Number(proficiencyBonus) || 0));
  const oldMax = Math.max(0, Math.trunc(Number(uses?.max) || 0));
  const oldValue = uses?.value === undefined || uses?.value === null
    ? oldMax
    : Math.max(0, Math.min(oldMax, Math.trunc(Number(uses.value) || 0)));
  const spent = Math.max(0, oldMax - oldValue);
  return {
    ...(uses || {}),
    max,
    value: recover || oldMax <= 0 ? max : Math.max(0, max - spent),
    recovery: 'lr',
  };
}

/** Spend a use and post the PB d4 heal card for one explicitly confirmed touch target. */
export async function useAasimarHealingHands(actor, raceItem, dialog) {
  const loom = window.Loom;
  const t = (key, fallback) => {
    const value = loom?.i18n?.localize?.(`SRD5E.RacialFeatures.${key}`);
    return value && value !== `SRD5E.RacialFeatures.${key}` ? value : fallback;
  };
  const raceData = raceItem?.system || raceItem?.data || {};
  if (!actor?.id || !raceItem?.id || raceItem?.type !== 'race' || raceData.identifier !== 'aasimar') return false;
  if (typeof dialog?.wait !== 'function') return false;
  const lockKey = `${actor.id}:${raceItem.id}`;
  if (ACTIVE_USES.has(lockKey)) return false;
  ACTIVE_USES.add(lockKey);
  try {
    const selected = loom?.user?.targets || [];
    if (selected.length !== 1) {
      loom?.showToast?.(t('SelectHealingHandsTarget', 'Select exactly one creature to touch.'), 'warning');
      return false;
    }
    const target = selected[0];
    const targetCastId = typeof target === 'string' ? target : target?.castId || target?.id;
    if (!targetCastId) return false;
    const targetCast = await loom.api.get(`/cast/${encodeURIComponent(String(targetCastId))}`).catch(() => null);
    if (!targetCast?.id) {
      loom?.showToast?.(t('HealingHandsTargetUnavailable', 'The selected creature is no longer available.'), 'warning');
      return false;
    }

    const content = document.createElement('p');
    content.textContent = t('HealingHandsTouchConfirm', 'Confirm that the selected creature is within touch range (5 feet). Healing Hands uses a Magic action.');
    const confirmed = await dialog.wait({
      window: { title: t('HealingHandsTitle', 'Healing Hands') },
      content,
      width: 420,
      buttons: [
        { action: 'cancel', label: t('Cancel', 'Cancel'), variant: 'ghost', callback: () => false },
        { action: 'confirm', label: t('UseHealingHands', 'Use Healing Hands'), variant: 'primary', callback: () => true },
      ],
    });
    if (!confirmed) return false;

    const proficiencyBonus = Math.max(1, Math.trunc(Number(actor.systemData?.attributes?.prof?.value) || 2));
    const fresh = await loom.api.get(`/items/${encodeURIComponent(raceItem.id)}`);
    const freshData = fresh?.system || fresh?.data || {};
    if (freshData.identifier !== 'aasimar') return false;
    const uses = syncAasimarHealingHandsUses(freshData.uses, proficiencyBonus);
    if (uses.value <= 0) {
      loom?.showToast?.(t('HealingHandsNoUses', 'No Healing Hands uses remain until a Long Rest.'), 'warning');
      return false;
    }
    const nextUses = { ...uses, value: uses.value - 1 };
    await loom.api.put(`/items/${encodeURIComponent(raceItem.id)}`, { data: { ...freshData, uses: nextUses } });
    try {
      loom.dispatchRoll({
        formula: `${proficiencyBonus}d4`,
        actorId: actor.id,
        mode: 'public',
        meta: {
          label: t('HealingHandsRollLabel', 'Healing Hands'),
          srd5eHeal: { targetBound: true, targetId: String(targetCastId) },
        },
      });
      return true;
    } catch (error) {
      const latest = await loom.api.get(`/items/${encodeURIComponent(raceItem.id)}`).catch(() => null);
      const latestData = latest?.system || latest?.data || {};
      if (latestData.identifier === 'aasimar') {
        const latestUses = syncAasimarHealingHandsUses(latestData.uses, proficiencyBonus);
        await loom.api.put(`/items/${encodeURIComponent(raceItem.id)}`, { data: { ...latestData,
          uses: { ...latestUses, value: Math.min(latestUses.max, latestUses.value + 1) } } }).catch(() => {});
      }
      throw error;
    }
  } finally {
    ACTIVE_USES.delete(lockKey);
  }
}
