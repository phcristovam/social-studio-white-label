import { mapStrings, semTravessao } from './util.js';

const RE = {
  travessao: /[\u2013\u2014]/,
  promessa: /garant(e|im|ido|ida|imos|ia)|resultados? (certo|garantido)|sem risco|100\s?%|milagr|dobr(ar|e|amos) (as |suas |sua |o )?(vendas|faturamento|receita)|triplic|fique rico|enriquec/i,
  urlFalada: /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|app|br)\b/i,
  numero: /\d+\s?%|R\$\s?\d|\b\d+\s?(x|vezes)\b/i,
  afirmacao: /perfil verificado|24\s?(h|horas)\b|\b8\s?\+?\s?anos|anos de (experi[eê]ncia|mercado)/i,
  emoji: /\p{Extended_Pictographic}/gu,
};

function trecho(texto, re) {
  const m = texto.match(re);
  if (!m) return '';
  const i = Math.max(0, m.index - 20);
  return texto.slice(i, m.index + m[0].length + 20).replace(/\s+/g, ' ').trim();
}

/** Lista [onde, texto] de todo texto livre do conteúdo. */
function textos(c, formato) {
  const out = [];
  if (formato === 'reel') {
    (c.cenas || []).forEach((cena, i) => {
      out.push([`cena ${i + 1}, fala`, cena.fala, { fala: true }]);
      out.push([`cena ${i + 1}, texto na tela`, cena.tela]);
      out.push([`cena ${i + 1}, direção visual`, cena.visual]);
    });
  } else {
    (c.slides || []).forEach((s, i) => {
      out.push([`slide ${i + 1}, título`, s.titulo]);
      out.push([`slide ${i + 1}, texto`, s.texto]);
      (s.itens || []).forEach((it, j) => out.push([`slide ${i + 1}, item ${j + 1}`, it]));
    });
  }
  out.push(['legenda', c.legenda]);
  return out.filter(([, t]) => typeof t === 'string' && t.length);
}

/**
 * Checagem automática de marca. Devolve o conteúdo já sem travessões
 * e a lista de problemas (gravidade: corrigido, bloqueio ou aviso).
 */
const STOP = new Set(['para', 'com', 'uma', 'que', 'não', 'nao', 'mais', 'como', 'dos', 'das', 'por', 'pra', 'seu', 'sua', 'seus', 'suas', 'isso', 'esta', 'este', 'você', 'voce', 'tem', 'são', 'sao', 'foi', 'ser', 'ter', 'está', 'esse', 'essa', 'mas', 'quando', 'onde', 'sem', 'sobre']);
const palavrasChave = (t) => new Set(String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w)));
const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Regex do bordão (slogan) da marca: ignora maiúsculas, vírgula e acento comum. Null se a marca não tem bordão. */
const regexBordao = (b) => {
  const palavras = String(b || '').replace(/[.,;:!?]/g, ' ').split(/\s+/).filter(Boolean);
  return palavras.length >= 2 ? new RegExp(palavras.map(escRe).join(',?\\s+'), 'gi') : null;
};
/** Regex do que a marca NÃO faz (padroes escritos pelo instalador ou pela marca). Null se não houver. */
const regexNaoFazemos = (marca) => {
  const ps = (marca.padroesProibidos || []).filter(Boolean);
  if (!ps.length) return null;
  try { return new RegExp(ps.join('|'), 'i'); } catch { return null; }
};

/** Repetição dentro da peça (mesma ideia em dois lugares, bordão demais) e contra os posts recentes. */
function checarRepeticao(c, formato, recentes, marca = {}) {
  const BORDAO = regexBordao(marca.bordao);
  const out = [];
  const blocos = [];
  if (formato === 'reel') (c.cenas || []).forEach((x, i) => blocos.push([`cena ${i + 1}`, x.fala]));
  else (c.slides || []).forEach((s, i) => blocos.push([`slide ${i + 1}`, [s.titulo, s.texto, ...(s.itens || [])].join(' ')]));
  const conj = blocos.map(([onde, t]) => [onde, palavrasChave(t)]);
  for (let i = 0; i < conj.length; i++) {
    for (let j = i + 1; j < conj.length; j++) {
      const [a, A] = conj[i];
      const [b, B] = conj[j];
      if (A.size < 4 || B.size < 4) continue;
      const comum = [...A].filter((w) => B.has(w)).length;
      const sim = comum / Math.min(A.size, B.size);
      if (sim >= 0.6) out.push({ id: 'repeticao', gravidade: 'aviso', onde: `${a} e ${b}`, mensagem: 'Os dois dizem quase a mesma coisa.', sugestao: 'Cada slide ou cena traz uma ideia nova. Corte um ou troque por outro ponto.' });
    }
  }
  const nBordao = BORDAO ? Math.max((blocos.map(([, t]) => t).join(' ').match(BORDAO) || []).length, ((c.legenda || '').match(BORDAO) || []).length) : 0;
  if (nBordao > 1) out.push({ id: 'repeticao', gravidade: 'aviso', onde: 'peça inteira', mensagem: `O bordão "${String(marca.bordao).replace(/[.]+$/, '')}" aparece ${nBordao} vezes.`, sugestao: 'Use o bordão no máximo uma vez por peça.' });
  const aberturas = (recentes || []).map((r) => String(r.gancho || '').trim().toLowerCase()).filter(Boolean);
  const capa = String((formato === 'reel' ? c.cenas?.[0]?.tela : c.slides?.[0]?.titulo) || '').trim().toLowerCase();
  if (capa && aberturas.includes(capa)) out.push({ id: 'repeticao', gravidade: 'aviso', onde: 'abertura', mensagem: 'A abertura é igual à de um post recente.', sugestao: 'Escolha outro gancho ou outro ângulo.' });
  return out;
}

export function checkContent(input, formato, brand = {}, opts = {}) {
  const problemas = [];
  let c = structuredClone(input || {});

  // 1. Travessão: corrige sozinho.
  const antes = JSON.stringify(c);
  c = mapStrings(c, semTravessao);
  if (JSON.stringify(c) !== antes) {
    problemas.push({
      id: 'travessao',
      gravidade: 'corrigido',
      onde: 'vários trechos',
      mensagem: 'Havia travessão. A regra da marca é nunca usar.',
      sugestao: 'Já troquei por vírgula ou "a" entre números.',
    });
  }

  const reNaoFazemos = regexNaoFazemos(brand);
  const termos = (brand.termosProibidos || []).map((t) => t.toLowerCase());
  const afirmacoes = (brand.claimsAConfirmar || []).map((t) => t.toLowerCase());

  for (const [onde, texto, extra] of textos(c, formato)) {
    const baixo = texto.toLowerCase();
    if (RE.promessa.test(texto) || termos.some((t) => baixo.includes(t))) {
      problemas.push({
        id: 'promessa',
        gravidade: 'bloqueio',
        onde,
        mensagem: `Promessa de resultado ou garantia: "${trecho(texto, RE.promessa) || texto.slice(0, 50)}".`,
        sugestao: `Troque por método e acompanhamento. ${brand.nomeCurto || 'A marca'} não garante resultado.`,
      });
    }
    if (extra?.fala && RE.urlFalada.test(texto)) {
      problemas.push({
        id: 'url-falada',
        gravidade: 'bloqueio',
        onde,
        mensagem: 'Endereço de site dentro da fala. Ninguém consegue anotar lendo em voz alta.',
        sugestao: 'Diga "link na bio".',
      });
    }
    if (RE.numero.test(texto)) {
      problemas.push({
        id: 'numero',
        gravidade: 'aviso',
        onde,
        mensagem: `Número ou porcentagem: "${trecho(texto, RE.numero)}".`,
        sugestao: 'Só mantenha se for um dado real com fonte. Caso contrário, remova ou marque como exemplo ilustrativo.',
      });
    }
    if (reNaoFazemos && reNaoFazemos.test(texto)) {
      problemas.push({
        id: 'posicionamento',
        gravidade: 'aviso',
        onde,
        mensagem: `Cita algo que ${brand.nomeCurto || 'a marca'} não faz: "${trecho(texto, reNaoFazemos)}".`,
        sugestao: 'Use só para explicar o que NÃO fazemos. Nunca como oferta.',
      });
    }
    if (RE.afirmacao.test(texto) || afirmacoes.some((t) => baixo.includes(t))) {
      problemas.push({
        id: 'afirmacao',
        gravidade: 'aviso',
        onde,
        mensagem: `Afirmação que ainda precisa de confirmação: "${trecho(texto, RE.afirmacao) || texto.slice(0, 50)}".`,
        sugestao: `Confirme com ${brand.responsavel || 'o responsável'} antes de publicar.`,
      });
    }
  }

  // 2. Tamanhos
  if (formato === 'reel') {
    const total = Number(c.duracao) || 0;
    if (total > 60) problemas.push({ id: 'tamanho', gravidade: 'aviso', onde: 'duração', mensagem: `Reel com ${total}s.`, sugestao: 'Fique entre 30 e 45 segundos.' });
    if (!(c.cenas || []).length) problemas.push({ id: 'tamanho', gravidade: 'bloqueio', onde: 'roteiro', mensagem: 'Roteiro sem cenas.', sugestao: 'Gere de novo.' });
    (c.cenas || []).forEach((cena, i) => {
      const palavras = String(cena.fala || '').trim().split(/\s+/).filter(Boolean).length;
      if (palavras > 28) problemas.push({ id: 'tamanho', gravidade: 'aviso', onde: `cena ${i + 1}, fala`, mensagem: `Fala com ${palavras} palavras.`, sugestao: 'Corte para até 18 palavras por cena.' });
    });
    const ultima = (c.cenas || []).at(-1);
    if (ultima && ultima.tipo !== 'cta') problemas.push({ id: 'cta', gravidade: 'aviso', onde: 'última cena', mensagem: 'O reel não termina com CTA.', sugestao: 'Feche com uma chamada para ação.' });
  } else {
    const slides = c.slides || [];
    if (!slides.length) problemas.push({ id: 'tamanho', gravidade: 'bloqueio', onde: 'slides', mensagem: 'Nenhum slide.', sugestao: 'Gere de novo.' });
    if (formato === 'carrossel' && slides.length && (slides.length < 5 || slides.length > 10)) {
      problemas.push({ id: 'tamanho', gravidade: 'aviso', onde: 'carrossel', mensagem: `Carrossel com ${slides.length} slides.`, sugestao: 'O ideal fica entre 5 e 9 slides.' });
    }
    slides.forEach((s, i) => {
      if ((s.titulo || '').length > 80) problemas.push({ id: 'tamanho', gravidade: 'aviso', onde: `slide ${i + 1}, título`, mensagem: `Título com ${s.titulo.length} caracteres.`, sugestao: 'Encurte para até 60.' });
      if ((s.texto || '').length > 260) problemas.push({ id: 'tamanho', gravidade: 'aviso', onde: `slide ${i + 1}, texto`, mensagem: `Texto com ${s.texto.length} caracteres.`, sugestao: 'Encurte para até 200.' });
      if ((s.itens || []).length > 6) problemas.push({ id: 'tamanho', gravidade: 'aviso', onde: `slide ${i + 1}, lista`, mensagem: 'Lista com mais de 6 itens.', sugestao: 'Use de 3 a 5.' });
    });
    if (formato === 'carrossel' && slides.length && slides.at(-1).tipo !== 'cta') {
      problemas.push({ id: 'cta', gravidade: 'aviso', onde: 'último slide', mensagem: 'O carrossel não termina com slide de CTA.', sugestao: 'Feche com uma chamada para ação.' });
    }
  }

  const legenda = c.legenda || '';
  if (legenda.length > 2200) problemas.push({ id: 'tamanho', gravidade: 'bloqueio', onde: 'legenda', mensagem: `Legenda com ${legenda.length} caracteres (limite 2.200).`, sugestao: 'Encurte.' });
  if (!legenda.trim()) problemas.push({ id: 'tamanho', gravidade: 'aviso', onde: 'legenda', mensagem: 'Legenda vazia.', sugestao: 'Escreva uma legenda com CTA.' });

  const tags = c.hashtags || [];
  if (tags.length < 3 || tags.length > 10) problemas.push({ id: 'hashtags', gravidade: 'aviso', onde: 'hashtags', mensagem: `${tags.length} hashtags.`, sugestao: 'Use de 4 a 8.' });

  const exclamacoes = (legenda.match(/!/g) || []).length;
  const emojis = (legenda.match(RE.emoji) || []).length;
  if (exclamacoes > 2) problemas.push({ id: 'tom', gravidade: 'aviso', onde: 'legenda', mensagem: `${exclamacoes} pontos de exclamação.`, sugestao: 'A voz da marca é sóbria. Use no máximo 1 ou 2.' });
  if (emojis > 2) problemas.push({ id: 'tom', gravidade: 'aviso', onde: 'legenda', mensagem: `${emojis} emojis.`, sugestao: 'No máximo 2.' });

  problemas.push(...checarRepeticao(c, formato, opts.recentes, brand));

  const aprovado = !problemas.some((p) => p.gravidade === 'bloqueio');
  return { aprovado, problemas, conteudo: c };
}
