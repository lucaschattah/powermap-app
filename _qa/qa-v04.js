const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);

  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  console.log('=== V0.4 QA ===');
  await page.goto('http://localhost:8080/index.html');
  await page.waitForTimeout(4000);
  console.log('Title:', await page.title());
  await page.screenshot({ path: __dirname + '/qa-v04-home.png' });

  // Open the test map (seeded via API)
  const openBtns = await page.locator('text=Abrir').all();
  console.log('Maps found:', openBtns.length);
  if (openBtns.length === 0) {
    console.log('ERROR: No maps found — make sure you seed the DB first');
    await browser.close();
    return;
  }
  console.log('Opening first map...');
  await openBtns[0].click();

  await page.waitForTimeout(4000);
  await page.screenshot({ path: __dirname + '/qa-v04-map.png' });
  console.log('Map page loaded');

  // ── TEST 1: Unicode chips ──────────────────────────────────────
  const symbols = await page.locator('.attr-btn__symbol').all();
  console.log('\n[T1] Unicode attr-btn__symbol chips:', symbols.length, '(expect ≥6)');
  const symbolTexts = [];
  for (const sym of symbols.slice(0, 9)) {
    symbolTexts.push(await sym.textContent());
  }
  console.log('  Symbols found:', symbolTexts.join(' '));
  const EXPECTED = ['↑','↗','→','↘','↓','+','@','=','!','✕','%','#','0'];
  const allExpected = symbolTexts.every(s => EXPECTED.includes(s.trim()));
  console.log('  All expected symbols?', allExpected ? 'YES ✓' : 'NO ✗ — unexpected: ' + symbolTexts.filter(s => !EXPECTED.includes(s.trim())));

  // ── TEST 2: No old SAP icon spans inside attr-btn ──────────────
  const sapIcons = await page.locator('.attr-btn .pm-icon').all();
  console.log('\n[T2] Old SAP icon spans in attr-btn (expect 0):', sapIcons.length, sapIcons.length === 0 ? '✓' : '✗');

  // ── TEST 3: Connect handles ────────────────────────────────────
  // Handles are hidden by default; hover a card to reveal
  const cards = await page.locator('.person-card').all();
  console.log('\n[T3] Person cards:', cards.length, '(expect ≥3)');
  if (cards.length > 0) {
    await cards[0].hover();
    await page.waitForTimeout(500);
    const handles = await page.locator('.pm-connect-handle').all();
    console.log('  Connect handles after hover (expect ≥1):', handles.length, handles.length > 0 ? '✓' : '✗');
  }

  // ── TEST 4: contactQuality2 chip ──────────────────────────────
  // Carla Mendes has contactQuality2='to_improve' → should show 4th chip
  await page.screenshot({ path: __dirname + '/qa-v04-chips.png' });
  const chipRows = await page.locator('.attr-bar').all();
  console.log('\n[T4] attr-bar rows:', chipRows.length);
  // Count cards with 4 chips vs 3 chips
  let cardsWithFourChips = 0;
  for (const card of cards) {
    const chipsInCard = await card.locator('.attr-btn__symbol').all();
    if (chipsInCard.length >= 4) cardsWithFourChips++;
  }
  console.log('  Cards with ≥4 chips (expect ≥1 for Carla):', cardsWithFourChips, cardsWithFourChips >= 1 ? '✓' : '✗');

  // ── TEST 5: Drag card ─────────────────────────────────────────
  console.log('\n[T5] Testing card drag...');
  if (cards.length > 0) {
    const card = cards[0];
    const box = await card.boundingBox();
    if (box) {
      const startX = box.x + box.width / 2;
      const startY = box.y + 10; // drag from top of card (header area)
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.waitForTimeout(100);
      await page.mouse.move(startX + 80, startY + 40, { steps: 10 });
      await page.waitForTimeout(200);
      await page.mouse.up();
      await page.waitForTimeout(1500);

      const newBox = await card.boundingBox();
      const moved = newBox && (Math.abs(newBox.x - box.x) > 10 || Math.abs(newBox.y - box.y) > 10);
      console.log('  Card moved?', moved ? 'YES ✓' : 'NO ✗ (may be pinned by parent layout)');
      await page.screenshot({ path: __dirname + '/qa-v04-drag.png' });
    }
  }

  // ── TEST 6: Position save via API ────────────────────────────
  console.log('\n[T6] Testing position persistence...');
  const mapId = '453ef4b7-175f-4814-b237-c24360ae9ccd';
  const patchResp = await page.evaluate(async (mapId) => {
    try {
      const r = await fetch(`/api/maps/${mapId}`, { headers: { 'Accept': 'application/json' } });
      const j = await r.json();
      const people = j.data?.people || [];
      const positions = people.map(p => ({ id: p.id, name: p.name, x: p.x, y: p.y }));
      return positions;
    } catch(e) { return { error: e.message }; }
  }, mapId);
  console.log('  People positions from DB:', JSON.stringify(patchResp));

  // ── TEST 7: SVG edges ─────────────────────────────────────────
  const edges = await page.locator('.powermap-svg path').all();
  console.log('\n[T7] SVG Bézier edges:', edges.length, '(expect ≥2 for CFO+CMO under CEO)');

  // ── SUMMARY ──────────────────────────────────────────────────
  console.log('\n=== JS ERRORS during test:', errors.length ? errors : 'none ✓');
  console.log('=== QA DONE ===');
  await page.screenshot({ path: __dirname + '/qa-v04-final.png' });
  await browser.close();
})();
