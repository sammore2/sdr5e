// SRD 5.2 "Generate Your Ability Scores": Standard Array, Random (4d6 drop
// lowest) and Point Cost (27 points, scores 8-15). "manual" keeps free entry
// for GMs and for sheets edited after creation.
export const ABILITY_METHODS = Object.freeze(['standard', 'pointBuy', 'random', 'manual']);
export const STANDARD_ARRAY = Object.freeze([15, 14, 13, 12, 10, 8]);
export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_COST = Object.freeze({ 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 });

const sorted = (values) => [...values].map(Number).sort((a, b) => b - a);
const sameScores = (a, b) => a.length === b.length && sorted(a).every((value, index) => value === sorted(b)[index]);

/** One 4d6-drop-lowest score; `rollDie` is injectable for tests. */
export function rollAbilityScore(rollDie = () => 1 + Math.floor(Math.random() * 6)) {
  const dice = Array.from({ length: 4 }, () => rollDie());
  const dropped = Math.min(...dice);
  return { dice, total: dice.reduce((sum, die) => sum + die, 0) - dropped };
}

export function rollAbilityScores(rollDie) {
  return Array.from({ length: 6 }, () => rollAbilityScore(rollDie));
}

export function pointBuySpent(scores) {
  return Object.values(scores).reduce((sum, score) => sum + (POINT_BUY_COST[Number(score)] ?? Infinity), 0);
}

/** Validate the six base scores (before background increases) for a method. */
export function validateAbilityScores(method, scores, { rolled = [] } = {}) {
  const values = Object.values(scores).map(Number);
  if (values.length !== 6 || values.some((value) => !Number.isInteger(value))) return { valid: false, reason: 'incomplete' };
  if (method === 'standard') return sameScores(values, STANDARD_ARRAY) ? { valid: true } : { valid: false, reason: 'standard-array' };
  if (method === 'random') {
    if (rolled.length !== 6) return { valid: false, reason: 'roll-first' };
    return sameScores(values, rolled) ? { valid: true } : { valid: false, reason: 'rolled-scores' };
  }
  if (method === 'pointBuy') {
    const spent = pointBuySpent(scores);
    return spent <= POINT_BUY_BUDGET ? { valid: true, spent } : { valid: false, reason: 'point-buy', spent };
  }
  return values.every((value) => value >= 1 && value <= 20) ? { valid: true } : { valid: false, reason: 'range' };
}

