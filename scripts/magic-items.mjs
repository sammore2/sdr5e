// Magic item rules carried by the item data:
//   magicWeapon: { bonus, extra: [{ dice, damageType, vs }], damageType, properties }
//   grantsAdvantage: skill keys, 'initiative' or 'spell-saves'
//   resistanceChoices: damage types the GM picks one from
import { damageRollFormula } from './damage-formula.mjs';

const dataOf = (item) => item?.system || item?.data || {};

/** Turns a magic weapon entry into a working weapon by filling in the ordinary weapon it is made from. */
export function magicWeaponData(magic, base) {
  const { bonus = 0, damageType, properties = [] } = magic.magicWeapon;
  return {
    ...magic, identifier: base.identifier, weight: base.weight, weaponType: base.weaponType, rangeType: base.rangeType,
    weaponGroup: base.weaponGroup, handlingType: base.handlingType, mastery: base.mastery,
    properties: [...(base.properties || []), ...properties], attackBonus: bonus,
    damage: { ...base.damage, type: damageType || base.damage.type },
  };
}

export const needsBaseWeapon = (data = {}) => !!data.magicWeapon && !data.damage?.formula;

export const needsResistanceChoice = (data = {}) => !!data.resistanceChoices?.length && !data.bonuses?.traits?.dr?.length;

/** Extra damage dice of a magic weapon; `vs` limits them to creature types. */
export function magicWeaponRiders(data = {}, weaponDamageType = '', creatureType = '', critical = false) {
  return (data.magicWeapon?.extra || [])
    .filter(({ vs }) => !vs || vs.some((type) => String(creatureType).toLowerCase().includes(type)))
    .map(({ dice, damageType }) => ({ dice: damageRollFormula(dice, critical), damageType: damageType || weaponDamageType }));
}

/** Advantage from worn or held magic items. */
export function hasItemAdvantage(items = [], key) {
  return (items || []).some((item) => dataOf(item).equipped === true && dataOf(item).grantsAdvantage?.includes(key));
}
