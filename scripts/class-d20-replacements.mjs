import { classFeatureIdentifier } from './class-feature-identity.mjs';

const dataOf = (item) => item?.system || item?.data || {};
const rogueLevel = (items) => Math.max(0, ...(Array.isArray(items) ? items : [])
  .filter((item) => item?.type === 'class' && dataOf(item).classIdentifier === 'rogue')
  .map((item) => Number(dataOf(item).levels) || 0));

export function ownedStrokeOfLuck(items = []) {
  const level = rogueLevel(items);
  const feature = (Array.isArray(items) ? items : []).find((item) => {
    const data = dataOf(item);
    return item?.type === 'feature' && data.classIdentifier === 'rogue'
      && Number(data.levelGained) === 20
      && (classFeatureIdentifier(data) === 'stroke-of-luck' || String(item.name || '').trim().toLowerCase() === 'stroke of luck' || String(item.name || '').trim().toLowerCase() === 'golpe de sorte');
  });
  return level >= 20 ? feature || null : null;
}

export function strokeOfLuckUses(feature) {
  const uses = dataOf(feature).uses || {};
  return { ...uses, max: 1, value: uses.value == null ? 1 : Number(Number(uses.value) > 0), recovery: 'sr' };
}

/** Resolve a failed eligible D20 Test to natural 20, preserving its modifier. */
export function replaceFailedD20WithTwenty({ roll, testType, dc, ac, concentrationPending = false } = {}) {
  if (concentrationPending || !roll || !['ability', 'attack', 'save', 'check'].includes(testType)) return null;
  const terms = (roll.terms || []).filter((term) => term.kind === 'dice');
  if (terms.length !== 1 || Number(terms[0].faces) !== 20 || !Array.isArray(terms[0].rolls)) return null;
  const term = terms[0];
  const kept = term.rolls.filter((die, index) => die?.active !== false && term.dropped?.[index] !== true);
  if (kept.length !== 1) return null;
  const natural = Number(kept[0]?.result ?? kept[0]);
  if (!Number.isInteger(natural) || natural < 1 || natural >= 20) return null;
  const threshold = testType === 'attack' ? Number(ac) : Number(dc);
  if (!Number.isFinite(threshold) || threshold <= 0) return null;
  const total = Number(roll.total);
  if (!Number.isFinite(total) || !(total < threshold || (testType === 'attack' && natural === 1))) return null;
  const floorApplied = roll.meta?.srd5eReliableTalent === true && ['ability', 'check'].includes(testType);
  const modifier = total - (floorApplied ? Math.max(10, natural) : natural);
  return { natural: 20, total: modifier + 20, modifier, testType };
}

/** Posted correction uses a fixed total. Expose the replaced die to normal hit and critical consumers. */
export function resolvedStrokeOfLuckRoll(roll) {
  const marker = roll?.meta?.srd5eStrokeOfLuck;
  if (!marker || !Number.isFinite(marker.modifier) || Number(roll.total) !== 20 + marker.modifier) return roll;
  return { ...roll, terms: [{ kind: 'dice', faces: 20, rolls: [20], dropped: [false], total: 20 },
    ...(marker.modifier ? [{ kind: 'modifier', value: marker.modifier, total: marker.modifier }] : [])] };
}

export function planStrokeOfLuck(roll) {
  const meta = roll?.meta || {};
  if (roll?.mode !== 'public' || !meta.actorId || meta.srd5eStrokeOfLuck || meta.srd5eConcentrationSave) return null;
  if (meta.isAttack) {
    if (meta.targets?.length !== 1 || !meta.targets[0]?.castId) return null;
    return replaceFailedD20WithTwenty({ roll, testType: 'attack', ac: meta.targets[0].ac });
  }
  if (meta.srd5eTestType === 'ability-check' || meta.srd5eTestType === 'saving-throw') {
    return replaceFailedD20WithTwenty({ roll, testType: meta.srd5eTestType === 'ability-check' ? 'check' : 'save', dc: meta.dc });
  }
  return null;
}
