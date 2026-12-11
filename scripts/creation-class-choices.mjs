// Class feature choices made while creating a character (SRD 5.2), reusing the same
// rules and stored fields Level Up uses for a first level in a class.
import { resolveClericDivineOrderChoice } from './divine-order.mjs';
import { resolveDruidPrimalOrderChoice } from './druid-primal-order.mjs';
import { resolveWarlockLevelOneInvocation } from './warlock-invocations.mjs';
import { resolveWizardScholarChoice, WIZARD_SCHOLAR_SKILLS } from './wizard-scholar.mjs';
import { resolveExpertiseChoices } from './expertise-mechanics.mjs';

export function emptyCreationClassChoices() {
  return {
    fightingStyle: '', divineOrder: '', divineOrderCantrip: '', primalOrder: '', primalOrderCantrip: '',
    invocation: '', rogueExpertise: [], scholarSkill: '',
  };
}

/** Which class choices a new character of this class and level must make. */
export function creationClassChoiceKinds(classIdentifier, level) {
  const classLevel = Number(level) || 1;
  return [
    classIdentifier === 'fighter' && 'fighting-style',
    classIdentifier === 'cleric' && 'divine-order',
    classIdentifier === 'druid' && 'primal-order',
    classIdentifier === 'rogue' && 'rogue-expertise',
    classIdentifier === 'warlock' && 'warlock-invocation',
    classIdentifier === 'wizard' && classLevel >= 2 && 'wizard-scholar',
  ].filter(Boolean);
}

/** Rogue Expertise: two skills at level 1 and two more at level 6. */
export function rogueExpertiseCount(level) {
  return Number(level) >= 6 ? 4 : 2;
}

export function isFightingStyleFeat(entry) {
  const data = entry?.data || {};
  const description = String(data.description || '');
  return data.source === 'SRD 5.2 (CC-BY-4.0)'
    && /Category:\s*Fighting Style Feat/i.test(description)
    && /Prerequisite:\s*Fighting Style Feature/i.test(description);
}

/** Scholar picks a proficient listed skill; with none, any listed skill (granting proficiency). */
export function wizardScholarOptions(proficientSkills = []) {
  const proficient = WIZARD_SCHOLAR_SKILLS.filter((key) => proficientSkills.includes(key));
  return proficient.length ? { options: proficient, fallback: false } : { options: [...WIZARD_SCHOLAR_SKILLS], fallback: true };
}

/**
 * Validate the selection and say what it writes: feature data patches keyed by
 * feature identifier, skills that gain Expertise, extra proficiencies and items.
 */
export function resolveCreationClassChoices({
  classIdentifier, level, selection = {}, proficientSkills = [], spellEntries = [], baseCantripIds = [],
  fightingStyleEntries = [],
} = {}) {
  const kinds = creationClassChoiceKinds(classIdentifier, level);
  const result = {
    valid: true, errors: [], kinds, featurePatches: {}, expertise: [], grantedSkills: [],
    weapons: [], armor: [], items: [], summary: [],
  };
  const fail = (code) => { result.valid = false; result.errors.push(code); };
  const skillState = Object.fromEntries(proficientSkills.map((key) => [key, { proficient: true, multiplier: 1 }]));

  for (const kind of kinds) {
    if (kind === 'fighting-style') {
      const entry = fightingStyleEntries.find((candidate) => candidate.id === selection.fightingStyle && isFightingStyleFeat(candidate));
      if (!entry) { fail('fighting-style-choice-required'); continue; }
      result.featurePatches['fighting-style'] = { selectedFightingStyleIdentifier: entry.data.identifier };
      result.items.push({ name: entry.name, type: 'feat',
        data: { ...entry.data, sourceClassIdentifier: 'fighter', acquiredAtClassLevel: 1, effectAutomation: 'manual' } });
      result.summary.push({ kind, value: entry.name });
    } else if (kind === 'divine-order') {
      const choice = resolveClericDivineOrderChoice(selection.divineOrder,
        selection.divineOrder === 'thaumaturge' ? selection.divineOrderCantrip : '', spellEntries, baseCantripIds);
      if (!choice.valid) { fail('divine-order-choice-required'); continue; }
      result.featurePatches['divine-order'] = { selectedOrder: choice.order,
        ...(choice.extraCantrip ? { selectedCantripIdentifier: choice.extraCantrip.data.identifier } : {}) };
      if (choice.order === 'protector') { result.weapons.push('martialM', 'martialR'); result.armor.push('heavy'); }
      if (choice.extraCantrip) result.items.push({ name: choice.extraCantrip.name, type: 'spell',
        data: { ...choice.extraCantrip.data, sourceClassIdentifier: 'cleric', prepared: false, divineOrderCantrip: true } });
      result.summary.push({ kind, value: choice.order, cantrip: choice.extraCantrip?.name || '' });
    } else if (kind === 'primal-order') {
      const choice = resolveDruidPrimalOrderChoice(selection.primalOrder,
        selection.primalOrder === 'magician' ? selection.primalOrderCantrip : '', spellEntries, baseCantripIds);
      if (!choice.valid) { fail('primal-order-choice-required'); continue; }
      result.featurePatches['primal-order'] = { selectedOrder: choice.order,
        ...(choice.extraCantrip ? { selectedCantripIdentifier: choice.extraCantrip.data.identifier } : {}) };
      if (choice.order === 'warden') { result.weapons.push('martialM', 'martialR'); result.armor.push('medium'); }
      if (choice.extraCantrip) result.items.push({ name: choice.extraCantrip.name, type: 'spell',
        data: { ...choice.extraCantrip.data, sourceClassIdentifier: 'druid', prepared: false, primalOrderCantrip: true } });
      result.summary.push({ kind, value: choice.order, cantrip: choice.extraCantrip?.name || '' });
    } else if (kind === 'rogue-expertise') {
      const choice = resolveExpertiseChoices(skillState, selection.rogueExpertise, rogueExpertiseCount(level));
      if (!choice.valid) { fail('rogue-expertise-choice-required'); continue; }
      result.expertise.push(...choice.selected);
      result.summary.push({ kind, value: choice.selected });
    } else if (kind === 'warlock-invocation') {
      const choice = resolveWarlockLevelOneInvocation(selection.invocation);
      if (!choice.valid) { fail('warlock-invocation-choice-required'); continue; }
      result.featurePatches['eldritch-invocations'] = { selectedInvocationIdentifier: choice.invocation.identifier };
      result.summary.push({ kind, value: choice.invocation.name });
    } else if (kind === 'wizard-scholar') {
      const { fallback } = wizardScholarOptions(proficientSkills);
      const choice = resolveWizardScholarChoice(skillState, selection.scholarSkill, '', { allowFallback: fallback });
      if (!choice.valid) { fail('wizard-scholar-choice-required'); continue; }
      result.featurePatches.scholar = { expertiseSkill: choice.skill };
      result.expertise.push(choice.skill);
      if (choice.grantedProficiency) result.grantedSkills.push(choice.skill);
      result.summary.push({ kind, value: choice.skill });
    }
  }
  return result;
}
