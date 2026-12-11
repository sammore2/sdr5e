import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attachSideTabs } from '../scripts/side-tabs.mjs';

test('re-render keeps the floating tab dock instead of swapping it (no flicker)', () => {
  let removed = false;
  const freshNav = { remove() { removed = true; } };
  const win = { querySelector: () => freshNav };
  const dock = { isConnected: true };
  const sheet = { element: win, _sideTabsEl: dock, _sideTabsWin: win };

  attachSideTabs(sheet, () => {});

  assert.equal(removed, true, 'the fresh copy from the template is dropped');
  assert.equal(sheet._sideTabsEl, dock, 'the dock on screen stays');
});

test('a dock left over from another window is not reused', () => {
  let removed = false;
  const freshNav = { remove() { removed = true; } };
  const win = { querySelector: () => freshNav, parentElement: null };
  const oldDock = { isConnected: true, remove() {} };
  const sheet = { element: win, _sideTabsEl: oldDock, _sideTabsWin: {} };
  globalThis.cancelAnimationFrame ??= () => {};

  attachSideTabs(sheet, () => {});

  assert.equal(removed, false, 'the fresh nav is not thrown away');
  assert.equal(sheet._sideTabsEl, null, 'the stale dock is removed');
});
