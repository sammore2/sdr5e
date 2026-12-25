import test from 'node:test';
import assert from 'node:assert/strict';
import { planTokenPush, pushSourceCast } from '../scripts/push-token.mjs';
import { naturalRecoveryCastAvailable } from '../scripts/subclass-spell-grants.mjs';

const stage = { gridSize: 100, gridDistance: 5, gridUnit: 'ft', gridType: 'square', sceneType: 'tactical', width: 2000, height: 2000, padding: 0 };
const at = (id, x, y, extra = {}) => ({ id, stageId: 's', x, y, scale: 1, ...extra });
const source = at('a', 550, 550);
const push = (target, options = {}) => planTokenPush({ source, target, stage, feet: 10, casts: [source, target], ...options });
const wall = (extra = {}) => ({ x1: 800, y1: 0, x2: 800, y2: 2000, movement: true, door: 0, doorState: 0, ...extra });

test('a push moves the token whole squares straight away from the attacker', () => {
  assert.deepEqual(push(at('b', 650, 550)), { x: 850, y: 550, feet: 10, blocked: false });
  assert.deepEqual(push(at('b', 450, 450)), { x: 250, y: 250, feet: 10, blocked: false }, 'a diagonal square counts as one');
  assert.deepEqual(push(at('b', 650, 550), { feet: 5 }), { x: 750, y: 550, feet: 5, blocked: false });
  assert.equal(push(at('b', 650, 550), { stage: { ...stage, gridDistance: 1.5, gridUnit: 'm' } }).x, 850, 'metric maps');
});

test('a push stops before walls, closed doors, other tokens and the map edge', () => {
  const target = at('b', 650, 550);
  assert.deepEqual(push(target, { walls: [wall()] }), { x: 750, y: 550, feet: 5, blocked: true });
  assert.equal(push(target, { walls: [wall({ door: 1 })] }).feet, 5);
  assert.equal(push(target, { walls: [wall({ door: 1, doorState: 1 })] }).feet, 10, 'open door');
  assert.equal(push(target, { walls: [wall({ door: 3, doorState: 1 })] }).feet, 5, 'a window never lets a token through');
  assert.equal(push(at('b', 650, 550, { levelId: 'up' }), { walls: [wall({ levelId: 'down' })] }).feet, 10, 'another floor');
  assert.equal(push(target, { casts: [source, target, at('c', 850, 550)] }).feet, 5);
  assert.equal(push(target, { casts: [source, target, at('c', 900, 600, { scale: 2 })] }).feet, 5, 'Large token');
  assert.equal(push(target, { stage: { ...stage, width: 800 } }).feet, 5);
});

test('a map that cannot measure the push leaves the token to the table', () => {
  const target = at('b', 650, 550);
  for (const change of [{ sceneType: '3d' }, { gridType: 'hex' }, { gridType: 'gridless' }, { gridUnit: 'km' }]) {
    assert.equal(push(target, { stage: { ...stage, ...change } }), null);
  }
  assert.equal(push(at('b', 550, 550)), null);
  assert.equal(push(target, { source: null }), null);
});

test('the attacker token is the active one, otherwise the closest on that stage', () => {
  const target = at('b', 650, 550);
  const casts = [at('far', 50, 50, { actorId: 'x' }), at('near', 550, 550, { actorId: 'x' }), at('else', 650, 560, { actorId: 'x', stageId: 'other' }), target];
  assert.equal(pushSourceCast(casts, 'x', target).id, 'near');
  assert.equal(pushSourceCast(casts, 'x', target, 'far').id, 'far');
  assert.equal(pushSourceCast(casts, 'y', target), null);
});

test('Natural Recovery offers one free Circle Spell per Long Rest', () => {
  const feature = { type: 'feature', data: { classIdentifier: 'druid', identifier: 'recuperacao-natural' } };
  const spell = (spellLevel, id) => ({ type: 'spell', data: { spellLevel, subclassSpellGrantIds: [id] } });
  assert.equal(naturalRecoveryCastAvailable({ items: [feature] }, spell(3, 'circle-land:arid:fireball')), true);
  assert.equal(naturalRecoveryCastAvailable({ items: [feature] }, spell(0, 'circle-land:arid:fire-bolt')), false);
  assert.equal(naturalRecoveryCastAvailable({ items: [feature] }, spell(1, 'life-domain:bless')), false);
  assert.equal(naturalRecoveryCastAvailable({ items: [] }, spell(3, 'circle-land:arid:fireball')), false);
  assert.equal(naturalRecoveryCastAvailable({ items: [feature], flags: { srd5e: { naturalRecoveryCastUsed: true } } }, spell(3, 'circle-land:arid:fireball')), false);
});
