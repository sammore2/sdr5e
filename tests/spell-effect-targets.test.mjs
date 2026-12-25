import test from 'node:test';
import assert from 'node:assert/strict';
import { delayedBlastAfterTurn, effectNeedsFailedSave, endedTurn, spellTargetLimit } from '../scripts/spell-effect-targets.mjs';
import { splitConcentrationEffects } from '../scripts/concentration-effects.mjs';
import { aidAmount } from '../scripts/aid-hit-points.mjs';
import { prepNpc } from '../scripts/prepare-data.mjs';
import { getDefaultData } from '../scripts/schema.mjs';

const higher = 'Using a Higher-Level Spell Slot. You can target one additional creature for each spell slot level above 1.';

test('the target limit follows the text and the slot; areas and attacks have none', () => {
  const bless = { spellLevel: 1, description: `You bless up to three creatures within range. ${higher}` };
  assert.deepEqual([1, 3].map((level) => spellTargetLimit(bless, level)), [3, 5]);
  assert.equal(spellTargetLimit({ spellLevel: 1, description: `A creature you touch. ${higher}` }, 2), 2);
  assert.equal(spellTargetLimit({ spellLevel: 3, description: 'Each creature in a 20-foot-radius Sphere makes a Dexterity saving throw.' }, 3), null);
  assert.equal(spellTargetLimit({ spellLevel: 1, description: `Escolha até três criaturas no alcance.` }, 1), 3);
});

test('only a spell that asks the target for a save waits for the result', () => {
  assert.equal(effectNeedsFailedSave({ description: 'The target must succeed on a Wisdom saving throw or have the Paralyzed condition.' }), true);
  assert.equal(effectNeedsFailedSave({ description: 'O alvo deve ser bem-sucedido em uma salvaguarda de Sabedoria.' }), true);
  assert.equal(effectNeedsFailedSave({ description: 'It has Advantage on Dexterity saving throws.' }), false);
});

test("Delayed Blast Fireball stores one die per ended caster's turn while Concentration holds", () => {
  const combat = { id: 'c', round: 2, currentTurn: 0, combatants: [{ id: 'a' }, { id: 'b' }] };
  assert.deepEqual(endedTurn(combat), { combatId: 'c', round: 1, castId: 'b' });
  assert.equal(endedTurn({ ...combat, round: 1 }), null, 'nothing ended yet');
  const resources = { concentrating: true, concentrationId: 'k', delayedBlast: { spellId: 's', concentrationId: 'k', dice: 0, turns: [] } };
  const next = delayedBlastAfterTurn(resources, endedTurn(combat));
  assert.equal(next.dice, 1);
  assert.equal(delayedBlastAfterTurn({ ...resources, delayedBlast: next }, endedTurn(combat)), null, 'the same turn counts once');
  assert.equal(delayedBlastAfterTurn({ ...resources, concentrating: false }, endedTurn(combat)), null);
});

test('effects of a finished Concentration are told apart from the current one', () => {
  const entries = [{ id: 'old', concentrationId: '1' }, { id: 'new', concentrationId: '2' }];
  const split = splitConcentrationEffects({ concentrating: true, concentrationId: '2', concentrationEffects: entries });
  assert.deepEqual([split.ended[0].id, split.held[0].id], ['old', 'new']);
  assert.equal(splitConcentrationEffects({ concentrating: false, concentrationId: '2', concentrationEffects: entries }).ended.length, 2);
});

test('Aid gives its amount only as an applied effect, and raises a monster maximum', () => {
  const changes = [{ key: 'resources.health.bonus', mode: 'add', value: 15 }];
  assert.equal(aidAmount({ conditionId: 'aid', actorId: 'a', changes }), 15);
  assert.equal(aidAmount({ conditionId: 'aid', changes }), 0, 'template');
  assert.equal(aidAmount({ conditionId: 'amulet', actorId: 'a', changes }), 0);
  const npc = getDefaultData('npc');
  Object.assign(npc.resources.health, { max: 20, bonus: 15 });
  prepNpc(npc);
  assert.equal(npc.resources.health.effectiveMax, 35);
  npc.resources.health.bonus = 0;
  prepNpc(npc);
  assert.equal(npc.resources.health.effectiveMax, undefined);
});
