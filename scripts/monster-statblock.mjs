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
const escapeHtml = (s) => s.replace(/&(?!emsp;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Markdown emphasis of the SRD text to HTML, after escaping.
const inlineHtml = (s) => escapeHtml(clean(s))
  .replace(/\*\*_?([^*]+?)_?\*\*/g, '<strong>$1</strong>')
  .replace(/_([^_]+)_/g, '<em>$1</em>');
const plain = (s) => clean(s).replace(/\*\*/g, '').replace(/_/g, '');

function parseUses(name) {
  const m = name.match(/\(([^)]*)\)\s*$/);
  if (!m) return null;
  const inner = m[1];
  const recharge = inner.match(/Recharge (\d)/i);
  if (recharge) return { recharge: Number(recharge[1]), text: `Recharge ${recharge[1]}${recharge[1] === '6' ? '' : '–6'}` };
  const perDay = inner.match(/(\d+)\/Day/i);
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
  if (!parts.length) {
    const flat = text.match(/\b(\d+)\s+([A-Z][a-z]+)\s+damage/);
    if (flat) parts.push({ formula: flat[1], type: flat[2].toLowerCase() });
  }
  return parts;
}

/** One stat block entry from its markdown paragraph(s). */
export function parseEntry(section, rawName, rawBody) {
  const name = plain(rawName).replace(/\.$/, '').trim();
  const body = rawBody.join('\n');
  const text = plain(body);
  const entry = { section, name, html: rawBody.map((p) => `<p>${inlineHtml(p)}</p>`).join('') };
  const uses = parseUses(name);
  if (uses) entry.uses = uses;
  const attack = text.match(/(Melee or Ranged|Melee|Ranged) Attack Roll:\s*([+−-]\d+)/);
  if (attack) {
    entry.attack = { kind: attack[1].toLowerCase().replace(/ /g, '-'), bonus: Number(attack[2].replace('−', '-')) };
    const hit = text.match(/Hit:\s*([\s\S]*?)(?:Miss:|$)/);
    entry.damage = parseDamage(hit ? hit[1] : text);
  }
  const save = text.match(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) Saving Throw:\s*DC (\d+)/);
  if (save) {
    entry.save = { ability: ABILITY_KEYS[save[1].toLowerCase()], dc: Number(save[2]) };
    const fail = text.match(/Failure:\s*([\s\S]*?)(?:Success:|Failure or Success:|$)/);
    if (!entry.damage) entry.damage = parseDamage(fail ? fail[1] : text);
  }
  if (/^Spellcasting/i.test(name)) {
    const dc = text.match(/spell save DC (\d+)/i);
    const hitBonus = text.match(/([+−-]\d+) to hit with spell attacks/i);
    entry.spellcasting = { dc: dc ? Number(dc[1]) : null, attackBonus: hitBonus ? Number(hitBonus[1].replace('−', '-')) : null, spells: [] };
    for (const line of rawBody) {
      const freq = line.match(/\*\*([^*]+?):\*\*/);
      if (!freq) continue;
      for (const m of line.matchAll(/_([^_]+?)_/g)) {
        for (const name of m[1].split(',')) if (name.trim()) entry.spellcasting.spells.push({ name: name.trim(), freq: freq[1].trim() });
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

/** Feature item payloads (name, type, data) for an NPC from its stored stat block. */
export function statBlockItems(statBlock, baseFeatureData = {}) {
  const entries = Array.isArray(statBlock?.entries) ? statBlock.entries : [];
  return entries.map((e, index) => {
    const damage = Array.isArray(e.damage) ? e.damage : [];
    const intro = e.section === 'legendary' && statBlock.legendaryIntro && index === entries.findIndex((x) => x.section === 'legendary')
      ? `<p><em>${escapeHtml(statBlock.legendaryIntro)}</em></p>` : '';
    return {
      name: e.name,
      type: 'feature',
      data: {
        ...baseFeatureData,
        identifier: `statblock-${index}`,
        source: 'SRD 5.2 (CC-BY-4.0)',
        featureType: 'monster',
        actionCost: SECTION_COST[e.section] || 'unknown',
        description: intro + (e.html || ''),
        uses: { ...(baseFeatureData.uses || {}), value: e.uses?.max || 0, max: String(e.uses?.max || 0), recovery: e.uses?.recovery || 'none', recharge: e.uses?.recharge || 0 },
        damage: { ...(baseFeatureData.damage || {}), formula: damage.map((d) => d.formula).join('+'), type: damage.map((d) => d.type).join(' + ') },
        monster: {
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
