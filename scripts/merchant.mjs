// Merchant rules, free of DOM and API so they run under node --test.
// SRD 5.2 "Equipment": "Equipment fetches half its cost when sold. In contrast, trade goods and valuables—like gems
// and art objects—retain their full value in the marketplace."

export const COIN_CP = Object.freeze({ cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 });
const COINS_DESC = ['pp', 'gp', 'ep', 'sp', 'cp'];

/** Item types a merchant can stock and trade. */
export const MERCHANT_ITEM_TYPES = Object.freeze(['weapon', 'armor', 'item', 'consumable', 'tool', 'loot', 'container']);

/** Display order of shop category tabs; 'magic' groups any item with a rarity. */
export const SHOP_CATEGORIES = Object.freeze(['weapon', 'armor', 'consumable', 'tool', 'item', 'container', 'loot', 'magic']);

export function isMagicalItem(item) {
  if (item?.magical === true) return true;
  const data = dataOf(item);
  return Boolean(data.rarity || data.properties?.magical);
}

export function shopCategoryOf(entry) {
  return isMagicalItem(entry) ? 'magic' : (entry?.type || 'item');
}

/** Builds visible category tabs (hidden when fewer than 2 categories exist) and resolves the active tab. */
export function buildShopCategories(entries, activeCategory, labels = {}) {
  const counts = {};
  for (const entry of entries || []) {
    const cat = shopCategoryOf(entry);
    counts[cat] = (counts[cat] || 0) + 1;
  }
  const present = SHOP_CATEGORIES.filter((cat) => counts[cat] > 0);
  if (present.length < 2) return { active: 'all', categories: [] };
  const active = present.includes(activeCategory) ? activeCategory : 'all';
  return {
    active,
    categories: [
      { id: 'all', label: labels.all || 'All', count: entries.length, active: active === 'all' },
      ...present.map((id) => ({ id, label: labels[id] || id, count: counts[id], active: active === id })),
    ],
  };
}

export function filterShopEntries(entries, activeCategory) {
  if (!activeCategory || activeCategory === 'all') return entries || [];
  return (entries || []).filter((entry) => shopCategoryOf(entry) === activeCategory);
}

export const DEFAULT_MERCHANT = Object.freeze({ enabled: false, buyRate: 100, sellRate: 50 });

export function merchantConfig(systemData) {
  const m = systemData?.merchant || {};
  const rate = (value, fallback) => (Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : fallback);
  return { enabled: m.enabled === true, buyRate: rate(m.buyRate, 100), sellRate: rate(m.sellRate, 50) };
}

const dataOf = (item) => item?.system || item?.data || {};

/** {gp, sp, cp, ...} → copper pieces. */
export function priceToCp(price) {
  if (!price || typeof price !== 'object') return Math.max(0, Math.round(Number(price) || 0) * 100);
  return Object.entries(COIN_CP).reduce((sum, [coin, value]) => sum + Math.max(0, Number(price[coin]) || 0) * value, 0);
}

/** Copper pieces → a wallet in GP, SP and CP (the coins a merchant pays out). */
export function cpToCoins(cp) {
  const total = Math.max(0, Math.round(cp));
  return { pp: 0, gp: Math.floor(total / 100), ep: 0, sp: Math.floor((total % 100) / 10), cp: total % 10 };
}

export const walletCp = (currency) => priceToCp(currency || {});

/** The coins an actor has. A character keeps them where its sheet shows them (`details.gp.value`); the others in `currency`. */
export function moneyOf(actor) {
  const sd = actor?.systemData || {};
  if (actor?.type !== 'character') return sd.currency || {};
  return Object.fromEntries(COINS_DESC.map((coin) => [coin, Number(sd.details?.[coin]?.value) || 0]));
}

/** The `systemData` patch that sets an actor's coins, in the same place `moneyOf` reads them. */
export function moneyPatch(actor, currency) {
  if (actor?.type !== 'character') return { currency };
  return { details: Object.fromEntries(COINS_DESC.map((coin) => [coin, { value: Number(currency?.[coin]) || 0 }])) };
}

/** Pays `costCp` from a wallet. Keeps the largest coins it can, and gives the change in SP and CP. null if short. */
export function spendFromWallet(currency, costCp) {
  const have = Object.fromEntries(COINS_DESC.map((coin) => [coin, Math.max(0, Math.floor(Number(currency?.[coin]) || 0))]));
  const total = walletCp(have);
  if (costCp > total) return null;
  let remaining = total - costCp;
  const result = {};
  for (const coin of COINS_DESC) {
    result[coin] = Math.min(have[coin], Math.floor(remaining / COIN_CP[coin]));
    remaining -= result[coin] * COIN_CP[coin];
  }
  result.sp += Math.floor(remaining / 10);
  result.cp += remaining % 10;
  return result;
}

/** Adds `cp` to a wallet as GP, SP and CP. */
export function addToWallet(currency, cp) {
  const add = cpToCoins(cp);
  const result = {};
  for (const coin of COINS_DESC) result[coin] = Math.max(0, Math.floor(Number(currency?.[coin]) || 0)) + (add[coin] || 0);
  return result;
}

/** What a player pays the merchant for one unit; 0 means not for sale. */
export function unitBuyCp(item, config) {
  return Math.round(priceToCp(dataOf(item).price) * (config.buyRate / 100));
}

/** What the merchant pays for one unit: valuables (loot) keep full value, other goods the merchant's rate. */
export function unitSellCp(item, config) {
  const full = priceToCp(dataOf(item).price);
  return (item?.type === 'loot') ? full : Math.round(full * (config.sellRate / 100));
}

/** "1 PO 5 PP" style label from copper pieces, with coin abbreviations from `labels`. */
export function formatCp(cp, labels = { gp: 'GP', sp: 'SP', cp: 'CP' }) {
  const { gp, sp, cp: c } = cpToCoins(cp);
  const parts = [];
  if (gp) parts.push(`${gp.toLocaleString()} ${labels.gp}`);
  if (sp) parts.push(`${sp} ${labels.sp}`);
  if (c || !parts.length) parts.push(`${c} ${labels.cp}`);
  return parts.join(' ');
}

const sameStack = (a, b) => a.type === b.type && String(a.name).trim().toLowerCase() === String(b.name).trim().toLowerCase();
const stackable = (item) => ['item', 'consumable', 'loot'].includes(item.type);

/**
 * Plans a purchase. Returns { ok:false, reason } or { ok:true, cost, buyerCurrency, merchantCurrency, stockQuantity,
 * buyerStack } where buyerStack is the buyer's existing stack to grow (or null to create a new item).
 */
export function planPurchase({ merchant, buyer, itemId, quantity }) {
  const config = merchantConfig(merchant?.systemData);
  if (!config.enabled) return { ok: false, reason: 'NotMerchant' };
  const qty = Math.floor(Number(quantity) || 0);
  if (qty < 1) return { ok: false, reason: 'InvalidQuantity' };
  const item = (merchant.items || []).find((entry) => entry.id === itemId && MERCHANT_ITEM_TYPES.includes(entry.type));
  if (!item) return { ok: false, reason: 'ItemGone' };
  const stock = Math.floor(Number(dataOf(item).quantity) || 0);
  if (stock < qty) return { ok: false, reason: 'NotEnoughStock', stock };
  const unit = unitBuyCp(item, config);
  if (unit <= 0) return { ok: false, reason: 'NotForSale' };
  const cost = unit * qty;
  const buyerCurrency = spendFromWallet(moneyOf(buyer), cost);
  if (!buyerCurrency) return { ok: false, reason: 'NotEnoughMoney', cost };
  const buyerStack = stackable(item) ? (buyer.items || []).find((entry) => sameStack(entry, item)) || null : null;
  return {
    ok: true, item, cost, quantity: qty, buyerCurrency, buyerStack,
    merchantCurrency: addToWallet(moneyOf(merchant), cost),
    stockQuantity: stock - qty,
  };
}

/** Plans a sale to the merchant. Same shape as planPurchase, mirrored. */
export function planSale({ merchant, seller, itemId, quantity }) {
  const config = merchantConfig(merchant?.systemData);
  if (!config.enabled) return { ok: false, reason: 'NotMerchant' };
  const qty = Math.floor(Number(quantity) || 0);
  if (qty < 1) return { ok: false, reason: 'InvalidQuantity' };
  const item = (seller?.items || []).find((entry) => entry.id === itemId && MERCHANT_ITEM_TYPES.includes(entry.type));
  if (!item) return { ok: false, reason: 'ItemGone' };
  const owned = Math.max(1, Math.floor(Number(dataOf(item).quantity) || 1));
  if (owned < qty) return { ok: false, reason: 'NotEnoughStock', stock: owned };
  const unit = unitSellCp(item, config);
  if (unit <= 0) return { ok: false, reason: 'NoValue' };
  const payout = unit * qty;
  const merchantCurrency = spendFromWallet(moneyOf(merchant), payout);
  if (!merchantCurrency) return { ok: false, reason: 'MerchantShort', cost: payout };
  return {
    ok: true, item, cost: payout, quantity: qty, merchantCurrency,
    sellerCurrency: addToWallet(moneyOf(seller), payout),
    sellerQuantity: owned - qty,
    merchantStack: (merchant.items || []).find((entry) => sameStack(entry, item)) || null,
  };
}

/** True when `userId` owns the actor (level 3). Mirrors the server's canEdit (permissions.ts levelFromMap). */
export function userOwnsActor(actor, userId) {
  if (!actor || !userId) return false;
  let ownership = actor.ownership;
  if (typeof ownership === 'string') {
    try { ownership = JSON.parse(ownership); } catch { ownership = {}; }
  }
  if (!ownership || !Object.keys(ownership).length) return false;
  const userLevel = Number(ownership[userId] ?? 0);
  const level = userLevel >= 1 ? userLevel : Number(ownership.default) || 0;
  return level >= 3;
}
