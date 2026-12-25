import { ptSpellAttack, ptSpellSave } from './spell-text-ptbr.mjs';

export const SPELL_HEALING_PRESETS = Object.freeze({
  'Cure Wounds': { formula: '2d8', scaling: { perLevel: '2d8', fromLevel: 1 }, addAbility: true },
  'Healing Word': { formula: '2d4', scaling: { perLevel: '2d4', fromLevel: 1 }, addAbility: true },
  'Mass Cure Wounds': { formula: '5d8', scaling: { perLevel: '1d8', fromLevel: 5 }, addAbility: true },
  'Mass Healing Word': { formula: '2d4', scaling: { perLevel: '1d4', fromLevel: 3 }, addAbility: true },
  'Prayer of Healing': { formula: '2d8', scaling: { perLevel: '1d8', fromLevel: 2 } },
  'Heal': { fixed: 70, scalingFixed: 10, fromLevel: 6 },
  'Power Word Heal': { fixed: 700 },
});

/** Healing dice stated by an English spell text ("regains 4d8 + 15 Hit Points"); no dice, no formula. */
function healingFromEnglishText(description) {
  const text = String(description || '').replace(/<[^>]+>/g, ' ');
  const dice = text.match(/regains? (?:Hit Points equal to )?(\d+d\d+(?: \+ \d+)?)( plus your spellcasting ability modifier)?/i);
  if (!dice) return null;
  const up = text.match(/healing[^.]*? increases? by (\d+d\d+) for each spell slot level above (\d)/i);
  return { formula: dice[1], addAbility: !!dice[2], ...(up ? { scaling: { perLevel: up[1], fromLevel: Number(up[2]) } } : {}) };
}

export function resolveSpellHealingFormula(idata = {}, { slotLevel = 1, abilityMod = 0 } = {}) {
  const name = idata.name || '';
  const preset = SPELL_HEALING_PRESETS[name] || (idata.identifier ? SPELL_HEALING_PRESETS[idata.identifier] : null) || idata.ptHealing || healingFromEnglishText(idata.description);
  if (idata.healing?.formula) {
    let f = idata.healing.formula;
    if (idata.healing.scaling && slotLevel > (idata.healing.scaling.fromLevel ?? 1)) {
      const extra = slotLevel - (idata.healing.scaling.fromLevel ?? 1);
      f = `${f} + ${extra} * (${idata.healing.scaling.perLevel})`;
    }
    return f;
  }
  if (!preset) return null;
  if (preset.fixed) {
    const extra = preset.scalingFixed ? Math.max(0, slotLevel - preset.fromLevel) * preset.scalingFixed : 0;
    return String(preset.fixed + extra);
  }
  let formula = preset.formula;
  if (preset.scaling && slotLevel > preset.scaling.fromLevel) {
    const extraLevels = slotLevel - preset.scaling.fromLevel;
    const extraMatch = preset.scaling.perLevel.match(/^(\d+)d(\d+)$/);
    const baseMatch = formula.match(/^(\d+)d(\d+)$/);
    if (extraMatch && baseMatch && extraMatch[2] === baseMatch[2]) {
      const totalDice = Number(baseMatch[1]) + (Number(extraMatch[1]) * extraLevels);
      formula = `${totalDice}d${baseMatch[2]}`;
    } else {
      formula = `${formula} + ${extraLevels} * (${preset.scaling.perLevel})`;
    }
  }
  if (preset.addAbility && abilityMod) {
    formula = `${formula} ${abilityMod > 0 ? '+' : '-'} ${Math.abs(abilityMod)}`;
  }
  return formula;
}

export function isSpellAttackItem(idata = {}) {
  const at = String(idata.actionType || '').toLowerCase();
  if (at === 'rsak' || at === 'msak') return true;
  return /spell attack/i.test(idata.description || '') || ptSpellAttack(idata.description);
}

export function isSpellHealingItem(idata = {}, name = '') {
  // Only a spell with something to roll: Chill Touch and Beacon of Hope mention regaining Hit Points but heal nothing.
  return !!resolveSpellHealingFormula({ ...idata, name: name || idata.name });
}

// Pack entries that only summarise the spell ("Full text: ...") leave its save out; from the SRD 5.2 journal text.
const SUMMARISED_SPELL_SAVES = {
  'Control Water': ['str', 'half'], 'Delayed Blast Fireball': ['dex', 'half'], Dream: ['wis', 'negates'], Earthquake: ['dex', 'half'],
  'Enlarge/Reduce': ['con', 'none'], 'Glyph of Warding': ['dex', 'half'], 'Phantasmal Force': ['int', 'none'], 'Prismatic Spray': ['dex', 'half'],
  'Prismatic Wall': ['dex', 'half'], Symbol: ['con', 'half'], Tsunami: ['str', 'half'], 'Wall of Ice': ['dex', 'half'], 'Wall of Thorns': ['dex', 'half'],
};

export function withSummarisedSpellSave(name, idata = {}) {
  const save = SUMMARISED_SPELL_SAVES[name];
  if (!save || idata.save?.type || !/Full text:/.test(idata.description || '')) return idata;
  return { ...idata, save: { type: save[0], effect: save[1] } };
}

// What a successful save does to the spell's damage: 'half', 'negates', 'none' (the save only stops a rider,
// e.g. Heat Metal) or 'unknown' (summarised text or custom wording: the table decides, half by default).
export function spellSaveDamageEffect(idata = {}) {
  const text = String(idata.description || '').replace(/<[^>]+>/g, ' ');
  if (['half', 'negates', 'none'].includes(idata.save?.effect)) return idata.save.effect;
  if (ptSpellSave(text)?.half === true
    || /half as much damage|half (?:the|that) (?:initial )?damage/i.test(text)) return 'half';
  if (/saving throw or takes? \d|salvaguarda de \S+ ou sofrem? \d/i.test(text)) return 'negates';
  if (idata.save?.type || idata.saveAbility || !text.trim() || /Full text:/.test(text)) return 'unknown';
  return /on a? ?failed save,[^.]*? takes? \d|se falhar,[^.]*? sofrem? \d/i.test(text) ? 'negates' : 'none';
}

export function getSpellSaveInfo(idata = {}, spellStats = {}) {
  const dc = spellStats?.dc ?? 10;
  let ability = (idata.save?.type && idata.save.type !== 'none') ? idata.save.type.toLowerCase() : null;
  if (!ability && idata.saveAbility) {
    ability = String(idata.saveAbility).toLowerCase();
  }
  if (!ability && idata.description) {
    // "a Dexterity saving throw" is the target's save; "Advantage on Strength saving throws" is not.
    const m = idata.description.match(/\ban? (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s+saving throw/i)
      || idata.description.match(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s+saving throw/i);
    if (m) {
      const map = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
      ability = map[m[1].toLowerCase()] || null;
    }
  }
  const ptSave = ptSpellSave(idata.description);
  ability ||= ptSave?.ability;
  if (!ability) return null;
  return { dc, ability, isHalfOnSave: spellSaveDamageEffect(idata) === 'half' };
}
