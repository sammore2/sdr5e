// Rules for class features shared by the roll engine. No Loom calls here: every function takes plain data.
import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { martialArtsDieAtLevel } from './monk-feature-mechanics.mjs';

const dataOf = (item) => item?.system || item?.data || {};

export function classLevelOf(items = [], classIdentifier) {
  return Math.max(0, ...(items || []).filter((item) => item?.type === 'class' && dataOf(item).classIdentifier === classIdentifier)
    .map((item) => Number(dataOf(item).levels) || 0));
}

export function classFeatureItem(items = [], classIdentifier, identifier) {
  return (items || []).find((item) => item?.type === 'feature' && dataOf(item).classIdentifier === classIdentifier
    && classFeatureIdentifier(dataOf(item)) === identifier) || null;
}

export function ownsClassFeature(items, classIdentifier, identifier, minimumLevel) {
  return classLevelOf(items, classIdentifier) >= minimumLevel && !!classFeatureItem(items, classIdentifier, identifier);
}

/* ── Spell damage ─────────────────────────────────────────────────────── */

const HUNTERS_MARK_NAMES = new Set(["hunter's mark", 'marca do predador']);

export function foeSlayerFormula(items, spellName, formula) {
  return HUNTERS_MARK_NAMES.has(String(spellName || '').trim().toLowerCase()) && ownsClassFeature(items, 'ranger', 'foe-slayer', 20)
    ? String(formula).replace(/d6\b/gi, 'd10') : formula;
}

export function hasPotentCantrip(items, spell = {}) {
  return Number(spell.spellLevel) === 0 && !spell.itemCast && spell.sourceClassIdentifier === 'wizard'
    && ownsClassFeature(items, 'wizard', 'potent-cantrip', 3);
}

/** Flat modifiers that class features add to one damage roll of a spell. `types` lists every damage type it deals. */
export function spellDamageFeatureBonuses(items, spell = {}, types = [], modifiers = {}) {
  if (spell.itemCast) return [];
  const bonuses = [];
  // once: the feature adds to one damage roll of the spell, not to each ray.
  const add = (label, value, once = false) => { if (Number(value)) bonuses.push({ label, value: Number(value), ...(once ? { once } : {}) }); };
  const invocations = dataOf(classFeatureItem(items, 'warlock', 'eldritch-invocations'));
  // shortcut: applies to every damaging Warlock cantrip; the sheet does not store which cantrip was chosen.
  const agonizing = classLevelOf(items, 'warlock') >= 2 && (!!classFeatureItem(items, 'warlock', 'agonizing-blast')
    || [].concat(invocations.selectedInvocationIdentifiers || [], invocations.selectedInvocationIdentifier || []).includes('agonizing-blast'));
  if (agonizing && Number(spell.spellLevel) === 0 && spell.sourceClassIdentifier === 'warlock') add('Agonizing Blast', modifiers.cha);
  if (spell.sourceClassIdentifier === 'wizard' && String(spell.school || '').toLowerCase() === 'evocation'
    && ownsClassFeature(items, 'wizard', 'empowered-evocation', 10)) add('Empowered Evocation', modifiers.int, true);
  const affinity = String(dataOf(classFeatureItem(items, 'sorcerer', 'elemental-affinity')).selectedOption || '').toLowerCase();
  if (affinity && classLevelOf(items, 'sorcerer') >= 6 && types.some((type) => String(type).toLowerCase() === affinity)) {
    add('Elemental Affinity', modifiers.cha, true);
  }
  if (ownsClassFeature(items, 'warlock', 'alma-radiante', 6) && types.some((type) => ['fire', 'radiant'].includes(String(type).toLowerCase()))) add('Alma Radiante', modifiers.cha);
  return bonuses;
}

export function addFlatBonus(formula, bonus) {
  return bonus ? `${formula} ${bonus > 0 ? '+' : '-'} ${Math.abs(bonus)}` : String(formula);
}

/* ── Healing ──────────────────────────────────────────────────────────── */

/** Life Domain changes to a healing spell: extra HP for the target, maximized dice, and HP for the caster. */
export function clericHealing(items, formula, { slotLevel = 0, itemCast = false } = {}) {
  let result = String(formula);
  if (itemCast) return { formula: result, casterHealing: 0 };
  if (ownsClassFeature(items, 'cleric', 'supreme-healing', 17)) {
    result = result.replace(/(\d*)d(\d+)/gi, (_, count, faces) => String((Number(count) || 1) * Number(faces)));
  }
  const slot = Math.max(0, Math.trunc(Number(slotLevel) || 0));
  if (slot && ownsClassFeature(items, 'cleric', 'disciple-of-life', 3)) result = `${result} + ${2 + slot}`;
  return { formula: result, casterHealing: slot && ownsClassFeature(items, 'cleric', 'blessed-healer', 6) ? 2 + slot : 0 };
}

/* ── Aura of Protection ───────────────────────────────────────────────── */

export function auraOfProtection(items, charismaModifier, incapacitated = false) {
  if (incapacitated || !ownsClassFeature(items, 'paladin', 'aura-of-protection', 6)) return null;
  return { bonus: Math.max(1, Math.trunc(Number(charismaModifier) || 0)),
    rangeFeet: ownsClassFeature(items, 'paladin', 'aura-expansion', 18) ? 30 : 10 };
}

/** Grid distance between two tokens in feet (diagonals count as one square), or null when it cannot be measured. */
export function tokenDistanceFeet(left, right, stage) {
  const size = Number(stage?.gridSize);
  const perSquare = Number(stage?.gridDistance);
  if (!left || !right || !(size > 0) || !(perSquare > 0) || String(left.stageId) !== String(right.stageId)) return null;
  const squares = Math.max(Math.abs(Number(left.x) - Number(right.x)), Math.abs(Number(left.y) - Number(right.y))) / size;
  if (!Number.isFinite(squares)) return null;
  const feetPerUnit = /^m/i.test(String(stage.gridUnit || '').trim()) ? 5 / 1.5 : 1;
  return Math.round(squares) * perSquare * feetPerUnit;
}

/* ── Defensive reactions ──────────────────────────────────────────────── */

const PHYSICAL_TYPES = new Set(['bludgeoning', 'piercing', 'slashing']);

export function defensiveReactions(items, { attackDamage = false, incapacitated = false, reactionReady = false, types = [] } = {}) {
  if (!attackDamage || incapacitated || !reactionReady) return [];
  const options = [];
  if (ownsClassFeature(items, 'rogue', 'uncanny-dodge', 5)) options.push('uncanny-dodge');
  if (ownsClassFeature(items, 'monk', 'deflect-attacks', 3) && (ownsClassFeature(items, 'monk', 'deflect-energy', 13)
    || types.some((type) => PHYSICAL_TYPES.has(String(type).toLowerCase())))) options.push('deflect-attacks');
  return options;
}

export function defensiveReductionAmount(option, { amount = 0, d10 = 0, dexterityModifier = 0, monkLevel = 0 } = {}) {
  const incoming = Math.max(0, Math.trunc(Number(amount) || 0));
  if (option === 'uncanny-dodge') return incoming - Math.floor(incoming / 2);
  if (option === 'deflect-attacks') return Math.min(incoming, Math.max(0, d10 + (Number(dexterityModifier) || 0) + monkLevel));
  return 0;
}

/** Take a reduction off the total, spreading it over damage components in order. */
export function reduceIncomingDamage(amount, components, reduction) {
  let left = Math.max(0, reduction);
  const nextComponents = Array.isArray(components) ? components.map((component) => {
    const cut = Math.min(left, Math.max(0, Number(component.amount) || 0));
    left -= cut;
    return { ...component, amount: (Number(component.amount) || 0) - cut };
  }) : components;
  return { amount: Math.max(0, Number(amount) - Math.max(0, reduction)), components: nextComponents };
}

/* ── Martial Arts ─────────────────────────────────────────────────────── */

export function isMonkWeapon(weapon = {}) {
  const light = (weapon.properties || []).some((property) => String(property).toLowerCase() === 'light');
  return weapon.rangeType !== 'ranged' && (weapon.weaponType === 'simpleM' || (weapon.weaponType === 'martialM' && light));
}

/** The Martial Arts die ("d8"), or null when the Monk wears armor, wields a Shield or holds a non-Monk weapon. */
export function martialArtsDie(items = []) {
  if (!ownsClassFeature(items, 'monk', 'martial-arts', 1)) return null;
  const blocked = items.some((item) => dataOf(item).equipped === true
    && (item.type === 'armor' || (item.type === 'weapon' && !isMonkWeapon(dataOf(item)))));
  return blocked ? null : martialArtsDieAtLevel(classLevelOf(items, 'monk'));
}

export function martialWeaponFormula(formula, die) {
  const base = String(formula || '').match(/^\s*(\d*)d(\d+)\s*$/i);
  if (!die || !base) return formula;
  const average = (count, faces) => count * (faces + 1) / 2;
  return average(1, Number(die.slice(1))) > average(Number(base[1]) || 1, Number(base[2])) ? `1${die}` : formula;
}

/* ── Hit options: Stunning, Cunning and Brutal Strike ─────────────────── */

const CUNNING_STRIKES = Object.freeze([
  { id: 'poison', cost: 1, level: 5, ability: 'con', marker: 'poisoned' },
  { id: 'trip', cost: 1, level: 5, ability: 'dex', marker: 'prone' },
  { id: 'withdraw', cost: 1, level: 5 },
  { id: 'daze', cost: 2, level: 14, ability: 'con' },
  { id: 'knock-out', cost: 6, level: 14, ability: 'con', marker: 'unconscious' },
  { id: 'obscure', cost: 3, level: 14, ability: 'dex', marker: 'blinded' },
]);

export function cunningStrikeOptions(items, sneakDice) {
  if (!ownsClassFeature(items, 'rogue', 'cunning-strike', 5)) return { maximum: 0, options: [] };
  const level = ownsClassFeature(items, 'rogue', 'devious-strikes', 14) ? 14 : 5;
  return { maximum: ownsClassFeature(items, 'rogue', 'improved-cunning-strike', 11) ? 2 : 1,
    options: CUNNING_STRIKES.filter((option) => option.level <= level && option.cost <= sneakDice) };
}

/** Resolve the chosen effects; null when they repeat, exceed the limit or cost more dice than available. */
export function planCunningStrike(items, sneakDice, chosen = []) {
  const { maximum, options } = cunningStrikeOptions(items, sneakDice);
  const effects = chosen.map((id) => options.find((option) => option.id === id));
  const cost = effects.reduce((sum, effect) => sum + (effect?.cost || 0), 0);
  if (chosen.length > maximum || new Set(chosen).size !== chosen.length || effects.some((effect) => !effect) || cost > sneakDice) return null;
  return { dice: sneakDice - cost, effects };
}

export function brutalStrikeState(items = []) {
  if (!ownsClassFeature(items, 'barbarian', 'brutal-strike', 9)) return null;
  const level = classLevelOf(items, 'barbarian');
  const feature = classFeatureItem(items, 'barbarian', 'brutal-strike');
  return { featureId: String(feature.id || ''), lastTurn: dataOf(feature).brutalStrikeLastTurn || null,
    dice: level >= 17 ? 2 : 1, maximum: level >= 17 ? 2 : 1,
    effects: ['forceful', 'hamstring', ...(level >= 13 ? ['staggering', 'sundering'] : [])] };
}
