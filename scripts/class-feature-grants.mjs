import { isCurrentClassFeatureIdentity } from './class-feature-source-contract.mjs';
import { classFeatureIdentifier } from './class-feature-identity.mjs';

function officialMechanicKey(data = {}) {
  const source = String(data.source || '');
  if (!source.startsWith('SRD 5.2') && source !== 'Livro do Jogador 2024 (5.5e)') return '';
  const id = classFeatureIdentifier(data);
  return id ? JSON.stringify([data.classIdentifier, Number(data.levelGained), id]) : '';
}

function canonicalFeatureKey(data = {}) {
  const identifier = classFeatureIdentifier(data);
  return data.classIdentifier && identifier
    ? JSON.stringify([data.classIdentifier, Number(data.levelGained), identifier]) : '';
}

const FIGHTER_ATTACK_TIER = Object.freeze({
  'extra-attack': 5, 'two-extra-attacks': 11, 'three-extra-attacks': 20,
});

/** The localized Fighter attack tiers are the same progression even when the English supersedesName is absent. */
export function classFeatureToSupersede(entryData = {}, items = []) {
  const incoming = classFeatureIdentifier(entryData);
  const tier = entryData.classIdentifier === 'fighter' ? FIGHTER_ATTACK_TIER[incoming] : null;
  if (tier > 5 && officialMechanicKey(entryData)) {
    return items.filter((item) => {
      const data = item.system || item.data || {};
      const level = FIGHTER_ATTACK_TIER[classFeatureIdentifier(data)];
      return item.type === 'feature' && data.classIdentifier === 'fighter' && level < tier
        && (!data.source || !!officialMechanicKey(data));
    }).sort((left, right) => FIGHTER_ATTACK_TIER[classFeatureIdentifier(right.system || right.data || {})]
      - FIGHTER_ATTACK_TIER[classFeatureIdentifier(left.system || left.data || {})])[0] || null;
  }
  return entryData.supersedesName ? items.find((item) => item.type === 'feature'
    && item.name === entryData.supersedesName
    && (item.system || item.data || {}).classIdentifier === entryData.classIdentifier) || null : null;
}

export function selectClassFeaturesToGrant(entries, classIdentifier, fromLevel, toLevel, existingItems = []) {
  const candidates = entries.filter((entry) => {
    const data = entry.data || {};
    const level = Number(data.levelGained) || 0;
    return data.classIdentifier === classIdentifier && level > fromLevel && level <= toLevel;
  });
  const compatible = candidates.filter((entry) => {
    const source = String(entry.data?.source || '');
    if (!source) return false;
    if (!source.startsWith('SRD')) return true; // explicitly sourced homebrew/third-party class content
    return source.startsWith('SRD 5.2')
      && isCurrentClassFeatureIdentity(classIdentifier, entry.data?.levelGained, entry.name);
  });
  const coreKeys = new Set(compatible.filter((entry) => String(entry.data?.source).startsWith('SRD 5.2'))
    .map((entry) => officialMechanicKey(entry.data)).filter(Boolean));
  const selected = compatible
    .filter((entry) => entry.data?.source !== 'Livro do Jogador 2024 (5.5e)'
      || !coreKeys.has(officialMechanicKey(entry.data)))
    .sort((a, b) => (Number(a.data?.levelGained) || 0) - (Number(b.data?.levelGained) || 0))
    .filter((entry) => {
      return !existingItems.some((item) => {
        const data = item.system || item.data || {};
        if (data.classIdentifier !== classIdentifier
          || Number(data.levelGained) !== Number(entry.data?.levelGained)) return false;
        // Actor copies can contain the Portuguese Livro do Jogador identifier while
        // the selected pack entry comes from the SRD (or vice versa). Compare their
        // canonical mechanic identity, but leave the stored identifier untouched.
        const key = officialMechanicKey(entry.data);
        return item.name === entry.name || (!!key && (!data.source || officialMechanicKey(data)) && canonicalFeatureKey(data) === key);
      });
    });
  return { candidates, compatible, selected, skippedSourceCount: candidates.length - compatible.length };
}
