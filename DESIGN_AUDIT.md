# DESIGN_AUDIT.md — PowerMap V0.2

> Auditoria de design antes de qualquer alteração.
> Versão auditada: V0.2 (70/70 testes passando).
> Referência: SAP Fiori Horizon, design tools premium (Linear, Figma, Miro).

---

## 1. Inventário de Superfícies

| Superfície | Arquivo(s) chave | Tecnologia |
|---|---|---|
| Home — grid de mapas | `Home.view.xml`, `Home.controller.js` | `sap.f.GridList` + `sap.f.Card` |
| Home — empty state | `Home.view.xml` | `sap.m.IllustratedMessage` |
| Mapa — toolbar | `Map.view.xml` | `sap.m.Page` headerContent |
| Mapa — canvas | `Map.view.xml`, `OrgChart.js`, `style.css` | `sap.ui.core.HTML` + HTML/CSS/SVG puro |
| Mapa — empty state | `OrgChart.js` (`_renderEmpty`) | HTML puro |
| PersonCard | `OrgChart.js` (`_renderCard`), `style.css` | HTML/CSS puro (inline no OrgChart) |
| Linhas SVG | `OrgChart.js` (`_renderSvg`) | SVG com curvas Bézier cúbicas |
| Dialog de pessoa | `PersonDialog.fragment.xml` | `sap.m.Dialog` + `f:SimpleForm` |
| Dialog de novo mapa | `NewMapDialog.fragment.xml` | `sap.m.Dialog` + `f:SimpleForm` |

---

## 2. Problemas por Categoria

### 2.1 Hierarquia Visual

**Crítico — a informação mais importante do app é invisível no primeiro olhar.**

O PowerMap existe para comunicar *onde cada pessoa está no espectro aliado→inimigo*. Porém o status de relacionamento hoje é representado apenas por um botão de 36×28px no rodapé do card (↑ ↗ → ↘ ↓), com fonte de 14px e borda colorida sutil. A borda do card inteiro é sempre `#0070f2` — um azul neutro que não carrega semântica alguma. Um card de mentor e um de inimigo são visualmente idênticos à distância de 2 metros.

- **Card**: nome (13px bold) vs. cargo (11px) vs. empresa (11px) — cargo e empresa têm estilo idêntico, indistinguíveis hierarquicamente.
- **Attribute bar**: os três botões (status, perfil, contato) têm exatamente o mesmo tamanho, cor de fundo e peso visual — nenhuma prioridade entre eles.
- **Home**: todos os cards de mapa têm o mesmo ícone `org-chart` sem qualquer thumbnail ou indicador de conteúdo. Um mapa com 1 pessoa e um com 40 parecem idênticos.

### 2.2 Tipografia

- Apenas 2 tamanhos de fonte no PersonCard (13px e 11px). Nenhuma variação de `line-height`, `letter-spacing` ou `font-weight` diferente de `bold`.
- Sem escala tipográfica definida — os valores são arbitrários, não derivados do grid de 4px.
- A fonte `"72"` está declarada corretamente na família, mas não há fallback de icons consistente com a fonte (SAP icon font não está sendo aproveitada nos cards customizados).
- O texto de status no attribute bar usa glifos Unicode (↑ ↗ → ↘ ↓) que variam de renderização entre sistemas operacionais e fontes.

### 2.3 Densidade de Informação

- **PersonCard muito alto para o que comunica**: o bloco de contatos (e-mail + LinkedIn) ocupa espaço mesmo quando vazio — não há colapso. A attribute bar com três botões de 36px cada ocupa 44px de altura para simbolinhos de 14px.
- **Dialog de pessoa muito longo**: 9 campos + 3 SegmentedButtons sem agrupamento visual. O usuário faz scroll dentro do dialog sem perceber que tem mais abaixo (especialmente na seleção de Contato).
- **Home cards**: mostram data de atualização, contador de pessoas, descrição — mas não mostram nada sobre a composição do mapa (distribuição de status, quem são as pessoas-chave).

### 2.4 Cor e Contraste

**Todos os valores de cor são hex hardcoded** — não usa `--sapBrandColor`, `--sapPositiveColor`, `--sapNegativeColor`, etc. Consequências:
- Dark mode é impossível sem reescrever cada cor manualmente.
- Alto contraste (acessibilidade) não funciona.
- As cores de status em `models.js` (`#107E3E`, `#0A6ED1`, `#5F738C`, `#E9730C`, `#BB0000`) são próximas aos tokens Horizon, mas não são os tokens — podem divergir em updates do framework.

Problemas específicos:
- `#fafafa` (attribute bar bg) vs. `#ffffff` (card bg): diferença de apenas ~3 pontos de luminância. Em monitores com brilho médio, a separação é imperceptível.
- O indicador de notas `📝` (emoji) tem contraste e tamanho dependentes do sistema operacional.
- Botões de ação no hover (`.action-btn`) têm fundo `#0070f2` — mesmo azul da borda do card — não há diferenciação semântica entre "ação primária" e "estrutura do card".

### 2.5 Consistência com Fiori Horizon

- `style.css` usa `box-shadow: 0 2px 8px rgba(0,0,0,0.15)` — preto puro. O Horizon usa sombras coloridas (ex.: `0 0 0 1px rgba(0,0,0,0.04), 0 2px 8px rgba(0,0,0,0.12)` com tint azulado).
- `border-radius: 8px` no card — o Horizon define `--sapField_BorderCornerRadius: 4px` para inputs e `--sapElement_BorderCornerRadius: 8px` para tiles. Está dentro do padrão, mas não referencia o token.
- O dialog de novo mapa e o de pessoa usam `f:SimpleForm` com `labelSpan=4` — correto para Fiori. Mas o espaçamento interno usa as classes genéricas `sapUiSmallMargin` e `sapUiTinyMargin` misturadas, sem consistência.
- `sap.ui.unified.FileUploader` no dialog renderiza com estilos próprios que não harmonizam com os outros campos (botão de "Escolher arquivo" visualmente destacado demais comparado ao Input de URL).

### 2.6 Legibilidade dos Ícones de Atributo

Este é o problema mais crítico de UX do app inteiro.

| Atributo | Ícone atual | Problemas |
|---|---|---|
| Status mentor | ↑ | Seta Unicode — renderização inconsistente |
| Status aliado | ↗ | Seta diagonal — quase invisível em 14px |
| Status neutro | → | Horizontal — distinguível, mas genérico |
| Status oponente | ↘ | Seta diagonal — espelho de aliado, fácil de confundir |
| Status inimigo | ↓ | OK, mas sem força visual para "inimigo" |
| Perfil facts | + | O que é "+" ? Não comunica "orientado a dados" |
| Perfil emotions | @ | O símbolo de e-mail para "emocional" — cognitivamente errado |
| Perfil results | = | Sinal matemático para "orientado a resultados" |
| Perfil action | ! | O único que faz sentido intuitivo |
| Contato optimal | ✕ | ✕ geralmente significa "erro" ou "remover" — semântica errada |
| Contato to_improve | % | Símbolo de porcentagem para "relacionamento a melhorar" |
| Contato some | # | Hashtag para "algum contato" — sem relação semântica |
| Contato no_contact | 0 | Zero para "sem contato" — tecnicamente legível, visualmente fraco |

**Conclusão**: o sistema atual é um código interno que o usuário precisa decorar. Não é uma linguagem visual — é uma codificação arbitrária.

### 2.7 Feedback de Interação (Motion)

**O app tem zero motion.** Nenhuma transição, nenhuma animação, nenhum feedback visual além do `:hover` de CSS.

Consequências concretas:
- Ao adicionar uma pessoa, o card aparece instantaneamente no canvas sem nenhuma indicação de onde ele foi inserido na hierarquia.
- Ao ciclar um atributo (clicar no botão de status), o ícone muda atomicamente — sem feedback de que a ação foi registrada. O usuário não sabe se o clique funcionou.
- Ao navegar de Home → Mapa, a transição `"slide"` do routing SAPUI5 é a única animação em todo o app — e ela é a animação padrão, não customizada.
- Ao remover um card, ele desaparece e o layout recalcula instantaneamente — sem nenhuma indicação de que o card "saiu".
- O canvas carrega com todos os cards aparecem de uma vez — sem nenhum sentido de "o mapa está se construindo".

Em produtos premium (Linear, Figma, Miro), motion é o que diferencia "app que funciona" de "ferramenta que responde". Cada ação deve ter: um início (feedback de input), uma execução (transição) e um fim (estado resultante). Hoje o PowerMap só tem o fim.

### 2.8 Performance do Canvas com Mapas Grandes

- `_render()` faz `oDom.innerHTML = html` — **recria todo o DOM** a cada mudança, mesmo que seja um único atributo tendo sido alterado. Com 50+ cards, isso causa layout thrashing e pode travar o browser por centenas de ms.
- `onAfterRendering` chama `_renderChart` que chama `_orgChart.setPeople` — **dois renders** na carga inicial.
- O cálculo de layout (`_calculateLayout`) percorre o array inteiro a cada render — não há memoização ou detecção de diff.
- Não há virtualização — todos os cards são renderizados no DOM independentemente do viewport.
- O `_attachEvents` registra um único delegado no DOM raiz (bom), mas como o DOM é destruído e recriado a cada render, o evento é re-attached em `onAfterRendering` via `_bEventsAttached = true` — porém o `_bEventsAttached` **nunca é resetado** quando o controle é renderizado por SAPUI5 (não pelo `_render` manual). Isso pode causar listeners duplicados em edge cases.

### 2.9 Acessibilidade

- Cards custom HTML não têm `role`, `aria-label` ou `aria-describedby`. Um leitor de tela não entende o que é um PersonCard.
- Botões de ação no hover (`.action-btn`) têm `title` mas não `aria-label` — `title` não é lido por todos os leitores de tela.
- A attribute bar usa `<button>` nativo (bom), mas sem `aria-pressed` ou `aria-label` — só `title`.
- **Cor é o único diferenciador de status** — o ícone (↑ ↗ → ↘ ↓) não tem relação semântica clara. Para um daltônico com protanopia, a diferença entre verde-mentor e vermelho-inimigo é praticamente zero.
- Não há navegação por teclado no canvas — não é possível usar Tab para mover entre cards.
- Focus rings: herdados do browser (azul padrão), não harmonizados com o tema Horizon.
- Contraste do texto secundário (`#5f738c`) sobre branco: 4.2:1 — passa AA para texto normal (≥4.5:1 para texto pequeno, 3:1 para texto grande). **Cargo (11px) falha WCAG AA** (4.2:1 < 4.5:1 exigido para texto < 14px).

---

## 3. Notas por Tela

### Home — 5/10

**Os 3 maiores problemas:**
1. **Cards sem thumbnail ou indicador de conteúdo**: impossível diferenciar um mapa com 2 pessoas de um com 40, ou saber se o mapa tem conflitos (muitos inimigos) ou está bem mapeado. A informação mais valiosa (composição relacional) está ausente.
2. **Botão "Excluir" tem peso visual idêntico a "Abrir"**: ação destrutiva e ação principal ficam lado a lado com o mesmo estilo `Transparent`. O usuário pode excluir um mapa por engano.
3. **Nenhuma transição entre Home e Mapa**: a navegação usa o slide padrão do SAPUI5, sem qualquer elemento de continuidade visual entre a card do mapa na Home e o canvas que abre.

### Mapa (canvas + toolbar) — 4/10

**Os 3 maiores problemas:**
1. **Sem zoom/pan**: em mapas com 10+ pessoas, o canvas já requer scroll em duas direções. Com 30+, fica inutilizável. A ausência de zoom é o principal bloqueio de usabilidade.
2. **Canvas sem caráter visual**: fundo `#f5f6f7` plano, sem grid de pontos ou qualquer textura que comunique "espaço de trabalho" vs. "página de conteúdo". Parece uma planilha, não uma ferramenta de mapeamento.
3. **Toolbar genérica**: SearchField + "Adicionar pessoa" + "Exportar PNG" — funciona, mas não tem a identidade visual de uma ferramenta de trabalho especializada. Os botões não têm hierarquia clara (adicionar pessoa deveria ser muito mais proeminente).

### PersonCard — 4/10

**Os 3 maiores problemas:**
1. **Status de relacionamento é quase invisível**: a informação mais crítica do app (mentor/aliado/neutro/oponente/inimigo) está representada por um botão de 36×28px com um glifo Unicode de 14px no rodapé. A borda do card é sempre azul neutro. De relance, todos os cards parecem iguais.
2. **Attribute bar: ícones sem significado intuitivo**: `+`, `@`, `=`, `!` para perfil de comunicação e `✕`, `%`, `#`, `0` para qualidade de contato são um sistema de código arbitrário, não uma linguagem visual. O usuário precisa memorizar o significado de cada símbolo.
3. **Zero feedback de interação**: clicar no botão de atributo muda o valor atomicamente, sem animação, sem confirmação visual. O usuário não sabe se o clique foi registrado.

### Linhas SVG — 5/10

**Os 3 maiores problemas:**
1. **Cor e espessura únicas para todos os relacionamentos**: uma linha de `#0070f2` 1.5px não diferencia uma relação direta de uma indireta, ou uma cadeia com mentor no topo de uma com inimigo. As linhas são estruturais, não semânticas.
2. **Sem animação**: as linhas aparecem junto com os cards sem nenhum sentido de "conexão sendo estabelecida".
3. **Sem estado de hover**: passar o mouse sobre um card não destaca a cadeia hierárquica dele. Num mapa com 20+ pessoas, é difícil rastrear quem reporta a quem.

### Dialog de Pessoa — 5/10

**Os 3 maiores problemas:**
1. **Muito longo sem agrupamento**: 9 campos + 3 SegmentedButtons empilhados verticalmente sem seções ou separadores. O usuário não tem mapa mental de onde estão as informações — é uma lista linear.
2. **Nenhum preview do card**: você preenche nome, cargo, foto, status, perfil, contato — mas não vê como vai ficar o card no mapa. O resultado é uma surpresa (geralmente decepcionante).
3. **Toggle de foto (URL/Upload) tem o mesmo visual das SegmentedButtons de Status/Perfil/Contato**: 4 SegmentedButtons visualmente idênticos no mesmo dialog, com semânticas completamente diferentes (uma é seleção de modo de input, as outras são seleção de valor de atributo).

### Dialog de Novo Mapa — 6/10

**Os 3 maiores problemas:**
1. **Sem senso de ocasião**: criar um mapa de poder é uma ação importante — iniciar o mapeamento de uma conta-alvo. O dialog é genérico como qualquer CRUD do SAP.
2. **Validação só no submit**: nenhum feedback inline enquanto o usuário digita. O erro só aparece ao clicar em "Criar".
3. **Campo de descrição opcional com 3 linhas de altura**: ocupa muito espaço para algo que a maioria dos usuários vai deixar em branco.

---

## 4. Direção Estética Proposta

### 4.1 Identidade: "Inteligência Relacional, não Organograma"

O PowerMap não é um org chart. É uma ferramenta de **inteligência de campo** — como um mapa de guerra adaptado para vendas. A distinção visual mais importante em relação a qualquer ferramenta genérica de organograma é:

> **Em um org chart, a hierarquia é a informação. No PowerMap, o relacionamento é a informação.**

Isso deve aparecer em cada decisão visual:
- A borda/acento de um card carrega o status (mentor=verde, inimigo=vermelho) — não uma cor neutra.
- A foto tem um anel colorido por status — não apenas uma imagem recortada.
- As linhas SVG variam de espessura por força do relacionamento.
- Ao carregar um mapa, a hierarquia revela o **status** progressivamente (root entra primeiro, a cor do acento "acende" depois, como uma avaliação se formando).

### 4.2 Assinatura de Motion: "Spring, não Tween"

Tweens lineares ou ease-in-out pertencem a dashboards e relatórios. O PowerMap é uma ferramenta de manipulação — o usuário move, reorganiza, classifica. Motion deve ser **responsivo e físico**:

- **Spring physics** para relayout de cards (quando um filho é adicionado, o pai e os irmãos se reposicionam com mola — overshoots suaves, não cubic-bezier).
- **Stagger por nível hierárquico**: ao carregar um mapa, a raiz entra (fade + scale de 0.9 → 1.0), depois seus filhos em cascata com 40ms de delay por nível. As linhas se "desenham" via `stroke-dashoffset` após cada nó chegar.
- **Flip para relayout**: nunca teletransportar um card. Se ele muda de posição (pai adicionado, filtro aplicado), ele percorre o caminho até o novo destino.
- **Micro: 100–150ms** para feedback imediato (hover, clique em atributo).
- **UI: 200–300ms** para mudanças de estado (abrir dialog, dimmed na busca).
- **Relayout: 400–600ms** com spring para adição/remoção de nós.

Easing: `cubic-bezier(0.34, 1.56, 0.64, 1)` para entradas (spring suave), `cubic-bezier(0.25, 0, 0.3, 1)` para saídas (ease-out standard Horizon).

### 4.3 Semântica de Poder como Linguagem Visual

Os 5 status precisam ser reconhecíveis **de relance, sem ler nada**, por usuários com e sem visão de cor:

| Status | Cor | Ícone SAP | Forma | Acento |
|---|---|---|---|---|
| Mentor | `--sapPositiveColor` (verde) | `sap-icon://employee-approvals` | Borda superior sólida 4px | Glow verde sutil |
| Aliado | `--sapBrandColor` (azul SAP) | `sap-icon://collaborate` | Borda superior sólida 3px | — |
| Neutro | `--sapNeutralColor` (cinza) | `sap-icon://person-placeholder` | Borda superior 2px pontilhada | — |
| Oponente | `--sapCriticalColor` (laranja) | `sap-icon://warning` | Borda superior sólida 3px | — |
| Inimigo | `--sapNegativeColor` (vermelho) | `sap-icon://status-negative` | Borda superior sólida 4px | Glow vermelho sutil |

A combinação de cor + ícone + espessura de borda garante que a distinção seja percebida por daltônicos (a espessura e o ícone diferem), por usuários em dark mode (os tokens se adaptam) e por usuários em alto contraste (o sistema de tokens do Horizon lida com isso automaticamente).

### 4.4 Substitutos para Emojis e Glifos

| Atual | Substituto | Justificativa |
|---|---|---|
| 📝 (nota) | `sap-icon://notes` | Consistente com o icon font SAP, escala corretamente |
| ✉ (e-mail) | `sap-icon://email` | Mesmo sistema |
| "in" (LinkedIn) | SVG inline do logo LinkedIn (16×16) | LinkedIn não tem ícone no SAP — SVG inline é mais controlável |
| ↑ ↗ → ↘ ↓ (status) | ícones SAP (ver tabela acima) | Semântica clara, renderização consistente |
| + @ = ! (perfil) | `sap-icon://database`, `sap-icon://favorite`, `sap-icon://target-group`, `sap-icon://activate` | Melhoram comunicação do perfil DISC-like |
| ✕ % # 0 (contato) | `sap-icon://thumb-up`, `sap-icon://trend-up`, `sap-icon://phone`, `sap-icon://cancel` | Status de contato com semântica crescente |

### 4.5 Tokens CSS: o que precisa ser criado

```css
/* Espaçamento (grid 4px) */
--pm-space-xs: 4px;
--pm-space-sm: 8px;
--pm-space-md: 12px;
--pm-space-lg: 16px;
--pm-space-xl: 24px;
--pm-space-2xl: 32px;

/* Raios */
--pm-radius-sm: 4px;
--pm-radius-md: 8px;
--pm-radius-lg: 12px;
--pm-radius-full: 9999px;

/* Sombras (com cor, não preto puro) */
--pm-shadow-card: 0 1px 3px rgba(0, 40, 80, 0.08), 0 4px 12px rgba(0, 40, 80, 0.06);
--pm-shadow-card-hover: 0 4px 16px rgba(0, 112, 242, 0.16), 0 1px 4px rgba(0, 40, 80, 0.1);
--pm-shadow-card-dragging: 0 12px 40px rgba(0, 40, 80, 0.2), 0 2px 8px rgba(0, 40, 80, 0.12);

/* Durações */
--pm-duration-micro: 120ms;
--pm-duration-ui: 240ms;
--pm-duration-relayout: 480ms;

/* Easings */
--pm-ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
--pm-ease-out: cubic-bezier(0.25, 0, 0.3, 1);
--pm-ease-in-out: cubic-bezier(0.45, 0, 0.55, 1);
```

---

## 5. Resumo Executivo — O Que Muda Mais com Menos Esforço

Ordenado por impacto/esforço:

| Prioridade | Mudança | Impacto | Esforço |
|---|---|---|---|
| 1 | Borda/acento do card por status | Altíssimo — torna o app legível de relance | Baixo — ~20 linhas CSS |
| 2 | Ícones SAP no lugar de glifos | Alto — consistência e legibilidade | Médio — refatorar `models.js` e `OrgChart.js` |
| 3 | Tokens CSS derivados do Horizon | Alto — prepara dark mode, elimina hex hardcoded | Médio — afeta `style.css` inteiro |
| 4 | Microanimação no ciclo de atributo | Alto — feedback imediato, sensação de qualidade | Baixo — ~30 linhas JS |
| 5 | Zoom/pan no canvas | Alto — bloqueio de usabilidade em mapas médios | Alto — arquitetura nova no canvas |
| 6 | Stagger de entrada dos cards | Médio — polimento visual | Baixo — CSS + lógica de delay |
| 7 | Sidebar de detalhes | Médio — melhora fluxo de edição | Alto — componente novo |
| 8 | Thumbnail do mapa na Home | Médio — melhora scannability | Médio — mini-SVG gerado |
| 9 | FLIP no relayout | Médio — fluidez na reorganização | Alto — FLIP implementation |
| 10 | Drag & drop | Médio | Muito alto |

---

*Gerado em 2026-11-05. Versão de referência: V0.2 (70 testes). Próxima etapa: Fase 2 — Fundação Visual.*
