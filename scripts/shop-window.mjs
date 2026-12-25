// Shop window: a player picks one of their characters, buys from the merchant's stock and sells to it.
import { LoomHandlebarsMixin, BaseWindow, api, showToast, windowManager } from '/_loom/sdk/index.js';
import { formatCp, moneyOf, walletCp, buildShopCategories, filterShopEntries } from './merchant.mjs';
import { requestShop, sellableOf, fetchShopActor } from './merchant-service.mjs';
import { renderItemTooltipCard } from './item-tooltips.mjs';

const localize = (key) => window.Loom?.i18n?.localize?.(key) || key;
const coinLabels = () => ({ gp: localize('SRD5E.Shop.CoinGp'), sp: localize('SRD5E.Shop.CoinSp'), cp: localize('SRD5E.Shop.CoinCp') });
const parse = (value) => (typeof value === 'string' ? (() => { try { return JSON.parse(value); } catch { return {}; } })() : (value || {}));

// Cache of rendered shop items keyed by `${merchantId}:${itemId}` for instant rich hover tooltips.
const shopTooltipItems = new Map();
let shopTooltipRegistered = false;

function ensureShopTooltipRegistered() {
  if (shopTooltipRegistered || typeof window === 'undefined' || !window.Loom?.tooltips?.register) return;
  shopTooltipRegistered = true;
  window.Loom.tooltips.register('srd5e-shop-card', ({ el }) => {
    const item = shopTooltipItems.get(el?.dataset?.tooltipKey || '');
    return item ? renderItemTooltipCard(item) : null;
  }, 'srd5e');
}

export class Srd5eShopWindow extends LoomHandlebarsMixin(BaseWindow) {
  static DEFAULT_OPTIONS = { position: { width: 620, height: 640 } };
  static PARTS = { main: { template: '/marketplace/rulesets/srd5e/templates/apps/shop.hbs' } };

  constructor(props) {
    super({
      ...props,
      id: props?.id || `srd5e-shop-${props?.merchantId}`,
      title: `${localize('SRD5E.Shop.Title')}: ${props?.merchantName || ''}`,
      showFooter: false,
      resizable: true,
      classes: ['srdn-sheet', 'srdn-shop'],
    });
    this._merchantId = props?.merchantId;
    // Opened from a token the player cannot read: close quietly if it turns out not to be a merchant.
    this._closeIfNotMerchant = props?.closeIfNotMerchant === true;
    this._tab = 'buy';
    this._category = 'all';
    this._buyers = [];
    this._buyerId = null;
    this._buyer = null;
    this._catalog = null;
    this._busy = false;
    this._error = '';
  }

  async mount() {
    ensureShopTooltipRegistered();
    await super.mount();
    if (!this._loaded) {
      this._loaded = true;
      void this._load();
    }
    if (this._changeWired) return;
    this._changeWired = true;
    this.element.addEventListener('change', (event) => {
      if (event.target?.name === 'shop-buyer') {
        this._buyerId = event.target.value;
        void this._refreshBuyer().then(() => this.render());
      }
    });
  }

  async _load() {
    try {
      const worldId = window.Loom?.world?.id;
      const userId = window.Loom?.user?.id;
      const isGM = window.Loom?.user?.isGM === true;
      const actors = await api.get(`/actors?worldId=${encodeURIComponent(worldId)}`);
      const { userOwnsActor } = await import('./merchant.mjs');
      this._buyers = (actors || []).filter((actor) => actor.type === 'character' && (isGM || userOwnsActor(actor, userId)))
        .map((actor) => ({ id: actor.id, name: actor.name }));
      this._buyerId = this._buyers[0]?.id || null;
      if (!this._buyerId) { this._error = localize('SRD5E.Shop.NoCharacter'); return this.render(); }
      await this._refreshBuyer();
      const response = await requestShop(this._buyerId, { action: 'catalog', merchantId: this._merchantId });
      if (this._closeIfNotMerchant && response?.reason === 'NotMerchant') {
        showToast?.(localize('SRD5E.Shop.Errors.NotMerchant'), 'info');
        windowManager.close(this.options?.id, true);
        return undefined;
      }
      if (response?.catalog?.merchantName) this._merchantName = response.catalog.merchantName;
      this._applyResponse(response, false);
    } catch (error) {
      console.error('[srd5e] Shop failed to open:', error);
      this._error = localize('SRD5E.Shop.Errors.Failed');
    }
    return this.render();
  }

  async _refreshBuyer() {
    this._buyer = this._buyerId ? await fetchShopActor(this._buyerId) : null;
  }

  _applyResponse(response, toast = true) {
    if (response?.catalog) this._catalog = response.catalog;
    if (!response?.ok) {
      const message = localize(`SRD5E.Shop.Errors.${response?.reason || 'Failed'}`);
      if (!this._catalog) this._error = message;
      else if (toast) showToast?.(message, 'warning');
    }
  }

  async _trade(action, itemId) {
    if (this._busy || !this._buyerId) return;
    const input = this.element?.querySelector(`input[data-qty-for="${CSS.escape(itemId)}"]`);
    const quantity = Math.max(1, Math.floor(Number(input?.value) || 1));
    this._busy = true;
    void this.render();
    try {
      const response = await requestShop(this._buyerId, { action, merchantId: this._merchantId, itemId, quantity });
      this._applyResponse(response);
      if (response?.ok) {
        showToast?.(localize(action === 'buy' ? 'SRD5E.Shop.BoughtToast' : 'SRD5E.Shop.SoldToast')
          .replace('{price}', formatCp(response.cost, coinLabels())), 'success');
      }
      await this._refreshBuyer();
    } finally {
      this._busy = false;
      void this.render();
    }
  }

  onAction(action, id, target) {
    if (action === 'shop-tab') { this._tab = target?.dataset?.tab || 'buy'; this._category = 'all'; void this.render(); return; }
    if (action === 'shop-cat') { this._category = target?.dataset?.cat || 'all'; void this.render(); return; }
    if (action === 'shop-buy') { void this._trade('buy', id); return; }
    if (action === 'shop-sell') { void this._trade('sell', id); return; }
    if (typeof super.onAction === 'function') super.onAction(action, id, target);
  }

  async _prepareContext() {
    const context = await super._prepareContext();
    const labels = coinLabels();
    const wallet = walletCp(moneyOf({ ...this._buyer, systemData: parse(this._buyer?.systemData) }));
    const stock = (this._catalog?.stock || []).map((entry) => ({
      ...entry, price: formatCp(entry.unitCp, labels), soldOut: entry.quantity < 1, forSale: entry.unitCp > 0,
      canAfford: entry.unitCp > 0 && entry.unitCp <= wallet,
    }));
    const sellable = this._catalog ? sellableOf(this._buyer, this._catalog.config).map((entry) => ({
      ...entry, price: formatCp(entry.unitCp, labels), hasValue: entry.unitCp > 0,
    })) : [];
    const categoryLabels = {
      all: localize('SRD5E.Shop.CatAll'),
      weapon: localize('SRD5E.Shop.CatWeapon'),
      armor: localize('SRD5E.Shop.CatArmor'),
      consumable: localize('SRD5E.Shop.CatConsumable'),
      tool: localize('SRD5E.Shop.CatTool'),
      item: localize('SRD5E.Shop.CatItem'),
      container: localize('SRD5E.Shop.CatContainer'),
      loot: localize('SRD5E.Shop.CatLoot'),
      magic: localize('SRD5E.Shop.CatMagic'),
    };
    const activeEntries = this._tab === 'sell' ? sellable : stock;
    for (const entry of activeEntries) {
      shopTooltipItems.set(`${this._merchantId}:${entry.id}`, {
        ...entry,
        typeLabel: categoryLabels[entry.type] || entry.type,
      });
    }
    const { active: activeCategory, categories } = buildShopCategories(activeEntries, this._category, categoryLabels);
    this._category = activeCategory;
    return {
      ...context,
      _merchantId: this._merchantId,
      _loading: !this._catalog && !this._error,
      _error: this._error,
      _busy: this._busy,
      _tabBuy: this._tab === 'buy',
      _tabSell: this._tab === 'sell',
      _categories: categories,
      _buyers: this._buyers.map((b) => ({ ...b, selected: b.id === this._buyerId })),
      _wallet: formatCp(wallet, labels),
      _stock: this._tab === 'buy' ? filterShopEntries(stock, activeCategory) : stock,
      _sellable: this._tab === 'sell' ? filterShopEntries(sellable, activeCategory) : sellable,
      _l: {
        buy: localize('SRD5E.Shop.Buy'), sell: localize('SRD5E.Shop.Sell'), character: localize('SRD5E.Shop.Character'),
        wallet: localize('SRD5E.Shop.Wallet'), loading: localize('SRD5E.Shop.Loading'), soldOut: localize('SRD5E.Shop.SoldOut'),
        notForSale: localize('SRD5E.Shop.NotForSale'), inStock: localize('SRD5E.Shop.InStock'), owned: localize('SRD5E.Shop.Owned'),
        empty: localize('SRD5E.Shop.EmptyStock'), nothingToSell: localize('SRD5E.Shop.NothingToSell'), noValue: localize('SRD5E.Shop.NoValue'),
        each: localize('SRD5E.Shop.Each'),
      },
    };
  }
}
