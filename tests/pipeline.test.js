import test from 'node:test';
import assert from 'node:assert/strict';
import { createStudio } from '../server/pipeline.js';
import { extractJson } from '../server/llm.js';
import { checkContent } from '../server/guard.js';
import { aplicarMarca } from '../server/registry.js';

const studio = createStudio();
const pilares = Object.keys(studio.brand.pilares);
const SEM_TRAVESSAO = /[\u2013\u2014]/;

test('registro: 7 agentes e 23 skills, e toda skill citada existe', () => {
  assert.equal(studio.agents.length, 7);
  assert.equal(studio.skills.length, 23);
  const ids = new Set(studio.skills.map((s) => s.id));
  for (const a of studio.agents) {
    assert.ok(a.description.length > 20, `${a.id} sem descrição`);
    assert.ok(a.skills.length > 0, `${a.id} sem skills`);
    for (const s of a.skills) assert.ok(ids.has(s), `${a.id} cita skill inexistente ${s}`);
  }
});

test('offline: todo pilar, formato e objetivo gera conteúdo válido e aprovado', async () => {
  for (const pilar of pilares) {
    for (const formato of ['carrossel', 'reel', 'post']) {
      for (const objetivo of ['educar', 'autoridade', 'engajamento', 'leads']) {
        const p = await studio.createContent({ formato, pilar, objetivo, tema: studio.brand.pilares[pilar].temas[0], provider: 'offline', seed: 7 }, { chat: async () => '' });
        const rotulo = `${pilar}/${formato}/${objetivo}`;
        assert.equal(p.revisao.aprovado, true, rotulo);
        assert.ok(!SEM_TRAVESSAO.test(JSON.stringify(p)), `travessão em ${rotulo}`);
        assert.ok(p.conteudo.legenda.length > 30, rotulo);
        if (formato === 'reel') {
          assert.equal(p.conteudo.cenas.at(-1).tipo, 'cta', rotulo);
          assert.ok(p.conteudo.cenas.every((c) => !/https?:|www\./.test(c.fala)), rotulo);
        } else if (formato === 'carrossel') {
          assert.equal(p.conteudo.slides.at(-1).tipo, 'cta', rotulo);
          assert.equal(p.conteudo.slides[0].tipo, 'capa', rotulo);
          assert.ok(p.conteudo.slides.every((s) => ['veludo', 'prata', 'ambar'].includes(s.tema)), rotulo);
        } else {
          assert.equal(p.conteudo.slides.length, 1, rotulo);
        }
      }
    }
  }
});

test('offline: carrossel respeita o número de slides (6 a 10)', async () => {
  for (let n = 6; n <= 10; n++) {
    const p = await studio.createContent({ formato: 'carrossel', pilar: 'crm', objetivo: 'educar', tema: 'Planilha não é CRM', provider: 'offline', numeroSlides: n, seed: 1 }, { chat: async () => '' });
    assert.equal(p.conteudo.slides.length, n, `n=${n}`);
  }
});

test('offline: cor dominante (veludo ou prata) na capa, contraponto nunca em sequência, âmbar em no máximo 2 slides', async () => {
  const doms = new Set();
  for (const pilar of pilares) {
    for (const seed of [3, 9]) {
      const p = await studio.createContent({ formato: 'carrossel', pilar, objetivo: 'leads', tema: `Tema ${pilar} ${seed}`, provider: 'offline', numeroSlides: 9, seed }, { chat: async () => '' });
      const temas = p.conteudo.slides.map((s) => s.tema);
      const dom = temas[0];
      const sec = dom === 'veludo' ? 'prata' : 'veludo';
      doms.add(dom);
      assert.ok(['veludo', 'prata'].includes(dom), `${pilar} capa`);
      assert.ok(temas.filter((t) => t === 'ambar').length <= 2, pilar);
      for (let i = 1; i < temas.length; i++) assert.ok(!(temas[i] === sec && temas[i - 1] === sec), `${pilar} contraponto em sequência`);
      assert.ok(temas.filter((t) => t === dom).length > temas.filter((t) => t === sec).length, `${pilar} dominante`);
    }
  }
  assert.equal(doms.size, 2, 'os dois modos de dominância aparecem');
});

test('offline: carrossel de 7+ slides traz um gráfico (funil ou caminho) com itens e capa com arte do pilar', async () => {
  for (const pilar of pilares) {
    const p = await studio.createContent({ formato: 'carrossel', pilar, objetivo: 'educar', tema: 'x', provider: 'offline', numeroSlides: 8, seed: 2 }, { chat: async () => '' });
    const g = p.conteudo.slides.find((s) => ['funil', 'fluxo', 'comparacao'].includes(s.tipo));
    assert.ok(g && g.itens.length >= (g.tipo === 'comparacao' ? 2 : 3), pilar);
    assert.ok(g.itens.every((i) => !/[\u2013\u2014]/.test(i)));
  }
});

test('offline: mesma semente gera o mesmo conteúdo, sementes diferentes variam', async () => {
  const gera = (seed) => studio.createContent({ formato: 'carrossel', pilar: 'estrutura', objetivo: 'educar', tema: 'Tema fixo', provider: 'offline', seed }, { chat: async () => '' });
  const [a, b, c] = [await gera(11), await gera(11), await gera(12345)];
  assert.deepEqual(a.conteudo, b.conteudo);
  assert.notDeepEqual(a.conteudo.slides.map((s) => s.titulo), c.conteudo.slides.map((s) => s.titulo));
});

test('extractJson aceita cerca de código, texto em volta e chaves dentro de strings', () => {
  assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('Claro! Aqui está:\n{"a":"x } y","b":{"c":2}}\nEspero ter ajudado.'), { a: 'x } y', b: { c: 2 } });
  assert.throws(() => extractJson('sem json'));
  assert.throws(() => extractJson('{"a":'));
});

/** Provedor de IA falso: responde conforme o agente que está chamando. */
function fakeChat(respostas, chamadas = []) {
  return async (provider, { system, user }) => {
    const id = /agente "([a-z-]+)"/.exec(system)[1];
    chamadas.push({ id, user });
    const r = respostas[id];
    const v = typeof r === 'function' ? r(chamadas.filter((c) => c.id === id).length, user) : r;
    return v;
  };
}

const briefOk = { angulo: 'a', dor: 'd', insight: 'i', publico: 'p', gancho: 'Gancho da IA', cta: 'CTA da IA', pontos: ['x'], avisos: [] };
const copyOk = {
  slides: [
    { tipo: 'capa', titulo: 'Capa da IA', texto: 'sub' },
    { tipo: 'texto', titulo: 'Problema', texto: 'Texto' },
    { tipo: 'texto', titulo: 'Ponto 1', texto: 'Texto' },
    { tipo: 'texto', titulo: 'Ponto 2', texto: 'Texto' },
    { tipo: 'destaque', titulo: 'Virada', texto: '' },
    { tipo: 'cta', titulo: 'Fale com a gente', texto: 'Link na bio.' },
  ],
  legenda: 'Legenda da IA. Link na bio.',
  hashtags: ['#crm', '#vendas', '#marketing', '#leads'],
};
const arteOk = { slides: copyOk.slides.map((s) => ({ tipo: s.tipo, tema: s.tipo === 'destaque' ? 'ambar' : 'veludo' })), notas: 'ritmo ok' };

test('com IA: JSON em cerca de código com texto em volta é aceito', async () => {
  const chamadas = [];
  const chat = fakeChat({ estrategista: 'Segue o briefing:\n```json\n' + JSON.stringify(briefOk) + '\n```', copywriter: JSON.stringify(copyOk), 'diretor-de-arte': JSON.stringify(arteOk), 'revisor-de-marca': JSON.stringify({ aprovado: true, nota: 9, problemas: [], resumo: 'Ótimo' }) }, chamadas);
  const eventos = [];
  const p = await studio.createContent({ formato: 'carrossel', pilar: 'crm', objetivo: 'leads', tema: 'x', provider: 'claude-cli' }, { chat, emit: (e) => eventos.push(e) });
  assert.equal(p.conteudo.slides[0].titulo, 'Capa da IA');
  assert.equal(p.conteudo.slides[4].tema, 'ambar');
  assert.equal(p.revisao.nota, 9);
  assert.equal(p.provider, 'claude-cli');
  assert.deepEqual(p.log.map((l) => l.status), ['done', 'done', 'done', 'done']);
  assert.ok(chamadas.find((c) => c.id === 'copywriter').user.includes('Gancho da IA'), 'copywriter recebeu o briefing');
  assert.ok(eventos.some((e) => e.type === 'step' && e.status === 'running'));
});

test('com IA: resposta inválida é repetida uma vez com o erro, depois funciona', async () => {
  const chamadas = [];
  const chat = fakeChat({
    estrategista: JSON.stringify(briefOk),
    copywriter: (n) => (n === 1 ? '{"slides": []}' : JSON.stringify(copyOk)),
    'diretor-de-arte': JSON.stringify(arteOk),
    'revisor-de-marca': JSON.stringify({ aprovado: true, problemas: [], resumo: 'ok' }),
  }, chamadas);
  const p = await studio.createContent({ formato: 'carrossel', pilar: 'crm', objetivo: 'educar', tema: 'x', provider: 'anthropic' }, { chat });
  assert.equal(chamadas.filter((c) => c.id === 'copywriter').length, 2);
  assert.ok(chamadas.filter((c) => c.id === 'copywriter')[1].user.includes('falhou'));
  assert.equal(p.conteudo.slides[0].titulo, 'Capa da IA');
  assert.equal(p.log.find((l) => l.agente === 'copywriter').status, 'done');
});

test('com IA: se o agente nunca responde direito, usa o modelo pronto e avisa', async () => {
  const chat = fakeChat({ estrategista: 'não sei fazer json', copywriter: 'nada', 'diretor-de-arte': 'nada', 'revisor-de-marca': 'nada' });
  const p = await studio.createContent({ formato: 'carrossel', pilar: 'crm', objetivo: 'educar', tema: 'Planilha não é CRM', provider: 'openai', seed: 2 }, { chat });
  assert.ok(p.log.slice(0, 3).every((l) => l.status === 'fallback'), JSON.stringify(p.log.map((l) => l.status)));
  assert.ok(p.log[0].aviso.includes('modelo pronto'));
  assert.ok(p.conteudo.slides.length >= 6);
  assert.equal(p.revisao.aprovado, true);
});

test('com IA: promessa de resultado gera uma rodada de correção com feedback', async () => {
  const chamadas = [];
  const ruim = structuredClone(copyOk);
  ruim.slides[2].texto = 'Resultado garantido para sua empresa';
  const chat = fakeChat({
    estrategista: JSON.stringify(briefOk),
    copywriter: (n) => JSON.stringify(n === 1 ? ruim : copyOk),
    'diretor-de-arte': JSON.stringify(arteOk),
    'revisor-de-marca': JSON.stringify({ aprovado: true, problemas: [], resumo: 'ok' }),
  }, chamadas);
  const p = await studio.createContent({ formato: 'carrossel', pilar: 'crm', objetivo: 'leads', tema: 'x', provider: 'claude-cli' }, { chat });
  const copy = chamadas.filter((c) => c.id === 'copywriter');
  assert.equal(copy.length, 2);
  assert.ok(copy[1].user.includes('feedback') && /promessa/i.test(copy[1].user));
  assert.ok(!JSON.stringify(p.conteudo).includes('garantido'));
  assert.equal(p.revisao.aprovado, true);
  assert.ok(p.revisao.problemas.some((x) => x.gravidade === 'corrigido' && x.id === 'revisor'));
});

test('com IA: travessão que a IA escrever é removido antes de chegar ao usuário', async () => {
  const c = structuredClone(copyOk);
  c.slides[1].texto = 'Primeiro \u2014 depois o resto';
  c.legenda = 'Legenda \u2013 com travessão. Link na bio.';
  const chat = fakeChat({ estrategista: JSON.stringify(briefOk), copywriter: JSON.stringify(c), 'diretor-de-arte': JSON.stringify(arteOk), 'revisor-de-marca': JSON.stringify({ aprovado: true, problemas: [], resumo: 'ok' }) });
  const p = await studio.createContent({ formato: 'carrossel', pilar: 'crm', objetivo: 'educar', tema: 'x', provider: 'claude-cli' }, { chat });
  assert.ok(!SEM_TRAVESSAO.test(JSON.stringify(p.conteudo)));
  assert.ok(p.revisao.problemas.some((x) => x.id === 'travessao'));
});

test('calendário offline: regras de equilíbrio por semana', async () => {
  for (const porSemana of [2, 3, 4, 5]) {
    const { itens } = await studio.planCalendar({ inicio: '2026-12-12', semanas: 4, porSemana, provider: 'offline' }, { chat: async () => '' });
    assert.equal(itens.length, 4 * porSemana);
    assert.equal(itens[0].data, '2026-12-14', 'começa na segunda seguinte');
    const semanas = new Map();
    for (const i of itens) {
      const d = new Date(`${i.data}T12:00:00`);
      assert.ok(d.getDay() >= 1 && d.getDay() <= 5, `${i.data} não é dia útil`);
      const k = Math.floor((d - new Date('2026-12-14T12:00:00')) / (7 * 86400000));
      if (!semanas.has(k)) semanas.set(k, []);
      semanas.get(k).push(i);
    }
    for (const [k, lista] of semanas) {
      assert.ok(lista.some((i) => i.pilar === 'estrutura'), `semana ${k} sem pilar estrutura`);
      for (const f of ['carrossel', 'reel', 'post']) assert.ok(lista.filter((i) => i.formato === f).length <= 2, `semana ${k} com muito ${f}`);
      assert.ok(lista.filter((i) => i.objetivo === 'leads').length <= 1, `semana ${k} com muitos leads`);
    }
    const temas = itens.map((i) => i.tema.toLowerCase());
    assert.equal(new Set(temas).size, temas.length, 'tema repetido');
  }
});

test('calendário: não repete tema do histórico', async () => {
  const { itens } = await studio.planCalendar({ inicio: '2026-12-14', semanas: 1, porSemana: 3, provider: 'offline', historico: ['Leads que somem depois do primeiro contato'] }, { chat: async () => '' });
  assert.ok(!itens.some((i) => i.tema === 'Leads que somem depois do primeiro contato'));
});

test('skills: toda skill tem categoria e descrição, e é usada por um agente (exceto a orquestração)', () => {
  const usadas = new Set(studio.agents.flatMap((a) => a.skills));
  for (const sk of studio.skills) {
    assert.ok(sk.description.length > 30, `${sk.id} sem descrição`);
    assert.notEqual(sk.category, 'Outras', `${sk.id} sem category no cabeçalho`);
    assert.ok(sk.body.length > 400, `${sk.id} vazia`);
    assert.ok(!SEM_TRAVESSAO.test(sk.body), `travessão em ${sk.id}`);
    if (sk.id !== 'orquestracao-do-estudio') assert.ok(usadas.has(sk.id), `${sk.id} não é usada por nenhum agente`);
  }
});

test('com IA: o prompt de cada agente leva o corpo de TODAS as skills que ele declara', async () => {
  const chamadas = [];
  const chat = async (provider, { system }) => {
    const id = /agente "([a-z-]+)"/.exec(system)[1];
    chamadas.push({ id, system });
    return 'nada';
  };
  await studio.createContent({ formato: 'carrossel', pilar: 'crm', objetivo: 'educar', tema: 'x', provider: 'claude-cli' }, { chat });
  await studio.createContent({ formato: 'reel', pilar: 'crm', objetivo: 'educar', tema: 'x', provider: 'claude-cli' }, { chat });
  const vistos = new Set();
  for (const { id, system } of chamadas) {
    const agente = studio.agents.find((a) => a.id === id);
    vistos.add(id);
    for (const sid of agente.skills) {
      const sk = studio.skills.find((s) => s.id === sid);
      assert.ok(system.includes(`### Skill: ${sid}`), `${id} sem a skill ${sid}`);
      assert.ok(system.includes(aplicarMarca(sk.body, studio.brand.marca).slice(0, 80)), `${id}: corpo da skill ${sid} ausente`);
      assert.ok(!system.includes('{{'), `${id}: marcador sem trocar`);
    }
  }
  assert.ok(['estrategista', 'copywriter', 'roteirista', 'diretor-de-arte', 'revisor-de-marca'].every((a) => vistos.has(a)), [...vistos].join(','));
});

test('variedade: carrosséis do mesmo pilar mudam de estrutura, de abertura e de gancho', async () => {
  const gera = (seed, recentes = []) => studio.createContent({ formato: 'carrossel', pilar: 'crm', objetivo: 'leads', tema: 'Planilha não é CRM', provider: 'offline', seed, recentes, numeroSlides: 8 }, { chat: async () => '' });
  let recentes = [];
  const estruturas = [];
  const ganchos = [];
  const slides2 = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const p = await gera(seed, recentes);
    estruturas.push(p.conteudo.estrutura);
    ganchos.push(p.conteudo.slides[0].titulo);
    slides2.add(p.conteudo.slides[1].titulo);
    recentes = [{ gancho: p.conteudo.slides[0].titulo, estrutura: p.conteudo.estrutura }, ...recentes];
  }
  for (let i = 1; i < estruturas.length; i++) assert.notEqual(estruturas[i], estruturas[i - 1], `estrutura repetida em sequência: ${estruturas.join(',')}`);
  assert.ok(new Set(estruturas).size >= 3, estruturas.join(','));
  assert.ok(new Set(ganchos).size >= 3, 'ganchos variam');
  assert.ok(slides2.size >= 3, 'o slide 2 muda');
});

test('variedade: o gancho de um post recente não é reaproveitado quando há outras opções', async () => {
  const base = { formato: 'carrossel', pilar: 'landing', objetivo: 'educar', tema: 'Página bonita que não converte', provider: 'offline' };
  const vistos = new Set();
  let recentes = [];
  for (let seed = 1; seed <= 4; seed++) {
    const p = await studio.createContent({ ...base, seed, recentes }, { chat: async () => '' });
    const g = p.conteudo.slides[0].titulo;
    assert.ok(!vistos.has(g), `gancho repetido: ${g}`);
    vistos.add(g);
    recentes = [{ gancho: g, estrutura: p.conteudo.estrutura }, ...recentes];
  }
});

test('reel offline: a virada não repete o problema e a estrutura varia', async () => {
  const est = new Set();
  for (const pilar of pilares) {
    for (const seed of [1, 2, 3]) {
      const p = await studio.createContent({ formato: 'reel', pilar, objetivo: 'leads', tema: 'x', provider: 'offline', seed }, { chat: async () => '' });
      const [, problema, virada] = p.conteudo.cenas;
      assert.notEqual(problema.fala, virada.fala, `${pilar} ${seed}`);
      assert.ok(!/Isso acontece muito em pequenas empresas/.test(problema.fala), 'muleta de abertura');
      est.add(p.conteudo.estrutura);
    }
  }
  assert.ok(est.size >= 2, [...est].join(','));
});

test('guard: avisa ideia repetida entre slides, bordão em excesso e abertura igual à recente', () => {
  const slides = [
    { tipo: 'capa', titulo: 'Estrutura, não postagem: leads', texto: '' },
    { tipo: 'texto', titulo: 'O lead esfria sem resposta rápida', texto: 'Sem resposta rápida o lead esfria e o contato some do funil.' },
    { tipo: 'texto', titulo: 'Sem resposta rápida o lead esfria', texto: 'O contato esfria e some do funil quando ninguém responde rápido.' },
    { tipo: 'destaque', titulo: 'Estrutura, não postagem, de novo', texto: '' },
    { tipo: 'cta', titulo: 'Fale com a Crizztam', texto: 'Link na bio.' },
  ];
  const g = checkContent({ slides, legenda: 'Texto da legenda para teste, com CTA no fim. Link na bio.', hashtags: ['#a', '#b', '#c', '#d'] }, 'carrossel', studio.brand.marca, { recentes: [{ gancho: 'Estrutura, não postagem: leads' }] });
  const rep = g.problemas.filter((p) => p.id === 'repeticao');
  assert.ok(rep.some((p) => /quase a mesma coisa/.test(p.mensagem)), 'ideia repetida');
  assert.ok(rep.some((p) => /bordão/.test(p.mensagem)), 'bordão');
  assert.ok(rep.some((p) => /abertura é igual/.test(p.mensagem)), 'abertura recente');
  assert.ok(rep.every((p) => p.gravidade === 'aviso'), 'repetição só avisa');
  const limpo = checkContent({ slides: [slides[0], { tipo: 'texto', titulo: 'Contato sem dono', texto: 'Ninguém sabe quem responde.' }, { tipo: 'cta', titulo: 'Fale com a Crizztam', texto: 'Link na bio.' }], legenda: 'Legenda de teste com CTA no fim. Link na bio.', hashtags: ['#a', '#b', '#c', '#d'] }, 'carrossel', studio.brand.marca);
  assert.equal(limpo.problemas.filter((p) => p.id === 'repeticao').length, 0);
});

test('slide de comparação: aparece em parte dos carrosséis longos, com pares "hoje | com estrutura" e sem travessão', async () => {
  let achou = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const p = await studio.createContent({ formato: 'carrossel', pilar: pilares[seed % pilares.length], objetivo: 'educar', tema: 'x', provider: 'offline', numeroSlides: 8, seed }, { chat: async () => '' });
    const c = p.conteudo.slides.find((s) => s.tipo === 'comparacao');
    if (!c) continue;
    achou++;
    assert.ok(c.itens.length >= 2 && c.itens.every((i) => i.split('|').length === 2 && i.split('|').every((x) => x.trim())), JSON.stringify(c.itens));
    assert.ok(!/[–—]/.test(JSON.stringify(c)));
    assert.equal(p.revisao.aprovado, true, JSON.stringify(p.revisao.problemas));
  }
  assert.ok(achou >= 3 && achou < 40, `comparação em ${achou} de 40`);
});
