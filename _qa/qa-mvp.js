const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);

  const jsErrors = [];
  page.on('pageerror', e => jsErrors.push(e.message));

  console.log('=== MVP QA ===');
  await page.goto('http://localhost:8080/index.html');
  await page.waitForTimeout(4000);
  console.log('Title:', await page.title());
  await page.screenshot({ path: __dirname + '/qa-mvp-home.png' });

  // ── TEST 1: Home grid flush (no sapUiTinyMargin) ──────────────
  console.log('\n[T1] Home card alignment:');
  try {
    const card = await page.locator('.pm-home-card').first();
    const cardBox = await card.boundingBox({ timeout: 5000 });
    // Look for the grid item wrapper (SAPUI5 renders sapFGridListItem as li.sapFGridListItem)
    const gridItem = await page.locator('li.sapFGridListItem, li[class*="GridListItem"]').first();
    const itemBox = await gridItem.boundingBox({ timeout: 5000 });
    if (cardBox && itemBox) {
      const leftGap = Math.abs(cardBox.x - itemBox.x);
      console.log('  Card left gap from grid item:', leftGap.toFixed(1), 'px', leftGap < 8 ? '✓ flush' : '✗ gap: ' + leftGap.toFixed(1) + 'px');
    } else {
      console.log('  BoundingBox null');
    }
  } catch (e) {
    console.log('  Skipped (grid item not found):', e.message.split('\n')[0]);
  }

  // Open the test map
  const openBtns = await page.locator('text=Abrir').all();
  console.log('\nFound', openBtns.length, 'map(s), opening first');
  if (openBtns.length === 0) {
    console.log('ERROR: No maps found');
    await browser.close(); return;
  }
  await openBtns[0].click();
  await page.waitForTimeout(4000);
  await page.screenshot({ path: __dirname + '/qa-mvp-map.png' });
  console.log('Map loaded');

  // ── TEST 2: No draggable cards (no mousedown drag handler) ────
  const cards = await page.locator('.person-card').all();
  console.log('\n[T2] Person cards:', cards.length, '(expect ≥3)');

  // Try to drag a card — it should NOT move
  if (cards.length > 0) {
    const testCard = cards[0];
    const box = await testCard.boundingBox();
    const initialLeft = await testCard.evaluate(el => el.style.left);
    await page.mouse.move(box.x + 60, box.y + 20);
    await page.mouse.down();
    await page.waitForTimeout(100);
    await page.mouse.move(box.x + 160, box.y + 80, { steps: 10 });
    await page.waitForTimeout(300);
    await page.mouse.up();
    await page.waitForTimeout(500);
    const finalLeft = await testCard.evaluate(el => el.style.left);
    console.log('  Initial left:', initialLeft, '→ Final left:', finalLeft);
    console.log('  Card NOT draggable?', initialLeft === finalLeft ? 'YES ✓' : 'NO ✗ (still dragging)');
  }

  // ── TEST 3: No pm-connect-handle ──────────────────────────────
  const handles = await page.locator('.pm-connect-handle').all();
  console.log('\n[T3] Connect handles (expect 0):', handles.length, handles.length === 0 ? '✓' : '✗');

  // ── TEST 4: Chips are symbol-only (no label span with text) ──
  const labels = await page.locator('.attr-btn__label').all();
  let visibleLabels = 0;
  for (const lbl of labels) {
    const visible = await lbl.isVisible();
    if (visible) visibleLabels++;
  }
  console.log('\n[T4] Visible attr-btn__label elements (expect 0):', visibleLabels, visibleLabels === 0 ? '✓' : '✗');

  // Check symbol sizes
  const symbols = await page.locator('.attr-btn__symbol').all();
  console.log('  Symbol chips:', symbols.length);
  if (symbols.length > 0) {
    const fontSize = await symbols[0].evaluate(el => window.getComputedStyle(el).fontSize);
    console.log('  Symbol font-size (expect 18px):', fontSize, fontSize === '18px' ? '✓' : '~');
  }

  // ── TEST 5: Legend present ────────────────────────────────────
  const legend = await page.locator('.pm-legend').first();
  const legendVisible = await legend.isVisible().catch(() => false);
  console.log('\n[T5] Legend visible:', legendVisible ? 'YES ✓' : 'NO ✗');
  if (legendVisible) {
    const boxes = await page.locator('.pm-legend__box').all();
    console.log('  Legend boxes (expect 3):', boxes.length, boxes.length === 3 ? '✓' : '✗');
    const rows = await page.locator('.pm-legend__row').all();
    console.log('  Legend rows (expect 13):', rows.length, rows.length === 13 ? '✓' : '~');

    // Check legend is not overlapping zoom controls
    const legendBox = await legend.boundingBox();
    const zc = await page.locator('.pm-zoom-controls').first();
    const zcBox = await zc.boundingBox();
    if (legendBox && zcBox) {
      const overlap = !(legendBox.x + legendBox.width < zcBox.x ||
                        zcBox.x + zcBox.width < legendBox.x);
      console.log('  Legend overlaps zoom controls?', overlap ? 'YES ✗' : 'NO ✓');
    }
  }

  // ── TEST 6: Bézier edges present ──────────────────────────────
  const edges = await page.locator('.powermap-svg path').all();
  console.log('\n[T6] SVG Bézier edges:', edges.length, '(expect ≥2)');
  if (edges.length > 0) {
    const d = await edges[0].getAttribute('d');
    const hasC = d && d.includes(' C');
    console.log('  Has Bézier C command?', hasC ? 'YES ✓' : 'NO ✗');
    // Check y1 starts from full bottom of parent (y1 = NODE_HEIGHT = 170)
    // The M command: "M120,220" (x1=120, y1=pp.y+170). With MARGIN_TOP=50 and level=0: y1=50+170=220
    console.log('  Edge d (first 40 chars):', d ? d.substring(0, 40) : 'N/A');
  }

  // ── TEST 7: Tooltip on hover ──────────────────────────────────
  console.log('\n[T7] Chip tooltip test');
  const firstChip = await page.locator('.attr-btn').first();
  const titleAttr = await firstChip.getAttribute('title');
  console.log('  First chip title attr:', titleAttr || '(none)', titleAttr ? '✓' : '✗');

  await page.screenshot({ path: __dirname + '/qa-mvp-final.png' });
  console.log('\n=== JS ERRORS during test:', jsErrors.length ? jsErrors : 'none ✓');
  console.log('=== QA DONE ===');
  await browser.close();
})();
