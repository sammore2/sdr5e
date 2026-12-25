import { classFeatureIdentifier } from './class-feature-identity.mjs';
import { activeSpellSlotTurn } from './spell-slot-turn.mjs';

const idata = (item) => item?.system || item?.data || {};

export function isInnateSorcery(data = {}) {
  return data.classIdentifier === 'sorcerer' && classFeatureIdentifier(data) === 'innate-sorcery';
}

export function innateSorceryFeature(items = []) {
  if (!items.some((item) => item.type === 'class' && idata(item).classIdentifier === 'sorcerer'
    && Number(idata(item).levels) >= 1)) return null;
  return items.find((item) => item.type === 'feature' && isInnateSorcery(idata(item))) || null;
}

export function innateSorceryActivation(combat, now = Date.now()) {
  return { expiresAt: now + 60_000, turn: activeSpellSlotTurn(combat) };
}

export function innateSorceryActive(items = [], combat, now = Date.now()) {
  const { innateSorcery: state } = idata(innateSorceryFeature(items));
  if (!state) return false;
  const turn = activeSpellSlotTurn(combat);
  if (state.turn?.combatId && turn?.combatId === state.turn.combatId) {
    const rounds = turn.round - state.turn.round;
    if (rounds !== 10) return rounds >= 0 && rounds < 10;
    const startedAt = combat.combatants.findIndex((entry) => String(entry?.id) === state.turn.castId);
    return startedAt >= 0 && Number(combat.currentTurn) < startedAt;
  }
  return Number(state.expiresAt) > now;
}

export function innateSorceryApplies(spell, items, combat, now) {
  if (spell?.itemCast || spell?.magicInitiate || spell?.sourceClassIdentifier !== 'sorcerer') return false;
  return innateSorceryActive(items, combat, now);
}
