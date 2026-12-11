// ══════════════════════════════════════════════════════════════════════════
// SDR5E — scripts/schema.mjs
// Component Version: 0.1.0
//
// Rule in effect (see CLAUDE.md): formulas/numbers here are PROVISIONAL — the
// user is rewriting the rules from the SRD (.planning/SRD-OGL_V5.1.md /
// srd5.2_markdown/). This module only ports the SHAPE of the data
// (systemData shape), not the final values.
// ══════════════════════════════════════════════════════════════════════════

import { SKILL_ABILITIES } from './config.mjs';

// ── Shape helpers (mirror the original VTT legado defineSchema() helpers) ─────

function defaultAbility() {
  return { value: 10, modifier: 0, resilience: 0 };
}

function defaultSkill(ability) {
  return { value: 0, bonus: 0, ability, proficient: false, multiplier: 0 };
}

function defaultSave() {
  return { value: 0, modifier: 0, proficient: false, magic: 0, misc: 0, temp: 0, total: 10 };
}

function defaultNpcSave() {
  return { proficient: false, total: 10 };
}

function defaultSkills() {
  const out = {};
  for (const [key, ability] of Object.entries(SKILL_ABILITIES)) out[key] = defaultSkill(ability);
  return out;
}

function defaultAbilities() {
  return { str: defaultAbility(), dex: defaultAbility(), con: defaultAbility(), int: defaultAbility(), wis: defaultAbility(), cha: defaultAbility() };
}

// Spell slots per level (1-9) — values stay at 0 until class data can compute
// them automatically; directly editable for now (see "provisional rules"
// note at the top of this file).
function defaultSpellSlots() {
  const out = {};
  for (let lvl = 1; lvl <= 9; lvl++) out[lvl] = { value: 0, max: 0 };
  return out;
}

// Dynamic bonuses shared by weapon/armor/feature/item (getBonusesSchema in the original VTT legado system)
function defaultBonuses() {
  return {
    abilities: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
    saves: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0, all: 0 },
    da: 0, baseAC: 0, bonusAC: 0, prof: 0, spellDC: 0, rm: 0,
    attack: { melee: 0, ranged: 0 },
    speed: 0, initiative: 0,
    weaponProficiencies: [], armorProficiencies: [],
    hp: 0, hpFormula: '',
    damage: { all: 0, cantrip: 0, weapon: 0, spell: 0, formula: '', globalAttack: '', globalSave: '' },
    skills: [], skillMultipliers: [], trainedSkill: '',
    crit: { modifiesCrit: false, rangeMultiplier: 1, fixedReduction: 0, multiplierBonus: 0 },
    traits: { di: [], dr: [], dv: [], ci: [] },
    fullOffHandDamage: false, isAdeptWeapon: false,
  };
}

// Generic action schema (getActionSchema in the original VTT legado system) — shared trigger/mutation
// engine for feature/gear (weapon only uses the damage/heal subset, see the 'weapon' case below).
function defaultAction() {
  return {
    mutationType: 'none',
    activation: { value: 0, units: 'inst' },
    delivery: 'none',
    range: { value: 0, units: 'ft' },
    duration: { value: 0, units: 'inst' },
    save: { type: 'none', dcBonus: 0, effect: 'negate' },
    scaling: { formula: '', limit: 0 },
    damage: { formula: '', type: 'fire', isScaling: false, maxDice: 10, fixed: 0, racialScaling: false },
    healing: { formula: '', isHealing: false, allowOverheal: false },
    auraEffect: { enabled: false, key: 'system.attributes.da.bonus', value: '0', mode: 2, label: '' },
    vision: { mode: 'basic', range: 0 },
    light: { dim: 0, bright: 0, color: '#ffffff', alpha: 0.5, animationType: 'none' },
    activationTrigger: 'none',
    flowMutation: { target: 'none', value: '0', resourceId: '', resourceCost: 0 },
  };
}

// Base shared by every item (BaseItemModel in the original VTT legado system)
function defaultBaseItem() {
  return {
    identifier: '',
    actionCost: 'unknown',
    description: '',
    weight: 0,
    quantity: 1,
    rarity: 'common',
    isBindOnEquip: false,
    attunement: 'none', // 'none' | 'required' | 'attuned'
    source: '',
    price: { gp: 0, sp: 0, cp: 0 },
    container: '',
  };
}

// ── getDefaultData by type ───────────────────────────────────────────────

export function getDefaultData(type) {
  switch (type) {
    case 'character':
      return {
        abilities: defaultAbilities(),
        resonance: { axis_flux: 0, genesis_abyss: 0 },
        saves: { str: defaultSave(), dex: defaultSave(), con: defaultSave(), int: defaultSave(), wis: defaultSave(), cha: defaultSave() },
        attributes: {
          hp: { value: 10, max: 10, bonus: 0, temp: 0 },
          da: { value: 10, base: 10, magic: 0, bonus: 0 },
          prof: { value: 2, bonus: 0 },
          dominio: { value: 2 },
          armor: { value: 0, stealthDisadvantage: false, penalty: false, category: 'none', categoryLabel: '', canCastSpells: true, speedPenalty: false },
          // Regra opcional do SRD ("Variant: Encumbrance") — desligada por
          // padrão. `weight`/`capacity`/`tier` são calculados sozinhos em
          // prepEncumbrance() (prepare-data.mjs), nunca editados na mão.
          encumbrance: { enabled: false, weight: 0, capacity: 0, tier: 'none', overCapacity: false },
          initiative: { value: 0, total: 0 },
          movement: { walk: 0, fly: 0, swim: 0, climb: 0, burrow: 0, hover: false },
          senses: { darkvision: 0, blindsight: 0, tremorsense: 0, truesight: 0 },
          meleeBonus: 0, rangedBonus: 0, rm: 0,
          featureDamageBonus: 0, featureDamageFormula: '',
          featureAttackMelee: 0, featureAttackRanged: 0,
          globalAttack: '', globalSave: '',
          strain: 0,
          luck: { value: 0, max: 5 },
          spellcasting: { ability: 'int', dc: 0, attackBonus: 0 },
        },
        bonuses: { damage: { cantrip: '', weapon: '', spell: '', all: '' } },
        resources: {
          shortRestsDone: 0,
          health: { value: 10, max: 10, bonus: 0, temp: 0 },
          hitDice: { value: 1, max: 1, die: 'd8', pools: {}, needsReview: false },
          spellSlots: defaultSpellSlots(),
          pactMagic: { value: 0, max: 0, spellLevel: 0, needsReview: false },
          spellSlotTurnSpent: null,
          racial: { value: 0, max: 0, reset: 'short' },
          primary: { value: 0, max: 0, label: 'Resource', reset: 'long' },
          deathSaves: { successes: 0, failures: 0 },
          deathState: 'alive', // alive | stable | dead; GM may override manually
          unconsciousConditionTokenIds: [], // token markers added automatically from 0 HP; manual markers stay unowned
          exhaustion: 0,
          inspiration: false,
          concentrating: false,
          // Item id of the spell currently being concentrated on, '' when
          // not concentrating. Lets rollConcentrationSave() find and remove
          // the right temporary effect on a failed save (see roll-engine.mjs).
          concentratingOn: '',
          concentrationId: '',
          concentrationSaveAttemptId: '',
          concentrationSaveAttemptIds: [],
        },
        traits: { di: [], dr: [], dv: [], ci: [] },
        proficiencies: { weapons: [], armor: [], tools: [] },
        skills: defaultSkills(),
        equipmentSlots: {
          head: '', neck: '', torso: '', shoulders: '', cloak: '', arms: '', hands: '', waist: '', feet: '',
          mainHand: '', offHand: '', ring1: '', ring2: '', ring3: '', ring4: '', trinket1: '', trinket2: '',
        },
        details: {
          biography: '',
          inventoryArt: 'icons/svg/mystery-man.svg',
          background: '', player: '',
          level: 1,
          age: '', height: '', weight: '', gender: '', hair: '', eyes: '', skin: '', deity: '',
          alignment: '',
          proficiencyBonus: 2,
          skillPointsRemaining: 0,
          senses: { value: [], custom: '' },
          xp: { value: 0, max: 300 },
          pp: { value: 0 }, gp: { value: 0 }, ep: { value: 0 }, sp: { value: 0 }, cp: { value: 0 },
          // Roleplay hooks (Ideals/Bonds/Flaws/Personality/Appearance) — plain text
          // for now, matching the reference's textarea-per-field pattern.
          personalityTraits: '', ideals: '', bonds: '', flaws: '', appearance: '',
        },
      };

    case 'npc':
      return {
        abilities: defaultAbilities(),
        saves: { str: defaultNpcSave(), dex: defaultNpcSave(), con: defaultNpcSave(), int: defaultNpcSave(), wis: defaultNpcSave(), cha: defaultNpcSave() },
        attributes: {
          hp: { value: 10, max: 10, bonus: 0, temp: 0 },
          da: { value: 10, base: null, magic: 0, bonus: 0 },
          prof: { value: 2 },
          initiative: { value: 0, bonus: 0, total: 0 },
          movement: { walk: 9, fly: 0, swim: 0, climb: 0, burrow: 0, hover: false },
          senses: { darkvision: 0, blindsight: 0, tremorsense: 0, truesight: 0 },
        },
        resources: {
          health: { value: 10, max: 10, bonus: 0, temp: 0 },
          deathSaves: { successes: 0, failures: 0 },
          deathState: 'alive',
          unconsciousConditionTokenIds: [],
        },
        skills: defaultSkills(),
        details: {
          cr: 1,
          creatureType: '',
          useCharacterDeathSaves: false,
          xp: { value: 0, label: '0 XP' },
          alignment: '', size: 'med', biography: '',
          legendaryActions: 0, legendaryResistances: 0,
          senses: { value: [], custom: '' },
          traits: { di: [], dr: [], dv: [], ci: [] },
          languages: { value: [], custom: '' },
        },
        currency: { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 },
        merchant: { enabled: false, buyRate: 100, sellRate: 50 },
      };

    case 'group':
      return {
        members: [],
        description: '',
        currency: { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 },
      };

    case 'vehicle':
      return {
        vehicleType: 'water',
        attributes: {
          ac: 10,
          damageThreshold: 0,
          movement: { walk: 0, fly: 0, swim: 0, climb: 0, burrow: 0, hover: false },
          travelSpeed: 0,
        },
        resources: { health: { value: 10, max: 10, bonus: 0, temp: 0 } },
        traits: { di: ['poison', 'psychic'], dr: [], dv: [], ci: [] },
        crew: { max: 0, members: [] },
        passengers: { max: 0, members: [] },
        cargo: { value: 0, max: 0 },
        description: '',
      };

    case 'encounter':
      return {
        members: [],
        description: '',
      };

    case 'weapon':
      return {
        ...defaultBaseItem(),
        weaponType: 'simpleM', rangeType: 'melee', weaponGroup: 'blades', handlingType: 'oneHanded',
        attackBonus: 0,
        damage: { formula: '1d6', type: 'slashing' },
        properties: [],
        equipped: false,
        iterative: [],
        primarySlot: 'mainHand',
        magical: false,
        charges: { value: 0, max: 0 },
        magicDamage: { formula: '', type: 'magic' },
        healing: { formula: '', isHealing: false },
        bonuses: defaultBonuses(),
      };

    case 'armor':
      return {
        ...defaultBaseItem(),
        armorType: 'light',
        acValue: 0,
        dexMax: null,
        strengthReq: 0,
        stealthDisadvantage: false,
        isMetal: false,
        equipped: false,
        primarySlot: 'torso',
        bonuses: defaultBonuses(),
      };

    case 'feature':
      return {
        ...defaultBaseItem(),
        // Real dnd5e groups the Features tab into named sections
        // ("Wizard Features", "Background Features") — there's no
        // structural link to class/background here (that would need real
        // class content this ruleset doesn't have yet), so this is a
        // free-text label the GM sets by hand; features left blank land in
        // a generic "Features" group rather than disappearing.
        source: '',
        featureType: 'general',
        featType: 'none',
        requirements: {
          abilityLogic: 'and', class: '', classMapping: [],
          minAbilities: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
          prerequisiteFeature: '', text: '',
        },
        ...defaultAction(),
        tier: 1,
        grantedSkills: 0,
        bonuses: defaultBonuses(),
        meta: { isMetamagic: false, slotModifier: 0, effectTag: '' },
        actions: { costOverride: '' },
        flags: { isTWF: false, isImprovedTWF: false, isGreaterTWF: false, isFinesse: false },
        // recovery: 'none' | 'sr' | 'lr' — checked by _takeRest (character-sheet.mjs).
        // recharge: 0 = no recharge, 1-6 = recharges at start of the holder's
        // turn on a 1d6 >= this (monster "Recharge 5-6" abilities). Checked
        // by consumeUse()/rollRecharge() in roll-engine.mjs.
        uses: { value: 0, max: '0', recovery: 'none', amount: 0, type: 'none', recharge: 0 },
        // Generic class-resource cost — ported from the original system's
        // "Route D: Flow Modifiers (Agnostic Pools)" (codex-api.mjs:651),
        // real working code there. Spends from `resources.primary` on the
        // actor (Rage/Ki/Sorcery Points/Lay on Hands — whatever the sheet's
        // one class-resource slot is currently labeled as), instead of a
        // separate named pool per class. 0 = doesn't spend anything.
        resourceCost: 0,
        onKillEffect: {
          enabled: false, healFormula: '', resource: 'hp', perSpellLevel: false,
          perSpellLevelMultiplier: 1, restrictions: '', oncePerTurn: true,
        },
      };

    case 'item':
      return {
        ...defaultBaseItem(),
        category: 'gear',
        primarySlot: '',
        equipped: false,
        ...defaultAction(),
        quantity: 1,
        charges: { value: 0, max: 0 },
        // Same shape/semantics as `feature.uses` below — limited uses that
        // consumeUse()/rollRecharge() (roll-engine.mjs) check and decrement.
        // recovery: 'none' | 'sr' | 'lr' (matches feature.uses.recovery, and
        // _takeRest's short/long reset branches). recharge: 0 = no recharge,
        // 1-6 = recharges at the start of the holder's turn on a 1d6 >= this.
        uses: { value: 0, max: 0, recovery: 'none', recharge: 0 },
        consumable: false,
        magical: false,
        identified: true,
        bonus: 0,
        spellLevel: 0,
        useEffect: '',
        bonuses: defaultBonuses(),
      };

    case 'language':
      return {
        ...defaultBaseItem(),
        primarySlot: '',
        script: '',
      };

    case 'consumable':
      return {
        ...defaultBaseItem(),
        // 'potion' | 'scroll' | 'ammo' | 'poison' | 'food' | 'other'
        consumableType: 'potion',
        uses: { value: 1, max: 1, recovery: 'none', recharge: 0 },
        destroyOnEmpty: true,
        healing: { formula: '' },
        damage: { formula: '', type: '' },
        spell: { name: '', level: 0 },
        bonuses: defaultBonuses(),
      };

    case 'tool':
      return {
        ...defaultBaseItem(),
        // 'artisan' | 'gaming' | 'musical' | 'kit' | 'other'
        toolType: 'artisan',
        ability: 'dex',
        bonus: 0,
      };

    case 'loot':
      return {
        ...defaultBaseItem(),
        // 'gem' | 'art' | 'tradegood' | 'junk' | 'other'
        lootType: 'gem',
      };

    case 'container':
      return {
        ...defaultBaseItem(),
        capacity: { type: 'weight', value: 0 },
        weightlessContents: false,
      };

    // Race/Class/Background — items embedded on the actor (real dnd5e pattern:
    // see templates/actors/parts/actor-classes.hbs from the abandoned port,
    // which reads `actor.itemTypes.class` instead of a loose field). Ready-made
    // content (packs) comes later — this is only the mechanism to attach one
    // of these to an actor.
    case 'race':
      return {
        ...defaultBaseItem(),
        creatureType: 'humanoid',
        size: 'med',
        movement: { walk: 9, fly: 0, swim: 0, climb: 0, burrow: 0, hover: false },
        senses: { darkvision: 0, blindsight: 0, tremorsense: 0, truesight: 0 },
      };

    case 'class':
      return {
        ...defaultBaseItem(),
        hitDie: 'd8',
        levels: 1,
        subclassName: '',
        // 'none' | 'full' | 'half' | 'pact' — usado por prepSpellSlots()
        // em prepare-data.mjs pra calcular resources.spellSlots automaticamente.
        casterType: 'none',
        // 'none' | 'bard' | 'sorcerer' | 'warlock' | 'ranger' — só pras 4
        // classes SRD que "conhecem" magia (sem preparação diária). Separado
        // de `casterType` porque uma classe 'full'/'half' tanto pode ser
        // "prepara" (Wizard/Paladin) quanto "conhece" (Bard-Sorcerer/Ranger).
        knownCasterType: 'none',
        // 'none' | uma das 12 classes SRD — identidade fixa da classe, usada
        // só pra checar pré-requisito de multiclasse (MULTICLASS_PREREQS em
        // config.mjs). Separado de casterType/knownCasterType de propósito.
        classIdentifier: 'none',
      };

    case 'background':
      return {
        ...defaultBaseItem(),
      };

    case 'subclass':
      return {
        ...defaultBaseItem(),
        classIdentifier: '',
      };

    case 'feat':
      return {
        ...defaultBaseItem(),
        requiresLevel: 1,
      };

    // Only the item exists for now — no spell slots/preparation/casting DC
    // (that's a separate step, spellcasting touches more than the item schema).
    case 'spell':
      return {
        ...defaultBaseItem(),
        spellLevel: 0,
        school: '',
        castingTime: '1 action',
        range: '',
        components: { v: false, s: false, m: false, material: '' },
        duration: 'Instantaneous',
        // Numeric duration in COMBAT ROUNDS, separate from the free-text
        // `duration` above (kept as flavor text — "1 minute", "Until
        // dispelled" — too irregular to parse reliably). 0 = no mechanical
        // temporary effect on cast (most spells: damage/save/utility only).
        // Only spells with both `concentration` and `durationRounds` > 0
        // apply a temporary effect via applyTemporaryEffect() in castSpell().
        durationRounds: 0,
        concentration: false,
        ritual: false,
        prepared: false,
        alwaysPrepared: false,
        sourceClassIdentifier: '',
        subclassSpellGrantId: '',
        // Mystic Arcanum is a Warlock spell granted independently of Pact
        // Magic slots and usable once per Long Rest.
        mysticArcanumCircle: 0,
        uses: { value: 0, max: 0, recovery: 'none', recharge: 0 },
        // Which classes' spell lists this spell belongs to — array of
        // classIdentifier values (see CLASS_IDENTIFIER_LABELS, config.mjs).
        // Empty by default; populated from the real SRD 5.1 class spell
        // lists for the bundled compendium (see packs/spells-*.json).
        classes: [],
        // scaling: extra dice per slot level above `fromLevel` (SRD "Using a Higher-Level
        // Spell Slot"); scalingByCharacterLevel: cantrip tiers [{ level, formula }] (SRD
        // "Cantrip Upgrade"). Both optional; see resolveSpellDamageFormula in roll-engine.mjs.
        // triggered: separate damage entries rolled by their own chat-card button (e.g. Wall of Ice
        // passage damage), each { label, formula, type, scaling, addSpellcastingModifier? }.
        damage: { formula: '', type: '', scaling: null, scalingByCharacterLevel: [], triggered: [] },
        // Mechanical effect this spell grants for `durationRounds` (e.g.
        // Shield of Faith's +2 AC) — same shape as weapon/armor `bonuses`,
        // flattened by effects.mjs's existing bonusesToChanges(). Zero
        // values (the default) produce no changes, so this is a no-op for
        // every spell until a GM fills it in.
        bonuses: defaultBonuses(),
      };

    default:
      return {};
  }
}
