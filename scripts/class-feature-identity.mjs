// Identifiers from the Livro do Jogador feature pack, scoped by class.
// The localized item keeps its name, source and identifier in storage.
const bookIdentifiers = {
  barbarian: {
    'furia-implacavel': 'relentless-rage', 'golpe-brutal': 'brutal-strike', 'golpe-brutal-fortalecido': 'improved-brutal-strike',
    'campeao-primitivo': 'primal-champion', retaliacao: 'retaliation', 'presenca-intimidante': 'intimidating-presence',
    furia: 'rage', 'ataque-imprudente': 'reckless-attack', 'sentido-de-perigo': 'danger-sense',
    'movimento-rapido': 'fast-movement', 'instintos-primitivos': 'feral-instinct',
    'defesa-sem-armadura': 'unarmored-defense', 'forca-indomavel': 'indomitable-might',
    'furia-persistente': 'persistent-rage', 'furia-irracional': 'mindless-rage',
    'conhecimento-primordial': 'primal-knowledge', frenesi: 'frenzy', 'bote-instintivo': 'instinctive-pounce',
  },
  bard: {
    'palavras-de-criacao': 'words-of-creation', 'palavras-de-interrupcao': 'cutting-words', 'proficiencias-bonus': 'bonus-proficiencies',
    'pericia-inigualavel': 'peerless-skill',
    'pau-pra-toda-obra': 'jack-of-all-trades', 'contra-encantamento': 'countercharm',
    'fonte-de-inspiracao': 'font-of-inspiration', 'inspiracao-superior': 'superior-inspiration',
    'segredos-magicos': 'magical-secrets',
  },
  cleric: {
    'fulminar-mortos-vivos': 'sear-undead', 'intervencao-divina': 'divine-intervention', 'intervencao-divina-maior': 'greater-divine-intervention',
    'discipulo-da-vida': 'disciple-of-life', 'preservar-a-vida': 'preserve-life', 'curandeiro-abencoado': 'blessed-healer',
    'cura-suprema': 'supreme-healing',
    'ordem-divina': 'divine-order', 'canalizar-divindade': 'channel-divinity',
    'golpes-abencoados': 'blessed-strikes', 'golpes-abencoados-aprimorados': 'improved-blessed-strikes',
  },
  druid: {
    'companheiro-selvagem': 'wild-companion', 'ressurgimento-selvagem': 'wild-resurgence', 'magias-bestiais': 'beast-spells',
    'magias-do-circulo-da-terra': 'circle-of-the-land-spells', 'recuperacao-natural': 'natural-recovery', 'protecao-natural': 'natures-ward',
    'santuario-natural': 'natures-sanctuary',
    'ordem-primal': 'primal-order', 'forma-selvagem': 'wild-shape', arquidruida: 'archdruid',
    'furia-elemental': 'elemental-fury', 'furia-elemental-aprimorada': 'improved-elemental-fury',
  },
  fighter: {
    'estilo-de-luta': 'fighting-style', 'estilo-de-luta-adicional': 'additional-fighting-style',
    'recuperar-folego': 'second-wind', 'mente-tatica': 'tactical-mind', 'surto-de-acao': 'action-surge',
    'ajuste-tatico': 'tactical-shift', 'mestre-tatico': 'tactical-master', indomavel: 'indomitable', 'ataques-estudados': 'studied-attacks',
    'dois-ataques-extras': 'two-extra-attacks', 'tres-ataques-extras': 'three-extra-attacks',
    'critico-aprimorado': 'improved-critical', 'critico-superior': 'superior-critical',
    'atleta-extraordinario': 'remarkable-athlete', sobrevivente: 'survivor',
  },
  monk: {
    'defletir-ataques': 'deflect-attacks', 'defletir-energia': 'deflect-energy', 'golpe-atordoante': 'stunning-strike',
    'movimento-acrobatico': 'acrobatic-movement', 'corpo-e-mente': 'body-and-mind', 'tecnica-da-mao-espalmada': 'open-hand-technique',
    'passo-veloz': 'fleet-step', 'palma-vibrante': 'quivering-palm',
    'artes-marciais': 'martial-arts', 'foco-do-monge': 'monks-focus', 'defesa-sem-armadura': 'unarmored-defense',
    'movimento-sem-armadura': 'unarmored-movement', 'metabolismo-incomum': 'uncanny-metabolism',
    'queda-lenta': 'slow-fall', 'golpes-potencializados': 'empowered-strikes', evasao: 'evasion',
    'sobrevivente-disciplinado': 'disciplined-survivor', 'restauro-pessoal': 'self-restoration',
    'foco-perfeito': 'perfect-focus', 'defesa-superior': 'superior-defense',
    'foco-aprimorado': 'heightened-focus', 'integridade-corporal': 'wholeness-of-body',
  },
  paladin: {
    'destruicao-do-paladino': 'paladins-smite', 'estilo-de-luta': 'fighting-style', 'montaria-fiel': 'faithful-steed',
    'aura-de-protecao': 'aura-of-protection', 'repudiar-inimigos': 'abjure-foes', 'aura-de-coragem': 'aura-of-courage',
    'toque-restaurador': 'restoring-touch', 'aura-expandida': 'aura-expansion', 'arma-sagrada': 'sacred-weapon',
    'aura-de-devocao': 'aura-of-devotion', 'resplendor-sagrado': 'holy-nimbus',
    'maos-consagradas': 'lay-on-hands', 'canalizar-divindade': 'channel-divinity',
    'golpes-radiantes': 'radiant-strikes' },
  ranger: {
    'estilo-de-luta': 'fighting-style', 'explorador-habil': 'deft-explorer', especialista: 'ranger-expertise',
    'predador-implacavel': 'relentless-hunter', 'veu-da-natureza': 'natures-veil', 'cacador-preciso': 'precise-hunter',
    'matador-de-inimigos-favoritos': 'foe-slayer', 'defesa-do-cacador': 'superior-hunters-defense',
    'inimigo-favorito': 'favored-enemy', incansavel: 'tireless', 'sentidos-selvagens': 'feral-senses', errante: 'roving' },
  rogue: {
    especialista: 'expertise', 'giria-do-ladrao': 'thieves-cant', 'mira-firme': 'steady-aim',
    'golpe-astuto': 'cunning-strike', 'esquiva-sobrenatural': 'uncanny-dodge', 'golpe-astuto-aprimorado': 'improved-cunning-strike',
    'golpes-sujos': 'devious-strikes', 'mao-leve': 'fast-hands', 'andarilho-de-telhados': 'second-story-work',
    'furtividade-suprema': 'supreme-sneak', 'usar-dispositivo-magico': 'use-magic-device', 'reflexos-de-ladrao': 'thiefs-reflexes',
    'ataque-furtivo': 'sneak-attack', 'acao-ardilosa': 'cunning-action', evasao: 'evasion',
    'talento-confiavel': 'reliable-talent', 'mente-escorregadia': 'slippery-mind', elusivo: 'elusive',
    'golpe-de-sorte': 'stroke-of-luck',
  },
  sorcerer: {
    metamagia: 'metamagic', 'feiticaria-encarnada': 'sorcery-incarnate', 'apoteose-arcana': 'arcane-apotheosis',
    'afinidade-elemental': 'elemental-affinity', 'asas-de-dragao': 'dragon-wings',
    'restauracao-feiticeira': 'sorcerous-restoration', 'fonte-de-magia': 'font-of-magic',
    'resiliencia-draconica': 'draconic-resilience', 'feiticaria-inata': 'innate-sorcery' },
  warlock: {
    'invocacoes-misticas': 'eldritch-invocations', 'magia-de-pacto': 'pact-magic', 'contatar-patrono': 'contact-patron',
    'arcana-mistica': 'mystic-arcanum', 'bencao-do-tenebroso': 'dark-ones-blessing', 'a-sorte-do-proprio-tenebroso': 'dark-ones-own-luck',
    'resistencia-infera': 'fiendish-resilience', 'lancar-no-inferno': 'hurl-through-hell',
    'astucia-magica': 'magical-cunning', 'mestre-mistico': 'eldritch-master' },
  wizard: {
    'adepto-de-ritual': 'ritual-adept', academico: 'scholar', 'truque-potente': 'potent-cantrip',
    'versado-em-evocacao': 'evocation-savant', 'esculpir-magias': 'sculpt-spells', 'evocacao-potencializada': 'empowered-evocation',
    sobrecarga: 'overchannel',
    'recuperacao-arcana': 'arcane-recovery', 'memorizar-magia': 'memorize-spell',
    'maestria-de-magias': 'spell-mastery', 'assinatura-magica': 'signature-spells',
  },
};

const extraAttackClasses = new Set(['barbarian', 'bard', 'fighter', 'monk', 'paladin', 'ranger']);
const masteryClasses = new Set(['barbarian', 'fighter', 'paladin', 'ranger', 'rogue']);

export function classFeatureIdentifier(data = {}) {
  const { classIdentifier, identifier } = data;
  if (identifier === 'ataque-extra' && extraAttackClasses.has(classIdentifier)) return 'extra-attack';
  if (identifier === 'maestria-em-arma' && masteryClasses.has(classIdentifier)) return 'weapon-mastery';
  const aliases = Object.hasOwn(bookIdentifiers, classIdentifier) ? bookIdentifiers[classIdentifier] : null;
  return aliases && Object.hasOwn(aliases, identifier) ? aliases[identifier] : identifier;
}

/** Use on read paths. Resource writes must continue spreading the original item data. */
export function classFeatureData(data = {}) {
  const identifier = classFeatureIdentifier(data);
  return identifier === data.identifier ? data : { ...data, identifier };
}
