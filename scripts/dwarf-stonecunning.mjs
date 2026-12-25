const ACTIVE_USES = new Set();

/** Keep Stonecunning's proficiency-bonus uses while preserving spent uses on PB changes. */
export function syncStonecunningUses(uses = {}, proficiencyBonus = 2, recover = false) {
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

/** Activate the dwarf's 60-foot Tremorsense for 10 minutes after confirming stone contact. */
export async function useDwarfStonecunning(actor, raceItem, dialog) {
  const loom = window.Loom;
  const t = (key, fallback) => {
    const value = loom?.i18n?.localize?.(`SRD5E.RacialFeatures.${key}`);
    return value && value !== `SRD5E.RacialFeatures.${key}` ? value : fallback;
  };
  const data = raceItem?.system || raceItem?.data || {};
  if (!actor?.id || !raceItem?.id || raceItem?.type !== 'race' || data.identifier !== 'dwarf') return false;
  if (typeof dialog?.wait !== 'function') return false;
  const lockKey = `${actor.id}:${raceItem.id}`;
  if (ACTIVE_USES.has(lockKey)) return false;
  ACTIVE_USES.add(lockKey);
  try {
    const content = document.createElement('p');
    content.textContent = t('StonecunningConfirm', 'Confirm that you are on or touching a stone surface. Stonecunning uses a Bonus Action and grants Tremorsense 60 feet for 10 minutes.');
    const confirmed = await dialog.wait({
      window: { title: t('StonecunningTitle', 'Stonecunning') },
      content,
      width: 440,
      buttons: [
        { action: 'cancel', label: t('Cancel', 'Cancel'), variant: 'ghost', callback: () => false },
        { action: 'confirm', label: t('UseStonecunning', 'Use Stonecunning'), variant: 'primary', callback: () => true },
      ],
    });
    if (!confirmed) return false;

    const proficiencyBonus = Math.max(1, Math.trunc(Number(actor.systemData?.attributes?.prof?.value) || 2));
    const fresh = await loom.api.get(`/items/${encodeURIComponent(raceItem.id)}`);
    const freshData = fresh?.system || fresh?.data || {};
    if (freshData.identifier !== 'dwarf') return false;
    const uses = syncStonecunningUses(freshData.uses, proficiencyBonus);
    if (uses.value <= 0) {
      loom?.showToast?.(t('StonecunningNoUses', 'No Stonecunning uses remain until a Long Rest.'), 'warning');
      return false;
    }

    const effectsApi = loom?.effects;
    if (typeof effectsApi?.create !== 'function') return false;
    const nextUses = { ...uses, value: uses.value - 1 };
    await loom.api.put(`/items/${encodeURIComponent(raceItem.id)}`, { data: { ...freshData, uses: nextUses } });
    try {
      await effectsApi.create({
        actorId: actor.id,
        itemId: raceItem.id,
        name: t('StonecunningTitle', 'Stonecunning'),
        origin: raceItem.id,
        durationUnit: 'minutes',
        duration: 10,
        changes: [{ key: 'attributes.senses.tremorsense', mode: 'override', value: 18 }],
      });
      return true;
    } catch (error) {
      const latest = await loom.api.get(`/items/${encodeURIComponent(raceItem.id)}`).catch(() => null);
      const latestData = latest?.system || latest?.data || {};
      if (latestData.identifier === 'dwarf') {
        const latestUses = syncStonecunningUses(latestData.uses, proficiencyBonus);
        await loom.api.put(`/items/${encodeURIComponent(raceItem.id)}`, { data: { ...latestData,
          uses: { ...latestUses, value: Math.min(latestUses.max, latestUses.value + 1) } } }).catch(() => {});
      }
      throw error;
    }
  } finally {
    ACTIVE_USES.delete(lockKey);
  }
}
