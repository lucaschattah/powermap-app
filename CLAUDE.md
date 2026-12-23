# PowerMap — CLAUDE.md

> Documento de referência de arquitetura para o Claude Code.
> Leia este arquivo completo antes de qualquer implementação.
> **Versão atual: V0.4.1 (MVP Final)**

> **Para Claude:** Este arquivo é a especificação canônica do estado atual (V0.4.1).
> Seções marcadas como Fase 2 ou "futura" descrevem intenções, não implementações atuais.
> Não implemente funcionalidades de Fase 2 sem instrução explícita.
> Itens marcados com `[~]` existem na UI mas estão incompletos no backend — veja a nota ao lado.

---

## Índice

1. [Visão Geral](#visão-geral)
2. [Stack](#stack)
3. [Convenções](#convenções)
4. [Workflow — Regras de Trabalho](#workflow--regras-de-trabalho)
5. [Histórico de Versões](#histórico-de-versões)
6. [Estrutura de Arquivos](#estrutura-de-arquivos-v04)
7. [Data Model (Prisma)](#data-model-prisma--v041)
8. [API Routes](#api-routes-v04)
9. [Domínio — Enums, Ícones e Labels](#domínio--enums-ícones-e-labels)
10. [OrgChart.js — Custom Control](#orgchartjs--custom-control-v04)
11. [Home.controller.js — Funcionalidades](#homecontrollerjs--funcionalidades-v04)
12. [Map.controller.js — Funcionalidades](#mapcontrollerjs--funcionalidades-v04)
13. [SAPUI5 — Detalhes de Implementação](#sapui5--detalhes-de-implementação)
14. [BTP — Configuração (Fase 2)](#btp--configuração-fase-2)
15. [Status das Fases](#status-das-fases)

---

## Visão Geral

PowerMap é uma web app de inteligência relacional para times de vendas SAP.
O usuário cria **mapas de poder** (um por empresa-alvo) e posiciona pessoas
num organograma interativo, classificando cada contato por relacionamento,
perfil de comunicação e qualidade de contato.

Visual: **SAP Fiori** — linguagem SAPUI5 com sap.m, sap.f, UI5 Tooling.

---

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Frontend | **SAPUI5** (OpenUI5 1.120 / UI5 Tooling `@ui5/cli`) |
| Visualização | Custom SAPUI5 Control (`OrgChart.js`) — SVG Bézier + HTML |
| Estilo | CSS padrão Fiori + `webapp/css/style.css` |
| Estado | `sap.ui.model.json.JSONModel` |
| Roteamento | SAPUI5 Routing (`manifest.json`) |
| Backend | Node.js + Express |
| ORM | Prisma |
| Banco | **SQLite** (dev local) / PostgreSQL (produção BTP via VCAP_SERVICES) |
| Build | `ui5 build` → `dist/` servido pelo Express |
| Deploy | Cloud Foundry — SAP BTP (não feito ainda em V0.4) |

---

## Convenções

- Namespace: `com.sap.powermap`
- Controllers herdam `BaseController.js` — métodos disponíveis:
  - `i18n(key: string): string` — traduz chave do i18n.properties
  - `toast(message: string, type?: "S"|"E"|"W"): void` — SAP MessageToast
  - `navTo(route: string, params?: object): void` — navega via Router
  - `getRouter(): sap.ui.core.routing.Router`
  - `getModel(name?: string): JSONModel`
- Modelos JSONModel: `"mapList"` (home), `"mapModel"` (map page), `"dialogModel"` (form)
- **API calls centralizadas em `model/models.js`** — controllers nunca chamam `fetch` diretamente
- Respostas da API: `{ data: T }` em sucesso · `{ error: string }` em erro (ver [API Routes](#api-routes-v04))
- **Prosa deste documento:** PT-BR. Identificadores e comentários de código: inglês. Labels de domínio (UI): PT-BR.
- QA com Playwright: `_qa/qa-mvp.js` (valida MVP), `_qa/qa-v04.js` (dados seedados — requer DB populado)

### Lifecycle de Estado (mapModel)

Após mutações na Map view, o `mapModel` é atualizado de forma otimista:

| Operação | Estratégia |
|----------|-----------|
| Chip click (attributeChange) | DOM atualizado via `_updateAttrButtonDom` imediatamente; PATCH chamado em background; nenhum refetch |
| Sidebar save (PUT /people/:id) | Pessoa atualizada no array `mapModel.people` em-place; `orgChart.setPeople(...)` chamado para re-render |
| Add person (POST) | Pessoa adicionada ao array e setPeople chamado |
| Delete person (DELETE) | Pessoa removida do array e setPeople chamado |
| Em caso de erro de API | toast("Erro: ...", "E") — mudança visual revertida para chips; sidebar mostra erro inline |

### Tratamento de Erros

- Todo erro de API (resposta `{ error }` ou fetch rejeitado) chama `this.toast(message, "E")`
- Mudanças otimistas de chip são revertidas: `_updateAttrButtonDom(btn, attribute, previousValue)`
- Erros fatais (500, rede offline): toast + log no console; o usuário pode recarregar a página
- Não há handler global de fetch — cada controller trata seus próprios erros via `.catch()`

---

## Workflow — Regras de Trabalho

### Versionamento

Cada iteração/versão fica numa **pasta versionada própria** na raiz do projeto:
`V0.1`, `V0.2`, `V1.0`, `V1.1.2`, etc. Nunca sobrescrever a pasta da versão anterior —
criar uma nova para cada iteração significativa.

### Servidores locais (V0.4)

- Backend: `node backend/src/index.js` → `:3001` (`.env` com `DATABASE_URL=file:./powermap-v04-dev.db`)
- Frontend: `npx ui5 serve --port 8080` → `:8080`
- App: `http://localhost:8080/index.html`

### node_modules (V0.4)

V0.4 usa um **NTFS directory junction** apontando para `V0.3/node_modules`.
Criar com: `mklink /J V0.4\node_modules V0.3\node_modules` (Windows, Admin PowerShell)
Equivalente no Linux/macOS: `ln -s ../V0.3/node_modules V0.4/node_modules`
**Não copiar** os módulos — são gigabytes. V0.4 não funciona sem V0.3 presente em disco.

### Setup (Primeira Vez)

```bash
# 1. Garantir que V0.3/ está em disco (junction depende disso)
# 2. Criar a junction (Windows Admin PowerShell):
mklink /J "Desktop\Claude Workspace\Projects\Powermap App\V0.4\node_modules" \
          "Desktop\Claude Workspace\Projects\Powermap App\V0.3\node_modules"

# 3. Copiar .env (já existe — contém DATABASE_URL)
# O .env está em V0.4/ (não em V0.4/backend/)

# 4. Criar o banco SQLite rodando a migration:
cd "Desktop\Claude Workspace\Projects\Powermap App\V0.4\backend"
DATABASE_URL="file:C:/Users/I768906/powermap-v04-dev.db" npx prisma migrate deploy
```

### QA Iterativo (obrigatório)

1. Após cada mudança relevante, validar sintaxe (`node --check`, JSON/XML well-formed).
2. **Hospedar o app localmente** e verificar de fato — subir backend (`:3001`) + `ui5 serve` (`:8080`) e abrir no browser.
3. Testar o caminho feliz e os casos de borda; observar regressões.
4. Só reportar como concluído depois de ver funcionando.

---

## Histórico de Versões

| Versão | Destaque |
|--------|---------|
| V0.1 | Scaffold inicial — CRUD maps/people, OrgChart com layout básico, PersonCard CSS |
| V0.2 | UX melhorado, múltiplas raízes (_buildForest_), ajustes de padding e paleta de cores |
| V0.3 | Drag & drop de cards, drag-to-connect, disconnect por dblclick, suíte Playwright de stress-test |
| **V0.4** | **MVP** — removeu drag; adicionou Bézier xyflow-inspired, FLIP animation, auto-fit, sidebar de edição, busca, export PNG, `contactQuality2`, chips símbolo-only, legenda fixa |
| **V0.4.1** | `notes String?` em Person + `ownerId String?` em PowerMap (resolve B-1 e B-2 do EGM review) |

---

## Estrutura de Arquivos (V0.4)

```
V0.4/
├── ui5.yaml                           # UI5 Tooling config
├── package.json                       # Root: scripts dev/build/start
├── .env                               # DATABASE_URL=file:./powermap-v04-dev.db
│
├── backend/
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma              # Data model (SQLite dev / PG prod)
│   │   └── migrations/               # Histórico de migrations SQLite
│   └── src/
│       ├── index.js                   # Express — serve dist/ + API routes
│       ├── lib/
│       │   └── db.js                  # Prisma client singleton + VCAP_SERVICES parser
│       ├── middleware/
│       │   └── errorHandler.js
│       └── routes/
│           ├── maps.js                # CRUD /api/maps
│           └── people.js              # CRUD /api/people + PATCH attribute + PATCH position
│
├── webapp/
│   ├── index.html                     # Bootstrap SAPUI5 + html2canvas CDN
│   ├── Component.js
│   ├── manifest.json                  # namespace com.sap.powermap, routing Home/Map
│   ├── i18n/i18n.properties           # Textos PT-BR
│   ├── css/style.css                  # Estilos PersonCard, canvas, sidebar, legenda, zoom
│   ├── model/models.js                # Constantes de domínio + API helpers
│   ├── controller/
│   │   ├── BaseController.js
│   │   ├── Home.controller.js         # Grid de mapas + criar/deletar
│   │   └── Map.controller.js          # Canvas + sidebar + zoom + busca + export
│   ├── view/
│   │   ├── App.view.xml
│   │   ├── Home.view.xml              # sap.f.GridList de mapas
│   │   └── Map.view.xml               # Toolbar (busca + export) + canvas
│   ├── fragment/
│   │   ├── PersonDialog.fragment.xml  # Add/edit pessoa (abre no +filho/+pai)
│   │   └── NewMapDialog.fragment.xml
│   └── control/
│       └── OrgChart.js                # Custom control — renderiza o mapa
│
└── _qa/
    ├── qa-mvp.js                      # QA Playwright validando MVP
    └── qa-v04.js                      # QA Playwright dados seedados
```

---

## Data Model (Prisma — V0.4.1)

```prisma
// SQLite para dev; produção usa postgresql (VCAP_SERVICES no BTP)
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model PowerMap {
  id          String   @id @default(uuid())
  name        String
  companyName String
  description String?
  ownerId     String?              // placeholder nullable — obrigatório após XSUAA (Fase 2)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  people      Person[]
}

model Person {
  id              String   @id @default(uuid())
  mapId           String
  map             PowerMap @relation(fields: [mapId], references: [id], onDelete: Cascade)
  parentId        String?
  parent          Person?  @relation("PersonTree", fields: [parentId], references: [id], onDelete: SetNull)
  children        Person[] @relation("PersonTree")
  name            String
  role            String
  company         String
  email           String?
  phone           String?
  linkedinUrl     String?
  photoUrl        String?              // URL ou base64 (upload local via FileReader)
  status          String   @default("neutral")
  profileType     String   @default("facts")
  contactQuality  String   @default("no_contact")
  contactQuality2 String?              // estado alvo/desejado — mesmo enum que contactQuality; null = chip oculto
  x               Float    @default(0) // reservado para futura persistência de layout (não lido pelo frontend)
  y               Float    @default(0) // reservado para futura persistência de layout (não lido pelo frontend)
  sortOrder       Int      @default(0) // controla ordem dos irmãos em _buildForest; definido por POST (count-based)
  notes           String?              // notas livres por pessoa (adicionado em V0.4.1)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}
```

**Notas:**
- Enums Prisma foram substituídos por `String` — validação feita nas rotas Express contra as listas em `ENUM_VALUES` (people.js)
- `photoUrl` aceita base64 em dev; em produção deverá usar BTP Object Store (Fase 2)
- `x`, `y`: escritos pelo PATCH /position, nunca lidos pelo frontend MVP — reservados para layout persistido
- `ownerId`: nullable agora; Fase 2 tornará NOT NULL após XSUAA configurado

---

## API Routes (V0.4)

### Formato de Resposta

Todas as rotas retornam JSON:
- Sucesso: `{ data: T }`
- Erro: `{ error: string }` com status HTTP adequado (400, 404, 500)

### Maps — `/api/maps`

| Método | Rota | Body | Descrição |
|--------|------|------|-----------|
| GET | `/api/maps` | — | Listar todos |
| POST | `/api/maps` | `{ name, companyName, description? }` | Criar |
| GET | `/api/maps/:id` | — | Buscar + pessoas ordenadas por sortOrder |
| PUT | `/api/maps/:id` | `{ name?, companyName?, description? }` | Atualizar |
| DELETE | `/api/maps/:id` | — | Deletar (cascade people) |

### People — `/api/people`

| Método | Rota | Body | Descrição |
|--------|------|------|-----------|
| POST | `/api/maps/:mapId/people` | `{ name, role, company?, email?, phone?, linkedinUrl?, photoUrl?, status?, profileType?, contactQuality?, contactQuality2?, parentId?, notes? }` | Adicionar pessoa |
| PUT | `/api/people/:id` | mesmos campos do POST (todos opcionais) | Atualizar tudo |
| PATCH | `/api/people/:id/attribute` | `{ attribute: "status"\|"profileType"\|"contactQuality"\|"contactQuality2", value: string }` | Atualizar 1 atributo — HTTP 400 se attribute inválido ou value fora do enum |
| PATCH | `/api/people/:id/position` | `{ x: number, y: number }` | Salvar posição (armazenado; não lido pelo frontend MVP) |
| DELETE | `/api/people/:id` | — | Remover (filhos viram raiz via onDelete: SetNull) |

**Validação de atributos:** valores aceitos por campo:
- `status`: mentor · friend · neutral · opponent · enemy
- `profileType`: facts · emotions · results · action
- `contactQuality` / `contactQuality2`: optimal · to_improve · some · no_contact
- `contactQuality2` aceita `null` (oculta o chip)

---

## Domínio — Enums, Ícones e Labels

> Implementação JavaScript em `model/models.js` — ver [SAPUI5 > models.js](#modelsjs--constantes).

### STATUS (relação com o contato)

| Enum | Ícone | Cor | Label PT |
|------|-------|-----|----------|
| mentor | ↑ | `#107e3e` (verde SAP) | Mentor |
| friend | ↗ | `#0a6ed1` (azul SAP) | Aliado |
| neutral | → | `#5f738c` (cinza SAP) | Neutro |
| opponent | ↘ | `#e9730c` (laranja SAP) | Opõe |
| enemy | ↓ | `#bb0000` (vermelho SAP) | Inimigo |

### PERFIL (estilo de comunicação)

| Enum | Ícone | Cor | Label PT |
|------|-------|-----|----------|
| facts | + | — | Fatos |
| emotions | @ | — | Emoção |
| results | = | — | Res. |
| action | ! | — | Ação |

### CONTATO (qualidade do contato)

| Enum | Ícone | Cor | Label PT |
|------|-------|-----|----------|
| optimal | ✕ | — | Ótimo |
| to_improve | % | — | Melh. |
| some | # | — | Algum |
| no_contact | 0 | — | Nenhum |

**`contactQuality`** = estado atual do relacionamento.
**`contactQuality2`** = estado alvo/desejado (chip opcional — oculto quando `null`).
Ambos usam o mesmo enum CONTATO.

Labels em PT-BR. Os chips mostram **apenas o símbolo** — não há elemento `.attr-btn__label` renderizado no DOM; a regra CSS `.attr-btn__label { display: none }` é um fallback defensivo. O label aparece no `title` e `aria-label` do botão.

---

## OrgChart.js — Custom Control (V0.4)

### Metadata

```js
metadata: {
  properties: { people: { type: "object", defaultValue: [] } },
  events: {
    nodeClick:       { parameters: { personId:  "string" } },
    addChild:        { parameters: { parentId:  "string" } },
    addParent:       { parameters: { childId:   "string" } },
    removeNode:      { parameters: { personId:  "string" } },
    attributeChange: { parameters: { personId: "string", attribute: "string", value: "string" } },
  },
}
```

### Layout (Reingold-Tilford simplificado)

```
_buildForest(aPeople) → { roots[], byId{} }
  - Suporta múltiplas raízes (forest, não single tree)
  - Atribui _depth recursivamente
  - Cada nó é o objeto Person original aumentado com _depth: number e children: Person[]
  - Irmãos ordenados por sortOrder crescente

_calculateLayout(roots) → positions{ id: {x, y, depth} }
  - slot.x global — folhas consomem slots da esquerda para a direita
  - Pai centraliza sobre intervalo [firstChild.x … lastChild.x]
  - Constantes: NODE_WIDTH=240, H_GAP=40, LEVEL_HEIGHT=220,
                MARGIN_TOP=50, MARGIN_LEFT=40, NODE_HEIGHT=170 (apenas para sizing do canvas)
```

Simplificações vs Reingold-Tilford completo: sem redução de cruzamentos, sem propriedade de largura mínima; o cenário típico (árvore pequena de vendas) não requer essas otimizações.

### Bézier SVG (inspirado no xyflow)

```js
// Algoritmo adaptado da implementação de edge-path do xyflow (não é dependência npm)
function bezierOffset(distance) {
  if (distance >= 0) return 0.5 * distance;
  return 6.25 * Math.sqrt(-distance); // 6.25 = tuning derivado do xyflow
}

// Aresta — pseudocódigo:
// M x1,y1  C x1,(y1+off)  x2,(y2-off)  x2,y2
// y1 = bottom do card pai (medido com offsetHeight no two-pass)
// y2 = top do card filho (positions[child.id].y)
```

### Two-Pass Rendering

Após `oDom.innerHTML = html`, um `requestAnimationFrame` mede o `offsetHeight` real de cada card
(variável conforme conteúdo) e redesenha o SVG com os pontos de saída corretos.
`NODE_HEIGHT=170` é usado apenas para canvas sizing; as arestas usam a altura real.
Um `_renderPending` boolean previne múltiplos rAF simultâneos.

### FLIP Animation

Ao re-renderizar (add/remove), captura `left/top` dos cards existentes antes de destruir o DOM,
depois aplica `translate` inverso e anima com `cubic-bezier(0.4,0,0.2,1) 250ms`.
Cards novos recebem a classe `pm-entering` (fade-in) — aplicada **somente** a IDs não presentes no snapshot anterior.
**FLIP não é executado durante operações de filtro/busca** — filtros usam uma transição CSS de opacidade.

### Chips (Attribute Bar)

4 chips por card: `status`, `profileType`, `contactQuality`, `contactQuality2` (oculto quando `null`).

```html
<!-- Estrutura de cada chip: -->
<button class="attr-btn attr-status attr-status-{status}"
        data-attr="status" data-val="{status}"
        title="Status: {label}" aria-label="Status: {label}">
  <span class="attr-btn__symbol">{icon}</span>
</button>
```

Clique cicla para o próximo enum via `models.nextEnumValue(attribute, current)` e dispara `attributeChange`.
DOM é atualizado otimisticamente via `_updateAttrButtonDom(btn, attribute, newValue)` sem re-render completo.

### PersonCard — Visual

Estrutura HTML do card:
```html
<div class="person-card pm-entering" data-id="{id}" style="left:{x}px;top:{y}px">
  <div class="person-card__actions">
    <!-- botões hover: ↑ → addParent(childId), + → addChild(parentId), × → removeNode(personId) -->
  </div>
  <div class="person-card__header">
    <!-- foto circular 48px (URL ou initials avatar) -->
    <div class="person-card__info"><!-- nome, cargo, empresa --></div>
  </div>
  <div class="person-card__contacts"><!-- email, linkedin (se preenchidos) --></div>
  <div class="person-card__attribute-bar">
    <!-- 4 chips: status, profileType, contactQuality, contactQuality2 (se não null) -->
  </div>
</div>
```

Avatar de iniciais quando não há foto: background colorido por hash do nome.
Paleta de 10 cores SAP usada para os avatares:
`#df6e0c`, `#0a6ed1`, `#107e3e`, `#bb0000`, `#5f738c`,
`#6800a8`, `#0070f2`, `#188918`, `#e9730c`, `#cc1ced`

### Empty State

```js
setEmptyTexts({ title, text, button })
// Renderiza card centralizado com título, texto e botão "+ Adicionar"
// O botão dispara addChild com parentId=null
```

---

## Home.controller.js — Funcionalidades (V0.4)

### Grid de Mapas

- Modelo: `"mapList"` (JSONModel com array de mapas)
- View: `sap.f.GridList` com cards de mapa; cada card exibe nome, empresa e cluster de avatares dos primeiros contatos
- Cluster de avatares: até 4 iniciais-avatars sobrepostos com `position: absolute`

### Criar Mapa

- Botão "+" na toolbar abre `NewMapDialog.fragment.xml`
- Dialog usa `"dialogModel"` com `{ name: "", companyName: "", description: "" }`
- Confirmar → `models.createMap(payload)` → adiciona ao `"mapList"` e navega para `mapView`

### Deletar Mapa

- Botão de lixeira em cada card abre `sap.m.MessageBox.confirm`
- Confirmar → `models.deleteMap(id)` → remove do `"mapList"` sem refetch

### Navegação

- Click no card do mapa → `this.navTo("mapView", { id: mapId })`

---

## Map.controller.js — Funcionalidades (V0.4)

### Canvas + Zoom

- `_initCanvas()` — cria `.powermap-canvas` com `.powermap-scroll` (inner), controles zoom (+/-/reset) e legenda fixa
- `_applyTransform()` — aplica `transform: translate(panX px, panY px) scale(zoom)` no scroll
- `_centerTree()` — auto-fit ao abrir mapa:
  ```js
  scale = clamp(min((canvasW - 2*pad) / contentW, (canvasH - 2*pad) / contentH), 0.2, 1.0)
  panX  = round((canvasW  - contentW * scale) / 2)
  panY  = contentH * scale < canvasH ? round((canvasH - contentH*scale)/2) : pad
  ```
  Limites: cap 1.0 (nunca auto-zoom in), mín 0.2. Os limites se aplicam apenas ao auto-fit; controles manuais de zoom podem usar range diferente se aplicável.

### Pan

O elemento `.powermap-canvas` captura `mousedown` / `mousemove` / `mouseup`.
`_panX` e `_panY` acumulam deltas do movimento do mouse durante drag; `_applyTransform()` é chamado a cada mousemove.

### Legenda Fixa

Overlay no canto inferior direito do canvas (`.pm-legend`), `position: absolute; pointer-events: none`.
3 boxes: STATUS / PERFIL / CONTATO — 13 items (5 STATUS + 4 PERFIL + 4 CONTATO).

### Sidebar de Edição

- `_showSidebar(person)` — painel lateral fixo (`.pm-sidebar`) com todos os campos editáveis inline
- `_closeSidebar()` — fecha; também fechado por tecla Escape
- Clique num card existente (`nodeClick`) abre o sidebar (não abre PersonDialog)
- **Save:** sidebar chama `models.updatePerson(id, data)` (PUT /people/:id) ao clicar "Salvar" ou perder foco em cada campo; atualiza `mapModel.people` em-place e chama `orgChart.setPeople(...)` para re-render

### PersonDialog (Fragment)

Ainda usado para **adicionar** pessoa (onAddChild, onAddParent).
Inclui:
- Toggle URL / Upload de foto (FileReader → base64 → `photoUrl`)
- `contactQuality2` — `sap.m.SegmentedButton` (mesmo controle dos outros atributos)
- `notes` campo de texto livre (`sap.m.TextArea`)
- SegmentedButton para status, profileType, contactQuality

### Busca

SearchField na toolbar filtra `_allPeople` por `name`, `role` e `company` com OR-logic por campo
(concatenados como `name + " " + role + " " + company` e testados contra `.includes(query.toLowerCase())`).
**Filtro usa highlight em-place** — não chama `setPeople(filtered)`; aplica classe `pm-dimmed` nos cards
que não correspondem ao filtro, preservando a hierarquia visual. FLIP não é disparado.

### Export PNG

Botão na toolbar chama `html2canvas(canvas, { scale: 2 })` e dispara download de `powermap.png`.
Requer `html2canvas` carregado via CDN no `index.html`.
**Atenção:** BTP HTML5 App Repo enforça CSP que bloqueará o CDN por padrão. Resolver antes do deploy (ver Fase 2).

---

## SAPUI5 — Detalhes de Implementação

### manifest.json (pontos-chave)

```json
{
  "sap.app": { "id": "com.sap.powermap", "type": "application" },
  "sap.ui5": {
    "dependencies": {
      "minUI5Version": "1.120.0",
      "libs": { "sap.m": {}, "sap.f": {}, "sap.ui.layout": {}, "sap.ui.core": {} }
    },
    "routing": {
      "routes": [
        { "name": "home",    "pattern": "",          "target": "home" },
        { "name": "mapView", "pattern": "maps/{id}", "target": "mapView" }
      ]
    }
  }
}
```

### models.js — Constantes

```js
var STATUS_OPTIONS  = ["mentor", "friend", "neutral", "opponent", "enemy"];
var PROFILE_OPTIONS = ["facts", "emotions", "results", "action"];
var CONTACT_OPTIONS = ["optimal", "to_improve", "some", "no_contact"];

var STATUS_ICONS  = { mentor:"↑", friend:"↗", neutral:"→", opponent:"↘", enemy:"↓" };
var PROFILE_ICONS = { facts:"+", emotions:"@", results:"=", action:"!" };
var CONTACT_ICONS = { optimal:"✕", to_improve:"%", some:"#", no_contact:"0" };

var STATUS_LABELS  = { mentor:"Mentor", friend:"Aliado", neutral:"Neutro", opponent:"Opõe", enemy:"Inimigo" };
var PROFILE_LABELS = { facts:"Fatos", emotions:"Emoção", results:"Res.", action:"Ação" };
var CONTACT_LABELS = { optimal:"Ótimo", to_improve:"Melh.", some:"Algum", no_contact:"Nenhum" };

var STATUS_COLORS  = { mentor:"#107e3e", friend:"#0a6ed1", neutral:"#5f738c",
                       opponent:"#e9730c", enemy:"#bb0000" };

// API_BASE — detecta dev (porta 8080) vs prod (mesmo host)
// Limitação: falha se a porta de dev for diferente de 8080 ou em staging.
// Fase 2: substituir por variável de build-time via UI5 Tooling.
var API_BASE = window.location.port === "8080" ? "http://localhost:3001/api" : "/api";
```

#### `nextEnumValue(attribute, currentValue)`

```js
nextEnumValue: function(attribute, currentValue) {
  // attribute: "status" | "profileType" | "contactQuality" | "contactQuality2"
  // currentValue: string (valor atual do enum)
  // retorna: próxima string no OPTIONS array correspondente (wrap: último → primeiro)
  // para contactQuality2: null é tratado como no_contact inicial
  var list = attribute === "status"      ? STATUS_OPTIONS  :
             attribute === "profileType" ? PROFILE_OPTIONS :
             CONTACT_OPTIONS; // contactQuality e contactQuality2
  var idx = list.indexOf(currentValue);
  return list[(idx + 1) % list.length];
}
```

Usada em cada chip click dentro de `OrgChart.js` para ciclar o valor.

#### API Helpers

```js
patchAttribute: function(id, attribute, value) {
  // Body enviado: { attribute: string, value: string }
  return request("PATCH", "/people/" + id + "/attribute", { attribute, value });
}
```

Todos os API helpers seguem o padrão `request(method, url, body?)` definido em models.js.

### ui5.yaml

```yaml
specVersion: "3.0"
metadata:
  name: com.sap.powermap
type: application
framework:
  name: OpenUI5
  version: "1.120.0"
  libraries:
    - name: sap.m
    - name: sap.f
    - name: sap.ui.layout
    - name: sap.ui.core
    - name: themelib_sap_horizon
```

---

## BTP — Configuração (Fase 2)

> Não implementado em V0.4. Referência de design para quando o deploy BTP for executado.

### VCAP_SERVICES (PostgreSQL produção)

```js
function getDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  let vcap;
  try {
    vcap = JSON.parse(process.env.VCAP_SERVICES || '{}');
  } catch (e) {
    throw new Error('VCAP_SERVICES está definido mas contém JSON inválido — verificar service binding no BTP');
  }
  const pg = vcap['postgresql-db']?.[0]?.credentials;
  if (!pg) throw new Error('PostgreSQL service not bound');
  return `postgresql://${pg.username}:${pg.password}@${pg.hostname}:${pg.port}/${pg.dbname}?sslmode=require`;
}
```

### Estratégia de Migration SQLite → PostgreSQL

Prisma não suporta troca de provider at runtime. Caminho para produção:
1. Manter dois schema files: `schema.prisma` (sqlite, dev) e `schema.pg.prisma` (postgresql, prod)
2. No CF build process: copiar `schema.pg.prisma` → `schema.prisma` antes do `prisma migrate deploy`
3. Dev data SQLite **não é portável** — banco de produção começa vazio
4. `prisma migrate deploy` (não `dev`) é o comando para produção

### manifest.yml (BTP CF)

```yaml
# TEMPLATE — adicionar service binding powermap-postgres antes de deploy
applications:
  - name: powermap
    memory: 256M
    buildpacks: [nodejs_buildpack]
    command: node backend/src/index.js
    env:
      NODE_ENV: production
    services: [powermap-postgres]
```

### Decisão Arquitetural Pendente (Bloqueante para Deploy)

Dois modelos são incompatíveis — **escolher um antes de qualquer trabalho de deploy**:

| Opção | Descrição |
|-------|-----------|
| **Express-serves-all** (atual) | Express serve `dist/` + API na mesma aplicação CF. Mais simples. Não é o padrão SAP. |
| **HTML5 App Repo** | Assets servidos via SAP managed CDN; API é microservice separado com CORS explícito; requer `xs-app.json`, split de CF manifests, nova estratégia de routing |

---

## Status das Fases

### ✅ MVP V0.4 — Implementado

- [x] Scaffold backend (Express + Prisma + SQLite local)
- [x] API CRUD completa (maps + people + position + attribute)
- [x] SAPUI5 app: manifest, Component, routing Home/Map
- [x] OrgChart.js custom control — forest layout + SVG Bézier + FLIP
- [x] PersonCard CSS (Fiori colors, initials avatar, symbol-only chips)
- [x] Legenda fixa no canvas (STATUS/PERFIL/CONTATO)
- [x] Auto-fit ao abrir mapa (scale-to-fit, cap 1.0, mín 0.2)
- [x] Zoom controls (+/-/reset)
- [x] Sidebar de edição inline (click no card)
- [x] Busca/filtro de pessoas na toolbar
- [x] Two-pass SVG rendering (arestas com altura real dos cards)
- [x] QA Playwright (qa-mvp.js)

### ~ Implementado na UI, incompleto no backend

- [~] **PersonDialog com notes** — campo `notes` existe no Dialog e agora tem coluna no Prisma (V0.4.1); confirmar que PersonDialog salva/carrega o campo via API
- [~] **Export PNG** — funciona em dev local; CSP do BTP bloqueará o CDN do html2canvas em produção — resolver bundling antes do deploy (ver Fase 2)

### 🔲 Fase 2 — Pendente

**Dependências obrigatórias ANTES de acumular dados de produção:**
- [ ] **ownerId → NOT NULL** — `ownerId String?` já existe (adicionado V0.4.1); Fase 2 torna obrigatório após XSUAA configurado
- [ ] **XSUAA / SSO** — login com conta SAP corporativa; definir mapeamento auth-token → ownerId (ver [BTP Config](#btp--configuração-fase-2))

**Dependências obrigatórias ANTES do deploy BTP:**
- [ ] **Prisma provider switch** — SQLite → PostgreSQL: dois schema files + CF build substitution (ver [BTP Config](#btp--configuração-fase-2))
- [ ] **base64 photoUrl → uploads/** — photos como arquivos estáticos em `backend/uploads/` referenciados por URL
- [ ] **html2canvas local bundle** — mover de CDN para npm dep no build UI5; resolve CSP do BTP
- [ ] **Decisão arquitetural** — Express-serves-all vs HTML5 App Repo (bloqueante — ver [BTP Config](#btp--configuração-fase-2))

**Features pendentes:**
- [ ] **Compartilhamento de mapa** — múltiplos usuários editando o mesmo mapa

---

## Compilar o Fork Customizado (claude-monitor-pro)

> Esta seção é para o projeto paralelo da extensão VS Code, não para o PowerMap.

```bash
cd ~/.vscode/extensions/undefined_publisher.claude-monitor-pro-1.0.0
npm install       # só na primeira vez
npm run compile   # ou: npx tsc -p tsconfig.json
# Reload VS Code: Ctrl+Shift+P > "Developer: Reload Window"
```
