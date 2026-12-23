# PowerMap V0.5 — Prompt de Implementação

> **Contexto:** Este prompt descreve TODAS as mudanças para a versão V0.5 do PowerMap.
> Leia o `CLAUDE.md` na raiz do projeto para entender a arquitetura completa antes de começar.
> A versão atual é V0.4.1 em `V0.4/`.
> **Crie a pasta `V0.5/` copiando `V0.4/` e trabalhe nela.** Nunca altere V0.4.

---

## Índice de Mudanças

1. [Tela Inicial (Home)](#1-tela-inicial-home)
2. [Mapa Vazio — botão "Adicionar primeira pessoa"](#2-mapa-vazio)
3. [Dialog "Adicionar Pessoa" (PersonDialog)](#3-dialog-adicionar-pessoa)
4. [Sidebar de Detalhes (clicar no card)](#4-sidebar-de-detalhes)
5. [Card da Pessoa no Mapa (OrgChart)](#5-card-da-pessoa-no-mapa)
6. [Texto do botão no header do mapa](#6-texto-do-botão-no-header)
7. [Export PNG](#7-export-png)
8. [Drag & Drop — Reorder e Reparent](#8-drag--drop)
9. [Remoção do campo Empresa (Person.company)](#9-remoção-do-campo-empresa)
10. [QA — 4 rodadas](#10-qa)

---

## 1. Tela Inicial (Home)

### Arquivos afetados
- `webapp/view/Home.view.xml`
- `webapp/css/style.css`
- `webapp/controller/Home.controller.js`
- `webapp/fragment/NewMapDialog.fragment.xml`
- `webapp/model/models.js`
- `backend/prisma/schema.prisma`
- `backend/src/routes/maps.js`

### 1a. Margem do título "Meus Mapas de Poder"

O título da Page e o grid de cards estão colados na borda esquerda, enquanto a borda direita tem margem (por causa do botão "Novo Mapa" no headerContent). 

**Solução:** Adicionar padding consistente ao container do grid para que o conteúdo tenha a mesma margem esquerda e direita. No CSS, o seletor `.sapUiLayoutCSSGridBoxLayoutContainer` já tem `padding: 1.25rem`. Verificar se o título da sap.m.Page (que fica no header bar do SAPUI5) também respeita esse alinhamento. Se necessário, substituir o `title` da Page por um custom header com padding adequado, ou usar `class="sapUiMediumMarginBegin"` no conteúdo.

### 1b. Cards preenchidos (conteúdo ocupa o card inteiro em X e Y)

Hoje o conteúdo dentro de cada card home (avatar cluster, status bar, contagem de pessoas, data, descrição, botões) não preenche o card — fica com espaço vazio.

**Solução:**
- O `VBox` dentro de `<f:content>` do card deve usar `height: 100%` e `display: flex; flex-direction: column; justify-content: space-between`
- Os elementos internos devem se distribuir verticalmente: info no topo, botões no fundo
- Estrutura vertical desejada (de cima pra baixo):
  1. **Header do card** (já existe via `card:Header` — nome do mapa + empresa)
  2. **Tags** (novo — chips coloridos, ver 1c)
  3. **Avatar cluster + status bar** (thumbnail)
  4. **Contagem de pessoas + data** (meio)
  5. **Descrição** (flex-grow pra ocupar espaço restante)
  6. **Botões Excluir / Abrir** (fixos no fundo)

CSS necessário:
```css
.pm-home-card .sapFCardContent {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.pm-home-card .sapFCardContent > .sapMVBox {
  flex: 1;
  display: flex;
  flex-direction: column;
}
/* Empurra o toolbar pro fundo */
.pm-home-card .sapMOTB {
  margin-top: auto;
}
```

### 1c. Tags para cada Mapa

Novo campo `tags` no modelo PowerMap — array de strings, texto livre (o usuário digita e cria).

**Schema Prisma** — adicionar ao model `PowerMap`:
```prisma
tags String @default("[]") // JSON array serializado como string: '["tag1","tag2"]'
```
> Nota: SQLite não tem tipo array nativo. Armazenar como JSON string. No backend, fazer `JSON.parse(map.tags || "[]")` ao ler (tratar string vazia como array vazio) e `JSON.stringify(tags)` ao escrever. **Default `"[]"` em vez de `""`** para evitar `JSON.parse("")` que lança exceção.

**API:**
- `POST /api/maps` — aceitar campo `tags` (array de strings) no body
- `PUT /api/maps/:id` — aceitar campo `tags`
- `GET /api/maps` e `GET /api/maps/:id` — retornar `tags` como array (parsear o JSON)

**NewMapDialog** — adicionar campo de tags:
- Usar um `sap.m.Input` com `type="Text"` e placeholder "Digite uma tag e pressione Enter"
- Ao pressionar Enter, a tag é adicionada a um array e mostrada como chip abaixo do input
- Cada chip tem um botão X para remover
- Implementar como custom HTML dentro do dialog (os chips ficam abaixo do input)

**Home.view.xml — exibição nos cards:**
- Abaixo do subtitle (empresa) no header do card, mostrar as tags como chips coloridos pequenos
- Usar cores variadas para os chips (paleta de 6-8 cores que ciclam por hash da tag)
- Chips devem ser compactos (font-size: 10px, padding: 2px 8px, border-radius: 12px)

**Filtro por tag na tela inicial:**
- Adicionar um campo de filtro/busca na toolbar da Home (ao lado do botão "Novo Mapa")
- Filtrar mapas que contêm a tag digitada (case-insensitive, parcial match)
- Ou: adicionar row de chips clicáveis acima do grid com todas as tags únicas existentes; clicar numa tag filtra

---

## 2. Mapa Vazio

### Arquivos afetados
- `webapp/control/OrgChart.js` (método `_renderEmpty`)

### 2a. Botão "+ Adicionar primeira pessoa" em uma linha só

Hoje o texto do botão quebra em 2 linhas ("+ Adicionar / primeira pessoa").

**Solução:** No `_renderEmpty()`, o botão inline já tem `style="width:auto"`. Adicionar `white-space:nowrap` e aumentar o `min-width` para garantir que caiba em 1 linha:
```js
'style="width:auto;min-width:260px;height:auto;border-radius:18px;padding:8px 24px;' +
'font-size:13px;font-weight:700;white-space:nowrap;font-family:\'72\',Arial,sans-serif;"'
```

---

## 3. Dialog "Adicionar Pessoa"

### Arquivos afetados
- `webapp/fragment/PersonDialog.fragment.xml`
- `webapp/controller/Map.controller.js`
- `webapp/css/style.css`

### 3a. Nova ordem dos campos

Reorganizar os campos do dialog nesta ordem:

**Coluna Esquerda:**
```
── Identidade ──
   Nome (required)
   Cargo (required)
   Foto (toggle URL/Upload)

── Contato ──
   E-mail
   Telefone
   LinkedIn
```

**Coluna Direita:**
```
── Relacionamento ──
   Status (SegmentedButton — Mentor/Aliado/Neutro/Oponente/Inimigo)
   Perfil (SegmentedButton — Fatos/Emoções/Resultados/Ação)
   Contato 1 (SegmentedButton — Ótimo/A melhorar/Algum/Sem contato)
   Contato 2 (SegmentedButton — mesmo que Contato 1, mas com estado "nenhum selecionado")

── Notas (opcional) ──
   TextArea (2 linhas, growing)
```

> **Nota:** o campo Notas fica no dialog de ADD para o usuário já poder anotar algo ao criar. A edição posterior é feita pela sidebar (§4).

### 3b. Layout em 2 colunas

- Aumentar `contentWidth` do Dialog para `"64rem"` (ou `"70rem"` se necessário). Adicionar `contentWidth: "90%"` como fallback para telas menores (usar o menor entre 64rem e 90% da viewport)
- Substituir o `SimpleForm` por um layout de 2 colunas usando `sap.ui.layout.Grid` ou HTML custom:
  - Esquerda (50%): Identidade + Contato
  - Direita (50%): Relacionamento
  - Separadas por uma barra vertical fina (`border-left: 1px solid var(--sapGroup_ContentBorderColor)` na coluna direita)
- Se `SimpleForm` não suportar bem 2 colunas, considerar usar `sap.ui.layout.form.Form` com `FormContainers` lado a lado, ou 2 `SimpleForm` dentro de um `sap.ui.layout.Grid`

### 3c. Contato 2 — SegmentedButton com desselecionar

Substituir o `<Select>` atual por um `<SegmentedButton>` idêntico ao Contato 1, mas com estas diferenças:

- **Estado inicial:** nenhum item selecionado (todos cinza). Usar `selectedKey=""` ou `selectedKey="none"`
- **Visual:** quando nenhum está selecionado, todos os botões ficam cinza (cor neutra). Quando um é selecionado, fica azul (emphasized)
- **Botão X para desselecionar:** ao lado direito do SegmentedButton, colocar um pequeno botão/ícone X que reseta a seleção para "nenhum" (seta `contactQuality2` para `null`)
- **CSS:** estilizar o estado "não selecionado" com cor cinza clara (desabilitado visual mas clicável)

Implementação sugerida:
```xml
<HBox alignItems="Center">
  <SegmentedButton id="contact2Btn" selectedKey="{dialogModel>/contactQuality2}" ...>
    <items>
      <SegmentedButtonItem key="optimal" text="{i18n>contact_optimal}" />
      <SegmentedButtonItem key="to_improve" text="{i18n>contact_to_improve}" />
      <SegmentedButtonItem key="some" text="{i18n>contact_some}" />
      <SegmentedButtonItem key="no_contact" text="{i18n>contact_no_contact}" />
    </items>
  </SegmentedButton>
  <Button icon="sap-icon://decline" type="Transparent" press=".onClearContact2" tooltip="Limpar" />
</HBox>
```

No controller, `onClearContact2` seta `dialogModel>/contactQuality2` para `null` e reseta o `selectedKey` do SegmentedButton.

> **Nota sobre SegmentedButton sem seleção:** SAPUI5 `SegmentedButton` não suporta nativamente "nenhum selecionado". Alternativas:
> 1. Adicionar um item oculto com key="" que é o default, e manipular via CSS para não mostrar
> 2. Usar 4 `sap.m.ToggleButton` em um HBox ao invés do SegmentedButton — cada um pode ser toggle on/off independentemente
> 3. Usar custom HTML buttons estilizados (igual ao que já é feito no OrgChart.js)
> 
> **Recomendação:** usar 4 `ToggleButton` em um `HBox` com estilo de SegmentedButton (CSS customizado para parecer um grupo). Isso permite estado "nenhum pressionado".

### 3d. Remover campo Empresa

Remover o campo `Empresa` (`company`) do dialog `PersonDialog.fragment.xml`:
```xml
<!-- REMOVER estas 2 linhas: -->
<Label text="{i18n>company}" />
<Input value="{dialogModel>/company}" />
```

---

## 4. Sidebar de Detalhes

### Arquivos afetados
- `webapp/controller/Map.controller.js` (métodos `_showSidebar`, `_buildSidebarHtml`)
- `webapp/css/style.css`

### 4a + 4b. Sidebar com edição inline completa (sem botão "Editar")

Transformar a sidebar num formulário completo editável. Quando o usuário clica num card, a sidebar abre com TODOS os campos editáveis diretamente — sem necessidade de clicar "Editar" para abrir o dialog.

**Estrutura da sidebar (de cima pra baixo):**

```
┌─────────────────────────────┐
│ [Avatar] Nome · Cargo    [X]│  ← header (read-only display)
├─────────────────────────────┤
│ ── Notas ──                 │  ← DESTAQUE: textarea editável no topo
│ [textarea com auto-save]    │
│                             │
│ ── Identidade ──            │
│ Nome: [input]               │
│ Cargo: [input]              │
│ Foto: [toggle URL/Upload]   │
│                             │
│ ── Contato ──               │
│ Email: [input]              │
│ Telefone: [input]           │
│ LinkedIn: [input]           │
│                             │
│ ── Relacionamento ──        │
│ Status: [chip buttons]      │  ← clicáveis, cicla valor
│ Perfil: [chip buttons]      │
│ Contato: [chip buttons]     │
│ Contato 2: [chip buttons]   │  ← com X para limpar
│                             │
│ (scroll se necessário)      │
├─────────────────────────────┤
│ [Excluir pessoa]            │  ← footer (só botão de excluir, vermelho)
└─────────────────────────────┘
```

**Comportamento:**
- Notas: `<textarea>` que salva automaticamente ao perder foco (blur) ou após 2s de inatividade (debounce). Chama `models.updatePerson(id, { notes: value })`
- Campos de texto (nome, cargo, email, etc.): inputs HTML que salvam ao blur
- Status/Perfil/Contato: botões de chip clicáveis (mesmo visual dos chips no card) que ciclam o valor ao clicar e salvam via `models.patchAttribute()`
- Contato 2: mesmos botões de chip, com botão X para limpar (setar null)
- **NÃO há botão "Salvar" separado** — todos os campos salvam automaticamente ao blur (inputs) ou via debounce (notas). Isso elimina fricção e é o padrão moderno de edição inline.
- Botão "Excluir": abre confirmação e remove a pessoa
- **Feedback visual de save:** quando um campo é salvo com sucesso, mostrar um breve ✓ verde ao lado do campo (fade in/out em 1s). Em caso de erro, mostrar borda vermelha + tooltip com mensagem.

**Remover:** o botão "Editar" que abria o PersonDialog. O PersonDialog agora é usado APENAS para **adicionar** pessoas novas. A edição é toda na sidebar.

**CSS:**
- A sidebar pode precisar ser mais larga: `width: 360px` (era 300px)
- Inputs estilizados inline: border-bottom only, sem box, estilo clean/minimal
- Labels em uppercase 10px cinza (como já existem `.pm-sidebar__section-label`)
- Chip buttons de relacionamento: estilo igual ao da attribute bar do card, mas em tamanho um pouco maior

---

## 5. Card da Pessoa no Mapa

### Arquivos afetados
- `webapp/control/OrgChart.js` (métodos `_renderCard`, `_attachEvents`)
- `webapp/css/style.css`
- `webapp/model/models.js`

### 5a. Botão + para Contato 2 no card

Hoje o card mostra 3 chips na attribute bar: Status | Perfil | Contato 1. Quando a pessoa TEM `contactQuality2`, mostra 4 chips.

**Nova lógica:**
- Quando `contactQuality2` é `null`: mostrar 3 chips + um botão circular "⊕" na mesma linha
  - O botão ⊕ fica **visível apenas no hover** do card
  - Visual: círculo azul (`--sapBrandColor`) com + branco dentro, tamanho ~20px
  - **SEM borda quadrada** — é um círculo puro
  - Ao clicar: seta `contactQuality2` para `"no_contact"` (valor padrão) via `patchAttribute` e re-renderiza o chip
  - **Propagação de evento:** o click no ⊕ NÃO deve abrir a sidebar (stopPropagation). Garantir que `ev.stopPropagation()` é chamado no handler do ⊕, igual aos outros `.attr-btn`.
- Quando `contactQuality2` não é `null`: mostrar 4 chips, sem botão ⊕
  - Os 4 chips devem ajustar suas larguras (flex: 1 para cada)

**CSS dos 3 chips sem Contato 2:**
```css
/* Quando são 3 chips + botão add, os chips ficam um pouco menores */
.person-card__attribute-bar .attr-btn {
  flex: 1;
}
.pm-add-contact2 {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--sapBrandColor, #0070f2);
  color: white;
  border: none;
  cursor: pointer;
  display: none; /* hidden by default */
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
  transition: transform 150ms ease, opacity 150ms ease;
}
.person-card:hover .pm-add-contact2 {
  display: flex;
}
.pm-add-contact2:hover {
  transform: scale(1.15);
}
```

### 5b. Botões de ação (↑ + ×) — hover delay

Hoje os botões `person-card__actions` (adicionar acima, adicionar abaixo, remover) aparecem no `:hover` do card e somem instantaneamente quando o mouse sai.

**Problema:** quando o mouse se move do card para os botões (que ficam ACIMA do card), o hover do card se perde antes de chegar nos botões.

**Solução:**
1. Aumentar a área de hover do card: adicionar um `::before` pseudo-element invisível que estende a área de hover 40px acima do card (onde os botões ficam)
2. Adicionar um delay na saída: usar `transition-delay` ou JavaScript com `setTimeout` de 300ms antes de esconder os botões
3. Os botões em si devem manter o estado visível quando o mouse está sobre ELES (não só sobre o card)

```css
/* Extend hover area above card to reach action buttons.
   NOTA: .person-card já é position:absolute, então o ::before 
   funciona como extensão da hit-area sem afetar o layout.
   Testar que NÃO bloqueia clicks nos cards que estiverem acima
   (z-index do ::before deve ser menor que dos cards vizinhos). */
.person-card::before {
  content: "";
  position: absolute;
  top: -44px;
  left: 0;
  right: 0;
  height: 44px;
  z-index: -1; /* abaixo de tudo, só pra estender a hover area */
}

/* Keep actions visible when hovering the actions themselves */
.person-card__actions:hover {
  display: flex !important;
}

/* Add transition delay for hiding */
.person-card__actions {
  /* ... existing styles ... */
  opacity: 0;
  pointer-events: none;
  transition: opacity 150ms ease;
}
.person-card:hover .person-card__actions,
.person-card__actions:hover {
  opacity: 1;
  pointer-events: auto;
  display: flex;
}
```

### 5c. Novos ícones para botões de ação

Substituir os ícones atuais:

| Ação | Antes | Depois |
|------|-------|--------|
| Adicionar acima (parent) | `sap-icon://slim-arrow-up` | `sap-icon://arrow-top` (seta sólida ↑) |
| Adicionar abaixo (child) | `sap-icon://add` | `sap-icon://arrow-bottom` (seta sólida ↓) |
| Remover | `sap-icon://decline` | **manter** `sap-icon://decline` (×) |

No `_renderCard` em `OrgChart.js`, trocar:
```js
// ANTES:
sapIconHtml("sap-icon://slim-arrow-up")
sapIconHtml("sap-icon://add")

// DEPOIS:
sapIconHtml("sap-icon://arrow-top")
sapIconHtml("sap-icon://arrow-bottom")
```

### 5d. Remover campo company do card

No `_renderCard`, remover a linha que mostra `person.company`:
```js
// REMOVER esta linha:
'<div class="person-card__company">' + esc(person.company) + "</div>" +
```

E remover o CSS `.person-card__company`.

---

## 6. Texto do botão no header

### Arquivos afetados
- `webapp/i18n/i18n.properties`
- `webapp/view/Map.view.xml`

Trocar o texto do botão de adicionar pessoa no header da página do mapa:
- De: `"+ Adicionar pessoa"` → Para: `"+ Nova árvore"`

No `i18n.properties`, **criar uma chave NOVA** para o botão do header e **manter** `addPerson` para o dialog:
```properties
# MANTER (usado no PersonDialog title):
addPerson=Adicionar pessoa

# NOVO (usado no botão do header do mapa):
addTree=Nova árvore
```

No `Map.view.xml`, trocar a referência do botão:
```xml
<!-- ANTES: -->
<Button icon="sap-icon://add" text="{i18n>addPerson}" ... />

<!-- DEPOIS: -->
<Button icon="sap-icon://add" text="{i18n>addTree}" ... />
```

> **Importante:** NÃO renomear a chave `addPerson` — ela continua sendo usada como título do PersonDialog (`<Dialog title="{i18n>addPerson}">`). Se você renomear, o dialog de adicionar pessoa vai dizer "Nova árvore".

---

## 7. Export PNG

### Arquivos afetados
- `webapp/controller/Map.controller.js` (método `onExportPng`)

### Problema atual
O export captura o `.powermap-canvas` (viewport visível com zoom/pan atual), resultando em imagem de baixa qualidade com muito espaço vazio ou conteúdo cortado.

### Solução
Capturar o `.powermap-scroll` (conteúdo completo do mapa) em zoom 100%, independente do zoom/pan atual:

```js
onExportPng: function () {
  var scroll = document.querySelector(".powermap-scroll");
  if (!scroll || !window.html2canvas) {
    this.toast("html2canvas não disponível");
    return;
  }

  // Salvar transform atual
  var originalTransform = scroll.style.transform;
  var originalTransformOrigin = scroll.style.transformOrigin;

  // Resetar transform para capturar em 100% sem pan
  scroll.style.transform = "none";
  scroll.style.transformOrigin = "0 0";

  var mapName = this.getModel("mapModel").getProperty("/name") || "powermap";
  var fileName = mapName.replace(/[^a-zA-Z0-9_-]/g, "_") + ".png";

  window.html2canvas(scroll, {
    useCORS: true,
    scale: 3, // alta resolução (3x)
    backgroundColor: null, // transparente ou pegar do canvas
    width: parseInt(scroll.style.width) || scroll.scrollWidth,
    height: parseInt(scroll.style.height) || scroll.scrollHeight,
    // Não capturar elementos fora do scroll (sidebar, zoom controls, legenda)
    ignoreElements: function (el) {
      return el.classList &&
        (el.classList.contains("pm-zoom-controls") ||
         el.classList.contains("pm-legend") ||
         el.classList.contains("pm-sidebar"));
    },
  }).then(function (canvas) {
    // Restaurar transform
    scroll.style.transform = originalTransform;
    scroll.style.transformOrigin = originalTransformOrigin;

    var a = document.createElement("a");
    a.download = fileName;
    a.href = canvas.toDataURL("image/png");
    a.click();
  }).catch(function () {
    // Restaurar transform em caso de erro
    scroll.style.transform = originalTransform;
    scroll.style.transformOrigin = originalTransformOrigin;
  });
},
```

**Notas:**
- `scale: 3` em vez de `scale: 2` para melhor resolução
- Captura o `.powermap-scroll` em vez do `.powermap-canvas` para pegar só o conteúdo
- Reseta transform antes de capturar para que o conteúdo fique em 100% e posição (0,0)
- Ignora controles de UI (zoom, legenda, sidebar) que não devem aparecer no export
- Restaura o transform depois da captura
- Nome do arquivo inclui o nome do mapa

---

## 8. Drag & Drop — Reorder e Reparent

### Arquivos afetados
- `webapp/control/OrgChart.js` (novo sistema de drag)
- `webapp/controller/Map.controller.js` (handlers de drag)
- `webapp/model/models.js` (API helpers — `patchParent`, `patchSortOrder`)
- `webapp/css/style.css` (estilos de drag)
- `backend/src/routes/people.js` (nova rota PATCH para reparent/reorder)

### Visão Geral

Implementar drag & drop nos person cards que permite:
1. **Reorder de irmãos** — mudar a ordem entre cards com o mesmo parent
2. **Reparent** — mudar o parent de um card (movendo para outra parte da árvore)
3. **Tornar raiz** — dropar no canvas vazio para transformar em raiz (parentId = null)

A subárvore inteira se move junto com o card arrastado (filhos, netos, etc. mantêm sua hierarquia interna).

### Drop Zones

Cada card-alvo possui 3 zonas de drop (detectadas pela posição Y do cursor relativa ao card):

| Zona | Posição | Resultado | Feedback Visual |
|------|---------|-----------|-----------------|
| **Topo (30%)** | 0% — 30% da altura do card | Inserir ANTES como irmão | Linha horizontal azul acima do card-alvo |
| **Centro (40%)** | 30% — 70% da altura do card | Tornar FILHO do card-alvo | Borda do card-alvo fica azul tracejada |
| **Base (30%)** | 70% — 100% da altura do card | Inserir DEPOIS como irmão | Linha horizontal azul abaixo do card-alvo |

Dropar no **canvas vazio** (fora de qualquer card) = tornar raiz (parentId = null).

### Card Fantasma (Ghost)

Quando o card é arrastado para uma zona de drop válida, um **card fantasma** aparece na posição onde o card ficaria:

- **Dimensões:** mesmas do card normal (240px × altura calculada)
- **Visual:**
  - Background: `rgba(0, 112, 242, 0.06)` (azul muito claro, quase transparente)
  - Borda: `2px dashed rgba(0, 112, 242, 0.4)` (tracejada azul clara)
  - Border-radius: mesmo do card normal (`var(--pm-radius-md)`)
  - No centro: ícone ⊕ (círculo azul claro com + branco) — tamanho 32px
- **Comportamento:** o layout INTEIRO do mapa é recalculado com o card na nova posição (chamando `_calculateLayout` com a árvore temporariamente modificada), e os cards vizinhos animam suavemente para suas novas posições (250ms ease-in-out)

### Comportamento do Drag

| Fase | Comportamento |
|------|---------------|
| **Iniciar drag** | Mover **10px** após mousedown no card (evita drag acidental em clicks simples). NÃO iniciar drag se o mousedown foi em `.attr-btn`, `.action-btn`, `.pm-add-contact2`, ou qualquer botão interativo dentro do card. O card original fica semi-transparente (opacity: 0.3) na posição original |
| **Drag image** | Clone visual do card seguindo o cursor (position: fixed, pointer-events: none, opacity: 0.85, box-shadow maior) |
| **Hover sobre card-alvo** | Detectar zona (top/center/bottom) → mostrar feedback visual → recalcular layout → animar cards → mostrar ghost |
| **Drop válido** | Card se move para a posição do ghost. Animação FLIP (250ms). API calls: `PATCH /people/:id` com novo `parentId` e `sortOrder` |
| **Drop inválido** | Card volta para posição original com animação (300ms ease-out) |
| **Drop no canvas** | Card vira raiz (parentId = null). Recalcula layout |
| **Cancelar (Esc)** | Cancela o drag, card volta ao lugar |

### Validações

- **Não pode dropar em si mesmo**
- **Não pode dropar em um descendente próprio** (previne loop na árvore). Verificar recursivamente se o alvo é filho/neto/etc. do card arrastado
- Quando o drop é inválido, mostrar cursor `not-allowed` e não mostrar ghost

### Coexistência com Pan do Canvas

O canvas já tem um `mousedown` handler para pan (arrastar o fundo para mover a viewport). Em `_initCanvas`, o handler já faz `if (ev.target.closest(".person-card")) return;` — ou seja, ignora cliques em cards. O drag & drop é implementado no **card**, não no canvas. Garantir que:
- **Drag no card** → sistema de drag (move a pessoa na árvore)
- **Drag no canvas** (fundo vazio) → pan da viewport (já existente)
- Os dois NUNCA conflitam porque o handler de pan já ignora cards

### Auto-pan

Quando o drag chega a **60px** da borda do canvas (`.powermap-canvas`), o canvas faz auto-pan na direção correspondente:
- Velocidade: 8px por frame (requestAnimationFrame)
- Parar quando o cursor se afasta da borda ou o drag termina

### API Backend

Adicionar rota para mover pessoa:
```
PATCH /api/people/:id/move
Body: { parentId: string | null, sortOrder: number }
```

Ou reusar o `PUT /api/people/:id` existente, que já aceita `parentId`. O `sortOrder` precisa ser recalculado para todos os irmãos na nova posição.

**Lógica de sortOrder ao mover:**
- Obter a lista de irmãos no parent destino (ordenados por sortOrder)
- Inserir o card na posição desejada
- Recalcular sortOrder sequencial (0, 1, 2, 3...) para todos os irmãos
- Salvar via batch update

### Eventos no OrgChart.js

Adicionar novos eventos ao metadata:
```js
events: {
  // ... existentes ...
  moveNode: {
    parameters: {
      personId:    { type: "string" },   // card arrastado
      newParentId: { type: "string" },   // novo parent (null = raiz)
      newIndex:    { type: "int" },      // posição entre irmãos (0-based)
    },
  },
}
```

### CSS do Drag

```css
/* Card sendo arrastado — original fica transparente */
.person-card.is-dragging {
  opacity: 0.3;
  pointer-events: none;
}

/* Clone visual seguindo o cursor */
.pm-drag-clone {
  position: fixed;
  pointer-events: none;
  opacity: 0.85;
  z-index: 1000;
  box-shadow: 0 12px 40px rgba(0, 30, 60, 0.22), 0 2px 8px rgba(0, 30, 60, 0.14);
  transform: rotate(2deg); /* leve inclinação pra dar sensação de "levantado" */
  transition: none;
}

/* Card fantasma (drop preview) */
.pm-drop-ghost {
  position: absolute;
  width: 240px;
  background: rgba(0, 112, 242, 0.06);
  border: 2px dashed rgba(0, 112, 242, 0.4);
  border-radius: var(--pm-radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  animation: pmGhostPulse 1.5s ease-in-out infinite;
}

@keyframes pmGhostPulse {
  0%, 100% { opacity: 0.7; }
  50%      { opacity: 1; }
}

.pm-drop-ghost__icon {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(0, 112, 242, 0.15);
  color: var(--sapBrandColor, #0070f2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 700;
}

/* Drop zone indicators */
.pm-drop-line {
  position: absolute;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--sapBrandColor, #0070f2);
  border-radius: 2px;
  pointer-events: none;
  z-index: 15;
  animation: pmDropLinePulse 1s ease-in-out infinite;
}
.pm-drop-line--top { top: -6px; }
.pm-drop-line--bottom { bottom: -6px; }

@keyframes pmDropLinePulse {
  0%, 100% { opacity: 0.5; }
  50%      { opacity: 1; }
}

/* Card-alvo com drop no centro (reparent) */
.person-card.drop-target-center {
  border: 2px dashed var(--sapBrandColor, #0070f2) !important;
  background: rgba(0, 112, 242, 0.04);
}

/* Cursor durante drag */
.powermap-canvas.is-dragging {
  cursor: grabbing;
}
.powermap-canvas.is-dragging .person-card {
  cursor: grabbing;
}
.person-card.drop-invalid {
  cursor: not-allowed;
}
```

---

## 9. Remoção do campo Empresa (Person.company)

### Arquivos afetados
- `webapp/fragment/PersonDialog.fragment.xml` — remover campo Empresa
- `webapp/control/OrgChart.js` — remover `person.company` do card
- `webapp/controller/Map.controller.js` — remover `company` do `EMPTY_PERSON`, do sidebar e da busca
- `webapp/css/style.css` — remover `.person-card__company`
- `webapp/model/models.js` — remover `company` do search text
- `backend/prisma/schema.prisma` — tornar `company` opcional: `company String @default("")`
- `backend/src/routes/people.js` — tornar `company` opcional no POST (não requer mais)

**Não remover a coluna do banco** para não quebrar dados existentes. Apenas tornar opcional com default vazio e remover da UI.

**Migration necessária:** o campo `company` atual é `String` (required no Prisma). Precisa de uma migration para mudar para `String @default("")`. Rodar:
```bash
cd backend
npx prisma migrate dev --name remove-company-required
```

Atualizar a busca em `Map.controller.js`:
```js
// ANTES:
return (p.name + " " + p.role + " " + p.company).toLowerCase().includes(q);

// DEPOIS:
return (p.name + " " + p.role).toLowerCase().includes(q);
```

Remover company do sidebar (`_buildSidebarHtml`):
```js
// ANTES:
'<div class="pm-sidebar__role">' + esc(person.role) +
  (person.company ? " · " + esc(person.company) : "") +
"</div>" +

// DEPOIS:
'<div class="pm-sidebar__role">' + esc(person.role) + "</div>" +
```

---

## 10. QA — 4 Rodadas

Após implementar TODAS as mudanças acima, realizar **4 rodadas completas de QA** passando por todos os fluxos:

### Rodada 1 — Fluxo Feliz
1. Abrir tela inicial → verificar margens, cards preenchidos
2. Criar novo mapa com tags → verificar tags aparecem no card
3. Filtrar por tag → verificar filtro funciona
4. Abrir mapa → verificar botão "Adicionar primeira pessoa" em 1 linha
5. Adicionar pessoa pelo dialog (2 colunas, sem empresa) → verificar layout
6. Contato 2 no dialog: selecionar, desselecionar com X
7. Clicar no card → sidebar abre com todos os campos editáveis
8. Editar notas na sidebar → verificar auto-save
9. Editar nome/cargo na sidebar → verificar save
10. Clicar chips de status/perfil/contato na sidebar → verificar cicla e salva
11. Verificar botão + de Contato 2 no card (hover)
12. Testar drag & drop: reorder irmãos
13. Testar drag & drop: reparent
14. Testar drag & drop: tornar raiz
15. Testar drag & drop: cancelar com Esc
16. Exportar PNG → verificar qualidade e conteúdo completo
17. Verificar dark mode funciona em todas as telas

### Rodada 2 — Edge Cases
0. Hover sobre card → mover mouse lentamente até os botões de ação (↑↓×) → verificar que NÃO somem antes de conseguir clicar
1. Criar mapa sem tags → verificar card sem chips de tag
2. Adicionar pessoa com campos mínimos (só nome e cargo)
3. Contato 2: adicionar via botão + no card, depois editar na sidebar
4. Drag & drop: tentar dropar card em descendente próprio → deve ser bloqueado
5. Drag & drop: arrastar card com filhos → subárvore move junto
6. Drag & drop: dropar no canvas vazio → vira raiz
7. Export PNG de mapa grande (5+ pessoas, múltiplas árvores) — verificar que cards são legíveis no PNG, não ficam "muito longe"/small
8. Busca com filtro ativo + drag → verificar consistência
9. Mapa com 1 pessoa: testar sidebar, export, drag
10. Tags com caracteres especiais (acentos, espaços, emojis)

### Rodada 3 — Bugs Visuais e UI/UX
1. Verificar TODOS os hover states (cards, botões, chips)
2. Verificar transitions e animations são suaves
3. Verificar que nenhum elemento está cortado ou overflow
4. Verificar consistência de cores entre light e dark mode
5. Verificar responsividade (redimensionar janela)
6. Verificar que a legenda não sobrepõe cards
7. Verificar z-index: sidebar > drag clone > ghost > cards > SVG
8. Verificar que inputs na sidebar têm placeholder e labels claros
9. Verificar acessibilidade: Tab navigation funciona, aria-labels presentes

### Rodada 4 — Regressões
1. Verificar que TODAS as funcionalidades V0.4 continuam funcionando:
   - Criar/excluir mapas
   - Adicionar/remover pessoas
   - Zoom/pan do canvas
   - Busca de pessoas
   - Attribute cycling nos chips do card
   - SVG edges (Bézier) corretas
   - FLIP animation ao adicionar/remover
   - Keyboard navigation (Escape fecha sidebar)
   - Auto-center ao abrir mapa
2. Verificar que o backend retorna erros claros para dados inválidos
3. Testar com dados existentes do banco V0.4 (compatibilidade)

---

## Ordem de Implementação Recomendada

Implementar nesta ordem para minimizar conflitos e permitir QA incremental:

1. **§9** — Remover campo empresa (simples, afeta vários arquivos — melhor fazer primeiro)
2. **§1a** — Margem da tela inicial
3. **§1b** — Cards preenchidos
4. **§1c** — Tags (schema + API + UI)
5. **§2** — Botão "Adicionar primeira pessoa" em 1 linha
6. **§6** — Texto "Nova árvore" no header
7. **§3** — Dialog de Adicionar Pessoa (2 colunas, nova ordem, Contato 2)
8. **§4** — Sidebar inline completa (maior mudança de código)
9. **§5** — Card no mapa (⊕ Contato 2, hover delay, ícones)
10. **§7** — Export PNG
11. **§8** — Drag & Drop (a mais complexa — fazer por último quando tudo mais funciona)
12. **§10** — QA 4 rodadas

---

## Notas Finais

- **Performance:** o recálculo de layout durante drag pode ser pesado em mapas grandes. Usar `requestAnimationFrame` e throttle (máx 1 recálculo por 100ms) para manter 60fps
- **Dados existentes:** o campo `company` em Person continua no banco com default vazio. Dados existentes com company preenchida não serão afetados, apenas não serão exibidos na UI
- **Tags:** armazenadas como JSON string no SQLite. Ao migrar para PostgreSQL (Fase 2), converter para tipo array nativo
- **i18n:** adicionar novas chaves para textos novos (tags, notas, nova árvore, etc.)
- **Atualizar CLAUDE.md** com todas as mudanças da V0.5 após implementação
