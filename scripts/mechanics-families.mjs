import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { inventoryEntry } from './mechanics-inventory.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const addonsRoot = path.resolve(root, '..', '..', 'addons');
const packages = [
  { name: 'srd5e', directory: path.join(root, 'packs') },
  ...['dnd55-livro-do-jogador', 'dnd55-livro-do-mestre', 'dnd55-livro-dos-monstros', 'dnd55-horrors-within']
    .map((name) => ({ name, directory: path.join(addonsRoot, name, 'compendiums') })),
];

function parse(value) {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value || '{}'); } catch { return {}; }
}

function words(value) { return String(value || '').toLowerCase().replace(/[’']/g, "'"); }
function matches(text, patterns) { return patterns.some((pattern) => pattern.test(text)); }

function classify(row, data) {
  const type = row.type || '';
  const text = words([row.name, row.identifier, data.description, data.activation?.type,
    data.actionType, data.statBlock?.entries?.map((entry) => `${entry.name} ${entry.text}`).join(' '),
    data.biography, data.details?.biography].join(' '));
  const tags = [];
  const add = (tag) => { if (!tags.includes(tag)) tags.push(tag); };
  const featureType = type === 'feature' || type === 'feat';
  if (featureType) {
    if (data.uses || /once per|regain|recover|expended|charges?|uma vez por|recupera|recuperar|usos?|cargas?/i.test(text)) add('uses-and-recovery');
    if (/bonus action|reaction|additional action|ação bônus|reação|ação adicional/i.test(text)) add('action-economy-or-trigger');
    if (/aura|within \d+ feet|within \d+ foot|radius|a até \d+ pés/i.test(text)) add('aura-or-range');
    if (/dash|disengage|speed|movement|move up to|fly|climb|swim|teleport|jump|deslocamento|mover|voar|escalar|nadar|teletransport|salto|correr|disparada|desengajar|passo do vento/i.test(text)) add('movement');
    if (/attack roll|weapon attack|spell attack|when you hit|damage roll|extra damage|sneak attack|critical hit|ataque|quando você acerta|dano|crítico|acerta/i.test(text)) add('attack-and-damage');
    if (/saving throw|ability check|skill check|advantage|disadvantage|reroll|roll a d20|salvaguarda|teste de habilidade|teste de perícia|vantagem|desvantagem|rerrol|jogada de iniciativa/i.test(text)) add('roll-modifier-or-save');
    if (/hit points|healing|regain .* hit|temporary hit points|pontos de vida|cura|curar|pv temporários/i.test(text)) add('healing-and-hit-points');
    if (/resistance|immune|immunity|condition|incapacitated|poisoned|frightened|charmed|invisible|prone|resistência|imunidade|imune|condição|incapacitado|envenenado|amedrontado|enfeitiçado|invisível|caído/i.test(text)) add('defense-and-conditions');
    if (/spell|spell slot|cantrip|cast|casting|magical|magia|espaço de magia|truque|conjurar|conjuração|feitiçaria|mágic/i.test(text)) add('spellcasting');
    if (/proficien|expertise|skill|tool|language|training|proficiência|especialização|perícia|ferramenta|idioma|treinamento/i.test(text)) add('proficiency-and-choice');
    if (/companion|summon|summoned|steed|wild shape|beast form|transform|companheiro|invocar|convocar|montaria|forma selvagem|transformar/i.test(text)) add('forms-and-summons');
    if (/choose|choice|option|select|replace .* when you finish|escolha|escolher|opção|selecione|substitua/i.test(text)) add('choices-and-progression');
  } else if (type === 'spell') {
    if (data.attack || /spell attack|ataque mágico/i.test(text)) add('spell-attack');
    if (data.save || /saving throw|salvaguarda/i.test(text)) add('spell-save');
    if (data.healing || /healing|restore hit points|cura|pontos de vida/i.test(text)) add('spell-healing');
    if (data.damage || /damage|dano/i.test(text)) add('spell-damage');
    if (data.effects?.length || /condition|condição|invisible|frightened|paralyzed|envenenado/i.test(text)) add('spell-condition-or-effect');
    if (data.concentration || /concentration|concentração/i.test(text)) add('concentration');
  } else if (type === 'npc') {
    const entries = Array.isArray(data.statBlock?.entries) ? data.statBlock.entries : [];
    if (entries.some((entry) => entry.attack || entry.damage?.length)) add('npc-attack-damage');
    if (entries.some((entry) => entry.save || entry.saveDc || /saving throw|salvaguarda/i.test(entry.text || ''))) add('npc-saving-throw');
    if (entries.some((entry) => /recharge|per day|uses|recarga|por dia/i.test(`${entry.name} ${entry.text}`))) add('npc-limited-use');
    if (entries.some((entry) => /condition|frightened|poisoned|stunned|grappled|condição|amedrontado|envenenado|atordoado|agarrado/i.test(entry.text || ''))) add('npc-condition');
  } else if (type === 'weapon') {
    add('attack-and-damage');
    if (data.mastery || data.properties?.mastery) add('weapon-mastery');
  } else if (type === 'armor') {
    add('armor-class');
  } else if (type === 'tool') {
    add('proficiency-check');
  } else if (type === 'container') {
    add('capacity-and-contents');
  } else if (type === 'consumable' || type === 'item') {
    if (data.uses) add('uses-and-charges');
    if (data.effects?.length) add('declared-effect');
    if (data.activation || data.actionType) add('activation-cost');
    if (type === 'consumable' && /potion|healing|hit points|cura|pontos de vida/i.test(text)) add('consumable-healing');
    if (data.attunement && data.attunement !== 'none') add('attunement');
  } else if (type === 'vehicle') {
    add('vehicle-actions-and-movement');
  } else if (['class', 'subclass', 'background', 'race'].includes(type)) {
    if (data.skills || data.languages || data.proficiencies) add('proficiency-and-grants');
    if (data.choices || data.options || /choose|choice|escolha|à sua escolha/i.test(text)) add('character-choice');
  }

  let family;
  let basis;
  const id = String(data.identifier || '').toLowerCase();
  const knownFeatureFamilies = new Map([
    ['great-weapon-fighting', 'attack-and-damage-rider'], ['body-and-mind', 'passive-derived-stat'],
    ['deflect-energy', 'defense-save-and-condition'], ['fleet-step', 'movement-and-action-economy'],
    ['flurry-of-blows', 'attack-and-damage-rider'], ['foe-slayer', 'attack-and-damage-rider'],
    ['font-of-magic', 'spellcasting-modifier-or-resource'], ['primal-champion', 'passive-derived-stat'],
    ['relentless-hunter', 'spellcasting-modifier-or-resource'], ['tactical-master', 'attack-and-damage-rider'],
    ['thiefs-reflexes', 'movement-and-action-economy'], ['campeao-primitivo', 'passive-derived-stat'],
    ['caos-controlado', 'roll-intervention-and-checks'], ['combatente-heroico', 'roll-intervention-and-checks'],
    ['fonte-de-magia', 'spellcasting-modifier-or-resource'], ['instintos-primitivos', 'roll-intervention-and-checks'],
    ['magia-fascinante', 'spellcasting-modifier-or-resource'], ['passo-veloz', 'movement-and-action-economy'],
    ['prodigio-maior', 'roll-intervention-and-checks'], ['raizes-devastadoras', 'attack-and-damage-rider'],
    ['subclasse-de-guerreiro', 'build-choice-and-grant'], ['subclasse-de-paladino', 'build-choice-and-grant'],
    ['superioridade-em', 'attack-and-damage-rider'], ['hollow-warden-foe', 'attack-and-damage-rider'],
    ['hollow-warden-relentless', 'spellcasting-modifier-or-resource'], ['reanimator-subclass', 'build-choice-and-grant'],
  ]);
  const knownFeatureTags = new Map([
    ['defense', ['passive-defense']], ['defensivo', ['passive-defense']],
    ['great-weapon-fighting', ['weapon-damage-reroll']], ['two-weapon-fighting', ['offhand-damage-modifier']],
    ['body-and-mind', ['ability-score-increase']], ['deflect-energy', ['damage-type-coverage']],
    ['draconic-resilience', ['armor-class-formula', 'hit-point-maximum']],
    ['extra-attack', ['attack-count-by-class-level']], ['three-extra-attacks', ['attack-count-by-class-level']],
    ['two-extra-attacks', ['attack-count-by-class-level']], ['hollow-warden-extra', ['attack-count-by-class-level']],
    ['feral-senses', ['sense-range', 'visibility-condition']], ['hollow-warden-feral', ['sense-range', 'visibility-condition']],
    ['sentidos-selvagens', ['blindsight-range']],
    ['foe-slayer', ['spell-damage-die']], ['hollow-warden-foe', ['spell-damage-die']],
    ['primal-champion', ['ability-score-increase']], ['campeao-primitivo', ['ability-score-increase']],
    ['relentless-hunter', ['concentration-protection']], ['hollow-warden-relentless', ['concentration-protection']],
    ['tactical-master', ['weapon-mastery-substitution']], ['thiefs-reflexes', ['extra-turn-initiative']],
    ['unarmored-defense', ['armor-class-formula']], ['defesa-sem-armadura', ['armor-class-formula']],
    ['blind-fighting', ['blindsight-range']], ['luta-as-cegas', ['blindsight-range']],
    ['combatente-heroico', ['heroic-inspiration-refresh']], ['instintos-primitivos', ['initiative-advantage']],
    ['prodigio-maior', ['roll-extra-die-choose-result']], ['raizes-devastadoras', ['weapon-reach-modifier']],
    ['subclasse-de-guerreiro', ['subclass-grant-choice']], ['subclasse-de-paladino', ['subclass-grant-choice']],
    ['superioridade-em', ['superiority-die-scaling', 'maneuver-options']], ['reanimator-subclass', ['subclass-feature-grant']],
  ]);
  for (const tag of knownFeatureTags.get(id) || []) add(tag);
  if (knownFeatureFamilies.has(id)) {
    family = knownFeatureFamilies.get(id);
    basis = 'identifier-matched-to-rule-text';
  }
  if (type === 'JournalEntry') return { family: 'editorial-reference', tags: ['editorial'], basis: 'entry-type' };
  if (type === 'spell') {
    family = 'spellcasting-resolution';
    basis = 'entry-type';
  } else if (type === 'npc') {
    family = 'creature-statblock-and-turn-actions';
    basis = 'entry-type';
  } else if (type === 'vehicle') {
    family = 'vehicle-statblock-and-movement'; basis = 'entry-type';
  } else if (['class', 'subclass', 'background', 'race'].includes(type)) {
    family = 'character-progression-and-grants'; basis = 'entry-type';
  } else if (type === 'feature' || type === 'feat') {
    basis ||= 'description-keywords';
    if (family) {
      if (!tags.length) add('mechanic-detail-review');
      return { family, tags, basis };
    }
    if (/\bspells?\b/i.test(String(row.name || ''))) {
      family = 'spellcasting-modifier-or-resource';
      basis = 'entry-name-and-spell-grant';
    }
    else if (matches(text, [/aura/, /within \d+ feet/, /a até \d+ pés/])) family = 'aura-and-proximity';
    else if (matches(text, [/wild shape/, /companion/, /summon/, /steed/, /beast form/, /transform/, /forma selvagem/, /companheiro/, /invocar/, /convocar/, /montaria/, /transform/])) family = 'forms-and-summons';
    else if (matches(text, [/spellcasting/, /spell slot/, /metamagic/, /cantrip/, /cast .* spell/, /magic action/, /spells known/, /prepare .* spell/, /conjuração/, /espaço de magia/, /metamagia/, /truque/, /conjurar/, /magia/, /magias/, /feitiçaria/, /concentração/])) family = 'spellcasting-modifier-or-resource';
    else if (matches(text, [/saving throw/, /resistance/, /immune/, /immunity/, /when .* hits you/, /reduce .* damage/, /half .* damage/, /condition/, /salvaguarda/, /resistência/, /imune/, /imunidade/, /quando .* acerta você/, /reduz .* dano/, /metade .* dano/, /condição/])) family = 'defense-save-and-condition';
    else if (matches(text, [/attack roll/, /weapon attack/, /when you hit/, /extra attack/, /damage roll/, /extra damage/, /sneak attack/, /critical hit/, /ataque/, /quando você acerta/, /ataque extra/, /dano/, /ataque furtivo/, /crítico/])) family = 'attack-and-damage-rider';
    else if (matches(text, [/dash/, /disengage/, /move up to/, /speed/, /movement/, /teleport/, /fly/, /climb/, /jump/, /disparada/, /desengajar/, /mover/, /deslocamento/, /teletransport/, /voar/, /escalar/, /salto/])) family = 'movement-and-action-economy';
    else if (matches(text, [/saving throw/, /ability check/, /skill check/, /advantage/, /disadvantage/, /reroll/, /roll a d20/, /teste/, /salvaguarda/, /vantagem/, /desvantagem/, /rerrol/])) family = 'roll-intervention-and-checks';
    else if (matches(text, [/hit points/, /healing/, /regain .* hit/, /temporary hit points/, /restore .* hit/, /pontos de vida/, /cura/, /curar/, /pv temporários/])) family = 'healing-and-hit-points';
    else if (data.uses || matches(text, [/once per/, /regain/, /recover/, /expended/, /charges?/, /short rest/, /long rest/, /uma vez por/, /recupera/, /descanso curto/, /descanso longo/, /usos?/])) family = 'resource-use-and-recovery';
    else if (matches(text, [/proficien/, /expertise/, /skill/, /tool/, /language/, /training/, /proficiência/, /especialização/, /perícia/, /ferramenta/, /idioma/, /treinamento/])) family = 'proficiency-and-choice';
    else if (matches(text, [/choose/, /choice/, /option/, /select/, /replace .* rest/, /escolha/, /escolher/, /opção/, /selecione/, /substitua/])) family = 'build-choice-and-grant';
    else if (matches(text, [/armor class/, /ac is equal/, /resistance/, /speed increases/, /darkvision/, /blindsight/, /classe de armadura/, /resistência/, /deslocamento aumenta/, /visão no escuro/, /visão às cegas/])) family = 'passive-derived-stat';
    else { family = 'feature-rule-needs-semantic-review'; basis = 'no-safe-keyword-match'; }
  } else if (type === 'weapon') {
    family = 'weapon-attack-and-mastery'; basis = 'entry-type';
  } else if (type === 'armor') {
    family = 'armor-class-and-equipment'; basis = 'entry-type';
  } else if (type === 'tool') {
    family = 'tool-proficiency-and-check'; basis = 'entry-type';
  } else if (type === 'consumable') {
    family = /potion|healing|hit points/i.test(text) ? 'consumable-healing' : 'consumable-activation-and-effect';
    basis = 'entry-type-and-name';
  } else if (type === 'container') {
    family = 'container-capacity-and-inventory'; basis = 'entry-type';
  } else if (type === 'item') {
    family = data.uses ? 'item-activation-and-charges' : data.effects?.length ? 'item-effects-and-equipment' : 'item-equipment-or-reference';
    basis = data.uses ? 'declared-uses' : data.effects?.length ? 'declared-effects' : 'entry-type';
  } else {
    family = 'unmapped-entry-type'; basis = 'no-type-rule';
  }
  if (!tags.length) {
    if (type === 'item') add('no-active-mechanic-fields-declared');
    else if (type === 'npc') add('actions-need-structured-parser-review');
    else if (['class', 'subclass', 'background', 'race'].includes(type)) add('grant-details-not-structured');
    else if (type === 'vehicle') add('vehicle-actions-need-structured-data');
    else if (type === 'feature' || type === 'feat') add('mechanic-detail-review');
    else add('only-shared-type-flow-declared');
  }
  return { family, tags, basis };
}

function quote(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const result = [];
for (const pack of packages) {
  if (!fs.existsSync(pack.directory)) continue;
  for (const file of fs.readdirSync(pack.directory).filter((name) => name.endsWith('.sqlite')).sort()) {
    const db = new DatabaseSync(path.join(pack.directory, file), { readOnly: true });
    try {
      const records = db.prepare('SELECT id, name, type, data FROM entries ORDER BY name, id').all();
      for (const row of records) {
        const data = parse(row.data);
        const inventory = inventoryEntry(`${pack.name}:${path.basename(file, '.sqlite')}`, row);
        const assignment = classify(row, data);
        result.push({ ...inventory, id: row.id || '', family: assignment.family,
          mechanismTags: assignment.tags.join('|'), assignmentBasis: assignment.basis });
      }
    } finally { db.close(); }
  }
}
const columns = ['pack', 'id', 'name', 'type', 'identifier', 'classIdentifier', 'levelGained', 'mechanicsStatus',
  'family', 'mechanismTags', 'assignmentBasis', 'automated', 'manualNoticeKey', 'uses', 'usesMax', 'usesRecovery', 'effectsCount', 'declaredFields'];
const csv = [columns.join(','), ...result.map((row) => columns.map((key) => quote(row[key])).join(','))].join('\n') + '\n';
const output = path.join(root, '.planning', 'FAMILIAS-MECANICAS-ENTRADAS.csv');
fs.writeFileSync(output, csv, 'utf8');
const counts = new Map();
for (const row of result) counts.set(row.family, (counts.get(row.family) || 0) + 1);
console.log(`Wrote ${result.length} entries to ${output}`);
for (const [family, count] of [...counts].sort(([a], [b]) => a.localeCompare(b))) console.log(`${family}: ${count}`);
