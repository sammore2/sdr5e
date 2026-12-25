// SRD 5.2 monster stat blocks: parse the reference markdown into structured entries,
// and turn those entries into NPC feature items. Pure: no engine access.

/** Comparable spell name: case, spaces and hyphens ignored. */
export const spellNameKey = (name) => String(name || '').toLowerCase().replace(/[^a-z]/g, '');

export const STATBLOCK_SECTIONS = Object.freeze({
  'Traits': 'trait',
  'Actions': 'action',
  'Bonus Actions': 'bonus',
  'Reactions': 'reaction',
  'Legendary Actions': 'legendary',
});

const SECTION_COST = { trait: 'none', action: 'action', bonus: 'bonus_action', reaction: 'reaction', legendary: 'special_timing' };
export const SECTION_LABEL = { trait: 'Traço', action: 'Ação', bonus: 'Ação Bônus', reaction: 'Reação', legendary: 'Ação Lendária' };
const ABILITY_KEYS = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };

const clean = (s) => s.replace(/&emsp;/g, '').replace(/<br\s*\/?>/gi, '').trim();
const plain = (s) => clean(s).replace(/\*\*/g, '').replace(/_/g, '');

function parseUses(name) {
  const m = name.match(/\(([^)]*)\)\s*$/);
  if (!m) return null;
  const inner = m[1];
  const recharge = inner.match(/(?:Recharge|Recarrega|Recarga)\s*([2-6])/i);
  if (recharge) return { recharge: Number(recharge[1]), text: `Recharge ${recharge[1]}${recharge[1] === '6' ? '' : '–6'}` };
  const perDay = inner.match(/(\d+)\/(?:Day|Dia)/i);
  if (perDay) return { max: Number(perDay[1]), recovery: 'lr', text: `${perDay[1]}/Day` };
  return null;
}

function parseDamage(text) {
  const parts = [];
  const re = /(\d+)\s*\(([0-9d+\s−-]+)\)\s+([A-Z][a-z]+)\s+damage/g;
  let m;
  while ((m = re.exec(text))) {
    // Conditional extras ("plus 2 (1d4) ... if the attack roll had Advantage", versatile "or ... if used with two hands") stay in the text only.
    if (/^\s*(if|when|while)\b/i.test(text.slice(re.lastIndex))) continue;
    if (/\bor\s*$/i.test(text.slice(0, m.index))) continue;
    parts.push({ formula: m[2].replace(/\s+/g, '').replace(/−/g, '-'), type: m[3].toLowerCase() });
  }
  const ptRe = /(\d+)\s*\(([0-9d+\s−-]+)\)\s+de\s+dano\s+([A-ZÀ-Ÿ][a-zà-ÿ]+)/gi;
  while ((m = ptRe.exec(text))) {
    if (/^\s*(se|quando|enquanto)\b/i.test(text.slice(ptRe.lastIndex))) continue;
    parts.push({ formula: m[2].replace(/\s+/g, '').replace(/−/g, '-'), type: m[3].toLowerCase() });
  }
  if (!parts.length) {
    const flat = text.match(/\b(\d+)\s+([A-Z][a-z]+)\s+damage/);
    if (flat) parts.push({ formula: flat[1], type: flat[2].toLowerCase() });
  }
  if (!parts.length) {
    const flat = text.match(/\b(\d+)\s+de\s+dano\s+([A-ZÀ-Ÿ][a-zà-ÿ]+)/i);
    if (flat) parts.push({ formula: flat[1], type: flat[2].toLowerCase() });
  }
  return parts;
}

/** One stat block entry from its markdown paragraph(s). */
export function parseEntry(section, rawName, rawBody) {
  const name = plain(rawName).replace(/\.$/, '').trim();
  const body = rawBody.join('\n');
  const text = plain(body);
  // Plain text, one paragraph per line pair, like every other item description (the item sheet edits it as text).
  const entry = { section, name, text: rawBody.map((p) => plain(p)).filter(Boolean).join('\n\n') };
  const uses = parseUses(name);
  if (uses) entry.uses = uses;
  const attack = text.match(/(Melee or Ranged|Melee|Ranged) Attack Roll:\s*([+−-]\d+)/)
    || text.match(/(Ataque corpo a corpo ou à distância|Ataque corpo a corpo|Ataque à distância|Ataque mágico corpo a corpo|Ataque mágico à distância):\s*([+−-]\d+)/i);
  if (attack) {
    entry.attack = { kind: attack[1].toLowerCase().replace(/ /g, '-'), bonus: Number(attack[2].replace('−', '-')) };
    const hit = text.match(/(?:Hit|Acerto):\s*([\s\S]*?)(?:Miss:|Erro:|$)/i);
    entry.damage = parseDamage(hit ? hit[1] : text);
  }
  const save = text.match(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) Saving Throw:\s*DC (\d+)/)
    || text.match(/Salvaguarda de (Força|Destreza|Constituição|Inteligência|Sabedoria|Carisma):\s*CD\s*(\d+)/i);
  if (save) {
    const translatedAbilities = { força: 'str', destreza: 'dex', constituição: 'con', inteligência: 'int', sabedoria: 'wis', carisma: 'cha' };
    const ability = ABILITY_KEYS[save[1].toLowerCase()] || translatedAbilities[save[1].toLowerCase()];
    entry.save = { ability, dc: Number(save[2]) };
    const fail = text.match(/(?:Failure|Falha):\s*([\s\S]*?)(?:Success:|Sucesso:|Failure or Success:|Falha ou Sucesso:|$)/i);
    if (!entry.damage) entry.damage = parseDamage(fail ? fail[1] : text);
  }
  if (/^Spellcasting/i.test(name)) {
    const dc = text.match(/spell save DC (\d+)/i);
    const hitBonus = text.match(/([+−-]\d+) to hit with spell attacks/i);
    entry.spellcasting = { dc: dc ? Number(dc[1]) : null, attackBonus: hitBonus ? Number(hitBonus[1].replace('−', '-')) : null, spells: [] };
    for (const line of rawBody) {
      const freq = line.match(/\*\*([^*]+?):\*\*/);
      if (!freq) continue;
      // The reference leaves one list (Storm Giant) without italics.
      const lists = [...line.matchAll(/_([^_]+?)_/g)].map((m) => m[1]);
      if (!lists.length) lists.push(plain(line.slice(freq.index + freq[0].length)).replace(/\([^)]*\)/g, ''));
      for (const list of lists) {
        for (const name of list.split(',')) if (name.trim()) entry.spellcasting.spells.push({ name: name.trim(), freq: freq[1].trim() });
      }
    }
  }
  return entry;
}

/** Parse every stat block of an SRD 5.2 markdown file: { name -> { ac, initiative, legendaryIntro, entries } }. */
export function parseStatBlocks(markdown) {
  const lines = markdown.replace(/\r/g, '').split('\n');
  const blocks = new Map();
  let lastHeading = '';
  let block = null;
  let section = null;
  let current = null;
  const flush = () => {
    if (current && block) block.entries.push(parseEntry(current.section, current.name, current.body));
    current = null;
  };
  for (const line of lines) {
    const heading = line.match(/^#{2,4}\s+(.+?)\s*$/);
    if (heading) {
      flush();
      const title = heading[1].trim();
      if (STATBLOCK_SECTIONS[title] && block) { section = STATBLOCK_SECTIONS[title]; continue; }
      lastHeading = title;
      block = null;
      section = null;
      continue;
    }
    const ac = line.match(/^\*\*AC\*\*\s*(\d+)(?:.*?\*\*Initiative\*\*\s*([+−-]\d+))?/);
    if (ac && lastHeading) {
      block = { name: lastHeading, ac: Number(ac[1]), initiative: ac[2] ? Number(ac[2].replace('−', '-')) : null, legendaryIntro: '', entries: [] };
      blocks.set(lastHeading, block);
      continue;
    }
    if (!block || !section) continue;
    const start = line.match(/^\*\*_(.+?)_\*\*\s*(.*)$/);
    if (start) {
      flush();
      current = { section, name: start[1], body: [start[2]] };
      continue;
    }
    if (section === 'legendary' && !current && /^_Legendary Action Uses/.test(line)) {
      block.legendaryIntro = plain(line);
      continue;
    }
    if (current && line.trim() && !/^<hr>$/.test(line.trim())) current.body.push(line);
  }
  flush();
  return blocks;
}

const PORTUGUESE_ATTACK_KINDS = new Map([
  ['corpo a corpo', 'melee'],
  ['à distância', 'ranged'],
  ['corpo a corpo ou à distância', 'melee-or-ranged'],
]);
const PORTUGUESE_DAMAGE_TYPES = new Map([
  ['ácido', 'acid'], ['contundente', 'bludgeoning'], ['gélido', 'cold'],
  ['ígneo', 'fire'], ['energético', 'force'], ['elétrico', 'lightning'],
  ['necrótico', 'necrotic'], ['perfurante', 'piercing'], ['venenoso', 'poison'],
  ['psíquico', 'psychic'], ['radiante', 'radiant'], ['cortante', 'slashing'],
  ['trovejante', 'thunder'],
]);
const PORTUGUESE_ABILITIES = new Map([
  ['força', 'str'], ['destreza', 'dex'], ['constituição', 'con'],
  ['inteligência', 'int'], ['sabedoria', 'wis'], ['carisma', 'cha'],
]);

function readDirectDamage(text) {
  const parts = [];
  let rest = text.trimStart();
  while (rest) {
    // Each component must start here and be linked by an explicit additive word.
    // Match the damage type in full so a damaged OCR word cannot become a tag.
    const match = /^(\d+)(?:\s*\((\d+d\d+(?:\s*[+−-]\s*\d+)?)\))?\s+de\s+dano\s+(\p{L}+)(?!\p{L})/iu.exec(rest);
    const type = PORTUGUESE_DAMAGE_TYPES.get(match?.[3].toLowerCase());
    if (!match || !type) return [];
    parts.push({ formula: (match[2] || match[1]).replace(/\s+/g, '').replace('−', '-').toLowerCase(), type });
    rest = rest.slice(match[0].length);
    const plus = /^\s+(?:mais|e)\s+(?=\d)/i.exec(rest);
    if (!plus) {
      // A choice or an attached condition may change the damage itself.
      if (/^\s+(?:ou|se|quando|enquanto)\b/i.test(rest)) return [];
      return parts;
    }
    rest = rest.slice(plus[0].length);
  }
  return [];
}

/** Decode only a top-level, already named action from localized addon data. */
function normalizeStoredAction(entry) {
  if (!['action', 'bonus', 'reaction', 'legendary'].includes(entry.section) || typeof entry.text !== 'string') return entry;
  const text = plain(entry.text).replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ');
  const result = { ...entry };
  const attack = /^Ataque (?:mágico )?(corpo a corpo ou à distância|corpo a corpo|à distância):\s*([+−-]\d+)(?=[,\s]|$)/i.exec(text);
  const save = /^Salvaguarda de (\p{L}+):\s*CD\s+(\d+)(?=[,.\s]|$)/iu.exec(text);
  const saveAbility = PORTUGUESE_ABILITIES.get(save?.[1].toLowerCase());
  if (attack && !result.attack) {
    result.attack = { kind: PORTUGUESE_ATTACK_KINDS.get(attack[1].toLowerCase()), bonus: Number(attack[2].replace('−', '-')) };
  }
  if (saveAbility && !result.save) result.save = { ability: saveAbility, dc: Number(save[2]) };
  if (attack && !result.damage?.length) {
    const hits = [...text.matchAll(/\bAcerto:\s*/gi)];
    if (hits.length === 1) {
      const damage = readDirectDamage(text.slice(hits[0].index + hits[0][0].length));
      if (damage.length) result.damage = damage;
    }
  }
  if (saveAbility && !result.damage?.length) {
    // Model half damage only when the action gives a separate, explicit
    // success clause. Conditional costs and secondary effects stay in text.
    const outcomes = /\bFalha:\s*([\s\S]+?)\bSucesso:\s*Metade do dano(?:\s+apenas)?[.!](?:\s|$)/i.exec(text);
    const hasSecondaryAction = /\b(?:Salvaguarda de\s+\p{L}+|Ataque[^:.;]*|Falha ou Sucesso):/iu.test(outcomes?.[1] || '');
    if (outcomes && !hasSecondaryAction) {
      const damage = readDirectDamage(outcomes[1]);
      if (damage.length) {
        result.damage = damage;
        result.halfOnSave = true;
      }
    }
  }
  if (!result.uses) {
    // A recharge/daily use is attached only when it is part of the action's own name.
    const uses = parseUses(entry.name || '');
    if (uses) result.uses = uses;
  }
  return result;
}

/** Spells a stat block lists, once each, with their daily uses (max 0 = at will). */
export function statBlockSpells(statBlock) {
  const spells = new Map();
  for (const { name, freq } of (statBlock?.entries || []).flatMap((e) => e.spellcasting?.spells || [])) {
    const perDay = Number(String(freq || '').match(/^(\d+)\s*\/\s*Day/i)?.[1]) || 0;
    if (!spells.has(name)) spells.set(name, { name, uses: { value: perDay, max: perDay, recovery: perDay ? 'lr' : 'none' } });
  }
  return [...spells.values()];
}

/** Feature item payloads (name, type, data) for an NPC from its stored stat block. */
export function statBlockItems(statBlock, baseFeatureData = {}) {
  const entries = Array.isArray(statBlock?.entries) ? statBlock.entries : [];
  return entries.map((raw, index) => {
    const e = normalizeStoredAction(raw);
    const damage = Array.isArray(e.damage) ? e.damage : [];
    const useMax = Number(e.uses?.max) || (Number(e.uses?.recharge) > 0 ? 1 : 0);
    const intro = e.section === 'legendary' && statBlock.legendaryIntro && index === entries.findIndex((x) => x.section === 'legendary')
      ? `${statBlock.legendaryIntro}\n\n` : '';
    return {
      name: e.name,
      type: 'feature',
      data: {
        ...baseFeatureData,
        identifier: `statblock-${index}`,
        source: e.source || statBlock.source || 'SRD 5.2 (CC-BY-4.0)',
        featureType: 'monster',
        actionCost: SECTION_COST[e.section] || 'unknown',
        description: intro + (e.text || ''),
        uses: { ...(baseFeatureData.uses || {}), value: e.uses?.recharge ? 1 : (e.uses?.max || 0), max: String(useMax), recovery: e.uses?.recovery || 'none', recharge: e.uses?.recharge || 0 },
        damage: { ...(baseFeatureData.damage || {}), formula: damage.map((d) => d.formula).join('+'), type: damage.map((d) => d.type).join(' + ') },
        monster: {
          damageComponents: damage,
          halfOnSave: e.halfOnSave === true || /\bSuccess: Half damage/i.test(e.text || ''),
          section: e.section,
          attackBonus: e.attack ? e.attack.bonus : null,
          attackKind: e.attack?.kind || '',
          saveAbility: e.save?.ability || '',
          saveDC: e.save?.dc || (e.spellcasting?.dc ?? null),
          spells: e.spellcasting?.spells || [],
        },
      },
    };
  });
}
