/**
 * DOM Inspector — dumps relevant elements for QA selector debugging
 */
const { chromium } = require('playwright');
const API  = 'http://localhost:3001/api';
const BASE = 'http://localhost:8080/index.html';

async function apiReq(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(API + path, opts);
  return r.json();
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  await page.goto(BASE, { timeout: 30000 });
  await page.waitForFunction(() => sap?.ui?.getCore()?.isInitialized(), { timeout: 20000 });
  await page.waitForTimeout(2000);

  // Create a map with tags to inspect
  const mapData = await apiReq('POST', '/maps', { name: 'Inspect Map', companyName: 'Corp', tags: ['inspect-tag'] });
  const mapId = mapData.data?.id;
  await page.reload({ timeout: 10000 });
  await page.waitForFunction(() => sap?.ui?.getCore()?.isInitialized(), { timeout: 20000 });
  await page.waitForTimeout(2000);

  // ── Home header area ──────────────────────────────────────────────
  console.log('\n=== Header children ===');
  const headerHtml = await page.$eval('.sapMBarRight, .sapMPageHeader, .sapMIBar, .sapMBar', el => el.outerHTML).catch(() => 'NOT FOUND');
  console.log(headerHtml.substring(0, 2000));

  // ── GridList items ────────────────────────────────────────────────
  console.log('\n=== First GridList item inner HTML ===');
  const firstItem = await page.$eval('ul.sapFGridList li:first-child, [class*="GridList"] [class*="GridListItem"]:first-child', el => el.outerHTML).catch(() => 'NOT FOUND');
  console.log(firstItem.substring(0, 3000));

  // ── Open dialog ───────────────────────────────────────────────────
  await page.click('.sapMBtnEmphasized').catch(() => {});
  await page.waitForTimeout(800);

  console.log('\n=== Dialog inner HTML ===');
  const dialogHtml = await page.$eval('.sapMDialog', el => el.innerHTML).catch(() => 'NOT FOUND');
  console.log(dialogHtml.substring(0, 5000));

  // Cleanup
  await browser.close();
  if (mapId) await apiReq('DELETE', `/maps/${mapId}`);
}

run().catch(err => console.error('FATAL:', err.message));
