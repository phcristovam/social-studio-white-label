import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './util.js';
import { createStudio } from './pipeline.js';
import { listProviders } from './llm.js';
import { createTrends } from './trends.js';
import { createVideoService, verificarAmbiente, VOZES } from './video.js';
import { calendarioIcs } from './ics.js';
import { aplicarSetup, carregarCategorias, estaConfigurada, BRAND_DIR, ASSETS_DIR } from './marca.js';
import { aplicarMarca } from './registry.js';
import { chat as chatLLM, resolveProvider } from './llm.js';
import * as store from './store.js';

const WEB = path.join(ROOT, 'web');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

export function createServer({ brandDir = BRAND_DIR, assetsDir = ASSETS_DIR, fetchFn = fetch, chatFn = null } = {}) {
  const studio = createStudio({ brandDir });
  const trends = createTrends({ brand: studio.brand });
  const video = createVideoService({ store, brand: studio.brand });

  const json = (res, code, data) => {
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(data));
  };

  const body = (req) =>
    new Promise((resolve, reject) => {
      let raw = '';
      req.on('data', (d) => {
        raw += d;
        if (raw.length > 4e6) reject(new Error('Corpo grande demais'));
      });
      req.on('end', () => {
        try {
          resolve(raw ? JSON.parse(raw) : {});
        } catch {
          reject(new Error('JSON inválido'));
        }
      });
    });

  async function api(req, res, url) {
    const p = url.pathname;
    const m = req.method;

    if (p === '/api/setup' && m === 'GET') {
      const cfg = carregarCategorias();
      const prov = await listProviders();
      return json(res, 200, {
        configurado: estaConfigurada(studio.brand),
        categorias: Object.entries(cfg.categorias).map(([id, c]) => ({ id, nome: c.nome, cliente: c.cliente, publico: c.publico, servicosSugeridos: c.servicosSugeridos, aviso: c.aviso || '' })),
        paletas: cfg.paletas,
        fontes: cfg.fontes,
        ia: prov.padrao && prov.padrao !== 'offline' ? prov.padrao : null,
        marca: estaConfigurada(studio.brand) ? studio.brand.marca : null,
      });
    }

    if (p === '/api/setup' && m === 'POST') {
      const input = await body(req);
      const prov = input.usarIA ? await resolveProvider(input.provider) : 'offline';
      const r = await aplicarSetup(input, { brandDir, assetsDir, fetchFn, chat: prov !== 'offline' ? (args) => (chatFn || chatLLM)(prov, args) : null });
      if (!r.ok) return json(res, 400, { erros: r.erros, avisos: r.avisos });
      studio.reloadBrand(brandDir);
      return json(res, 200, { ok: true, avisos: r.avisos, origemPilares: r.origemPilares, pilares: Object.values(r.pilares).map((x) => x.nome) });
    }

    if (!estaConfigurada(studio.brand) && ['/api/generate', '/api/review', '/api/trends', '/api/calendar/plan'].includes(p) || (!estaConfigurada(studio.brand) && /^\/api\/posts\/[a-z0-9-]+\/(video|previa)$/.test(p))) {
      return json(res, 409, { erro: 'Configure a marca primeiro (assistente de instalação).', configurar: true });
    }

    if (p === '/api/state' && m === 'GET') {
      const prov = await listProviders();
      return json(res, 200, {
        configurado: estaConfigurada(studio.brand),
        versao: JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version,
        providers: prov.providers,
        providerPadrao: prov.padrao,
        agents: studio.agents.map((a) => ({ ...a, body: aplicarMarca(a.body, studio.brand.marca), description: aplicarMarca(a.description, studio.brand.marca) })),
        skills: studio.skills.map((k) => ({ ...k, body: aplicarMarca(k.body, studio.brand.marca), description: aplicarMarca(k.description, studio.brand.marca) })),
        marca: studio.brand.marca,
        pilares: studio.brand.pilares,
        vozes: Object.entries(VOZES).map(([id, v]) => ({ id, nome: v.nome })),
      });
    }

    if (p === '/api/generate' && m === 'POST') {
      const input = await body(req);
      input.recentes = store.listPosts().slice(0, 12).map((x) => ({ gancho: x.conteudo?.slides?.[0]?.titulo || '', estrutura: x.conteudo?.estrutura || '' }));
      res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
      const send = (o) => res.write(JSON.stringify(o) + '\n');
      try {
        const post = await studio.createContent(input, { emit: send });
        store.savePost(post);
        if (input.calItemId) store.patchCalendarItem(input.calItemId, { status: 'criado', postId: post.id });
        send({ type: 'done', post });
      } catch (e) {
        send({ type: 'error', message: e.message });
      }
      return res.end();
    }

    if (p === '/api/trends' && m === 'POST') return json(res, 200, await trends.suggest(await body(req)));

    if (p === '/api/review' && m === 'POST') {
      const { conteudo, formato } = await body(req);
      return json(res, 200, studio.reviewContent(conteudo || {}, formato));
    }

    if (p === '/api/posts' && m === 'GET') return json(res, 200, store.listPosts());

    const pv = p.match(/^\/api\/posts\/([a-z0-9-]+)\/previa$/);
    if (pv && m === 'GET') {
      const cor = url.searchParams.get('cor') || 'auto';
      const c = video.previa(pv[1], ['veludo', 'prata', 'ambar'].includes(cor) ? cor : 'auto');
      return c ? json(res, 200, c) : json(res, 404, { erro: 'Esse conteúdo não é um reel com cenas.' });
    }

    if (p === '/api/calendar.ics' && m === 'GET') {
      const ics = calendarioIcs(store.getCalendar(), studio.brand);
      res.writeHead(200, { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="calendario-de-conteudo.ics"', 'cache-control': 'no-cache' });
      return res.end(ics);
    }

    const vm = p.match(/^\/api\/posts\/([a-z0-9-]+)\/video$/);
    if (vm) {
      if (m === 'GET') {
        const e = video.estado(vm[1]);
        return json(res, 200, { estado: e, ambiente: verificarAmbiente() });
      }
      if (m === 'POST') {
        const input = await body(req);
        try {
          return json(res, 202, { estado: video.iniciar(vm[1], input), ambiente: [] });
        } catch (e) {
          return json(res, 409, { erro: e.message });
        }
      }
    }

    const fm = p.match(/^\/api\/videos\/([a-z0-9-]+)\/(reel\.mp4|poster\.jpg|reel\.srt)$/);
    if (fm && m === 'GET') {
      const f = video.arquivo(fm[1], fm[2]);
      if (!f) return json(res, 404, { erro: 'Arquivo não encontrado' });
      const size = fs.statSync(f).size;
      const tipo = { '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.srt': 'text/plain; charset=utf-8' }[path.extname(f)];
      const baixar = url.searchParams.get('baixar') ? { 'content-disposition': `attachment; filename="${fm[1]}${path.extname(f)}"` } : {};
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (range && tipo === 'video/mp4') {
        const ini = range[1] ? Number(range[1]) : 0;
        const fim = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
        res.writeHead(206, { 'content-type': tipo, 'content-range': `bytes ${ini}-${fim}/${size}`, 'accept-ranges': 'bytes', 'content-length': fim - ini + 1, ...baixar });
        return fs.createReadStream(f, { start: ini, end: fim }).pipe(res);
      }
      res.writeHead(200, { 'content-type': tipo, 'content-length': size, 'accept-ranges': 'bytes', 'cache-control': 'no-cache', ...baixar });
      return fs.createReadStream(f).pipe(res);
    }

    const pm = p.match(/^\/api\/posts\/([a-z0-9-]+)$/);
    if (pm) {
      if (m === 'GET') {
        const post = store.getPost(pm[1]);
        return post ? json(res, 200, post) : json(res, 404, { erro: 'Post não encontrado' });
      }
      if (m === 'PUT') {
        const post = await body(req);
        post.id = pm[1];
        if (!store.getPost(pm[1])) return json(res, 404, { erro: 'Post não encontrado' });
        return json(res, 200, store.savePost(post));
      }
      if (m === 'DELETE') return store.deletePost(pm[1]) ? json(res, 200, { ok: true }) : json(res, 404, { erro: 'Post não encontrado' });
    }

    if (p === '/api/calendar' && m === 'GET') return json(res, 200, store.getCalendar());

    if (p === '/api/calendar/plan' && m === 'POST') {
      const input = await body(req);
      const atual = store.getCalendar().itens.map((i) => i.tema);
      const posts = store.listPosts().map((x) => x.tema);
      const plano = await studio.planCalendar({ ...input, historico: [...atual, ...posts] });
      return json(res, 200, { calendario: store.addCalendarItems(plano.itens), provider: plano.provider });
    }

    const cm = p.match(/^\/api\/calendar\/([a-z0-9]+)$/);
    if (cm) {
      if (m === 'PATCH') {
        const item = store.patchCalendarItem(cm[1], await body(req));
        return item ? json(res, 200, item) : json(res, 404, { erro: 'Item não encontrado' });
      }
      if (m === 'DELETE') return store.removeCalendarItem(cm[1]) ? json(res, 200, { ok: true }) : json(res, 404, { erro: 'Item não encontrado' });
    }

    return json(res, 404, { erro: 'Rota não encontrada' });
  }

  /** Página do filme (prévia animada): usa o mesmo film.js e render.js da produção do vídeo. */
  function serveFilm(res, url) {
    const rel = decodeURIComponent(url.pathname).replace(/^\/film\//, '');
    const FILM = path.join(ROOT, 'reel', 'film');
    const file = rel === 'index.html' || rel === 'film.js'
      ? path.join(FILM, rel)
      : rel === 'render.js' || rel.startsWith('assets/') ? path.join(WEB, rel) : null;
    const base = rel.startsWith('assets/') ? path.join(WEB, 'assets') : rel === 'render.js' ? WEB : FILM;
    if (!file || !path.normalize(file).startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Não encontrado');
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    return fs.createReadStream(file).pipe(res);
  }

  function serveStatic(req, res, url) {
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.normalize(path.join(WEB, rel));
    if (!file.startsWith(WEB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Não encontrado');
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (url.pathname.startsWith('/film/')) return serveFilm(res, url);
      return serveStatic(req, res, url);
    } catch (e) {
      if (!res.headersSent) json(res, 500, { erro: e.message });
      else res.end();
    }
  });
}
