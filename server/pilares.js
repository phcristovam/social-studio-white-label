/** Gera os pilares de conteúdo (um por serviço, mais dois fixos) a partir da marca. Modelos por categoria; IA quando disponível. */
import { extractJson } from './llm.js';
import { slug } from './util.js';

const SEM_TRAVESSAO = (t) => String(t ?? '').replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, '$1 a $2').replace(/\s*[\u2013\u2014]\s*/g, ', ').trim();
const ARTES = ['funil', 'alvo', 'rede', 'chat', 'fluxo', 'janela', 'app'];

const preenche = (t, v) => SEM_TRAVESSAO(String(t).replace(/\{S\}/g, v.S).replace(/\{Cs\}/g, v.Cs).replace(/\{C\}/g, v.C).replace(/\{N\}/g, v.N));
const mapa = (a, v) => (a || []).map((x) => (typeof x === 'string' ? preenche(x, v) : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, preenche(y, v)]))));
const unico = (a) => [...new Set(a)];

/** Pilar de um serviço, a partir dos modelos da categoria + modelos genéricos. */
function pilarDoServico(servico, i, { marca, cat, base }) {
  const v = { S: servico, C: cat.cliente, Cs: cat.clientes, N: marca.nomeCurto };
  const S = servico;
  return {
    nome: S,
    resumo: `O que vale saber antes de decidir sobre ${S}, explicado sem enrolação.`,
    dor: preenche(base.dores[0], v),
    insight: `Decidir bem sobre ${S} começa por entender o processo, não só o preço.`,
    ganchos: ['{tema}: o que ninguém explica sobre ' + S, S + ' na prática: {tema}', 'Antes de decidir sobre ' + S + ': {tema}', 'Dúvida comum sobre ' + S + ': {tema}', '{tema}: o que muda na hora de escolher', 'Como escolher bem em ' + S + ': {tema}'],
    pontos: mapa(base.pontos, v),
    temas: [`Dúvidas comuns sobre ${S}`, `Como escolher ${S}`, `${S}: erros que custam caro`, `O que perguntar antes de contratar ${S}`],
    hashtags: unico([`#${slug(S, 24).replace(/-/g, '')}`, ...(cat.hashtags || [])]).slice(0, 4),
    dores: unico([...mapa(cat.dores, v), ...mapa(base.dores, v)]).slice(0, 4),
    mitos: [...mapa(base.mitos, v)],
    cenas: unico([...mapa(cat.cenas, v), ...mapa(base.cenas, v)]).slice(0, 3),
    perguntas: unico([...mapa(cat.perguntas, v), ...mapa(base.perguntas, v)]).slice(0, 4),
    arte: ARTES[i % ARTES.length],
    fluxo: cat.fluxo || ['Contato', 'Conversa', 'Proposta', 'Entrega'],
    buscas: unico([...(cat.buscas || []), `${S} dicas`]).slice(0, 3),
  };
}

function pilarFixo(tipo, { marca, cat, base }, i) {
  const v = { S: marca.nomeCurto, C: cat.cliente, Cs: cat.clientes, N: marca.nomeCurto };
  const comum = { ganchos: [], hashtags: unico([...(cat.hashtags || []), marca.hashtagBase]).slice(0, 4), fluxo: cat.fluxo, buscas: (cat.buscas || []).slice(0, 2), arte: ARTES[i % ARTES.length] };
  if (tipo === 'processo') {
    return {
      ...comum,
      nome: 'Como trabalhamos',
      resumo: `Os bastidores de ${marca.nomeCurto}: etapas, combinados e o que o ${cat.cliente} pode esperar.`,
      dor: `O ${cat.cliente} não sabe como é trabalhar com ${marca.nomeCurto} até conversar, e isso trava a decisão.`,
      insight: 'Quem mostra o processo antes de vender ganha confiança antes de pedir a decisão.',
      ganchos: ['{tema}: como funciona por dentro', 'Bastidores: {tema}', 'Do primeiro contato à entrega: {tema}', '{tema}: o que você pode esperar de nós', 'Como a gente trabalha: {tema}', '{tema}: etapa por etapa'],
      pontos: [
        { t: 'Primeira conversa', x: 'Entendemos o que o cliente precisa antes de propor qualquer coisa.' },
        { t: 'Combinados claros', x: 'Etapas, prazos e o que está incluso ficam combinados desde o início.' },
        { t: 'Execução acompanhada', x: 'O cliente sabe em que ponto está e quem é o responsável.' },
        { t: 'Entrega e pós', x: 'A entrega vem com orientação para o que acontece depois.' },
      ],
      temas: ['Como funciona o nosso atendimento', 'O que acontece depois do primeiro contato', 'Etapas do nosso trabalho', 'O que combinamos antes de começar'],
      dores: [`O ${cat.cliente} teme contratar sem saber como será o processo.`, 'Faltam combinados claros e a expectativa fica diferente da entrega.', 'Sem etapas definidas, ninguém sabe em que ponto o trabalho está.'],
      mitos: [{ mito: 'Processo é burocracia.', verdade: 'Processo é o que garante que nada fique esquecido no meio do caminho.' }, { mito: 'Basta falar o que precisa que tudo se resolve.', verdade: 'Combinar etapas e prazos evita ruído e retrabalho.' }],
      cenas: [`Imagine um ${cat.cliente} que não sabe qual é o próximo passo depois do primeiro contato.`, 'Imagine uma entrega em que ninguém lembrou de combinar o prazo.'],
      perguntas: [`O ${cat.cliente} sabe quais são as etapas?`, 'Os prazos e o que está incluso foram combinados antes?', 'Existe um responsável claro por cada etapa?'],
    };
  }
  return {
    ...comum,
    nome: 'Dúvidas de quem vai contratar',
    resumo: `As perguntas que mais aparecem antes de escolher ${marca.nomeCurto}, respondidas sem rodeio.`,
    dor: `O ${cat.cliente} tem dúvidas simples e ninguém responde de forma clara.`,
    insight: 'Responder a dúvida antes de ela virar objeção aproxima o cliente da decisão.',
    ganchos: ['{tema}: a dúvida que mais aparece', 'Você também pergunta isso? {tema}', '{tema}: pergunta e resposta', 'Resposta direta: {tema}', '{tema}: sem enrolação', 'O que quase ninguém pergunta: {tema}'],
    pontos: [
      { t: 'Pergunte à vontade', x: 'Toda dúvida é bem-vinda antes de decidir. É assim que se escolhe com segurança.' },
      { t: 'Compare o que está incluso', x: 'Duas propostas parecidas podem incluir coisas bem diferentes.' },
      { t: 'Peça o passo a passo', x: 'Quem explica o processo com clareza costuma trabalhar com clareza.' },
      { t: 'Decida sem pressa', x: 'Uma boa decisão pede informação, não urgência artificial.' },
    ],
    temas: ['As dúvidas mais comuns antes de contratar', 'O que perguntar na primeira conversa', 'O que comparar entre propostas', 'Como decidir sem pressa'],
    dores: [`O ${cat.cliente} fica com dúvidas e desiste de perguntar.`, 'Falta uma resposta simples para as perguntas mais comuns.', 'A escolha acaba sendo feita só pelo preço.'],
    mitos: [{ mito: 'Perguntar demais atrapalha.', verdade: 'Quem pergunta antes de decidir tem menos surpresa depois.' }, { mito: 'Toda proposta é igual.', verdade: 'O que está incluso e como o trabalho é acompanhado muda tudo.' }],
    cenas: [`Imagine um ${cat.cliente} com uma dúvida às onze da noite e nenhum lugar para tirar.`, 'Imagine duas propostas lado a lado com preços iguais e entregas diferentes.'],
    perguntas: [`O ${cat.cliente} sabe o que perguntar antes de decidir?`, 'As dúvidas comuns têm resposta pública e simples?', 'Há um canal rápido para tirar dúvidas?'],
  };
}

/** Pilares a partir de modelos: um por serviço (até 6) + "Como trabalhamos" + "Dúvidas". */
export function pilaresPorModelo({ marca, cfg }) {
  const cat = cfg.categorias[marca.categoria] || cfg.categorias.servicos;
  const base = cfg.base;
  const out = {};
  const usados = new Set();
  const id = (n) => { let k = slug(n, 24); let j = 2; while (usados.has(k)) k = `${slug(n, 20)}-${j++}`; usados.add(k); return k; };
  marca.servicos.slice(0, 6).forEach((s, i) => { out[id(s)] = pilarDoServico(s, i, { marca, cat, base }); });
  const n = Object.keys(out).length;
  out[id('como-trabalhamos')] = pilarFixo('processo', { marca, cat, base }, n);
  out[id('duvidas-frequentes')] = pilarFixo('duvidas', { marca, cat, base }, n + 1);
  return out;
}

/** Valida e limpa um pilar vindo da IA. Devolve null se estiver incompleto. */
export function normalizarPilar(p, modelo) {
  if (!p || typeof p !== 'object') return null;
  const s = (x, max = 200) => SEM_TRAVESSAO(typeof x === 'string' ? x : '').slice(0, max);
  const lista = (x, max, tam = 200) => (Array.isArray(x) ? x.map((y) => s(y, tam)).filter((y) => y.length >= 6) : []).slice(0, max);
  const pontos = (Array.isArray(p.pontos) ? p.pontos : []).map((x) => ({ t: s(x?.t, 60), x: s(x?.x, 200) })).filter((x) => x.t && x.x.length >= 15).slice(0, 6);
  const mitos = (Array.isArray(p.mitos) ? p.mitos : []).map((x) => ({ mito: s(x?.mito, 90), verdade: s(x?.verdade, 100) })).filter((x) => x.mito && x.verdade).slice(0, 4);
  const ganchos = lista(p.ganchos, 8, 100).filter((g) => g.includes('{tema}'));
  const out = {
    nome: s(p.nome, 60), resumo: s(p.resumo), dor: s(p.dor), insight: s(p.insight),
    ganchos, pontos, temas: lista(p.temas, 6, 90), hashtags: lista(p.hashtags, 6, 30).map((h) => (h.startsWith('#') ? h : `#${h}`)).filter((h) => /^#[\p{L}\p{N}_]+$/u.test(h)),
    dores: lista(p.dores, 5), mitos, cenas: lista(p.cenas, 4), perguntas: lista(p.perguntas, 5, 100),
  };
  if (!out.nome || !out.resumo || !out.dor || !out.insight || out.ganchos.length < 3 || out.pontos.length < 3 || out.temas.length < 2 || out.mitos.length < 1) return null;
  // o que a IA não deu completo vem do modelo
  for (const k of ['hashtags', 'dores', 'cenas', 'perguntas']) if (out[k].length < 2) out[k] = modelo?.[k] || out[k];
  return { ...out, arte: modelo?.arte, fluxo: modelo?.fluxo, buscas: modelo?.buscas };
}

function promptPilares(marca, cat, modelos) {
  const sistema = [
    `Você é estrategista de conteúdo de ${marca.nome} (${cat.nome}). Crie os PILARES de conteúdo do Instagram da própria marca, em português do Brasil, linguagem simples.`,
    'Regras: nunca prometa resultado, nunca invente número, cliente, depoimento ou case, nunca use travessão (use vírgula, dois-pontos ou ponto).',
    cat.aviso ? `Cuidado regulatório da área: ${cat.aviso}` : '',
    marca.naoFazemos?.length ? `A marca NÃO oferece: ${marca.naoFazemos.join(', ')}.` : '',
    'Responda SOMENTE com JSON: {"pilares":[{"servico":"nome exato do serviço informado ou \\"Como trabalhamos\\" ou \\"Dúvidas de quem vai contratar\\"","nome":"","resumo":"","dor":"","insight":"","ganchos":["6 frases com {tema} no meio"],"pontos":[{"t":"título curto","x":"1 frase"}],"temas":["4 temas de post"],"hashtags":["4 hashtags"],"dores":["3 frases"],"mitos":[{"mito":"","verdade":""}],"cenas":["2 frases iniciando com Imagine"],"perguntas":["3 perguntas de sim ou não"]}]}',
    'Cada pilar com 4 pontos, 2 mitos e 6 ganchos. Frases de até 110 caracteres.',
  ].filter(Boolean).join('\n');
  const usuario = JSON.stringify({ marca: { nome: marca.nome, categoria: cat.nome, publico: marca.publico, posicionamento: marca.posicionamento, servicos: marca.servicos }, pilaresEsperados: Object.values(modelos).map((m) => m.nome) }, null, 2);
  return { system: sistema, user: usuario };
}

/** IA quando houver; senão, ou se a resposta não servir, modelos. `chat` recebe { system, user } e devolve texto. */
export async function gerarPilares({ marca, cfg, chat }) {
  const modelos = pilaresPorModelo({ marca, cfg });
  if (!chat) return { pilares: modelos, origem: 'modelos', aviso: '' };
  const cat = cfg.categorias[marca.categoria] || cfg.categorias.servicos;
  try {
    const raw = extractJson(await chat(promptPilares(marca, cat, modelos)));
    const lista = Array.isArray(raw?.pilares) ? raw.pilares : [];
    const out = {};
    const ids = Object.keys(modelos);
    ids.forEach((id, i) => {
      const alvo = modelos[id];
      const achado = lista.find((x) => String(x?.servico || x?.nome || '').toLowerCase() === alvo.nome.toLowerCase()) || lista[i];
      out[id] = normalizarPilar(achado, alvo) || alvo;
    });
    const deIA = ids.filter((id) => out[id] !== modelos[id]).length;
    if (!deIA) return { pilares: modelos, origem: 'modelos', aviso: 'A IA respondeu fora do formato. Usei os modelos prontos.' };
    return { pilares: out, origem: 'ia', aviso: deIA < ids.length ? `A IA escreveu ${deIA} de ${ids.length} pilares. O resto usa modelos prontos.` : '' };
  } catch (e) {
    return { pilares: modelos, origem: 'modelos', aviso: `A IA não respondeu (${String(e.message).slice(0, 80)}). Usei os modelos prontos.` };
  }
}

