// Who a spell's effect reaches: how many creatures the slot allows and whether a failed save comes first.
import { isSpellAttackItem } from './spell-action-mechanics.mjs';
import { ptSpellSave } from './spell-text-ptbr.mjs';
import { upcastGain } from './spell-upcast.mjs';

const plain = (idata) => String(idata?.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12,
  duas: 2, dois: 2, 'três': 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12 };
const AREA = /\b(?:Cone|Cube|Sphere|Emanation|Line|Cylinder|Cubo|Esfera|Emanação|Linha|Cilindro)\b/;

/** Creatures one casting can target at this slot level, or null when the text sets no number (areas, attacks). */
export function spellTargetLimit(idata = {}, slotLevel = 0) {
  if (isSpellAttackItem(idata)) return null;
  const text = plain(idata);
  const upTo = text.match(/up to (\w+) (?:\w+ )?creatures/i) || text.match(/até (\S+) criaturas/i);
  const growsByTarget = Number(idata.spellLevel) < 9 && !!upcastGain(idata, 9)?.targets;
  const extra = upcastGain(idata, slotLevel)?.targets || 0;
  if (upTo && NUMBERS[upTo[1].toLowerCase()]) return NUMBERS[upTo[1].toLowerCase()] + extra;
  if (/three other targets|três outros alvos/i.test(text)) return 4 + extra;
  if (growsByTarget) return 1 + extra;
  if (idata.effects?.length && !AREA.test(text)
    && /\b(?:an?|one|uma?) (?:willing )?(?:creature|humanoid|criatura|humanoide)\b/i.test(text)) return 1;
  return null;
}

/** Hold Person, Bane: the effect lands only on a target that failed its save. */
export function effectNeedsFailedSave(idata = {}) {
  const text = plain(idata);
  return /\ban? (?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/i.test(text) || !!ptSpellSave(text);
}

/** A friendly spell cast with nobody targeted goes to the caster; an area or a hostile one goes to nobody. */
export function effectDefaultsToCaster(idata = {}, slotLevel = 0) {
  return /^(?:self|touch|pessoal|toque)\b/i.test(String(idata.range || '')) || spellTargetLimit(idata, slotLevel) !== null;
}

const DELAYED_BLAST = new Set(['Delayed Blast Fireball', 'Bola de Fogo Adiável']);
export const isDelayedBlast = (name) => DELAYED_BLAST.has(String(name || '').trim());

/** The turn that just ended when combat moved to `combat.currentTurn`, or null at the very start. */
export function endedTurn(combat) {
  const combatants = Array.isArray(combat?.combatants) ? combat.combatants : [];
  const index = Number(combat?.currentTurn);
  const round = Number(combat?.round);
  if (!combat?.id || !combatants.length || !Number.isInteger(index) || index < 0 || index >= combatants.length) return null;
  const endedRound = index === 0 ? round - 1 : round;
  if (!(endedRound >= 1)) return null;
  return { combatId: String(combat.id), round: endedRound, castId: String(combatants[(index || combatants.length) - 1]?.id || '') };
}

/** Delayed Blast Fireball: +1d6 each time the caster's turn ends while the spell lasts. Returns the next state, or null. */
export function delayedBlastAfterTurn(resources = {}, turn) {
  const state = resources.delayedBlast;
  if (!state?.spellId || !turn || resources.concentrating !== true
    || String(resources.concentrationId || '') !== String(state.concentrationId || '')) return null;
  const key = `${turn.combatId}:${turn.round}`;
  if ((state.turns || []).includes(key)) return null;
  return { ...state, dice: (Number(state.dice) || 0) + 1, turns: [...(state.turns || []), key].slice(-12) };
}
