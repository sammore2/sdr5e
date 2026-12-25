# Plano para fechar as pendências mecânicas

## Meta de encerramento

O escopo fecha quando cada registro mecânico do SRD5E e dos quatro addons estiver classificado e tiver um estado verificável:

- **Automático:** gatilho, custo, alvo, efeito, duração e recuperação são resolvidos pelo sistema sem adjudicação da mesa.
- **Assistido:** o sistema executa a mecânica depois das escolhas ou confirmações que as regras deixam ao jogador/Mestre; os limites são explícitos.
- **Manual:** a regra não pode ser executada com os eventos/dados atuais do VTT. A ficha apresenta uma instrução objetiva e o motivo da limitação.
- **Sem regra acionável:** conteúdo editorial, equipamento sem efeito próprio ou registro duplicado recebe essa classificação com justificativa; não fica `unclassified`.

Não se encerra fase porque a suíte passou. Cada grupo precisa de classificação por entrada, ligação ao fluxo correto e evidência de comportamento. A classificação mede suporte real, não a presença de texto ou botão.

## Estado de partida verificado

- Inventário regenerado em 2026-12-22: 3.219 registros; 134 classificados (15 automatic, 89 assisted, 21 partial, 9 manual) e 3.085 `unclassified`.
- Features de classe SRD5E: 231 registros; 126 classificados (15 automatic, 82 assisted, 20 partial, 9 manual) e 105 `unclassified`.
- A suíte passou com 377 testes e o verificador passou com 152 entry points, 17 referências de manifesto, 12 compêndios e 2 idiomas. Isso não cobre validação visual no Loom.
- A documentação existente tem contagens antigas e estados contraditórios. Atualizá-la junto com cada lote de trabalho.
- Cinco worktrees têm alterações locais. Nenhuma alteração local conta como integrada até comparar com o checkout principal, resolver conflitos, executar verificações e registrar o resultado.
- Reações dependentes de outro jogador precisam preservar quem controla o defensor. O fluxo de decisão/autoridade do Loom é uma dependência explícita; não substituir isso por escrita silenciosa de HP.
- A geração reproduzível agora está disponível em `npm run inventory:mechanics`; a classificação usa `mechanicsSupport` real dos compêndios, sem inferir regra pela descrição.

### Triagem inicial das worktrees

| Worktree | Resultado inicial | Próximo passo |
|---|---|---|
| `.codex-worktrees/passive-features` | Módulos de sopro dracônico, bônus passivo de PV e Powerful Build são idênticos aos do checkout. As versões de Orc Adrenaline Rush e Reckless Attack são anteriores/inferiores em validação ou concorrência. | Não copiar os arquivos inteiros; revisar apenas deltas de passivas que ainda não tenham handler equivalente. |
| `.codex-worktrees/roll-interventions` | `d20-intervention-mechanics.mjs` já é idêntico ao principal e está integrado. `defensive-reactions.mjs` é exclusivo, mas o caminho de reação com decisão autenticada do defensor ainda depende do core. Confirmação no core: `server/index.ts` aceita `system.*`, `module.*` e `socket.*` e chama `broadcastToWorld(type, worldId, data, socketId)`; o SDK expõe `Loom.socket.emit` sem canal de resposta autenticado. | Não integrar reação defensiva pelo broadcast. Core precisa encaminhar pedido ao socket do dono e validar a resposta antes de aplicar dano; enquanto isso, avançar em mecânicas independentes do SRD5E. |
| `.codex-worktrees/spells-items` | Toca arquivos centrais já alterados no principal e remove ações mais recentes em alguns trechos; o parser/NPC e a migração de conteúdo têm mudanças próprias. | Fazer revisão funcional focal por regra/arquivo; não aplicar o diff integral. |
| `.claude/worktrees/loving-mahavira-41902a` | O helper de Monge é um subconjunto mais antigo do helper atual. | Não integrar o helper inteiro; usar apenas deltas que não existam no principal. |
| `.claude/worktrees/magic-item-spellcasting` | `lay-on-hands.mjs` é idêntico ao principal; a worktree contém apenas esse arquivo novo sem outros deltas rastreados. | Considerar reconciliada após verificar o teste/consumidor do principal. |

Esta triagem evita sobrescrita, mas não substitui a revisão funcional das mudanças exclusivas.

## Registro da execução

- `npm run inventory:mechanics` lê os 12 packs SRD5E e os quatro addons diretamente dos SQLite e regrava o CSV. A execução de 2026-12-22 encontrou 3.219 registros: 15 automáticos, 89 assistidos, 21 parciais, 9 manuais e 3.085 `unclassified`.
- Self-Restoration foi corrigida: o fim do turno remove no máximo uma condição, oferece escolha entre condições elegíveis e grava a identidade do turno para evitar repetição. Ainda requer validação visual no Loom.
- Verificação atual: 377 testes passaram e `npm run verify` passou com 152 entry points, 17 referências do manifesto, 12 compêndios e 2 idiomas.
- Fase 0 continua incompleta: as seis worktrees foram inventariadas, mas há diffs locais não reconciliados. Nenhuma está sendo trabalhada por agente ativo neste momento; os agentes Luna disponíveis reportaram limite de uso em 22/12/2026 às 01:53 UTC.
- Worktrees estacionadas: `loving-mahavira-41902a` (feature de Monge; branch tem um commit exclusivo de arte de monstros), `magic-item-spellcasting` (arquivo não commitado de Lay on Hands), `countercharm` (diff amplo e sobreposto ao checkout principal), `passive-features` (passivas/Rage; teste anterior falhou em três casos), `roll-interventions` (reações defensivas; aguarda decisão autenticada do dono pelo core) e `spells-items` (NPC/efeitos/migração com staging local). Não contar alterações isoladas como integradas.
- O checkout principal continua com alterações locais e passa a suíte; validação no Loom e merge permanecem pendentes conforme a instrução do usuário.

## Sequência de execução

### Fase 0 — Consolidar a base e tirar o inventário do caminho

1. Salvar o estado atual do checkout como baseline; não limpar nem resetar mudanças locais.
2. Comparar as cinco worktrees com o checkout principal e com cada uma, por arquivo e função. Marcar cada diff como: já integrado, exclusivo aproveitável, conflito, obsoleto ou dependente do core.
3. Integrar apenas diffs exclusivos que tenham escopo, testes e contrato coerentes. Resolver um domínio por vez; não copiar diretórios inteiros.
4. Regenerar o inventário a partir dos packs atuais e validar totais, origens e estados. Eliminar contagem antiga duplicada e corrigir os documentos que discordam.
5. Criar uma linha de rastreio por entrada: origem, nome/identificador, família mecânica, handler ou razão manual, teste, estado e observação de runtime.

**Porta de saída:** inventário reproduzível e sem contagens contraditórias; alterações de worktree reconciliadas ou explicitamente estacionadas com motivo.

### Fase 1 — Fechar a base compartilhada do SRD5E

Trabalhar por família, compartilhando resolvers. Não abrir tarefas por habilidade isolada quando o comportamento é igual.

1. **Rolagens e intervenções:** bônus, vantagem/desvantagem, substituição/rerrolagem, crítico, ataque, save e resultado de sucesso/falha. Fechar Disciplined Survivor e efeitos equivalentes no mesmo caminho.
2. **Reações a ataque/dano:** Deflect Attacks/Energy e Uncanny Dodge. Especificar evento, defensor autorizado, janela de reação, prevenção de dano, gasto de Focus/uso e redirecionamento. Se o core não fornecer decisão autenticada do dono, abrir a dependência do Loom com contrato mínimo e manter a integração bloqueada até haver caminho seguro.
3. **Dano e cura:** Sneak Attack, Frenzy, Divine/Primal Strike, Blessed Strikes, cura ampliada, redução, resistência, PV temporários e limites de PV. Cobrir vários alvos e dano por componentes.
4. **Recursos e descanso:** usos por PB/atributo/nível, pool compartilhado, custos mistos, Short/Long Rest e recuperação condicional. Conferir concorrência e usos vazios.
5. **Movimento e estados:** Dash, fuga/escala, movimento após crítico, voo, superfícies, velocidade temporária, sentidos, resistências e imunidades. Usar o ledger e efeitos existentes; declarar manual apenas quando o mapa/estado necessário não é exposto.
6. **Magias/poderes concedidos:** garantir que feature, espécie, feat e item encaminhem para o mesmo fluxo de magia com origem, atributo, nível, usos e duração corretos.

**Porta de saída:** as 231 features e as 12 classes SRD5E têm status e fluxo verificado. Todo `manual` tem razão técnica/regra concreta. Sem linhas sem classificação.

### Fase 2 — Subclasses e features dos addons

Auditar as 67 subclasses e 459 features de subclass/addon indicadas pelos packs, começando pelos quatro livros. Agrupar por família da Fase 1.

Para cada feature: conferir nível/pré-requisito, escolha feita, classe/subclasse de origem, custo/uso, gatilho, alvo, duração e recuperação. Ligar comportamento comum aos resolvers compartilhados e separar somente as exceções reais. Revisar também os 24 registros de classe e grants, para confirmar que criar/subir de nível concede exatamente as opções que ativam esses handlers.

**Porta de saída:** cada feature/subclasse tem uma classificação sustentada por teste, handler identificado ou razão manual; escolhas são aplicadas na criação e no level-up sem duplicar itens.

### Fase 3 — Feats e espécies/antecedentes

1. Feats: cobrir 99 entradas, incluindo pré-requisitos, escolhas, usos e efeitos passivos/ativos.
2. Espécies e antecedentes: cobrir 50 entradas de todos os packs; verificar bônus, proficiências, idiomas, sentidos, deslocamentos, magias, usos e equipamento inicial.
3. Reusar os fluxos de efeitos e recursos existentes. Efeito visual de aura não equivale a aura mecânica.

**Porta de saída:** cada registro tem classificação; escolha/benefício aparece na ficha e persiste após criação, level-up e reload.

### Fase 4 — Magias

Revisar as 732 entradas em lotes por perfil funcional: ataque, save, dano, cura, buff/debuff, convocação, movimento/teleporte, área, concentração, ritual e efeito especial.

Validar fórmula, nível/upcast, alcance, alvos, componentes de dano, save e metade no sucesso, concentração, duração, término, origem de item e textos do cartão. Comparar o texto da magia com os campos consumidos; descrição longa sozinha não é automação.

**Porta de saída:** cada magia executa pelo perfil correto ou declara com precisão qual parte exige adjudicação. Nenhuma magia é classificada apenas por ter botão de conjurar.

### Fase 5 — Equipamento, itens mágicos e consumíveis

Separar os 954 registros em passivos, armas/armaduras, ferramentas, consumíveis, itens com cargas, itens que concedem magia e conteúdo sem ativação. Para cada item ativável, mapear ação, custo, carga/uso, alvo, efeito, duração e recarga. Confirmar attunement e consumo sem permitir refill acidental ou gasto duplicado.

**Porta de saída:** todo item está classificado; todo botão corresponde a regra de uso confirmada; objetos sem mecânica não recebem ativação inventada.

### Fase 6 — Criaturas e veículos

Cobrir 590 NPCs e 7 veículos por ação/reação/traço, e não só por bloco. Normalizar ataque, save, dano, área, condição, recarga, usos, concentração e ações lendárias quando os dados dão suporte. Manter o texto original para regras que realmente exigem interpretação.

**Porta de saída:** cada ação tem comportamento estruturado ou motivo manual; rolagens de NPC aplicam alvo, dano e recarga corretos.

### Fase 7 — Verificação final e release

1. Rodar testes por família e `npm run check` no checkout integrado.
2. Conferir manifests, idiomas, fontes JSON e SQLite recompilado.
3. Fazer walkthrough no Loom dos fluxos críticos: criação/level-up, ataque/dano, decisão de reação, magia, descanso e uso de item.
4. Validar permissões com jogador, dono do alvo e GM em pelo menos dois clientes; anotar os casos que não puderem ser testados.
5. Fechar inventário e changelog com itens implementados, assistidos e manuais. Só então preparar versão/release.

**Porta de saída:** não há regressões conhecidas, as limitações são explícitas e todos os números dos documentos vêm do inventário regenerado.

## Organização para manter ritmo

- Trabalhar em lotes que caibam em uma revisão: um resolver/família por lote, várias features compartilhando-o.
- Worktrees paralelas só para domínios sem arquivos centrais compartilhados. Reservar ao integrador `roll-engine.mjs`, handlers delegados, classificação dos packs e documentação; antes de delegar, registrar os arquivos de propriedade.
- Cada lote entrega código, teste, source/SQLite, idioma e atualização do inventário no mesmo ciclo. Se um bloqueio externo surgir, concluir o restante independente e registrar o contrato/dado exato que falta.
- Falha de teste vira diagnóstico e nova tentativa; não vira entrega parcial. A fase continua até passar ou até uma dependência externa reproduzível estar descrita.
- Não chamar um comportamento de concluído porque o botão apareceu. Validar custo, regra, alvo, duração, consumo e recuperação.

## Primeiros lotes depois da consolidação

1. Corrigir o inventário e a documentação contraditória.
2. Comparar/integrar os diffs das worktrees existentes, começando por features passivas e mecânicas de reação.
3. Fechar o contrato de reação com o core e implementar o fluxo de defensor autorizado.
4. Fechar os restantes de classe com resolução compartilhada: movimento pós-crítico, Wild Shape/primal strike, Heightened Focus/Superior Defense, Countercharm/Words of Creation e validação de descanso/estados.

### Continuação registrada em 2026-12-19

- Revalidei o bloqueio das reações defensivas diretamente em `E:\modules\LoomVTT\server\index.ts` (relay customizado, handler de mensagens) e `client/main.ts` (API pública `Loom.socket`). O relay de sistema é broadcast para a sala e não oferece resposta autenticada do proprietário do alvo. Deflect Attacks/Energy e Uncanny Dodge permanecem bloqueadas por esse contrato, sem alteração no core fora do escopo gravável.
- Próxima trilha SRD5E em andamento: integrar Patient Defense e Step of the Wind na ficha, incluindo custos de Focus e benefícios de Heightened Focus. A auditoria confirmou que hoje não há handlers dessas ações; helpers isolados não bastariam.
- Entrega ampliada nessa trilha: a ficha oferece as duas variantes; gasta Focus; registra Dash; Patient Defense no nível 10 rola 2 dados de Artes Marciais para PV temporários; Dodge adiciona desvantagem a ataques quando o alvo vê o atacante e vantagem em salvaguardas de Destreza, e expira no início do turno seguinte pelo tracker. Superior Defense gasta 3 Focus, aplica as resistências por 1 minuto e encerra ao receber Incapacitated. Os registros e SQLite foram sincronizados; inventário: 3.219 registros, 20 parciais e 3.157 sem classificação.
- Restante desta trilha: não existe fluxo de ataques de oportunidade no SRD5E para Disengage suprimir; a linha de visão do Dodge pede confirmação no ataque; o token de aliado autorizado por Heightened Focus precisa ser movido junto. Patient Defense e Step of the Wind permanecem parciais. Busca no Loom core confirmou apenas persistência/relay posterior de `token.move`, sem hook pré-movimento que permita cancelar ou reagir antes de sair do alcance; movimentar aliado também exige autorização de dono para alterar outro Cast.
- Dodge ampliado: `scripts/dodge-mechanics.mjs` agora vincula o estado ao turno que o ativou; `scripts/roll-engine.mjs` aplica seus modificadores em ataques e salvaguardas de Destreza. Testes cobrem expiração, incapacitação/velocidade zero e cancelamento de vantagem/desvantagem. `npm run check` passou com 317 testes e verificação do pack/manifesto.
- Superior Defense agora tem botão na ficha, cobra 3 Focus no início do turno do Monge nível 18+, e `getTraits` inclui resistência a todos os tipos de dano exceto Force pelo prazo persistido de 1 minuto. Se Incapacitated está presente, a resistência não é aplicada; falta persistir o encerramento caso a condição seja removida antes do prazo. O pack registra a feature como parcial; inventário atualizado para 3.219 registros, 21 parciais, 3.157 sem classificação.
- Evasion (Monge/Ladino) agora transforma dano em efeitos de salvaguarda de Destreza com metade no sucesso: sucesso reduz a zero, falha reduz à metade; requer a feature com nível de classe 7+ e fica inativa sob Incapacitated. A salvaguarda continua sendo confirmada pelo jogador no cartão; o contrato foi conectado ao dano de magias. Features dos dois packs foram marcadas como assistidas e o SQLite foi recompilado. `npm run check` passou: 319 testes e verificação de 133 entry points, 17 manifest references, 12 compêndios e 2 idiomas. Inventário regenerado: 3.219 registros (27 assistidos, 7 automáticos, 10 manuais, 20 parciais, 3.155 sem classificação).
- Danger Sense já modificava as salvaguardas de Destreza; agora o registro também declara esse suporte no compêndio, com a exceção de Incapacitated. O SQLite foi recompilado e o inventário regenerado: 3.219 registros (8 automáticos, 27 assistidos, 20 parciais, 10 manuais, 3.154 sem classificação).
- Feral Instinct e Reliable Talent foram conferidas contra os fluxos já existentes: Vantagem em iniciativa com cancelamento por Desvantagem, e mínimo 10 em testes proficientes de perícia/ferramenta. O registro de Feral Instinct ganhou classificação explícita (Reliable Talent já estava classificada); o SQLite foi sincronizado. Inventário: 3.219 (9 automáticos, 27 assistidos, 20 parciais, 10 manuais, 3.153 sem classificação).
5. Passar feature por feature nos restantes registros de classe antes de abrir a fase de feats.

O plano não considera os números acima como progresso: eles são o tamanho do trabalho. O progresso só é contado quando a porta de saída de cada fase passa.
- Slow Fall ganhou um caminho separado no cartão de dano: confirmar origem como queda, exigir alvo único, consultar feature/Monge 4+, confirmar reação disponível e reduzir por `5 × nível` sem dano negativo. Dano comum não usa esse caminho; source/SQLite e EN/PT-BR sincronizados e dois testes unitários focados passaram. `npm run check` passou depois dessa alteração: 321 testes, 134 entry points, 17 referências do manifesto, 12 compêndios e 2 arquivos de idioma. Walkthrough visual no Loom continua pendente.




