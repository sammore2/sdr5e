/** Versioned, source-checked starter equipment used by SRD 5.2 backgrounds. */
export const STARTING_EQUIPMENT_VERSION = 1;

const item = (identifier, name, weight, price, quantity = 1, description = '') => ({
  identifier, name, type: 'item', quantity, weight, price, description,
  source: 'SRD 5.2 (CC-BY-4.0)', category: 'gear', equipped: false,
});
const tool = (identifier, name, weight, price, toolType = 'artisan', ability = 'int') => ({
  identifier, name, type: 'tool', quantity: 1, weight, price,
  source: 'SRD 5.2 (CC-BY-4.0)', description: '', toolType, ability,
});
const weapon = (identifier, name, damage, damageType, weight, price, properties, mastery, extra = {}) => ({
  identifier, name, type: 'weapon', quantity: 1, weight, price,
  source: 'SRD 5.2 (CC-BY-4.0)', description: '', weaponType: extra.weaponType || 'simpleM',
  rangeType: extra.rangeType || 'melee', weaponGroup: extra.weaponGroup || 'other',
  handlingType: extra.handlingType || 'oneHanded', attackBonus: 0,
  damage: { formula: damage, type: damageType }, properties, mastery,
  ...(extra.ammunitionType ? { ammunitionType: extra.ammunitionType } : {}),
});

export const STARTING_EQUIPMENT_CATALOG = Object.freeze({
  'calligrapher-supplies': tool('calligraphers-supplies', "Calligrapher's Supplies", 5, { gp: 10, sp: 0, cp: 0 }),
  'thieves-tools': tool('thieves-tools', "Thieves' Tools", 1, { gp: 25, sp: 0, cp: 0 }, 'kit', 'dex'),
  'gaming-set-dice': tool('gaming-set-dice', 'Gaming Set: Dice', 0, { gp: 0, sp: 1, cp: 0 }, 'gaming', 'wis'),
  'gaming-set-dragonchess': tool('gaming-set-dragonchess', 'Gaming Set: Dragonchess', 0, { gp: 1, sp: 0, cp: 0 }, 'gaming', 'wis'),
  'gaming-set-playing-cards': tool('gaming-set-playing-cards', 'Gaming Set: Playing Cards', 0, { gp: 0, sp: 5, cp: 0 }, 'gaming', 'wis'),
  'gaming-set-three-dragon-ante': tool('gaming-set-three-dragon-ante', 'Gaming Set: Three-Dragon Ante', 0, { gp: 1, sp: 0, cp: 0 }, 'gaming', 'wis'),
  dagger: weapon('dagger', 'Dagger', '1d4', 'piercing', 1, { gp: 2, sp: 0, cp: 0 }, ['Finesse', 'Light', 'Thrown (Range 20/60)'], 'Nick'),
  'shortbow': weapon('shortbow', 'Shortbow', '1d6', 'piercing', 2, { gp: 25, sp: 0, cp: 0 }, ['Ammunition (Range 80/320; Arrow)', 'Two-Handed'], 'Vex', { weaponType: 'simpleR', rangeType: 'ranged', weaponGroup: 'bows', handlingType: 'twoHanded', ammunitionType: 'arrows' }),
  'quarterstaff': weapon('quarterstaff', 'Quarterstaff', '1d6', 'bludgeoning', 4, { gp: 0, sp: 2, cp: 0 }, ['Versatile (1d8)'], 'Topple', { weaponGroup: 'staffs', handlingType: 'versatile' }),
  spear: weapon('spear', 'Spear', '1d6', 'piercing', 3, { gp: 1, sp: 0, cp: 0 }, ['Thrown (Range 20/60)', 'Versatile (1d8)'], 'Sap', { weaponGroup: 'spears', handlingType: 'versatile' }),
  'book-prayers': item('book-prayers', 'Book (prayers)', 5, { gp: 25, sp: 0, cp: 0 }, 1, 'Prayer text.'),
  'book-history': item('book-history', 'Book (history)', 5, { gp: 25, sp: 0, cp: 0 }, 1, 'History text.'),
  'holy-symbol-amulet': item('holy-symbol-amulet', 'Holy Symbol (Amulet)', 1, { gp: 5, sp: 0, cp: 0 }),
  'holy-symbol-emblem': item('holy-symbol-emblem', 'Holy Symbol (Emblem)', 0, { gp: 5, sp: 0, cp: 0 }),
  'holy-symbol-reliquary': item('holy-symbol-reliquary', 'Holy Symbol (Reliquary)', 2, { gp: 5, sp: 0, cp: 0 }),
  parchment: item('parchment', 'Parchment', 0, { gp: 0, sp: 1, cp: 0 }),
  robe: item('robe', 'Robe', 4, { gp: 1, sp: 0, cp: 0 }),
  crowbar: item('crowbar', 'Crowbar', 5, { gp: 2, sp: 0, cp: 0 }, 1, 'Gives Advantage on Strength checks where its leverage applies.'),
  pouch: item('pouch', 'Pouch', 1, { gp: 0, sp: 5, cp: 0 }),
  'travelers-clothes': item('travelers-clothes', "Clothes, Traveler's", 4, { gp: 2, sp: 0, cp: 0 }),
  arrows: item('arrows', 'Arrows', 1, { gp: 1, sp: 0, cp: 0 }, 20),
  'healers-kit': {
    ...item('healers-kit', "Healer's Kit", 3, { gp: 5, sp: 0, cp: 0 }, 1, 'Contains ten uses. Target eligibility and stabilization remain manually adjudicated.'),
    actionCost: 'utilize',
    uses: { value: 10, max: 10, recovery: 'none', recharge: 0 },
  },
  quiver: item('quiver', 'Quiver', 1, { gp: 1, sp: 0, cp: 0 }, 1, 'Holds up to 20 arrows.'),
  // --- Livro do Jogador 2024 (PT-BR) + Ravenloft: The Horrors Within starter gear ---
  adaga: weapon('adaga', 'Adaga', '1d4', 'piercing', 1, { gp: 2, sp: 0, cp: 0 }, ['Finesse', 'Light', 'Thrown (Range 20/60)'], 'Nick'),
  cajado: weapon('cajado', 'Cajado', '1d6', 'bludgeoning', 4, { gp: 0, sp: 2, cp: 0 }, ['Versatile (1d8)'], 'Topple', { weaponGroup: 'staffs', handlingType: 'versatile' }),
  foice: weapon('foice', 'Foice', '1d4', 'slashing', 2, { gp: 1, sp: 0, cp: 0 }, ['Light', 'Nick'], 'Nick'),
  lanca: weapon('lanca', 'Lança', '1d6', 'piercing', 3, { gp: 1, sp: 0, cp: 0 }, ['Thrown (Range 20/60)', 'Versatile (1d8)'], 'Sap', { weaponGroup: 'spears', handlingType: 'versatile' }),
  'besta-leve': weapon('besta-leve', 'Besta Leve', '1d8', 'piercing', 5, { gp: 25, sp: 0, cp: 0 }, ['Ammunition (Range 80/320; Crossbow Bolt)', 'Loading', 'Two-Handed'], 'Slow', { weaponType: 'simpleR', rangeType: 'ranged', weaponGroup: 'crossbows', handlingType: 'twoHanded', ammunitionType: 'Crossbow Bolts' }),
  'arco-curto': weapon('arco-curto', 'Arco Curto', '1d6', 'piercing', 2, { gp: 25, sp: 0, cp: 0 }, ['Ammunition (Range 80/320; Arrow)', 'Two-Handed'], 'Vex', { weaponType: 'simpleR', rangeType: 'ranged', weaponGroup: 'bows', handlingType: 'twoHanded', ammunitionType: 'arrows' }),
  'ferramentas-de-ladrao': tool('ferramentas-de-ladrao', 'Ferramentas de Ladrão', 1, { gp: 25, sp: 0, cp: 0 }, 'kit', 'dex'),
  'suprimentos-de-caligrafo': tool('suprimentos-de-caligrafo', 'Suprimentos de Calígrafo', 5, { gp: 10, sp: 0, cp: 0 }),
  'ferramentas-de-artesao': tool('ferramentas-de-artesao', 'Ferramentas de Artesão', 5, { gp: 5, sp: 0, cp: 0 }),
  'instrumento-musical': tool('instrumento-musical', 'Instrumento Musical', 1, { gp: 15, sp: 0, cp: 0 }, 'performance', 'cha'),
  'kit-de-falsificacao': tool('kit-de-falsificacao', 'Kit de Falsificação', 1, { gp: 15, sp: 0, cp: 0 }, 'kit', 'int'),
  'kit-de-herbalismo': tool('kit-de-herbalismo', 'Kit de Herbalismo', 3, { gp: 5, sp: 0, cp: 0 }, 'artisan', 'wis'),
  'ferramentas-de-carpinteiro': tool('ferramentas-de-carpinteiro', 'Ferramentas de Carpinteiro', 5, { gp: 8, sp: 0, cp: 0 }),
  'ferramentas-de-cartografo': tool('ferramentas-de-cartografo', 'Ferramentas de Cartógrafo', 2, { gp: 15, sp: 0, cp: 0 }, 'artisan', 'wis'),
  'ferramentas-de-navegador': tool('ferramentas-de-navegador', 'Ferramentas de Navegador', 2, { gp: 25, sp: 0, cp: 0 }, 'kit', 'wis'),
  'kit-de-cura': { ...item('kit-de-cura', 'Kit de Curandeiro', 3, { gp: 5, sp: 0, cp: 0 }, 1, 'Contém dez usos. A elegibilidade do alvo e a estabilização são decididas manualmente.'), actionCost: 'utilize', uses: { value: 10, max: 10, recovery: 'none', recharge: 0 } },
  algibeiras: item('algibeiras', 'Algibeiras', 1, { gp: 0, sp: 5, cp: 0 }),
  'roupas-de-viagem': item('roupas-de-viagem', 'Roupas de Viagem', 4, { gp: 2, sp: 0, cp: 0 }),
  'roupas-finas': item('roupas-finas', 'Roupas Finas', 6, { gp: 15, sp: 0, cp: 0 }),
  'saco-de-dormir': item('saco-de-dormir', 'Saco de Dormir', 7, { gp: 1, sp: 0, cp: 0 }),
  espelho: item('espelho', 'Espelho', 0.5, { gp: 5, sp: 0, cp: 0 }),
  fantasia: item('fantasia', 'Fantasia', 3, { gp: 5, sp: 0, cp: 0 }),
  perfume: item('perfume', 'Perfume', 0, { gp: 5, sp: 0, cp: 0 }),
  lampada: item('lampada', 'Lâmpada', 1, { gp: 0, sp: 5, cp: 0 }),
  oleo: item('oleo', 'Óleo (frasco)', 1, { gp: 0, sp: 1, cp: 0 }),
  'livro-filosofia': item('livro-filosofia', 'Livro (filosofia)', 5, { gp: 25, sp: 0, cp: 0 }, 1, 'Texto de filosofia.'),
  pergaminho: item('pergaminho', 'Pergaminho', 0, { gp: 0, sp: 1, cp: 0 }),
  'balde-de-ferro': item('balde-de-ferro', 'Balde de Ferro', 2, { gp: 0, sp: 2, cp: 0 }),
  pa: item('pa', 'Pá', 2, { gp: 0, sp: 2, cp: 0 }),
  virote: item('virote', 'Virote', 0.05, { gp: 0, sp: 5, cp: 0 }),
  flechas: item('flechas', 'Flechas', 0.05, { gp: 0, sp: 5, cp: 0 }),
  grilhoes: item('grilhoes', 'Grilhões', 5, { gp: 30, sp: 0, cp: 0 }),
  'lanterna-coberta': item('lanterna-coberta', 'Lanterna Coberta', 2, { gp: 1, sp: 0, cp: 0 }),
  tenda: item('tenda', 'Tenda', 5, { gp: 2, sp: 0, cp: 0 }),
  corda: item('corda', 'Corda (15 metros)', 10, { gp: 1, sp: 0, cp: 0 }),
  'agua-benta': item('agua-benta', 'Água Benta (frasco)', 1, { gp: 25, sp: 0, cp: 0 }),
  'apito-sinal': item('apito-sinal', 'Apito de Sinal', 0, { gp: 5, sp: 0, cp: 0 }),
  isqueiro: item('isqueiro', 'Isqueiro', 0, { gp: 1, sp: 0, cp: 0 }),
  tocha: item('tocha', 'Tocha', 1, { gp: 0, sp: 1, cp: 0 }),
  odre: item('odre', 'Odre', 5, { gp: 2, sp: 0, cp: 0 }),
  'kit-disfarce': item('kit-disfarce', 'Kit de Disfarce', 3, { gp: 25, sp: 0, cp: 0 }),
  frasco: item('frasco', 'Frasco', 0, { gp: 0, sp: 2, cp: 0 }),
  cesta: item('cesta', 'Cesta', 2, { gp: 0, sp: 4, cp: 0 }),
  sino: item('sino', 'Sino', 0.5, { gp: 1, sp: 0, cp: 0 }),
  vela: item('vela', 'Vela', 0, { gp: 0, sp: 1, cp: 0 }),
  tinta: item('tinta', 'Tinta (frasco)', 0, { gp: 1, sp: 0, cp: 0 }),
  'caneta-tinteiro': item('caneta-tinteiro', 'Caneta-tinteiro', 0, { gp: 0, sp: 5, cp: 0 }),
  papel: item('papel', 'Papel (folha)', 0, { gp: 0, sp: 5, cp: 0 }),
});

const PACKAGES = Object.freeze({
  acolyte: { A: { gp: 8, items: ['calligrapher-supplies', 'book-prayers', 'holy-symbol-choice', 'parchment-10', 'robe'] }, B: { gp: 50, items: [] } },
  criminal: { A: { gp: 16, items: ['daggers-2', 'thieves-tools', 'crowbar', 'pouches-2', 'travelers-clothes'] }, B: { gp: 50, items: [] } },
  sage: { A: { gp: 8, items: ['quarterstaff', 'calligrapher-supplies', 'book-history', 'parchment-8', 'robe'] }, B: { gp: 50, items: [] } },
  soldier: { A: { gp: 14, items: ['spear', 'shortbow', 'arrows', 'gaming-set-choice', 'healers-kit', 'quiver', 'travelers-clothes'] }, B: { gp: 50, items: [] } },
  // --- Livro do Jogador 2024 (PT-BR): pacotes A/B das demais origens (valores/itens das descrições) ---
  andarilho: { A: { gp: 16, items: ['adagas-2', 'ferramentas-de-ladrao', 'gaming-set-choice', 'algibeiras-2', 'roupas-de-viagem', 'saco-de-dormir'] }, B: { gp: 50, items: [] } },
  artesao: { A: { gp: 32, items: ['ferramentas-de-artesao', 'algibeiras-2', 'roupas-de-viagem'] }, B: { gp: 50, items: [] } },
  artista: { A: { gp: 11, items: ['instrumento-musical', 'espelho', 'fantasias-2', 'perfume', 'roupas-de-viagem'] }, B: { gp: 50, items: [] } },
  charlatao: { A: { gp: 15, items: ['kit-de-falsificacao', 'fantasia', 'roupas-finas'] }, B: { gp: 50, items: [] } },
  eremita: { A: { gp: 16, items: ['cajado', 'kit-de-herbalismo', 'lampada', 'livro-filosofia', 'oleo-3', 'roupas-de-viagem', 'saco-de-dormir'] }, B: { gp: 50, items: [] } },
  escriba: { A: { gp: 23, items: ['suprimentos-de-caligrafo', 'lampada', 'oleo-3', 'pergaminho-12', 'roupas-finas'] }, B: { gp: 50, items: [] } },
  fazendeiro: { A: { gp: 30, items: ['foice', 'ferramentas-de-carpinteiro', 'kit-de-cura', 'balde-de-ferro', 'pa'] }, B: { gp: 50, items: [] } },
  guarda: { A: { gp: 12, items: ['lanca', 'besta-leve', 'virotes-20', 'gaming-set-choice', 'quiver', 'grilhoes', 'lanterna-coberta', 'roupas-de-viagem'] }, B: { gp: 50, items: [] } },
  guia: { A: { gp: 3, items: ['arco-curto', 'flechas-20', 'ferramentas-de-cartografo', 'quiver', 'roupas-de-viagem', 'saco-de-dormir', 'tenda'] }, B: { gp: 50, items: [] } },
  marinheiro: { A: { gp: 20, items: ['adaga', 'ferramentas-de-navegador', 'corda', 'roupas-de-viagem'] }, B: { gp: 50, items: [] } },
  mercador: { A: { gp: 22, items: ['ferramentas-de-navegador', 'algibeiras-2', 'roupas-de-viagem'] }, B: { gp: 50, items: [] } },
  nobre: { A: { gp: 29, items: ['gaming-set-choice', 'perfume', 'roupas-finas'] }, B: { gp: 50, items: [] } },
  // --- Ravenloft: The Horrors Within ---
  'haunted-one': { A: { gp: 14, items: ['gaming-set-choice', 'crowbar', 'agua-benta', 'espelho', 'oleo-2', 'apito-sinal', 'isqueiro', 'travelers-clothes', 'tochas-5', 'odre'] }, B: { gp: 50, items: [] } },
  investigator: { A: { gp: 16, items: ['kit-disfarce', 'grilhoes', 'pa', 'travelers-clothes', 'frascos-3'] }, B: { gp: 50, items: [] } },
  'spirit-medium': { A: { gp: 32, items: ['dagger', 'gaming-set-choice', 'cesta', 'sino', 'velas-8', 'tinta', 'caneta-tinteiro', 'papel-5', 'isqueiro', 'travelers-clothes'] }, B: { gp: 50, items: [] } },
});

const OVERRIDES = Object.freeze({
  'daggers-2': ['dagger', 2], 'pouches-2': ['pouch', 2], 'parchment-10': ['parchment', 10], 'parchment-8': ['parchment', 8],
  'adagas-2': ['adaga', 2], 'algibeiras-2': ['algibeiras', 2], 'pergaminho-12': ['pergaminho', 12],
  'oleo-3': ['oleo', 3], 'oleo-2': ['oleo', 2], 'fantasias-2': ['fantasia', 2], 'virotes-20': ['virote', 20],
  'flechas-20': ['flechas', 20], 'velas-8': ['vela', 8], 'papel-5': ['papel', 5], 'tochas-5': ['tocha', 5],
  'frascos-3': ['frasco', 3],
});

export function backgroundEquipmentPackageOptions(identifier) {
  return PACKAGES[identifier] ? ['A', 'B'] : [];
}

/** Resolve a selected A/B package before any actor or item write. */
export function resolveBackgroundEquipment(identifier, selection = {}) {
  const packages = PACKAGES[identifier];
  if (!packages || !packages[selection.package]) return { valid: false, errors: ['invalid-equipment-package'], gp: 0, items: [] };
  const bundle = packages[selection.package];
  const items = [];
  for (const entry of bundle.items) {
    let id = entry;
    let quantity = null;
    if (OVERRIDES[entry]) [id, quantity] = OVERRIDES[entry];
    else if (entry === 'holy-symbol-choice') {
      const forms = { amulet: 'holy-symbol-amulet', emblem: 'holy-symbol-emblem', reliquary: 'holy-symbol-reliquary' };
      id = forms[selection.holySymbol];
      if (!id) return { valid: false, errors: ['holy-symbol-form-required'], gp: 0, items: [] };
    } else if (entry === 'gaming-set-choice') {
      const gameSets = {
        'Gaming Set: Dice': 'gaming-set-dice',
        'Gaming Set: Dragonchess': 'gaming-set-dragonchess',
        'Gaming Set: Playing Cards': 'gaming-set-playing-cards',
        'Gaming Set: Three-Dragon Ante': 'gaming-set-three-dragon-ante',
      };
      id = gameSets[selection.tool];
      if (!id) return { valid: false, errors: ['gaming-set-choice-required'], gp: 0, items: [] };
    }
    const record = STARTING_EQUIPMENT_CATALOG[id];
    if (!record) return { valid: false, errors: ['equipment-catalog-entry-missing'], gp: 0, items: [] };
    items.push({ name: record.name, type: record.type, data: { ...record, price: { ...record.price }, quantity: quantity ?? record.quantity ?? 1 } });
  }
  return { valid: true, errors: [], gp: bundle.gp, items };
}
