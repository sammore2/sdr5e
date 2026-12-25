// Straight-line forced movement on the map (Push mastery, Shove, Forceful Blow).

const FEET_PER_METER = 5 / 1.5;

/** A window always stops a token; an open door never does (same rule as Loom's own wall check). */
function wallStops(wall) {
  const door = Number(wall.door) || 0;
  if (door === 3) return true;
  return !!wall.movement && !(door > 0 && Number(wall.doorState) === 1);
}

function crosses(from, to, wall) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const wx = wall.x2 - wall.x1, wy = wall.y2 - wall.y1;
  const denominator = dx * wy - dy * wx;
  if (Math.abs(denominator) < 1e-10) return false;
  const t = ((wall.x1 - from.x) * wy - (wall.y1 - from.y) * wx) / denominator;
  const u = ((wall.x1 - from.x) * dy - (wall.y1 - from.y) * dx) / denominator;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

const sameLevel = (left, right) => !left.levelId || !right.levelId || String(left.levelId) === String(right.levelId);
const cells = (cast) => Math.max(1, Number(cast.scale) || 1);

/**
 * Where a push of `feet` straight away from `source` leaves `target`, one square at a time.
 * Stops before a wall, another token or the map edge. Returns null when the map cannot say
 * (3D, hex, gridless, unknown unit, or both tokens on the same spot): the table moves it by hand.
 */
export function planTokenPush({ source, target, stage, walls = [], casts = [], feet = 0 } = {}) {
  const size = Number(stage?.gridSize);
  const unit = String(stage?.gridUnit || '').trim().toLowerCase();
  const perSquare = /^(ft|feet|foot|pés?)$/.test(unit) ? Number(stage.gridDistance)
    : /^(m|meters?|metros?)$/.test(unit) ? Number(stage.gridDistance) * FEET_PER_METER : 0;
  // shortcut: square grids only, add hex and gridless when a table plays on them.
  if (!source || !target || !(size > 0) || !(perSquare > 0) || stage.sceneType === '3d'
    || (stage.gridType || 'square') !== 'square' || String(source.stageId) !== String(target.stageId)) return null;
  const steps = Math.floor(feet / perSquare + 1e-6);
  const dx = Number(target.x) - Number(source.x), dy = Number(target.y) - Number(source.y);
  const reach = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps < 1 || !(reach > 0)) return null;

  // Whole squares keep the token aligned the way it already was; a diagonal square counts as one.
  const offset = (delta, step) => Math.sign(delta) * Math.round(Math.abs(delta) / reach * step) * size;
  const stops = walls.filter((wall) => wallStops(wall) && sameLevel(wall, target));
  const others = casts.filter((cast) => String(cast.id) !== String(target.id)
    && String(cast.stageId) === String(target.stageId) && sameLevel(cast, target));
  const padding = Number(stage.padding) || 0;
  const maxX = Number(stage.width) + padding * 2, maxY = Number(stage.height) + padding * 2;
  let position = { x: Number(target.x), y: Number(target.y) };
  let moved = 0;
  while (moved < steps) {
    const next = { x: Number(target.x) + offset(dx, moved + 1), y: Number(target.y) + offset(dy, moved + 1) };
    const blocked = next.x < 0 || next.y < 0 || next.x > maxX || next.y > maxY
      || stops.some((wall) => crosses(position, next, wall))
      || others.some((cast) => {
        const gap = (cells(cast) + cells(target)) / 2 * size - 1;
        return Math.abs(Number(cast.x) - next.x) < gap && Math.abs(Number(cast.y) - next.y) < gap;
      });
    if (blocked) break;
    position = next;
    moved += 1;
  }
  return { ...position, feet: Math.round(moved * perSquare), blocked: moved < steps };
}

/** The attacker's token next to this target: the one acting now, otherwise the closest on the same stage. */
export function pushSourceCast(casts = [], actorId, target, activeCastId = '') {
  const own = casts.filter((cast) => String(cast.stageId) === String(target.stageId) && String(cast.id) !== String(target.id)
    && (String(cast.actorId || '') === String(actorId) || (!cast.actorId && String(cast.id) === String(actorId))));
  const distance = (cast) => Math.hypot(Number(cast.x) - Number(target.x), Number(cast.y) - Number(target.y));
  return own.find((cast) => String(cast.id) === String(activeCastId))
    || own.sort((left, right) => distance(left) - distance(right))[0] || null;
}
