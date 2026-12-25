import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';

// The Loom serves its SDK to the browser; here every name imported from it is an empty stand-in.
const names = new Set(['api', 'default']);
for (const file of readdirSync(new URL('../scripts/', import.meta.url)).filter((f) => f.endsWith('.mjs'))) {
  const source = readFileSync(new URL(`../scripts/${file}`, import.meta.url), 'utf8');
  for (const [, list] of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\/_loom\/sdk\/index\.js'/g)) for (const name of list.split(',')) names.add(name.trim().split(/\s+as\s+/)[0]);
}
names.delete(''); names.delete('default');
const sdk = `const x = new Proxy(class {}, { get: (t, k) => (k in t ? t[k] : k === 'then' ? undefined : () => undefined) });${[...names].map((n) => `export { x as ${n} };`).join('')}`;
registerHooks({ resolve: (spec, ctx, next) => (spec === '/_loom/sdk/index.js' ? { url: `data:text/javascript,${encodeURIComponent(sdk)}`, shortCircuit: true } : next(spec, ctx)) });

globalThis.document ??= { addEventListener() {} };
globalThis.window ??= globalThis;
let cast;
const rolls = [];
window.Loom = { api: { get: async (url) => (url.startsWith('/cast/') ? cast : null) }, dispatchRoll: (roll) => rolls.push(roll), user: {} };
window.addEventListener ??= () => {};
const { listTileTests, rollTileTest } = await import('../scripts/tile-tests.mjs');

const token = (statusMarkers = []) => ({ id: 'c1', name: 'Goblin', isLinked: false, statusMarkers, systemData: {
  abilities: Object.fromEntries(['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k) => [k, { value: k === 'dex' ? 14 : 10 }])),
  sheet: { rollSkipDialog: true },
} });
const ask = (testId, difficulty = 12) => rollTileTest({ testId, tokenId: 'c1', difficulty, tag: 'T' });

test('every test has a name in both languages', () => {
  for (const lang of ['en', 'pt-BR']) {
    const texts = JSON.parse(readFileSync(new URL(`../lang/${lang}.json`, import.meta.url), 'utf8'));
    window.Loom.i18n = { localize: (key) => key.split('.').reduce((o, k) => o?.[k], texts) };
    const list = listTileTests();
    assert.equal(new Set(list.map((x) => x.id)).size, list.length);
    for (const entry of list) assert.ok(!/srd5e\./i.test(`${entry.group} ${entry.label}`), `${lang} ${entry.id}`);
  }
});

test('a saving throw is rolled with the token\'s own numbers and carries the tag', async () => {
  cast = token();
  rolls.length = 0;
  assert.equal(await ask('save:dex'), true);
  assert.equal(rolls[0].formula, '1d20 + 2');
  assert.equal(rolls[0].meta.tileTest, 'T');
  assert.equal(rolls[0].meta.dc, undefined, 'the difficulty is not shown to the player');
  assert.equal(await ask('skill:stealth'), true);
  assert.match(rolls[1].formula, /\+ 2$/);
});

test('conditions count: a paralyzed token fails, a restrained one rolls with disadvantage', async () => {
  rolls.length = 0;
  cast = token(['paralyzed']);
  assert.deepEqual(await ask('save:dex'), { passed: false });
  assert.equal(rolls.length, 0);
  cast = token(['restrained']);
  await ask('save:dex');
  assert.match(rolls[0].formula, /^2d20kl1/);
});

test('a passive score rolls nothing', async () => {
  cast = token();
  rolls.length = 0;
  assert.deepEqual(await ask('passive:perception', 10), { passed: true, total: 10 });
  assert.deepEqual(await ask('passive:perception', 11), { passed: false, total: 10 });
  assert.equal(rolls.length, 0);
});

// The roll engine keeps an interval alive, which would hold this process open.
test.after(() => setTimeout(() => process.exit(), 200));
