import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SPELL_SCROLL_STATS, itemSpellOptions, spendItemSpell, lastChargeOutcome, rechargeItemAtDawn,
  rollInitialItemCounts, itemSpellStats, spellScrollMode, spellScrollCheckDC,
} from '../scripts/item-spellcasting.mjs';

const packRows = (pack) => JSON.parse(readFileSync(new URL(`../packs/source/${pack}.json`, import.meta.url), 'utf8'))
  .tables.find((t) => t.name === 'entries').rows.map((row) => ({ name: row.name, data: JSON.parse(row.data) }));
const items = packRows('magic-items');
const spellLevels = new Map(packRows('spells').map((s) => [s.name, Number(s.data.spellLevel)]));
const item = (name) => items.find((i) => i.name === name).data;

// Items whose text mentions casting but that hold no fixed spell list (random tables, spells stored
// or absorbed at play time, a creature casting for you). Not modeled as item spellcasting.
const NOT_FIXED_SPELL_LISTS = new Set(['Wand of Wonder', 'Ioun Stone of Reserve', 'Ioun Stone of Absorption',
  'Ioun Stone of Greater Absorption', 'Ring of Spell Storing', 'Hat of Many Spells', 'Rod of Absorption',
  'Efreeti Bottle', 'Mysterious Deck']);

test('every SRD magic item that casts spells from itself has spell data', () => {
  const casting = items.filter((i) => /\b(can|to|you) cast\b|\bcast one of\b|\bcast the level\b/i.test(i.data.description || ''));
  const missing = casting.filter((i) => !i.data.spellcasting && !NOT_FIXED_SPELL_LISTS.has(i.name)).map((i) => i.name);
  assert.deepEqual(missing, []);
  assert.ok(items.filter((i) => i.data.spellcasting).length >= 66);
});

test('item spells exist in the compendium at their base level or a stated higher version', () => {
  for (const { name, data } of items.filter((i) => i.data.spellcasting)) {
    assert.ok(data.spellcasting.spells.length > 0, name);
    for (const spell of data.spellcasting.spells) {
      if (data.spellcasting.scroll) { assert.equal(spell.name, '', name); continue; }
      assert.ok(spellLevels.has(spell.name), `${name}: ${spell.name}`);
      assert.ok(spell.level >= spellLevels.get(spell.name), `${name}: ${spell.name}`);
      // Every spell is limited by charges, its own uses, or is at will (cost 0).
      if (spell.cost > 0) assert.ok(data.charges?.max > 0 || data.charges?.initial, `${name}: ${spell.name} has no charges`);
    }
  }
});

test('wand data follows the SRD text', () => {
  const wand = item('Wand of Fireballs');
  assert.deepEqual(wand.charges, { value: 7, max: 7, recharge: '1d6+1', lastCharge: { destroyedOn: 1 } });
  assert.equal(wand.spellcasting.saveDC, 15);
  assert.deepEqual(wand.spellcasting.spells, [{ name: 'Fireball', level: 3, cost: 1, maxExtra: 2 }]);
  assert.deepEqual(item('Staff of Healing').spellcasting.spells.map((s) => [s.name, s.cost, s.maxExtra || 0]),
    [['Cure Wounds', 1, 3], ['Lesser Restoration', 2, 0], ['Mass Cure Wounds', 5, 0]]);
  assert.equal(item('Spell Scroll (5th Level)').spellcasting.spells[0].level, 5);
});

test('casting spends the cost plus extra charges and raises the level by one per extra charge', () => {
  const wand = item('Wand of Fireballs');
  const result = spendItemSpell(wand, 0, 2);
  assert.equal(result.cost, 3);
  assert.equal(result.castLevel, 5);
  assert.equal(result.data.charges.value, 4);
  assert.equal(result.emptied, false);
  assert.equal(spendItemSpell(wand, 0, 3).error, 'invalid-extra');
  // Extra charges are capped by what is left.
  const low = { ...wand, charges: { ...wand.charges, value: 2 } };
  assert.equal(itemSpellOptions(low)[0].maxExtra, 1);
  assert.equal(spendItemSpell(item('Staff of Healing'), 2, 0).data.charges.value, 5);
});

test('an empty item stays empty and cannot cast', () => {
  const wand = { ...item('Wand of Magic Missiles'), charges: { ...item('Wand of Magic Missiles').charges, value: 1 } };
  const last = spendItemSpell(wand, 0, 0);
  assert.equal(last.data.charges.value, 0);
  assert.equal(last.emptied, true);
  assert.equal(spendItemSpell(last.data, 0, 0).error, 'no-charges');
  assert.equal(last.data.charges.value, 0);
});

test('last charge d20: destroyed on 1 only where the SRD says so', () => {
  const wand = item('Wand of Fireballs').charges;
  assert.equal(lastChargeOutcome(wand, 1), 'destroyed');
  assert.equal(lastChargeOutcome(wand, 2), null);
  assert.equal(lastChargeOutcome(item('Staff of the Magi').charges, 1), null);
  assert.equal(lastChargeOutcome(item('Staff of the Magi').charges, 20), 'regain');
  assert.equal(lastChargeOutcome(item('Staff of Power').charges, 1), 'inert');
  assert.equal(lastChargeOutcome(item('Ring of Three Wishes').charges), 'inert');
  assert.equal(lastChargeOutcome(item('Wand of Magic Detection').charges, 1), null);
});

test('once-per-dawn spells use their own uses', () => {
  const helm = item('Helm of Telepathy');
  const used = spendItemSpell(helm, 0, 0).data;
  assert.equal(used.spellcasting.spells[0].uses.value, 0);
  assert.equal(itemSpellOptions(used)[0].reason, 'no-uses');
  assert.equal(itemSpellOptions(used)[1].reason, '');
  assert.equal(rechargeItemAtDawn(used, () => 0).spellcasting.spells[0].uses.value, 1);
});

test('dawn recharge adds the rolled charges up to the maximum', () => {
  const wand = { ...item('Wand of Fireballs'), charges: { ...item('Wand of Fireballs').charges, value: 0 } };
  const rolled = [];
  const next = rechargeItemAtDawn(wand, (formula) => { rolled.push(formula); return 4; });
  assert.deepEqual(rolled, ['1d6+1']);
  assert.equal(next.charges.value, 4);
  assert.equal(rechargeItemAtDawn({ ...wand, charges: { ...wand.charges, value: 6 } }, () => 7).charges.value, 7);
  assert.equal(rechargeItemAtDawn(item('Wand of Fireballs'), () => 4), null);
  assert.equal(rechargeItemAtDawn({ ...item('Ring of Three Wishes'), charges: { ...item('Ring of Three Wishes').charges, value: 1 } }, () => 9), null);
  const eyes = { ...item('Eyes of Charming'), charges: { ...item('Eyes of Charming').charges, value: 0 } };
  assert.equal(rechargeItemAtDawn(eyes, () => { throw new Error('no roll for "all"'); }).charges.value, 3);
  assert.equal(rechargeItemAtDawn({ ...wand, spellcasting: { ...wand.spellcasting, inert: true } }, () => 4), null);
});

test('random starting counts are rolled once', () => {
  const necklace = rollInitialItemCounts(item('Necklace of Fireballs'), () => 8);
  assert.deepEqual([necklace.charges.value, necklace.charges.max], [8, 8]);
  assert.equal(rollInitialItemCounts(necklace, () => 1), null);
  const helm = rollInitialItemCounts(item('Helm of Brilliance'), (f) => ({ '4d10': 20, '3d10': 15, '1d10': 5, '2d10': 10 })[f]);
  assert.deepEqual(helm.spellcasting.spells.map((s) => s.uses.max), [20, 15, 5, 10]);
});

test("fixed item DC/attack win; otherwise the wielder's, or PB + 0 without spellcasting", () => {
  const wielder = { ability: 'wis', abilityMod: 3, prof: 3 };
  assert.deepEqual(itemSpellStats(item('Wand of Fireballs'), item('Wand of Fireballs').spellcasting.spells[0], wielder), { ability: 'wis', dc: 15, attackBonus: 6 });
  assert.deepEqual(itemSpellStats(item('Staff of Fire'), item('Staff of Fire').spellcasting.spells[1], wielder), { ability: 'wis', dc: 14, attackBonus: 6 });
  assert.deepEqual(itemSpellStats(item('Staff of Fire'), item('Staff of Fire').spellcasting.spells[1], { ability: '', abilityMod: 4, prof: 2 }), { ability: '', dc: 10, attackBonus: 2 });
  assert.equal(itemSpellStats(item('Circlet of Blasting'), item('Circlet of Blasting').spellcasting.spells[0], wielder).attackBonus, 5);
  assert.equal(itemSpellStats(item('Dragon Orb'), item('Dragon Orb').spellcasting.spells[4], wielder).dc, 18);
  const scroll = item('Spell Scroll (7th Level)');
  assert.deepEqual(itemSpellStats(scroll, scroll.spellcasting.spells[0], wielder), { ability: 'wis', dc: 18, attackBonus: 10 });
  assert.deepEqual(SPELL_SCROLL_STATS[3], { saveDC: 15, attackBonus: 7 });
});

test('Spell Scroll: cast if on your list, check if too high, unintelligible otherwise', () => {
  assert.equal(spellScrollMode({ spellClasses: ['wizard'], actorClasses: ['wizard'], spellLevel: 3, maxCastableLevel: 3 }), 'cast');
  assert.equal(spellScrollMode({ spellClasses: ['wizard', 'sorcerer'], actorClasses: ['sorcerer'], spellLevel: 5, maxCastableLevel: 3 }), 'check');
  assert.equal(spellScrollMode({ spellClasses: ['cleric'], actorClasses: ['wizard'], spellLevel: 1, maxCastableLevel: 9 }), 'unintelligible');
  assert.equal(spellScrollMode({ spellClasses: ['wizard'], actorClasses: [], spellLevel: 0, maxCastableLevel: 0 }), 'unintelligible');
  assert.equal(spellScrollCheckDC(5), 15);
  assert.equal(itemSpellOptions(item('Spell Scroll (1st Level)'))[0].reason, 'no-spell');
});
