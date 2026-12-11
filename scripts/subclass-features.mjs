// Subclass features (SRD 5.2). The feature pack stores them as plain class
// features with no subclass marker, so they are matched here by the SRD
// subclass table; rows the pack lacks come from the SRD text itself.
import { SUBCLASS_FEATURES } from './subclass-features-data.mjs';

const SRD = 'SRD 5.2 (CC-BY-4.0)';
const normalize = (value) => String(value || '').trim().toLocaleLowerCase();
const dataOf = (item) => item?.system || item?.data || {};

/**
 * Feature items to create for a subclass up to `toLevel`. Earlier levels are
 * included so characters that took the subclass before this existed catch up.
 */
export function subclassFeatureGrants(classIdentifier, subclassName, toLevel, existingItems = [], packEntries = []) {
  const subclass = normalize(subclassName);
  if (!subclass) return [];
  return SUBCLASS_FEATURES
    .filter((row) => row.classIdentifier === classIdentifier && normalize(row.subclassName) === subclass
      && row.levelGained <= Number(toLevel))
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
