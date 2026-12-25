import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = ['srd5e.mjs', ...fs.readdirSync('scripts').filter((name) => name.endsWith('.mjs')).map((name) => `scripts/${name}`)]
  .map((file) => fs.readFileSync(file, 'utf8')).join('\n');

test('every card button rendered with data-srd5e-action is matched by a listener selector', () => {
  const rendered = new Set([...source.matchAll(/(?<!\[)data-srd5e-action="([\w-]+)"/g)].map((match) => match[1]));
  const selected = new Set([...source.matchAll(/\[data-srd5e-action=\\?"([\w-]+)\\?"\]/g)].map((match) => match[1]));
  assert.ok(rendered.size > 30);
  assert.deepEqual([...rendered].filter((action) => !selected.has(action)), []);
});
