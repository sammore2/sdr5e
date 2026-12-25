import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { isSorceryPointsResourceLabel } from './sorcerous-restoration.mjs';

const data = (item) => item?.system || item?.data || {};
const whole = (value) => Math.max(0, Math.trunc(Number(value) || 0));
const classLevel = (items, id) => Math.max(0, ...items.filter((i) => i.type === 'class' && data(i).classIdentifier === id).map((i) => whole(data(i).levels)));

function hasFeature(items, classIdentifier, identifier, level) {
  const clsLevel = classLevel(items, classIdentifier);
  return clsLevel >= level && items.some((i) => i.type === 'feature' && data(i).classIdentifier === classIdentifier
    && classFeatureIdentifier(data(i)) === identifier && whole(data(i).levelGained) <= clsLevel);
}

export function exchangeWildResurgence({ items = [], wildShapeFeature = {}, resources = {}, direction, spellLevel = 1, usedThisTurn = false, usedSlotToRecover = false } = {}) {
  const shapeData = data(wildShapeFeature);
  const shape = shapeData.uses || {};
  const slots = resources.spellSlots || {};
  const level = whole(spellLevel);
  const feature = hasFeature(items, 'druid', 'wild-resurgence', 5) && classLevel(items, 'druid') >= 5
    && hasFeature(items, 'druid', 'wild-shape', 2) && classFeatureIdentifier(shapeData) === 'wild-shape';
  if (!feature) return { eligible: false, reason: 'feature-unavailable' };
  if (direction === 'slot-to-shape') {
    if (usedThisTurn) return { eligible: false, reason: 'already-used-this-turn' };
    if (whole(shape?.value) > 0) return { eligible: false, reason: 'shape-use-remaining' };
    if (!slots[level] || whole(slots[level].value) < 1) return { eligible: false, reason: 'slot-unavailable' };
    return { eligible: true, patch: { wildShapeUses: { ...shape, value: 1 }, spellSlots: { ...slots, [level]: { ...slots[level], value: whole(slots[level].value) - 1 } } }, usedThisTurn: true };
  }
  if (direction === 'shape-to-slot') {
    if (usedSlotToRecover) return { eligible: false, reason: 'already-used-after-long-rest' };
    if (whole(shape?.value) < 1) return { eligible: false, reason: 'shape-use-unavailable' };
    if (!slots[1] || whole(slots[1].value) >= whole(slots[1].max)) return { eligible: false, reason: 'slot-full-or-unavailable' };
    return { eligible: true, patch: { wildShapeUses: { ...shape, value: whole(shape.value) - 1 }, spellSlots: { ...slots, 1: { ...slots[1], value: whole(slots[1].value) + 1 } } }, usedSlotToRecover: true };
  }
  return { eligible: false, reason: 'invalid-direction' };
}

const SLOT_COST = { 1: 2, 2: 3, 3: 5, 4: 6, 5: 7 };
const SLOT_MIN_SORCERER_LEVEL = { 1: 2, 2: 3, 3: 5, 4: 7, 5: 9 };

export function exchangeFontOfMagic({ items = [], resources = {}, direction, spellLevel = 1, pool = 'spell' } = {}) {
  if (!hasFeature(items, 'sorcerer', 'font-of-magic', 2)) return { eligible: false, reason: 'feature-unavailable' };
  const points = resources.primary || {};
  if (!isSorceryPointsResourceLabel(points.label)) return { eligible: false, reason: 'resource-not-sorcery-points' };
  const slots = resources.spellSlots || {};
  const level = whole(spellLevel);
  if (direction === 'slot-to-points') {
    const pact = resources.pactMagic || {};
    const slotLevel = pool === 'pact' ? whole(pact.spellLevel) : level;
    const available = pool === 'pact' ? whole(pact.value) : whole(slots[level]?.value);
    if (pool === 'pact' && pact.needsReview) return { eligible: false, reason: 'slot-unavailable' };
    if (slotLevel < 1 || (pool === 'pact' && level !== slotLevel) || available < 1) return { eligible: false, reason: 'slot-unavailable' };
    if (whole(points.value) + slotLevel > whole(points.max)) return { eligible: false, reason: 'points-capacity-exceeded' };
    return { eligible: true, patch: pool === 'pact'
      ? { primary: { ...points, value: whole(points.value) + slotLevel }, pactMagic: { ...pact, value: whole(pact.value) - 1 } }
      : { primary: { ...points, value: whole(points.value) + slotLevel },
        spellSlots: { ...slots, [level]: { ...slots[level], value: whole(slots[level].value) - 1 } } } };
  }
  if (direction === 'points-to-slot') {
    const cost = SLOT_COST[level];
    if (!cost) return { eligible: false, reason: 'unsupported-slot-level' };
    if (classLevel(items, 'sorcerer') < SLOT_MIN_SORCERER_LEVEL[level]) return { eligible: false, reason: 'sorcerer-level-too-low' };
    if (whole(points.value) < cost) return { eligible: false, reason: 'points-unavailable' };
    const slot = slots[level] || { value: 0, max: 0 };
    return { eligible: true, patch: { primary: { ...points, value: whole(points.value) - cost },
      spellSlots: { ...slots, [level]: { ...slot, value: whole(slot.value) + 1 } } }, temporarySlots: [level],
      temporarySlotExpires: 'long-rest' };
  }
  return { eligible: false, reason: 'invalid-direction' };
}
