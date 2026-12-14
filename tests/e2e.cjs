// Teste ponta a ponta do estúdio no navegador (Chromium headless).
// Uso: PLAYWRIGHT_CORE=<caminho do playwright-core> node tests/e2e.cjs [url] [pasta-de-prints]
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

function shell() {
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  if (!fs.existsSync(base)) return undefined;
  for (const d of fs.readdirSync(base).filter((x) => x.startsWith('chromium_headless_shell-')).sort().reverse()) {
    const exe = path.join(base, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
    if (fs.existsSync(exe)) return exe;
  }
  return undefined;
}

const URL = process.argv[2] || 'http://127.0.0.1:4300/';
const OUT = process.argv[3] || path.join(process.cwd(), 'shots');
fs.mkdirSync(OUT, { recursive: true });

const resultados = [];
const check = (nome, ok, extra = '') => {
  resultados.push(ok);
  console.log(`${ok ? 'PASSOU' : 'FALHOU'}  ${nome}${extra ? '  ' + extra : ''}`);
};

(async () => {
  const browser = await chromium.launch({ executablePath: shell() });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));

  await page.goto(URL, { waitUntil: 'networkidle' });
  check('abre a tela Criar', await page.$eval('#v-criar', (e) => e.classList.contains('on')));
  check('lista 8 pilares', (await page.$$eval('#f-pilar option', (o) => o.length)) === 8);

  // Sem tema: não pode gerar
  await page.click('#btn-criar');
  check('exige o tema', (await page.$eval('#toast', (t) => !t.hidden && /tema/i.test(t.textContent))));

  // Carrossel
  await page.selectOption('#f-pilar', 'estrutura');
  await page.fill('#f-tema', 'Leads que somem depois do primeiro contato');
  await page.selectOption('#f-objetivo', 'leads');
  await page.click('#btn-criar');
  await page.waitForSelector('#stage:not([hidden])', { timeout: 20000 });
  await page.waitForTimeout(500);
  const nThumbs = await page.$$eval('#filmstrip button', (b) => b.length);
  check('carrossel com 7 slides', nThumbs === 7, `slides=${nThumbs}`);
  const pixels = await page.$eval('#canvas', (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let claros = 0;
    for (let i = 0; i < d.length; i += 4 * 97) if (d[i] > 150) claros++;
    return claros;
  });
  check('canvas desenhou a capa (texto visível)', pixels > 50, `px claros=${pixels}`);
  const passos = await page.$$eval('#team li', (l) => l.map((x) => x.className));
  check('os 4 agentes terminaram', passos.length === 4 && passos.every((c) => c === 'done'), passos.join(','));
  await page.screenshot({ path: path.join(OUT, '01-carrossel.png') });

  // Navegação entre slides + edição ao vivo
  await page.click('#next');
  await page.click('#next');
  check('seta próximo avança', (await page.textContent('#slide-pos')).includes('Slide 3 de 7'));
  await page.fill('#ed-slide textarea >> nth=0', 'Título editado pelo teste \u2014 com travessão');
  const tituloEd = await page.$eval('#ed-slide textarea', (t) => t.value);
  check('travessão digitado é trocado na hora', !/[\u2013\u2014]/.test(tituloEd), tituloEd);
  await page.waitForTimeout(1500);
  const salvo = await page.textContent('#save-state');
  check('salva sozinho', /salvo/i.test(salvo), salvo);
  const id = await page.evaluate(async () => (await (await fetch('/api/posts')).json())[0].id);
  const noDisco = await page.evaluate(async (i) => (await (await fetch('/api/posts/' + i)).json()).conteudo.slides[2].titulo, id);
  check('edição chegou ao arquivo', noDisco.startsWith('Título editado'), noDisco);

  // Promessa de resultado deve bloquear
  await page.fill('#ed-legenda', 'Resultado garantido em 30 dias');
  await page.waitForTimeout(1500);
  const bloq = await page.textContent('#rev-pill');
  check('revisão bloqueia promessa', /bloqueio/.test(bloq), bloq);
  await page.click('#btn-aprovar');
  check('não aprova com bloqueio', /bloqueios/i.test(await page.textContent('#toast')) && /Rascunho/.test(await page.textContent('#post-status')));
  await page.fill('#ed-legenda', 'Legenda corrigida pelo teste. Link na bio.');
  await page.waitForTimeout(1500);
  await page.click('#btn-aprovar');
  await page.waitForTimeout(800);
  check('aprova depois de corrigir', /Aprovado/.test(await page.textContent('#post-status')));

  // Download do zip
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#btn-baixar')]);
  const zipPath = path.join(OUT, 'teste.zip');
  await dl.saveAs(zipPath);
  const zipSize = fs.statSync(zipPath).size;
  check('baixa .zip com os slides', zipSize > 20000, `${zipSize} bytes`);

  // Reel
  await page.click('input[name=formato][value=reel]', { force: true });
  await page.fill('#f-tema', 'Planilha não é CRM');
  await page.selectOption('#f-pilar', 'crm');
  await page.click('#btn-criar');
  await page.waitForFunction(() => document.querySelectorAll('.cena').length > 0, null, { timeout: 20000 });
  check('reel com cenas', (await page.$$eval('.cena', (c) => c.length)) === 6);
  check('reel termina com CTA', (await page.$$eval('.cena h4', (h) => h.at(-1).textContent)).startsWith('Cta'));
  await page.screenshot({ path: path.join(OUT, '02-reel.png') });

  // Post
  await page.click('input[name=formato][value=post]', { force: true });
  await page.fill('#f-tema', 'Estrutura vence volume');
  await page.selectOption('#f-pilar', 'estrutura');
  await page.click('#btn-criar');
  await page.waitForFunction(() => document.querySelectorAll('#filmstrip button').length === 1, null, { timeout: 20000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, '03-post.png') });
  check('post tem 1 slide', true);

  // Biblioteca
  await page.click('[data-view=biblioteca]');
  await page.waitForSelector('#lib-grid .card');
  const cards = await page.$$eval('#lib-grid .card', (c) => c.length);
  check('biblioteca lista os 3 conteúdos', cards >= 3, `cards=${cards}`);
  await page.screenshot({ path: path.join(OUT, '04-biblioteca.png') });
  await page.click('#lib-grid .card .btn-ghost >> nth=0');
  await page.waitForSelector('#v-criar.on');
  check('abrir da biblioteca volta ao editor', await page.$eval('#stage', (s) => !s.hidden));

  // Calendário
  await page.click('[data-view=calendario]');
  await page.click('#btn-plan');
  await page.waitForSelector('.item', { timeout: 15000 });
  const itens = await page.$$eval('.item', (i) => i.length);
  check('calendário planeja 2 semanas x 3 posts', itens >= 6, `itens=${itens}`);
  await page.screenshot({ path: path.join(OUT, '05-calendario.png'), fullPage: true });
  await page.click('.item .btn-amber >> nth=0');
  await page.waitForSelector('#v-criar.on');
  await page.waitForFunction(() => document.querySelector('#btn-criar').textContent === 'Criar com a equipe', null, { timeout: 20000 });
  await page.click('[data-view=calendario]');
  await page.waitForSelector('.item.criado');
  check('"Criar" do calendário gera e marca como criado', true);

  // Equipe e marca
  await page.click('[data-view=equipe]');
  check('equipe mostra 6 agentes e 20 skills', (await page.$$eval('#agentes .ag', (a) => a.length)) === 6 && (await page.$$eval('#skills .ag', (a) => a.length)) === 20);
  await page.screenshot({ path: path.join(OUT, '06-equipe.png'), fullPage: true });
  await page.click('[data-view=marca]');
  await page.screenshot({ path: path.join(OUT, '07-marca.png'), fullPage: true });

  // Mobile
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('[data-view=criar]');
  await page.waitForTimeout(400);
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  check('mobile sem rolagem horizontal', w[0] <= w[1], `scrollW=${w[0]} clientW=${w[1]}`);
  await page.screenshot({ path: path.join(OUT, '08-mobile.png') });

  check('zero erros no console', erros.length === 0, erros.join(' | '));
  await browser.close();
  const falhas = resultados.filter((r) => !r).length;
  console.log(`\n${resultados.length - falhas}/${resultados.length} verificações passaram`);
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.error('ERRO NO TESTE:', e.message);
  process.exit(2);
});
