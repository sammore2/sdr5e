import test from 'node:test';
import assert from 'node:assert/strict';
import { readSheetSettings, bannerStyle } from '../scripts/sheet-settings.mjs';

test('sheet settings fall back to defaults for missing or invalid values', () => {
  const s = readSheetSettings({ sheet: { bannerShade: 300, bannerTint: 'red', defaultTab: 'nope', rollMode: 'x' } });
  assert.equal(s.bannerShade, 100);
  assert.equal(s.bannerTint, '');
  assert.equal(s.defaultTab, 'main');
  assert.equal(s.rollMode, 'public');
  assert.equal(s.rollSkipDialog, false);
  assert.equal(bannerStyle(readSheetSettings({})), '');
});

test('banner style emits only the changed CSS variables', () => {
  const style = bannerStyle(readSheetSettings({ sheet: { banner: '/a "b".png', bannerPosition: 'bottom', bannerShade: 0, bannerTint: '#336699' } }));
  assert.match(style, /--sdrn-banner-img: url\("\/a b\.png"\)/);
  assert.match(style, /--sdrn-banner-pos: center bottom/);
  assert.match(style, /rgba\(14, 12, 10, 0\.000\) 0%/);
  assert.match(style, /--sdrn-banner-tint: linear-gradient\(#336699, #336699\)/);
});
