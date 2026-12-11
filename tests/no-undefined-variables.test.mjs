// A name used but never declared only fails when that line runs (castSpell's saveInfo broke every
// spell cast). ESLint's no-undef finds every such name across the ruleset without running it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';

const globals = { window: 'readonly', document: 'readonly', console: 'readonly', globalThis: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly', clearInterval: 'readonly', localStorage: 'readonly', structuredClone: 'readonly', fetch: 'readonly', URL: 'readonly', URLSearchParams: 'readonly', HTMLElement: 'readonly', Element: 'readonly', Event: 'readonly', CustomEvent: 'readonly', requestAnimationFrame: 'readonly', cancelAnimationFrame: 'readonly', navigator: 'readonly', crypto: 'readonly', performance: 'readonly', Node: 'readonly', MutationObserver: 'readonly', ResizeObserver: 'readonly', IntersectionObserver: 'readonly', DOMParser: 'readonly', Image: 'readonly', KeyboardEvent: 'readonly', MouseEvent: 'readonly', Blob: 'readonly', FileReader: 'readonly', getComputedStyle: 'readonly', queueMicrotask: 'readonly', AbortController: 'readonly', HTMLInputElement: 'readonly', HTMLSelectElement: 'readonly', HTMLTextAreaElement: 'readonly', DragEvent: 'readonly', Handlebars: 'readonly', process: 'readonly', Loom: 'readonly', sessionStorage: 'readonly', alert: 'readonly', confirm: 'readonly', CSS: 'readonly', DOMRect: 'readonly', SVGElement: 'readonly', HTMLButtonElement: 'readonly', atob: 'readonly', btoa: 'readonly', TextEncoder: 'readonly', TextDecoder: 'readonly', location: 'readonly', history: 'readonly', Intl: 'readonly' };

test('no script uses a variable that is never declared', async () => {
  const eslint = new ESLint({
    cwd: new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
    overrideConfigFile: true,
    overrideConfig: [{ files: ['**/*.mjs'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals }, rules: { 'no-undef': 'error' } }],
  });
  const results = await eslint.lintFiles(['scripts/**/*.mjs', 'srd5e.mjs']);
  assert.ok(results.length > 50, `linted ${results.length} files`);
  const problems = results.flatMap((result) => result.messages.map((message) => `${result.filePath.split(/[\\/]/).pop()}:${message.line} ${message.message}`));
  assert.deepEqual(problems, []);
});
