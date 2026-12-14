import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DATA_DIR, ROOT, readJson, writeJson } from './util.js';
import { offlineAgents } from './offline.js';

/**
 * Produção do vídeo do reel com o Lemo-Opuscar (biblioteca de filmes feitos em código).
 * O roteiro vira um filme 1080 x 1920: cenas animadas com a identidade da marca instalada, locução em português,
 * trilha e efeitos sonoros originais, legenda e masterização em -14 LUFS.
 * Etapas: preparar, voz, linha do tempo, trilha, imagem, master, conferência.
 */

export const VOZES = {
  antonio: { id: 'pt-BR-AntonioNeural', nome: 'Antônio (masculina)' },
  francisca: { id: 'pt-BR-FranciscaNeural', nome: 'Francisca (feminina)' },
  thalita: { id: 'pt-BR-ThalitaMultilingualNeural', nome: 'Thalita (feminina)' },
  sem: { id: '', nome: 'Sem locução (só legenda e trilha)' },
};

export const ETAPAS = [
  { id: 'preparar', label: 'Preparar o projeto do filme' },
  { id: 'voz', label: 'Gravar a locução em português' },
  { id: 'tempo', label: 'Montar a linha do tempo' },
  { id: 'trilha', label: 'Compor trilha e efeitos' },
  { id: 'imagem', label: 'Renderizar as cenas' },
  { id: 'master', label: 'Masterizar o vídeo final' },
  { id: 'conferir', label: 'Conferir leitura e som' },
];

const safeId = (id) => /^[a-z0-9-]+$/.test(String(id));
const SEM_TRAVESSAO = (t) => String(t || '').replace(/\s*[\u2013\u2014]\s*/g, ', ');

/* ---------- planejamento (funções puras, testadas) ---------- */

/** Tempo mínimo para ler um texto na tela: letras ÷ 15 + 1,5 s (regra do Lemo-Opuscar). */
export const tempoDeLeitura = (texto) => String(texto || '').replace(/\s+/g, '').length / 15 + 1.5;

const palavrasDe = (t) => String(t || '').split(/\s+/).filter(Boolean);

/** Quebra a fala em blocos de legenda (3 a 5 palavras), preferindo cortar na pontuação. */
export function blocosDeLegenda(fala, t0, t1) {
  const w = palavrasDe(fala);
  if (!w.length) return [];
  const grupos = [];
  let atual = [];
  for (const p of w) {
    atual.push(p);
    const fim = /[.,;:!?]$/.test(p);
    if (atual.length >= 5 || (fim && atual.length >= 2) || (atual.length >= 4 && p.length > 7)) {
      grupos.push(atual);
      atual = [];
    }
  }
  if (atual.length) {
    if (atual.length === 1 && grupos.length) grupos[grupos.length - 1].push(...atual);
    else grupos.push(atual);
  }
  const pesos = grupos.map((g) => g.join(' ').length + 4);
  const soma = pesos.reduce((a, b) => a + b, 0);
  let t = t0;
  return grupos.map((g, i) => {
    const d = ((t1 - t0) * pesos[i]) / soma;
    const b = { t0: Number(t.toFixed(3)), t1: Number((t + d).toFixed(3)), text: g.join(' ') };
    t += d;
    return b;
  });
}

const OFFSET_VOZ = 0.45;

/** Linha do tempo: cada cena dura o que a voz pede, mas nunca menos que o tempo de leitura do texto da tela. */
export function montarLinhaDoTempo(cenas, plano, duracoes, { comVoz = true } = {}) {
  let t = 0;
  const out = cenas.map((c, i) => {
    const falaTxt = SEM_TRAVESSAO(c.fala);
    const estimada = palavrasDe(falaTxt).length / 2.7;
    const dv = duracoes?.[i] ?? estimada;
    const ehCta = c.tipo === 'cta';
    const dur = Math.max(2.8, OFFSET_VOZ + dv + (ehCta ? 2.4 : 0.55), tempoDeLeitura(c.tela) + 0.3, ehCta ? 4.2 : 0);
    const pl = plano?.cenas?.[i] || {};
    const cena = {
      tipo: c.tipo,
      tela: SEM_TRAVESSAO(c.tela),
      fala: falaTxt,
      t0: Number(t.toFixed(3)),
      t1: Number((t + dur).toFixed(3)),
      plano: { layout: pl.layout, tema: pl.tema, arte: pl.arte, destaque: pl.destaque || '', numero: pl.numero || '', motion: pl.motion, rotulos: pl.rotulos || [], itens: pl.itens || [] },
      chunks: blocosDeLegenda(falaTxt, t + OFFSET_VOZ, t + OFFSET_VOZ + dv),
    };
    if (comVoz) cena.voz = { arquivo: `c${i}.wav`, t: Number((t + OFFSET_VOZ).toFixed(3)), dur: Number(dv.toFixed(3)) };
    t += dur;
    return cena;
  });
  const tail = 1.0;
  if (out.length) out[out.length - 1].t1 = Number((out[out.length - 1].t1 + tail).toFixed(3));
  return { dur: Number((t + tail).toFixed(3)), cenas: out };
}

/** Garante que cada cena tenha um plano visual, mesmo se o usuário adicionou ou apagou cenas no editor. */
export const CORES = { auto: 'Automática', veludo: 'Fundo escuro', prata: 'Fundo claro', ambar: 'Cor de destaque' };

/** `cor` é a cor predominante escolhida pelo usuário: todas as cenas usam ela; só a virada inverte para dar impacto. */
export function aplicarCor(plano, cor) {
  if (!['veludo', 'prata', 'ambar'].includes(cor)) return plano;
  const virada = cor === 'ambar' ? 'veludo' : 'ambar';
  return {
    ...plano,
    dominante: cor,
    cenas: plano.cenas.map((c) => ({ ...c, tema: c.layout === 'virada' ? virada : cor })),
  };
}

export function planoCompleto(conteudo, pilar, brand, cor = 'auto') {
  const cenas = conteudo.cenas || [];
  const base = offlineAgents['diretor-de-video']({ cenas, pilar, seed: conteudo.seed, tema: conteudo.tema }, brand);
  const dado = conteudo.plano?.cenas || [];
  const plano = {
    ...base,
    ...(conteudo.plano || {}),
    cenas: cenas.map((_, i) => ({ ...base.cenas[i], ...(dado[i] || {}) })),
    musica: { ...base.musica, ...(conteudo.plano?.musica || {}) },
  };
  return aplicarCor(plano, cor);
}

export function legendaSrt(cenas) {
  return cenas.flatMap((c) => (c.chunks || []).map((b) => ({ t0: b.t0, t1: b.t1, text: b.text })));
}

/* ---------- execução ---------- */

function achaSh() {
  if (process.platform !== 'win32') return 'sh';
  const cand = ['C:/Program Files/Git/bin/sh.exe', 'C:/Program Files (x86)/Git/bin/sh.exe', path.join(os.homedir(), 'AppData/Local/Programs/Git/bin/sh.exe')];
  return cand.find((c) => fs.existsSync(c)) || 'sh';
}

export function defaultRun(cmd, args, { cwd, timeout = 900000, onLine, env } = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, windowsHide: true });
    let out = '';
    const timer = setTimeout(() => child.kill(), timeout);
    const feed = (d) => {
      const s = String(d);
      out += s;
      if (onLine) s.split(/\r?\n/).filter(Boolean).forEach(onLine);
    };
    child.stdout.on('data', feed);
    child.stderr.on('data', feed);
    child.on('error', (e) => {
      clearTimeout(timer);
      resolve({ code: 127, out: out + String(e.message) });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, out });
    });
  });
}

const fwd = (p) => p.replace(/\\/g, '/');

export function opuscarDir() {
  return process.env.OPUSCAR_DIR ? path.resolve(process.env.OPUSCAR_DIR) : path.join(os.homedir(), 'lemo-opuscar');
}

export function pythonDaBiblioteca(lib) {
  const win = path.join(lib, '.venv', 'Scripts', 'python.exe');
  const nix = path.join(lib, '.venv', 'bin', 'python');
  return fs.existsSync(win) ? win : nix;
}

export function verificarAmbiente(lib = opuscarDir()) {
  const falta = [];
  if (!fs.existsSync(path.join(lib, 'core', 'render', 'video.mjs'))) {
    falta.push(`Biblioteca Lemo-Opuscar não encontrada em ${lib}. Rode: git clone https://github.com/lemomo-ai/lemo-opuscar "${lib}" e depois "sh plugin/skills/lemo-opuscar/scripts/setup.sh deps" dentro dela.`);
  } else {
    if (!fs.existsSync(pythonDaBiblioteca(lib))) falta.push('Faltam as dependências da biblioteca (Python). Rode "sh plugin/skills/lemo-opuscar/scripts/setup.sh deps" dentro da pasta da biblioteca.');
    if (!fs.existsSync(path.join(lib, 'node_modules'))) falta.push('Faltam os pacotes Node da biblioteca. Rode "sh plugin/skills/lemo-opuscar/scripts/setup.sh deps".');
  }
  return falta;
}

export function createVideoService({ store, brand, run = defaultRun } = {}) {
  const raiz = path.join(DATA_DIR, 'videos');
  const jobs = new Map();
  let ocupado = null;

  const pasta = (id) => path.join(raiz, id);
  const arquivoEstado = (id) => path.join(pasta(id), 'estado.json');

  function novoEstado(id, opts) {
    return { id, status: 'rodando', voz: opts.voz, cor: opts.cor, comVoz: !!VOZES[opts.voz]?.id, etapas: ETAPAS.map((e) => ({ ...e, status: 'espera' })), log: [], iniciadoEm: new Date().toISOString() };
  }

  const salvar = (s) => {
    try {
      writeJson(arquivoEstado(s.id), s);
    } catch {
      /* pasta ainda não existe */
    }
  };

  function estado(id) {
    if (!safeId(id)) return null;
    if (jobs.has(id)) return jobs.get(id);
    const s = readJson(arquivoEstado(id), null);
    if (s && s.status === 'rodando') {
      s.status = 'erro';
      s.erro = 'A produção foi interrompida (o estúdio foi fechado). Tente de novo.';
    }
    return s;
  }

  async function produzir(s, post, opts) {
    const lib = opuscarDir();
    const proj = pasta(s.id);
    const etapa = (id) => s.etapas.find((e) => e.id === id);
    const log = (l) => {
      s.log.push(String(l).slice(0, 240));
      if (s.log.length > 60) s.log.shift();
    };
    const passo = async (id, fn) => {
      const e = etapa(id);
      e.status = 'rodando';
      salvar(s);
      const t0 = Date.now();
      try {
        const r = await fn();
        e.status = r?.aviso ? 'aviso' : 'ok';
        if (r?.aviso) {
          e.aviso = r.aviso;
          log(r.aviso);
        }
      } catch (err) {
        e.status = 'erro';
        e.aviso = err.message;
        throw err;
      } finally {
        e.ms = Date.now() - t0;
        salvar(s);
      }
    };
    const exec = async (cmd, args, o = {}) => {
      const r = await run(cmd, args, { cwd: lib, onLine: log, ...o });
      if (r.code !== 0) throw new Error(`${path.basename(cmd)} falhou (código ${r.code}): ${String(r.out).trim().split('\n').slice(-3).join(' | ').slice(0, 300)}`);
      return r;
    };

    const cenas = post.conteudo.cenas || [];
    const plano = planoCompleto({ ...post.conteudo, tema: post.tema }, post.pilar, brand, s.cor);
    let duracoes = null;
    let comVoz = s.comVoz;

    await passo('preparar', async () => {
      const falta = verificarAmbiente(lib);
      if (falta.length) throw new Error(falta.join(' '));
      if (!cenas.length) throw new Error('Este reel não tem cenas.');
      fs.rmSync(proj, { recursive: true, force: true });
      fs.mkdirSync(path.join(proj, 'out'), { recursive: true });
      for (const f of fs.readdirSync(path.join(ROOT, 'reel', 'film'))) fs.copyFileSync(path.join(ROOT, 'reel', 'film', f), path.join(proj, f));
      fs.copyFileSync(path.join(ROOT, 'reel', 'mix.py'), path.join(proj, 'mix.py'));
      fs.copyFileSync(path.join(ROOT, 'web', 'render.js'), path.join(proj, 'render.js'));
      fs.cpSync(path.join(ROOT, 'web', 'assets'), path.join(proj, 'assets'), { recursive: true });
      salvar(s);
    });

    await passo('voz', async () => {
      if (!comVoz) return { aviso: 'Sem locução: o vídeo sai com legenda e trilha.' };
      const dir = path.join(proj, 'voz');
      fs.mkdirSync(dir, { recursive: true });
      const linhas = cenas.map((c, i) => ({ id: `c${i}`, text: SEM_TRAVESSAO(c.fala), rate: opts.ritmo || '+4%' }));
      fs.writeFileSync(path.join(proj, 'lines.json'), JSON.stringify(linhas, null, 2));
      try {
        await exec(pythonDaBiblioteca(lib), [fwd(path.join(lib, 'core', 'tts', 'tts_zh.py')), fwd(path.join(proj, 'lines.json')), fwd(dir), '--voice', VOZES[s.voz].id]);
        const d = readJson(path.join(dir, 'dur.json'), {});
        duracoes = cenas.map((_, i) => d[`c${i}`] ?? null);
        if (duracoes.some((x) => !x)) throw new Error('faltou a duração de alguma fala');
      } catch (e) {
        comVoz = false;
        s.comVoz = false;
        duracoes = null;
        return { aviso: `A locução não foi gerada (${e.message.slice(0, 120)}). Segui sem voz, só com legenda e trilha.` };
      }
    });

    let linha;
    await passo('tempo', async () => {
      linha = montarLinhaDoTempo(cenas, plano, duracoes, { comVoz });
      const content = {
        marca: { nome: brand.marca.nome, nomeCurto: brand.marca.nomeCurto || brand.marca.nome, visual: brand.marca.visual || null, botao: brand.marca.botoes?.leads || '' },
        pilarNome: brand.pilares[post.pilar]?.nome || '',
        objetivo: post.objetivo,
        musica: plano.musica,
        dominante: plano.dominante,
        ...linha,
      };
      fs.writeFileSync(path.join(proj, 'content.json'), JSON.stringify(content, null, 2));
      fs.writeFileSync(path.join(proj, 'cues.json'), JSON.stringify(legendaSrt(linha.cenas)));
      s.duracao = linha.dur;
      if (linha.dur > 60) return { aviso: `O vídeo ficou com ${linha.dur.toFixed(0)} s. Reels de até 60 s funcionam melhor.` };
    });

    await passo('trilha', async () => {
      await exec(pythonDaBiblioteca(lib), [fwd(path.join(proj, 'mix.py')), fwd(proj), fwd(lib)]);
    });

    await passo('imagem', async () => {
      await exec('node', ['core/render/video.mjs', fwd(proj), '--size', '1080x1920', '--fps', '24', '--workers', '3', '--out', fwd(path.join(proj, 'out', 'video.mp4'))], { timeout: 1500000 });
    });

    await passo('master', async () => {
      await exec(achaSh(), ['core/render/mux.sh', fwd(path.join(proj, 'out', 'video.mp4')), fwd(path.join(proj, 'out', 'mix.wav')), fwd(path.join(proj, 'reel.mp4')), '24', '0']);
      await exec('node', ['core/render/still.mjs', fwd(proj), String(Math.min(1.4, linha.dur / 2)), '--size', '1080x1920'], { timeout: 120000 });
      const stills = path.join(proj, 'stills');
      const jpg = fs.existsSync(stills) ? fs.readdirSync(stills).find((f) => f.endsWith('.jpg')) : null;
      if (jpg) fs.copyFileSync(path.join(stills, jpg), path.join(proj, 'poster.jpg'));
      await exec(pythonDaBiblioteca(lib), ['core/render/srt.py', fwd(path.join(proj, 'cues.json')), fwd(path.join(proj, 'reel.srt'))]).catch(() => null);
      if (!fs.existsSync(path.join(proj, 'reel.mp4')) || fs.statSync(path.join(proj, 'reel.mp4')).size < 10000) throw new Error('O arquivo final não foi gerado.');
    });

    await passo('conferir', async () => {
      const r = await run('node', ['core/render/readcheck.mjs', fwd(proj), '--size', '1080x1920'], { cwd: lib, timeout: 120000 });
      s.leitura = r.code === 0 ? 'ok' : 'atencao';
      if (r.code !== 0) return { aviso: `Alguma frase da tela passa rápido demais para ler (${String(r.out).trim().split('\n').slice(-2).join(' | ').slice(0, 160)}).` };
    });
  }

  /** Conteúdo do filme sem voz e sem renderizar: serve a prévia animada na tela. */
  function previa(id, cor = 'auto') {
    if (!safeId(id)) return null;
    const post = store.getPost(id);
    if (!post || post.formato !== 'reel') return null;
    const cenas = post.conteudo?.cenas || [];
    if (!cenas.length) return null;
    const plano = planoCompleto({ ...post.conteudo, tema: post.tema }, post.pilar, brand, cor);
    const linha = montarLinhaDoTempo(cenas, plano, null, { comVoz: false });
    return {
      marca: { nome: brand.marca.nome, nomeCurto: brand.marca.nomeCurto || brand.marca.nome, visual: brand.marca.visual || null, botao: brand.marca.botoes?.leads || '' },
      pilarNome: brand.pilares[post.pilar]?.nome || '',
      objetivo: post.objetivo,
      musica: plano.musica,
      dominante: plano.dominante,
      ...linha,
    };
  }

  function iniciar(id, opts = {}) {
    if (!safeId(id)) throw new Error('Post inválido');
    const post = store.getPost(id);
    if (!post) throw new Error('Post não encontrado');
    if (post.formato !== 'reel') throw new Error('Só reels viram vídeo.');
    if (ocupado) throw new Error(`Já existe um vídeo sendo produzido (${ocupado}). Espere terminar.`);
    const voz = VOZES[opts.voz] ? opts.voz : 'antonio';
    const cor = CORES[opts.cor] ? opts.cor : 'auto';
    const s = novoEstado(id, { voz, cor });
    jobs.set(id, s);
    ocupado = id;
    (async () => {
      try {
        await produzir(s, post, { voz, ritmo: opts.ritmo });
        s.status = 'pronto';
        s.arquivos = { video: 'reel.mp4', poster: fs.existsSync(path.join(pasta(id), 'poster.jpg')) ? 'poster.jpg' : null, legenda: fs.existsSync(path.join(pasta(id), 'reel.srt')) ? 'reel.srt' : null };
        s.terminouEm = new Date().toISOString();
      } catch (e) {
        s.status = 'erro';
        s.erro = e.message;
      } finally {
        ocupado = null;
        salvar(s);
      }
    })();
    return s;
  }

  function arquivo(id, nome) {
    if (!safeId(id) || !['reel.mp4', 'poster.jpg', 'reel.srt'].includes(nome)) return null;
    const f = path.join(pasta(id), nome);
    return fs.existsSync(f) ? f : null;
  }

  return { iniciar, estado, arquivo, previa, VOZES, ETAPAS };
}
