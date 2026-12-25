// Class and subclass feature choices (SRD 5.2) shared by the creation wizard
// (every level up to the starting level) and Level Up (the level being gained).
// Each choice is a "slot"; its answer is stored under systemData.classChoices
// by slot id, and on the matching feature item / subclass item when present.
import { resolveClericDivineOrderChoice } from './divine-order.mjs';
import { resolveDruidPrimalOrderChoice } from './druid-primal-order.mjs';
import { resolveWizardScholarChoice, WIZARD_SCHOLAR_SKILLS } from './wizard-scholar.mjs';
import { CLASS_PROFICIENCIES } from './class-proficiencies.mjs';
import { SRD_RARE_LANGUAGES, SRD_STANDARD_LANGUAGES } from './language-mechanics.mjs';
import { SKILL_LABELS } from './config.mjs';
import { classSpellcastingAtLevel, mysticArcanumUseState } from './class-spellcasting.mjs';

const SRD = 'SRD 5.2 (CC-BY-4.0)';
const ALL_SKILLS = Object.keys(SKILL_LABELS);

/** Eldritch Invocations known per Warlock level (Warlock Features table). */
export const INVOCATIONS_BY_LEVEL = Object.freeze([0, 1, 3, 3, 3, 5, 5, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10]);

export const WARLOCK_INVOCATIONS = Object.freeze([
  { identifier: 'agonizing-blast', name: 'Agonizing Blast', level: 2, cantrip: 'damage', summary: 'Add your Charisma modifier to the damage of one damaging Warlock cantrip.' },
  { identifier: 'armor-of-shadows', name: 'Armor of Shadows', level: 1, summary: 'Cast Mage Armor on yourself without expending a spell slot.' },
  { identifier: 'ascendant-step', name: 'Ascendant Step', level: 5, summary: 'Cast Levitate on yourself without expending a spell slot.' },
  { identifier: 'devils-sight', name: "Devil's Sight", level: 2, summary: 'See normally in Dim Light and Darkness, magical or not, within 120 feet.' },
  { identifier: 'devouring-blade', name: 'Devouring Blade', level: 12, requires: 'thirsting-blade', summary: 'Thirsting Blade grants two extra attacks instead of one.' },
  { identifier: 'eldritch-mind', name: 'Eldritch Mind', level: 1, summary: 'Advantage on Constitution saves to maintain Concentration.' },
  { identifier: 'eldritch-smite', name: 'Eldritch Smite', level: 5, requires: 'pact-of-the-blade', summary: 'Expend a Pact Magic slot on a pact weapon hit for extra Force damage and knock Prone.' },
  { identifier: 'eldritch-spear', name: 'Eldritch Spear', level: 2, cantrip: 'damage', summary: 'One damaging Warlock cantrip with range 10+ feet gains 30 feet × Warlock level range.' },
  { identifier: 'fiendish-vigor', name: 'Fiendish Vigor', level: 2, summary: 'Cast False Life on yourself without a slot, taking the maximum Temporary Hit Points.' },
  { identifier: 'gaze-of-two-minds', name: 'Gaze of Two Minds', level: 5, summary: "Bonus Action: perceive through a willing creature's senses." },
  { identifier: 'gift-of-the-depths', name: 'Gift of the Depths', level: 5, summary: 'Breathe underwater and gain a Swim Speed equal to your Speed.' },
  { identifier: 'gift-of-the-protectors', name: 'Gift of the Protectors', level: 9, requires: 'pact-of-the-tome', summary: 'Creatures named in your Book of Shadows drop to 1 Hit Point instead of 0, once per Long Rest.' },
  { identifier: 'investment-of-the-chain-master', name: 'Investment of the Chain Master', level: 5, requires: 'pact-of-the-chain', summary: 'Your familiar gains a flying or swimming speed, Bonus Action commands and better attacks.' },
  { identifier: 'lessons-of-the-first-ones', name: 'Lessons of the First Ones', level: 2, manual: true, summary: 'Gain one Origin feat of your choice (add the feat to the sheet).' },
  { identifier: 'lifedrinker', name: 'Lifedrinker', level: 9, requires: 'pact-of-the-blade', summary: 'Pact weapon hits deal extra 1d6 Necrotic, Psychic or Radiant damage and can heal you.' },
  { identifier: 'mask-of-many-faces', name: 'Mask of Many Faces', level: 2, summary: 'Cast Disguise Self without expending a spell slot.' },
  { identifier: 'master-of-myriad-forms', name: 'Master of Myriad Forms', level: 5, summary: 'Cast Alter Self without expending a spell slot.' },
  { identifier: 'misty-visions', name: 'Misty Visions', level: 2, summary: 'Cast Silent Image without expending a spell slot.' },
  { identifier: 'one-with-shadows', name: 'One with Shadows', level: 5, summary: 'In Dim Light or Darkness, cast Invisibility on yourself without a slot.' },
  { identifier: 'otherworldly-leap', name: 'Otherworldly Leap', level: 2, summary: 'Cast Jump on yourself without expending a spell slot.' },
  { identifier: 'pact-of-the-blade', name: 'Pact of the Blade', level: 1, summary: 'Conjure or bond with a melee pact weapon; use Charisma for its attacks and damage.' },
  { identifier: 'pact-of-the-chain', name: 'Pact of the Chain', level: 1, summary: 'Learn Find Familiar and gain the pact familiar options and reaction attack.' },
  { identifier: 'pact-of-the-tome', name: 'Pact of the Tome', level: 1, summary: 'Conjure a Book of Shadows with three cantrips and two level-1 Ritual spells.' },
  { identifier: 'repelling-blast', name: 'Repelling Blast', level: 2, cantrip: 'attack', summary: 'One Warlock attack cantrip can push a Large or smaller target 10 feet.' },
  { identifier: 'thirsting-blade', name: 'Thirsting Blade', level: 5, requires: 'pact-of-the-blade', summary: 'Extra Attack with your pact weapon.' },
  { identifier: 'visions-of-distant-realms', name: 'Visions of Distant Realms', level: 9, summary: 'Cast Arcane Eye without expending a spell slot.' },
  { identifier: 'whispers-of-the-grave', name: 'Whispers of the Grave', level: 7, summary: 'Cast Speak with Dead without expending a spell slot.' },
  { identifier: 'witch-sight', name: 'Witch Sight', level: 15, summary: 'Truesight with a range of 30 feet.' },
]);

export const METAMAGIC_OPTIONS = Object.freeze([
  { identifier: 'careful-spell', name: 'Careful Spell', summary: '1 SP: chosen creatures automatically succeed on the spell\'s save and take no damage on a success.' },
  { identifier: 'distant-spell', name: 'Distant Spell', summary: '1 SP: double a spell\'s range, or make a Touch spell reach 30 feet.' },
  { identifier: 'empowered-spell', name: 'Empowered Spell', summary: '1 SP: reroll damage dice up to your Charisma modifier.' },
  { identifier: 'extended-spell', name: 'Extended Spell', summary: '1 SP: double a duration of 1 minute or longer (max 24 hours).' },
  { identifier: 'heightened-spell', name: 'Heightened Spell', summary: '2 SP: one target has Disadvantage on its save against the spell.' },
  { identifier: 'quickened-spell', name: 'Quickened Spell', summary: '2 SP: an action casting time becomes a Bonus Action.' },
  { identifier: 'seeking-spell', name: 'Seeking Spell', summary: '1 SP: reroll a missed spell attack roll.' },
  { identifier: 'subtle-spell', name: 'Subtle Spell', summary: '1 SP: cast without Verbal, Somatic or non-costly Material components.' },
  { identifier: 'transmuted-spell', name: 'Transmuted Spell', summary: '1 SP: swap Acid, Cold, Fire, Lightning, Poison or Thunder for another of them.' },
  { identifier: 'twinned-spell', name: 'Twinned Spell', summary: '1 SP: increase the spell\'s effective level by 1 to target one more creature.' },
]);

/** Beast Shapes table (Druid 2/4/8): known forms, maximum CR, Fly Speed allowed. */
export function wildShapeLimits(level) {
  if (level >= 8) return { known: 8, maxCr: 1, fly: true };
  if (level >= 4) return { known: 6, maxCr: 0.5, fly: false };
  if (level >= 2) return { known: 4, maxCr: 0.25, fly: false };
  return { known: 0, maxCr: 0, fly: false };
}
const crValue = (cr) => { const [a, b] = String(cr ?? '').split('/').map(Number); return b ? a / b : Number(a); };
const beastName = (name) => String(name || '').replace(/\s*\(Creature\)$/i, '');

const metamagicKnown = (level) => (level >= 17 ? 6 : level >= 10 ? 4 : level >= 2 ? 2 : 0);

/** Fixed-option choices: value → [label, hint]. */
export const OPTION_CHOICES = Object.freeze({
  'blessed-strikes': { 'divine-strike': ['Divine Strike', 'Once per turn on a weapon hit, extra 1d8 Necrotic or Radiant damage.'],
    'potent-spellcasting': ['Potent Spellcasting', 'Add your Wisdom modifier to the damage of Cleric cantrips.'] },
  'elemental-fury': { 'potent-spellcasting': ['Potent Spellcasting', 'Add your Wisdom modifier to the damage of Druid cantrips.'],
    'primal-strike': ['Primal Strike', 'Once per turn on a weapon or Wild Shape hit, extra 1d8 Cold, Fire, Lightning or Thunder damage.'] },
  'hunters-prey': { 'colossus-slayer': ['Colossus Slayer', 'Once per turn, extra 1d8 weapon damage to a target missing Hit Points.'],
    'horde-breaker': ['Horde Breaker', 'Once per turn, attack another creature within 5 feet of the original target.'] },
  'defensive-tactics': { 'escape-the-horde': ['Escape the Horde', 'Opportunity Attacks have Disadvantage against you.'],
    'multiattack-defense': ['Multiattack Defense', 'A creature that hits you has Disadvantage on its other attacks against you this turn.'] },
  'elemental-affinity': { acid: ['Acid', ''], cold: ['Cold', ''], fire: ['Fire', ''], lightning: ['Lightning', ''], poison: ['Poison', ''] },
  'land-type': { arid: ['Arid', ''], polar: ['Polar', ''], temperate: ['Temperate', ''], tropical: ['Tropical', ''] },
});

/**
 * Every choice slot. `subclass` is matched against the subclass name; counts for
 * invocations/metamagic grow with level and are computed in classChoiceSlots.
 */
const SLOT_DEFINITIONS = Object.freeze([
  { id: 'fighter-fighting-style', classId: 'fighter', level: 1, kind: 'fighting-style', feature: 'fighting-style' },
  { id: 'cleric-divine-order', classId: 'cleric', level: 1, kind: 'divine-order', feature: 'divine-order' },
  { id: 'druid-primal-order', classId: 'druid', level: 1, kind: 'primal-order', feature: 'primal-order' },
  { id: 'rogue-expertise-1', classId: 'rogue', level: 1, kind: 'expertise', count: 2, feature: 'expertise' },
  { id: 'rogue-expertise-6', classId: 'rogue', level: 6, kind: 'expertise', count: 2, feature: 'expertise' },
  { id: 'warlock-invocations', classId: 'warlock', level: 1, kind: 'invocations', feature: 'eldritch-invocations' },
  { id: 'wizard-scholar', classId: 'wizard', level: 2, kind: 'scholar', feature: 'scholar' },
  { id: 'barbarian-primal-knowledge', classId: 'barbarian', level: 3, kind: 'skills', count: 1, skillList: 'barbarian', feature: 'primal-knowledge' },
  { id: 'paladin-fighting-style', classId: 'paladin', level: 2, kind: 'fighting-style', warrior: 'cleric', feature: 'fighting-style' },
  { id: 'ranger-fighting-style', classId: 'ranger', level: 2, kind: 'fighting-style', warrior: 'druid', feature: 'fighting-style' },
  { id: 'ranger-deft-explorer-expertise', classId: 'ranger', level: 2, kind: 'expertise', count: 1, feature: 'deft-explorer' },
  { id: 'ranger-deft-explorer-languages', classId: 'ranger', level: 2, kind: 'languages', count: 2, feature: 'deft-explorer' },
  { id: 'ranger-expertise-9', classId: 'ranger', level: 9, kind: 'expertise', count: 2, feature: 'ranger-expertise' },
  { id: 'cleric-blessed-strikes', classId: 'cleric', level: 7, kind: 'option', option: 'blessed-strikes', feature: 'blessed-strikes' },
  { id: 'druid-elemental-fury', classId: 'druid', level: 7, kind: 'option', option: 'elemental-fury', feature: 'elemental-fury' },
  { id: 'sorcerer-metamagic', classId: 'sorcerer', level: 2, kind: 'metamagic', feature: 'metamagic' },
  { id: 'druid-wild-shape-forms', classId: 'druid', level: 2, kind: 'beast-forms', feature: 'wild-shape' },
  { id: 'lore-magical-discoveries', classId: 'bard', subclass: 'college of lore', level: 6, kind: 'spells', count: 2,
    lists: ['cleric', 'druid', 'wizard'], spellLevel: 'castable', flag: 'magicalDiscovery', alwaysPrepared: true },
  ...[[11, 6], [13, 7], [15, 8], [17, 9]].map(([level, circle]) => ({ id: `warlock-mystic-arcanum-${circle}`, classId: 'warlock',
    level, kind: 'spells', count: 1, lists: ['warlock'], spellLevel: circle, arcanum: circle })),
  { id: 'champion-additional-fighting-style', classId: 'fighter', subclass: 'champion', level: 7, kind: 'fighting-style' },
  { id: 'hunter-hunters-prey', classId: 'ranger', subclass: 'hunter', level: 3, kind: 'option', option: 'hunters-prey' },
  { id: 'hunter-defensive-tactics', classId: 'ranger', subclass: 'hunter', level: 7, kind: 'option', option: 'defensive-tactics' },
  { id: 'draconic-elemental-affinity', classId: 'sorcerer', subclass: 'draconic sorcery', level: 6, kind: 'option', option: 'elemental-affinity' },
  { id: 'lore-bonus-proficiencies', classId: 'bard', subclass: 'college of lore', level: 3, kind: 'skills', count: 3, skillList: 'all' },
  { id: 'land-circle-type', classId: 'druid', subclass: 'circle of the land', level: 3, kind: 'option', option: 'land-type' },
]);

/**
 * Slots gained after class level `fromLevel` up to `toLevel` (creation: 0 → start
 * level; Level Up: n-1 → n). Growing pools (invocations, metamagic) count only the new picks.
 */
export function classChoiceSlots(classIdentifier, fromLevel, toLevel, subclassName = '') {
  const from = Number(fromLevel) || 0;
  const to = Number(toLevel) || 0;
  const subclass = String(subclassName || '').trim().toLocaleLowerCase();
  const slots = [];
  for (const def of SLOT_DEFINITIONS) {
    if (def.classId !== classIdentifier) continue;
    if (def.subclass && def.subclass !== subclass) continue;
    if (def.kind === 'invocations') {
      const count = INVOCATIONS_BY_LEVEL[Math.min(20, to)] - INVOCATIONS_BY_LEVEL[Math.min(20, from)];
      if (count > 0) slots.push({ ...def, count });
    } else if (def.kind === 'beast-forms') {
      const count = wildShapeLimits(to).known - wildShapeLimits(from).known;
      if (count > 0) slots.push({ ...def, count });
    } else if (def.kind === 'metamagic') {
      const count = metamagicKnown(to) - metamagicKnown(from);
      if (count > 0) slots.push({ ...def, count });
    } else if (def.level > from && def.level <= to) {
      slots.push({ ...def, count: def.count || 1 });
    }
  }
  return slots;
}

/** Slots opened by other picks: Pact of the Tome (3 cantrips + 2 level-1 rituals) and Lessons of the First Ones. */
export function expandClassChoiceSlots(slots, selection = {}) {
  const invocationPicks = slots.filter((slot) => slot.kind === 'invocations').flatMap((slot) => selection[slot.id]?.values || []);
  const extra = [];
  if (invocationPicks.includes('pact-of-the-tome')) {
    extra.push({ id: 'warlock-tome-cantrips', classId: 'warlock', kind: 'spells', count: 3, lists: null, spellLevel: 0, flag: 'bookOfShadows', alwaysPrepared: true },
      { id: 'warlock-tome-rituals', classId: 'warlock', kind: 'spells', count: 2, lists: null, spellLevel: 1, ritual: true, flag: 'bookOfShadows', alwaysPrepared: true });
  }
  if (invocationPicks.includes('lessons-of-the-first-ones')) extra.push({ id: 'warlock-lessons-origin-feat', classId: 'warlock', kind: 'origin-feat', count: 1 });
  return [...slots.filter((slot) => !extra.some((added) => added.id === slot.id)), ...extra];
}

export function isFightingStyleFeat(entry) {
  const data = entry?.data || {};
  const description = String(data.description || '');
  return data.source === SRD
    && /Category:\s*Fighting Style Feat/i.test(description)
    && /Prerequisite:\s*Fighting Style Feature/i.test(description);
}

const asList = (value) => (Array.isArray(value) ? value.filter(Boolean) : value ? [value] : []);
/** Selection per slot is `{ values: [], cantrips: [] }`. */
const valuesOf = (entry) => asList(entry?.values);
const cantripOf = (classId) => (entry) => Number(entry?.data?.spellLevel) === 0 && entry.data?.classes?.includes(classId);
const dealsDamage = (entry) => !!entry?.data?.damage?.formula;
const usesAttackRoll = (entry) => /spell attack|ataque mágico/i.test(String(entry?.data?.description || ''));

/** Skills that can still gain Expertise: proficient, not already doubled, not picked by another slot. */
function expertiseCandidates(ctx, takenElsewhere) {
  return ctx.proficientSkills.filter((key) => !ctx.expertiseSkills.includes(key) && !takenElsewhere.includes(key));
}

/** Options the UI can offer for one slot, given the actor context and the other slots' picks. */
export function classChoiceOptions(slot, ctx, selection = {}) {
  const others = (kind) => Object.entries(selection).filter(([id]) => id !== slot.id && ctx.slotKinds?.[id] === kind)
    .flatMap(([, value]) => valuesOf(value));
  if (slot.kind === 'fighting-style') {
    const takenStyles = [...(ctx.ownedFightingStyles || []), ...others('fighting-style')];
    const feats = (ctx.fightingStyleEntries || []).filter((entry) => isFightingStyleFeat(entry) && !takenStyles.includes(entry.data.identifier))
      .map((entry) => ({ value: entry.data.identifier, label: entry.name, imgUrl: entry.imgUrl,
        hint: String(entry.data.description || '').split(/\n\s*\n/).slice(1).join(' ').trim() }));
    if (slot.warrior === 'cleric') feats.push({ value: 'blessed-warrior', label: 'Blessed Warrior', hint: 'Learn two Cleric cantrips; they count as Paladin spells (Charisma).' });
    if (slot.warrior === 'druid') feats.push({ value: 'druidic-warrior', label: 'Druidic Warrior', hint: 'Learn two Druid cantrips; they count as Ranger spells (Wisdom).' });
    return feats;
  }
  if (slot.kind === 'divine-order') return Object.entries({ protector: ['Protector', 'Martial weapons and Heavy armor training.'],
    thaumaturge: ['Thaumaturge', 'One extra Cleric cantrip; Wisdom bonus to Arcana and Religion checks.'] })
    .map(([value, [label, hint]]) => ({ value, label, hint }));
  if (slot.kind === 'primal-order') return Object.entries({ magician: ['Magician', 'One extra Druid cantrip; Wisdom bonus to Arcana and Nature checks.'],
    warden: ['Warden', 'Martial weapons and Medium armor training.'] })
    .map(([value, [label, hint]]) => ({ value, label, hint }));
  if (slot.kind === 'expertise') return expertiseCandidates(ctx, [...others('expertise'), ...others('scholar')]).map((value) => ({ value, skill: true }));
  if (slot.kind === 'scholar') {
    const proficient = WIZARD_SCHOLAR_SKILLS.filter((key) => ctx.proficientSkills.includes(key) && !ctx.expertiseSkills.includes(key)
      && !others('expertise').includes(key));
    return (proficient.length ? proficient : WIZARD_SCHOLAR_SKILLS.filter((key) => !ctx.expertiseSkills.includes(key)))
      .map((value) => ({ value, skill: true, fallback: !proficient.length }));
  }
  if (slot.kind === 'skills') {
    const pool = slot.skillList === 'barbarian' ? CLASS_PROFICIENCIES.barbarian.skills : ALL_SKILLS;
    return pool.filter((key) => !ctx.proficientSkills.includes(key) && !others('skills').includes(key)).map((value) => ({ value, skill: true }));
  }
  if (slot.kind === 'languages') {
    return [...SRD_STANDARD_LANGUAGES, ...SRD_RARE_LANGUAGES]
      .filter((name) => !(ctx.knownLanguages || []).includes(name)).map((value) => ({ value, label: value }));
  }
  if (slot.kind === 'beast-forms') {
    const limits = wildShapeLimits(Number(ctx.classLevel) || 0);
    const owned = ctx.ownedBeastForms || [];
    return (ctx.beastEntries || []).filter((entry) => String(entry.data?.details?.creatureType || '').toLowerCase() === 'beast'
      && crValue(entry.data?.details?.cr) <= limits.maxCr
      && (limits.fly || !(Number(entry.data?.attributes?.movement?.fly) > 0))
      && !owned.includes(beastName(entry.name)))
      .map((entry) => ({ value: beastName(entry.name), label: beastName(entry.name), imgUrl: entry.imgUrl,
        hint: `CR ${entry.data?.details?.cr}` }));
  }
  if (slot.kind === 'spells') {
    const maxLevel = slot.spellLevel === 'castable'
      ? classSpellcastingAtLevel(slot.classId, Number(ctx.classLevel) || 1)?.maximumSpellLevel || 0 : slot.spellLevel;
    const owned = (ctx.ownedSpellNames || []).map((name) => name.toLowerCase());
    const takenElsewhere = Object.entries(selection).filter(([id]) => id !== slot.id).flatMap(([, value]) => valuesOf(value));
    return (ctx.spellEntries || []).filter((entry) => {
      const level = Number(entry.data?.spellLevel);
      return (slot.spellLevel === 'castable' ? level >= 0 && level <= maxLevel : level === maxLevel)
        && (!slot.lists || slot.lists.some((list) => entry.data?.classes?.includes(list)))
        && (!slot.ritual || entry.data?.ritual === true || entry.data?.ritual === 1)
        && !owned.includes(String(entry.name).toLowerCase()) && !takenElsewhere.includes(entry.id);
    }).map((entry) => ({ value: entry.id, label: entry.name, imgUrl: entry.imgUrl,
      hint: Number(entry.data?.spellLevel) ? `${entry.data.spellLevel}` : '0' }));
  }
  if (slot.kind === 'origin-feat') {
    const owned = ctx.ownedFeatIdentifiers || [];
    return (ctx.originFeatEntries || []).filter((entry) => /Category:\s*Origin Feat/i.test(String(entry.data?.description || ''))
      && (/Repeatable:\s*Yes/i.test(String(entry.data?.description || '')) || !owned.includes(entry.data?.identifier)))
      .map((entry) => ({ value: entry.data.identifier, label: entry.name, imgUrl: entry.imgUrl }));
  }
  if (slot.kind === 'option') return Object.entries(OPTION_CHOICES[slot.option] || {}).map(([value, [label, hint]]) => ({ value, label, hint }));
  if (slot.kind === 'metamagic') {
    return METAMAGIC_OPTIONS.filter((entry) => !(ctx.ownedMetamagic || []).includes(entry.identifier))
      .map((entry) => ({ value: entry.identifier, label: entry.name, hint: entry.summary }));
  }
  if (slot.kind === 'invocations') {
    const level = Number(ctx.classLevel) || 1;
    const owned = ctx.ownedInvocations || [];
    const picked = valuesOf(selection[slot.id]);
    const have = new Set([...owned, ...picked]);
    const cantrips = ctx.warlockCantrips || [];
    return WARLOCK_INVOCATIONS.filter((entry) => !owned.includes(entry.identifier) && entry.level <= level)
      .map((entry) => {
        const blocked = (entry.requires && !have.has(entry.requires))
          || (entry.cantrip === 'damage' && !cantrips.some(dealsDamage))
          || (entry.cantrip === 'attack' && !cantrips.some((spell) => dealsDamage(spell) && usesAttackRoll(spell)));
        return { value: entry.identifier, label: entry.name, hint: entry.summary, blocked: !!blocked, disabled: !!blocked && !picked.includes(entry.identifier),
          requires: entry.requires || entry.cantrip || '' };
      });
  }
  return [];
}

const picks = (selection, slot) => valuesOf(selection[slot.id]);

/**
 * Validate every slot and say what it writes. ctx: { classIdentifier, classLevel,
 * proficientSkills, expertiseSkills, knownLanguages, spellEntries, baseCantripIds,
 * fightingStyleEntries, ownedFightingStyles, ownedInvocations, ownedMetamagic, warlockCantrips }.
 */
export function resolveClassChoices(baseSlots, selection = {}, ctx = {}) {
  const slots = expandClassChoiceSlots(baseSlots, selection);
  const context = { proficientSkills: [], expertiseSkills: [], knownLanguages: [], spellEntries: [], baseCantripIds: [], ...ctx,
    slotKinds: Object.fromEntries(slots.map((slot) => [slot.id, slot.kind])) };
  const result = { valid: true, errors: [], featurePatches: {}, subclassPatches: {}, stored: {}, expertise: [], grantedSkills: [],
    weapons: [], armor: [], languages: [], items: [], summary: [] };
  const fail = (slot, code) => { result.valid = false; result.errors.push({ slot: slot.id, code }); };
  const patch = (slot, data) => {
    if (slot.subclass) { Object.assign(result.subclassPatches, { [slot.id]: data }); return; }
    if (!slot.feature) return;
    const current = result.featurePatches[slot.feature] || {};
    for (const [key, value] of Object.entries(data)) {
      current[key] = Array.isArray(value) && Array.isArray(current[key]) ? [...current[key], ...value] : value;
    }
    result.featurePatches[slot.feature] = current;
  };
  const cantripItem = (entry, classId, flag) => ({ name: entry.name, type: 'spell',
    data: { ...entry.data, sourceClassIdentifier: classId, prepared: false, [flag]: true } });

  for (const slot of slots) {
    const chosen = picks(selection, slot);
    const allowed = classChoiceOptions(slot, context, selection).filter((option) => !option.blocked && !option.disabled).map((option) => option.value);
    const label = (values) => result.summary.push({ slot: slot.id, kind: slot.kind, values });

    if (['expertise', 'skills', 'languages', 'metamagic', 'invocations', 'beast-forms', 'spells', 'origin-feat'].includes(slot.kind)) {
      if (chosen.length !== slot.count || new Set(chosen).size !== chosen.length || !chosen.every((value) => allowed.includes(value))) {
        fail(slot, `${slot.kind}-choice-required`); continue;
      }
      if (slot.kind === 'expertise') { result.expertise.push(...chosen); patch(slot, { selectedExpertiseSkills: chosen }); }
      if (slot.kind === 'skills') { result.grantedSkills.push(...chosen); patch(slot, slot.subclass ? { skills: chosen } : { selectedSkills: chosen }); }
      if (slot.kind === 'languages') { result.languages.push(...chosen); patch(slot, { selectedLanguages: chosen }); }
      if (slot.kind === 'metamagic') patch(slot, { selectedMetamagic: chosen });
      if (slot.kind === 'beast-forms') patch(slot, { knownForms: chosen });
      if (slot.kind === 'spells') {
        for (const id of chosen) {
          const entry = context.spellEntries.find((candidate) => candidate.id === id);
          result.items.push({ name: entry.name, type: 'spell', data: slot.arcanum
            ? { ...entry.data, prepared: false, sourceClassIdentifier: slot.classId, mysticArcanumCircle: slot.arcanum, uses: mysticArcanumUseState() }
            : { ...entry.data, prepared: true, alwaysPrepared: !!slot.alwaysPrepared, sourceClassIdentifier: slot.classId, [slot.flag]: true } });
        }
        if (slot.subclass) patch(slot, { spells: chosen.map((id) => context.spellEntries.find((entry) => entry.id === id).name) });
      }
      if (slot.kind === 'origin-feat') {
        const entry = context.originFeatEntries.find((candidate) => candidate.data?.identifier === chosen[0]);
        result.items.push({ name: entry.name, type: 'feat', data: { ...entry.data, sourceClassIdentifier: 'warlock',
          sourceInvocation: 'lessons-of-the-first-ones', effectAutomation: 'manual' } });
      }
      if (slot.kind === 'invocations') {
        const familiar = context.spellEntries.find((entry) => entry.name === 'Find Familiar');
        if (chosen.includes('pact-of-the-chain') && familiar && !(context.ownedSpellNames || []).includes('Find Familiar')) {
          result.items.push({ name: familiar.name, type: 'spell', data: { ...familiar.data, prepared: true, alwaysPrepared: true,
            sourceClassIdentifier: 'warlock', pactOfTheChain: true } });
        }
        patch(slot, { selectedInvocationIdentifiers: chosen });
        if (!result.featurePatches[slot.feature].selectedInvocationIdentifier) result.featurePatches[slot.feature].selectedInvocationIdentifier = chosen[0];
      }
      result.stored[slot.id] = chosen;
      label(chosen);
      continue;
    }
    const value = chosen[0] || '';
    if (slot.kind === 'scholar') {
      const fallback = classChoiceOptions(slot, context, selection).some((option) => option.fallback);
      const skillState = Object.fromEntries(context.proficientSkills.map((key) => [key, { proficient: true, multiplier: 1 }]));
      const choice = allowed.includes(value) ? resolveWizardScholarChoice(skillState, value, '', { allowFallback: fallback }) : { valid: false };
      if (!choice.valid) { fail(slot, 'scholar-choice-required'); continue; }
      result.expertise.push(choice.skill);
      if (choice.grantedProficiency) result.grantedSkills.push(choice.skill);
      patch(slot, { expertiseSkill: choice.skill });
    } else if (slot.kind === 'divine-order' || slot.kind === 'primal-order') {
      const extra = asList(selection[slot.id]?.cantrips)[0] || '';
      const choice = slot.kind === 'divine-order'
        ? resolveClericDivineOrderChoice(value, value === 'thaumaturge' ? extra : '', context.spellEntries, context.baseCantripIds)
        : resolveDruidPrimalOrderChoice(value, value === 'magician' ? extra : '', context.spellEntries, context.baseCantripIds);
      if (!choice.valid) { fail(slot, `${slot.kind}-choice-required`); continue; }
      patch(slot, { selectedOrder: choice.order, ...(choice.extraCantrip ? { selectedCantripIdentifier: choice.extraCantrip.data.identifier } : {}) });
      if (choice.order === 'protector') { result.weapons.push('martialM', 'martialR'); result.armor.push('heavy'); }
      if (choice.order === 'warden') { result.weapons.push('martialM', 'martialR'); result.armor.push('medium'); }
      if (choice.extraCantrip) result.items.push(cantripItem(choice.extraCantrip, slot.classId,
        slot.kind === 'divine-order' ? 'divineOrderCantrip' : 'primalOrderCantrip'));
    } else if (slot.kind === 'fighting-style') {
      if (!allowed.includes(value)) { fail(slot, 'fighting-style-choice-required'); continue; }
      if (value === 'blessed-warrior' || value === 'druidic-warrior') {
        const listClass = value === 'blessed-warrior' ? 'cleric' : 'druid';
        const ids = asList(selection[slot.id]?.cantrips);
        const entries = ids.map((id) => context.spellEntries.find((entry) => entry.id === id && cantripOf(listClass)(entry))).filter(Boolean);
        if (entries.length !== 2 || new Set(ids).size !== 2) { fail(slot, 'warrior-cantrips-required'); continue; }
        patch(slot, { selectedFightingStyleIdentifier: value, selectedCantripIdentifiers: entries.map((entry) => entry.data.identifier) });
        for (const entry of entries) result.items.push(cantripItem(entry, slot.classId, 'fightingStyleCantrip'));
      } else {
        const entry = context.fightingStyleEntries.find((candidate) => candidate.data?.identifier === value);
        patch(slot, { selectedFightingStyleIdentifier: value });
        result.items.push({ name: entry.name, type: 'feat', data: { ...entry.data, sourceClassIdentifier: slot.classId,
          acquiredAtClassLevel: slot.level, effectAutomation: 'manual' } });
      }
    } else if (slot.kind === 'option') {
      if (!allowed.includes(value)) { fail(slot, 'option-choice-required'); continue; }
      patch(slot, { selectedOption: value });
    }
    result.stored[slot.id] = selection[slot.id];
    label([value]);
  }
  return result;
}

/** Options for the cantrip pickers that some slots need (Thaumaturge, Magician, Blessed/Druidic Warrior). */
export function classChoiceCantrips(slot, value, spellEntries = [], excludeIds = []) {
  const listClass = slot.kind === 'divine-order' && value === 'thaumaturge' ? 'cleric'
    : slot.kind === 'primal-order' && value === 'magician' ? 'druid'
      : value === 'blessed-warrior' ? 'cleric' : value === 'druidic-warrior' ? 'druid' : '';
  if (!listClass) return { count: 0, options: [] };
  const count = value === 'blessed-warrior' || value === 'druidic-warrior' ? 2 : 1;
  return { count, options: spellEntries.filter((entry) => cantripOf(listClass)(entry) && !excludeIds.includes(entry.id)
    && (slot.kind !== 'divine-order' || entry.data?.source === SRD)) };
}

const MULTI_KINDS = ['expertise', 'skills', 'languages', 'metamagic', 'invocations', 'beast-forms', 'spells', 'origin-feat'];

/** Template rows for every slot (both wizards render the same markup). */
export function buildClassChoiceViews(baseSlots, selection, ctx, result, { title = (id) => id, skillLabel = (key) => key } = {}) {
  return expandClassChoiceSlots(baseSlots, selection).map((slot) => {
    const current = selection[slot.id] || { values: [], cantrips: [] };
    const values = current.values || [];
    const multi = MULTI_KINDS.includes(slot.kind);
    const cantripPicker = classChoiceCantrips(slot, values[0], ctx.spellEntries || [],
      slot.kind === 'divine-order' || slot.kind === 'primal-order' ? ctx.baseCantripIds || [] : []);
    return {
      id: slot.id, multi, count: slot.count, chosen: values.length, title: title(slot.id),
      valid: !result.errors.some((error) => error.slot === slot.id),
      options: classChoiceOptions(slot, ctx, selection).map((option) => ({
        ...option,
        label: option.skill ? skillLabel(option.value) : option.label,
        checked: values.includes(option.value),
        disabled: !!option.disabled || (multi && !values.includes(option.value) && values.length >= slot.count),
      })),
      cantrips: Array.from({ length: cantripPicker.count }, (_, index) => {
        const selected = (current.cantrips || [])[index] || '';
        const otherSelected = new Set((current.cantrips || []).filter((id, i) => i !== index && id));
        return {
          index,
          options: cantripPicker.options
            .filter((entry) => entry.id === selected || !otherSelected.has(entry.id))
            .map((entry) => ({ id: entry.id, name: entry.name, selected: selected === entry.id })),
        };
      }),
    };
  });
}

/** Apply a form change to a slot selection; returns true when the change was a class choice. */
export function applyClassChoiceInput(selection, path, target) {
  const cantrip = /^classChoicesCantrip\.([\w-]+)\.(\d+)$/.exec(path);
  if (cantrip) {
    const entry = (selection[cantrip[1]] ||= { values: [], cantrips: [] });
    entry.cantrips[Number(cantrip[2])] = target.value;
    return true;
  }
  if (!path.startsWith('classChoices.')) return false;
  const entry = (selection[path.slice('classChoices.'.length)] ||= { values: [], cantrips: [] });
  if (target.type === 'checkbox') {
    const values = new Set(entry.values);
    if (target.checked) values.add(target.value); else values.delete(target.value);
    entry.values = [...values];
  } else {
    entry.values = [target.value];
    entry.cantrips = [];
  }
  return true;
}

/** What an existing actor already has, for slot options and validation during Level Up. */
export function actorClassChoiceContext(systemData = {}, items = []) {
  const data = (item) => item?.system || item?.data || {};
  const stored = systemData.classChoices || {};
  const feature = (identifier) => items.find((item) => item.type === 'feature' && data(item).identifier === identifier);
  const asArray = (value) => (Array.isArray(value) ? value : value ? [value] : []);
  return {
    proficientSkills: Object.keys(systemData.skills || {}).filter((key) => systemData.skills[key]?.proficient),
    expertiseSkills: Object.keys(systemData.skills || {}).filter((key) => Number(systemData.skills[key]?.multiplier) > 1),
    knownLanguages: [...(systemData.details?.languages?.value || []), ...items.filter((item) => item.type === 'language').map((item) => item.name)],
    ownedFightingStyles: items.filter((item) => item.type === 'feat' && isFightingStyleFeat({ data: data(item) })).map((item) => data(item).identifier),
    ownedInvocations: [...new Set([...asArray(stored['warlock-invocations']),
      ...asArray(data(feature('eldritch-invocations')).selectedInvocationIdentifiers),
      ...asArray(data(feature('eldritch-invocations')).selectedInvocationIdentifier)])],
    ownedMetamagic: [...new Set([...asArray(stored['sorcerer-metamagic']), ...asArray(data(feature('metamagic')).selectedMetamagic)])],
    ownedBeastForms: asArray(data(feature('wild-shape')).knownForms),
    ownedSpellNames: items.filter((item) => item.type === 'spell').map((item) => item.name),
    ownedFeatIdentifiers: items.filter((item) => item.type === 'feat').map((item) => data(item).identifier),
    warlockCantrips: items.filter((item) => item.type === 'spell' && Number(data(item).spellLevel) === 0
      && (data(item).sourceClassIdentifier === 'warlock' || data(item).classes?.includes('warlock'))).map((item) => ({ ...item, data: data(item) })),
  };
}
