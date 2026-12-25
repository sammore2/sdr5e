# SRD5E

Contexto completo: .agents/AGENTS.md

## Estilos: sempre LESS
- Toda mudança de estilo é feita em `styles/less/**` e compilada com `npm run css`.
- Nunca editar `styles/srd5e.css` nem `styles/dark-tactical-sheets.css` à mão: o `npm run css` sobrescreve esses arquivos e apaga a edição (foi assim que o banner da ficha e a aba de ações sumiram no commit ca8e7c0).
- Commitar o `.less` alterado junto com o CSS recompilado.
