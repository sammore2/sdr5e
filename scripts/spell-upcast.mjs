// What a spell's text gives beyond damage and healing: Temporary Hit Points, weapon bonuses and the gain of a higher slot.
import { ptSpellText } from './spell-text-ptbr.mjs';

const plain = (idata) => String(idata?.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** False Life and Armor of Agathys: Temporary Hit Points the caster gains, at this slot level. */
export function spellTempHpFormula(idata = {}, slotLevel = 0) {
  const text = plain(idata);
  const base = text.match(/^You gain (\d+d\d+(?: ?\+ ?\d+)?|\d+) Temporary Hit Points/i)
    || text.match(/(?:^|\. )Você (?:obtém|recebe) (\d+d\d+(?: ?\+ ?\d+)?|\d+) Pontos de Vida Temporários/i);
  if (!base) return '';
  const up = text.match(/gain (\d+) additional Temporary Hit Points for each spell slot level above (\d)/i)
    || text.match(/(\d+) Pontos de Vida Temporários adicionais[^.]*?acima de (\d)/i)
    || text.match(/Pontos de Vida Temporários e o dano \S+ aumentam em (\d+)[^.]*?acima de (\d)/i);
  const extra = up ? Math.max(0, slotLevel - Number(up[2])) * Number(up[1]) : 0;
  const formula = base[1].replace(/\s+/g, '');
  return extra ? `${formula}+${extra}` : formula;
}

/** True when the spell's own damage roll adds the caster's ability modifier (Spiritual Weapon, Flame Blade). */
export function spellDamageAddsAbility(idata = {}) {
  const text = plain(idata);
  const match = text.match(/damage equal (?:to )?(\d+d\d+) plus your spellcasting ability modifier/i)
    || text.match(/(\d+d\d+) pontos de dano \S+ mais (?:o )?seu modificador de atributo de conjuração/i)
    || text.match(/dano \S+ igual a (\d+d\d+) mais (?:o )?seu modificador de atributo de conjuração/i);
  return !!match && match[1] === String(idata.damage?.formula || '').replace(/\s+/g, '');
}

const WEAPON_SPELLS = new Map([
  ...['Magic Weapon', 'Arma Mágica'].map((name) => [name, (level) => {
    const bonus = level >= 6 ? 3 : level >= 3 ? 2 : 1;
    return { attack: bonus, damage: bonus };
  }]),
  ...['Elemental Weapon', 'Arma Elemental'].map((name) => [name, (level) => {
    const bonus = level >= 7 ? 3 : level >= 5 ? 2 : 1;
    return { attack: bonus, damage: 0, dice: `${bonus}d4`, concentration: true };
  }]),
]);
export const ELEMENTAL_WEAPON_TYPES = Object.freeze(['Acid', 'Cold', 'Fire', 'Lightning', 'Thunder']);

/** Bonus a weapon gets from Magic Weapon or Elemental Weapon at this slot level, or null for other spells. */
export function weaponSpellBonus(name, slotLevel) {
  return WEAPON_SPELLS.get(String(name || '').trim())?.(Number(slotLevel) || 0) || null;
}

/** The spell bonus on this weapon; one that needs Concentration ends with it. */
export function activeWeaponEnchantment(actor, weapon) {
  const state = (weapon?.system || weapon?.data || {}).spellEnchantment;
  if (!state?.spellId) return null;
  const resources = actor?.systemData?.resources || {};
  if (state.concentration && (resources.concentrating !== true || String(resources.concentratingOn) !== String(state.spellId))) return null;
  return state;
}

/**
 * What the higher slot gave and the dice do not show: { targets } or { text } from the spell itself, or null.
 */
export function upcastGain(idata = {}, slotLevel = 0) {
  if (!(Number(idata.spellLevel) > 0) || !(slotLevel > Number(idata.spellLevel))) return null;
  const text = plain(idata);
  const english = text.match(/Using a Higher-Level Spell Slot\.?\s*(.*)$/i)?.[1]?.replace(/\s*Full text:.*$/i, '');
  const portuguese = ptSpellText(idata.description).scaling
    .replace(/^Usando um Espaço de Magia de Círculo Superior\W*/i, '')
    .split(/(?<=\.)\s+/).filter((sentence) => /círculo|espaço de magia|alvo/i.test(sentence)).join(' ');
  const gain = (english || portuguese || '').trim();
  if (!gain) return null;
  const targets = gain.match(/(?:target|affect) one additional (?:willing )?\w+ for each spell slot level above (\d)/i)
    || gain.match(/one additional bolt[^.]*? for each spell slot level above (\d)/i)
    || gain.match(/(?:um|uma) \S+ adicional (?:salta )?[^.]*?para cada círculo de espaço de magia acima de (\d)/i);
  if (targets && !/(?:ray|raio|dart|dardo) adicional para|additional ray/i.test(gain)) return { targets: slotLevel - Number(targets[1]) };
  return { text: gain };
}
