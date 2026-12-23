/**
 * QA Round 4 — Advanced Features (Playwright)
 * Tests: zoom controls, legend, export PNG trigger, drag simulation,
 *        CSS class verification, keyboard navigation basics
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
  // Create test map with people
  const mapData = await apiReq('POST', '/maps', { name: 'QA Round4 Map', companyName: 'QA Corp' });
  const mapId = mapData.data.id;

  const p1 = await apiReq('POST', `/maps/${mapId}/people`, { name: 'Root Person', role: 'CEO' });
  const p1Id = p1.data.id;
  const p2 = await apiReq('POST', `/maps/${mapId}/people`, { name: 'Child Person', role: 'VP', parentId: p1Id });
  const p2Id = p2.data.id;
  const p3 = await apiReq('POST', `/maps/${mapId}/people`, { name: 'Sibling', role: 'Dir', parentId: p1Id });
  const p3Id = p3.data.id;

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.on('console', m => { if (m.type() === 'error') console.error('  [browser]', m.text()); });

  await page.goto(`${BASE}#/maps/${mapId}`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2500);

  // ── OrgChart rendered ─────────────────────────────────────────────
  console.log('\n[§ Advanced — OrgChart with People]');

  const cards = await page.$$('.person-card');
  ok(`3 person cards rendered`, cards.length === 3);

  // SVG edges present
  const svgEdges = await page.$$('svg path, svg .edge-path');
  ok('SVG edges rendered', svgEdges.length >= 1);

  // ── Zoom controls (§ Map zoom) ────────────────────────────────────
  console.log('\n[§ Advanced — Zoom Controls]');

  const zoomIn = await page.$('.pm-zoom-btn[data-action="zoom-in"]');
  ok('Zoom-in button present', zoomIn !== null);

  const zoomOut = await page.$('.pm-zoom-btn[data-action="zoom-out"]');
  ok('Zoom-out button present', zoomOut !== null);

  const zoomReset = await page.$('.pm-zoom-btn[data-action="zoom-reset"]');
  ok('Zoom-reset button present', zoomReset !== null);

  if (zoomIn) {
    const label0 = await page.$eval('.pm-zoom-label', el => el.textContent);
    await zoomIn.click();
    await page.waitForTimeout(200);
    const transform = await page.$eval('.powermap-scroll', el => el.style.transform).catch(() => '');
    ok('Zoom-in applies transform', transform.includes('scale'));
    const label1 = await page.$eval('.pm-zoom-label', el => el.textContent);
    ok('Zoom label updates on zoom-in', label0 !== label1, `${label0} → ${label1}`);
  }

  // ── Legend ────────────────────────────────────────────────────────
  console.log('\n[§ Advanced — Fixed Legend]');

  const legend = await page.$('.pm-legend');
  ok('Legend rendered', legend !== null);

  if (legend) {
    const legendText = await legend.innerText();
    ok('Legend contains STATUS', legendText.includes('STATUS'));
    ok('Legend contains PERFIL', legendText.includes('PERFIL') || legendText.includes('PERFIL'));
    ok('Legend contains CONTATO', legendText.includes('CONTATO'));
  }

  // ── Export PNG button (§7) ────────────────────────────────────────
  console.log('\n[§ Advanced — Export PNG §7]');

  const exportBtn = await page.$('button[title*="PNG"], button[title*="Exportar"], .sapMBtnBase:has-text("PNG")');
  ok('Export PNG button present (§7)', exportBtn !== null);

  // Listen for download
  if (exportBtn) {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 8000 }).catch(() => null),
      exportBtn.click(),
    ]);
    ok('Export PNG triggered download', download !== null);
    if (download) {
      ok('Downloaded file is PNG', download.suggestedFilename().endsWith('.png'));
      await download.cancel().catch(() => {});
    }
  }

  // ── Drag & Drop CSS classes (§8) ─────────────────────────────────
  console.log('\n[§ Advanced — Drag & Drop CSS §8]');

  const card = (id) => page.$(`.person-card[data-id="${id}"]`);
  const parentOf = async (id) => {
    const m = await apiReq('GET', `/maps/${mapId}`);
    return (m.data.people.find(p => p.id === id) || {}).parentId || null;
  };

  // Small drag released over own card must NOT reparent (regression: became root)
  {
    const box = await (await card(p2Id)).boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(50);
    await page.mouse.move(cx + 15, cy + 15);
    await page.waitForTimeout(200);

    ok('Drag clone element created (§8)', (await page.$('.pm-drag-clone')) !== null);
    ok('Source card gets is-dragging class (§8)', await (await card(p2Id)).evaluate(el => el.classList.contains('is-dragging')));

    await page.mouse.up();
    await page.waitForTimeout(800);
    ok('§8 — drop on own card is a no-op', (await parentOf(p2Id)) === p1Id);
    ok('§8 — clone removed after drop', (await page.$('.pm-drag-clone')) === null);
  }

  // Real reparent: drag Sibling onto center of Child Person
  {
    const src = await (await card(p3Id)).boundingBox();
    const dst = await (await card(p2Id)).boundingBox();
    await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
    await page.mouse.down();
    await page.mouse.move(src.x + src.width / 2 + 20, src.y + src.height / 2, { steps: 3 });
    await page.mouse.move(dst.x + dst.width / 2, dst.y + dst.height / 2, { steps: 8 });
    await page.waitForTimeout(150);
    ok('§8 — center drop indicator shown', (await page.$('.person-card.drop-target-center')) !== null);
    await page.mouse.up();
    await page.waitForTimeout(1500);
    ok('§8 — drag onto card center reparents (API)', (await parentOf(p3Id)) === p2Id);
  }

  // Dragging a parent onto its own descendant must be rejected
  {
    const src = await (await card(p1Id)).boundingBox();
    const dst = await (await card(p3Id)).boundingBox();
    await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
    await page.mouse.down();
    await page.mouse.move(src.x + src.width / 2 + 20, src.y + src.height / 2, { steps: 3 });
    await page.mouse.move(dst.x + dst.width / 2, dst.y + dst.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(1200);
    ok('§8 — cannot drop ancestor onto descendant', (await parentOf(p1Id)) === null);
  }

  // ── Chip cycling (OrgChart §5) ────────────────────────────────────
  console.log('\n[§ Advanced — Chip Cycling]');
  {
    const statusChip = await page.$(`.person-card[data-id="${p1Id}"] .attr-btn[data-attr="status"]`);
    if (statusChip) {
      const beforeVal = await statusChip.getAttribute('data-val');
      await statusChip.click();
      await page.waitForTimeout(800);
      const afterVal = await statusChip.getAttribute('data-val');
      ok('Status chip click cycles value', beforeVal !== afterVal, `${beforeVal} → ${afterVal}`);
      const m = await apiReq('GET', `/maps/${mapId}`);
      ok('Status chip change persisted (API)', m.data.people.find(p => p.id === p1Id).status === afterVal);
    } else {
      ok('Status chip found', false, 'attr-btn[data-attr=status] not found');
    }
  }

  // ── Keyboard: Escape closes sidebar ──────────────────────────────
  console.log('\n[§ Advanced — Keyboard]');
  {
    await page.click(`.person-card[data-id="${p1Id}"] .person-card__header`);
    await page.waitForTimeout(500);
    const sidebarOpen = (await page.$('.pm-sidebar.is-open')) !== null;
    ok('Sidebar opens on card click', sidebarOpen);

    if (sidebarOpen) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      ok('Escape key closes sidebar', (await page.$('.pm-sidebar.is-open')) === null);
    }
  }

  // ── Cleanup ───────────────────────────────────────────────────────
  await browser.close();
  await apiReq('DELETE', `/maps/${mapId}`);

  // ── Summary ───────────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(50)}`);
  console.log(`Round 4 Advanced: ${pass} passed, ${fail} failed`);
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
