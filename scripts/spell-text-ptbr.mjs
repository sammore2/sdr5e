// Portuguese addon spells store their rules only as text. This reads damage, scaling, healing, save and
// attack from that text, so compendium entries and copies already on sheets work without editing data.
const DAMAGE_TYPES = Object.freeze({ 'ácido': 'acid', contundente: 'bludgeoning', cortante: 'slashing', 'elétrico': 'lightning',
  'energético': 'force', 'gélido': 'cold', 'ígneo': 'fire', 'necrótico': 'necrotic', perfurante: 'piercing', 'psíquico': 'psychic',
  radiante: 'radiant', trovejante: 'thunder', venenoso: 'poison' });
const ABILITIES = Object.freeze({ 'força': 'str', destreza: 'dex', 'constituição': 'con', 'inteligência': 'int', sabedoria: 'wis', carisma: 'cha' });
const TYPE = Object.keys(DAMAGE_TYPES).join('|');
const CLASSES = 'Bardo|Bruxo|Clérigo|Druida|Feiticeiro|Guardião|Mago|Paladino';
const typeOf = (word) => DAMAGE_TYPES[String(word || '').toLowerCase()] || '';
const compact = (formula) => String(formula || '').replace(/\s+/g, '');

/** Split a description into its own rules and its scaling text, dropping another spell glued to the end by the import. */
export function ptSpellText(description) {
  let text = String(description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const glued = text.search(new RegExp(`(?:${CLASSES})\\)`));
  if (glued > 0) text = text.slice(0, text.lastIndexOf('. ', glued) + 1);
  const statBlock = text.search(/\bCA \d+ \+ /);
  if (statBlock > 0) text = text.slice(0, statBlock);
  const scaling = text.search(/Usando um Espaço de Magia de Círculo Superior|Aprimoramento de Truque/);
  return scaling < 0 ? { main: text, scaling: '' } : { main: text.slice(0, scaling), scaling: text.slice(scaling) };
}

export function ptSpellAttack(description) {
  return /ataque mágico/i.test(ptSpellText(description).main);
}

export function ptSpellSave(description) {
  const { main } = ptSpellText(description);
  const match = main.match(/salvaguarda de (Força|Destreza|Constituição|Inteligência|Sabedoria|Carisma)/i);
  return match ? { ability: ABILITIES[match[1].toLowerCase()], half: /metade d(?:o|esse|este) dano/i.test(main) } : null;
}

function slotScaling(text, type = '') {
  const match = text.match(/dano([^.]*?) aumentam? em (\d+d\d+)[^.]*?acima de (\d)/i);
  if (!match || /alcance|número|Punho/i.test(match[1])) return null;
  const named = [...match[1].matchAll(new RegExp(TYPE, 'gi'))].map((entry) => typeOf(entry[0]));
  // "O dano Gélido aumenta" scales only that component; an unqualified increase scales the single roll.
  if (type && named.length && !named.includes(type)) return null;
  return { perLevel: match[2], fromLevel: Number(match[3]), atSlotLevel: 1 };
}

function damageFromText(damage, { main, scaling }) {
  if (damage.scaling || damage.scalingByCharacterLevel || damage.components?.length) return damage;
  const rolls = [...main.matchAll(new RegExp(`(\\d+d\\d+(?:\\s*\\+\\s*\\d+)?)(?: pontos)?(?: de)? dano(?: adicional| extra)?(?: (${TYPE})\\b)?`, 'gi'))]
    .map((match) => ({ formula: compact(match[1]), type: typeOf(match[2]), end: match.index + match[0].length, index: match.index }));
  const equal = rolls.length ? null : main.match(new RegExp(`dano (${TYPE}) igual a (\\d+d\\d+)`, 'i'));
  if (equal) rolls.push({ formula: equal[2], type: typeOf(equal[1]), index: equal.index, end: equal.index + equal[0].length });
  const stored = compact(damage.formula);
  const first = stored ? rolls.find((roll) => roll.formula === stored) : rolls[0];
  if (!first) return damage; // hand-edited formula, or a stat block attack: leave it alone
  const next = { ...damage, formula: first.formula, type: damage.type || first.type };
  const second = rolls[rolls.indexOf(first) + 1];
  if (second?.type && first.type && second.type !== first.type && /^\s*e\s*$/.test(main.slice(first.end, second.index))) {
    next.components = [first, second].map(({ formula, type }) => {
      const step = slotScaling(scaling, type);
      return { formula, type, ...(step ? { scaling: step } : {}) };
    });
    return next;
  }
  if (!next.type) {
    const list = main.match(new RegExp(`(?:${TYPE})(?:, (?:${TYPE}))* ou (?:${TYPE})`, 'i'));
    if (list) next.typeChoices = [...list[0].matchAll(new RegExp(TYPE, 'gi'))].map((entry) => typeOf(entry[0]));
  }
  const tiers = [...scaling.matchAll(/(5|11|17) \((\d+d\d+)/g)].map(([, level, formula]) => ({ level: Number(level), formula }));
  if (/^Aprimoramento/.test(scaling)) return tiers.length ? { ...next, scalingByCharacterLevel: tiers } : next;
  const step = slotScaling(scaling, next.type);
  const other = !step && rolls.find((roll) => roll !== first && roll.type && slotScaling(scaling, roll.type));
  if (other) return { ...next, components: [{ formula: next.formula, type: next.type }, { formula: other.formula, type: other.type, scaling: slotScaling(scaling, other.type) }] };
  return step ? { ...next, scaling: step } : next;
}

function healingFromText({ main, scaling }) {
  const up = scaling.match(/cura(?: e o dano)? aumentam? em (\d+(?:d\d+)?)[^.]*?acima de (\d)/i);
  const dice = main.match(/recuperam?[^.]*?Pontos de Vida igua(?:l|is) a (\d+d\d+)( mais (?:o )?seu modificador)?/i);
  if (dice) return { formula: dice[1], addAbility: !!dice[2], ...(up ? { scaling: { perLevel: up[1], fromLevel: Number(up[2]) } } : {}) };
  const direct = main.match(/(?:recuperam?|restaurar?) (\d+d\d+(?: \+ \d+)?) Pontos de Vida/i);
  if (direct) return { formula: direct[1], ...(up ? { scaling: { perLevel: up[1], fromLevel: Number(up[2]) } } : {}) };
  const fixed = main.match(/(?:recuperam?|restaura|restaurando)(?: até)? (\d{2,}) Pontos de Vida/i);
  if (!fixed) return null;
  return { fixed: Number(fixed[1]), ...(up ? { scalingFixed: Number(up[1]), fromLevel: Number(up[2]) } : {}) };
}

/** Spell data with mechanics read from Portuguese text; data that already has them, or other text, comes back unchanged. */
export function withPtSpellMechanics(idata = {}) {
  const description = String(idata.description || '');
  if (!/\b(?:pontos de dano|de dano|Pontos de Vida|Círculo Superior|dano \S+ igual a \d+d\d+)\b/i.test(description)) {
    const up = description.match(/damage increases by (\d+d\d+) for each spell slot level above (\d)/i);
    const damage = idata.damage;
    if (!up || !damage?.formula || damage.scaling || damage.components?.length) return idata;
    return { ...idata, damage: { ...damage, scaling: { perLevel: up[1], fromLevel: Number(up[2]), atSlotLevel: 1 } } };
  }
  const text = ptSpellText(description);
  const healing = idata.healing?.formula ? null : healingFromText(text);
  return { ...idata, damage: damageFromText(idata.damage || {}, text), ...(healing ? { ptHealing: healing } : {}) };
}
