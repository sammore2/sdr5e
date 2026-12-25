# Mapa de cobertura mecânica — SRD5E e addons D&D 5.5

## Objetivo

Cobrir mecanicamente cada habilidade publicada pelo SRD5E e pelos addons D&D 5.5, marcando com precisão o que é automático, assistido, parcial ou manual. “Cobrir” não significa que toda regra usa o mesmo código: significa que toda entrada tem uma classificação, dados estruturados suficientes, um fluxo de ficha coerente e um estado de suporte verificável.

## Fontes de conteúdo

| Origem | Conteúdo confirmado | Caminho |
|---|---|---|
| SRD5E | 231 features, 17 feats, 17 espécies, 12 subclasses e 339 magias | `packs/source/{features,feats,races,subclasses,spells}.json` |
| D&D 5.5 — Livro do Jogador | Classes, subclasses, features, espécies, antecedentes, feats, magias e equipamento | `E:/LoomVTT/marketplace/addons/dnd55-livro-do-jogador/compendiums/` |
| D&D 5.5 — Livro do Mestre | Itens mágicos e journal | `E:/LoomVTT/marketplace/addons/dnd55-livro-do-mestre/compendiums/` |
| D&D 5.5 — Livro dos Monstros | Monstros e journal | `E:/LoomVTT/marketplace/addons/dnd55-livro-dos-monstros/compendiums/` |
| Ravenloft: The Horrors Within | Subclasses, features, antecedentes, feats, magias, itens mágicos, monstros e journal | `E:/LoomVTT/marketplace/addons/dnd55-horrors-within/compendiums/` |

Os quatro addons são compêndios sem comportamento próprio em `client.js`; dependem do SRD5E para ativar os dados mecânicos.

### Contagem dos addons

| Addon | Distribuição por tipo de conteúdo |
|---|---|
| Livro do Jogador | 12 classes, 48 subclasses, 406 features, 10 espécies, 16 antecedentes, 75 feats, 357 magias, 133 itens/equipamentos/ferramentas/armas/armaduras |
| Livro do Mestre | 275 itens mágicos/consumíveis |
| Livro dos Monstros | 199 NPCs |
| Horrors Within | 7 subclasses, 53 features, 7 feats, 3 antecedentes, 36 magias, 35 itens mágicos/1 container, 61 NPCs |

O inventário tabular, com **3.219 registros** de todos os tipos dos packs SRD5E e addons, está em [`INVENTARIO-COBERTURA-MECANICA.csv`](INVENTARIO-COBERTURA-MECANICA.csv). Esse total não é de habilidades únicas: contém objetos sem regra ativa, fontes repetidas e entries editoriais. Ele registra identificadores, origem, usos/recuperação, efeitos declarados e estado explícito de suporte. Campos vazios indicam que a entrada não os declara; isso não prova ausência de comportamento específico em código. A auditoria mais detalhada dos addons está em [`MAPA-ADDONS-MECANICAS.md`](MAPA-ADDONS-MECANICAS.md), e o agrupamento dos fluxos reutilizáveis por família está em [`FAMILIAS-MECANICAS.md`](FAMILIAS-MECANICAS.md).

## Decomposição do inventário

As 3.219 linhas se dividem por tipo de conteúdo. A contagem vem das linhas do CSV; `item` inclui itens gerais e não significa que tudo seja mágico ou ativável.

| Grupo de revisão | Tipos incluídos | Registros | Leitura prática |
|---|---|---:|---|
| Progressão de personagem | classes 24, subclasses 67, features 690, feats 99, espécies 27, antecedentes 23 | 930 | Revisar escolhas, proficiências, bônus passivos, usos e gatilhos; múltiplas entries podem compartilhar um resolver. |
| Conjuração | magias 732 | 732 | Validar fórmula, ataque/save, alvo/área, cura/dano, concentração, duração e condições. |
| Equipamento | armas 75, armaduras 26, ferramentas 68, itens 704, consumíveis 67, containers 14 | 954 | Separar equipamento passivo, consumíveis, itens com usos e objetos sem regra mecânica. |
| Criaturas e veículos | NPCs 590, veículos 7 | 597 | Auditar ações, ataques, salvaguardas, dano, recarga, condições e recursos. |
| Conteúdo editorial | journals 6 | 6 | Regra e referência longas; não são habilidades acionáveis por si só. |

O segundo eixo é mecânico e atravessa esses tipos: passivas, recursos e descansos, conjuração, modificadores de rolagem, reações/gatilhos, buffs temporários, cura/dano, movimento/sentidos e escolhas de progressão. A meta é compartilhar os resolvers por família e classificar cada entry pela mecânica que ela exige; não escrever um handler novo para cada linha. A distribuição por família ainda não tem contagens verificadas porque o inventário precisa dessa revisão semântica.

### O que já pode ser compartilhado e o que falta

| Família | Base existente | Lacuna real |
|---|---|---|
| Bônus numérico passivo | `bonusesToChanges()` converte atributos, salvaguardas, CA, proficiência, iniciativa, ataques e PV em mudanças do Loom. Efeitos permanentes são sincronizados para features, antecedentes, espécies, classes, subclasses, talentos e itens equipados compatíveis. | Normalizar os dados em cada origem e cobrir bônus com fórmulas, limites, substituições ou requisitos; não presumir que todo texto numérico seja um bônus permanente. |
| Efeito temporário | `item.data.effects[]` guarda definições; a ficha de item cria/abre a configuração de efeito; os fluxos de magia/itens aplicam templates; o Loom processa `changes` e duração. | Features, feats, espécies e subclasses precisam ligar sua ativação/custo/alvo ao mesmo fluxo. Exceções de traits, movimento e sentidos precisam de campos e tradutores validados. |
| Aura visual | Um efeito pode definir visual do tipo `aura`, luz e animação. | Isso desenha/apresenta o efeito; não aplica por si só a regra a criaturas dentro da área. A aura mecânica precisa rastrear alcance, entrada/início de turno, aliados/inimigos, saída e efeitos secundários. O `auraEffect` do schema não tem fluxo ativo identificado. |
| Traits, movimento e sentidos | Há campos estruturados de espécie e leitura de sentidos; o Loom aceita mudanças por chave em `systemData`. | A API de alterações numéricas não modela com segurança arrays como resistências/imunidades. Também falta provar consumidores e unidade/derivação para alterações temporárias de movimento/sentidos. |
| Uso e descanso | Helpers específicos já compartilham contagem, custo e reposição para várias habilidades. | Um contrato comum precisa cobrir PB/atributo/nível, usos compartilhados, cargas, gasto de espaço e recuperação mista sem substituir o comportamento especial de cada habilidade. |
| Rolagem, reação e gatilho | Há resolvers específicos de testes, dano/cura e uma intervenção pós-rolagem; ataques e salvaguardas de NPC usam parser. | Escolher vantagem antes do d20, reações que dependem de outro ator e decisões feitas por quem controla o alvo precisam de eventos/contexto com dono e ordem claros. |

A aba **Effects** da ficha de item configura o efeito no editor do Loom; não é uma interface genérica para toda mecânica de feature. Separar esses conceitos impede que um efeito visual de aura seja contado como proteção/dano automático e que um número no texto seja aplicado sem regra de acúmulo.

### Estado atual da classificação por registro

No inventário regenerado em 2026-12-22, 134 de 3.219 registros têm estado explícito: 15 automáticos, 89 assistidos, 21 parciais e 9 manuais; **3.085 permanecem sem classificação**. Isso mede metadados auditados no inventário, não percentuais de automação nem quantidade de mecânicas únicas. O inventário também reconhece features de addon cobertas por resolvers compartilhados, como Extra Attack, sem exigir metadados editados no addon. Os fluxos e o agrupamento estão em [`FAMILIAS-MECANICAS.md`](FAMILIAS-MECANICAS.md).

## Inventário medido na árvore atual

| Tipo | Entradas | Metadados `mechanicsSupport` ou `effects` observados | Leitura correta |
|---|---:|---:|---|
| Features SRD5E | 231 | 109 declaram `mechanicsSupport`: 10 `automatic`, 71 `assisted`, 19 `partial`, 9 `manual`; 122 sem classificação | Declaração incompleta não prova ausência de handler específico. |
| Feats SRD5E | 17 | Nenhuma declaração `mechanicsSupport` | Fazer classificação entrada por entrada. |
| Espécies SRD5E | 17 | Nenhuma declaração `mechanicsSupport` | Há dados passivos e escolhas; não há status mecânico uniforme. |
| Subclasses SRD5E | 12 | Nenhuma declaração `mechanicsSupport` | Revisar features concedidas e seus gatilhos. |
| Magias SRD5E | 339 | 29 declaram `effects` | O fluxo de conjuração existe; cada efeito precisa ser validado por tipo. |

Contagens reproduzidas lendo as linhas `entries` dos arquivos `packs/source/*.json` em 2026-12-19. As contagens não equivalem a percentuais de implementação.

## Mapa por família mecânica

| Família | Exemplos representativos | Modelo necessário | Situação encontrada |
|---|---|---|---|
| Passiva e permanente | resistência de espécie, sentidos, movimento, proficiência, bônus de feat | Requisitos, origem, escopo, prioridade e forma de remover/recalcular | Loom aceita efeitos permanentes; SRD5E sincroniza alguns bônus/traços, mas os campos cobertos não são universais. |
| Ativa com uso/recurso | Fúria, Second Wind, Lay on Hands, poderes de classe | Botão, validação, custo, alvo, resolver efeito e registrar uso | `activateFeature` e custos reutilizáveis existem; há botões/handlers específicos e muitas descrições ainda manuais. |
| Conjuração e magia concedida | magia de classe, espécie, feat, item ou feature | Fonte de conjuração, atributo, custo/slot, alvo, ataque/save/cura, duração e concentração | Fluxo de magia existe; concessões e exceções precisam apontar para ele com dados completos. |
| Buff e estado temporário | Inspiração Bárdica, vantagem temporária, invisibilidade, voo | Alvo, duração, efeito aplicado, consumo opcional, expiração antecipada | `Loom.effects` cobre duração, alterações numéricas, condições e ações por turno; não cobre por si só gatilhos de rolagem. |
| Modificador de teste | Inspiração, Dark One’s Own Luck, bônus após ver o dado | Tipos de teste válidos, janela de uso, fórmula, reavaliação do resultado e consumo | `d20-intervention-mechanics.mjs` já fornece resolução/intervenção pós-rolagem e é usado no cartão de Inspiração Bárdica. Não cobre vantagem antes do d20, nem verifica cada feature de classe ou seu gasto/recuperação. |
| Reação e gatilho de combate | Deflect Attacks, recursos disparados por ataque/dano/falha | Evento, ordem, reação disponível, alvo, estado anterior/posterior e concorrência | Existem handlers de combate específicos; não existe contrato declarativo que cubra todos os eventos. |
| Escolha/progressão | Fighting Style, Weapon Mastery, opções raciais, escolhas de subclass | Regras de elegibilidade, opções, limite, persistência e sincronização em level-up | Vários fluxos já são estruturados; a cobertura depende da família e da origem do conteúdo. |
| Equipamento e item mágico | cargas, uso, ativação, magia do item, aura/efeito equipado | Requisitos, cargas, recarga, attunement, transferência, duração e esgotamento | Consumo, magia e buffs de item têm infraestrutura; conteúdo precisa declarar campos compatíveis. |
| Ação de monstro | ataque especial, recarga, save, recarga por descanso, reação lendária | Estatística de origem, alvo/área, DC, dano, condição, usos e recarga | Roll engine tem suporte parcial a stat blocks e recargas; revisar contra os dois addons de monstros. |

## Contrato mecânico comum a adicionar/normalizar

Cada entrada relevante deve declarar, quando aplicável:

```js
mechanics: {
  version: 1,
  support: 'automatic', // automatic | assisted | partial | manual
  activation: 'passive' | 'action' | 'bonus-action' | 'reaction' | 'triggered' | 'casting',
  trigger: { event, timing, rollTypes },
  requirements: [],
  cost: { uses, resource, spellSlot },
  target: { kind, range, count },
  effect: { kind, formula, changes, condition, duration },
  consumption: { when, onFailure },
  manualNoticeKey: '',
}
```

O contrato é uma direção para os dados; os campos opcionais devem ser tipados e validados antes de migrar conteúdo. Efeitos numéricos, dano/cura, escolha de alvo e alterações de resultado precisam de resolvers distintos. O catálogo não deve executar JavaScript arbitrário vindo do compêndio.

## Caminhos de implementação

1. **Inventariar** todas as entradas dos cinco packs SRD5E e dos compêndios dos quatro addons; extrair origem, identificador, texto, usos, requisitos e efeito declarado.
2. **Classificar e marcar lacunas** por família acima, com estado de suporte e referência da regra. Não converter descrição em automação por inferência textual sem revisão.
3. **Criar primitivas compartilhadas** para ativação/custos, buff com validade, resolução de D20 Test, reação/gatilho, conjuração concedida e ação de monstro.
4. **Migrar conteúdo por família**, primeiro SRD5E, depois os addons. Cada conteúdo reaproveita os resolvers comuns e só ganha código específico quando sua regra realmente divergir.
5. **Validar por entrada**: regra-fonte, elegibilidade, custo, alvo, resultado, expiração/restauração, idioma, persistência e concorrência entre clientes.
6. **Expor lacunas na ficha**: toda habilidade sem suporte completo mostra estado e instrução contextual, sem parecer que um botão executou efeito que não executou.

## Fatias implementadas nesta rodada

- **Anão e Tiefling**: resistências a veneno, necrótico e fogo declaradas em `bonuses.traits.dr` e compiladas no SQLite. O bônus de HP de Dwarven Toughness é somado na criação e a cada nível (inclusive multiclasse), com teto efetivo separado do máximo bruto.
- **Espécies**: Gnomo recebe vantagem nas salvaguardas de INT, SAB e CAR na ficha e nos cartões de magia. Draconato usa a ancestralidade escolhida para calcular resistência, inclusive quando a escolha foi gravada no formato antigo do assistente. O Livro do Jogador declara resistência e HP por nível de Anão e resistências necrótica/radiante de Aasimar. A ficha também oferece Mãos Curativas: usos iguais ao bônus de proficiência, `PBd4` para um alvo selecionado, cartão de cura vinculado ao alvo e reposição no Descanso Longo. A mesa confirma alcance de toque e registra a ação Mágica. **Conhecimento Pétreo** oferece PB usos, requer confirmação de contato com pedra, concede Sentido Sísmico de 18 m por 10 minutos e recupera no Descanso Longo. **Pico de Adrenalina** oferece PB usos de Correr como Ação Bônus e PV temporários iguais ao PB; recupera em Descanso Curto ou Longo, e a pessoa ainda executa Correr manualmente. Resistência Implacável do Orc permanece pendente: o sistema precisa distinguir redução a 0 HP de morte imediata antes de consumir o uso. Portador da Luz e as opções de Revelação Celestial ainda não têm fluxo mecânico completo.
- **Vigoroso**: o talento do Livro do Jogador declara +2 PV máximos por nível total. A criação inclui o bônus dos talentos concedidos, e a ficha calcula o teto efetivo sem alterar o máximo bruto.
- **Inspiração Bárdica**: recuperação no Descanso Curto a partir de Bardo 5 e por gasto de espaço de magia, quatro templates de dado com validade de uma hora e concessão a um cast selecionado. O Mestre aciona o cartão após a falha para consumir o efeito e recalcular o total, pois o Loom restringe a remoção de efeitos. Alcance e percepção do alvo exigem confirmação. A Ação Bônus do Bardo é controlada manualmente. Se a rolagem veio sem CD ou CA, o cartão pede confirmação da falha e mostra o novo total para o Mestre adjudicar.
- **Templates de efeitos**: clientes GM provisionam e atualizam templates quando itens são criados/alterados. Magia, feature e item verificam templates antes de gastar slot/uso/carga; se faltarem, a ativação é interrompida com orientação.
- **Sopro Dracônico**: calcula CD e dano por nível e ancestralidade, registra usos por proficiência e recupera os usos no Descanso Longo. A mesa seleciona a área e os alvos e decide qual ataque será substituído. **Golias:** a capacidade de carga usa uma categoria acima e o teste para escapar de Agarrado recebe vantagem.
- **Classe**: proficiências e rerrolagem por 1 Focus de Sobrevivente Disciplinado, Mente Escorregadia, alcance de Visão às Cegas de Sentidos Selvagens na ficha, bônus de Movimento sem Armadura por nível de Monge e Reliable Talent em testes proficientes de perícia/ferramenta estão ligados ao ruleset. A detecção por Visão às Cegas no mapa ainda precisa de integração com o motor de visão e validação em runtime.
- **Ataque por gatilho/uma vez por turno**: Ataque Furtivo do Ladino está atualmente sem ativação mecânica. O ataque e o dano de arma seguem fluxos separados; a ficha não valida arma elegível, acerto, vantagem/aliado próximo ou uso no turno. A tradução `ApplySneak` existe, mas não há handler que a consuma. Está em auditoria para ligar o bônus ao resultado de ataque e ao controle de turno sem inventar distância do aliado.
- **Livro do Mestre**: Poção de Cura calcula dados pela raridade e permite beber ou administrar ao alvo selecionado por um cartão com cura vinculada. A mesa confirma a distância ao administrar e registra a Ação Bônus.
- **Livro dos Monstros**: o fluxo da ficha identifica 168 ataques, 130 entradas com dano e 31 salvaguardas nas 616 entradas auditadas. O cartão preserva tipos de dano separados. Subações de recarga dentro de outras ações continuam pendentes.
- **Ações limitadas e recarga**: no compêndio base SRD5E há 330 NPCs e 1.329 entradas; 86 ações têm recarga `Recharge N–6` e 60 entradas declaram usos por dia. No addon Livro dos Monstros (199 NPCs/616 entries) há uma ação explicitamente nomeada com recarga: Teleporte do Cão Teleportador. Ações nomeadas com recarga recebem pool 1/1; usar o ataque, a salvaguarda ou o botão de ação limitada consome o uso. A ficha oferece a rolagem de recarga no início do próximo turno; o jogador/Mestre ainda inicia essa etapa manualmente. A mudança inclui compatibilidade com itens de stat block antigos que tinham `max=0`. Isso não automatiza efeitos secundários como condições ou movimento, nem as recargas citadas apenas dentro do texto de outra ação.
- **Horrors Within**: oito ações revisadas foram acrescentadas aos quatro blocos do compêndio original, com o texto OCR preservado. Ações compostas e condições secundárias continuam pendentes.

O inventário completo de 3.219 entradas segue aberto. Voo Dracônico, Resistência Implacável, a maioria das features dos addons, itens mágicos e ações de monstros ainda precisam de implementação e revisão específica.

## Critérios de conclusão

- 100% das entradas de classes/features, subclasses, feats, espécies, magias, itens mágicos e monstros nos packs incluídos têm estado de suporte registrado.
- Nenhuma entrada marcada como `automatic` ou `assisted` depende apenas do texto para executar sua regra declarada.
- Usos, recursos, slots, reações, alvos e durações são consumidos/restaurados no momento definido pela regra.
- A mesma regra funciona quando vem do pack SRD5E ou de addon, sem duplicar handler por compêndio.
- Cada família tem testes de regra e validação integrada no Loom; itens sem automação mantêm a marcação `manual` e explicam o limite.

## Limite de escopo

“Todas as mecânicas” inclui o conteúdo publicado pelos quatro addons acima, inclusive itens e ações de monstros, não apenas features de personagem. É um programa de trabalho por famílias e releases; não cabe com segurança em um único patch. A implementação deve manter os packs de origem sincronizados com seus SQLite e não afirmar conclusão global até a matriz por entrada ser fechada.




