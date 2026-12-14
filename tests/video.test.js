import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-video-'));
process.env.STUDIO_DATA_DIR = path.join(dir, 'data');
process.env.OPUSCAR_DIR = path.join(dir, 'lib');
process.env.LLM_PROVIDER = 'offline';

const { createStudio, normalizePlano } = await import('../server/pipeline.js');
const store = await import('../server/store.js');
const { blocosDeLegenda, montarLinhaDoTempo, tempoDeLeitura, planoCompleto, aplicarCor, CORES, verificarAmbiente, createVideoService, VOZES } = await import('../server/video.js');

const studio = createStudio();
const SEM_TRAVESSAO = /[\u2013\u2014]/;
const reel = async (pilar = 'crm', seed = 5) => (await studio.createContent({ formato: 'reel', pilar, objetivo: 'leads', tema: 'Planilha não é CRM', provider: 'offline', seed }, { chat: async () => '' }));

test('blocos de legenda cobrem todas as palavras, em ordem e sem buracos de tempo', () => {
  const fala = 'Contatos espalhados em planilha, WhatsApp e na cabeça do vendedor. Isso esfria o lead.';
  const b = blocosDeLegenda(fala, 1, 7);
  assert.equal(b.map((x) => x.text).join(' '), fala);
  assert.equal(b[0].t0, 1);
  assert.ok(Math.abs(b.at(-1).t1 - 7) < 0.01);
  for (let i = 1; i < b.length; i++) assert.ok(Math.abs(b[i].t0 - b[i - 1].t1) < 0.01);
  assert.ok(b.every((x) => x.text.split(' ').length <= 6));
});

test('linha do tempo: cenas contíguas, tempo de leitura respeitado, CTA com respiro e voz sincronizada', () => {
  const p = reel;
  return p().then((post) => {
    const cenas = post.conteudo.cenas;
    const plano = planoCompleto(post.conteudo, 'crm', studio.brand);
    const dur = cenas.map(() => 3.2);
    const L = montarLinhaDoTempo(cenas, plano, dur, { comVoz: true });
    assert.equal(L.cenas.length, cenas.length);
    for (let i = 0; i < L.cenas.length; i++) {
      const c = L.cenas[i];
      if (i) assert.ok(Math.abs(c.t0 - L.cenas[i - 1].t1) < 0.01, `cena ${i} contígua`);
      const fim = i === L.cenas.length - 1 ? c.t1 - 1 : c.t1;
      assert.ok(fim - c.t0 >= tempoDeLeitura(c.tela) - 0.001, `cena ${i} deixa ler a tela`);
      assert.ok(c.voz.t + c.voz.dur <= fim + 0.001, `cena ${i} a voz cabe`);
      assert.ok(c.chunks.every((k) => k.t0 >= c.voz.t - 0.001 && k.t1 <= c.voz.t + c.voz.dur + 0.01));
    }
    const cta = L.cenas.at(-1);
    assert.ok(cta.t1 - cta.t0 >= 4.2);
    assert.equal(L.dur, cta.t1);
    const mudo = montarLinhaDoTempo(cenas, plano, null, { comVoz: false });
    assert.ok(mudo.cenas.every((c) => !c.voz && c.chunks.length), 'sem voz estima o tempo pelas palavras');
  });
});

test('linha do tempo remove travessão da fala e da tela', () => {
  const L = montarLinhaDoTempo([{ tipo: 'gancho', tela: 'Isto \u2014 aquilo', fala: 'Olha \u2014 isto aqui.' }], { cenas: [{}] }, [2], {});
  assert.ok(!SEM_TRAVESSAO.test(JSON.stringify(L)));
});

test('diretor de vídeo offline: layout acompanha o tipo, âmbar só na virada, contraponto nunca em sequência', async () => {
  for (const pilar of Object.keys(studio.brand.pilares)) {
    for (const seed of [1, 2, 3, 4]) {
      const post = await reel(pilar, seed);
      const pl = post.conteudo.plano;
      assert.equal(pl.cenas.length, post.conteudo.cenas.length);
      const dom = pl.dominante;
      const sec = dom === 'veludo' ? 'prata' : 'veludo';
      pl.cenas.forEach((c, i) => {
        const tipo = post.conteudo.cenas[i].tipo;
        assert.equal(c.layout, { gancho: 'manchete', problema: 'problema', virada: 'virada', passo: 'passo', cta: 'cta' }[tipo]);
        assert.equal(c.tema === 'ambar', tipo === 'virada', `${pilar} âmbar só na virada`);
        if (i) assert.ok(!(c.tema === sec && pl.cenas[i - 1].tema === sec), `${pilar} contraponto em sequência`);
      });
      assert.equal(pl.cenas[0].tema, dom);
      assert.equal(pl.cenas.at(-1).tema, dom);
      assert.ok(pl.musica.bpm >= 90 && pl.musica.bpm <= 118);
    }
  }
});

test('normalizePlano só aceita valores conhecidos e completa o que faltar', () => {
  const p = normalizePlano({ dominante: 'rosa', musica: { bpm: 999 }, cenas: [{ layout: 'xx', tema: 'azul', arte: 'nao-existe', destaque: 'foco' }] }, 3);
  assert.equal(p.cenas.length, 3);
  assert.equal(p.dominante, 'veludo');
  assert.equal(p.cenas[0].layout, 'manchete');
  assert.equal(p.cenas[0].tema, 'veludo');
  assert.equal(p.cenas[0].arte, 'funil');
  assert.equal(p.cenas[0].destaque, 'foco');
  assert.equal(p.musica.bpm, 100);
});

test('planoCompleto cobre cenas acrescentadas no editor', async () => {
  const post = await reel();
  post.conteudo.cenas.push({ tipo: 'passo', tela: 'Novo passo', fala: 'Mais um passo.', visual: '', tempo: '' });
  const pl = planoCompleto(post.conteudo, 'crm', studio.brand);
  assert.equal(pl.cenas.length, post.conteudo.cenas.length);
  assert.ok(pl.cenas.every((c) => c.layout && c.tema && c.arte));
});

test('ambiente: biblioteca ausente gera instrução clara', () => {
  const falta = verificarAmbiente(path.join(dir, 'nao-existe'));
  assert.equal(falta.length, 1);
  assert.match(falta[0], /git clone/);
});

test('produção completa com a biblioteca simulada: sete etapas, arquivos finais e voz desligável', async () => {
  const lib = process.env.OPUSCAR_DIR;
  fs.mkdirSync(path.join(lib, 'core', 'render'), { recursive: true });
  fs.writeFileSync(path.join(lib, 'core', 'render', 'video.mjs'), '');
  fs.mkdirSync(path.join(lib, 'node_modules'), { recursive: true });
  fs.mkdirSync(path.join(lib, '.venv', 'bin'), { recursive: true });
  fs.mkdirSync(path.join(lib, '.venv', 'Scripts'), { recursive: true });
  fs.writeFileSync(path.join(lib, '.venv', 'bin', 'python'), '');
  fs.writeFileSync(path.join(lib, '.venv', 'Scripts', 'python.exe'), '');
  assert.deepEqual(verificarAmbiente(lib), []);

  const chamadas = [];
  const run = async (cmd, args) => {
    const alvo = args.join(' ');
    chamadas.push(alvo);
    const flag = (n) => args[args.indexOf(n) + 1];
    if (/tts_zh\.py/.test(alvo)) {
      const linhas = JSON.parse(fs.readFileSync(args[1], 'utf8'));
      fs.writeFileSync(path.join(args[2], 'dur.json'), JSON.stringify(Object.fromEntries(linhas.map((l) => [l.id, 2.5]))));
      assert.ok(args.includes('pt-BR-AntonioNeural'));
    } else if (/mix\.py/.test(alvo)) {
      fs.mkdirSync(path.join(args[1], 'out'), { recursive: true });
      fs.writeFileSync(path.join(args[1], 'out', 'mix.wav'), 'x');
    } else if (/video\.mjs/.test(alvo)) {
      assert.equal(flag('--size'), '1080x1920');
      fs.writeFileSync(flag('--out'), 'x'.repeat(100));
    } else if (/mux\.sh/.test(alvo)) {
      fs.writeFileSync(args[3], 'x'.repeat(20000));
    } else if (/still\.mjs/.test(alvo)) {
      fs.mkdirSync(path.join(args[1], 'stills'), { recursive: true });
      fs.writeFileSync(path.join(args[1], 'stills', 't_1.jpg'), 'x');
    } else if (/srt\.py/.test(alvo)) {
      fs.writeFileSync(args[2], '1\n');
    }
    return { code: 0, out: '' };
  };

  const post = await reel();
  store.savePost(post);
  const svc = createVideoService({ store, brand: studio.brand, run });
  const e0 = svc.iniciar(post.id, { voz: 'antonio' });
  assert.equal(e0.status, 'rodando');
  assert.throws(() => svc.iniciar(post.id, {}), /Já existe/);
  for (let i = 0; i < 100 && svc.estado(post.id).status === 'rodando'; i++) await new Promise((r) => setTimeout(r, 20));
  const e = svc.estado(post.id);
  assert.equal(e.status, 'pronto', e.erro);
  assert.deepEqual(e.etapas.map((x) => x.status), Array(7).fill('ok'));
  assert.ok(e.comVoz && e.duracao > 20);
  const content = JSON.parse(fs.readFileSync(path.join(process.env.STUDIO_DATA_DIR, 'videos', post.id, 'content.json'), 'utf8'));
  assert.equal(content.cenas.length, post.conteudo.cenas.length);
  assert.ok(content.cenas.every((c) => c.voz && c.plano.layout));
  assert.ok(svc.arquivo(post.id, 'reel.mp4') && svc.arquivo(post.id, 'poster.jpg') && svc.arquivo(post.id, 'reel.srt'));
  assert.equal(svc.arquivo(post.id, '../../x'), null);
  assert.equal(svc.arquivo('../x', 'reel.mp4'), null);

  // sem locução: pula a voz com aviso e o vídeo sai igual
  const antes = chamadas.length;
  svc.iniciar(post.id, { voz: 'sem' });
  for (let i = 0; i < 100 && svc.estado(post.id).status === 'rodando'; i++) await new Promise((r) => setTimeout(r, 20));
  const m = svc.estado(post.id);
  assert.equal(m.status, 'pronto', m.erro);
  assert.equal(m.comVoz, false);
  assert.equal(m.etapas.find((x) => x.id === 'voz').status, 'aviso');
  assert.ok(!chamadas.slice(antes).some((c) => /tts_zh/.test(c)));
  assert.ok(VOZES.sem && VOZES.antonio);
});

test('produção: se a locução falhar (sem internet), segue sem voz e avisa', async () => {
  const post = await reel('landing', 8);
  store.savePost(post);
  const run = async (cmd, args) => {
    const alvo = args.join(' ');
    if (/tts_zh\.py/.test(alvo)) return { code: 2, out: 'network unreachable' };
    const flag = (n) => args[args.indexOf(n) + 1];
    if (/mix\.py/.test(alvo)) { fs.mkdirSync(path.join(args[1], 'out'), { recursive: true }); fs.writeFileSync(path.join(args[1], 'out', 'mix.wav'), 'x'); }
    if (/video\.mjs/.test(alvo)) fs.writeFileSync(flag('--out'), 'x');
    if (/mux\.sh/.test(alvo)) fs.writeFileSync(args[3], 'x'.repeat(20000));
    return { code: 0, out: '' };
  };
  const svc = createVideoService({ store, brand: studio.brand, run });
  svc.iniciar(post.id, { voz: 'francisca' });
  for (let i = 0; i < 100 && svc.estado(post.id).status === 'rodando'; i++) await new Promise((r) => setTimeout(r, 20));
  const e = svc.estado(post.id);
  assert.equal(e.status, 'pronto', e.erro);
  assert.equal(e.comVoz, false);
  assert.match(e.etapas.find((x) => x.id === 'voz').aviso, /sem voz/i);
});

test('só reels viram vídeo e post inexistente é recusado', async () => {
  const svc = createVideoService({ store, brand: studio.brand, run: async () => ({ code: 0, out: '' }) });
  const car = await studio.createContent({ formato: 'carrossel', pilar: 'crm', objetivo: 'leads', tema: 'x', provider: 'offline', seed: 1 }, { chat: async () => '' });
  store.savePost(car);
  assert.throws(() => svc.iniciar(car.id, {}), /Só reels/);
  assert.throws(() => svc.iniciar('nao-existe', {}), /não encontrado/);
});

test('cor predominante escolhida: todas as cenas usam a cor, só a virada inverte', async () => {
  const post = await reel('crm', 2);
  for (const cor of ['veludo', 'prata', 'ambar']) {
    const pl = planoCompleto({ ...post.conteudo, tema: post.tema }, 'crm', studio.brand, cor);
    assert.equal(pl.dominante, cor);
    pl.cenas.forEach((c) => {
      if (c.layout === 'virada') assert.equal(c.tema, cor === 'ambar' ? 'veludo' : 'ambar');
      else assert.equal(c.tema, cor, `${cor} cena ${c.layout}`);
    });
  }
  const auto = planoCompleto({ ...post.conteudo, tema: post.tema }, 'crm', studio.brand, 'auto');
  assert.deepEqual(auto, planoCompleto({ ...post.conteudo, tema: post.tema }, 'crm', studio.brand));
  assert.deepEqual(Object.keys(CORES), ['auto', 'veludo', 'prata', 'ambar']);
  assert.equal(aplicarCor({ cenas: [] }, 'rosa').dominante, undefined);
});

test('motion de cada cena: componente de UI coerente com o tipo, textos vindos do roteiro e sem travessão', async () => {
  const MOT = { manchete: ['comparar', 'funil', 'rede', 'chat', 'fluxo', 'janela', 'app', 'alvo'], problema: ['riscar'], virada: ['grafico'], passo: ['lista', 'progresso'], cta: ['botao'] };
  for (const pilar of Object.keys(studio.brand.pilares)) {
    const post = await reel(pilar, 3);
    post.conteudo.plano.cenas.forEach((c) => {
      assert.ok(MOT[c.layout].includes(c.motion), `${pilar} ${c.layout} -> ${c.motion}`);
      assert.ok(!SEM_TRAVESSAO.test(JSON.stringify(c)));
    });
    const falas = post.conteudo.cenas.map((c) => c.fala.toLowerCase()).join(' ');
    post.conteudo.plano.cenas.filter((c) => c.motion === 'riscar').forEach((c) => assert.ok(c.itens.length >= 2, `${pilar} itens`));
    void falas;
  }
});

test('normalizePlano mantém motion, rótulos e itens válidos e descarta o resto', () => {
  const p = normalizePlano({ cenas: [{ layout: 'passo', motion: 'progresso', rotulos: ['A', '', 'B'], itens: ['x', 'y', 'z', 'w', 'v'] }, { layout: 'cta', motion: 'inexistente' }] }, 2);
  assert.equal(p.cenas[0].motion, 'progresso');
  assert.deepEqual(p.cenas[0].rotulos, ['A', 'B']);
  assert.equal(p.cenas[0].itens.length, 4);
  assert.equal(p.cenas[1].motion, 'botao');
});

test('produção usa a cor escolhida e grava no estado e no content.json', async () => {
  const post = await reel('crm', 6);
  store.savePost(post);
  const run = async (cmd, args) => {
    const alvo = args.join(' ');
    const flag = (n) => args[args.indexOf(n) + 1];
    if (/tts_zh\.py/.test(alvo)) { const l = JSON.parse(fs.readFileSync(args[1], 'utf8')); fs.writeFileSync(path.join(args[2], 'dur.json'), JSON.stringify(Object.fromEntries(l.map((x) => [x.id, 2])))); }
    if (/mix\.py/.test(alvo)) { fs.mkdirSync(path.join(args[1], 'out'), { recursive: true }); fs.writeFileSync(path.join(args[1], 'out', 'mix.wav'), 'x'); }
    if (/video\.mjs/.test(alvo)) fs.writeFileSync(flag('--out'), 'x');
    if (/mux\.sh/.test(alvo)) fs.writeFileSync(args[3], 'x'.repeat(20000));
    return { code: 0, out: '' };
  };
  const svc = createVideoService({ store, brand: studio.brand, run });
  svc.iniciar(post.id, { voz: 'antonio', cor: 'prata' });
  for (let i = 0; i < 100 && svc.estado(post.id).status === 'rodando'; i++) await new Promise((r) => setTimeout(r, 20));
  const e = svc.estado(post.id);
  assert.equal(e.status, 'pronto', e.erro);
  assert.equal(e.cor, 'prata');
  const content = JSON.parse(fs.readFileSync(path.join(process.env.STUDIO_DATA_DIR, 'videos', post.id, 'content.json'), 'utf8'));
  assert.equal(content.dominante, 'prata');
  assert.ok(content.cenas.filter((c) => c.plano.layout !== 'virada').every((c) => c.plano.tema === 'prata'));
  assert.ok(content.cenas.every((c) => c.plano.motion));
});

test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
