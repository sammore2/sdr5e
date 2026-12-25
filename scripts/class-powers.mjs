/** Pure rules for activated class powers, Fighting Styles and uses described only in a feature's text. */
import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { classLevelOf, ownsClassFeature } from './class-core-features.mjs';

const dataOf = (item) => item?.system || item?.data || {};

/* ── Fighting Styles ──────────────────────────────────────────────────── */

const STYLE_ALIASES = {
  arquearia: 'archery', defensivo: 'defense', duelismo: 'dueling', 'combate-com-duas-armas': 'two-weapon-fighting',
  'combate-com-armas-de-arremesso': 'thrown-weapon-fighting', 'combate-desarmado': 'unarmed-fighting', alerta: 'alert',
};
const canonicalFeat = (identifier) => (Object.hasOwn(STYLE_ALIASES, identifier) ? STYLE_ALIASES[identifier] : identifier);

/** Fighting Style or other feat owned as a feat item, or recorded as the choice on the class feature. */
export function hasFeat(items = [], identifier) {
  return items.some((item) => {
    const data = dataOf(item);
    return (item.type === 'feat' && canonicalFeat(data.identifier) === identifier)
      || (item.type === 'feature' && canonicalFeat(data.selectedFightingStyleIdentifier) === identifier);
  });
}

export function fightingStyleAttackBonus(items, weapon = {}) {
  return weapon.rangeType === 'ranged' && hasFeat(items, 'archery') ? 2 : 0;
}

/** Dueling needs one melee weapon in one hand; Thrown Weapon Fighting covers ranged throws. */
export function fightingStyleDamageBonus(items = [], weaponItem, properties = []) {
  const ranged = dataOf(weaponItem).rangeType === 'ranged';
  if (ranged) return properties.includes('thrown') && hasFeat(items, 'thrown-weapon-fighting') ? 2 : 0;
  const otherWeapon = items.some((item) => item.type === 'weapon' && dataOf(item).equipped && String(item.id) !== String(weaponItem?.id));
  return !otherWeapon && !properties.includes('two-handed') && hasFeat(items, 'dueling') ? 2 : 0;
}

export function unarmedFightingDie(items = []) {
  if (!hasFeat(items, 'unarmed-fighting')) return null;
  const handsFull = items.some((item) => dataOf(item).equipped
    && (item.type === 'weapon' || (item.type === 'armor' && dataOf(item).armorType === 'shield')));
  return handsFull ? 'd6' : 'd8';
}

export function largerDie(left, right) {
  const faces = (die) => Number(String(die || '').replace(/^d/, '')) || 0;
  return faces(left) >= faces(right) ? left || right : right;
}

/** Alert adds Proficiency; the shadow-ambush Ranger subclass adds Wisdom. */
export function featInitiativeBonus(items = [], proficiency = 0, wisdomModifier = 0) {
  return (hasFeat(items, 'alert') ? proficiency : 0)
    + (ownsClassFeature(items, 'ranger', 'emboscador-das-sombras', 3) ? wisdomModifier : 0);
}

/* ── Activated powers ─────────────────────────────────────────────────── */

const POWERS = {
  'cleric:channel-divinity': 2, 'paladin:abjure-foes': 9, 'bard:cutting-words': 3,
  'warlock:dark-ones-blessing': 3, 'warlock:fiendish-resilience': 10, 'warlock:hurl-through-hell': 14,
  'wizard:overchannel': 14, 'sorcerer:metamagic': 2, 'ranger:precise-hunter': 17,
};

export function classPowerId(item, items = []) {
  const data = dataOf(item);
  if (item?.type !== 'feature') return null;
  const id = classFeatureIdentifier(data);
  const key = `${data.classIdentifier}:${id}`;
  return Object.hasOwn(POWERS, key) && classLevelOf(items, data.classIdentifier) >= POWERS[key] ? id : null;
}

export function divineSparkDice(level) {
  return 1 + [7, 13, 18].filter((threshold) => level >= threshold).length;
}

/** Every die shows its highest face. */
export function maximizeFormula(formula) {
  return String(formula).replace(/(\d*)d(\d+)/gi, (_, count, faces) => String((Number(count) || 1) * Number(faces)));
}

/** First use is free; later uses cost 2d12 Necrotic per slot level, then 1d12 more per level each time. */
export function overchannelRecoil(previousUses, slotLevel) {
  return previousUses > 0 ? `${(previousUses + 1) * slotLevel}d12` : '';
}

export const METAMAGIC_COSTS = Object.freeze({ 'heightened-spell': 2, 'quickened-spell': 2 });

export function relentlessHunterKeeps(items, concentrationSpellName) {
  return ownsClassFeature(items, 'ranger', 'relentless-hunter', 13) && isHuntersMark(concentrationSpellName);
}

export function isHuntersMark(name) {
  return ["hunter's mark", 'marca do predador'].includes(String(name || '').trim().toLowerCase());
}

/** Reactive dice the roller may add to its own failed D20 Test. */
export function selfInterventions(items = [], testType, { bardicUses = 0, luckUses = 0 } = {}) {
  return [
    ...(['ability-check', 'attack'].includes(testType) && bardicUses > 0 && ownsClassFeature(items, 'bard', 'peerless-skill', 14) ? ['peerless-skill'] : []),
    ...(['ability-check', 'saving-throw'].includes(testType) && luckUses > 0 && ownsClassFeature(items, 'warlock', 'dark-ones-own-luck', 6) ? ['dark-ones-own-luck'] : []),
  ];
}

/* ── Permanent subclass benefits ──────────────────────────────────────── */

const PERMANENT_RESISTANCES = {
  'warlock:escudo-mental': 'psychic', 'warlock:alma-radiante': 'radiant', 'fighter:resguardo-mental': 'psychic',
  'sorcerer:defesas-psiquicas': 'psychic',
};

export function permanentResistance(data = {}) {
  return PERMANENT_RESISTANCES[`${data.classIdentifier}:${classFeatureIdentifier(data)}`] || null;
}

/* ── Uses that only the feature text describes ────────────────────────── */

const ABILITIES = { forca: 'str', destreza: 'dex', constituicao: 'con', inteligencia: 'int', sabedoria: 'wis', carisma: 'cha',
  strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const ABILITY_WORDS = Object.keys(ABILITIES).join('|');
/** These already track their own use in the actor or in dedicated fields. */
const TRACKED_ELSEWHERE = new Set(['rage', 'relentless-rage', 'persistent-rage', 'bardic-inspiration', 'font-of-inspiration', 'magical-cunning',
  'mystic-arcanum', 'channel-divinity', 'wild-shape', 'wild-resurgence', 'archdruid', 'arcane-recovery', 'sorcerous-restoration', 'innate-sorcery',
  'tireless', 'second-wind', 'action-surge', 'indomitable', 'stroke-of-luck', 'signature-spells', 'spell-mastery', 'monks-focus',
  'uncanny-metabolism', 'wholeness-of-body', 'lay-on-hands', 'favored-enemy', 'overchannel', 'conjuracao', 'spellcasting', 'pact-magic']);

const byLevel = (table) => (level) => table.reduce((best, [from, value]) => (level >= from ? value : best), 0);
const PSIONIC = { max: byLevel([[3, 4], [5, 6], [9, 8], [13, 10], [17, 12]]), recovery: 'lr', shortRestRestore: 1 };
const DICE_POOLS = {
  'fighter:superioridade-em-combate': { max: byLevel([[3, 4], [7, 5], [15, 6]]), recovery: 'sr' },
  'fighter:poder-psionico': PSIONIC, 'rogue:poder-psionico': PSIONIC,
  'warlock:luz-medicinal': { max: (level) => level + 1, recovery: 'lr' },
  'barbarian:campeao-dos-deuses': { max: byLevel([[3, 4], [6, 5], [12, 6], [17, 7]]), recovery: 'lr' },
};

function plainText(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/([a-zà-ú])-\s+([a-zà-ú])/gi, '$1$2').replace(/\s+/g, ' ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** { max, recovery } read from "N uses, regained on a rest" wording in Portuguese or English; null when there is none. */
export function describedUses(description, modifierOf) {
  const text = plainText(description);
  const rest = '(?:um |a )?(descanso curto ou longo|descanso longo|short or long rest|long rest)';
  const recoveryOf = (match) => (/curto|short/.test(match) ? 'sr' : 'lr');
  const perModifier = text.match(new RegExp(`(?:numero de vezes igual ao seu modificador de|number of times equal to your) (${ABILITY_WORDS})[^]*?${rest}`));
  if (perModifier) return { max: Math.max(1, modifierOf(ABILITIES[perModifier[1]])), recovery: recoveryOf(perModifier[2]) };
  const once = text.match(new RegExp(`(?:nao pode [^.]{0,60}?novamente ate (?:completar|concluir)|usar esta caracteristica novamente apos completar|(?:can't|cannot|can’t) [^.]{0,40}?again until you finish) ${rest}`))
    || text.match(new RegExp(`usar esta caracteristica novamente gastando [^.]{0,80}?ou apos completar ${rest}`));
  return once ? { max: 1, recovery: recoveryOf(once[1]) } : null;
}

/** Use pool for a class feature with no stored pool. `auto` pools follow later level and ability changes. */
export function autoFeatureUses(data = {}, items = [], modifierOf = () => 0) {
  if (!data.classIdentifier || (Number(data.uses?.max) > 0 && data.uses.auto !== true)) return null;
  const id = classFeatureIdentifier(data);
  if (TRACKED_ELSEWHERE.has(id)) return null;
  const pool = DICE_POOLS[`${data.classIdentifier}:${id}`];
  const profile = pool ? { ...pool, max: pool.max(classLevelOf(items, data.classIdentifier)) } : describedUses(data.description, modifierOf);
  if (!profile?.max) return null;
  const old = data.uses?.auto === true ? data.uses : null;
  const spent = old ? Math.max(0, Number(old.max) - Number(old.value)) : 0;
  return { ...profile, value: Math.max(0, profile.max - spent), auto: true };
}
