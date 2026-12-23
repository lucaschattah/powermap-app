# Prompt Inicial — PowerMap Bootstrap (SAPUI5)

> Colar diretamente no Claude Code para criar o scaffold completo do projeto.

---

```
CONTEXTO
═══════════════════════════════════════════════════════
Vamos criar do zero um projeto chamado PowerMap — uma web app de
mapeamento de poder corporativo para times de vendas SAP.

Visual: SAP Fiori completo usando SAPUI5 (OpenUI5 via @ui5/cli).

Leia o CLAUDE.md deste projeto antes de escrever qualquer código.
Ele contém toda a arquitetura, data model, estrutura de arquivos,
XML views, CSS do PersonCard e convenções de código.

Stack:
  Frontend : SAPUI5 (OpenUI5 1.120) + @ui5/cli + CSS custom
  Backend  : Node.js + Express + Prisma
  Banco    : PostgreSQL (BTP service binding via VCAP_SERVICES)
  Deploy   : Cloud Foundry — SAP BTP

TAREFA
═══════════════════════════════════════════════════════
Crie o scaffold completo do projeto seguindo exatamente a estrutura
definida no CLAUDE.md. Implemente o conteúdo real em cada arquivo —
não crie stubs vazios.

Ordem de implementação:

1. ROOT
   - package.json (scripts: dev, build, start; sem workspaces — tudo na raiz)
   - ui5.yaml (OpenUI5 1.120, libs: sap.m, sap.f, sap.ui.layout, sap.ui.core,
                themelib_sap_horizon)
   - manifest.yml (CF deploy — serve webapp/dist via Express)
   - .env.example
   - .gitignore

2. BACKEND (pasta backend/)
   - backend/package.json (express, @prisma/client, cors, dotenv)
   - backend/prisma/schema.prisma (schema completo conforme CLAUDE.md)
   - backend/src/lib/db.js (Prisma singleton + VCAP_SERVICES parser)
   - backend/src/index.js (Express: cors, json, serve webapp/dist, rotas API)
   - backend/src/routes/maps.js (GET /api/maps, POST, GET /:id, PUT /:id, DELETE /:id)
   - backend/src/routes/people.js (POST /api/maps/:mapId/people, PUT /:id,
                                   PATCH /:id/attribute, DELETE /:id)
   - backend/src/middleware/errorHandler.js

3. WEBAPP (pasta webapp/)
   - webapp/index.html (bootstrap SAPUI5 a partir do OpenUI5 CDN ou ui5-tooling)
   - webapp/Component.js (sap.ui.core.UIComponent, init com models + router)
   - webapp/manifest.json (namespace com.sap.powermap, routing Home/Map,
                           dependências libs, i18n model)
   - webapp/i18n/i18n.properties (textos em PT-BR: appTitle, addPerson,
                                  newMap, save, cancel, etc.)
   - webapp/css/style.css (CSS COMPLETO do PersonCard conforme CLAUDE.md —
                           .person-card, .person-card__header, .attr-btn,
                           status colors, hover overlay, SVG lines)
   - webapp/model/models.js (factory JSONModel + funções para cada rota da API:
                              fetchMaps, createMap, fetchMap, createPerson,
                              updatePerson, patchAttribute, deletePerson)
   - webapp/controller/BaseController.js (getRouter, getModel, nav helpers)
   - webapp/controller/Home.controller.js (onInit: fetchMaps → mapListModel;
                                           onOpenNewMapDialog, onCreateMap,
                                           onPressMapCard → navTo "mapView")
   - webapp/controller/Map.controller.js (onInit: fetchMap → mapModel;
                                          onAfterRendering: instancia OrgChart;
                                          onAddPerson, onEditPerson, onSavePerson,
                                          onRemovePerson, onAttributeChange)
   - webapp/view/App.view.xml (sap.m.App com NavContainer, target Home)
   - webapp/view/Home.view.xml (sap.m.Page + Toolbar com "Novo Mapa";
                                 sap.f.GridList com sap.f.Card para cada mapa)
   - webapp/view/Map.view.xml (sap.m.Page com back button + título do mapa;
                                sap.ui.core.HTML id="orgChartContainer")
   - webapp/fragment/NewMapDialog.fragment.xml (Dialog: nome + empresa + descrição)
   - webapp/fragment/PersonDialog.fragment.xml (Dialog COMPLETO conforme CLAUDE.md:
                                                todos os campos + 3 SegmentedButton)
   - webapp/control/OrgChart.js (Custom Control COMPLETO — ver spec abaixo)

SPEC DO ORGCHART.JS
═══════════════════════════════════════════════════════
O OrgChart.js é o coração do app. Implemente completo:

metadata:
  properties: { people: { type: "object[]", defaultValue: [] } }
  events: nodeClick, addChild, addParent, removeNode, attributeChange

_buildTree(people):
  - Cria mapa id → person
  - Encontra raiz (parentId === null)
  - Retorna árvore com children[] recursivo

_calculateLayout(tree):
  - Layout top-down por nível (BFS)
  - Cada nível tem espaçamento vertical fixo (LEVEL_HEIGHT = 220px)
  - Nós no mesmo nível espaçados horizontalmente (NODE_WIDTH = 260px + gap 40px)
  - Centraliza cada nível em relação ao pai
  - Retorna Map<id, {x, y}>

_renderCanvas(tree, positions):
  - Cria SVG overlay (posição absoluta, pointer-events: none)
  - Para cada nó com pai: desenha linha SVG do centro-bottom do pai
    ao centro-top do filho
  - Para cada nó: cria div.person-card com posição absoluta (x, y)

_renderCard(person, pos):
  Retorna HTML string do card:
  ```html
  <div class="person-card" data-id="{id}" style="left:{x}px;top:{y}px">
    <div class="person-card__actions">
      <button class="action-btn add-parent" title="Adicionar acima">↑</button>
      <button class="action-btn add-child"  title="Adicionar abaixo">+</button>
      <button class="action-btn remove"     title="Remover">×</button>
    </div>
    <div class="person-card__header">
      <img class="person-card__photo" src="{photoUrl || placeholder}" />
      <div class="person-card__info">
        <div class="person-card__name">{name}</div>
        <div class="person-card__role">{role}</div>
        <div class="person-card__company">{company}</div>
      </div>
    </div>
    <div class="person-card__contacts">
      <div class="person-card__contact-row">✉ {email}</div>
      <div class="person-card__contact-row">in {linkedinUrl}</div>
    </div>
    <div class="person-card__attribute-bar">
      <button class="attr-btn attr-status attr-status-{status}"
              data-attr="status" data-val="{status}">{STATUS_ICONS[status]}</button>
      <button class="attr-btn attr-profile"
              data-attr="profileType" data-val="{profileType}">{PROFILE_ICONS[profileType]}</button>
      <button class="attr-btn attr-contact"
              data-attr="contactQuality" data-val="{contactQuality}">{CONTACT_ICONS[contactQuality]}</button>
    </div>
  </div>
  ```

_attachEvents(domRef):
  - Delegar clicks no domRef para:
    - .person-card (não em botões) → fireEvent "nodeClick" com personId
    - .add-child  → fireEvent "addChild"  com parentId
    - .add-parent → fireEvent "addParent" com childId
    - .remove     → fireEvent "removeNode" com personId
    - .attr-btn   → cicla para próximo valor do enum, fireEvent "attributeChange"
                    com personId, attribute, newValue
  - Usar stopPropagation nos botões para não propagar ao card

ARQUIVOS RELEVANTES
═══════════════════════════════════════════════════════
- CLAUDE.md — fonte da verdade: schema Prisma, manifest.json, API routes,
  enums, ícones, CSS completo, convenções de código
  Leia primeiro, antes de qualquer arquivo.

NOTAS DE IMPLEMENTAÇÃO
═══════════════════════════════════════════════════════
- O Map.controller.js deve instanciar OrgChart no onAfterRendering:
    const canvas = document.getElementById("powermap-canvas");
    this._orgChart = new OrgChart();
    this._orgChart.attachNodeClick(this.onEditPerson, this);
    this._orgChart.attachAddChild(this.onAddChild, this);
    this._orgChart.attachAddParent(this.onAddParent, this);
    this._orgChart.attachRemoveNode(this.onRemovePerson, this);
    this._orgChart.attachAttributeChange(this.onAttributeChange, this);
    this._orgChart.setParent(sap.ui.getCore());
    this._orgChart.placeAt("powermap-canvas");
    this._orgChart.setPeople(people);

- Após PATCH /api/people/:id/attribute, atualizar o DOM diretamente
  (trocar classe CSS + texto do botão) SEM re-renderizar o mapa inteiro

- O Express backend deve:
    app.use(express.static(path.join(__dirname, '../../webapp/dist')))
    /* rotas API */
    app.get('*', (req, res) => res.sendFile(path.join(..., 'index.html')))

- Conexão PostgreSQL: VCAP_SERVICES em produção, DATABASE_URL local (conforme db.js)
- IDs: uuid() via Prisma — nunca autoincrement
- Namespace SAPUI5: com.sap.powermap

CONSTRAINTS
═══════════════════════════════════════════════════════
- Não usar React, Vue ou qualquer framework JS além do SAPUI5/OpenUI5
- Não usar styled-components — CSS puro em webapp/css/style.css
- Não usar sap.suite (NetworkGraph) — usar OrgChart.js custom control
- Não implementar auth neste sprint (MVP sem XSUAA)
- Não implementar upload de foto — campo URL de texto
- Schema Prisma deve ser idêntico ao CLAUDE.md
- Respostas API sempre { data: T } ou { error: string }

CRITÉRIO DE ACEITE
═══════════════════════════════════════════════════════
- `npm run dev` sobe o Express (porta 3001) + ui5 serve (porta 8080) sem erros
- Acessando localhost:8080 aparece a Home Page com grid SAP Fiori e botão "Novo Mapa"
- Criar um mapa e clicar nele navega para a MapPage com canvas vazio e
  mensagem central para adicionar a primeira pessoa
- Adicionar pessoa (botão no canvas vazio ou overlay do card) abre PersonDialog
  com todos os campos e 3 SegmentedButton
- Salvar exibe o PersonCard no canvas com visual do screenshot (borda azul, foto,
  atributos no rodapé com ícones coloridos)
- Adicionar filho/pai a partir do overlay do card funciona e re-renderiza o mapa
- Clicar no ícone de atributo cicla pelo enum e persiste no banco via PATCH
- `npx prisma migrate dev --schema=backend/prisma/schema.prisma` roda sem erros
```
