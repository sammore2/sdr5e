// Global rich item tooltip cards for sheets, sidebar, compendiums, and the merchant shop.
import { api } from '/_loom/sdk/index.js';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const parse = (value) => (typeof value === 'string' ? (() => { try { return JSON.parse(value); } catch { return {}; } })() : (value || {}));
const localize = (key, fallback = '') => {
  const text = window.Loom?.i18n?.localize?.(key);
  return text && text !== key ? text : fallback;
};

const TYPE_KEYS = {
  weapon: 'SDR5E.Shop.CatWeapon',
  armor: 'SDR5E.Shop.CatArmor',
  consumable: 'SDR5E.Shop.CatConsumable',
  tool: 'SDR5E.Shop.CatTool',
  item: 'SDR5E.Shop.CatItem',
  container: 'SDR5E.Shop.CatContainer',
  loot: 'SDR5E.Shop.CatLoot',
};

const formatPrice = (price) => {
  if (!price || typeof price !== 'object') return '';
  const parts = [
    ['pp', 'PP'],
    ['gp', localize('SDR5E.Shop.CoinGp', 'GP')],
    ['ep', 'EP'],
    ['sp', localize('SDR5E.Shop.CoinSp', 'SP')],
    ['cp', localize('SDR5E.Shop.CoinCp', 'CP')],
  ]
    .filter(([k]) => Number(price[k]) > 0)
    .map(([k, label]) => `${Math.floor(Number(price[k]))} ${label}`);
  return parts.join(' ');
};

const formatDescription = (raw) => {
  const text = String(raw || '').trim();
  if (!text) return { html: '', length: 0 };
  if (/<[a-z][\s\S]*>/i.test(text)) {
    const plain = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return { html: text, length: plain.length };
  }
  const html = escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_([^_\n]+)_/g, '$1<em>$2</em>')
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/\n/g, '<br>')
    .replace(/^/, '<p>')
    .replace(/$/, '</p>');
  return { html, length: text.length };
};

export function renderItemTooltipCard({ name, imgUrl, typeLabel, rarity, weight, price, magical, description }) {
  if (!name) return null;
  const imgHtml = imgUrl
    ? `<img class="sdrn-shop-tip__img" src="${escapeHtml(imgUrl)}" alt="" />`
    : '<i class="sdrn-shop-tip__img fas fa-box"></i>';
  const rarityKey = String(rarity || '').trim().toLowerCase().replace(/\s+/g, '-');
  const meta = [typeLabel, rarity, weight > 0 ? `${weight} lb.` : '', price].filter(Boolean);
  const metaHtml = meta.map((part) => `<span>${escapeHtml(part)}</span>`).join('');
  const { html: formattedDesc, length } = formatDescription(description);
  const sizeClass = length > 1000 ? ' is-columns' : length > 450 ? ' is-wide' : '';
  const descHtml = formattedDesc ? `<div class="sdrn-shop-tip__desc">${formattedDesc}</div>` : '';
  return `<div class="sdrn-shop-tip${magical ? ' is-magical' : ''}${sizeClass}"${rarityKey ? ` data-rarity="${escapeHtml(rarityKey)}"` : ''}>`
    + `<div class="sdrn-shop-tip__head">${imgHtml}<div class="sdrn-shop-tip__title-wrap">`
    + `<div class="sdrn-shop-tip__title">${escapeHtml(name)}</div>`
    + (metaHtml ? `<div class="sdrn-shop-tip__meta">${metaHtml}</div>` : '')
    + `</div></div>${descHtml}</div>`;
}

function cardFromDocument(item) {
  if (!item?.name) return null;
  const d = parse(item.systemData ?? item.system ?? item.data);
  const typeLabel = TYPE_KEYS[item.type] ? localize(TYPE_KEYS[item.type], item.type) : (item.type || '');
  return renderItemTooltipCard({
    name: item.name,
    imgUrl: item.imgUrl || item.img || '',
    typeLabel,
    rarity: String(d.rarity || ''),
    weight: Number(d.weight) || 0,
    price: formatPrice(d.price),
    magical: Boolean(d.rarity || d.properties?.magical),
    description: String(d.description?.value ?? d.description ?? ''),
  });
}

let registered = false;

export function registerItemTooltips() {
  if (registered || typeof window === 'undefined' || !window.Loom?.tooltips?.register) return;
  registered = true;

  window.Loom.tooltips.register('sdr5e-card', async ({ el }) => {
    const id = el?.dataset?.tooltipId;
    if (!id) return null;
    try {
      let item = null;
      if (el.dataset.tooltipSource === 'source') {
        item = await api.get(`/compendium/sources/${encodeURIComponent(el.dataset.tooltipPack)}/entries/${encodeURIComponent(id)}`);
      } else if (el.dataset.tooltipSource === 'pack') {
        const pack = await api.get(`/compendium/${encodeURIComponent(el.dataset.tooltipPack)}`);
        if (pack?.type?.toLowerCase() !== 'item') return null;
        item = pack.entries?.find((entry) => entry.id === id) || null;
      } else {
        item = await api.get(`/items/${encodeURIComponent(id)}`);
      }
      return cardFromDocument(item);
    } catch {
      return null;
    }
  }, 'srd5e');

  document.addEventListener('pointerover', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const anchor = target.closest(
      '[data-action="open-item"][data-id], .sdrn-item-row[data-drag-item-id], .cp-entry-row, [data-drag="true"][data-item-id], [data-entity-type="item"][data-id]'
    );
    if (!anchor || anchor.dataset.tooltipType) return;
    if (
      anchor.matches('.sdrn-item-row')
      && target.closest('button:not([data-action="open-item"]), input, select')
    ) return;

    const windowEl = anchor.closest('.loom-window');
    const windowId = windowEl?.id ?? '';
    const source = windowId.startsWith('compendium-source-') ? 'source' : windowId.startsWith('compendium-pack-') ? 'pack' : '';
    if (anchor.classList.contains('cp-entry-row') && !source) return;

    const id = anchor.dataset.entryId ?? anchor.dataset.itemId ?? anchor.dataset.dragItemId ?? anchor.dataset.id;
    if (!id) return;
    anchor.dataset.tooltipType = 'sdr5e-card';
    anchor.dataset.tooltipId = id;
    if (source) {
      anchor.dataset.tooltipSource = source;
      anchor.dataset.tooltipPack = windowId.slice(`compendium-${source}-`.length);
    }
  }, true);
}
