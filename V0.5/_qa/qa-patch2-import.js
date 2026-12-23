/** QA Patch 2 — Importar Powermap (skill account-powermap markdown → full map) */
const { chromium } = require('playwright');
const API = 'http://localhost:3001/api';
const BASE = 'http://localhost:8080/index.html';
let pass = 0, fail = 0; const errors = [];
const ok = (l, c, d) => { if (c) { console.log('  ✓', l); pass++; } else { console.error('  ✗', l, d || ''); fail++; errors.push(l); } };
const api = async (m, p) => (await fetch(API + p, { method: m })).json();

// Rows deliberately out of order: id 7 (child of 9) appears before 9; 9's parent (2) after it
const MD = `# Powermap Acme Brasil — TI + Finanças | L1-L3

> **Empresa:** Acme Brasil S.A. (Grupo Acme) | **País/Unidade:** Brasil
> **Gerado:** 2026-12-23 | **Modo:** completo | **QA:** R1+R2

## Tabela Principal

| id | parent_id | nome | cargo_curto | cargo_completo | nivel | area | email | telefone | linkedin_url | foto_url | confianca |
|----|-----------|------|-------------|----------------|-------|------|-------|----------|--------------|----------|-----------|
| 1 | 0 | João Silva | CEO | CEO / Presidente | 1 | Executivo | joao@acme.example | N/A | https://linkedin.com/in/joao | https://unavatar.io/linkedin/joao | HIGH |
| 7 | 9 | Pedro Rocha | Ger. Infra | Gerente de Infraestrutura | 3 | TI |  | N/A | https://linkedin.com/in/pedro | N/A | LOW |
| 2 | 1 | Maria Santos | CFO | Diretora Financeira | 2 | Finanças | N/A | +55 11 99999-0000 | https://linkedin.com/in/maria | N/A | HIGH |
| 9 | 1 | Ana <b>Lima</b> | CIO | Chief Information Officer | 2 | TI | N/A | N/A | javascript:alert(1) | N/A | MED |
| 3 | 2 | Carlos Mendes | Controller | Controller Corporativo | 3 | Finanças | N/A | N/A | N/A | N/A | MED |
| 4 | 2 | Beatriz Alves |  | Diretora de Compras | 3 | Suprimentos | N/A | N/A | N/A | N/A | HIGH |
| 5 | 99 | Órfão Teste | Consultor | Consultor externo | 2 | Externo | N/A | N/A | N/A | N/A | LOW |

## Notas
Texto depois da tabela que não deve ser lido.
`;

(async () => {
  const before = new Set((await api('GET', '/maps')).data.map(m => m.id));
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1400, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('dialog', d => { pageErrors.push('JS dialog: ' + d.message()); d.dismiss(); });
  let newMapId = null;
  try {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForSelector('.pm-home-card, .sapMIllustratedMessage', { timeout: 15000 });

    console.log('\n[Botão + dialog]');
    const btn = page.locator('button:has-text("Importar Powermap")');
    ok('Botão "Importar Powermap" na Home', await btn.count() === 1);
    await btn.click();
    const ta = page.locator('.sapMDialog textarea');
    await ta.waitFor({ timeout: 8000 });
    ok('Dialog abre com textarea', await ta.count() === 1);
    const importBtn = page.locator('.sapMDialog .sapMDialogFooter button:has-text("Importar")');
    ok('Importar desabilitado sem conteúdo', await importBtn.isDisabled());

    console.log('\n[Texto inválido]');
    await ta.fill('isso não é um powermap\n| a | b |');
    await page.waitForTimeout(900);
    const errStrip = page.locator('.sapMDialog .sapMMsgStripError');
    ok('Erro claro para texto sem tabela', await errStrip.isVisible() && (await errStrip.innerText()).includes('Tabela Principal'), await errStrip.innerText().catch(() => ''));
    ok('Importar continua desabilitado', await importBtn.isDisabled());

    console.log('\n[Drop zone do arquivo .md]');
    const zone = page.locator('.sapMDialog .pm-import-dropzone');
    ok('Drop zone abaixo da textarea', await zone.count() === 1 && (await zone.boundingBox()).y > (await ta.boundingBox()).y);
    const drop = (sel, name, content) => page.evaluate(([sel, name, content]) => {
      const el = document.querySelector(sel);
      const dt = new DataTransfer();
      dt.items.add(new File([content], name, { type: 'text/markdown' }));
      el.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
      const over = document.querySelector('.pm-import-dropzone').classList.contains('is-over');
      const ev = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt });
      el.dispatchEvent(ev);
      return { over, prevented: ev.defaultPrevented };
    }, [sel, name, content]);

    const r1 = await drop('.pm-import-dropzone', 'acme.md', MD);
    ok('Highlight ao arrastar sobre a zona', r1.over);
    await page.waitForTimeout(400);
    ok('Drop do .md preenche a textarea', (await ta.inputValue()).includes('| id | parent_id |'));
    ok('Drop gera preview na hora (sem esperar debounce)', /PESSOAS\s*7/i.test(await page.locator('.pm-import-summary').innerText().catch(() => '')));
    ok('Zona mostra nome do arquivo', (await zone.innerText()).includes('acme.md') && await zone.evaluate(e => e.classList.contains('has-file')));

    await drop('.pm-import-dropzone', 'relatorio.pdf', '%PDF');
    await page.waitForTimeout(300);
    ok('Arquivo .pdf rejeitado com erro claro', (await errStrip.innerText().catch(() => '')).includes('relatorio.pdf'));

    const outside = await drop('.sapMDialog .sapMDialogTitleGroup, .sapMDialog header, .sapMDialog', 'x.md', 'nada');
    ok('Drop fora da zona não abre o arquivo no navegador', outside.prevented);

    const tmpMd = require('path').join(require('os').tmpdir(), 'qa-acme-powermap.md');
    require('fs').writeFileSync(tmpMd, MD);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), zone.click()]);
    ok('Clique na zona abre o seletor de arquivo (.md)', !!chooser);
    await chooser.setFiles(tmpMd);
    await page.waitForTimeout(500);
    ok('Arquivo escolhido carrega e gera preview', (await zone.innerText()).includes('qa-acme-powermap.md') && !(await errStrip.isVisible()));
    await ta.fill('');
    await page.waitForTimeout(700);

    console.log('\n[Markdown válido → preview]');
    await ta.fill(MD);
    await page.waitForTimeout(900);
    ok('Erro some com markdown válido', !(await errStrip.isVisible()));
    const preview = page.locator('.sapMDialog .pm-import-preview');
    await preview.waitFor({ timeout: 5000 });
    const summary = await page.locator('.pm-import-summary').innerText();
    ok('Preview: empresa', summary.includes('Acme Brasil S.A. (Grupo Acme)'), summary);
    ok('Preview: nome do mapa', summary.includes('Powermap Acme Brasil — TI + Finanças | L1-L3'));
    ok('Preview: 7 pessoas', /PESSOAS\s*7/i.test(summary), summary);
    ok('Preview: níveis ordenados', summary.includes('L1: 1 · L2: 3 · L3: 3'), summary);
    const tags = await page.$$eval('.pm-import-tag', els => els.map(e => e.textContent));
    ok('Preview: áreas viram tags', ['Executivo', 'TI', 'Finanças', 'Suprimentos', 'Externo'].every(t => tags.includes(t)), tags.join());
    ok('Preview: avatar com foto', (await page.$$('.pm-import-avatar')).length === 1);
    ok('Preview: badges de confiança', (await page.$$('.pm-conf-high')).length === 3 && (await page.$$('.pm-conf-low')).length === 2);
    ok('Preview: HTML do nome é escapado', (await page.$$('.pm-import-person-info b')).length === 0
      && (await page.locator('.pm-import-person-info strong', { hasText: 'Ana <b>Lima</b>' }).count()) === 1);
    ok('Texto depois da tabela ignorado', !(await preview.innerText()).includes('Notas'));
    const order = await page.$$eval('.pm-import-person-info strong', els => els.map(e => e.textContent));
    ok('Preview em ordem de árvore (cada um abaixo do chefe)',
      order.join('|') === 'João Silva|Maria Santos|Carlos Mendes|Beatriz Alves|Ana <b>Lima</b>|Pedro Rocha|Órfão Teste', order.join('|'));
    const pad = await page.$$eval('.pm-import-person', els => els.map(e => parseInt(e.style.paddingLeft, 10)));
    ok('Preview: recuo por profundidade real', pad.join() === '12,32,52,52,32,52,12', pad.join());
    ok('Importar habilitado', await importBtn.isEnabled());

    console.log('\n[Confirmar import]');
    await importBtn.click();
    await page.waitForURL(/#\/maps\//, { timeout: 20000 });
    newMapId = page.url().split('/maps/')[1];
    ok('Navega para o mapa criado', !!newMapId && !before.has(newMapId));
    await page.waitForSelector('.person-card', { timeout: 15000 });
    await page.waitForTimeout(1200);
    ok('7 cards renderizados', (await page.$$('.person-card')).length === 7);

    const map = (await api('GET', `/maps/${newMapId}`)).data;
    const P = Object.fromEntries(map.people.map(p => [p.name, p]));
    ok('Mapa: nome/empresa/descrição', map.name === 'Powermap Acme Brasil — TI + Finanças | L1-L3' && map.companyName === 'Acme Brasil S.A. (Grupo Acme)' && map.description === 'Importado da skill account-powermap');
    ok('Mapa: tags = áreas', ['Executivo', 'TI', 'Finanças', 'Suprimentos', 'Externo'].every(t => map.tags.includes(t)), JSON.stringify(map.tags));
    ok('Hierarquia: CEO é raiz', P['João Silva'].parentId === null);
    ok('Hierarquia: CFO → CEO', P['Maria Santos'].parentId === P['João Silva'].id);
    ok('Hierarquia: CIO → CEO', P['Ana <b>Lima</b>'].parentId === P['João Silva'].id);
    ok('Hierarquia: filho antes do pai no markdown (Pedro → CIO)', P['Pedro Rocha'].parentId === P['Ana <b>Lima</b>'].id);
    ok('Hierarquia: Controller e Compras → CFO', P['Carlos Mendes'].parentId === P['Maria Santos'].id && P['Beatriz Alves'].parentId === P['Maria Santos'].id);
    ok('Pai inexistente (99) → vira raiz', P['Órfão Teste'].parentId === null);
    ok('Ordem dos irmãos segue o markdown (CFO antes do CIO)', P['Maria Santos'].sortOrder < P['Ana <b>Lima</b>'].sortOrder);
    ok('Campos: email/telefone, N/A e célula vazia viram null', P['João Silva'].email === 'joao@acme.example' && P['Maria Santos'].phone === '+55 11 99999-0000'
      && P['Maria Santos'].email === null && P['Pedro Rocha'].email === null);
    ok('Campos: linkedin e foto', P['João Silva'].linkedinUrl === 'https://linkedin.com/in/joao' && P['João Silva'].photoUrl === 'https://unavatar.io/linkedin/joao');
    ok('URL javascript: descartada', P['Ana <b>Lima</b>'].linkedinUrl === null);
    ok('cargo_curto vazio → usa cargo_completo', P['Beatriz Alves'].role === 'Diretora de Compras');
    ok('Notas: cargo completo + área + confiança', P['Maria Santos'].notes === 'Cargo completo: Diretora Financeira\nÁrea: Finanças\nConfiança (account-powermap): HIGH', JSON.stringify(P['Maria Santos'].notes));
    ok('Notas: cargo completo omitido quando igual ao cargo', P['Beatriz Alves'].notes === 'Área: Suprimentos\nConfiança (account-powermap): HIGH', JSON.stringify(P['Beatriz Alves'].notes));
    ok('Card mostra indicador de notas', (await page.$(`.person-card[data-id="${P['Maria Santos'].id}"] .person-card__note-indicator`)) !== null);
    ok('Card com foto usa a URL do LinkedIn/unavatar', (await page.$eval(`.person-card[data-id="${P['João Silva'].id}"] img.person-card__photo`, e => e.getAttribute('src')).catch(() => '')) === 'https://unavatar.io/linkedin/joao');

    const cards = await page.$$eval('.person-card', els => els.map(e => ({ n: e.dataset.name, y: Math.round(e.getBoundingClientRect().y) })));
    const y = n => cards.find(c => c.n === n).y;
    ok('Árvore: 3 níveis visuais', y('João Silva') < y('Maria Santos') && y('Maria Santos') < y('Carlos Mendes') && y('Ana <b>Lima</b>') < y('Pedro Rocha'));

    console.log('\n[Home mostra o mapa importado com tags]');
    await page.goto(BASE, { waitUntil: 'networkidle' });
    const card = page.locator('.pm-home-card', { hasText: 'Powermap Acme Brasil' });
    await card.waitFor({ timeout: 10000 });
    const chips = await card.locator('.pm-tag-chip').allInnerTexts();
    ok('Card na Home exibe as tags de área', chips.some(c => c.includes('TI')) && chips.some(c => c.includes('Finanças')), chips.join());

    ok('Sem erros JS / alert', pageErrors.length === 0, pageErrors.join(' | '));
  } finally {
    await br.close();
    for (const m of (await api('GET', '/maps')).data) if (!before.has(m.id)) await api('DELETE', `/maps/${m.id}`);
  }
  console.log(`\n${'─'.repeat(50)}\nPatch 2: ${pass} passed, ${fail} failed`);
  if (errors.length) console.error('FAILED:', errors.join(', '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
