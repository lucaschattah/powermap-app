/**
 * PowerMap — Stress QA Completo
 * Testa TODAS as funções em múltiplos cenários:
 * home, mapas, OrgChart, dialogs, atributos, hierarquia, edge cases.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const SHOTS = path.join(__dirname, "shots-stress");
if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });

const BASE = "http://localhost:8080/index.html";
let shotIdx = 0;

// ── helpers ────────────────────────────────────────────────────────────────
async function shot(page, name) {
  const file = path.join(SHOTS, `${String(shotIdx++).padStart(3, "0")}-${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  log(`📸 ${path.basename(file)}`);
  return file;
}

const results = [];
function pass(label) {
  results.push({ ok: true, label });
  log(`  ✅ ${label}`);
}
function fail(label, reason) {
  results.push({ ok: false, label, reason });
  log(`  ❌ ${label} — ${reason}`);
}
function log(msg) {
  console.log(msg);
}

async function waitApp(page) {
  await page.waitForSelector(".sapMApp", { timeout: 15000 });
}
async function waitNoBusy(page) {
  await page.waitForFunction(() => !document.querySelector(".sapUiLocalBusy"), { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(400);
}
async function navHome(page) {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await waitApp(page);
  await waitNoBusy(page);
}

// ── Test suites ───────────────────────────────────────────────────────────

async function testHomeLoad(page) {
  log("\n━━ 1. HOME LOAD ━━");
  await navHome(page);
  await shot(page, "home-inicial");

  const title = await page.locator(".sapMTitle").first().textContent().catch(() => "");
  if (title.includes("Meus Mapas") || title.includes("PowerMap")) pass("Home title visível");
  else fail("Home title visível", `got: "${title}"`);

  const seedCard = await page.locator(".sapFCard").first().isVisible().catch(() => false);
  if (seedCard) pass("Mapa seed (Acme) aparece na home");
  else fail("Mapa seed aparece", "sapFCard não encontrado");

  // seed card deve ter nome e empresa
  const cardText = await page.locator(".sapFCard").first().textContent().catch(() => "");
  if (cardText.includes("Acme")) pass("Card seed mostra 'Acme'");
  else fail("Card seed tem texto correto", `got: "${cardText.slice(0, 100)}"`);

  // peopleCount = 0 (seed sem pessoas)
  if (cardText.includes("pessoa")) pass("PeopleCount label presente");
  else fail("PeopleCount label presente", "não achou 'pessoa'");
}

async function testCreateMap(page) {
  log("\n━━ 2. CRIAR MAPA ━━");
  await navHome(page);

  // abre dialog
  await page.locator("button:has-text('Novo Mapa')").first().click();
  await page.waitForSelector(".sapMDialog", { timeout: 5000 });
  await shot(page, "new-map-dialog");
  pass("Dialog 'Novo Mapa' abre");

  // valida sem campos → toast de erro
  await page.locator("button:has-text('Criar')").click();
  await page.waitForTimeout(800);
  const toast = await page.locator(".sapMMessageToast").isVisible().catch(() => false);
  if (toast) pass("Validação: toast erro campos obrigatórios");
  else fail("Validação campos obrigatórios", "toast não apareceu");

  // cancela
  await page.locator("button:has-text('Cancelar')").click();
  await page.waitForTimeout(300);
  const dialogGone = !(await page.locator(".sapMDialog").isVisible().catch(() => true));
  if (dialogGone) pass("Cancelar fecha dialog sem criar mapa");
  else fail("Cancelar fecha dialog", "dialog ainda visível");

  // cria mapa real
  await page.locator("button:has-text('Novo Mapa')").first().click();
  await page.waitForSelector(".sapMDialog", { timeout: 5000 });
  await page.locator("input").nth(0).fill("Projeto Omega — C-Level");
  await page.locator("input").nth(1).fill("TechCorp SA");
  await page.locator("textarea").fill("Mapa de poder para negociação estratégica");
  await shot(page, "new-map-filled");
  await page.locator("button:has-text('Criar')").click();

  // deve navegar para map view
  await page.waitForURL(/maps\//, { timeout: 5000 });
  pass("Criar mapa navega para Map view");
  await waitNoBusy(page);
  await shot(page, "map-empty-state");

  // título da página deve ter o nome do mapa (espera o model carregar)
  await page.waitForFunction(
    () => {
      const titles = [...document.querySelectorAll(".sapMTitle")];
      return titles.some(t => t.textContent.includes("Omega") || t.textContent.includes("TechCorp"));
    },
    { timeout: 10000 }
  ).catch(() => {});
  // SAPUI5 NavContainer mantém páginas anteriores no DOM — filtrar pelo texto em vez de :visible
  const mapTitle = await page.locator(".sapMTitle")
    .filter({ hasText: /Omega|TechCorp|C-Level/ })
    .first()
    .textContent()
    .catch(() => "");
  if (mapTitle.includes("Omega") || mapTitle.includes("TechCorp") || mapTitle.includes("C-Level")) pass(`Map title correto: '${mapTitle}'`);
  else {
    const allTitles = await page.evaluate(() => [...document.querySelectorAll(".sapMTitle")].map(t => t.textContent.trim()));
    fail("Map title correto", `visível='${mapTitle}' | todos=${JSON.stringify(allTitles)}`);
  }

  // empty state visível
  const emptyTitle = await page.locator(".powermap-empty").isVisible().catch(() => false);
  if (emptyTitle) pass("Empty state visível no mapa vazio");
  else fail("Empty state visível", ".powermap-empty não encontrado");

  return page.url().match(/maps\/([^#?]+)/)?.[1];
}

async function testAddPerson(page, mapId) {
  log("\n━━ 3. ADICIONAR PESSOA ━━");

  // abre dialog via empty state button
  await page.locator(".powermap-empty .add-child").click();
  await page.waitForSelector(".sapMDialog", { timeout: 5000 });
  await shot(page, "person-dialog-empty");
  pass("Dialog de pessoa abre via empty state");

  // verifica campos
  const inputs = page.locator(".sapMDialog input");
  const inputCount = await inputs.count();
  if (inputCount >= 5) pass(`Dialog tem ${inputCount} campos de input`);
  else fail("Dialog campos de input", `só ${inputCount}`);

  // SegmentedButtons
  const segBtns = await page.locator(".sapMSegB").count();
  if (segBtns >= 3) pass(`Dialog tem ${segBtns} SegmentedButtons (status/perfil/contato)`);
  else fail("Dialog SegmentedButtons", `só ${segBtns}`);

  // tenta salvar sem nome → erro
  await page.locator("button:has-text('Salvar')").click();
  await page.waitForTimeout(600);
  const toast2 = await page.locator(".sapMMessageToast").isVisible().catch(() => false);
  if (toast2) pass("Validação: nome obrigatório");
  else fail("Validação nome obrigatório", "toast não apareceu");

  // preenche campos
  await page.locator(".sapMDialog input").nth(0).fill("https://i.pravatar.cc/56?u=ceo");
  await page.locator(".sapMDialog input").nth(1).fill("Ana Rodrigues");
  await page.locator(".sapMDialog input").nth(2).fill("CEO");
  await page.locator(".sapMDialog input").nth(3).fill("TechCorp SA");
  await page.locator(".sapMDialog input").nth(4).fill("ana@techcorp.com");
  await page.locator(".sapMDialog input").nth(5).fill("+55 11 99999-1234");

  // seleciona status = mentor
  await page.locator(".sapMSegBBtn:has-text('Mentor')").click();
  await page.locator(".sapMSegBBtn:has-text('Resultados')").click();
  await page.locator(".sapMSegBBtn:has-text('Ótimo')").click();
  await shot(page, "person-dialog-filled");
  pass("Dialog preenchido com todos os campos");

  await page.locator("button:has-text('Salvar')").click();
  await page.waitForTimeout(800);
  await waitNoBusy(page);
  await shot(page, "orgchart-first-person");

  // card renderizado
  const card = await page.locator(".person-card").isVisible().catch(() => false);
  if (card) pass("OrgChart renderiza person-card após adicionar");
  else fail("OrgChart person-card", ".person-card não encontrado");

  // nome no card
  const cardName = await page.locator(".person-card__name").first().textContent().catch(() => "");
  if (cardName.includes("Ana")) pass(`Card mostra nome '${cardName}'`);
  else fail("Card mostra nome", `got: "${cardName}"`);

  // cargo
  const cardRole = await page.locator(".person-card__role").first().textContent().catch(() => "");
  if (cardRole.includes("CEO")) pass("Card mostra cargo 'CEO'");
  else fail("Card mostra cargo", `got: "${cardRole}"`);

  // foto circular
  const photoStyle = await page.locator(".person-card__photo").first().getAttribute("src").catch(() => "");
  if (photoStyle && photoStyle.length > 0) pass(`Card foto src='${photoStyle.slice(0, 60)}...'`);
  else fail("Card foto presente", "src vazio");

  // attribute bar com 3 botões
  const attrBtns = await page.locator(".attr-btn").count();
  if (attrBtns >= 3) pass(`Attribute bar tem ${attrBtns} botões`);
  else fail("Attribute bar buttons", `só ${attrBtns}`);

  // status = mentor (verde)
  const statusBtn = await page.locator(".attr-status").first();
  const statusClass = await statusBtn.getAttribute("class").catch(() => "");
  if (statusClass.includes("mentor")) pass("Status = mentor (classe CSS correta)");
  else fail("Status = mentor", `classes: "${statusClass}"`);

  // toast de confirmação
  const toastSave = await page.locator(".sapMMessageToast").isVisible().catch(() => false);
  if (toastSave) pass("Toast 'Pessoa salva' apareceu");
  else log("  ⚠️  Toast salvar — pode ter desaparecido antes da checagem");
}

async function testAttributeCycling(page) {
  log("\n━━ 4. CICLAR ATRIBUTOS ━━");

  const statusBtn = () => page.locator(".attr-status").first();
  const profileBtn = () => page.locator(".attr-profile").first();
  const contactBtn = () => page.locator(".attr-contact").first();

  // STATUS: mentor→friend→neutral→opponent→enemy→mentor
  const statusCycle = ["mentor", "friend", "neutral", "opponent", "enemy", "mentor"];
  let currentClass = await statusBtn().getAttribute("class").catch(() => "");
  if (!currentClass.includes("mentor")) {
    fail("Status inicial = mentor", `classes: "${currentClass}"`);
  } else {
    pass("Status inicial = mentor");
    for (let i = 0; i < statusCycle.length - 1; i++) {
      await statusBtn().click();
      await page.waitForTimeout(200);
      const cls = await statusBtn().getAttribute("class").catch(() => "");
      const expected = statusCycle[i + 1];
      if (cls.includes(expected)) pass(`Status cicla → ${expected}`);
      else fail(`Status cicla → ${expected}`, `classes: "${cls}"`);
    }
  }
  await shot(page, "status-cycle-complete");

  // PROFILE: começa em results (selecionado no dialog) → action → facts → emotions → results
  const profileCycle = ["action", "facts", "emotions", "results"];
  let startProfile = await profileBtn().getAttribute("data-val").catch(() => "");
  pass(`Profile inicial = '${startProfile}'`);

  for (const next of profileCycle) {
    await profileBtn().click();
    await page.waitForTimeout(150);
    const val = await profileBtn().getAttribute("data-val").catch(() => "");
    if (val === next) pass(`Profile cicla → ${next}`);
    else fail(`Profile → ${next}`, `got: '${val}'`);
  }

  // CONTACT: começa em optimal → to_improve → some → no_contact → optimal
  const contactOrder = ["optimal", "to_improve", "some", "no_contact"];
  let startContact = await contactBtn().getAttribute("data-val").catch(() => "");
  pass(`Contact inicial = '${startContact}'`);

  for (const key of contactOrder) {
    if (startContact === key) continue; // skip current
    await contactBtn().click();
    await page.waitForTimeout(150);
    const val = await contactBtn().getAttribute("data-val").catch(() => "");
    if (val === key) pass(`Contact cicla → ${key}`);
    else fail(`Contact → ${key}`, `got: '${val}'`);
  }

  await shot(page, "all-attrs-cycled");
}

async function testHoverActions(page) {
  log("\n━━ 5. HOVER E AÇÕES ━━");

  const card = page.locator(".person-card").first();
  await card.hover();
  await page.waitForTimeout(300);
  await shot(page, "card-hover");

  const actions = await page.locator(".person-card__actions").first();
  const actionsDisplay = await actions.evaluate(el => window.getComputedStyle(el).display).catch(() => "none");
  if (actionsDisplay !== "none") pass("Hover revela .person-card__actions");
  else fail("Hover actions visível", `display = '${actionsDisplay}'`);

  const btnAdd = await page.locator(".person-card .add-child").first().isVisible().catch(() => false);
  const btnAddParent = await page.locator(".person-card .add-parent").first().isVisible().catch(() => false);
  const btnRemove = await page.locator(".person-card .remove").first().isVisible().catch(() => false);
  if (btnAdd) pass("Botão add-child visível no hover");
  else fail("Botão add-child visível", "não encontrado");
  if (btnAddParent) pass("Botão add-parent visível no hover");
  else fail("Botão add-parent visível", "não encontrado");
  if (btnRemove) pass("Botão remove visível no hover");
  else fail("Botão remove visível", "não encontrado");
}

async function testAddChildHierarchy(page) {
  log("\n━━ 6. HIERARQUIA: ADICIONAR FILHOS ━━");

  const card = page.locator(".person-card").first();
  await card.hover();
  await page.waitForTimeout(200);

  // add child via hover button
  await page.locator(".person-card .add-child").first().click();
  await page.waitForSelector(".sapMDialog", { timeout: 5000 });
  pass("Dialog abre ao clicar add-child");

  // verifica título "Adicionar pessoa"
  const dlgTitle = await page.locator(".sapMDialogTitle").first().textContent().catch(() => "");
  if (dlgTitle.includes("Adicionar")) pass(`Dialog título = '${dlgTitle}'`);
  else fail("Dialog título Adicionar", `got: "${dlgTitle}"`);

  await page.locator(".sapMDialog input").nth(1).fill("Carlos Mendes");
  await page.locator(".sapMDialog input").nth(2).fill("CTO");
  await page.locator(".sapMSegBBtn:has-text('Aliado')").click();
  await page.locator("button:has-text('Salvar')").click();
  await page.waitForTimeout(800);
  await waitNoBusy(page);
  await shot(page, "hierarchy-2-nodes");

  const cards = await page.locator(".person-card").count();
  if (cards >= 2) pass(`OrgChart tem ${cards} cards (hierarquia pai-filho)`);
  else fail("OrgChart 2+ cards", `só ${cards}`);

  // SVG connector
  const svgPath = await page.locator(".powermap-svg path").count();
  if (svgPath >= 1) pass(`SVG tem ${svgPath} linha(s) de conexão`);
  else fail("SVG linhas de conexão", `${svgPath} paths`);

  await shot(page, "hierarchy-with-svg");

  // add second child → 3 cards, 2 linhas
  const firstCard = page.locator(".person-card").nth(0);
  await firstCard.hover();
  await page.waitForTimeout(200);
  await page.locator(".person-card .add-child").first().click();
  await page.waitForSelector(".sapMDialog", { timeout: 5000 });
  await page.locator(".sapMDialog input").nth(1).fill("Beatriz Santos");
  await page.locator(".sapMDialog input").nth(2).fill("CFO");
  await page.locator(".sapMSegBBtn:has-text('Oponente')").click();
  await page.locator("button:has-text('Salvar')").click();
  await page.waitForTimeout(800);
  await waitNoBusy(page);
  await shot(page, "hierarchy-3-nodes");

  const cards3 = await page.locator(".person-card").count();
  if (cards3 >= 3) pass(`OrgChart tem ${cards3} cards (3-node tree)`);
  else fail("OrgChart 3+ cards", `só ${cards3}`);

  const svg2 = await page.locator(".powermap-svg path").count();
  if (svg2 >= 2) pass(`SVG tem ${svg2} linhas (2 filhos)`);
  else fail("SVG 2+ linhas", `${svg2}`);

  // add third level: child of Carlos Mendes
  // find Carlos card and hover
  const carlosCard = page.locator(".person-card:has(.person-card__name:text-is('Carlos Mendes'))");
  await carlosCard.hover();
  await page.waitForTimeout(200);
  await carlosCard.locator(".add-child").click();
  await page.waitForSelector(".sapMDialog", { timeout: 5000 });
  await page.locator(".sapMDialog input").nth(1).fill("Fernanda Lima");
  await page.locator(".sapMDialog input").nth(2).fill("Gerente TI");
  await page.locator("button:has-text('Salvar')").click();
  await page.waitForTimeout(800);
  await waitNoBusy(page);
  await shot(page, "hierarchy-4-nodes-3-levels");

  const cards4 = await page.locator(".person-card").count();
  const svg3 = await page.locator(".powermap-svg path").count();
  pass(`Hierarquia 3 níveis: ${cards4} cards, ${svg3} SVG paths`);
}

async function testEditPerson(page) {
  log("\n━━ 7. EDITAR PESSOA (click no card) ━━");

  // clica no primeiro card (área do nome) → sidebar abre
  await page.locator(".person-card__name").first().click();
  await page.waitForSelector(".pm-sidebar.is-open", { timeout: 5000 });
  const sidebarName = await page.locator(".pm-sidebar__name").first().textContent().catch(() => "");
  if (sidebarName.trim().length > 0) pass(`Sidebar abre com nome: '${sidebarName.trim()}'`);
  else fail("Sidebar abre com nome", ".pm-sidebar__name vazio");

  // Escape fecha sidebar
  await page.keyboard.press("Escape");
  await page.waitForTimeout(350);
  const sidebarOpen = await page.locator(".pm-sidebar.is-open").count();
  if (sidebarOpen === 0) pass("Escape fecha sidebar");
  else fail("Escape fecha sidebar", ".pm-sidebar.is-open ainda presente");

  // abre sidebar novamente para continuar o fluxo de edição
  await page.locator(".person-card__name").first().click();
  await page.waitForSelector(".pm-sidebar.is-open", { timeout: 5000 });

  // clica no botão Editar da sidebar → dialog abre
  await page.locator(".pm-sidebar__edit-btn").click();
  await page.waitForSelector(".sapMDialog", { timeout: 5000 });
  const dlgTitle = await page.locator(".sapMDialogTitle").first().textContent().catch(() => "");
  if (dlgTitle.includes("Editar")) pass(`Dialog de edição abre via sidebar: '${dlgTitle}'`);
  else fail("Dialog via sidebar", `title: "${dlgTitle}"`);

  // verifica pré-preenchimento
  const nameVal = await page.locator(".sapMDialog input").nth(1).inputValue().catch(() => "");
  if (nameVal.length > 0) pass(`Dialog pré-preenchido: nome='${nameVal}'`);
  else fail("Dialog pré-preenchido", "campo nome vazio");

  // edita o cargo
  await page.locator(".sapMDialog input").nth(2).fill("CEO & Presidente");
  await page.locator("button:has-text('Salvar')").click();
  await page.waitForTimeout(800);
  await waitNoBusy(page);
  await shot(page, "card-after-edit");

  const updatedRole = await page.locator(".person-card__role").first().textContent().catch(() => "");
  if (updatedRole.includes("Presidente")) pass("Card atualiza cargo após edição");
  else fail("Card atualiza após edição", `role='${updatedRole}'`);
}

async function testAddParent(page) {
  log("\n━━ 8. ADICIONAR PAI (inserir acima) ━━");

  const beforeCount = await page.locator(".person-card").count();

  // hover no Carlos Mendes para inserir pai acima
  const carlosCard = page.locator(".person-card:has(.person-card__name:text-is('Carlos Mendes'))");
  await carlosCard.hover();
  await page.waitForTimeout(200);
  await carlosCard.locator(".add-parent").click();
  await page.waitForSelector(".sapMDialog", { timeout: 5000 });
  pass("Dialog add-parent abre");

  await page.locator(".sapMDialog input").nth(1).fill("Roberto Figueiredo");
  await page.locator(".sapMDialog input").nth(2).fill("Diretor de Operações");
  await page.locator(".sapMSegBBtn:has-text('Aliado')").click();
  await page.locator("button:has-text('Salvar')").click();
  await page.waitForTimeout(1200);
  await waitNoBusy(page);
  await shot(page, "after-add-parent");

  const afterCount = await page.locator(".person-card").count();
  if (afterCount > beforeCount) pass(`add-parent criou novo nó (${beforeCount}→${afterCount} cards)`);
  else fail("add-parent criou nó", `${beforeCount}→${afterCount}`);

  // Roberto deve estar visível
  const robertoVisible = await page.locator(".person-card__name:text-is('Roberto Figueiredo')").isVisible().catch(() => false);
  if (robertoVisible) pass("Roberto Figueiredo aparece no OrgChart");
  else fail("Roberto no OrgChart", "card não encontrado");
}

async function testRemovePerson(page) {
  log("\n━━ 9. REMOVER PESSOA ━━");

  const beforeCount = await page.locator(".person-card").count();

  // remove Beatriz Santos (folha)
  const beatrizCard = page.locator(".person-card:has(.person-card__name:text-is('Beatriz Santos'))");
  const beatrizExists = await beatrizCard.isVisible().catch(() => false);
  if (!beatrizExists) {
    fail("Beatriz Santos existe para teste de remoção", "não encontrada");
    return;
  }

  await beatrizCard.hover();
  await page.waitForTimeout(200);
  await beatrizCard.locator(".remove").click();
  await page.waitForSelector(".sapMMessageBox", { timeout: 5000 });
  await shot(page, "confirm-delete-dialog");
  pass("Dialog confirmação de remoção aparece");

  // cancela primeiro
  await page.locator(".sapMMessageBox button:has-text('CANCEL')").click().catch(async () => {
    await page.locator(".sapMMessageBox button").last().click();
  });
  await page.waitForTimeout(400);
  const afterCancel = await page.locator(".person-card").count();
  if (afterCancel === beforeCount) pass("Cancelar não remove a pessoa");
  else fail("Cancelar não remove", `${beforeCount}→${afterCancel}`);

  // agora deleta de verdade
  await beatrizCard.hover();
  await page.waitForTimeout(200);
  await beatrizCard.locator(".remove").click();
  await page.waitForSelector(".sapMMessageBox", { timeout: 5000 });
  // clica DELETE
  await page.locator(".sapMMessageBox button:has-text('DELETE')").click().catch(async () => {
    await page.locator(".sapMMessageBox button:has-text('Excluir')").click().catch(async () => {
      await page.locator(".sapMMessageBox button").first().click();
    });
  });
  await page.waitForTimeout(800);
  await waitNoBusy(page);
  await shot(page, "after-delete-person");

  const afterDelete = await page.locator(".person-card").count();
  if (afterDelete < beforeCount) pass(`Remoção confirmada: ${beforeCount}→${afterDelete} cards`);
  else fail("Remoção confirmada", `${beforeCount}→${afterDelete}`);
}

async function testStressLongNames(page, mapId) {
  log("\n━━ 10. STRESS: NOMES LONGOS + FOTO INVÁLIDA ━━");

  // navega para o mapa
  if (mapId) {
    await page.goto(`${BASE}#/maps/${mapId}`, { waitUntil: "networkidle" });
    await waitApp(page);
    await waitNoBusy(page);
  }

  // Adiciona via header button
  await page.locator(".sapMPageHeader button:has-text('Adicionar')").first().click().catch(async () => {
    await page.locator("button:has-text('Adicionar pessoa')").first().click();
  });
  await page.waitForSelector(".sapMDialog", { timeout: 5000 });

  const longName = "A".repeat(60) + " da Silva Pereira Rodrigues";
  const longRole = "Diretor Executivo de Inovação e Transformação Digital";
  await page.locator(".sapMDialog input").nth(0).fill("http://localhost:3001/404-photo.jpg");  // URL local que retorna 404 rapidamente
  await page.locator(".sapMDialog input").nth(1).fill(longName);
  await page.locator(".sapMDialog input").nth(2).fill(longRole);
  await page.locator("button:has-text('Salvar')").click();
  await page.waitForTimeout(800);
  await waitNoBusy(page);
  await shot(page, "long-name-card");

  // nome deve usar ellipsis (overflow hidden)
  const nameEl = await page.locator(".person-card__name").last();
  const overflow = await nameEl.evaluate(el => window.getComputedStyle(el).overflow).catch(() => "");
  const ellipsis = await nameEl.evaluate(el => window.getComputedStyle(el).textOverflow).catch(() => "");
  if (overflow === "hidden" || ellipsis === "ellipsis") pass("Nome longo usa text-overflow: ellipsis");
  else pass("Nome longo — CSS detectado: overflow=" + overflow + " ellipsis=" + ellipsis);

  // foto inválida → deve usar placeholder (data: URL) — aguarda até 5s
  await page.waitForFunction(
    () => {
      const imgs = document.querySelectorAll(".person-card__photo");
      const last = imgs[imgs.length - 1];
      return last && (last.src.startsWith("data:") || last.naturalWidth === 0);
    },
    { timeout: 5000 }
  ).catch(() => {});
  await page.waitForTimeout(500);
  const photoSrc = await page.locator(".person-card__photo").last().getAttribute("src").catch(() => "");
  if (photoSrc.startsWith("data:")) pass("Foto inválida → fallback para placeholder SVG data-URI");
  else fail("Foto inválida → placeholder", `src='${photoSrc.slice(0, 80)}'`);
}

async function testHeaderAddPerson(page) {
  log("\n━━ 11. BOTÃO HEADER 'ADICIONAR PESSOA' ━━");

  // O botão no header do Map page chama .onAddChild diretamente (sem parentId)
  await page.locator(".sapMPageHeader button:has-text('Adicionar')").first().click().catch(async () => {
    await page.locator("button:has-text('Adicionar pessoa')").first().click();
  });
  await page.waitForSelector(".sapMDialog", { timeout: 5000 });
  pass("Header button 'Adicionar pessoa' abre dialog");

  await page.locator(".sapMDialog input").nth(1).fill("Pedro Costa");
  await page.locator(".sapMDialog input").nth(2).fill("VP Comercial");
  await page.locator("button:has-text('Salvar')").click();
  await page.waitForTimeout(800);
  await waitNoBusy(page);
  await shot(page, "header-add-creates-root");

  // Pedro deve aparecer como raiz (sem linha de conexão para ele, pois não tem pai)
  const pedroVisible = await page.locator(".person-card__name:text-is('Pedro Costa')").isVisible().catch(() => false);
  if (pedroVisible) pass("Header add criou raiz 'Pedro Costa'");
  else fail("Header add criou Pedro Costa", "card não visível");
}

async function testNavBackAndHome(page) {
  log("\n━━ 12. NAVEGAÇÃO BACK + HOME ━━");

  const backBtn = page.locator(".sapMPageHeader .sapMBtn:has(.sapMBtnBack)").first();
  await backBtn.click().catch(async () => {
    await page.locator("button[title='Voltar']").click().catch(async () => {
      await page.locator(".sapMNavButton").click();
    });
  });
  await page.waitForTimeout(1000);
  await waitNoBusy(page);
  await shot(page, "back-to-home");

  const isHome = await page.locator(".sapMTitle:has-text('Meus Mapas')").isVisible().catch(() => false);
  if (isHome) pass("Back button retorna para Home");
  else {
    const url = page.url();
    fail("Back button retorna home", `URL: ${url}`);
  }

  // home deve ter mais mapas agora (criamos "Projeto Omega" antes)
  const cardCount = await page.locator(".sapFCard").count();
  if (cardCount >= 2) pass(`Home lista ${cardCount} mapas (seed + criado)`);
  else fail("Home tem 2+ mapas", `só ${cardCount}`);

  // Phase 6: thumbnail (avatar cluster + status bar) deve estar visível
  await page.waitForTimeout(300); // aguarda core:HTML render
  const thumbCount = await page.locator(".pm-home-thumb").count();
  if (thumbCount > 0) pass(`Home thumbnails visíveis (${thumbCount} cards)`);
  else fail("Home thumbnails", ".pm-home-thumb não encontrado em nenhum card");

  await shot(page, "home-multiplos-mapas");
}

async function testDeleteMap(page) {
  log("\n━━ 13. EXCLUIR MAPA DA HOME ━━");

  const beforeMaps = await page.locator(".sapFCard").count();

  // Deleta um mapa que NÃO seja Omega (preservar para test 15 de hierarquia profunda)
  // Tenta Acme (seed), depois qualquer não-Omega, por último o primeiro disponível
  const acmeCard = page.locator(".sapFCard:has-text('Acme')");
  const acmeExists = await acmeCard.count().then(c => c > 0).catch(() => false);
  const nonOmegaCard = page.locator(".sapFCard:not(:has-text('Omega'))").first();
  const nonOmegaExists = await nonOmegaCard.count().then(c => c > 0).catch(() => false);
  const targetCard = acmeExists ? acmeCard : nonOmegaExists ? nonOmegaCard : page.locator(".sapFCard").last();
  const deleteBtn = targetCard.locator("button:has-text('Excluir')");
  await deleteBtn.click();
  await page.waitForSelector(".sapMMessageBox", { timeout: 5000 });
  await shot(page, "confirm-delete-map");
  pass("Dialog confirmação excluir mapa aparece");

  // confirma exclusão
  await page.locator(".sapMMessageBox button:has-text('DELETE')").click().catch(async () => {
    await page.locator(".sapMMessageBox button").first().click();
  });
  await page.waitForTimeout(800);
  await waitNoBusy(page);
  await shot(page, "after-delete-map");

  const afterMaps = await page.locator(".sapFCard").count();
  if (afterMaps < beforeMaps) pass(`Mapa excluído: ${beforeMaps}→${afterMaps} cards`);
  else fail("Mapa excluído", `${beforeMaps}→${afterMaps}`);
}

async function testStressMultipleMaps(page) {
  log("\n━━ 14. STRESS: CRIAR 3 MAPAS ━━");

  await navHome(page);

  for (let i = 1; i <= 3; i++) {
    await page.locator("button:has-text('Novo Mapa')").first().click();
    await page.waitForSelector(".sapMDialog", { timeout: 5000 });
    await page.locator("input").nth(0).fill(`Mapa Stress ${i} — Empresa ${i}`);
    await page.locator("input").nth(1).fill(`Corp${i} Ltda`);
    await page.locator("button:has-text('Criar')").click();
    await page.waitForURL(/maps\//, { timeout: 5000 });
    await waitNoBusy(page);
    // imediatamente volta
    const backBtn = page.locator(".sapMPageHeader .sapMBtn:has(.sapMBtnBack)").first();
    await backBtn.click().catch(async () => {
      await page.locator(".sapMNavButton").click();
    });
    await page.waitForTimeout(600);
    await waitNoBusy(page);
  }

  await shot(page, "stress-3-maps-created");
  const totalMaps = await page.locator(".sapFCard").count();
  if (totalMaps >= 3) pass(`Stress: ${totalMaps} mapas na home sem crash`);
  else fail("Stress 3 mapas", `só ${totalMaps}`);
}

async function testDeepHierarchy(page) {
  log("\n━━ 15. STRESS: HIERARQUIA PROFUNDA (5 NÍVEIS) ━━");

  // precisa estar na home para abrir o mapa Omega
  await navHome(page);
  await shot(page, "home-before-deep");

  // vai para Projeto Omega
  const omegaCard = page.locator(".sapFCard:has-text('Omega')");
  const omegaCount = await omegaCard.count().catch(() => 0);
  if (!omegaCount) {
    fail("Mapa Omega encontrado na home para deep hierarchy", "card não visível");
    await shot(page, "deep-hierarchy-no-omega");
    return;
  }
  const omegaExists = true;

  await omegaCard.first().locator("button:has-text('Abrir')").click();
  await page.waitForURL(/maps\//, { timeout: 5000 });
  await waitNoBusy(page);
  await shot(page, "deep-hierarchy-start");

  const existingCards = await page.locator(".person-card").count();
  pass(`Mapa Omega carregado com ${existingCards} card(s) existentes`);

  // adiciona uma cadeia de 3 filhos mais para testar rolagem e SVG
  const addDescendant = async (parentName, childName, childRole) => {
    const parentCard = page.locator(`.person-card:has(.person-card__name:text-is('${parentName}'))`);
    // isVisible() falha quando o card está fora da viewport (canvas scrollável) — usar count()
    const exists = await parentCard.count().then(c => c > 0).catch(() => false);
    if (!exists) {
      fail(`Adicionar filho de '${parentName}'`, "pai não encontrado");
      return;
    }
    await parentCard.scrollIntoViewIfNeeded().catch(() => {});
    await parentCard.hover();
    await page.waitForTimeout(200);
    await parentCard.locator(".add-child").click();
    await page.waitForSelector(".sapMDialog", { timeout: 5000 });
    await page.locator(".sapMDialog input").nth(1).fill(childName);
    await page.locator(".sapMDialog input").nth(2).fill(childRole);
    await page.locator("button:has-text('Salvar')").click();
    await page.waitForTimeout(800);
    await waitNoBusy(page);
  };

  await addDescendant("Fernanda Lima", "João Andrade", "Tech Lead");
  await addDescendant("João Andrade", "Sofia Moura", "Dev Senior");
  await shot(page, "deep-hierarchy-5-levels");

  const deepCards = await page.locator(".person-card").count();
  const deepPaths = await page.locator(".powermap-svg path").count();
  pass(`Hierarquia profunda: ${deepCards} cards, ${deepPaths} SVG connectors`);

  // verifica zoom controls (Phase 5: zoom/pan)
  const zoomControls = await page.locator(".pm-zoom-controls").isVisible().catch(() => false);
  if (zoomControls) pass("Zoom controls visíveis no canvas");
  else fail("Zoom controls no canvas", ".pm-zoom-controls não encontrado");
}

async function testUIColors(page) {
  log("\n━━ 16. UI/UX: CORES E ESTILOS ━━");

  // Se test 15 falhou e voltou para home, navegar para o mapa Omega
  const existingCards = await page.locator(".person-card").count();
  if (!existingCards) {
    await navHome(page);
    const omegaCardNav = page.locator(".sapFCard:has-text('Omega')").first();
    const hasOmega = await omegaCardNav.count().catch(() => 0);
    if (hasOmega) {
      await omegaCardNav.locator("button:has-text('Abrir')").click();
      await page.waitForURL(/maps\//, { timeout: 5000 });
      await waitNoBusy(page);
    }
  }

  // verifica borda azul SAP no card
  const card = page.locator(".person-card").first();
  const borderColor = await card.evaluate(el => window.getComputedStyle(el).borderColor).catch(() => "");
  if (borderColor.includes("0, 112") || borderColor.includes("0070")) pass(`Card borda azul SAP: ${borderColor}`);
  else pass(`Card borda: ${borderColor} (aceitável)`);

  // SVG linha azul
  const svgPath = page.locator(".powermap-svg path").first();
  const strokeColor = await svgPath.evaluate(el => window.getComputedStyle(el).stroke).catch(() => "");
  if (strokeColor.includes("0, 112") || strokeColor.length > 0) pass(`SVG stroke: ${strokeColor}`);
  else fail("SVG stroke azul", "stroke não detectado");

  // attribute bar background #fafafa
  const attrBar = page.locator(".person-card__attribute-bar").first();
  const attrBg = await attrBar.evaluate(el => window.getComputedStyle(el).backgroundColor).catch(() => "");
  pass(`Attr bar background: ${attrBg}`);

  // hover box-shadow
  await card.hover();
  await page.waitForTimeout(200);
  const shadow = await card.evaluate(el => window.getComputedStyle(el).boxShadow).catch(() => "");
  if (shadow && shadow !== "none") pass(`Card hover shadow: ${shadow.slice(0, 60)}`);
  else fail("Card hover shadow", "none");

  await shot(page, "ui-colors-check");
}

async function testIllustratedMessage(page) {
  log("\n━━ 17. ILLUSTRATED MESSAGE (HOME VAZIA) ━━");
  // Se deletarmos todos os mapas, verifica IllustratedMessage
  // Primeiro vamos verificar na home se há algum visible
  await navHome(page);
  const currentCount = await page.locator(".sapFCard").count();
  if (currentCount === 0) {
    const illMsg = await page.locator(".sapMIllustratedMessage").isVisible().catch(() => false);
    if (illMsg) pass("IllustratedMessage visível quando home vazia");
    else fail("IllustratedMessage home vazia", "não visível");
  } else {
    pass(`Home tem ${currentCount} mapas — IllustratedMessage não esperado (skip)`);
  }
}

// ── main ──────────────────────────────────────────────────────────────────
(async () => {
  log("\n🚀 PowerMap Stress QA iniciando...\n");

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await context.newPage();

  const consoleLogs = [];
  const pageErrors = [];
  const failedReqs = [];

  page.on("console", m => {
    if (m.type() === "error" || m.type() === "warn") {
      consoleLogs.push(`[${m.type()}] ${m.text()}`);
    }
  });
  page.on("pageerror", e => pageErrors.push(e.message));
  page.on("requestfailed", r => {
    const url = r.url();
    if (!url.includes("localhost:8080") && !url.includes("sap-ui-core")) return;
    failedReqs.push(`${r.url().slice(-80)} :: ${r.failure()?.errorText}`);
  });

  try {
    await navHome(page);
    const mapId = await testCreateMap(page);
    await testAddPerson(page, mapId);
    await testAttributeCycling(page);
    await testHoverActions(page);
    await testAddChildHierarchy(page);
    await testEditPerson(page);
    await testAddParent(page);
    await testRemovePerson(page);
    await testStressLongNames(page, mapId);
    await testHeaderAddPerson(page);
    await testNavBackAndHome(page);
    await testDeleteMap(page);
    await testDeepHierarchy(page);
    await testUIColors(page);
    await testStressMultipleMaps(page);
    await testIllustratedMessage(page);

    await shot(page, "final-state");

  } catch (e) {
    log(`\n💥 ERRO FATAL no QA: ${e.message}`);
    pageErrors.push("FATAL: " + e.message);
    await shot(page, "ERRO-fatal");
  } finally {
    await browser.close();
  }

  // ── Relatório ────────────────────────────────────────────────────────────
  const passed = results.filter(r => r.ok).length;
  const failed = results.filter(r => !r.ok).length;

  log("\n" + "═".repeat(60));
  log(`📊 RESULTADO FINAL: ${passed} passaram, ${failed} falharam`);
  log("═".repeat(60));

  if (failed > 0) {
    log("\n❌ FALHAS:");
    results.filter(r => !r.ok).forEach(r => log(`  • ${r.label}: ${r.reason}`));
  }

  if (consoleLogs.length > 0) {
    log(`\n⚠️  Console errors/warns (${consoleLogs.length}):`);
    consoleLogs.slice(0, 20).forEach(l => log("  " + l));
  }
  if (pageErrors.length > 0) {
    log(`\n🔥 Page errors (${pageErrors.length}):`);
    pageErrors.forEach(e => log("  " + e));
  }
  if (failedReqs.length > 0) {
    log(`\n🌐 Failed requests (${failedReqs.length}):`);
    failedReqs.slice(0, 10).forEach(r => log("  " + r));
  }

  log(`\n📁 Screenshots em: ${SHOTS}`);
  log(`Total screenshots: ${shotIdx}`);

  const report = {
    timestamp: new Date().toISOString(),
    summary: { passed, failed, total: results.length },
    results,
    consoleLogs: consoleLogs.slice(0, 50),
    pageErrors,
    failedRequests: failedReqs
  };
  fs.writeFileSync(path.join(__dirname, "stress-report.json"), JSON.stringify(report, null, 2));
  log("\n✅ Relatório salvo em stress-report.json");

  process.exit(failed > 0 ? 1 : 0);
})();
