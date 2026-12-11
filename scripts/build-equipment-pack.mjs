// Dev tool: builds packs/source/equipment.json from the local SRD 5.2 "Equipment" chapter
// (.dev/srd5.2_markdown/equipment.md, gitignored). Run `node scripts/build-equipment-pack.mjs`, then
// `node scripts/pack-sources.mjs build <dir>` and copy equipment.sqlite into packs/ with the server stopped.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = 'SRD 5.2 (CC-BY-4.0)';
const ICON = (name) => `/marketplace/rulesets/srd5e/assets/icons/svg/items/${name}.svg`;

// Stable UUID-shaped ids, so rebuilding the pack keeps every entry's id.
export function stableId(key) {
  const h = createHash('sha1').update(`srd5e-equipment:${key}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const slug = (name) => name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const COIN_CP = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 };
/** "1,500 GP" / "5 SP" → copper pieces; null for "Varies", "—" or blank. */
export function costToCp(text) {
  const m = /^([\d,]+)\s*(CP|SP|EP|GP|PP)$/i.exec(String(text || '').trim());
  return m ? Number(m[1].replace(/,/g, '')) * COIN_CP[m[2].toLowerCase()] : null;
}
export const cpToPrice = (cp) => ({ gp: Math.floor(cp / 100), sp: Math.floor((cp % 100) / 10), cp: cp % 10 });

/** "2 lb." / "58½ lb." / "1/2 lb." / "—" → pounds. */
export function weightLb(text) {
  const t = String(text || '').trim().replace('½', '.5');
  const frac = /^(\d+)\/(\d+)\s*lb/.exec(t);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const m = /^([\d.,]+)\s*lb/.exec(t);
  return m ? Number(m[1].replace(/,/g, '')) : 0;
}

const stripTags = (html) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim();
const cellsOf = (row) => [...row.matchAll(/<(td|th)[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => ({ head: m[1] === 'th', text: stripTags(m[2]) }));

/** Rows of the first <table> after the bold caption, each an array of {head,text} cells. */
function tableAfter(md, caption, from = 0) {
  const at = md.indexOf(`**${caption}**`, from);
  if (at < 0) throw new Error(`SRD table not found: ${caption}`);
  const start = md.indexOf('<table>', at);
  const end = md.indexOf('</table>', start);
  const body = md.slice(md.indexOf('<tbody>', start), end);
  return [...body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => cellsOf(m[1]));
}

/** `#### Name (cost)` sections → Map(lowercased name → description text). */
function gearDescriptions(md) {
  const map = new Map();
  const parts = md.split(/\n(?=#{2,4} )/);
  for (const part of parts) {
    const m = /^#### ([^\n(]+?)\s*(?:\([^)]*\))?\n([\s\S]*)$/.exec(part);
    if (!m) continue;
    const text = m[2].split(/\n\*\*[^*]+\*\*\n\n<table>/)[0]
      .replace(/<table>[\s\S]*?<\/table>/g, '').replace(/_([^_]+)_/g, '$1').replace(/\*\*/g, '').trim();
    map.set(m[1].trim().toLowerCase(), text);
  }
  return map;
}

const WEAPON_CATEGORIES = {
  'Simple Melee Weapons': { weaponType: 'simpleM', rangeType: 'melee' },
  'Simple Ranged Weapons': { weaponType: 'simpleR', rangeType: 'ranged' },
  'Martial Melee Weapons': { weaponType: 'martialM', rangeType: 'melee' },
  'Martial Ranged Weapons': { weaponType: 'martialR', rangeType: 'ranged' },
};
function weaponGroup(name) {
  if (/crossbow/i.test(name)) return 'crossbows';
  if (/bow/i.test(name)) return 'bows';
  if (/axe/i.test(name)) return 'axes';
  if (/spear|pike|javelin|trident|halberd|glaive|lance/i.test(name)) return 'spears';
  if (/sword|scimitar|rapier/i.test(name)) return 'swords';
  if (/dagger|sickle/i.test(name)) return 'blades';
  return 'other';
}

export function buildEquipment(md) {
  const entries = [];
  const folders = [];
  const folder = (name) => {
    const id = stableId(`folder:${name}`);
    folders.push({ id, name, parent: '', color: '', sorting: 'a', hubLogoUrl: '', hubBackground: '' });
    return id;
  };
  const add = (folderId, name, type, icon, data) => {
    const iconName = slug(name);
    const iconPath = `assets/icons/equipment/${iconName}.webp`;
    const imgUrl = existsSync(path.join(root, iconPath)) ? `/marketplace/rulesets/srd5e/${iconPath}` : ICON(icon);
    entries.push({ id: stableId(`${type}:${name}`), name, type, sortOrder: 0, imgUrl, folderId,
      data: { identifier: slug(name), quantity: 1, source: SOURCE, description: '', ...data } });
  };
  const descriptions = gearDescriptions(md);

  // Weapons
  const weapons = folder('Weapons');
  let category = null;
  for (const row of tableAfter(md, 'Weapons')) {
    if (row.length === 1 && row[0].head) { category = WEAPON_CATEGORIES[row[0].text]; continue; }
    const [name, damage, props, mastery, weight, cost] = row.map((c) => c.text);
    if (!category || !name) continue;
    const properties = props === '—' ? [] : props.split(/,\s*(?![^()]*\))/).map((p) => p.trim());
    const [, formula = '', damageType = ''] = /^(\S+)\s+(\w+)/.exec(damage) || [];
    const handlingType = properties.includes('Two-Handed') ? 'twoHanded'
      : properties.some((p) => p.startsWith('Versatile')) ? 'versatile' : 'oneHanded';
    add(weapons, name, 'weapon', 'weapon', {
      weight: weightLb(weight), price: cpToPrice(costToCp(cost) ?? 0),
      description: [`Damage: ${damage}.`, properties.length ? `Properties: ${properties.join(', ')}.` : '', `Mastery: ${mastery}.`].filter(Boolean).join(' '),
      ...category, weaponGroup: weaponGroup(name), handlingType, attackBonus: 0,
      damage: { formula, type: damageType.toLowerCase() }, properties, mastery, equipped: false,
    });
  }

  // Armor
  const armorFolder = folder('Armor');
  let armorType = null;
  for (const row of tableAfter(md, 'Armor', md.indexOf('## Armor'))) {
    if (row.length === 1 && row[0].head) { armorType = /^(\w+)/.exec(row[0].text)[1].toLowerCase(); continue; }
    const [name, ac, strength, stealth, weight, cost] = row.map((c) => c.text);
    if (!armorType || !name) continue;
    const acValue = Number(/(\d+)/.exec(ac)?.[1]) || 0;
    const shield = armorType === 'shield';
    add(armorFolder, name, 'armor', 'equipment', {
      weight: weightLb(weight), price: cpToPrice(costToCp(cost) ?? 0),
      description: `Armor Class: ${ac}.${strength !== '—' ? ` ${strength}.` : ''}${stealth === 'Disadvantage' ? ' Disadvantage on Dexterity (Stealth) checks.' : ''}`,
      armorType, acValue, dexMax: armorType === 'light' ? null : 2, // same shape as the starting-kit armor; AC math reads armorType
      strengthReq: Number(/(\d+)/.exec(strength)?.[1]) || 0, stealthDisadvantage: stealth === 'Disadvantage',
      isMetal: false, equipped: false, primarySlot: shield ? 'shield' : 'torso',
    });
  }

  // Tools (described in prose blocks; Gaming Set and Musical Instrument list priced variants)
  const tools = folder('Tools');
  const ABILITY = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
  const toolSection = md.slice(md.indexOf('## Tools'), md.indexOf('## Adventuring Gear'));
  for (const block of toolSection.split(/\n(?=\*\*[^*\n]+\((?:[\d,]+ [A-Z]{2}|Varies)\)\*\*)/).slice(1)) {
    const head = /^\*\*([^*(]+?)\s*\(([^)]+)\)\*\*/.exec(block);
    if (!head) continue;
    const [, name, cost] = head;
    const ability = ABILITY[(/\*\*Ability:\*\*\s*(\w+)/.exec(block)?.[1] || '').toLowerCase()] || 'int';
    const text = block.slice(head[0].length).replace(/\*\*/g, '').replace(/_([^_]+)_/g, '$1').trim();
    const artisan = toolSection.indexOf(block) < toolSection.indexOf('#### Other Tools');
    const variants = /Variants:\s*(.+)/.exec(text)?.[1];
    if (cost === 'Varies' && variants) {
      const gaming = /gaming/i.test(name);
      for (const v of variants.split(/,\s*(?![^()]*\))/)) {
        const vm = /^([^(]+?)\s*\(([^,)]+)(?:,\s*([^)]+))?\)/.exec(v.trim());
        if (!vm) continue;
        const variant = vm[1].replace(/^\w/, (c) => c.toUpperCase());
        add(tools, `${gaming ? 'Gaming Set' : 'Musical Instrument'}: ${variant}`, 'tool', 'tool', {
          weight: weightLb(vm[3] || ''), price: cpToPrice(costToCp(vm[2]) ?? 0), description: text,
          toolType: gaming ? 'gaming' : 'musical', ability, bonus: 0,
        });
      }
      continue;
    }
    add(tools, name.trim(), 'tool', 'tool', {
      weight: weightLb(/\*\*Weight:\*\*\s*([^*\n]+)/.exec(block)?.[1] || ''), price: cpToPrice(costToCp(cost) ?? 0),
      description: text, toolType: artisan ? 'artisan' : /kit/i.test(name) ? 'kit' : 'other', ability, bonus: 0,
    });
  }

  // Adventuring gear (rows priced "Varies" are listed in their own tables below)
  const gear = folder('Adventuring Gear');
  const SKIP = /^(Potion of Healing|Spell Scroll)/; // in the Magic Items compendium, with their mechanics
  for (const row of tableAfter(md, 'Adventuring Gear')) {
    const [name, weight, cost] = row.map((c) => c.text);
    const cp = costToCp(cost);
    if (!name || cp === null || SKIP.test(name)) continue;
    const pack = /Pack$/.test(name);
    add(gear, name, pack ? 'container' : 'item', pack ? 'container' : 'loot', {
      weight: weightLb(weight), price: cpToPrice(cp), description: descriptions.get(name.toLowerCase()) || '',
      category: 'gear', equipped: false,
      ...(pack ? { capacity: { type: 'weight', value: 0 }, weightlessContents: false } : {}),
    });
  }

  // Ammunition: priced per piece when the bundle divides evenly into copper, else sold as the bundle
  const ammo = folder('Ammunition');
  for (const row of tableAfter(md, 'Ammunition')) {
    const [name, amount, , weight, cost] = row.map((c) => c.text);
    const count = Number(amount) || 1;
    const cp = costToCp(cost);
    if (!name || cp === null) continue;
    const perPiece = cp % count === 0;
    add(ammo, perPiece ? name : `${name} (${count})`, 'item', 'loot', {
      quantity: perPiece ? count : 1, weight: perPiece ? weightLb(weight) / count : weightLb(weight),
      price: cpToPrice(perPiece ? cp / count : cp), description: descriptions.get('ammunition') || '',
      category: 'ammunition', equipped: false,
    });
  }

  // Spellcasting focuses and holy symbols
  const focus = folder('Spellcasting Focuses');
  for (const [caption, prefix] of [['Arcane Focuses', 'Arcane Focus'], ['Druidic Focuses', 'Druidic Focus'], ['Holy Symbols', 'Holy Symbol']]) {
    for (const row of tableAfter(md, caption)) {
      const [name, weight, cost] = row.map((c) => c.text);
      const cp = costToCp(cost);
      if (!name || cp === null) continue;
      const base = name.replace(/\s*\(.*\)$/, '');
      add(focus, `${prefix}: ${base.replace(/^\w/, (c) => c.toUpperCase())}`, 'item', 'loot', {
        weight: weightLb(weight), price: cpToPrice(cp), description: descriptions.get(prefix.toLowerCase()) || '',
        category: 'focus', equipped: false,
      });
    }
  }

  // Tack, harness and drawn vehicles (Saddle rows are its variants; stabling is a service)
  const tack = folder('Tack and Vehicles');
  let parent = '';
  for (const row of tableAfter(md, 'Tack, Harness, and Drawn Vehicles')) {
    const [name, weight, cost] = row.map((c) => c.text);
    const cp = costToCp(cost);
    if (name && cp === null && !weight) { parent = name; continue; }
    if (!name || cp === null || /stabling/i.test(name)) continue;
    const full = /^(Exotic|Military|Riding)$/.test(name) && parent ? `${parent}, ${name}` : name;
    add(tack, full, 'item', 'loot', { weight: weightLb(weight), price: cpToPrice(cp), category: 'tack', equipped: false,
      description: descriptions.get(full.toLowerCase()) || '' });
  }

  // Food and drink. The SRD table interleaves goods with inn stays and meals (services), so the goods are read by
  // name: each cell pair is (name, cost), and "Wine (bottle)" heads its Common/Fine variants.
  const food = folder('Food and Drink');
  const cells = tableAfter(md, 'Food, Drink, and Lodging').flat().map((c) => c.text);
  for (let i = 0; i < cells.length - 1; i++) {
    const name = cells[i];
    if (/^(Ale|Bread|Cheese) \(/.test(name)) add(food, name, 'item', 'consumable', { weight: 0, price: cpToPrice(costToCp(cells[i + 1])), category: 'food', equipped: false });
    if (name === 'Wine (bottle)') {
      for (const variant of ['Common', 'Fine']) {
        const at = cells.indexOf(variant, i);
        add(food, `Wine (bottle), ${variant}`, 'item', 'consumable', { weight: 0, price: cpToPrice(costToCp(cells[at + 1])), category: 'food', equipped: false });
      }
    }
  }

  entries.sort((a, b) => a.folderId.localeCompare(b.folderId) || a.name.localeCompare(b.name));
  entries.forEach((entry, index) => { entry.sortOrder = index; });
  return { entries, folders };
}

const SCHEMAS = {
  entries: "CREATE TABLE `entries` (`id` varchar(255), `name` varchar(255) not null, `type` varchar(255) default '', `sortOrder` integer default '0', `imgUrl` varchar(255) default '', `data` text default '{}', `folderId` varchar(255) not null default '', primary key (`id`))",
  folders: "CREATE TABLE `folders` (`id` varchar(255), `name` varchar(255) not null, `parent` varchar(255) not null default '', `color` varchar(255) not null default '', `sorting` varchar(255) not null default 'm', `hubLogoUrl` varchar(255) not null default '', `hubBackground` varchar(255) not null default '', primary key (`id`))",
  pack_meta: "CREATE TABLE `pack_meta` (`name` varchar(255) not null, `type` varchar(255) not null, `locked` boolean not null default '1')",
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const md = readFileSync(path.join(root, '.dev', 'srd5.2_markdown', 'equipment.md'), 'utf8').replace(/\r\n/g, '\n');
  const { entries, folders } = buildEquipment(md);
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const source = {
    format: 1,
    pack: 'equipment.sqlite',
    tables: [
      { name: 'entries', schema: SCHEMAS.entries, columns: ['id', 'name', 'type', 'sortOrder', 'imgUrl', 'data', 'folderId'],
        rows: entries.map((e) => ({ id: e.id, name: e.name, type: e.type, sortOrder: e.sortOrder, imgUrl: e.imgUrl, data: JSON.stringify(e.data), folderId: e.folderId })).sort(byId) },
      { name: 'folders', schema: SCHEMAS.folders, columns: ['id', 'name', 'parent', 'color', 'sorting', 'hubLogoUrl', 'hubBackground'], rows: folders.sort(byId) },
      { name: 'pack_meta', schema: SCHEMAS.pack_meta, columns: ['name', 'type', 'locked'], rows: [{ name: 'Equipamento (SRD 5.2)', type: 'Item', locked: 1 }] },
    ],
  };
  writeFileSync(path.join(root, 'packs', 'source', 'equipment.json'), `${JSON.stringify(source, null, 2)}\n`);
  const count = {};
  for (const e of entries) { const f = folders.find((x) => x.id === e.folderId).name; count[f] = (count[f] || 0) + 1; }
  console.log(`equipment.json: ${entries.length} items`, count);
}
