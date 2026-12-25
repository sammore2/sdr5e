import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStatBlocks, statBlockItems } from '../scripts/monster-statblock.mjs';

const MD = `### Vampire

_Medium or Small Undead, Lawful Evil_

**AC** 16 **Initiative** +14 (24) <br>
**HP** 195 (23d8 + 92) <br>

#### Traits

<hr>

**_Legendary Resistance (3/Day, or 4/Day in Lair)._** If the vampire fails a saving throw, it can choose to succeed instead.

#### Actions

<hr>

**_Grave Strike (Vampire Form Only)._** _Melee Attack Roll:_ +9, reach 5 ft. _Hit:_ 8 (1d8 + 4) Bludgeoning damage plus 7 (2d6) Necrotic damage.

**_Bite._** _Constitution Saving Throw:_ DC 17, one creature. _Failure:_ 6 (1d4 + 4) Piercing damage plus 13 (3d8) Necrotic damage.

**_Spellcasting._** The vampire casts one of the following spells (spell save DC 17, +9 to hit with spell attacks): <br>
&emsp;**At Will:** _Detect Magic_, _Fear_ <br>
&emsp;**1/Day Each:** _Speak with Dead_

#### Bonus Actions

<hr>

**_Charm (Recharge 5–6)._** The vampire casts _Charm Person_.

#### Legendary Actions

<hr>

_Legendary Action Uses: 3 (4 in Lair). Immediately after another creature's turn, the vampire can expend a use._

**_Beguile._** The vampire casts _Command_.

### Succubus

**AC** 15 <br>

#### Actions

**_Fiendish Touch._** _Melee Attack Roll:_ +7, reach 5 ft. _Hit:_ 16 (2d10 + 5) Psychic damage.
`;

test('parses AC, initiative and every section of a stat block', () => {
  const v = parseStatBlocks(MD).get('Vampire');
  assert.equal(v.ac, 16);
  assert.equal(v.initiative, 14);
  assert.match(v.legendaryIntro, /^Legendary Action Uses: 3/);
  assert.deepEqual(v.entries.map((e) => [e.section, e.name]), [
    ['trait', 'Legendary Resistance (3/Day, or 4/Day in Lair)'],
    ['action', 'Grave Strike (Vampire Form Only)'],
    ['action', 'Bite'],
    ['action', 'Spellcasting'],
    ['bonus', 'Charm (Recharge 5–6)'],
    ['legendary', 'Beguile'],
  ]);
});

test('reads attacks, saves, uses, recharge and spell lists', () => {
  const [resist, strike, bite, casting, charm] = parseStatBlocks(MD).get('Vampire').entries;
  assert.deepEqual(resist.uses, { max: 3, recovery: 'lr', text: '3/Day' });
  assert.deepEqual(strike.attack, { kind: 'melee', bonus: 9 });
  assert.deepEqual(strike.damage, [{ formula: '1d8+4', type: 'bludgeoning' }, { formula: '2d6', type: 'necrotic' }]);
  assert.deepEqual(bite.save, { ability: 'con', dc: 17 });
  assert.equal(bite.damage[1].formula, '3d8');
  assert.equal(casting.spellcasting.dc, 17);
  assert.deepEqual(casting.spellcasting.spells.map((s) => `${s.freq}:${s.name}`), ['At Will:Detect Magic', 'At Will:Fear', '1/Day Each:Speak with Dead']);
  assert.equal(charm.uses.recharge, 5);
});

test('a stat block without an Initiative figure keeps initiative null', () => {
  assert.equal(parseStatBlocks(MD).get('Succubus').initiative, null);
});

test('stat block entries become tagged feature items', () => {
  const v = parseStatBlocks(MD).get('Vampire');
  const items = statBlockItems({ legendaryIntro: v.legendaryIntro, entries: v.entries }, { uses: {}, damage: {} });
  const strike = items[1].data;
  assert.equal(items[1].type, 'feature');
  assert.equal(strike.identifier, 'statblock-1');
  assert.equal(strike.actionCost, 'action');
  assert.equal(strike.monster.attackBonus, 9);
  assert.equal(strike.damage.formula, '1d8+4+2d6');
  assert.equal(items[2].data.monster.saveDC, 17);
  assert.equal(items[4].data.uses.recharge, 5);
  assert.equal(items[4].data.actionCost, 'bonus_action');
  assert.match(items[5].data.description, /Legendary Action Uses/);
  assert.doesNotMatch(items[1].data.description, /<\/?(p|em)>/);
  assert.match(items[1].data.description, /^Melee Attack Roll: \+9, reach 5 ft\. Hit: 8 \(1d8 \+ 4\)/);
});

test('stat block spells: listed once each, with daily uses and at will', async () => {
  const { statBlockSpells } = await import('../scripts/monster-statblock.mjs');
  const spells = [{ name: 'Light', freq: 'At Will' }, { name: 'Fly', freq: '2/Day Each' }, { name: 'Light', freq: '1/Day' }];
  assert.deepEqual(statBlockSpells({ entries: [{ name: 'Bite' }, { spellcasting: { spells } }] }), [
    { name: 'Light', uses: { value: 0, max: 0, recovery: 'none' } },
    { name: 'Fly', uses: { value: 2, max: 2, recovery: 'lr' } },
  ]);
  assert.deepEqual(statBlockSpells(undefined), []);
});

test('spell list without italics is still read', async () => {
  const { parseEntry } = await import('../scripts/monster-statblock.mjs');
  const { spellcasting } = parseEntry('action', 'Spellcasting.', ['Casts (spell save DC 18): <br>', '&emsp;**At Will:** Detect Magic, Light <br>', '&emsp;**1/Day:** Control Weather']);
  assert.deepEqual(spellcasting.spells, [{ name: 'Detect Magic', freq: 'At Will' }, { name: 'Light', freq: 'At Will' }, { name: 'Control Weather', freq: '1/Day' }]);
});
