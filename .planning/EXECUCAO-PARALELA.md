# Execução paralela para fechar mecânicas

## Critério de fechamento

Nenhum lote conta como concluído só por ter helper ou botão. Cada lote entrega: regra conferida contra SRD 5.2, ligação ao fluxo do VTT, validação de classe/nível/origem, custo e uso, alvo/duração/expiração, testes, traduções, source e SQLite consistentes, classificação explícita e limites restantes.

O inventário regenerado em 2026-12-22 tem 3.219 registros: 134 classificados (15 automáticos, 89 assistidos, 21 parciais, 9 manuais) e 3.085 sem classificação. A cobertura por domínio mede volumes de revisão, não o número de habilidades pendentes; uma mesma regra pode cobrir várias entradas.

## Lotes em execução

| Frente | Worktree existente | Propriedade | Entrega e porta de saída |
|---|---|---|---|
| Bárbaro — Indomitable Might | `.codex-worktrees/passive-features` | Feature de nível 18, testes de Strength check e save, metadado da feature | Integrado no checkout principal: o fluxo cobre Strength checks e saving throws e oferece substituição somente quando o total fica abaixo do score; classificação assisted e source/SQLite sincronizados. Fast Movement também já está no fluxo de preparação e tem teste de nível/armadura. |
| Bardo — Countercharm | Checkout SRD5E atual | Failed-save card, confirmation, reroll with Advantage, tests, source/SQLite and EN/PT-BR | Implemented as assisted: the current character must own Bard 7+; a failed-save card asks the user to confirm condition, range, hearing and Reaction; reroll uses Advantage and is labeled as replacement. Reaction spending remains manual. Focused tests pass; `npm run check` follows. |
| Monge — Slow Fall | Checkout SRD5E atual | Helper, cartão de dano, confirmação, testes, source/SQLite e EN/PT-BR | Implementado como caminho separado; dano comum não aciona, valida Monk 4+ e reduz até 5 × nível se a reação estiver disponível. Dois testes focados e `npm run check` (321 testes) passaram; walkthrough visual no Loom pendente. |
| Progressão de classe | Checkout SRD5E atual | 12 subclass grants, 12 Epic Boon e 12 ASI/feat entries | 32 registros antes sem classificação receberam metadata assisted; quatro classificações preexistentes foram preservadas. O efeito escolhido continua no respectivo feat/subclass. |

A chamada sandbox normal negou escrita em `.git/refs`; com a autorização explícita do usuário, `git worktree add` escalado criou a worktree `countercharm`. Nenhuma ACL do Windows foi removida ou alterada. As demais frentes continuam em árvores existentes com alterações não commitadas; preservar tudo e integrar diffs pequenos, um por vez.

## Ordem contínua depois desses lotes

### A. Classes e subclasses SRD5E

1. Fechar as famílias mecânicas comuns: testes e salvaguardas; ataque e dano; cura e PV temporários; usos/recuperação; movimento/sentidos; concentração e condições.
2. Verificar feature por feature nas 12 classes, usando a matriz existente para registrar feature, classe/nível, handler, status, teste e limitação. Priorizar o que já tem dados e consumidor parcialmente conectado.
3. Tratar separadamente o que depende de decisão de outro jogador. Deflect Attacks/Energy e Uncanny Dodge aguardam um canal autenticado do Loom para o dono do defensor; manter sem efeito automático enquanto esse contrato não existe.
4. Repetir a revisão nas subclasses SRD5E e nas features/classes das quatro extensões. Grants de personagem e level-up devem criar os itens que acionam os resolvers.

**Saída:** 231 features SRD5E, 67 subclasses e todas as entradas de classe/subclasse dos addons com status e ligação justificados.

### B. Feats, espécies e antecedentes

1. Revisar pré-requisitos, escolhas, bônus passivos, usos, magias concedidas e recursos em 99 feats.
2. Revisar 50 espécies/antecedentes: atributos, proficiências, idiomas, sentidos, deslocamento, magias, equipamento, usos e recuperação.
3. Usar os mesmos contratos de efeitos, rolagens e conjuração das classes; não inferir mecânica pelo texto descritivo.

**Saída:** cada entrada classificada, e cada escolha preservada em criação, level-up e multiclass.

### C. Magias

Separar as 732 entradas por contrato: ataque; salvaguarda; dano e dano por componente; cura; condição; buff/debuff; área; movimento/teleporte; convocação; concentração; ritual; efeitos especiais. Conferir slot/upcast, origem (classe/feat/espécie/item), alvo, alcance, duração, término e consumo.

**Saída:** todas têm fluxo correto ou razão técnica concreta para adjudicação manual; botão de conjurar sozinho não conta como cobertura.

### D. Equipamento e itens

Revisar os 954 registros por armas, armaduras, ferramentas, itens passivos, consumíveis, cargas, itens que conjuram magia e recipientes. Para itens ativáveis, conferir ação, custo, attunement, alvo, usos/carga, recarga, efeito e consumo sem reposição indevida.

**Saída:** todos classificados; sem ações inventadas para objetos editoriais ou passivos.

### E. Criaturas e veículos

Revisar 590 NPCs e 7 veículos por entrada de ação/traço, não apenas pelo texto do bloco. Converter ataques, salvaguardas, dano, áreas, condições, recargas e ações lendárias quando os campos permitem; preservar descrição bruta nos demais casos.

**Saída:** cada ação usa parser/handler verificável ou tem limitação registrada.

### F. Consolidação e verificação

1. Integrar um lote por vez, preservando alterações locais e sem resetar worktrees.
2. Regenerar inventário depois de cada integração; zerar `unclassified` somente quando cada entrada receber status e justificativa.
3. Rodar teste específico do lote, depois `npm run check`; conferir source/SQLite, traduções e manifestos.
4. Walkthrough no Loom de criação/level-up, ataque/dano, reação, magia, descanso e itens; registrar o que não pôde ser testado em runtime.
5. Só encerrar quando as portas de saída de A–F passarem. Os addons são lidos no inventário, mas mudanças nas pastas `marketplace/addons` exigem permissão de escrita fora deste workspace; o SRD5E pode integrar os dados compartilhados por contratos sem editar as pastas dos addons.

## Regras de paralelismo

- Paralelizar por domínio e worktree, com propriedade explícita de arquivos/responsabilidade.
- Não permitir dois agentes na mesma worktree nem múltiplos agentes editando o mesmo pack source/SQLite no mesmo lote.
- `roll-engine.mjs`, handlers em `srd5e.mjs`, docs e inventário são pontos de integração serial. Agentes podem propor deltas nesses arquivos em worktrees isoladas; integrar e validar um de cada vez.
- Se a infraestrutura faltar, registrar o evento/contrato exato e continuar os demais lotes. Não simular permissão ou automatismo inexistente.




