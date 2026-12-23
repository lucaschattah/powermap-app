# PowerMap V0.5 — Patch 1: Botão Contato2 + Novo Layout de Ações

> **Contexto:** Estas mudanças são sobre o V0.5 que já foi implementado. Trabalhe diretamente em `V0.5/`.

---

## 1. Corrigir botão ⊕ de Contato 2 (elipse → círculo)

### Problema
O botão `+` para adicionar Contato 2 na attribute bar do card está aparecendo como **elipse** em vez de **círculo**. Isso acontece porque o elemento tem as classes `pm-add-contact2 attr-btn`, e a classe `.attr-btn` tem `flex: 1` que estica o botão horizontalmente dentro do flex container.

### Arquivos afetados
- `webapp/css/style.css`
- `webapp/control/OrgChart.js` (renderCard — linha ~491)

### Solução CSS
O `.pm-add-contact2` já usa `!important` em width/height, mas o `flex: 1` do `.attr-btn` sobrescreve. Adicionar `flex: 0 0 auto !important` para impedir o stretch:

```css
.pm-add-contact2 {
  width: 22px !important;
  height: 22px !important;
  min-width: 0 !important;
  flex: 0 0 auto !important;        /* ← ADICIONAR: impede stretch do flex:1 do .attr-btn */
  border-radius: 50% !important;
  background: var(--sapBrandColor, #0070f2) !important;
  color: white !important;
  border: none !important;
  cursor: pointer;
  display: none !important;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
  transition: transform 150ms ease, opacity 150ms ease;
  padding: 0 !important;
}
```

### Alternativa (mais limpa)
Remover a classe `attr-btn` do botão no `_renderCard` em `OrgChart.js`. Assim o `pm-add-contact2` não herda o `flex: 1`:

```js
// ANTES (OrgChart.js, _renderCard, ~linha 491):
: '<button class="pm-add-contact2 attr-btn" data-attr="contactQuality2" data-val="no_contact"' +

// DEPOIS:
: '<button class="pm-add-contact2" data-action="add-contact2"' +
```

> Se remover `attr-btn`, precisa adicionar o handler de click para `.pm-add-contact2` em `_attachEvents` (checar se já existe via `.attr-btn` matching). Hoje o click funciona porque `.pm-add-contact2` também é `.attr-btn` e entra no handler genérico. Se remover a classe, adicionar um handler específico:
```js
var addC2 = t.closest(".pm-add-contact2");
if (addC2) {
  ev.stopPropagation();
  var cardC2 = t.closest(".person-card");
  if (!cardC2) return;
  this.fireAttributeChange({
    personId: cardC2.getAttribute("data-id"),
    attribute: "contactQuality2",
    value: "no_contact"
  });
  return;
}
```
Colocar este bloco **ANTES** do bloco `var attrBtn = t.closest(".attr-btn")` no handler de click.

**Recomendo a alternativa (remover `attr-btn`)** — é mais limpa e evita conflitos de especificidade.

---

## 2. Novo Layout de Botões de Ação no Card

### Situação Atual
Todos os 3 botões de ação (`↑ adicionar acima`, `↓ adicionar abaixo`, `× remover`) ficam agrupados em **UMA barra ACIMA** do card, visíveis no hover.

### Nova Estrutura
Dividir em **DUAS barras** — uma acima e uma abaixo do card, cada uma com funções distintas:

**Barra ACIMA do card (3 botões):**
| Botão | Ícone | Cor | Ação | Visibilidade |
|-------|-------|-----|------|-------------|
| Mover para cima | `sap-icon://arrow-top` | Azul (`--sapBrandColor`) | Move o card 1 posição acima entre irmãos (troca `sortOrder` com o irmão anterior) | **Oculto** se o card já é o primeiro irmão (ou é raiz sem irmão acima) |
| Adicionar acima | `sap-icon://add` | Azul (`--sapBrandColor`) | Abre PersonDialog para adicionar uma pessoa como PARENT (funcionalidade `addParent` existente) | Sempre visível |
| Excluir | `sap-icon://decline` | Vermelho (`--sapNegativeColor`) | Remove o card (funcionalidade `removeNode` existente) | Sempre visível |

**Barra ABAIXO do card (2 botões):**
| Botão | Ícone | Cor | Ação | Visibilidade |
|-------|-------|-----|------|-------------|
| Mover para baixo | `sap-icon://arrow-bottom` | Azul (`--sapBrandColor`) | Move o card 1 posição abaixo entre irmãos (troca `sortOrder` com o irmão seguinte) | **Oculto** se o card já é o último irmão (ou é raiz sem irmão abaixo) |
| Adicionar abaixo | `sap-icon://add` | Azul (`--sapBrandColor`) | Abre PersonDialog para adicionar uma pessoa como CHILD (funcionalidade `addChild` existente) | Sempre visível |

### Arquivos afetados
- `webapp/control/OrgChart.js` — `_renderCard`, `_attachEvents`, metadata events
- `webapp/controller/Map.controller.js` — novo handler `onMoveNode`
- `webapp/model/models.js` — nova função API (ou reusar existente)
- `webapp/css/style.css` — estilos das 2 barras
- `backend/src/routes/people.js` — rota para swap de sortOrder

### OrgChart.js — `_renderCard` (substituir o bloco `person-card__actions`)

Para saber se o card pode mover up/down, o `_renderCard` precisa receber info sobre os irmãos. A forma mais simples é passar a posição do card entre seus irmãos no `_render`:

```js
// No _render, ao chamar _renderCard, passar info de siblings:
// Obter siblings (cards com mesmo parentId)
var siblingInfo = this._getSiblingInfo(person, aPeople);
html += this._renderCard(person, pos, siblingInfo);
```

Novo helper:
```js
_getSiblingInfo: function (person, aPeople) {
  var siblings = aPeople.filter(function (p) {
    return (p.parentId || null) === (person.parentId || null) && p.id !== person.id;
  });
  // Ordenar por sortOrder
  var allSiblings = aPeople.filter(function (p) {
    return (p.parentId || null) === (person.parentId || null);
  }).sort(function (a, b) {
    return (a.sortOrder || 0) - (b.sortOrder || 0);
  });
  var idx = -1;
  for (var i = 0; i < allSiblings.length; i++) {
    if (allSiblings[i].id === person.id) { idx = i; break; }
  }
  return {
    isFirst: idx === 0,
    isLast: idx === allSiblings.length - 1,
    index: idx,
    total: allSiblings.length,
  };
},
```

Novo HTML do card (substituir o bloco `person-card__actions`):
```js
// Barra ACIMA do card
'<div class="person-card__actions person-card__actions--top">' +
  // Mover up (oculto se primeiro irmão)
  (siblingInfo.isFirst
    ? ''
    : '<button class="action-btn move-up" title="Mover para cima" aria-label="Mover ' + esc(person.name) + ' para cima">' +
        sapIconHtml("sap-icon://arrow-top") + '</button>') +
  // Adicionar pessoa acima (add parent)
  '<button class="action-btn add-parent" title="Adicionar pessoa acima" aria-label="Adicionar acima de ' + esc(person.name) + '">' +
    sapIconHtml("sap-icon://add") + '</button>' +
  // Excluir
  '<button class="action-btn remove" title="Excluir" aria-label="Remover ' + esc(person.name) + '">' +
    sapIconHtml("sap-icon://decline") + '</button>' +
'</div>' +

// Barra ABAIXO do card
'<div class="person-card__actions person-card__actions--bottom">' +
  // Mover down (oculto se último irmão)
  (siblingInfo.isLast
    ? ''
    : '<button class="action-btn move-down" title="Mover para baixo" aria-label="Mover ' + esc(person.name) + ' para baixo">' +
        sapIconHtml("sap-icon://arrow-bottom") + '</button>') +
  // Adicionar pessoa abaixo (add child)
  '<button class="action-btn add-child" title="Adicionar pessoa abaixo" aria-label="Adicionar abaixo de ' + esc(person.name) + '">' +
    sapIconHtml("sap-icon://add") + '</button>' +
'</div>' +
```

> **Remover** o bloco antigo `<div class="person-card__actions">` com os 3 botões juntos.
> **Remover** a lógica `actionsClass` / `actions-below` que invertia os botões quando o card estava no topo.

### CSS — duas barras de ação

```css
/* Barra de ações ACIMA do card */
.person-card__actions--top {
  display: none;
  position: absolute;
  top: -36px;
  left: 50%;
  transform: translateX(-50%);
  gap: 4px;
  z-index: 5;
  white-space: nowrap;
}

/* Barra de ações ABAIXO do card */
.person-card__actions--bottom {
  display: none;
  position: absolute;
  bottom: -36px;
  left: 50%;
  transform: translateX(-50%);
  gap: 4px;
  z-index: 5;
  white-space: nowrap;
}

/* Hover: mostrar ambas as barras */
.person-card:hover .person-card__actions--top,
.person-card:hover .person-card__actions--bottom,
.person-card__actions--top:hover,
.person-card__actions--bottom:hover {
  display: flex;
}

/* Estender área de hover ACIMA e ABAIXO do card para alcançar os botões */
.person-card::before {
  content: "";
  position: absolute;
  top: -44px;
  left: 0;
  right: 0;
  height: 44px;
  z-index: -1;
}
.person-card::after {
  content: "";
  position: absolute;
  bottom: -44px;
  left: 0;
  right: 0;
  height: 44px;
  z-index: -1;
}
```

**Remover** as regras CSS antigas:
- `.person-card__actions` (a genérica sem `--top`/`--bottom`)
- `.person-card.actions-below .person-card__actions`
- `.person-card:hover .person-card__actions` (substituída pelas novas)

### Eventos — `_attachEvents`

Adicionar handlers para os novos botões `move-up` e `move-down`:

```js
// NOVO: Mover para cima
var moveUp = t.closest(".move-up");
if (moveUp) {
  ev.stopPropagation();
  var cardMU = t.closest(".person-card");
  if (cardMU) {
    this.fireMoveNode({
      personId: cardMU.getAttribute("data-id"),
      direction: "up"
    });
  }
  return;
}

// NOVO: Mover para baixo
var moveDown = t.closest(".move-down");
if (moveDown) {
  ev.stopPropagation();
  var cardMD = t.closest(".person-card");
  if (cardMD) {
    this.fireMoveNode({
      personId: cardMD.getAttribute("data-id"),
      direction: "down"
    });
  }
  return;
}
```

Colocar estes blocos **ANTES** do bloco `addChild` existente.

### Metadata — evento `moveNode`

O evento `moveNode` já existe no metadata, mas os parâmetros são `personId, newParentId, newIndex`. Ajustar ou adicionar um evento separado mais simples:

**Opção A:** Reusar `moveNode` — no handler do controller, determinar newParentId (mesmo parent) e newIndex (index ± 1):
```js
// Se o evento recebe direction: "up"/"down", o controller resolve:
onMoveNode: function (oEvent) {
  var sId = oEvent.getParameter("personId");
  var sDir = oEvent.getParameter("direction"); // "up" ou "down"
  // ... encontrar siblings, trocar sortOrder, salvar via API
}
```

**Opção B (recomendada):** Adicionar novo evento `moveDirection` ao metadata para não confundir com o `moveNode` do drag & drop:
```js
moveDirection: {
  parameters: {
    personId:  { type: "string" },
    direction: { type: "string" }, // "up" | "down"
  },
},
```

### Map.controller.js — handler `onMoveDirection`

```js
onMoveDirection: function (oEvent) {
  var sId = oEvent.getParameter("personId");
  var sDirection = oEvent.getParameter("direction");
  var aPeople = this.getModel("mapModel").getProperty("/people") || [];

  // Encontrar a pessoa e seus irmãos (mesmo parentId)
  var person = aPeople.find(function (p) { return p.id === sId; });
  if (!person) return;

  var siblings = aPeople.filter(function (p) {
    return (p.parentId || null) === (person.parentId || null);
  }).sort(function (a, b) {
    return (a.sortOrder || 0) - (b.sortOrder || 0);
  });

  var idx = siblings.findIndex(function (s) { return s.id === sId; });
  if (idx === -1) return;

  var targetIdx = sDirection === "up" ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= siblings.length) return;

  // Trocar sortOrder entre os 2 irmãos
  var target = siblings[targetIdx];
  var tempSort = person.sortOrder;
  person.sortOrder = target.sortOrder;
  target.sortOrder = tempSort;

  // Se os sortOrders são iguais (ambos 0), forçar sequencial
  if (person.sortOrder === target.sortOrder) {
    siblings.forEach(function (s, i) { s.sortOrder = i; });
  }

  // Atualizar otimisticamente e re-render
  this.getModel("mapModel").setProperty("/people", aPeople);
  this._allPeople = aPeople;
  this._renderChart();

  // Salvar no backend (batch: 2 PATCHes)
  var that = this;
  Promise.all([
    models.patchAttribute(person.id, "sortOrder", person.sortOrder),
    models.patchAttribute(target.id, "sortOrder", target.sortOrder),
  ]).catch(function (err) {
    that.toast(that.i18n("msgError", [err.message]));
    that._loadMap(); // rollback
  });
},
```

> **Nota:** `patchAttribute` atualmente só aceita atributos de enum (status, profileType, contactQuality). Precisa ser estendido para aceitar `sortOrder` **OU** criar uma rota dedicada. Verificar `backend/src/routes/people.js` — se a validação de atributos bloqueia `sortOrder`, adicionar:

**Backend — rota PATCH para sortOrder:**
Reusar ou estender `PATCH /api/people/:id/attribute` para aceitar `attribute: "sortOrder"` com `value: number`. Ou criar:
```
PATCH /api/people/:id/sort
Body: { sortOrder: number }
```

### Registrar o handler no controller

Em `_renderChart` (ou no `onInit`), ao criar o `OrgChart`:
```js
this._orgChart.attachMoveDirection(this.onMoveDirection, this);
```

Ou se reusar `moveNode`:
```js
this._orgChart.attachMoveNode(this.onMoveDirection, this);
```

---

## Checklist de Implementação

1. [ ] Fix ⊕ elipse → círculo (CSS `flex: 0 0 auto` ou remover class `attr-btn`)
2. [ ] Se remover `attr-btn`: adicionar handler click específico para `.pm-add-contact2`
3. [ ] Adicionar `_getSiblingInfo` helper ao OrgChart
4. [ ] Novo HTML: 2 barras de ações (top + bottom) no `_renderCard`
5. [ ] Remover HTML antigo: 1 barra de ações
6. [ ] CSS: 2 barras + hover area `::before` e `::after`
7. [ ] Remover CSS antigo das ações
8. [ ] Novo evento `moveDirection` (ou reusar `moveNode`) no metadata
9. [ ] Handlers de click para `.move-up` e `.move-down` em `_attachEvents`
10. [ ] `onMoveDirection` no Map.controller.js
11. [ ] Backend: aceitar `sortOrder` no PATCH ou criar rota dedicada
12. [ ] Registrar handler `attachMoveDirection` no controller
13. [ ] Testar: mover card up/down entre irmãos
14. [ ] Testar: botões ocultos quando no limite (primeiro/último)
15. [ ] Testar: hover delay funciona com 2 barras (acima E abaixo)
16. [ ] Testar: drag & drop continua funcionando (não conflita com move-up/down)
