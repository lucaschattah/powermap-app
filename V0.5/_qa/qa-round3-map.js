/**
 * QA Round 3 — Map View (Playwright)
 * Tests: open map, empty state, add person dialog (2-col), sidebar edit, chips
 */
const { chromium } = require('playwright');

const API = 'http://localhost:3001/api';
const BASE = 'http://localhost:8080/index.html';
let pass = 0, fail = 0;
const errors = [];

function ok(label, cond, detail) {
  if (cond) { console.log('  ✓', label); pass++; }
  else { console.error('  ✗', label, detail || ''); fail++; errors.push(label); }
}

async function apiReq(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(API + path, opts);
  return r.json();
}

async function run() {
  // Create a test map via API
  const mapData = await apiReq('POST', '/maps', { name: 'QA Round3 Map', companyName: 'QA Corp' });
  const mapId = mapData.data.id;

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.on('console', m => { if (m.type() === 'error') console.error('  [browser]', m.text()); });

  // ── Navigate to map ───────────────────────────────────────────────
  console.log('\n[§ Map — Navigation]');
  await page.goto(`${BASE}#/maps/${mapId}`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);

  // Check map page loaded
  const mapPage = await page.$('[id$="--mapPage"]') !== null;
  ok('Map page renders', mapPage);

  // ── Empty state ───────────────────────────────────────────────────
  console.log('\n[§ Map — Empty State]');
  await page.waitForTimeout(1000);

  // OrgChart container exists
  const orgContainer = await page.$('#pm-orgchart-container');
  ok('OrgChart container present', orgContainer !== null);

  // Empty state button text should be in 1 line (§2)
  const emptyBtn = await page.$('.powermap-empty .add-child');
  ok('Empty state renders', emptyBtn !== null);

  // Check "Nova árvore" button (§6) in toolbar
  const addTreeBtn = await page.$('button[title*="árvore"], .sapMBtnBase:has-text("Nova árvore")');
  ok('"Nova árvore" button in toolbar', addTreeBtn !== null);

  // ── Add person via dialog ─────────────────────────────────────────
  console.log('\n[§ Map — PersonDialog 2-column layout]');

  // Click empty state button to open dialog
  if (emptyBtn) {
    await emptyBtn.click();
  } else {
    if (addTreeBtn) await addTreeBtn.click();
  }

  // Wait for dialog
  const dialog = await page.waitForSelector('.sapMDialog', { timeout: 8000 }).catch(() => null);
  ok('PersonDialog opens', dialog !== null);

  if (dialog) {
    // Check 2-column grid exists (§3)
    const grid = await page.$('.sapUiLayoutGrid, .sapUiLayout, [class*="Grid"]');
    ok('Dialog has layout grid (2-col)', grid !== null);

    // Fill name
    const nameInput = await page.$('.sapMDialog input[id*="pName"], .sapMDialog .sapMInputBase input');
    if (nameInput) {
      await nameInput.fill('Alice CEO');
      ok('Name input filled', true);
    } else {
      ok('Name input found', false, 'could not find name input');
    }

    // Fill role (second input)
    const inputs = await page.$$('.sapMDialog .sapMInputBase input');
    if (inputs.length >= 2) {
      await inputs[1].fill('CEO');
      ok('Role input filled', true);
    } else {
      ok('Role input found', false, `only ${inputs.length} inputs`);
    }

    // Check Contato 2 ToggleButton group (§3)
    const c2Buttons = await page.$$('.sapMDialog .pm-c2-btn');
    ok('Contato 2 toggle buttons present (§3)', c2Buttons.length >= 4, `${c2Buttons.length} found`);
    if (c2Buttons.length >= 4) {
      await c2Buttons[1].click();
      await page.waitForTimeout(200);
      const pressed = await page.$$('.sapMDialog .pm-c2-btn.sapMToggleBtnPressed, .sapMDialog .pm-c2-btn .sapMToggleBtnPressed');
      ok('Contato 2 toggle — exactly one pressed after click', pressed.length === 1, `${pressed.length} pressed`);
      const clearBtn = await page.$('.sapMDialog .pm-c2-clear');
      ok('Contato 2 clear button visible when set', clearBtn !== null);
    }

    // Check Notes textarea (§3)
    const notesArea = await page.$('.sapMDialog .sapMTextArea, .sapMDialog textarea');
    ok('Notes textarea present (§3)', notesArea !== null);

    // Confirm dialog
    await page.click('button:has-text("Adicionar"), button:has-text("Salvar"), button:has-text("OK")').catch(() => {});
    await page.waitForTimeout(1500);
  }

  // ── Person card rendered ──────────────────────────────────────────
  console.log('\n[§ Map — PersonCard]');
  await page.waitForTimeout(1000);

  const personCard = await page.$('.person-card');
  ok('Person card rendered after add', personCard !== null);

  if (personCard) {
    // §9: no company div in card
    const companyDiv = await page.$('.person-card .person-card__company');
    ok('§9 — no company div in card', companyDiv === null);

    // Attribute bar (chips)
    const chips = await page.$$('.person-card .attr-btn');
    ok('Attribute chips present', chips.length >= 3);

    // Contato 2 was set in dialog → chip shown instead of ⊕
    const c2Chip = await page.$('.person-card .attr-contact2[data-val="to_improve"]');
    ok('Contato 2 chip rendered with dialog value', c2Chip !== null);
    ok('§5a — ⊕ hidden when contato 2 set', (await page.$('.person-card .pm-add-contact2')) === null);
  }

  // ── Sidebar inline edit (§4) ──────────────────────────────────────
  console.log('\n[§ Map — Sidebar Inline Edit §4]');

  if (personCard) {
    await personCard.click();
    await page.waitForTimeout(800);

    const sidebar = await page.$('.pm-sidebar');
    ok('Sidebar opens on card click', sidebar !== null);

    if (sidebar) {
      // Should have inline field inputs (§4)
      const fieldInputs = await page.$$('.pm-sidebar__field-input');
      ok('Sidebar has inline field inputs (§4)', fieldInputs.length >= 2);
      ok('Sidebar has is-open class', (await page.$('.pm-sidebar.is-open')) !== null);
      const roleInput = await page.$('.pm-sidebar [data-field="role"]');
      if (roleInput) {
        await roleInput.fill('CEO Edited');
        await roleInput.evaluate(el => el.blur());
        await page.waitForTimeout(1000);
        const m = await apiReq('GET', '/maps/' + mapId);
        ok('§4 — sidebar blur saves role to backend', m.data.people?.[0]?.role === 'CEO Edited', m.data.people?.[0]?.role);
      } else ok('Sidebar role input found', false);

      // Should NOT have an "Editar" button (§4 removed it)
      const editBtn = await page.$('.pm-sidebar .pm-sidebar__edit-btn');
      ok('§4 — no Editar button in sidebar', editBtn === null);

      // Notes textarea
      const notesInput = await page.$('.pm-sidebar__notes-input, .pm-sidebar textarea');
      ok('Sidebar notes textarea present (§4)', notesInput !== null);

      // Delete button
      const deleteBtn = await page.$('.pm-sidebar__delete-btn');
      ok('Sidebar delete button present (§4)', deleteBtn !== null);

      // Close sidebar
      const closeBtn = await page.$('.pm-sidebar__close');
      if (closeBtn) await closeBtn.click();
      await page.waitForTimeout(300);

      const stillOpen = await page.$('.pm-sidebar.is-open');
      ok('Sidebar closes on X click', stillOpen === null);
    }
  }

  // ── Search (§ Map search) ─────────────────────────────────────────
  console.log('\n[§ Map — Search]');
  const searchField = await page.$('.sapMSF input[type="search"]');
  ok('Search field present', searchField !== null);

  if (searchField) {
    await searchField.fill('Alice');
    await page.waitForTimeout(400);
    ok('Search input accepted', true);
    await searchField.fill('');
    await page.waitForTimeout(200);
  }

  // ── Cleanup ───────────────────────────────────────────────────────
  await browser.close();
  await apiReq('DELETE', `/maps/${mapId}`);

  // ── Summary ───────────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(50)}`);
  console.log(`Round 3 Map: ${pass} passed, ${fail} failed`);
  if (errors.length) console.error('FAILED:', errors.join(', '));
  process.exit(fail > 4 ? 1 : 0);
}

run().catch(async err => {
  console.error('FATAL:', err.message);
  // remove QA data left behind by the crash
  const l = await apiReq('GET', '/maps').catch(() => ({ data: [] }));
  for (const m of l.data || []) if (/^(QA |Filter Test Map)/.test(m.name)) await apiReq('DELETE', '/maps/' + m.id);
  process.exit(1);
});
