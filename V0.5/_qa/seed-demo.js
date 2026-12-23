/** Seeds a fictional demo power map. Run: node _qa/seed-demo.js  (prod: API=https://powermap.cfapps.br10.hana.ondemand.com/api) */
const API = process.env.API || 'http://localhost:3001/api';
const post = async (path, body) => {
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(path + ': ' + (j.error || r.status));
  return j.data;
};

// [key, parentKey, name, role, status, profileType, contactQuality, contactQuality2, notes]
const PEOPLE = [
  ['ceo',   null,   'Helena Vasconcelos', 'CEO',                          'friend',   'results',  'some',       'optimal',    'Patrocinadora executiva da transformação. Quer ver ROI em 18 meses.'],
  ['cfo',   'ceo',  'Ricardo Almeida',    'CFO',                          'neutral',  'facts',    'some',       'optimal',    'Decisor econômico. Precisa de business case com payback claro.'],
  ['cio',   'ceo',  'Marina Toledo',      'CIO',                          'mentor',   'action',   'optimal',    null,         'Nossa champion. Lidera o programa de modernização S/4HANA.'],
  ['coo',   'ceo',  'Paulo Henrique Sá',  'COO',                          'opponent', 'results',  'to_improve', 'some',       'Teme impacto na operação durante a migração. Mostrar casos de go-live sem parada.'],
  ['chro',  'ceo',  'Juliana Prado',      'CHRO',                         'neutral',  'emotions', 'no_contact', 'some',       'Ainda não mapeada. Relevante para gestão da mudança.'],
  ['ctrl',  'cfo',  'Fernando Lima',      'Controller',                   'friend',   'facts',    'optimal',    null,         'Dor: fechamento mensal leva 12 dias.'],
  ['proc',  'cfo',  'Beatriz Nogueira',   'Diretora de Compras',          'neutral',  'facts',    'some',       'to_improve', 'Vai conduzir o processo de RFP. Sensível a preço.'],
  ['arch',  'cio',  'Thiago Ramos',       'Diretor de Arquitetura',       'mentor',   'facts',    'optimal',    null,         'Coach técnico. Valida a arquitetura BTP.'],
  ['basis', 'cio',  'Camila Duarte',      'Gerente SAP Basis',            'friend',   'action',   'optimal',    null,         ''],
  ['sec',   'cio',  'André Moreira',      'Head de Segurança da Informação', 'enemy', 'facts',    'to_improve', 'some',       'Bloqueador: prefere solução on-premise. Endereçar compliance e dados no Brasil.'],
  ['ops',   'coo',  'Rafael Coutinho',    'Diretor de Operações',         'opponent', 'action',   'some',       'to_improve', 'Aliado do COO. Apoio depende de piloto em uma planta.'],
  ['scm',   'coo',  'Larissa Fontes',     'Gerente de Supply Chain',      'friend',   'emotions', 'optimal',    null,         'Usuária-chave. Pode ser referência interna para o COO.'],
  ['hrbp',  'chro', 'Gustavo Pereira',    'HR Business Partner TI',       'neutral',  'emotions', 'no_contact', 'some',       ''],
];

(async () => {
  const map = await post('/maps', {
    name: 'Nordelta Energia — Transformação S/4HANA',
    companyName: 'Nordelta Energia S.A.',
    description: 'Mapa de poder demo (empresa fictícia) — oportunidade RISE with SAP + Signavio.',
    tags: ['demo', 'energia', 'rise'],
  });
  const ids = {};
  for (const [key, parentKey, name, role, status, profileType, contactQuality, contactQuality2, notes] of PEOPLE) {
    const slug = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]+/g, '.');
    const p = await post(`/maps/${map.id}/people`, {
      name, role, status, profileType, contactQuality, contactQuality2,
      notes: notes || null,
      parentId: parentKey ? ids[parentKey] : null,
      email: slug.replace(/\.$/, '') + '@nordelta.example',
    });
    ids[key] = p.id;
  }
  const appUrl = API.startsWith('http://localhost') ? 'http://localhost:8080/index.html' : API.replace(/\/api$/, '/');
  console.log('Demo map created:', `${appUrl}#/maps/${map.id}`);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
