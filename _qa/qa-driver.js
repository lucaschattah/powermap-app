// QA driver — abre o PowerMap no browser e exercita o fluxo, tirando screenshots.
const { chromium } = require("playwright");

const BASE = "http://localhost:8080/index.html";
const OUT = __dirname + "/shots";
const fs = require("fs");
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT);

const errors = [];

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
  console.log("  shot:", name);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

  page.on("console", (m) => {
    if (m.type() === "error") errors.push("CONSOLE: " + m.text());
  });
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));

  console.log("1) abrindo", BASE);
  await page.goto(BASE, { waitUntil: "networkidle" });

  // espera o UI5 renderizar a Home (botão Novo Mapa)
  await page.waitForSelector("text=Novo Mapa", { timeout: 30000 });
  await page.waitForTimeout(1500);
  await shot(page, "01-home");

  // já existe mapa seed → abrir
  console.log("2) abrindo mapa seed");
  const abrir = page.locator("button:has-text('Abrir')").first();
  if (await abrir.count()) {
    await abrir.click();
    await page.waitForTimeout(2000);
    await shot(page, "02-map-empty");
  } else {
    console.log("  (sem botão Abrir — criando mapa novo)");
  }

  // adicionar primeira pessoa via empty-state ou header
  console.log("3) adicionar primeira pessoa");
  const addFirst = page.locator(".powermap-empty button, button:has-text('Adicionar pessoa')").first();
  if (await addFirst.count()) {
    await addFirst.click();
  } else {
    await page.locator("button:has-text('Adicionar pessoa')").first().click();
  }
  await page.waitForTimeout(1200);
  await shot(page, "03-person-dialog");

  // preencher o formulário (inputs dentro do Dialog)
  const dialog = page.locator(".sapMDialog").first();
  const inputs = dialog.locator("input");
  // ordem: photoUrl, name, role, company, email, phone, linkedin
  await inputs.nth(1).fill("Maria Silva");
  await inputs.nth(2).fill("CFO");
  await inputs.nth(3).fill("Acme Corp");
  await inputs.nth(4).fill("maria@acme.com");
  // escolher status "mentor" (primeiro segmented button, 1ª opção)
  await page.waitForTimeout(300);
  await shot(page, "04-person-filled");
  await dialog.locator("button:has-text('Salvar')").click();
  await page.waitForTimeout(2500);
  await shot(page, "05-map-one-card");

  // adicionar filho pelo overlay do card
  console.log("4) adicionar filho");
  const card = page.locator(".person-card").first();
  await card.hover();
  await page.waitForTimeout(400);
  const addChildBtn = card.locator(".add-child");
  if (await addChildBtn.count()) {
    await addChildBtn.click({ force: true });
    await page.waitForTimeout(1000);
    const d2 = page.locator(".sapMDialog").first();
    const in2 = d2.locator("input");
    await in2.nth(1).fill("João Souza");
    await in2.nth(2).fill("Gerente de TI");
    await in2.nth(3).fill("Acme Corp");
    await d2.locator("button:has-text('Salvar')").click();
    await page.waitForTimeout(2500);
    await shot(page, "06-map-two-cards");
  } else {
    console.log("  (overlay add-child não encontrado)");
  }

  // ciclar um atributo (clicar no attr-btn de status)
  console.log("5) ciclar atributo status");
  const statusBtn = page.locator(".person-card .attr-status").first();
  if (await statusBtn.count()) {
    const before = await statusBtn.textContent();
    await statusBtn.click({ force: true });
    await page.waitForTimeout(800);
    const after = await statusBtn.textContent();
    console.log("  status icon:", JSON.stringify(before), "->", JSON.stringify(after));
    await shot(page, "07-attr-cycled");
  }

  await browser.close();

  console.log("\n=== ERROS DE CONSOLE/PÁGINA (" + errors.length + ") ===");
  errors.slice(0, 40).forEach((e) => console.log("  - " + e));
  process.exit(0);
})().catch((e) => {
  console.error("DRIVER FALHOU:", e.message);
  process.exit(1);
});
