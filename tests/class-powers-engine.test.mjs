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


const spell = (id, name, data) => ({ id, name, type: 'spell', data });
const weapon = (id, data) => ({ id, name: id, type: 'weapon', data: { equipped: true, damage: { formula: '1d8', type: 'slashing' }, ...data } });

test('Turn Undead spends Channel Divinity, sears, and ends on damage', async () => {
  const cleric = character('cle', [klass('cleric', 5), feat('cleric', 'canalizar-divindade', { uses: { value: 2, max: 2 } }), feat('cleric', 'fulminar-mortos-vivos')]);
  const zombie = character('zom', []); zombie.systemData.details.creatureType = 'undead';
  const guard = character('gua', []); guard.systemData.details.creatureType = 'humanoid';
  const casts = [token('t-cle', 'cle'), token('t-zom', 'zom'), token('t-gua', 'gua')];
  let first = true;
  table([cleric, zombie, guard], casts, () => { if (first) { first = false; return 'turn'; } return 'failure'; });
  Loom.user.targets = [{ id: 't-zom' }, { id: 't-gua' }];
  assert.equal(await engine.activateFeature(cleric, cleric.items[1]), true);
  assert.equal(cleric.items[1].data.uses.value, 1);
  assert.ok(zombie.systemData.resources.health.value < 40);
  assert.deepEqual(casts[1].statusMarkers, ['frightened', 'incapacitated']);
  assert.deepEqual(casts[2].statusMarkers, []);
  await engine.applyDamageToTargets(1, 'fire', ['t-zom']);
  assert.deepEqual(casts[1].statusMarkers, []);
});

test('Overchannel maximizes one spell and hurts from the second use', async () => {
  const wizard = character('wiz', [klass('wizard', 14), feat('wizard', 'sobrecarga')]);
  table([wizard], [token('t', 'wiz')], () => true);
  const fireball = spell('f', 'Bola de Fogo', { spellLevel: 3, sourceClassIdentifier: 'wizard', damage: { formula: '8d6', type: 'fire' } });
  await engine.activateFeature(wizard, wizard.items[1]);
  await engine.rollSpellDamage(wizard, fireball, { critical: false });
  assert.deepEqual(rolls.map((roll) => roll.formula), ['48']);
  await engine.rollSpellDamage(wizard, fireball, { critical: false });
  assert.equal(rolls[1].formula, '8d6');
  await engine.activateFeature(wizard, wizard.items[1]);
  await engine.rollSpellDamage(wizard, fireball, { critical: false });
  assert.deepEqual(rolls.slice(2).map((roll) => roll.formula), ['6d12', '48']);
});

test('Peerless Skill keeps the die on failure; Own Luck spends its use', async () => {
  const hero = character('her', [klass('bard', 14), klass('warlock', 6), feat('bard', 'peerless-skill'),
    feat('bard', 'bardic-inspiration', { uses: { value: 3, max: 3 } }),
    feat('warlock', 'dark-ones-own-luck', { description: 'You can use this feature a number of times equal to your Charisma modifier (minimum of once), and you regain all expended uses when you finish a Long Rest.' })]);
  table([hero], [token('t', 'her')]);
  await engine.srd5eRoll({ label: 'check', actor: hero, testType: 'ability-check', dc: 90 });
  assert.deepEqual(rolls[0].meta.srd5eSelfInterventions, ['peerless-skill', 'dark-ones-own-luck']);
  const failed = { total: 2, meta: { actorId: 'her', srd5eTestType: 'ability-check', dc: 90 } };
  assert.equal(await engine.useSelfIntervention(failed, 'peerless-skill'), true);
  assert.equal(hero.items[3].data.uses.value, 3);
  assert.equal(await engine.useSelfIntervention({ ...failed, meta: { ...failed.meta, dc: 3 } }, 'peerless-skill'), true);
  assert.equal(hero.items[3].data.uses.value, 2);
  assert.equal(await engine.useSelfIntervention(failed, 'dark-ones-own-luck'), true);
  assert.deepEqual(hero.items[4].data.uses, { max: 3, value: 2, recovery: 'lr', auto: true });
});

test('a subclass feature known only by its text gets a use pool', async () => {
  const druid = character('dru', [klass('druid', 10), feat('druid', 'passo-lunar', { description: '<p>Você pode usar essa característica um número de vezes igual ao seu modificador de Sabedoria (mínimo de uma vez) e restaura todos os usos gastos ao comple- tar um Descanso Longo.</p>' })]);
  table([druid], [token('t', 'dru')]);
  for (const left of [2, 1, 0]) {
    assert.equal(await engine.activateFeature(druid, druid.items[1]), true);
    assert.equal(druid.items[1].data.uses.value, left);
  }
  assert.equal(await engine.activateFeature(druid, druid.items[1]), false);
});

test('Fighting Styles change attack, damage and unarmed dice, in Portuguese too', async () => {
  const sword = weapon('sword', { rangeType: 'melee' });
  const fighter = character('fig', [klass('fighter', 1), sword, { id: 'd', type: 'feat', data: { identifier: 'duelismo' } }]);
  table([fighter], [token('t', 'fig')]);
  await engine.rollWeaponDamage(fighter, sword, { critical: false });
  assert.equal(rolls[0].formula, '1d8 + 2');
  const bow = weapon('bow', { rangeType: 'ranged' });
  const archer = character('arc', [klass('fighter', 1), bow]);
  table([archer], [token('t', 'arc')]);
  const total = () => rolls.at(-1).formula.match(/\d+/g).slice(2).reduce((sum, value) => sum + Number(value), 0);
  await engine.rollWeaponAttack(archer, bow); const before = total();
  archer.items.push({ id: 'a', type: 'feat', data: { identifier: 'arquearia' } });
  await engine.rollWeaponAttack(archer, bow);
  assert.equal(total() - before, 2);
  const brawler = character('bra', [klass('fighter', 1), { id: 'u', type: 'feat', data: { identifier: 'combate-desarmado' } }]);
  table([brawler], [token('t', 'bra')]);
  await engine.rollUnarmedDamage(brawler, { critical: false });
  assert.match(rolls[0].formula, /^1d8/);
});

test('Precise Hunter and Relentless Hunter follow Hunter\'s Mark', async () => {
  const mark = spell('hm', 'Marca do Predador', { spellLevel: 1 });
  const sword = weapon('sword', { rangeType: 'melee' });
  const ranger = character('ran', [klass('ranger', 17), feat('ranger', 'precise-hunter'), feat('ranger', 'relentless-hunter'), mark, sword]);
  Object.assign(ranger.systemData.resources, { concentrating: true, concentratingOn: 'hm' });
  table([ranger, character('foe', [])], [token('t-ran', 'ran'), token('t-foe', 'foe')], () => 'none');
  Loom.user.targets = [{ id: 't-foe' }];
  assert.equal(await engine.activateFeature(ranger, ranger.items[1]), true);
  await engine.rollWeaponAttack(ranger, sword);
  assert.match(rolls[0].formula, /^2d20/);
  rolls.length = 0;
  await engine.applyDamageToTargets(5, 'fire', ['t-ran']);
  assert.equal(rolls.length, 0);
  assert.equal(ranger.systemData.resources.concentrating, true);
});

test('warlock powers, Metamagic and Cutting Words spend the right resource', async () => {
  const warlock = character('war', [klass('warlock', 14), feat('warlock', 'fiendish-resilience'), feat('warlock', 'hurl-through-hell', { description: "Once you use this feature, you can't use it again until you finish a Long Rest unless you expend a slot." })]);
  const casts = [token('t-war', 'war'), token('t-foe', 'foe')];
  table([warlock, character('foe', [], 200)], casts, () => 'cold'); // 8d10 must not drop the target
  Loom.user.targets = [{ id: 't-foe' }];
  await engine.activateFeature(warlock, warlock.items[1]);
  assert.deepEqual(engine.getItemTraits(warlock.items).dr, ['cold']);
  globalThis.answerDialog = async () => 'failure';
  assert.equal(await engine.activateFeature(warlock, warlock.items[2]), true);
  assert.equal(warlock.items[2].data.uses.value, 0);
  assert.deepEqual(casts[1].statusMarkers, ['incapacitated']);
  const sorcerer = character('sor', [klass('sorcerer', 2), feat('sorcerer', 'metamagic', { selectedMetamagic: ['heightened-spell'] })]);
  sorcerer.systemData.resources.primary = { label: 'Sorcery Points', value: 2, max: 2 };
  table([sorcerer], [token('t', 'sor')], () => 'heightened-spell');
  assert.equal(await engine.activateFeature(sorcerer, sorcerer.items[1]), true);
  assert.equal(sorcerer.systemData.resources.primary.value, 0);
  const bard = character('bar', [klass('bard', 3), feat('bard', 'cutting-words'), feat('bard', 'bardic-inspiration', { uses: { value: 1, max: 3 } })]);
  table([bard], [token('t', 'bar')]);
  assert.equal(await engine.activateFeature(bard, bard.items[1]), true);
  assert.equal(bard.items[2].data.uses.value, 0);
  assert.equal(await engine.activateFeature(bard, bard.items[1]), false);
});

test('Defense, Alert and a shadow-ambush Ranger change derived values', async () => {
  const { prepCharacter } = await import('../scripts/prepare-data.mjs');
  const derive = (items) => { const actor = character('x', [klass('ranger', 5), { id: 'arm', type: 'armor', data: { equipped: true, armorType: 'light', acValue: 1 } }, ...items]); prepCharacter(actor.systemData, actor.items); return actor.systemData.attributes; };
  const base = derive([]);
  const next = derive([{ id: 'd', type: 'feat', data: { identifier: 'defensivo' } }, { id: 'a', type: 'feat', data: { identifier: 'alerta' } }, feat('ranger', 'emboscador-das-sombras')]);
  assert.equal(next.da.value - base.da.value, 1);
  assert.equal(next.initiative.total - base.initiative.total, 6);
});

test('a worn magic item gets the equip button; a plain or carried one does not', async () => {
  const { isEquippable } = await import('../scripts/effects.mjs');
  assert.equal(isEquippable('item', { effects: [{ requiresEquipped: true }] }), true);
  assert.equal(isEquippable('item', { bonuses: { traits: { dr: ['cold'] } } }), true);
  assert.equal(isEquippable('item', { effects: [{ transfer: true }] }), false);
  assert.equal(isEquippable('item'), false);
  assert.equal(isEquippable('armor', {}), true);
});

test('a magic item only gives its resistance while equipped', () => {
  const boots = (equipped) => ({ type: 'item', data: { equipped, bonuses: { traits: { dr: ['cold'] } } } });
  assert.equal(engine.getItemTraits([boots(false)]), null);
  assert.deepEqual(engine.getItemTraits([boots(true)]).dr, ['cold']);
});

test('a spell save halves, negates or ignores the damage as its text says', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const pack = new DatabaseSync(new URL('../packs/spells.sqlite', import.meta.url), { readOnly: true });
  const packSpell = (name) => {
    const data = JSON.parse(pack.prepare('select data from entries where name = ?').get(name).data);
    return spell(name, name, data.system || data);
  };
  const caster = character('cas', []); caster.systemData.details.level = 1;
  const meta = async (name, options = {}) => {
    table([caster], [token('t', 'cas')]);
    await engine.rollSpellDamage(caster, packSpell(name), { critical: false, ...options });
    return rolls[0].meta;
  };
  const damageTaken = async (name, saved, items = []) => {
    const { srd5eDamage: damage } = await meta(name);
    const target = character('tar', items, 40);
    table([target], [token('t-tar', 'tar')]);
    await engine.applyDamageToTargets(20, damage.type, ['t-tar'], { halfOnSave: saved, saveAbility: damage.saveAbility,
      halfOnSuccessfulSave: damage.halfOnSuccessfulSave, saveNegates: damage.saveNegates,
      components: damage.components?.map((component) => ({ type: component.type, amount: 10 })) });
    return 40 - target.systemData.resources.health.value;
  };
  for (const name of ['Fire Bolt', 'Magic Missile', 'Heat Metal']) assert.equal((await meta(name)).srd5eDamage.saveAbility, undefined, name);
  for (const name of ['Fireball', 'Thunderwave', 'Moonbeam', 'Wall of Ice', 'Tsunami']) {
    assert.equal((await meta(name)).isHalfOnSave, undefined, name); // a new card starts unsaved
    assert.equal(await damageTaken(name, false), 20, name);
    assert.equal(await damageTaken(name, true), 10, name);
  }
  assert.equal(await damageTaken('Acid Splash', false), 20);
  assert.equal(await damageTaken('Acid Splash', true), 0);
  assert.equal(await damageTaken('Ice Knife', true), 10); // the shard hit; only the cold burst is avoided
  const evasion = [klass('rogue', 7), feat('rogue', 'evasion')];
  assert.equal(await damageTaken('Fireball', false, evasion), 10);
  assert.equal(await damageTaken('Fireball', true, evasion), 0);
});

test('every SRD monster action that says "Half damage" is read as half on save', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { statBlockItems } = await import('../scripts/monster-statblock.mjs');
  const pack = new DatabaseSync(new URL('../packs/monsters.sqlite', import.meta.url), { readOnly: true });
  const actions = pack.prepare('select data from entries').all().flatMap(({ data }) => statBlockItems(JSON.parse(data).statBlock));
  const half = actions.filter((action) => /Success: Half damage/.test(action.data.description));
  assert.ok(half.length >= 79);
  assert.deepEqual(half.filter((action) => !action.data.monster.halfOnSave).map((action) => action.name), []);
});

test('the chat card Save button obeys the target conditions and Exhaustion', async () => {
  const guard = character('gua', []); // Dexterity 16, not proficient: +3
  const saveOf = async (cast) => {
    table([guard], [cast]);
    Loom.user.targets = [{ id: cast.id }];
    await engine.rollSpellSave('dex', 15);
  };
  await saveOf({ ...token('t', 'gua'), statusMarkers: ['paralyzed'] });
  assert.equal(rolls.length, 0);
  assert.match(posts[0].content, /automatic failure/);
  await saveOf({ ...token('t', 'gua'), statusMarkers: ['restrained'] });
  assert.match(rolls[0].formula, /^2d20kl1/);
  // Unlinked token: its own marker counts, the base actor's does not.
  await saveOf({ ...token('t', 'gua'), isLinked: false, statusMarkers: ['stunned'], systemData: structuredClone(guard.systemData) });
  assert.equal(rolls.length, 0);
  guard.systemData.resources.exhaustion = 2;
  await saveOf(token('t', 'gua'));
  assert.equal(rolls[0].formula, '1d20 - 1'); // +3 save, -4 Exhaustion
});

test('Petrified resists every damage type', () => {
  assert.deepEqual(engine.getTraits({ traits: {} }, 'character', [], ['petrified']).dr, ['all']);
  assert.deepEqual(engine.getTraits({ traits: { dr: ['fire'] } }, 'character', [], []).dr, ['fire']);
});

test('spell healing comes from the spell text and never from a mention of Hit Points', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const pack = new DatabaseSync(new URL('../packs/spells.sqlite', import.meta.url), { readOnly: true });
  const data = (name) => ({ ...JSON.parse(pack.prepare('select data from entries where name = ?').get(name).data), name });
  const heal = (name, slotLevel) => engine.resolveSpellHealingFormula(data(name), { slotLevel, abilityMod: 3 });
  for (const name of ['Chill Touch', 'Beacon of Hope', 'Vampiric Touch']) assert.equal(engine.isSpellHealingItem(data(name), name), false, name);
  assert.equal(heal('Regenerate', 7), '4d8 + 15');
  assert.equal(heal('Prayer of Healing', 3), '3d8');
  assert.equal(heal('Conjure Celestial', 8), '5d12 + 3');
  const caster = character('cas', []); caster.systemData.details.level = 11;
  table([caster], [token('t', 'cas')]);
  await engine.rollSpellDamage(caster, spell('x', 'Conjure Elemental', data('Conjure Elemental')), { critical: false, castAtLevel: 6 });
  assert.equal(rolls[0]?.formula.replace(/\s/g, ''), '8d8+1d8');
});

test('a magic weapon rolls its bonus and extra dice, and spell-save items give Advantage', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const pack = new DatabaseSync(new URL('../packs/magic-items.sqlite', import.meta.url), { readOnly: true });
  const data = (name) => JSON.parse(pack.prepare('select data from entries where name = ?').get(name).data);
  const hero = character('her', []);
  const dragon = { ...character('dra', []), type: 'npc' }; dragon.systemData.details.type = 'undead';
  table([hero, dragon], [token('t', 'dra')]);
  Loom.user.targets = [{ id: 't' }];
  const weapon = (name) => ({ id: 'w', type: 'weapon', name, system: { ...data(name), equipped: true } });
  await engine.rollWeaponDamage(hero, weapon('Mace of Disruption'), { critical: false });
  assert.deepEqual(rolls[0].meta.srd5eDamage.components.map(({ type, formula }) => [type, formula.replace(/^1d6.*/, '1d6')]),
    [['bludgeoning', '1d6'], ['radiant', '2d6']]);
  rolls.length = 0;
  assert.equal(await engine.rollWeaponDamage(hero, weapon('Flame Tongue'), { critical: false }), null); // no base weapon yet
  assert.equal(rolls.length, 0);

  const mantle = { id: 'm', type: 'item', name: 'Mantle', system: { ...data('Mantle of Spell Resistance'), equipped: true } };
  const guard = character('gua', [mantle]);
  table([guard], [token('t', 'gua')]);
  Loom.user.targets = [{ id: 't' }];
  await engine.rollSpellSave('dex', 15, true);
  assert.match(rolls[0].formula, /^2d20kh1/);
  rolls.length = 0;
  await engine.rollSpellSave('dex', 15);
  assert.match(rolls[0].formula, /^1d20/);
});

test('rays, darts, saves per target, cover and life drain reach the real rolls', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { recordSaveOutcome } = await import('../scripts/spell-targeting.mjs');
  const pack = new DatabaseSync(new URL('../packs/spells.sqlite', import.meta.url), { readOnly: true });
  const packSpell = (name, extra = {}) => {
    const data = JSON.parse(pack.prepare('select data from entries where name = ?').get(name).data);
    return spell(name, name, { ...(data.system || data), ...extra });
  };
  const caster = character('cas', [], 10);
  const one = character('one', []); const two = character('two', []);
  const casts = [token('t-cas', 'cas'), token('t-one', 'one'), token('t-two', 'two')];
  const asked = [];
  // The fake document has no real inputs: Roll keeps the values the dialog starts with.
  const accept = (options) => { asked.push(options); return options.buttons.at(-1).callback(); };
  const start = (targets, answer = accept) => {
    table([caster, one, two], casts, answer); asked.length = 0;
    document.createElement = () => ({ append() {}, setAttribute() {}, options: [], value: '' });
    Loom.user.targets = targets.map((id) => ({ id, name: id }));
  };

  start(['t-one', 't-two'], (options) => (/^SRD5E.Cover/.test(options.window.title) ? 'none' : accept(options)));
  await engine.rollSpellAttack(caster, packSpell('Scorching Ray'), { castAtLevel: 3 });
  assert.deepEqual(rolls.map((roll) => roll.meta.targets[0].castId), ['t-one', 't-one', 't-two', 't-two']);
  assert.match(rolls[3].meta.label, /\(4\/4\)$/);

  start(['t-one', 't-two']);
  await engine.rollSpellDamage(caster, packSpell('Magic Missile'), { castAtLevel: 1, critical: false });
  assert.deepEqual(rolls.map((roll) => [roll.formula, roll.meta.srd5eDamage.targetId]), [['2d4 + 2', 't-one'], ['1d4 + 1', 't-two']]);

  // One damage roll of the spell gets the Evocation bonus.
  caster.items = [klass('wizard', 10), feat('wizard', 'empowered-evocation')];
  start(['t-one', 't-two']);
  await engine.rollSpellDamage(caster, packSpell('Magic Missile', { sourceClassIdentifier: 'wizard' }), { castAtLevel: 1, critical: false });
  assert.deepEqual(rolls.map((roll) => roll.formula), ['2d4 + 2 + 4', '1d4 + 1']);
  start(['t-one'], () => false);
  await engine.rollSpellDamage(caster, packSpell('Scorching Ray', { sourceClassIdentifier: 'wizard' }), { castAtLevel: 2, critical: false, targetBound: true, targetId: 't-one' });
  assert.equal(rolls[0].formula, '2d6');
  caster.items = [];

  start(['t-one', 't-two']);
  recordSaveOutcome({ source: 'card', castId: 't-two', dc: 15 }, 18);
  const saved = await engine.chooseSavedTargets('card', false);
  assert.deepEqual(saved, ['t-two']);
  await engine.applyDamageToTargets(20, 'fire', undefined, { savedTargetIds: saved, saveAbility: 'dex', halfOnSuccessfulSave: true });
  assert.deepEqual([one, two].map((actor) => actor.systemData.resources.health.value), [20, 30]);
  start(['t-one']);
  assert.equal(await engine.chooseSavedTargets('other', false), undefined);

  casts[1].statusMarkers = ['cover-half'];
  start(['t-one'], () => 'half');
  await engine.rollSpellSave('dex', 15, true, { source: 'card' });
  assert.equal(rolls[0].formula, '1d20 + 5'); // Dexterity +3, Half Cover +2
  assert.deepEqual(rolls[0].meta.srd5eSave, { ability: 'dex', dc: 15, source: 'card', castId: 't-one' });
  start(['t-one'], () => 'half');
  await engine.rollSpellSave('dex', 15, true, { ignoresCover: true });
  assert.equal(rolls[0].formula, '1d20 + 3');

  start(['t-one']);
  await engine.rollSpellDamage(caster, packSpell('Vampiric Touch'), { castAtLevel: 4, critical: false });
  assert.equal(rolls[0].formula, '3d6 + 1d6');
  assert.deepEqual(rolls[0].meta.srd5eDamage.drain, { id: 'cas', isActor: true });
  casts[0].isLinked = false;
  await engine.rollSpellDamage(caster, packSpell('Vampiric Touch'), { castAtLevel: 3, critical: false });
  assert.deepEqual(rolls[1].meta.srd5eDamage.drain, { id: 't-cas' });
});
