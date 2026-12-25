// Subclass features. The SRD pack stores them as plain class features with no subclass marker, so
// they are matched here by the SRD subclass table; rows the pack lacks come from the SRD text itself.
// Addon subclasses are matched by addon-subclass-features.mjs against the installed packs.
import { SUBCLASS_FEATURES } from './subclass-features-data.mjs';
import { ADDON_SUBCLASS_FEATURES } from './addon-subclass-features.mjs';
import { classFeatureIdentifier } from './class-feature-identity.mjs';

const SRD = 'SRD 5.2 (CC-BY-4.0)';
const normalize = (value) => String(value || '').trim().toLocaleLowerCase();
export const subclassSlug = (value) => normalize(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const dataOf = (item) => item?.system || item?.data || {};

function addonSubclassFeatureGrants(classIdentifier, subclassName, toLevel, existingItems, packEntries) {
  const key = `${classIdentifier}:${subclassSlug(subclassName)}`;
  if (!Object.hasOwn(ADDON_SUBCLASS_FEATURES, key)) return [];
  const identifiers = ADDON_SUBCLASS_FEATURES[key];
  const owned = existingItems.map(dataOf).filter((data) => data.classIdentifier === classIdentifier);
  return packEntries
    .filter(({ data = {} }) => data.source && data.source !== SRD && identifiers.includes(classFeatureIdentifier(data))
      // The horrors pack files the Undead patron's features under other classes, with a unique prefix.
      && (data.classIdentifier === classIdentifier || String(data.identifier).startsWith('phantom-'))
      && Number(data.levelGained) <= Number(toLevel)
      && !owned.some((item) => classFeatureIdentifier(item) === classFeatureIdentifier(data)
        && Number(item.levelGained) === Number(data.levelGained)))
    .sort((left, right) => Number(left.data.levelGained) - Number(right.data.levelGained))
    .map((entry) => ({ name: entry.name, imgUrl: entry.imgUrl || '',
      data: { ...entry.data, classIdentifier, subclassName, subclassFeature: true } }));
}

/**
 * Feature items to create for a subclass up to `toLevel`. Earlier levels are
 * included so characters that took the subclass before this existed catch up.
 */
export function subclassFeatureGrants(classIdentifier, subclassName, toLevel, existingItems = [], packEntries = []) {
  const subclass = normalize(subclassName);
  if (!subclass) return [];
  const srdRows = SUBCLASS_FEATURES
    .filter((row) => row.classIdentifier === classIdentifier && normalize(row.subclassName) === subclass);
  if (!srdRows.length) return addonSubclassFeatureGrants(classIdentifier, subclassName, toLevel, existingItems, packEntries);
  return srdRows
    .filter((row) => row.levelGained <= Number(toLevel))
    .filter((row) => !existingItems.some((item) => normalize(item.name) === normalize(row.name)
      && [undefined, '', classIdentifier].includes(dataOf(item).classIdentifier)))
    .map((row) => {
      const pack = packEntries.find((entry) => normalize(entry.name) === normalize(row.name)
        && entry.data?.classIdentifier === classIdentifier && Number(entry.data?.levelGained) === row.levelGained);
      return {
        name: row.name,
        imgUrl: pack?.imgUrl || '',
        data: {
          ...(pack?.data || { identifier: row.identifier, description: row.description, source: SRD,
            weight: 0, quantity: 1, rarity: 'common', attunement: 'none' }),
          classIdentifier, levelGained: row.levelGained, subclassName: row.subclassName, subclassFeature: true,
        },
      };
    });
}
