// SRD 5.2 "Spells Cast from Items" (magic-items.md) and Spell Scroll rules. Pure logic: the
// roll engine does the dialogs, rolls and saves; everything here is testable in node.
//
// Item data:
//   charges: { value, max, recharge: '1d6+1' | 'all' | '', initial?: '1d6+3',
//              lastCharge?: { destroyedOn?, inertOn?, regainOn?, regain? }, onEmpty?: 'destroy' | 'inert' }
//   spellcasting: { saveDC?, attackBonus?, scroll?, consumable?, inert?,
//                   spells: [{ name, level, cost, maxExtra?, saveDC?, attackBonus?, note?,
//                              uses?: { value, max, recharge: 'all' | '', initial? },
//                              check?: { ability, skill, dc } }] }
// A spell's own saveDC/attackBonus wins over the item's; with neither, the wielder's stats apply.

/** Spell Scroll table (magic-items.md): save DC and attack bonus by spell level. */
export const SPELL_SCROLL_STATS = Object.freeze({
  0: { saveDC: 13, attackBonus: 5 }, 1: { saveDC: 13, attackBonus: 5 }, 2: { saveDC: 13, attackBonus: 5 },
  3: { saveDC: 15, attackBonus: 7 }, 4: { saveDC: 15, attackBonus: 7 }, 5: { saveDC: 17, attackBonus: 9 },
  6: { saveDC: 17, attackBonus: 9 }, 7: { saveDC: 18, attackBonus: 10 }, 8: { saveDC: 18, attackBonus: 10 },
  9: { saveDC: 19, attackBonus: 11 },
});

export function hasItemSpellcasting(idata = {}) {
  return Array.isArray(idata.spellcasting?.spells) && idata.spellcasting.spells.length > 0;
}

/** Spells usable right now: [{ index, spell, maxExtra, reason }] — reason set when unusable. */
export function itemSpellOptions(idata = {}) {
  const sc = idata.spellcasting || {};
  const charges = Number(idata.charges?.value) || 0;
  return (sc.spells || []).map((spell, index) => {
    const cost = Number(spell.cost) || 0;
    const ownUses = spell.uses && spell.uses.max !== undefined;
    let reason = '';
    if (sc.inert) reason = 'inert';
    else if (sc.scroll && !spell.name) reason = 'no-spell';
    else if (ownUses && (Number(spell.uses.value) || 0) <= 0) reason = 'no-uses';
    else if (cost > charges) reason = 'no-charges';
    const maxExtra = Math.max(0, Math.min(Number(spell.maxExtra) || 0, charges - cost));
    return { index, spell, maxExtra, reason };
  });
}

/**
 * Spends what casting `spells[index]` with `extra` added charges costs. Returns
 * { data, castLevel, cost, emptied } with the item's next data, or { error }.
 * Never refills: an item at 0 charges stays at 0 until its dawn recharge.
 */
export function spendItemSpell(idata = {}, index, extra = 0) {
  const option = itemSpellOptions(idata)[index];
  if (!option) return { error: 'no-spell' };
  if (option.reason) return { error: option.reason };
  const added = Math.trunc(Number(extra) || 0);
  if (added < 0 || added > option.maxExtra) return { error: 'invalid-extra' };
  const { spell } = option;
  const cost = (Number(spell.cost) || 0) + added;
  const before = Number(idata.charges?.value) || 0;
  const data = { ...idata };
  if (cost > 0) data.charges = { ...idata.charges, value: before - cost };
  if (spell.uses && spell.uses.max !== undefined) {
    const spells = idata.spellcasting.spells.map((entry, i) => (i === index
      ? { ...entry, uses: { ...entry.uses, value: (Number(entry.uses.value) || 0) - 1 } } : entry));
    data.spellcasting = { ...idata.spellcasting, spells };
  }
  return { data, cost, castLevel: (Number(spell.level) || 0) + added, emptied: cost > 0 && before - cost <= 0 };
}

/**
 * What happens when the last charge is spent (SRD "If you expend the last charge, roll 1d20").
 * Returns 'destroyed' | 'inert' | 'regain' | null for a d20 result, or 'destroyed'/'inert' for
 * an item whose description says so without a roll (onEmpty).
 */
export function lastChargeOutcome(charges = {}, d20 = null) {
  const lc = charges.lastCharge;
  if (lc && d20 !== null) {
    if (Number(lc.destroyedOn) === d20) return 'destroyed';
    if (Number(lc.inertOn) === d20) return 'inert';
    if (Number(lc.regainOn) === d20 && lc.regain) return 'regain';
  }
  if (charges.onEmpty === 'destroy') return 'destroyed';
  if (charges.onEmpty === 'inert') return 'inert';
  return null;
}

/** Next data after a dawn (Long Rest) recharge. `roll(formula)` returns a number. */
export function rechargeItemAtDawn(idata = {}, roll) {
  let changed = false;
  const data = { ...idata };
  const charges = idata.charges;
  const max = Number(charges?.max) || 0;
  if (charges?.recharge && max > 0 && !idata.spellcasting?.inert) {
    const value = Number(charges.value) || 0;
    const gained = charges.recharge === 'all' ? max : Math.max(0, Number(roll(charges.recharge)) || 0);
    const next = Math.min(max, value + gained);
    if (next !== value) { data.charges = { ...charges, value: next }; changed = true; }
  }
  const spells = idata.spellcasting?.spells;
  if (Array.isArray(spells) && spells.some((s) => s.uses?.recharge === 'all' && (Number(s.uses.value) || 0) < (Number(s.uses.max) || 0))) {
    data.spellcasting = { ...idata.spellcasting, spells: spells.map((s) => (s.uses?.recharge === 'all'
      ? { ...s, uses: { ...s.uses, value: Number(s.uses.max) || 0 } } : s)) };
    changed = true;
  }
  return changed ? data : null;
}

/** Rolls `initial` charge and spell-use counts (e.g. Necklace of Fireballs' 1d6 + 3 beads) once. */
export function rollInitialItemCounts(idata = {}, roll) {
  let changed = false;
  const data = { ...idata };
  if (idata.charges?.initial && !(Number(idata.charges.max) > 0)) {
    const n = Math.max(0, Number(roll(idata.charges.initial)) || 0);
    data.charges = { ...idata.charges, value: n, max: n };
    changed = true;
  }
  const spells = idata.spellcasting?.spells;
  if (Array.isArray(spells) && spells.some((s) => s.uses?.initial && !(Number(s.uses.max) > 0))) {
    data.spellcasting = { ...idata.spellcasting, spells: spells.map((s) => {
      if (!s.uses?.initial || Number(s.uses.max) > 0) return s;
      const n = Math.max(0, Number(roll(s.uses.initial)) || 0);
      return { ...s, uses: { ...s.uses, value: n, max: n } };
    }) };
    changed = true;
  }
  return changed ? data : null;
}

/**
 * Save DC / attack bonus of a spell cast from an item. Fixed values in the item text win;
 * otherwise the wielder's. SRD: a wielder without a spellcasting ability uses +0 and their PB.
 */
export function itemSpellStats(idata = {}, spell = {}, wielder = {}) {
  const sc = idata.spellcasting || {};
  const scroll = sc.scroll ? SPELL_SCROLL_STATS[Number(spell.level) || 0] : null;
  const pick = (key) => [spell[key], sc[key], scroll?.[key]].find((v) => v !== undefined && v !== null && v !== '');
  const prof = Number(wielder.prof) || 0;
  const mod = wielder.ability ? Number(wielder.abilityMod) || 0 : 0;
  const saveDC = pick('saveDC');
  const attackBonus = pick('attackBonus');
  return {
    ability: wielder.ability || '',
    dc: saveDC !== undefined ? Number(saveDC) : 8 + prof + mod,
    attackBonus: attackBonus !== undefined ? Number(attackBonus) : prof + mod,
  };
}

/**
 * Spell Scroll (magic-items.md): 'cast' when the spell is on one of your spell lists at a level you
 * can cast; 'check' (DC 10 + level, spellcasting ability) when on your list but higher;
 * 'unintelligible' when not on your list.
 */
export function spellScrollMode({ spellClasses = [], actorClasses = [], spellLevel = 0, maxCastableLevel = 0 } = {}) {
  if (!spellClasses.some((c) => actorClasses.includes(c))) return 'unintelligible';
  return Number(spellLevel) <= Number(maxCastableLevel) ? 'cast' : 'check';
}

export function spellScrollCheckDC(spellLevel) {
  return 10 + (Number(spellLevel) || 0);
}
