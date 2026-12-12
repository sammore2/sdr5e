// ══════════════════════════════════════════════════════════════════════════
// SDR5E — scripts/utils.mjs
// Component Version: 0.1.0
// Small standalone helpers shared across modules.
// ══════════════════════════════════════════════════════════════════════════

export function fmtMod(n) {
  const v = Number(n) || 0;
  return v >= 0 ? `+${v}` : `${v}`;
}

/**
 * Fills in any key missing from `target` using `defaults`, recursively —
 * plain objects only (arrays/primitives are taken as-is, never merged
 * field-by-field). Actors created before a schema field existed (e.g.
 * `resources.hitDice` added mid-project) keep whatever was already saved
 * and only gain the NEW field, so this never overwrites real player data,
 * it only backfills gaps left by schema growth over time.
 */
export function mergeDefaults(target, defaults) {
  if (typeof target !== 'object' || target === null || Array.isArray(target)) return target ?? defaults;
  for (const key of Object.keys(defaults)) {
    const defVal = defaults[key];
    if (target[key] === undefined) {
      target[key] = defVal;
    } else if (
      typeof defVal === 'object' && defVal !== null && !Array.isArray(defVal) &&
      typeof target[key] === 'object' && target[key] !== null && !Array.isArray(target[key])
    ) {
      mergeDefaults(target[key], defVal);
    }
  }
  return target;
}

export function setPathValue(obj, path, value) {
  const parts = path.split('.');
  let target = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!target[parts[i]] || typeof target[parts[i]] !== 'object') target[parts[i]] = {};
    target = target[parts[i]];
  }
  target[parts[parts.length - 1]] = value;
}

/**
 * Safely updates an item's data whether it is an engine Document instance (with a read-only
 * `system` getter), an API record with `systemData`, or a legacy plain object with `system`/`data`.
 */
export function setItemSystemData(item, nextData) {
  if (!item || typeof nextData !== 'object' || nextData === null) return;
  if (item.systemData && typeof item.systemData === 'object') {
    Object.assign(item.systemData, nextData);
  }
  if (item.data && typeof item.data === 'object') {
    Object.assign(item.data, nextData);
  }
  const desc = Object.getOwnPropertyDescriptor(item, 'system');
  if (desc && (desc.writable || desc.set)) {
    try {
      item.system = { ...(item.system || {}), ...nextData };
    } catch {}
  } else if (item.system && typeof item.system === 'object') {
    try {
      Object.assign(item.system, nextData);
    } catch {}
  }
}

/**
 * Resolves the specific item subtype for an item document or record.
 * Supports both direct typing (e.g. `item.type === 'spell'`) and normalized
 * primary typing where the core provides `item.type === 'Item'` (or `'item'`)
 * and stores the subtype in `item.data.type`, `item.system.type`, or `item.data.itemType`.
 */
export function getItemType(item) {
  if (!item) return 'item';
  const rawType = (item.type || '').toLowerCase();
  if (rawType && rawType !== 'item') return rawType;
  const subType = item.data?.type || item.system?.type || item.systemData?.type || item.data?.itemType || item.system?.itemType;
  if (subType && String(subType).toLowerCase() !== 'item') return String(subType).toLowerCase();
  return rawType || 'item';
}

/**
 * Resolves the specific actor subtype for an actor document or record.
 * Supports both direct typing (e.g. `actor.type === 'npc'`) and normalized
 * primary typing where the core provides `actor.type === 'Actor'` (or `'actor'`)
 * and stores the subtype in `actor.data.type`, `actor.system.type`, or `actor.systemData.type`.
 */
export function getActorType(actor) {
  if (!actor) return 'character';
  const rawType = (actor.type || '').toLowerCase();
  if (rawType && rawType !== 'actor') return rawType;
  const subType = actor.data?.type || actor.system?.type || actor.systemData?.type || actor.data?.actorType || actor.system?.actorType;
  if (subType && String(subType).toLowerCase() !== 'actor') return String(subType).toLowerCase();
  return rawType || 'character';
}

// Advantage/disadvantage on d20 rolls (`sdr5eRoll`'s `advantage` param) was
// wired into the roll engine from the start but nothing ever actually
// triggered it — every ability/skill/save/attack roll call site passed 0
// (normal), with no UI path to change that. Real dnd5e's convention
// is Shift-click = advantage, Ctrl-click = disadvantage; `onAction(action,
// id, target)` only gets the clicked element, not the click event, so
// there's no per-click modifier-key info to read — tracked globally instead
// via keydown/keyup, same approach a real hand would use to hold a key
// before clicking. Registered once at module load (this file is imported
// by every sheet).
let _shiftDown = false;
let _ctrlDown = false;
// Handout 30: Alt segurado ao clicar "Damage" = rola como crítico (dados em
// dobro). Mesmo mecanismo de tecla global do Shift/Ctrl acima — não tem
// como o sistema saber sozinho que o ataque foi 20 natural (attack e damage
// são rolls separados), então o jogador sinaliza na hora.
let _altDown = false;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => { if (e.key === 'Shift') _shiftDown = true; if (e.key === 'Control') _ctrlDown = true; if (e.key === 'Alt') _altDown = true; });
  window.addEventListener('keyup', (e) => { if (e.key === 'Shift') _shiftDown = false; if (e.key === 'Control') _ctrlDown = false; if (e.key === 'Alt') _altDown = false; });
  window.addEventListener('blur', () => { _shiftDown = false; _ctrlDown = false; _altDown = false; });
}

/** 1 = advantage (Shift held), -1 = disadvantage (Ctrl held), 0 = normal. Both held cancel out (SRD: Advantage and Disadvantage cancel). */
export function currentAdvantageMode() {
  if (_shiftDown && _ctrlDown) return 0;
  if (_shiftDown) return 1;
  if (_ctrlDown) return -1;
  return 0;
}

/**
 * SRD Passive score: 10 + the check bonus, +5 with Advantage, -5 with Disadvantage.
 * `mode` is the persistent Advantage/Disadvantage state only (1, 0, -1), never the transient Shift/Ctrl mode.
 */
export function passiveScore(checkBonus, mode = 0) {
  const bonus = Number(checkBonus) || 0;
  return 10 + bonus + (mode > 0 ? 5 : mode < 0 ? -5 : 0);
}

/** true = Alt está pressionado agora — sinaliza "role este dano como crítico" (Handout 30). */
export function isCriticalHeld() {
  return _altDown;
}

// ── Compendium search helper (shared by character-wizard and level-up-wizard) ──
// Extracted so subclass search is not duplicated between the two wizards.
// `includeData` is true for subclass/spell (filtered by classIdentifier/classes).
export async function searchCompendiumEntries(entryType, query, includeData = false) {
  const { api } = await import('/_loom/sdk/index.js');
  const params = new URLSearchParams({ entryType });
  if (query) params.set('search', query);
  if (includeData) params.set('includeData', 'true');
  try {
    const res = await api.get(`/compendium/browse/entries?${params}`);
    return res?.entries ?? [];
  } catch (err) {
    console.warn('[srd5e] compendium search failed:', err);
    return [];
  }
}

// Item icons live on the compendium entry; payloads built from entry data alone lose them.
const compendiumIconsByType = new Map();
/** Adds the compendium entry's icon (same type and name) to an item payload that has none. */
export async function withCompendiumIcon(payload) {
  if (!payload?.name || !payload.type || payload.imgUrl) return payload;
  if (!compendiumIconsByType.has(payload.type)) {
    compendiumIconsByType.set(payload.type, searchCompendiumEntries(payload.type, '', false)
      .then((entries) => new Map(entries.filter((entry) => entry.imgUrl)
        .map((entry) => [String(entry.name).trim().toLowerCase(), entry.imgUrl])))
      // No icon is better than a failed write; drop the cache so the next item retries.
      .catch(() => { compendiumIconsByType.delete(payload.type); return new Map(); }));
  }
  const imgUrl = (await compendiumIconsByType.get(payload.type)).get(String(payload.name).trim().toLowerCase());
  return imgUrl ? { ...payload, imgUrl } : payload;
}

// ── Shared form saver for group/vehicle/encounter sheets (A1) ──
function setPathValueArrayAware(obj, path, value) {
  const parts = path.split('.');
  let target = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    const nextKey = parts[i + 1];
    const isIndex = /^\d+$/.test(key);
    const nextIsIndex = /^\d+$/.test(nextKey);
    if (isIndex) {
      const idx = Number(key);
      if (!Array.isArray(target)) target = [];
      if (target[idx] == null || typeof target[idx] !== 'object') target[idx] = nextIsIndex ? [] : {};
      target = target[idx];
    } else {
      if (!target[key] || typeof target[key] !== 'object') {
        target[key] = nextIsIndex ? [] : {};
      }
      target = target[key];
    }
  }
  const last = parts[parts.length - 1];
  if (/^\d+$/.test(last) && Array.isArray(target)) {
    target[Number(last)] = value;
  } else {
    target[last] = value;
  }
}

export function attachFormSaver(sheet) {
  sheet._pendingFields = new Map();
  sheet._formSaveTimer = null;
  sheet._onChangeForm = function(event) {
    const target = event?.target;
    if (!target) return;
    if (!target.name) return;
    if (target.name !== 'name' && !target.name.startsWith('sd:') && !target.name.startsWith('systemData.')) return;
    const value = target.type === 'checkbox' ? target.checked
      : target.type === 'number' ? Number(target.value)
      : target.value;
    sheet._pendingFields.set(target.name, value);
    clearTimeout(sheet._formSaveTimer);
    sheet._formSaveTimer = setTimeout(() => sheet._flushPendingFields(), 300);
  };
  sheet._flushPendingFields = async function() {
    if (!sheet.document || sheet._pendingFields.size === 0) return;
    const pending = sheet._pendingFields;
    sheet._pendingFields = new Map();
    const sd = sheet.document.systemData || {};
    let name;
    for (const [key, value] of pending) {
      if (key === 'name') name = value;
      else if (key.startsWith('sd:')) setPathValueArrayAware(sd, key.slice(3), value);
      else if (key.startsWith('systemData.')) setPathValueArrayAware(sd, key.slice('systemData.'.length), value);
    }
    const submitData = { systemData: sd };
    if (name !== undefined) submitData.name = name;
    const { api } = await import('/_loom/sdk/index.js');
    await api.put(`${sheet.apiRoute}/${sheet.document.id}`, submitData);
    if (typeof sheet._reloadDocument === 'function') await sheet._reloadDocument();
  };
}

// ── Drop payload helper (B11) ──
export function readDropPayload(event) {
  let data = null;
  try {
    const raw = event.dataTransfer?.getData('application/json') || event.dataTransfer?.getData('text/plain');
    if (raw) data = JSON.parse(raw);
  } catch {}
  return data;
}

/** True when a drop payload points at a compendium entry instead of a world document. */
export function isCompendiumDrop(data) {
  return !!(data?.sourceId || data?.compendiumId || String(data?.uuid || '').startsWith('Compendium.'));
}

/** Copies a dropped compendium actor into the world and returns the new world actor. */
export async function importCompendiumActor(data) {
  const { api } = await import('/_loom/sdk/index.js');
  const id = data.id || data.entryId;
  // A world pack drag carries the whole entry ({ name, type, imgUrl, data }); use it without another request.
  const carried = !data.sourceId && data.data;
  const carriedData = typeof carried?.data === 'string' ? JSON.parse(carried.data) : (carried?.systemData || carried?.data);
  if (carried?.name && carriedData) {
    return api.post('/actors', { name: carried.name, type: carried.type, avatarUrl: carried.imgUrl || carried.avatarUrl || '', systemData: carriedData });
  }
  let route = null;
  if (data.sourceId && id) route = `/compendium/sources/${encodeURIComponent(data.sourceId)}/entries-sheet/${encodeURIComponent(id)}`;
  else if (data.compendiumId && id) route = `/compendium/${encodeURIComponent(data.compendiumId)}/entries/${encodeURIComponent(id)}`;
  else {
    const res = await api.get(`/compendium/resolve-uuid?uuid=${encodeURIComponent(data.uuid)}`);
    if (!res?.entry?.id) return null;
    route = res.kind === 'source'
      ? `/compendium/sources/${encodeURIComponent(res.pack.id)}/entries-sheet/${encodeURIComponent(res.entry.id)}`
      : `/compendium/${encodeURIComponent(res.pack.id)}/entries/${encodeURIComponent(res.entry.id)}`;
  }
  const entry = await api.get(route);
  if (!entry?.name || !entry.systemData) return null;
  return api.post('/actors', { name: entry.name, type: entry.type, avatarUrl: entry.imgUrl || '', systemData: entry.systemData });
}

/** Portrait of an actor: Loom stores it in avatarUrl; the rest are legacy fallbacks. */
export const actorPortrait = (actor) => actor?.avatarUrl || actor?.imgUrl || actor?.img || '';
