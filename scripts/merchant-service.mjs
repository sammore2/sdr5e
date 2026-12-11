// Shop transport and execution.
//
// A player may not write to a merchant NPC (the server allows only its owners), and a ruleset gets no socket channel
// (the server relays addonSocket only for addons). So a request travels through the buyer's own actor: the player
// writes `systemData.shop.request`, every GM client receives the `updateActor` hook, a GM client runs the trade with
// its own rights, and writes `systemData.shop.response` back. Only someone who can edit the buyer can place a request,
// and the buyer is always that actor, so a player can only spend their own character's money.
import { api, LoomHooks } from '/_loom/sdk/index.js';
import {
  MERCHANT_ITEM_TYPES, merchantConfig, planPurchase, planSale, unitBuyCp, unitSellCp, formatCp,
} from './merchant.mjs';

const RESPONSE_TIMEOUT_MS = 15000;
const localize = (key) => window.Loom?.i18n?.localize?.(key) || key;
const coinLabels = () => ({ gp: localize('SDR5E.Shop.CoinGp'), sp: localize('SDR5E.Shop.CoinSp'), cp: localize('SDR5E.Shop.CoinCp') });
const dataOf = (item) => item?.system || item?.data || {};
const parse = (value) => (typeof value === 'string' ? (() => { try { return JSON.parse(value); } catch { return {}; } })() : (value || {}));

async function fetchActor(id) {
  const raw = await api.get(`/actors/${id}?populate=true`);
  if (!raw) return null;
  return { ...raw, systemData: parse(raw.systemData), items: (raw.items || []).map((item) => ({ ...item, data: parse(item.data ?? item.system) })) };
}

/** Stock as the shop window shows it. */
export function catalogOf(merchant) {
  const config = merchantConfig(merchant.systemData);
  return {
    merchantId: merchant.id,
    merchantName: merchant.name,
    config,
    stock: (merchant.items || []).filter((item) => MERCHANT_ITEM_TYPES.includes(item.type))
      .map((item) => ({
        id: item.id, name: item.name, type: item.type, imgUrl: item.imgUrl || '',
        quantity: Math.max(0, Math.floor(Number(dataOf(item).quantity) || 0)), unitCp: unitBuyCp(item, config),
      }))
      .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name)),
  };
}

/** Sale price of each of the seller's tradeable items at this merchant. */
export function sellableOf(seller, config) {
  return (seller?.items || []).filter((item) => MERCHANT_ITEM_TYPES.includes(item.type))
    .map((item) => ({
      id: item.id, name: item.name, type: item.type, imgUrl: item.imgUrl || '',
      quantity: Math.max(1, Math.floor(Number(dataOf(item).quantity) || 1)), unitCp: unitSellCp(item, config),
    }))
    .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
}

// Runs the writes in order; if one fails, the ones already done are undone in reverse.
async function runSteps(steps) {
  const done = [];
  try {
    for (const step of steps) {
      await step.run();
      done.push(step);
    }
  } catch (error) {
    for (const step of done.reverse()) {
      try { await step.undo?.(); } catch (undoError) { console.error('[srd5e] Shop rollback step failed:', undoError); }
    }
    throw error;
  }
}

const putCurrency = (actor, currency) => api.put(`/actors/${actor.id}`, { systemData: { currency } });
const putQuantity = (item, quantity) => api.put(`/items/${item.id}`, { data: { ...dataOf(item), quantity } });

async function executePurchase(merchant, buyer, request) {
  const plan = planPurchase({ merchant, buyer, itemId: request.itemId, quantity: request.quantity });
  if (!plan.ok) return plan;
  const { item } = plan;
  let created = null;
  await runSteps([
    { run: () => putCurrency(buyer, plan.buyerCurrency), undo: () => putCurrency(buyer, buyer.systemData.currency) },
    { run: () => putCurrency(merchant, plan.merchantCurrency), undo: () => putCurrency(merchant, merchant.systemData.currency) },
    { run: () => putQuantity(item, plan.stockQuantity), undo: () => putQuantity(item, dataOf(item).quantity) },
    plan.buyerStack
      ? { run: () => putQuantity(plan.buyerStack, (Number(dataOf(plan.buyerStack).quantity) || 1) + plan.quantity) }
      : {
        run: async () => {
          created = await api.post('/items', {
            worldId: window.Loom?.world?.id || buyer.worldId, actorId: buyer.id, name: item.name, type: item.type,
            imgUrl: item.imgUrl || '', data: { ...dataOf(item), quantity: plan.quantity, equipped: false, attuned: false },
          });
        },
      },
  ]);
  await postTradeCard(merchant, 'SDR5E.Shop.BoughtCard', { actor: buyer.name, item: item.name, quantity: plan.quantity, price: formatCp(plan.cost, coinLabels()) });
  return { ok: true, createdId: created?.id || null, cost: plan.cost };
}

async function executeSale(merchant, seller, request) {
  const plan = planSale({ merchant, seller, itemId: request.itemId, quantity: request.quantity });
  if (!plan.ok) return plan;
  const { item } = plan;
  await runSteps([
    { run: () => putCurrency(merchant, plan.merchantCurrency), undo: () => putCurrency(merchant, merchant.systemData.currency) },
    { run: () => putCurrency(seller, plan.sellerCurrency), undo: () => putCurrency(seller, seller.systemData.currency) },
    plan.merchantStack
      ? { run: () => putQuantity(plan.merchantStack, (Number(dataOf(plan.merchantStack).quantity) || 0) + plan.quantity),
        undo: () => putQuantity(plan.merchantStack, dataOf(plan.merchantStack).quantity) }
      : { run: () => api.post('/items', {
        worldId: window.Loom?.world?.id || merchant.worldId, actorId: merchant.id, name: item.name, type: item.type,
        imgUrl: item.imgUrl || '', data: { ...dataOf(item), quantity: plan.quantity, equipped: false, attuned: false },
      }) },
    plan.sellerQuantity > 0
      ? { run: () => putQuantity(item, plan.sellerQuantity) }
      : { run: () => api.delete(`/items/${item.id}`) },
  ]);
  await postTradeCard(merchant, 'SDR5E.Shop.SoldCard', { actor: seller.name, item: item.name, quantity: plan.quantity, price: formatCp(plan.cost, coinLabels()) });
  return { ok: true, cost: plan.cost };
}

async function postTradeCard(merchant, key, values) {
  const text = Object.entries(values).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, String(v)), localize(key));
  try {
    await window.Loom?.ChatMessage?.create?.({
      speaker: window.Loom.ChatMessage.getSpeaker?.({ actor: merchant }) || { alias: merchant.name },
      content: text,
    });
  } catch (error) {
    console.warn('[srd5e] Shop chat card was not posted:', error);
  }
}

/** Runs one request with the GM's rights and returns the response to hand back. */
export async function processShopRequest(buyerId, request) {
  try {
    const [merchant, buyer] = await Promise.all([fetchActor(request.merchantId), fetchActor(buyerId)]);
    if (!merchant || !buyer) return { id: request.id, ok: false, reason: 'ItemGone' };
    if (!merchantConfig(merchant.systemData).enabled) return { id: request.id, ok: false, reason: 'NotMerchant' };
    let result = { ok: true };
    if (request.action === 'buy') result = await executePurchase(merchant, buyer, request);
    else if (request.action === 'sell') result = await executeSale(merchant, buyer, request);
    // Fresh stock after the trade, so the window shows what is left.
    const fresh = result.ok && request.action !== 'catalog' ? await fetchActor(request.merchantId) : merchant;
    return { id: request.id, ...result, item: undefined, catalog: catalogOf(fresh) };
  } catch (error) {
    console.error('[srd5e] Shop request failed:', error);
    return { id: request.id, ok: false, reason: 'Failed' };
  }
}

// GM side: one request at a time, so two players cannot both buy the last item.
// shortcut: with two GMs online both would run the request; fine for one GM, add a GM election if that changes.
let queue = Promise.resolve();
const handled = new Set();

function onActorUpdated(data) {
  if (window.Loom?.user?.isGM !== true || !data?.id) return;
  const shop = parse(data.systemData).shop;
  const request = shop?.request;
  if (!request?.id || shop.response?.id === request.id || handled.has(request.id)) return;
  handled.add(request.id);
  queue = queue.then(async () => {
    const response = await processShopRequest(data.id, request);
    await api.put(`/actors/${data.id}`, { systemData: { shop: { request, response } } });
  }).catch((error) => console.error('[srd5e] Shop queue error:', error));
}

// Player side: pending requests waiting for their response.
const waiting = new Map();

function onResponse(data) {
  const response = parse(data?.systemData).shop?.response;
  const entry = response?.id && waiting.get(response.id);
  if (!entry) return;
  waiting.delete(response.id);
  clearTimeout(entry.timer);
  entry.resolve(response);
}

let registered = false;
export function registerMerchantService() {
  if (registered) return;
  registered = true;
  LoomHooks.on('updateActor', (data) => {
    onResponse(data);
    onActorUpdated(data);
  });
}

/** Sends a shop request for `buyerId` and resolves with the GM client's response. */
export async function requestShop(buyerId, request) {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const full = { ...request, id };
  // The GM has the rights already; no round trip.
  if (window.Loom?.user?.isGM === true) {
    handled.add(id);
    const response = await (queue = queue.then(() => processShopRequest(buyerId, full)));
    return response;
  }
  const promise = new Promise((resolve) => {
    const timer = setTimeout(() => { waiting.delete(id); resolve({ id, ok: false, reason: 'NoGm' }); }, RESPONSE_TIMEOUT_MS);
    waiting.set(id, { resolve, timer });
  });
  await api.put(`/actors/${buyerId}`, { systemData: { shop: { request: full } } });
  return promise;
}

export { fetchActor as fetchShopActor };
