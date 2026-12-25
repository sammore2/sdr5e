import { classFeatureIdentifier } from './class-feature-identity.mjs';

function itemData(item) { return item?.systemData || item?.system || item?.data || {}; }
function levelsFor(items, classIdentifier) {
  return (items || []).filter((item) => item.type === 'class' && itemData(item).classIdentifier === classIdentifier)
    .reduce((sum, item) => sum + (Number(itemData(item).levels) || 0), 0);
}

/** Maximum attacks granted by one Attack action. Class Extra Attack features do not stack. */
export function attacksPerAttackAction(items = []) {
  let maximum = 1;
  for (const item of items || []) {
    if (item?.type !== 'feature') continue;
    const data = itemData(item);
    const classId = String(data.classIdentifier || '');
    const level = levelsFor(items, classId);
    const identifier = classFeatureIdentifier(data);
    if (level > 0 && data.attacksPerAction != null && level >= (Number(data.levelGained) || 0)) {
      maximum = Math.max(maximum, Math.trunc(Number(data.attacksPerAction)) || 1);
    }
    if (['extra-attack', 'hollow-warden-extra'].includes(identifier)
      && level >= (classId === 'bard' ? 6 : 5)) maximum = Math.max(maximum, 2);
    if (classId === 'fighter' && ['extra-attack', 'two-extra-attacks', 'three-extra-attacks'].includes(identifier)
      && level >= ({ 'extra-attack': 5, 'two-extra-attacks': 11, 'three-extra-attacks': 20 })[identifier]) {
      maximum = Math.max(maximum, level >= 20 ? 4 : level >= 11 ? 3 : 2);
    }
  }
  return maximum;
}


