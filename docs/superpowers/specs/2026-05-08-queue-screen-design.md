# Tela de Fila — Design

**Status:** Aprovado  
**Data:** 2026-05-08  
**Contexto:** Continuação de `2026-05-06-ui-design.md`. Segue o mesmo design system (dark industrial, sidebar de ícones, slide-over pela direita).

---

## Decisões

### Layout: Vista Unificada com pills de filtro

Uma tabela única com todos os itens de fila. Coluna "Impressora" distingue entradas globais (não atribuídas) de entradas fixadas numa impressora específica. Pills no topbar filtram por fila (Todos / Global / P-01 / P-02 / …).

**Por quê não abas (tabs):** Farms de tamanho variável — com 15+ impressoras, abas ficam inutilizáveis. Pills scrollam horizontalmente e escalam para qualquer tamanho.

### Filosofia de interação: Agente-primeiro

O agente controla a fila por padrão. A UI reflete isso: tabela limpa, sem ações inline visíveis. Overrides manuais são deliberados — acessados via kebab menu (⋯) na linha ou pelo slide-over. Isso sinaliza ao operador que intervenção é uma exceção, não o fluxo principal.

---

## Anatomia da tela

### Topbar
```
[≡ Fila] [8 itens] [Todos] [Global 5] [P-01 1] [P-02 2] [P-03 0] ... [⚡ Auto-assign]
```
- Pills scrolláveis horizontalmente (overflow silencioso)
- Contagem em cada pill mostra itens naquela fila
- Pills com 0 itens: aparecem em muted (`color: #484f58`)
- Botão "Auto-assign" aciona dispatch manual de todos os itens pendentes

### Barra do agente
```
[● pulsante] Agente ativo · próximo dispatch em ~30s        [Pausar agente]
```
- Aparece **somente** quando o agente está ativo
- Cor roxa (`#a371f7`) com fundo `rgba(163,113,247,0.06)`
- Dot pulsante indica atividade em tempo real
- "Pausar agente" é o override global — pausa todas as atribuições automáticas
- Se agente inativo: barra some completamente, sem ruído visual

### Colunas da tabela

| Col | Conteúdo | Largura |
|---|---|---|
| Drag handle | ⠿ — aparece sempre, cursor grab | 16px |
| Barra de prioridade | Vertical 4px — vermelho/âmbar/cinza | 6px |
| Job | Nome do arquivo + projeto + tempo estimado + micro-badge agente/manual | 1fr |
| Impressora | Badge com nome da impressora ou "Global" | 110px |
| Status | Badge de status da entrada | 100px |
| Kebab | ⋯ — menu de ações rápidas: "Mover para o topo", "Atribuir impressora", "Remover da fila" | 24px |

### Distinção agente vs. manual

**Micro-badge por entrada:**
- `agente` — roxo `#a371f7`, fundo `rgba(163,113,247,0.1)` — atribuição do agente
- `manual` — âmbar `#d29922`, fundo `rgba(210,153,34,0.1)` — override humano

**Linha com override manual:** fundo levemente âmbar (`rgba(210,153,34,0.03)`) para destacar visualmente sem ser intrusivo.

### Status das entradas de fila

| Status | Cor | Significado |
|---|---|---|
| Aguardando | Âmbar `#d29922` | Na fila, aguardando dispatch |
| Locked | Roxo `#a371f7` | Agente reservou, dispatch iminente |
| Despachando | Azul `#388bfd` | Sendo enviado para a impressora |

Itens com status **Locked** têm drag handle desabilitado (não podem ser reordenados enquanto o agente está processando).

---

## Slide-over (detalhe do item)

Segue o padrão estabelecido: painel deslizante pela **direita**, sobre a tela atual, com backdrop `rgba(0,0,0,0.45)`. Abre ao clicar em qualquer lugar da linha. A linha selecionada ganha borda azul à **direita** (`border-right: 2px solid #388bfd`) — conecta visualmente a linha com o painel que abre nessa direção.

### Seções

**Informações**
- Posição na fila
- Tempo estimado de impressão
- Data/hora de adição
- Quem adicionou (usuário)

**Prioridade**
- Três botões: Alta / Média / Baixa
- Botão ativo muda cor de acordo com a prioridade (vermelho/âmbar/cinza)

**Impressora**
- Impressora atribuída com badge + link "Alterar" — ao clicar, substitui o badge por um dropdown inline listando todas as impressoras ativas + opção "Global (sem atribuição)"
- Status atual do item

**Ações**
- `↑ Mover para o topo` — coloca o item na posição #1 da fila
- `↺ Recolocar na fila global` — remove atribuição de impressora, volta para Global
- `✕ Remover da fila` — destrutivo, estilo danger (borda vermelha)

---

## Comportamento do drag-and-drop

- Handle ⠿ visível em todas as linhas, cursor `grab` ao hover
- Arrastar reordena a prioridade (atualiza ordem no backend)
- Itens com status Locked: handle visível mas desabilitado, cursor `not-allowed`
- Reordenação válida dentro da visão atual (Todos ou filtro ativo)

---

## Estados vazios

- **Fila vazia (Todos):** Mensagem central "Nenhum job na fila" + botão secundário "Adicionar job"
- **Fila vazia para impressora específica (filtro):** "Nenhum job para P-01" + link "Ver fila global"

---

## Referência visual

Mockups salvos em `.superpowers/brainstorm/160-1778278889/content/`:
- `queue-approach.html` — comparação de abordagens A/B/C
- `queue-directions.html` — direções agente-primeiro vs operador-primeiro
- `queue-full-v2.html` — design aprovado com slide-over
