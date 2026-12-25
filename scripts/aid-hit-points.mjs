// Aid raises current Hit Points with the maximum, and a creature left above its maximum drops back when it ends (SRD 5.2).
const BONUS_KEY = 'resources.health.bonus';
let tracked = null; // effect id -> API path of the creature that carries it

/** Hit Points an applied Aid effect gives, or 0 for any other effect. */
export function aidAmount(effect) {
  if (effect?.conditionId !== 'aid' || !(effect.actorId || effect.castId)) return 0;
  const changes = typeof effect.changes === 'string' ? JSON.parse(effect.changes) : effect.changes || [];
  return changes.filter((change) => change.key === BONUS_KEY && change.mode === 'add')
    .reduce((sum, change) => sum + (Number(change.value) || 0), 0);
}

// With several GMs connected only the first one writes.
export function isWritingGm() {
  if (window.Loom?.user?.isGM !== true) return false;
  const gms = [...(window.Loom.users?.values?.() || [])].filter((user) => user.isGM && user.active).map((user) => String(user.id)).sort();
  return !gms.length || gms[0] === String(window.Loom.user.id);
}

async function trackedEffects() {
  if (tracked) return tracked;
  tracked = new Map();
  const worldId = encodeURIComponent(window.Loom.world.id);
  for (const path of ['/actors', '/cast']) {
    for (const row of await window.Loom.api.get(`${path}?worldId=${worldId}`).catch(() => []) || []) {
      const id = row?.systemData?.srd5eAidEffect;
      if (id && !(path === '/cast' && row.isLinked)) tracked.set(String(id), `${path}/${encodeURIComponent(row.id)}`);
    }
  }
  return tracked;
}

export async function aidApplied(effect) {
  const amount = aidAmount(effect);
  if (!amount || !isWritingGm()) return false;
  const path = effect.actorId ? `/actors/${encodeURIComponent(effect.actorId)}` : `/cast/${encodeURIComponent(effect.castId)}`;
  const record = await window.Loom.api.get(path);
  if (!record?.systemData?.resources?.health || record.systemData.srd5eAidEffect === effect.id) return false;
  await window.Loom.api.put(path, { systemData: { srd5eAidEffect: effect.id,
    resources: { health: { value: (Number(record.systemData.resources.health.value) || 0) + amount } } } });
  (await trackedEffects()).set(String(effect.id), path);
  return true;
}

export async function aidEnded(effectId, maximumOf) {
  if (!effectId || !isWritingGm()) return false;
  const path = (await trackedEffects()).get(String(effectId));
  if (!path) return false;
  tracked.delete(String(effectId));
  const record = await window.Loom.api.get(path).catch(() => null);
  if (!record || record.systemData?.srd5eAidEffect !== effectId) return false;
  const value = Number(record.systemData.resources?.health?.value) || 0;
  await window.Loom.api.put(path, { systemData: { srd5eAidEffect: '', resources: { health: { value: Math.min(value, maximumOf(record)) } } } });
  return true;
}
