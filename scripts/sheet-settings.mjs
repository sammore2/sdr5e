// Per-character sheet preferences (gear tab), stored at systemData.sheet.

export const DEFAULT_BANNER = '/marketplace/rulesets/srd5e/assets/images/banner-character.png';

export const BANNER_PRESETS = Object.freeze([
  { id: 'character', url: DEFAULT_BANNER },
  { id: 'alternative', url: '/marketplace/rulesets/srd5e/assets/images/header-alternative.png' },
  ...['ruins', 'map', 'portal', 'journal', 'dice', 'cards', 'lights', 'macro']
    .map((id) => ({ id, url: `/images/general-banners/${id}-banner.png` })),
]);

export const SHEET_TABS = Object.freeze(['main', 'actions', 'inventory', 'features', 'spells', 'effects', 'details']);
export const ROLL_MODES = Object.freeze(['public', 'gmroll', 'blindroll', 'selfroll']);
const POSITIONS = { top: 'center top', center: 'center center', bottom: 'center bottom' };

const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

export function readSheetSettings(systemData) {
  const s = systemData?.sheet || {};
  const shade = Number(s.bannerShade);
  return {
    banner: typeof s.banner === 'string' ? s.banner.trim() : '',
    bannerPosition: pick(s.bannerPosition, Object.keys(POSITIONS), 'top'),
    bannerShade: Number.isFinite(shade) ? Math.min(100, Math.max(0, Math.round(shade))) : 55,
    bannerTint: /^#[0-9a-f]{6}$/i.test(s.bannerTint || '') ? s.bannerTint : '',
    defaultTab: pick(s.defaultTab, SHEET_TABS, 'main'),
    startUnlocked: s.startUnlocked === true,
    rollMode: pick(s.rollMode, ROLL_MODES, 'public'),
    rollSkipDialog: s.rollSkipDialog === true,
  };
}

/** CSS custom properties for .sdrn-header; empty when every banner option is at its default. */
export function bannerStyle(settings) {
  const vars = [];
  if (settings.banner) vars.push(`--sdrn-banner-img: url("${settings.banner.replace(/["\\]/g, '')}")`);
  if (settings.bannerPosition !== 'top') vars.push(`--sdrn-banner-pos: ${POSITIONS[settings.bannerPosition]}`);
  if (settings.bannerShade !== 55) {
    const d = settings.bannerShade / 100;
    const stop = (a) => `rgba(14, 12, 10, ${Math.min(1, a).toFixed(3)})`;
    vars.push(`--sdrn-banner-shade: linear-gradient(180deg, ${stop(d * 0.45)} 0%, ${stop(d)} 60%, ${stop(d + 0.35)} 100%)`);
  }
  if (settings.bannerTint) vars.push(`--sdrn-banner-tint: linear-gradient(${settings.bannerTint}, ${settings.bannerTint})`);
  return vars.join('; ');
}
