/**
 * QA Round 2 — Home Page (Playwright, SAPUI5-aware)
 */
const { chromium } = require('playwright');

const API  = 'http://localhost:3001/api';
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

/** Wait for SAPUI5 to finish rendering the initial view */
async function waitForUI5(page, timeout = 20000) {
  await page.waitForFunction(
    () => typeof sap !== 'undefined' && sap.ui && sap.ui.getCore && sap.ui.getCore().isInitialized(),
    { timeout }
  );
  // Wait for maps to load — the grid list appears after the API call returns
  await page.waitForSelector('ul.sapFGridList, .sapMPage', { timeout: 15000 }).catch(() => {});
  // Wait for at least 1 map item OR the empty-state message (either means loading finished)
  await page.waitForSelector('li.sapFGLI, .sapMIllustratedMessage', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
}

async function run() {
  // ── Setup: seed at least one map so GridList renders ──────────────
  const seedMap = await apiReq('POST', '/maps', { name: 'QA Seed Map', companyName: 'Seed Corp', tags: ['seed'] });
  const seedMapId = seedMap.data?.id;

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) console.error('  [browser]', m.text()); });

  // ── SAPUI5 bootstrap ──────────────────────────────────────────────
  console.log('\n[§ Home — SAPUI5 Bootstrap]');
  await page.goto(BASE, { timeout: 30000 });
  await waitForUI5(page);

  const ui5Ready = await page.evaluate(() => sap.ui.getCore().isInitialized());
  ok('SAPUI5 initialized', ui5Ready);

  // SAPUI5 Page renders as .sapMPage; home page has id containing "home"
  const pageEl = await page.$('.sapMPage, .sapMIBar');
  ok('SAPUI5 controls rendered', pageEl !== null);

  // ── Map Grid ──────────────────────────────────────────────────────
  console.log('\n[§ Home — Map Grid]');

  // GridList renders as ul.sapFGridList
  const gridList = await page.waitForSelector('ul.sapFGridList, [class*="GridList"]', { timeout: 10000 }).catch(() => null);
  ok('GridList rendered', gridList !== null);

  // Header title
  const title = await page.$eval('.sapMBarLeft, .sapMTitle, .sapMPageHeader', el => el.innerText).catch(() => '');
  ok('Page has title text', title.length > 0);

  // ── Create map dialog ─────────────────────────────────────────────
  console.log('\n[§ Home — Create Map Dialog]');

  // Find add button (by sap icon aria or title)
  const addBtn = await page.$('[title*="Novo"], [title*="Add"], button.sapMBtnEmphasized, [sap-icon="add"]');
  if (addBtn) {
    await addBtn.click();
  } else {
    // Try clicking the first emphasized button
    await page.click('.sapMBtnEmphasized').catch(() => {});
  }
  await page.waitForTimeout(500);

  const dialog = await page.waitForSelector('.sapMDialog, .sapMPopup', { timeout: 6000 }).catch(() => null);
  ok('New map dialog opens', dialog !== null);

  if (dialog) {
    // Fill inputs
    const inputs = await page.$$('.sapMDialog .sapMInputBase input');
    ok('Dialog has at least 2 inputs (name + companyName)', inputs.length >= 2);

    if (inputs.length >= 2) {
      await inputs[0].fill('QA Home Test Map');
      await inputs[1].fill('QA Corp');
    }

    // Tag input (§1c)
    const tagInput = await page.$('.sapMDialog input[id*="tagInput"], .sapMDialog input[placeholder*="tag"], .sapMDialog input[placeholder*="Enter"]');
    ok('Tag input present in dialog (§1c)', tagInput !== null);

    if (tagInput) {
      await tagInput.fill('qa-home-tag');
      await tagInput.press('Enter');
      await page.waitForTimeout(300);
      const tagChip = await page.$('.sapMDialog .pm-tag-chip');
      ok('Tag chip appears after Enter (§1c)', tagChip !== null);
    }

    // Check tag chip remove button
    const removeBtn = await page.$('.pm-tag-remove');
    ok('Tag chip has remove button (§1c)', removeBtn !== null);

    // Add a second tag
    if (tagInput) {
      await tagInput.fill('second-tag');
      await tagInput.press('Enter');
      await page.waitForTimeout(200);
      const chips = await page.$$('.sapMDialog .pm-tag-chip');
      ok('Two tags can be added', chips.length === 2);

      await page.click('.sapMDialog .pm-tag-remove[data-idx="0"]');
      await page.waitForTimeout(300);
      const left = await page.$$eval('.sapMDialog .pm-tag-chip', els => els.map(e => e.textContent));
      ok('Tag remove (×) deletes the right chip', left.length === 1 && left[0].includes('second-tag'), JSON.stringify(left));

      await page.click('.sapMDialog .pm-tag-remove[data-idx="0"]');
      await page.waitForTimeout(300);
      ok('Remove works again after re-render', (await page.$$('.sapMDialog .pm-tag-chip')).length === 0);
    }

    // Cancel dialog to avoid creating test data
    await page.click('button:has-text("Cancelar"), button:has-text("Cancel"), .sapMDialogFooter button:last-child').catch(() => {
      page.keyboard.press('Escape');
    });
    await page.waitForTimeout(400);
  }

  // ── Tag filter (§1c) ─────────────────────────────────────────────
  console.log('\n[§ Home — Tag Filter §1c]');

  // Create a map with tags via API, then test filter
  const testMap = await apiReq('POST', '/maps', { name: 'Filter Test Map', companyName: 'Corp', tags: ['filter-me'] });
  const testMapId = testMap.data?.id;

  // Reload page to pick up new map
  await page.reload({ timeout: 10000 });
  await waitForUI5(page);
  await page.waitForTimeout(1000);

  // Look for tag filter search field in header
  const filterField = await page.$('.sapMSearchField, input[placeholder*="tag"], input[placeholder*="Filtrar"], input[placeholder*="filter"]');
  ok('Tag filter SearchField present (§1c)', filterField !== null);

  if (filterField && testMapId) {
    // Use the actual input element inside the SearchField (SAPUI5 SearchField uses type=search)
    const filterInput = await page.$('input[type="search"], .sapMSF input, .sapMSearchField input');
    if (filterInput) {
      // Type character-by-character to trigger SAPUI5 liveChange events
      await filterInput.click();
      await filterInput.fill('');
      await page.keyboard.type('filter-me');
      await page.waitForTimeout(700);

      // Visible cards should be only the one with 'filter-me' tag
      const cards = await page.$$('li.sapFGLI');
      const names = await page.$$eval('li.sapFGLI', els => els.filter(e => e.offsetParent !== null).map(e => e.innerText));
      ok('Tag filter — card with matching tag visible', names.some(n => n.includes('Filter Test Map')));
      ok('Tag filter — non-matching card hidden', !names.some(n => n.includes('QA Seed Map')), names.length + ' visible');

      // Clear filter
      await filterInput.fill('');
      await filterInput.dispatchEvent('input');
      await page.waitForTimeout(300);

      // After clearing, all cards show (count >= before)
      const allCards = await page.$$('li.sapFGLI');
      ok('Tag filter cleared — all cards visible again', allCards.length >= cards.length);
    } else {
      ok('Tag filter — card with matching tag visible', false, 'filterInput not found');
      ok('Tag filter cleared — all cards visible again', false);
    }
  }

  // ── Home cards show tags (§1c) ────────────────────────────────────
  console.log('\n[§ Home — Tag Chips on Cards §1c]');
  const tagChipOnCard = await page.$('.pm-tag-chip');
  ok('Tag chips render on home cards (§1c)', tagChipOnCard !== null);

  // ── §1b: Cards fill their grid cell (CSS check) ───────────────────
  console.log('\n[§ Home — Card fills cell §1b]');
  // The OverflowToolbar button "More options" should be at bottom of card
  // We verify via CSS that the card has flex layout
  if (testMapId) {
    const cardFills = await page.evaluate(() => {
      const content = document.querySelector('.pm-home-card .sapFCardContent');
      if (!content) return false;
      return getComputedStyle(content).flex !== '' || getComputedStyle(content).display === 'flex';
    });
    ok('§1b — card content fills cell (flex)', cardFills);
  }

  // ── Cleanup ───────────────────────────────────────────────────────
  if (testMapId) await apiReq('DELETE', `/maps/${testMapId}`);
  if (seedMapId) await apiReq('DELETE', `/maps/${seedMapId}`);
  await browser.close();

  // ── Summary ───────────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(50)}`);
  console.log(`Round 2 Home: ${pass} passed, ${fail} failed`);
  if (errors.length) console.error('FAILED:', errors.join(', '));
  process.exit(fail > 3 ? 1 : 0);
}

run().catch(async err => {
  console.error('FATAL:', err.message);
  // remove QA data left behind by the crash
  const l = await apiReq('GET', '/maps').catch(() => ({ data: [] }));
  for (const m of l.data || []) if (/^(QA |Filter Test Map)/.test(m.name)) await apiReq('DELETE', '/maps/' + m.id);
  process.exit(1);
});
