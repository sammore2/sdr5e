import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  moneyOf, moneyPatch, priceToCp, spendFromWallet, addToWallet, walletCp, unitBuyCp, unitSellCp, planPurchase, planSale, userOwnsActor, formatCp,
  shopCategoryOf, buildShopCategories, filterShopEntries,
} from '../scripts/merchant.mjs';
import { magicItemValueGp } from '../scripts/price-magic-items.mjs';
import { costToCp, weightLb } from '../scripts/build-equipment-pack.mjs';

const root = path.resolve(import.meta.dirname, '..');
const merchantActor = (items, currency = { gp: 0 }, merchant = { enabled: true, buyRate: 100, sellRate: 50 }) => ({
  id: 'm', name: 'Merchant', systemData: { merchant, currency }, items,
});
const rope = { id: 'rope', name: 'Rope', type: 'item', data: { quantity: 5, price: { gp: 1, sp: 0, cp: 0 } } };

test('wallet pays with change and keeps the largest coins it can', () => {
  assert.deepEqual(spendFromWallet({ gp: 10 }, 30), { pp: 0, gp: 9, ep: 0, sp: 7, cp: 0 });
  assert.equal(walletCp(spendFromWallet({ pp: 1, gp: 2, sp: 3, cp: 4 }, 1234)), 0);
  assert.equal(spendFromWallet({ gp: 1 }, 101), null);
  assert.deepEqual(addToWallet({ gp: 1, sp: 2 }, 155), { pp: 0, gp: 2, ep: 0, sp: 7, cp: 5 });
  assert.equal(priceToCp({ gp: 1, sp: 5, cp: 3, ep: 1, pp: 1 }), 100 + 50 + 3 + 50 + 1000);
});

test('buy and sell prices follow the merchant rates; valuables keep full value', () => {
  const config = { buyRate: 120, sellRate: 50 };
  assert.equal(unitBuyCp(rope, config), 120);
  assert.equal(unitSellCp(rope, config), 50);
  assert.equal(unitSellCp({ type: 'loot', data: { price: { gp: 50 } } }, config), 5000);
  assert.equal(formatCp(1234, { gp: 'PO', sp: 'PP', cp: 'PC' }), '12 PO 3 PP 4 PC');
});

test('a purchase moves money and stock, and stacks onto what the buyer has', () => {
  const buyer = { id: 'b', systemData: { currency: { gp: 10 } }, items: [{ id: 'r2', name: 'rope', type: 'item', data: { quantity: 1 } }] };
  const plan = planPurchase({ merchant: merchantActor([rope]), buyer, itemId: 'rope', quantity: 3 });
  assert.equal(plan.ok, true);
  assert.equal(plan.cost, 300);
  assert.equal(walletCp(plan.buyerCurrency), 700);
  assert.equal(walletCp(plan.merchantCurrency), 300);
  assert.equal(plan.stockQuantity, 2);
  assert.equal(plan.buyerStack.id, 'r2');
});

test('a purchase is refused for no money, no stock, no price, or a non-merchant', () => {
  const buyer = { id: 'b', systemData: { currency: { gp: 1 } }, items: [] };
  assert.equal(planPurchase({ merchant: merchantActor([rope]), buyer, itemId: 'rope', quantity: 2 }).reason, 'NotEnoughMoney');
  assert.equal(planPurchase({ merchant: merchantActor([rope]), buyer, itemId: 'rope', quantity: 9 }).reason, 'NotEnoughStock');
  const free = { ...rope, data: { quantity: 1, price: { gp: 0 } } };
  assert.equal(planPurchase({ merchant: merchantActor([free]), buyer, itemId: 'rope', quantity: 1 }).reason, 'NotForSale');
  assert.equal(planPurchase({ merchant: merchantActor([rope], {}, { enabled: false }), buyer, itemId: 'rope', quantity: 1 }).reason, 'NotMerchant');
  const feature = { id: 'f', name: 'Feat', type: 'feature', data: { quantity: 1, price: { gp: 1 } } };
  assert.equal(planPurchase({ merchant: merchantActor([feature]), buyer: { ...buyer, systemData: { currency: { gp: 9 } } }, itemId: 'f', quantity: 1 }).reason, 'ItemGone');
});

test('a sale needs the merchant to afford it and pays half for equipment', () => {
  const seller = { id: 's', systemData: { currency: {} }, items: [{ id: 'sw', name: 'Longsword', type: 'weapon', data: { quantity: 1, price: { gp: 15 } } }] };
  assert.equal(planSale({ merchant: merchantActor([], { gp: 5 }), seller, itemId: 'sw', quantity: 1 }).reason, 'MerchantShort');
  const plan = planSale({ merchant: merchantActor([], { gp: 20 }), seller, itemId: 'sw', quantity: 1 });
  assert.equal(plan.cost, 750);
  assert.equal(walletCp(plan.sellerCurrency), 750);
  assert.equal(walletCp(plan.merchantCurrency), 1250);
  assert.equal(plan.sellerQuantity, 0);
});

test('only an owner may trade for an actor, as the server decides', () => {
  assert.equal(userOwnsActor({ ownership: { u1: 3 } }, 'u1'), true);
  assert.equal(userOwnsActor({ ownership: '{"default":3}' }, 'u2'), true);
  assert.equal(userOwnsActor({ ownership: { u1: 2, default: 3 } }, 'u1'), false);
  assert.equal(userOwnsActor({ ownership: {} }, 'u1'), false);
});

test('magic item values follow SRD 5.2 rarity, halved for consumables, scrolls at twice the scribing cost', () => {
  assert.equal(magicItemValueGp('Bag of Holding', 'container', 'uncommon'), 400);
  assert.equal(magicItemValueGp('Potion of Healing', 'consumable', 'common'), 50);
  assert.equal(magicItemValueGp('Spell Scroll (Cantrip)', 'consumable', 'common'), 30);
  assert.equal(magicItemValueGp('Spell Scroll (3rd Level)', 'consumable', 'uncommon'), 300);
  assert.equal(magicItemValueGp('Dragon Orb', 'item', 'artifact'), 0);
  const rows = JSON.parse(readFileSync(path.join(root, 'packs/source/magic-items.json'), 'utf8')).tables.find((t) => t.name === 'entries').rows;
  const unpriced = rows.filter((row) => !(JSON.parse(row.data).price?.gp > 0)).map((row) => row.name);
  assert.deepEqual(unpriced, ['Dragon Orb']);
});

test('equipment compendium holds every SRD weapon and armor with its price', () => {
  assert.equal(costToCp('1,500 GP'), 150000);
  assert.equal(costToCp('Varies'), null);
  assert.equal(weightLb('58½ lb.'), 58.5);
  assert.equal(weightLb('1/2 lb.'), 0.5);
  const source = JSON.parse(readFileSync(path.join(root, 'packs/source/equipment.json'), 'utf8'));
  const rows = source.tables.find((t) => t.name === 'entries').rows.map((row) => ({ ...row, data: JSON.parse(row.data) }));
  assert.equal(rows.filter((row) => row.type === 'weapon').length, 38);
  assert.equal(rows.filter((row) => row.type === 'armor').length, 13);
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
  assert.deepEqual(rows.filter((row) => priceToCp(row.data.price) <= 0).map((row) => row.name), []);
  const plate = rows.find((row) => row.name === 'Plate Armor');
  assert.deepEqual([plate.data.price.gp, plate.data.acValue, plate.data.strengthReq, plate.data.stealthDisadvantage], [1500, 18, 15, true]);
  const longsword = rows.find((row) => row.name === 'Longsword');
  assert.deepEqual([longsword.data.damage.formula, longsword.data.handlingType, longsword.data.mastery], ['1d8', 'versatile', 'Sap']);
});

test('shop categories group magic items separately and only show categories in stock', () => {
  const sword = { id: '1', type: 'weapon', magical: false };
  const wand = { id: '2', type: 'item', data: { rarity: 'rare' } };
  const potion = { id: '3', type: 'consumable', magical: false };
  assert.equal(shopCategoryOf(sword), 'weapon');
  assert.equal(shopCategoryOf(wand), 'magic');
  assert.deepEqual(buildShopCategories([sword], 'weapon').categories, []);

  const built = buildShopCategories([sword, wand, potion], 'magic', { all: 'All', weapon: 'Weapons', consumable: 'Consumables', magic: 'Magic' });
  assert.equal(built.active, 'magic');
  assert.deepEqual(built.categories.map((c) => [c.id, c.count, c.active]), [
    ['all', 3, false], ['weapon', 1, false], ['consumable', 1, false], ['magic', 1, true],
  ]);
  assert.deepEqual(filterShopEntries([sword, wand, potion], 'magic').map((e) => e.id), ['2']);
  assert.equal(buildShopCategories([sword, potion], 'magic').active, 'all');
});

test('a character buys and sells with the coins its sheet shows, and nothing else of its details changes', () => {
  const hero = { id: 'h', type: 'character', systemData: { currency: { gp: 999 }, details: { level: 3, gp: { value: 10 }, sp: { value: 5 } } }, items: [{ id: 'r', name: 'Rope', type: 'item', data: { quantity: 2, price: { gp: 1 } } }] };
  const merchant = merchantActor([rope], { gp: 20 });
  assert.equal(walletCp(moneyOf(hero)), 1050);
  const bought = planPurchase({ merchant, buyer: hero, itemId: 'rope', quantity: 2 });
  assert.deepEqual(moneyPatch(hero, bought.buyerCurrency), { details: { pp: { value: 0 }, gp: { value: 8 }, ep: { value: 0 }, sp: { value: 5 }, cp: { value: 0 } } });
  assert.equal(planPurchase({ merchant: merchantActor([{ ...rope, data: { quantity: 1, price: { gp: 11 } } }]), buyer: hero, itemId: 'rope', quantity: 1 }).reason, 'NotEnoughMoney');
  const sold = planSale({ merchant, seller: hero, itemId: 'r', quantity: 2 });
  assert.equal(moneyPatch(hero, sold.sellerCurrency).details.gp.value, 11);
  assert.deepEqual(moneyPatch(merchant, sold.merchantCurrency), { currency: { pp: 0, gp: 19, ep: 0, sp: 0, cp: 0 } });
});
