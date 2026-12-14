import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-api-'));
process.env.STUDIO_DATA_DIR = dir;
process.env.LLM_PROVIDER = 'offline';

const { createServer } = await import('../server/app.js');
let server;
let base;

before(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((r) => server.close(r));
  fs.rmSync(dir, { recursive: true, force: true });
});

const j = async (p, opts) => {
  const r = await fetch(base + p, opts);
  return { status: r.status, body: await r.json() };
};
const post = (p, body, method = 'POST') => j(p, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function gerar(input) {
  const r = await fetch(base + '/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) });
  const eventos = (await r.text()).trim().split('\n').map((l) => JSON.parse(l));
  return eventos;
}

test('GET /api/state devolve agentes, skills, marca, pilares e provedores', async () => {
  const { status, body } = await j('/api/state');
  assert.equal(status, 200);
  assert.equal(body.agents.length, 7);
  assert.equal(body.skills.length, 23);
  assert.ok(body.skills.every((x) => x.category));
  assert.equal(Object.keys(body.pilares).length, 8);
  assert.equal(body.providerPadrao, 'offline');
  assert.equal(body.marca.bordao, 'Estrutura, não postagem.');
});

test('POST /api/generate transmite os passos e termina com o post salvo', async () => {
  const ev = await gerar({ formato: 'carrossel', pilar: 'estrutura', tema: 'Teste de API', objetivo: 'leads', provider: 'offline' });
  const agentes = ev.filter((e) => e.type === 'step' && e.status === 'running').map((e) => e.agent);
  assert.deepEqual(agentes, ['estrategista', 'copywriter', 'diretor-de-arte', 'revisor-de-marca']);
  const fim = ev.at(-1);
  assert.equal(fim.type, 'done');
  assert.match(fim.post.id, /^\d{8}-\d{6}-teste-de-api$/);
  const lido = await j(`/api/posts/${fim.post.id}`);
  assert.equal(lido.status, 200);
  assert.equal(lido.body.tema, 'Teste de API');
});

test('PUT atualiza o post, GET lista, DELETE remove', async () => {
  const ev = await gerar({ formato: 'post', pilar: 'crm', tema: 'Editar depois', objetivo: 'educar', provider: 'offline' });
  const p = ev.at(-1).post;
  p.conteudo.slides[0].titulo = 'Título novo';
  p.status = 'aprovado';
  const put = await post(`/api/posts/${p.id}`, p, 'PUT');
  assert.equal(put.status, 200);
  assert.equal((await j(`/api/posts/${p.id}`)).body.conteudo.slides[0].titulo, 'Título novo');
  const lista = (await j('/api/posts')).body;
  assert.ok(lista.some((x) => x.id === p.id && x.status === 'aprovado'));
  assert.equal((await j(`/api/posts/${p.id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await j(`/api/posts/${p.id}`)).status, 404);
});

test('POST /api/review bloqueia promessa e limpa travessão', async () => {
  const conteudo = { slides: [{ tipo: 'capa', titulo: 'Oi \u2014 tudo', texto: '' }], legenda: 'Resultado garantido', hashtags: ['#a', '#b', '#c', '#d'] };
  const { body } = await post('/api/review', { conteudo, formato: 'post' });
  assert.equal(body.revisao.aprovado, false);
  assert.equal(body.conteudo.slides[0].titulo, 'Oi, tudo');
});

test('calendário: planejar, atualizar e remover item', async () => {
  const plano = await post('/api/calendar/plan', { inicio: '2026-12-14', semanas: 2, porSemana: 3 });
  assert.equal(plano.status, 200);
  const itens = plano.body.calendario.itens;
  assert.equal(itens.length, 6);
  const id = itens[0].id;
  assert.equal((await post(`/api/calendar/${id}`, { status: 'criado' }, 'PATCH')).status, 200);
  assert.equal((await j('/api/calendar')).body.itens.find((i) => i.id === id).status, 'criado');
  assert.equal((await j(`/api/calendar/${id}`, { method: 'DELETE' })).status, 200);
  assert.equal((await j('/api/calendar')).body.itens.length, 5);
  // um segundo planejamento não repete temas já planejados
  const segundo = await post('/api/calendar/plan', { inicio: '2026-12-14', semanas: 1, porSemana: 3 });
  const todos = segundo.body.calendario.itens.map((i) => i.tema.toLowerCase());
  assert.equal(new Set(todos).size, todos.length);
});

test('gerar a partir do calendário marca o item como criado', async () => {
  const cal = (await j('/api/calendar')).body.itens.find((i) => i.status === 'planejado');
  const ev = await gerar({ formato: cal.formato, pilar: cal.pilar, tema: cal.tema, objetivo: cal.objetivo, provider: 'offline', calItemId: cal.id });
  const item = (await j('/api/calendar')).body.itens.find((i) => i.id === cal.id);
  assert.equal(item.status, 'criado');
  assert.equal(item.postId, ev.at(-1).post.id);
});

test('estático: serve a página e bloqueia caminhos fora de web/', async () => {
  const home = await fetch(base + '/');
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Social Studio/);
  assert.equal((await fetch(base + '/..%2fpackage.json')).status, 404);
  assert.equal((await fetch(base + '/../package.json')).status, 404);
  assert.equal((await fetch(base + '/nao-existe.css')).status, 404);
});

test('ids de post inválidos não tocam o disco', async () => {
  assert.equal((await j('/api/posts/..%2f..%2fpackage')).status, 404);
  assert.equal((await post('/api/posts/abc', { x: 1 }, 'PUT')).status, 404);
});

test('GET /api/posts/:id/previa devolve o filme sem voz e rejeita o que não é reel', async () => {
  const ev = await gerar({ formato: 'reel', pilar: 'crm', objetivo: 'leads', tema: 'Planilha não é CRM', provider: 'offline', seed: 3 });
  const fim = ev.find((e) => e.tipo === 'fim' || e.post || e.id) || ev.at(-1);
  const id = (fim.post || fim).id || fim.id;
  const { status, body } = await j(`/api/posts/${id}/previa?cor=prata`);
  assert.equal(status, 200);
  assert.ok(body.dur > 10 && body.cenas.length >= 4);
  assert.ok(body.cenas.every((c) => c.t1 > c.t0 && !c.voz && c.plano.motion));
  assert.ok(body.cenas.filter((c) => c.plano.layout !== 'virada').every((c) => c.plano.tema === 'prata'));
  assert.equal((await j('/api/posts/inexistente/previa')).status, 404);
  const car = await gerar({ formato: 'carrossel', pilar: 'crm', objetivo: 'leads', tema: 'x', provider: 'offline', seed: 3 });
  const cf = car.find((e) => e.tipo === 'fim' || e.post || e.id) || car.at(-1);
  assert.equal((await j(`/api/posts/${(cf.post || cf).id || cf.id}/previa`)).status, 404);
});

test('prévia: página do filme e arquivos de apoio são servidos, sem sair da pasta', async () => {
  for (const f of ['index.html', 'film.js', 'render.js', 'assets/fonts/archivo.woff2']) {
    const r = await fetch(`${base}/film/${f}`);
    assert.equal(r.status, 200, f);
  }
  assert.equal((await fetch(`${base}/film/..%2Fserver%2Fapp.js`)).status, 404);
  assert.equal((await fetch(`${base}/film/assets/..%2F..%2Fpackage.json`)).status, 404);
});

test('GET /api/calendar.ics exporta o calendário em formato de agenda', async () => {
  await post('/api/calendar/plan', { inicio: '2026-03-02', semanas: 1, porSemana: 2, provider: 'offline' });
  const r = await fetch(`${base}/api/calendar.ics`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/calendar/);
  const txt = await r.text();
  assert.match(txt, /^BEGIN:VCALENDAR\r\n/);
  assert.ok((txt.match(/BEGIN:VEVENT/g) || []).length >= 2);
  assert.match(txt, /DTSTART;VALUE=DATE:2026030\d/);
  assert.ok(!/[\u2013\u2014]/.test(txt));
  assert.ok(txt.split('\r\n').every((l) => l.length <= 75));
});
