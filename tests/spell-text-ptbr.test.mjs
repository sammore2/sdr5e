import test from 'node:test';
import assert from 'node:assert/strict';
import { withPtSpellMechanics } from '../scripts/spell-text-ptbr.mjs';
import { getSpellSaveInfo, isSpellAttackItem, resolveSpellHealingFormula } from '../scripts/spell-action-mechanics.mjs';

const UP = 'Usando um Espaço de Magia de Círculo Superior. ';

test('Portuguese text gives damage scaling and a half-damage save', () => {
  const spell = { damage: { formula: '8d6', type: 'fire' }, description: `<p>Cada criatura realiza uma salvaguarda de Destreza, sofrendo 8d6 pontos de dano Ígneo se falhar, ou metade desse dano em caso de sucesso. ${UP}O dano aumenta em 1d6 para cada círculo de espaço de magia acima de 3.</p>` };
  assert.deepEqual(withPtSpellMechanics(spell).damage.scaling, { perLevel: '1d6', fromLevel: 3, atSlotLevel: 1 });
  assert.deepEqual(getSpellSaveInfo(spell, { dc: 15 }), { dc: 15, ability: 'dex', isHalfOnSave: true });
});

test('Portuguese cantrips scale by character level and roll a spell attack', () => {
  const spell = { damage: { formula: '1d10', type: 'fire' }, description: 'Realize um ataque mágico à distância. O alvo sofre 1d10 pontos de dano Ígneo. Aprimoramento de Truque. O dano aumenta em 1d10 quando você atinge os níveis 5 (2d10), 11 (3d10) e 17 (4d10).' };
  assert.deepEqual(withPtSpellMechanics(spell).damage.scalingByCharacterLevel.at(-1), { level: 17, formula: '4d10' });
  assert.equal(isSpellAttackItem(spell), true);
});

test('only the damage type named by the scaling text grows', () => {
  const spell = { damage: { formula: '1d10', type: 'piercing' }, description: `Em caso de acerto, sofre 1d10 pontos de dano Perfurante. A criatura faz uma salvaguarda de Destreza ou sofre 2d6 pontos de dano Gélido. ${UP}O dano Gélido aumenta em 1d6 para cada círculo de espaço de magia acima de 1.` };
  assert.deepEqual(withPtSpellMechanics(spell).damage.components, [{ formula: '1d10', type: 'piercing' },
    { formula: '2d6', type: 'cold', scaling: { perLevel: '1d6', fromLevel: 1, atSlotLevel: 1 } }]);
});

test('Portuguese healing scales and adds the casting modifier', () => {
  const spell = withPtSpellMechanics({ description: `Uma criatura que você toca recupera um número de Pontos de Vida igual a 2d8 mais seu modificador de atributo de conjuração. ${UP}A cura aumenta em 2d8 para cada círculo de espaço de magia acima de 1.` });
  assert.equal(resolveSpellHealingFormula(spell, { slotLevel: 3, abilityMod: 4 }), '6d8 + 4');
});

test('a second spell glued to the text and hand-edited formulas are ignored', () => {
  const glued = { damage: { formula: '1d6', type: 'thunder' }, description: 'Esta magia cria um elo entre plantas. Trovão Truque de Evocação (Bardo, Mago) Cada criatura sofre 1d6 pontos de dano Trovejante. Aprimoramento de Truque. O dano aumenta em 1d6 quando você atinge os níveis 5 (2d6).' };
  assert.equal(withPtSpellMechanics(glued).damage, glued.damage);
  const edited = { damage: { formula: '9d6', type: 'fire' }, description: `Sofre 8d6 pontos de dano Ígneo. ${UP}O dano aumenta em 1d6 para cada círculo acima de 3.` };
  assert.equal(withPtSpellMechanics(edited).damage, edited.damage);
  const english = { damage: { formula: '1d4' }, description: 'The target takes 1d4 damage.' };
  assert.equal(withPtSpellMechanics(english), english);
});
