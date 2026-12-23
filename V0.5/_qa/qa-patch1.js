/** QA Patch 1 — ⊕ circle, two action bars, move up/down between siblings */
const { chromium } = require('playwright');
const API = 'http://localhost:3001/api';
let pass = 0, fail = 0; const errors = [];
const ok = (l, c, d) => { if (c) { console.log('  ✓', l); pass++; } else { console.error('  ✗', l, d || ''); fail++; errors.push(l); } };
const api = async (m, p, b) => (await fetch(API + p, { method: m, headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined })).json();

(async () => {
  const map = (await api('POST', '/maps', { name: 'QA Patch1', companyName: 'C' })).data;
  const root = (await api('POST', `/maps/${map.id}/people`, { name: 'Root', role: 'CEO' })).data;
  const a = (await api('POST', `/maps/${map.id}/people`, { name: 'Alpha', role: 'VP', parentId: root.id })).data;
  const b = (await api('POST', `/maps/${map.id}/people`, { name: 'Bravo', role: 'VP', parentId: root.id })).data;
  const c = (await api('POST', `/maps/${map.id}/people`, { name: 'Charlie', role: 'VP', parentId: root.id })).data;
  const order = async () => (await api('GET', `/maps/${map.id}`)).data.people
    .filter(p => p.parentId === root.id).sort((x, y) => x.sortOrder - y.sortOrder).map(p => p.name).join(',');

  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('pageerror', e => console.error('  [pageerror]', e.message));
  try {
    await page.goto(`http://localhost:8080/index.html#/maps/${map.id}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.person-card');
    await page.waitForTimeout(800);
    const card = id => `.person-card[data-id="${id}"]`;

    console.log('\n[§1 ⊕ Contato 2]');
    await page.hover(card(a.id));
    const dims = await page.$eval(`${card(a.id)} .pm-add-contact2`, e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; });
    ok('⊕ is a circle (22×22)', Math.round(dims[0]) === 22 && Math.round(dims[1]) === 22, dims.join('×'));
    ok('⊕ no longer has attr-btn class', !(await page.$eval(`${card(a.id)} .pm-add-contact2`, e => e.classList.contains('attr-btn'))));
    await page.click(`${card(a.id)} .pm-add-contact2`);
    await page.waitForTimeout(600);
    ok('⊕ click turns into Contato 2 chip', (await page.$(`${card(a.id)} .attr-contact2[data-val="no_contact"]`)) !== null);
    ok('⊕ click does not open sidebar', (await page.$('.pm-sidebar.is-open')) === null);
    const saved = (await api('GET', `/maps/${map.id}`)).data.people.find(p => p.id === a.id).contactQuality2;
    ok('Contato 2 persisted as no_contact', saved === 'no_contact', saved);
    await page.click(`${card(a.id)} .attr-contact2`);
    await page.waitForTimeout(400);
    ok('New Contato 2 chip cycles on click', (await page.getAttribute(`${card(a.id)} .attr-contact2`, 'data-val')) !== 'no_contact');

    console.log('\n[§2 Action buttons layout]');
    await page.hover(card(b.id));
    await page.waitForTimeout(150);
    const btns = async (id, side) => page.$$eval(`${card(id)} .person-card__actions--${side} .action-btn`, els => els.map(e => e.className.replace('action-btn ', '')).join());
    ok('Middle sibling: top = ↑ level, + parent, ×', (await btns(b.id, 'top')) === 'move-up,add-parent,remove', await btns(b.id, 'top'));
    ok('Middle sibling: bottom = ↓ level, + child', (await btns(b.id, 'bottom')) === 'move-down,add-child', await btns(b.id, 'bottom'));
    ok('Middle sibling: ← on left side', (await btns(b.id, 'left')) === 'move-left', await btns(b.id, 'left'));
    ok('Middle sibling: → on right side', (await btns(b.id, 'right')) === 'move-right', await btns(b.id, 'right'));
    ok('All 4 groups visible on hover', await page.$eval(card(b.id), el =>
      [...el.querySelectorAll('.person-card__actions')].every(x => getComputedStyle(x).display === 'flex')));

    const box = await page.$eval(card(b.id), el => { const r = el.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, cy: r.top + r.height / 2 }; });
    const rect = sel => page.$eval(sel, el => { const r = el.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; });
    const tb = await rect(`${card(b.id)} .person-card__actions--top`);
    const bb = await rect(`${card(b.id)} .person-card__actions--bottom`);
    const lb = await rect(`${card(b.id)} .move-left`);
    const rb = await rect(`${card(b.id)} .move-right`);
    ok('Top bar sits above card', tb.b <= box.t, `${tb.b} vs ${box.t}`);
    ok('Bottom bar sits below card', bb.t >= box.b, `${bb.t} vs ${box.b}`);
    const gapTop = box.t - (await rect(`${card(b.id)} .add-parent`)).b;
    ok('← same gap to card as top bar', Math.abs((box.l - lb.r) - gapTop) <= 1 && Math.abs(lb.cy - box.cy) <= 2, `left gap ${box.l - lb.r} vs top gap ${gapTop}`);
    ok('→ same gap to card as top bar', Math.abs((rb.l - box.r) - gapTop) <= 1 && Math.abs(rb.cy - box.cy) <= 2, `right gap ${rb.l - box.r} vs top gap ${gapTop}`);

    ok('First sibling: no ←, no ↓; has → and ↑', (await page.$(`${card(a.id)} .move-left, ${card(a.id)} .move-down`)) === null
      && (await page.$(`${card(a.id)} .move-right`)) !== null && (await page.$(`${card(a.id)} .move-up`)) !== null);
    ok('Last sibling: no →', (await page.$(`${card(c.id)} .move-right`)) === null);
    ok('Single root: no move buttons at all', (await page.$(`${card(root.id)} [class*="move-"]`)) === null);

    // Hover zones: moving pointer from card onto top/bottom bars keeps them visible
    await page.mouse.move(tb.cx, box.t + 10);
    await page.mouse.move(tb.cx, tb.cy, { steps: 6 });
    ok('Top bar stays visible while moving pointer onto it', await page.$eval(`${card(b.id)} .person-card__actions--top`, el => getComputedStyle(el).display === 'flex'));
    await page.mouse.move(bb.cx, box.b - 10);
    await page.mouse.move(bb.cx, bb.cy, { steps: 6 });
    ok('Bottom bar stays visible while moving pointer onto it', await page.$eval(`${card(b.id)} .person-card__actions--bottom`, el => getComputedStyle(el).display === 'flex'));
    await page.mouse.move(box.l + 20, box.cy);
    await page.mouse.move(lb.cx, lb.cy, { steps: 8 });
    ok('← stays visible while moving pointer onto it', await page.$eval(`${card(b.id)} .person-card__actions--left`, el => getComputedStyle(el).display === 'flex'));
    await page.mouse.move(box.l + 30, box.cy);
    await page.waitForTimeout(100);
    await page.screenshot({ path: '_qa/patch1-bars.png', clip: { x: Math.max(0, box.l - 60), y: Math.max(0, box.t - 60), width: box.r - box.l + 120, height: box.b - box.t + 120 } });

    console.log('\n[§2 ← → sibling order]');
    const parentOf = async id => (await api('GET', `/maps/${map.id}`)).data.people.find(p => p.id === id).parentId;
    ok('Initial order', (await order()) === 'Alpha,Bravo,Charlie', await order());
    await page.hover(card(b.id));
    await page.click(`${card(b.id)} .move-left`);
    await page.waitForTimeout(900);
    ok('Bravo ← → Bravo,Alpha,Charlie (API)', (await order()) === 'Bravo,Alpha,Charlie', await order());
    const xs = await page.$$eval('.person-card', els => els.filter(e => ['Alpha', 'Bravo', 'Charlie'].includes(e.dataset.name))
      .sort((p, q) => p.getBoundingClientRect().x - q.getBoundingClientRect().x).map(e => e.dataset.name).join(','));
    ok('Canvas reflects new order left→right', xs === 'Bravo,Alpha,Charlie', xs);
    ok('Bravo is now first: no ←', (await page.$(`${card(b.id)} .move-left`)) === null);
    await page.hover(card(b.id));
    await page.click(`${card(b.id)} .move-right`);
    await page.waitForTimeout(900);
    ok('Bravo → → Alpha,Bravo,Charlie (API)', (await order()) === 'Alpha,Bravo,Charlie', await order());

    console.log('\n[§2 ↑ ↓ hierarchy level]');
    await page.hover(card(b.id));
    await page.click(`${card(b.id)} .move-down`);
    await page.waitForTimeout(1000);
    ok('Bravo ↓ → now reports to Alpha (left sibling)', (await parentOf(b.id)) === a.id);
    ok('Root children now Alpha,Charlie', (await order()) === 'Alpha,Charlie', await order());
    const bBox = await rect(card(b.id)); const aBox = await rect(card(a.id));
    ok('Canvas: Bravo drawn one level below Alpha', bBox.t > aBox.b, `${bBox.t} vs ${aBox.b}`);

    await page.hover(card(b.id));
    await page.click(`${card(b.id)} .move-up`);
    await page.waitForTimeout(1000);
    ok('Bravo ↑ → reports to Root again', (await parentOf(b.id)) === root.id);
    ok('Bravo placed right after old boss → Alpha,Bravo,Charlie', (await order()) === 'Alpha,Bravo,Charlie', await order());

    await page.hover(card(b.id));
    await page.click(`${card(b.id)} .move-up`);
    await page.waitForTimeout(1000);
    ok('Bravo ↑ from level 1 → becomes a root', (await parentOf(b.id)) === null);
    ok('Root-level Bravo: no ↑ button', (await page.$(`${card(b.id)} .move-up`)) === null);
    const roots = (await api('GET', `/maps/${map.id}`)).data.people.filter(p => !p.parentId).sort((x, y) => x.sortOrder - y.sortOrder).map(p => p.name).join(',');
    ok('Bravo inserted right after Root among roots', roots === 'Root,Bravo', roots);
    await page.hover(card(b.id));
    await page.click(`${card(b.id)} .move-down`);
    await page.waitForTimeout(1000);
    ok('Bravo ↓ back under Root (left root sibling)', (await parentOf(b.id)) === root.id);
    ok('Move click does not open sidebar', (await page.$('.pm-sidebar.is-open')) === null);

    console.log('\n[§2 Existing actions still work]');
    await page.hover(card(a.id));
    await page.click(`${card(a.id)} .add-child`);
    ok('Bottom + opens PersonDialog (add child)', (await page.waitForSelector('.sapMDialog', { timeout: 6000 }).catch(() => null)) !== null);
    await page.locator('.sapMDialog button:has-text("Cancelar")').first().click();
    await page.waitForTimeout(500);
    await page.hover(card(a.id));
    await page.click(`${card(a.id)} .add-parent`);
    ok('Top + opens PersonDialog (add parent)', (await page.waitForSelector('.sapMDialog', { timeout: 6000 }).catch(() => null)) !== null);
    await page.locator('.sapMDialog button:has-text("Cancelar")').first().click();
    await page.waitForTimeout(500);

    console.log('\n[§2 Drag & drop unaffected]');
    const src = await (await page.$(card(c.id))).boundingBox();
    const dst = await (await page.$(card(a.id))).boundingBox();
    await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
    await page.mouse.down();
    await page.mouse.move(src.x + src.width / 2 + 20, src.y + src.height / 2, { steps: 3 });
    await page.mouse.move(dst.x + dst.width / 2, dst.y + dst.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(1500);
    const cParent = (await api('GET', `/maps/${map.id}`)).data.people.find(p => p.id === c.id).parentId;
    ok('Drag Charlie onto Alpha still reparents', cParent === a.id);
    ok('Only child: no ←/→/↓, but ↑ available', (await page.$(`${card(c.id)} .move-left, ${card(c.id)} .move-right, ${card(c.id)} .move-down`)) === null
      && (await page.$(`${card(c.id)} .move-up`)) !== null);
  } finally {
    await br.close();
    await api('DELETE', `/maps/${map.id}`);
  }
  console.log(`\n${'─'.repeat(50)}\nPatch 1: ${pass} passed, ${fail} failed`);
  if (errors.length) console.error('FAILED:', errors.join(', '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
