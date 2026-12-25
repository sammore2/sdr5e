// Runs the real roll engine against a fake Loom: unit tests alone cannot see a feature wired to the wrong place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { getDefaultData } from '../scripts/schema.mjs';

const SDK = `const any = new Proxy(function () {}, { get: (t, k) => k === 'prototype' ? t.prototype : any, apply: () => any, construct: () => ({}) });
export const LoomDialog = { wait: (options) => globalThis.answerDialog(options) };
export const LoomHandlebarsMixin = (Base) => Base; export class LoomActorSheet {} export class LoomItemSheet {} export class BaseWindow {}
export const api = any, windowManager = any, effects = any, sheets = any, SystemRegistry = any, defineSystem = any, statusEffects = any, LoomHooks = any, showToast = () => {};`;
registerHooks({ resolve: (specifier, context, next) => specifier.startsWith('/_loom/')
  ? { url: `data:text/javascript,${encodeURIComponent(SDK)}`, shortCircuit: true } : next(specifier, context) });

const klass = (classIdentifier, levels) => ({ id: `class-${classIdentifier}`, type: 'class', data: { classIdentifier, levels } });
const feat = (classIdentifier, identifier, data = {}) => ({ id: identifier, type: 'feature', data: { classIdentifier, identifier, ...data } });
const SCORES = { str: 10, dex: 16, con: 10, int: 18, wis: 16, cha: 16 };
const character = (id, items, health = 40) => {
  const systemData = structuredClone(getDefaultData('character'));
  merge(systemData, { abilities: Object.fromEntries(Object.entries(SCORES).map(([key, value]) => [key, { value, modifier: Math.floor((value - 10) / 2) }])),
    details: { level: 5 }, resources: { health: { value: health, max: 40, temp: 0 } }, sheet: { rollSkipDialog: true } });
  return { id, name: id, type: 'character', items, systemData };
};
const token = (id, actorId, x = 0) => ({ id, actorId, isLinked: true, name: id, x, y: 0, stageId: 's', statusMarkers: [], systemData: {} });

let store; let rolls; let posts;
function merge(target, patch) {
  for (const [key, value] of Object.entries(patch)) {
    if (value && typeof value === 'object' && !Array.isArray(value) && target[key] && typeof target[key] === 'object') merge(target[key], value);
    else target[key] = value;
  }
}
function table(actors, casts, answer = () => null) {
  store = { actors, casts }; rolls = []; posts = [];
  const item = (id) => actors.flatMap((actor) => actor.items).find((entry) => entry.id === id);
  const find = (path) => {
    const [, kind, id, child] = path.split('?')[0].split('/').map(decodeURIComponent);
    if (kind === 'cast') return id ? casts.find((cast) => cast.id === id) : casts;
    if (kind === 'stages') return { id, gridSize: 50, gridDistance: 5, gridUnit: 'ft' };
    if (kind === 'items') return id ? item(id) : actors.find((actor) => path.includes(actor.id))?.items || [];
    const actor = kind === 'actors' ? actors.find((entry) => entry.id === id) : null;
    return child === 'items' ? actor.items : child ? [] : actor;
  };
  globalThis.answerDialog = async (options) => answer(options);
  globalThis.document = { createElement: () => ({ append() {}, setAttribute() {}, options: [], value: '' }), querySelectorAll: () => [], querySelector: () => null };
  globalThis.window = globalThis;
  globalThis.addEventListener = () => {};
  globalThis.Loom = {
    api: { get: async (path) => structuredClone(find(path) ?? null), put: async (path, patch) => { merge(find(path), structuredClone(patch)); return find(path); } },
    world: { id: 'w' }, user: { id: 'gm', isGM: true, targets: [] }, i18n: { localize: (key) => key }, showToast() {},
    chat: { post: async (message) => posts.push(message), author: () => ({}) }, dispatchRoll: (roll) => rolls.push(roll),
    socket: { on() {} },
    combat: { id: 'c', round: 1, currentTurn: 0, isActive: true, combatants: casts.map((cast) => ({ id: cast.id })) },
  };
}
table([], []);
const engine = await import('../scripts/roll-engine.mjs');

test('Aura of Protection reaches a nearby ally, and only within range', async () => {
  const paladin = character('pal', [klass('paladin', 6), feat('paladin', 'aura-of-protection')]);
  for (const [x, total] of [[100, '1d20 + 3'], [150, '1d20']]) {
    const ally = character('ally', [klass('fighter', 1)]);
    table([paladin, ally], [token('t-ally', 'ally'), token('t-pal', 'pal', x)]);
    await engine.srd5eRoll({ label: 'save', actor: ally, testType: 'saving-throw' });
    assert.equal(rolls[0].formula, total);
  }
});

test('Uncanny Dodge halves attack damage and spends the Reaction once', async () => {
  const rogue = character('rog', [klass('rogue', 5), feat('rogue', 'uncanny-dodge')]);
  table([rogue], [token('t', 'rog')], () => 'uncanny-dodge');
  await engine.applyDamageToTargets(11, 'slashing', ['t'], { attackDamage: true });
  assert.equal(rogue.systemData.resources.health.value, 35);
  await engine.applyDamageToTargets(11, 'slashing', ['t'], { attackDamage: true });
  assert.equal(rogue.systemData.resources.health.value, 24);
});

test('damage that is not from an attack offers no defensive reaction', async () => {
  const rogue = character('rog', [klass('rogue', 5), feat('rogue', 'uncanny-dodge')]);
  table([rogue], [token('t', 'rog')], () => 'uncanny-dodge');
  await engine.applyDamageToTargets(10, 'fire', ['t'], {});
  assert.equal(rogue.systemData.resources.health.value, 30);
});

test('Unarmed Strike uses the Martial Arts die and Dexterity', async () => {
  const monk = character('monk', [klass('monk', 5), feat('monk', 'martial-arts')]);
  table([monk], [token('t', 'monk')]);
  await engine.rollUnarmedDamage(monk, { critical: false });
  assert.equal(rolls[0].formula, '1d8 + 3');
});

test('Stunning Strike spends Focus, uses DC 14, stuns, and ends at the Monk\'s next turn', async () => {
  const monk = character('monk', [klass('monk', 5), feat('monk', 'stunning-strike'), feat('monk', 'monks-focus', { uses: { value: 5, max: 5 } })]);
  const foe = character('foe', []);
  const casts = [token('t-monk', 'monk'), token('t-foe', 'foe', 50)];
  table([monk, foe], casts, () => 'failure');
  const request = { actorId: 'monk', targetCastId: 't-foe', attackTurn: { combatId: 'c', round: 1, castId: 't-monk' } };
  assert.equal(await engine.useStunningStrike(request), true);
  assert.equal(rolls[0].meta.dc, 14);
  assert.equal(monk.items[2].data.uses.value, 4);
  assert.deepEqual(casts[1].statusMarkers, ['stunned']);
  assert.equal(await engine.useStunningStrike(request), false);
  Object.assign(Loom.combat, { round: 1, currentTurn: 1 });
  await engine.processCombatEffectsTurn(Loom.combat);
  assert.deepEqual(casts[1].statusMarkers, ['stunned']);
  Object.assign(Loom.combat, { round: 2, currentTurn: 0 });
  await engine.processCombatEffectsTurn(Loom.combat);
  assert.deepEqual(casts[1].statusMarkers, []);
});

test('Brutal Strike rolls its die at the target and slows it', async () => {
  const barbarian = character('bar', [klass('barbarian', 9), feat('barbarian', 'brutal-strike')]);
  const casts = [token('t-bar', 'bar'), token('t-foe', 'foe', 50)];
  table([barbarian, character('foe', [])], casts, () => 'hamstring');
  assert.equal(await engine.applyBrutalStrike({ actorId: 'bar', targetCastId: 't-foe', damageType: 'slashing', critical: true,
    attackTurn: { combatId: 'c', round: 1, castId: 't-bar' } }), true);
  assert.equal(rolls[0].formula, '2d10');
  assert.equal(casts[1].systemData.srd5eCombatEffects[0].type, 'hamstring');
});

test('spell features change the dispatched damage and healing', async () => {
  const wizard = character('wiz', [klass('wizard', 10), feat('wizard', 'empowered-evocation')]);
  table([wizard], [token('t', 'wiz')]);
  await engine.rollSpellDamage(wizard, { name: 'Test', data: { spellLevel: 3, school: 'evocation', sourceClassIdentifier: 'wizard', damage: { formula: '8d6', type: 'fire' } } }, { critical: false });
  assert.equal(rolls[0].formula, '8d6 + 4');
  const cleric = character('cle', [klass('cleric', 6), feat('cleric', 'disciple-of-life'), feat('cleric', 'blessed-healer')]);
  table([cleric], [token('t', 'cle')]);
  await engine.rollSpellHealing(cleric, { name: 'Test', data: { spellLevel: 1, sourceClassIdentifier: 'cleric', healing: { formula: '2d8' } } }, { slotLevel: 1 });
  assert.match(rolls[0].formula, /\+ 3$/);
  assert.equal(rolls[0].meta.srd5eHeal?.casterHealing ?? Object.values(rolls[0].meta).find((value) => value?.casterHealing)?.casterHealing, 3);
});
