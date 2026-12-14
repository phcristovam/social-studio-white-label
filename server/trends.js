import { chat, extractJson, resolveProvider } from './llm.js';

/**
 * Sugestões de temas de acordo com o mercado de hoje.
 * 1) Busca manchetes recentes (últimos 7 dias) no Google Notícias, por pilar.
 * 2) Com IA: transforma as manchetes em temas completos. Sem IA: usa os temas
 *    prontos do pilar e oferece cada manchete como ponto de partida.
 * Nunca inventa número, fonte ou caso: toda notícia citada vem do feed.
 */


const CACHE_MS = 60 * 60 * 1000;
const cache = new Map();

export const semTravessao = (t) =>
  String(t || '')
    .replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, '$1 a $2')
    .replace(/\s*[\u2013\u2014]\s*/g, ', ');

const decode = (s) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");

/** Lê o RSS sem biblioteca. Devolve [{titulo, fonte, link, data}]. */
export function parseRss(xml) {
  const itens = [];
  for (const m of String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const bloco = m[1];
    const pega = (tag) => decode((bloco.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)) || [])[1] || '').trim();
    let titulo = pega('title');
    let fonte = pega('source');
    if (fonte && titulo.endsWith(` - ${fonte}`)) titulo = titulo.slice(0, -(fonte.length + 3));
    else {
      const i = titulo.lastIndexOf(' - ');
      if (!fonte && i > 20) {
        fonte = titulo.slice(i + 3);
        titulo = titulo.slice(0, i);
      }
    }
    if (titulo) itens.push({ titulo: semTravessao(titulo), fonte, link: pega('link'), data: pega('pubDate') });
  }
  return itens;
}

export async function fetchHeadlines(pilar, { fetchFn = fetch, limite = 8, buscas } = {}) {
  const hit = cache.get(pilar);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.itens;
  const vistos = new Set();
  const todos = [];
  for (const q of buscas && buscas.length ? buscas : ['pequenas empresas tendências de mercado']) {
    try {
      const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:7d')}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
      const res = await fetchFn(url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      for (const it of parseRss(await res.text())) {
        const k = it.titulo.toLowerCase().slice(0, 50);
        if (vistos.has(k)) continue;
        vistos.add(k);
        todos.push(it);
      }
    } catch {
      /* sem internet ou feed fora do ar: segue com o que tiver */
    }
  }
  const itens = todos.sort((a, b) => new Date(b.data) - new Date(a.data)).slice(0, limite);
  if (itens.length) cache.set(pilar, { at: Date.now(), itens });
  return itens;
}

const FORMATOS = new Set(['carrossel', 'reel', 'post']);
const OBJETIVOS = new Set(['leads', 'autoridade', 'engajamento', 'educar']);

function sugestoesProntas(dados, manchetes) {
  const objs = ['educar', 'autoridade', 'engajamento', 'leads'];
  const prontas = dados.temas.map((tema, i) => ({
    tema,
    angulo: dados.insight,
    formato: ['carrossel', 'reel', 'post', 'carrossel'][i % 4],
    objetivo: objs[i % 4],
    motivo: 'Tema atemporal do pilar (modelo pronto).',
    origem: 'modelo',
  }));
  const deNoticia = manchetes.slice(0, 4).map((n, i) => ({
    tema: `${n.titulo.replace(/[.:;!?\s]+$/, '')}: o que isso muda para quem decide`,
    angulo: dados.insight,
    formato: ['carrossel', 'reel'][i % 2],
    objetivo: 'autoridade',
    motivo: 'Baseado em notícia recente. Ligue a IA para um tema mais elaborado.',
    origem: 'noticia',
    noticia: n,
  }));
  return [...deNoticia, ...prontas];
}

function promptSistema(brand) {
  const m = brand.marca;
  return [
    `Você é o estrategista de conteúdo de ${m.nome}. Transforme as manchetes recentes do mercado em temas COMPLETOS de conteúdo para o Instagram da própria marca.`,
    `Posicionamento: ${m.posicionamento}`,
    `Público: ${JSON.stringify(m.publico)}`,
    `Tom: ${JSON.stringify(m.tom)}`,
    `Regras: ${JSON.stringify(m.regras)}`,
    `A marca NÃO faz: ${JSON.stringify(m.naoFazemos)}. Nunca sugira tema que ofereça isso.`,
    'Regras duras: nunca prometer resultado; nunca inventar número, cliente, case ou depoimento; só cite dados que estejam nas manchetes recebidas; nunca usar travessão (use vírgula, dois-pontos ou ponto).',
    'Cada tema é uma frase completa e específica (ex.: "Por que o lead que espera 10 minutos pelo WhatsApp já esfriou"), não uma palavra solta. Ligue o tema a uma manchete quando fizer sentido (campo "manchete" com o índice da lista, ou null se for um tema atemporal que o mercado de hoje reforça).',
    'Responda SOMENTE com JSON: {"sugestoes":[{"tema":"","angulo":"uma frase com o ponto de vista da marca","formato":"carrossel|reel|post","objetivo":"educar|autoridade|engajamento|leads","motivo":"por que vale postar agora","manchete":0}]}. Entregue 6 sugestões.',
  ].join('\n');
}

export function createTrends({ brand, fetchFn, chatFn } = {}) {
  async function suggest({ pilar, provider: requested } = {}) {
    const id = brand.pilares[pilar] ? pilar : Object.keys(brand.pilares)[0];
    const dados = brand.pilares[id];
    const manchetes = await fetchHeadlines(id, { fetchFn, buscas: dados.buscas });
    const provider = chatFn ? requested : await resolveProvider(requested);
    const base = { pilar: id, pilarNome: dados.nome, geradoEm: new Date().toISOString(), manchetes };

    if (provider !== 'offline' && manchetes.length) {
      const user = `Pilar: ${dados.nome}\nResumo do pilar: ${dados.resumo}\nTemas já usados (não repita): ${JSON.stringify(dados.temas)}\n\nManchetes dos últimos 7 dias:\n${manchetes.map((n, i) => `${i}. ${n.titulo} (${n.fonte})`).join('\n')}`;
      let aviso = '';
      for (let t = 0; t < 2; t++) {
        try {
          const obj = extractJson(await (chatFn || chat)(provider, { system: promptSistema(brand), user }));
          const lista = (Array.isArray(obj.sugestoes) ? obj.sugestoes : [])
            .filter((s) => s && String(s.tema || '').trim())
            .map((s) => ({
              tema: semTravessao(String(s.tema).trim()),
              angulo: semTravessao(String(s.angulo || '')),
              formato: FORMATOS.has(s.formato) ? s.formato : 'carrossel',
              objetivo: OBJETIVOS.has(s.objetivo) ? s.objetivo : 'educar',
              motivo: semTravessao(String(s.motivo || '')),
              origem: 'ia',
              ...(Number.isInteger(s.manchete) && manchetes[s.manchete] ? { noticia: manchetes[s.manchete] } : {}),
            }));
          if (!lista.length) throw new Error('nenhuma sugestão válida');
          return { ...base, provider, sugestoes: lista };
        } catch (e) {
          aviso = e.message;
        }
      }
      return { ...base, provider: 'offline', aviso: `A IA não respondeu direito (${aviso}). Mostrando modelos prontos e as notícias.`, sugestoes: sugestoesProntas(dados, manchetes) };
    }

    const aviso = provider === 'offline' ? 'Sem IA ligada: temas prontos do pilar mais as notícias da semana.' : 'Não consegui buscar notícias agora (sem internet?). Mostrando os temas prontos do pilar.';
    return { ...base, provider: 'offline', aviso, sugestoes: sugestoesProntas(dados, manchetes) };
  }

  return { suggest };
}
