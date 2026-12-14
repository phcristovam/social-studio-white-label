import { chat, extractJson, resolveProvider } from './llm.js';
import { offlineAgents } from './offline.js';
import { buildSystemPrompt, loadAgents, loadBrand, loadSkills } from './registry.js';
import { checkContent } from './guard.js';

const TIPOS = new Set(['capa', 'texto', 'lista', 'fluxo', 'funil', 'comparacao', 'destaque', 'cta']);
const ARTES = new Set(['funil', 'alvo', 'rede', 'chat', 'fluxo', 'janela', 'app']);
const TEMAS = new Set(['veludo', 'prata', 'ambar']);
const FORMATOS = new Set(['carrossel', 'reel', 'post']);
const LAYOUTS_VIDEO = new Set(['manchete', 'problema', 'virada', 'passo', 'cta']);
export const MOTIONS = new Set(['comparar', 'lista', 'riscar', 'grafico', 'progresso', 'fluxo', 'rede', 'chat', 'funil', 'janela', 'app', 'alvo', 'botao']);
const MOTION_DO_LAYOUT = { manchete: 'rede', problema: 'riscar', virada: 'grafico', passo: 'lista', cta: 'botao' };
const OBJETIVOS = new Set(['leads', 'autoridade', 'engajamento', 'educar']);
const CENAS = new Set(['gancho', 'problema', 'virada', 'passo', 'cta']);

const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));

/** Cada agente tem um validador: devolve texto de erro ou null. */
const validadores = {
  estrategista: (o) => (!o?.gancho || !o?.cta ? 'faltou gancho ou cta' : null),
  copywriter: (o) => {
    if (!Array.isArray(o?.slides) || !o.slides.length) return 'faltou a lista slides';
    if (o.slides.some((s) => !s || !str(s.titulo))) return 'há slide sem titulo';
    if (!str(o.legenda)) return 'faltou a legenda';
    return null;
  },
  roteirista: (o) => {
    if (!Array.isArray(o?.cenas) || o.cenas.length < 3) return 'faltou a lista cenas (mínimo 3)';
    if (o.cenas.some((c) => !str(c?.fala))) return 'há cena sem fala';
    return null;
  },
  'diretor-de-arte': (o) => (!Array.isArray(o?.slides) ? 'faltou a lista slides' : null),
  'diretor-de-video': (o) => {
    if (!Array.isArray(o?.cenas) || !o.cenas.length) return 'faltou a lista cenas';
    return null;
  },
  'revisor-de-marca': (o) => (!o || !Array.isArray(o.problemas) ? 'faltou a lista problemas' : null),
  'planejador-editorial': (o) => {
    if (!Array.isArray(o?.itens) || !o.itens.length) return 'faltou a lista itens';
    if (o.itens.some((i) => !/^\d{4}-\d{2}-\d{2}$/.test(str(i.data)) || !str(i.tema))) return 'item sem data AAAA-MM-DD ou sem tema';
    return null;
  },
};

/** Plano visual do vídeo: aceita só valores conhecidos, e sempre uma entrada por cena. */
export function normalizePlano(r, n) {
  const dom = ['veludo', 'prata'].includes(r?.dominante) ? r.dominante : 'veludo';
  const cenas = [...Array(n)].map((_, i) => {
    const c = r?.cenas?.[i] || {};
    return {
      layout: LAYOUTS_VIDEO.has(c.layout) ? c.layout : 'manchete',
      tema: TEMAS.has(c.tema) ? c.tema : dom,
      arte: ARTES.has(c.arte) ? c.arte : 'funil',
      destaque: str(c.destaque),
      numero: str(c.numero),
      motion: MOTIONS.has(c.motion) ? c.motion : MOTION_DO_LAYOUT[LAYOUTS_VIDEO.has(c.layout) ? c.layout : 'manchete'],
      rotulos: (Array.isArray(c.rotulos) ? c.rotulos : []).map(str).filter(Boolean).slice(0, 4),
      itens: (Array.isArray(c.itens) ? c.itens : []).map(str).filter(Boolean).slice(0, 4),
    };
  });
  const bpm = Number(r?.musica?.bpm);
  const raiz = Number(r?.musica?.raiz);
  return {
    dominante: dom,
    musica: { bpm: bpm >= 70 && bpm <= 140 ? bpm : 100, raiz: raiz >= 70 && raiz <= 200 ? raiz : 110 },
    cenas,
    notas: str(r?.notas),
  };
}

export function normalizeContent(c, formato) {
  const out = { ...c };
  out.legenda = str(c.legenda);
  out.hashtags = (Array.isArray(c.hashtags) ? c.hashtags : [])
    .map((h) => str(h).trim())
    .filter(Boolean)
    .map((h) => (h.startsWith('#') ? h : `#${h}`));
  if (formato === 'reel') {
    out.duracao = Number(c.duracao) || 40;
    out.trilha = str(c.trilha);
    out.cenas = (c.cenas || []).map((x) => ({
      tipo: CENAS.has(x.tipo) ? x.tipo : 'passo',
      tempo: str(x.tempo),
      fala: str(x.fala),
      tela: str(x.tela),
      visual: str(x.visual),
    }));
  } else {
    out.slides = (c.slides || []).map((s) => ({
      tipo: TIPOS.has(s.tipo) ? s.tipo : 'texto',
      titulo: str(s.titulo),
      texto: str(s.texto),
      ...(Array.isArray(s.itens) ? { itens: s.itens.map(str) } : {}),
      ...(str(s.destaque) ? { destaque: str(s.destaque) } : {}),
      ...(ARTES.has(s.arte) ? { arte: s.arte } : {}),
      ...(TEMAS.has(s.tema) ? { tema: s.tema } : {}),
    }));
    if (formato === 'post') out.slides = out.slides.slice(0, 1);
  }
  return out;
}

function resumoDoPasso(agente, o) {
  switch (agente) {
    case 'estrategista': return `Gancho: ${o.gancho}`;
    case 'copywriter': return `${o.slides.length} slide(s) e legenda de ${str(o.legenda).length} caracteres`;
    case 'roteirista': return `${o.cenas.length} cenas, cerca de ${o.duracao || 40}s`;
    case 'diretor-de-arte': return str(o.notas) || 'Temas de cor definidos';
    case 'diretor-de-video': return str(o.notas) || 'Plano visual do vídeo definido';
    case 'revisor-de-marca': return str(o.resumo) || 'Revisão feita';
    case 'planejador-editorial': return `${o.itens.length} posts planejados`;
    default: return '';
  }
}

export function createStudio({ providerOverride, brandDir } = {}) {
  const agents = loadAgents();
  const skills = loadSkills();
  const brand = loadBrand(brandDir);

  /** Recarrega marca e pilares do disco, mantendo o mesmo objeto (quem já guardou `brand` enxerga a mudança). */
  function reloadBrand(dir = brandDir) {
    const b = loadBrand(dir);
    brand.marca = b.marca;
    brand.pilares = b.pilares;
    return brand;
  }

  /** Roda um agente: IA quando disponível, modelos prontos como reserva. */
  async function runAgent(ctx, agentId, input) {
    const t0 = Date.now();
    const emit = ctx.emit || (() => {});
    emit({ type: 'step', agent: agentId, status: 'running' });
    const validar = validadores[agentId];
    let resultado;
    let status = 'done';
    let aviso = '';

    if (ctx.provider === 'offline') {
      resultado = offlineAgents[agentId](input, brand);
    } else {
      const agent = agents.find((a) => a.id === agentId);
      const system = buildSystemPrompt(agent, skills, brand);
      const pilarDados = brand.pilares[input.pilar];
      const entrada = { ...input, ...(pilarDados ? { pilarDados } : {}) };
      let user = `Entrada (JSON):\n${JSON.stringify(entrada, null, 2)}`;
      for (let tentativa = 0; tentativa < 2 && !resultado; tentativa++) {
        try {
          const texto = await (ctx.chat || chat)(ctx.provider, { system, user });
          const obj = extractJson(texto);
          const erro = validar(obj);
          if (erro) throw new Error(erro);
          resultado = obj;
        } catch (e) {
          aviso = e.message;
          user += `\n\nSua resposta anterior falhou: ${e.message}. Responda de novo, só com o JSON no formato pedido.`;
        }
      }
      if (!resultado) {
        status = 'fallback';
        resultado = offlineAgents[agentId](input, brand);
        aviso = `A IA não respondeu direito (${aviso}). Usei o modelo pronto neste passo.`;
      }
    }
    emit({ type: 'step', agent: agentId, status, ms: Date.now() - t0, resumo: resumoDoPasso(agentId, resultado), aviso });
    return resultado;
  }

  async function createContent(raw, { emit, chat: chatFn } = {}) {
    const formato = FORMATOS.has(raw.formato) ? raw.formato : 'carrossel';
    const pilar = brand.pilares[raw.pilar] ? raw.pilar : Object.keys(brand.pilares)[0];
    const objetivo = OBJETIVOS.has(raw.objetivo) ? raw.objetivo : 'educar';
    const provider = chatFn ? raw.provider : await resolveProvider(raw.provider || providerOverride);
    const ctx = { provider, emit, chat: chatFn };
    const seed = raw.seed ?? Math.random();
    const recentes = (Array.isArray(raw.recentes) ? raw.recentes : []).slice(0, 12).map((x) => ({ gancho: str(x?.gancho), estrutura: str(x?.estrutura) }));
    const base = { formato, pilar, tema: str(raw.tema).trim(), objetivo, tom: raw.tom || '', seed, recentes };
    const log = [];
    const wrapEmit = (ev) => {
      if (ev.type === 'step' && ev.status !== 'running') log.push({ agente: ev.agent, status: ev.status, ms: ev.ms, resumo: ev.resumo, aviso: ev.aviso });
      emit?.(ev);
    };
    ctx.emit = wrapEmit;

    const brief = await runAgent(ctx, 'estrategista', base);
    brief.objetivo = objetivo;
    brief.tema = brief.tema || base.tema;

    const escritor = formato === 'reel' ? 'roteirista' : 'copywriter';
    const numeroSlides = Math.min(10, Math.max(6, Number(raw.numeroSlides) || 7));
    const escrever = async (feedback) =>
      normalizeContent(
        await runAgent(ctx, escritor, { brief, formato, pilar, numeroSlides, seed, recentes, ...(feedback ? { feedback } : {}) }),
        formato,
      );

    const arte = async (conteudo) => {
      if (formato === 'reel') {
        const r = await runAgent(ctx, 'diretor-de-video', { pilar, seed, tema: brief.tema || base.tema, cenas: conteudo.cenas.map((c) => ({ tipo: c.tipo, tela: c.tela, fala: c.fala })) });
        conteudo.plano = normalizePlano(r, conteudo.cenas.length);
        return conteudo;
      }
      const r = await runAgent(ctx, 'diretor-de-arte', {
        formato,
        slides: conteudo.slides.map((s) => ({ tipo: s.tipo, titulo: s.titulo, texto: s.texto })),
      });
      conteudo.slides.forEach((s, i) => {
        const t = r.slides?.[i]?.tema;
        s.tema = TEMAS.has(t) ? t : 'veludo';
      });
      conteudo.notasDeArte = str(r.notas);
      return conteudo;
    };

    let conteudo = await arte(await escrever());

    // Revisão: regras em código + (com IA) revisor de marca.
    wrapEmit({ type: 'step', agent: 'revisor-de-marca', status: 'running' });
    const t0 = Date.now();
    let guard = checkContent(conteudo, formato, brand.marca, { recentes });
    let revisaoIA = null;
    if (ctx.provider !== 'offline') {
      const sub = { ...ctx, emit: () => {} };
      revisaoIA = await runAgent(sub, 'revisor-de-marca', { conteudo: guard.conteudo, brief, formato, problemasAutomaticos: guard.problemas });
      const novos = (revisaoIA.problemas || []).map((p) => ({ id: 'revisor', gravidade: p.gravidade === 'bloqueio' ? 'bloqueio' : 'aviso', onde: str(p.onde), mensagem: str(p.mensagem), sugestao: str(p.sugestao) }));
      guard = { ...guard, problemas: [...guard.problemas, ...novos], aprovado: guard.aprovado && novos.every((p) => p.gravidade !== 'bloqueio') };
    }
    // Uma rodada de correção quando algo bloqueia.
    if (!guard.aprovado && ctx.provider !== 'offline') {
      const feedback = guard.problemas.filter((p) => p.gravidade === 'bloqueio').map((p) => `${p.onde}: ${p.mensagem} ${p.sugestao}`);
      conteudo = await arte(await escrever(feedback));
      const g2 = checkContent(conteudo, formato, brand.marca);
      guard = { ...g2, problemas: [...g2.problemas, { id: 'revisor', gravidade: 'corrigido', onde: 'conteúdo', mensagem: 'A revisão pediu correção e o texto foi reescrito uma vez.', sugestao: feedback.join(' | ') }] };
    }
    conteudo = guard.conteudo;
    const revisao = {
      aprovado: guard.aprovado,
      problemas: guard.problemas,
      resumo: revisaoIA?.resumo || (guard.problemas.filter((p) => p.gravidade !== 'corrigido').length ? 'Há pontos para você olhar antes de publicar.' : 'Nenhum problema encontrado nas regras da marca.'),
      nota: revisaoIA?.nota ?? null,
    };
    const abertos = guard.problemas.filter((p) => p.gravidade !== 'corrigido').length;
    wrapEmit({ type: 'step', agent: 'revisor-de-marca', status: 'done', ms: Date.now() - t0, resumo: abertos ? `${abertos} ponto(s) para olhar` : 'Tudo certo com a marca', aviso: '' });

    return {
      formato,
      pilar,
      tema: brief.tema,
      objetivo,
      provider: ctx.provider,
      status: 'rascunho',
      brief,
      conteudo,
      revisao,
      log,
    };
  }

  /** Checagem rápida (só regras em código) para o que o usuário editou na tela. */
  function reviewContent(conteudo, formato) {
    const g = checkContent(conteudo, formato, brand.marca);
    return { conteudo: g.conteudo, revisao: { aprovado: g.aprovado, problemas: g.problemas, resumo: g.aprovado ? 'Checagem automática concluída.' : 'Há bloqueios nas regras da marca.', nota: null } };
  }

  async function planCalendar(raw, { chat: chatFn, emit } = {}) {
    const provider = chatFn ? raw.provider : await resolveProvider(raw.provider || providerOverride);
    const ctx = { provider, emit, chat: chatFn };
    const entrada = {
      inicio: raw.inicio,
      semanas: raw.semanas,
      porSemana: raw.porSemana,
      pilares: Object.entries(brand.pilares).map(([id, p]) => ({ id, nome: p.nome, temas: p.temas })),
      historico: raw.historico || [],
    };
    const r = await runAgent(ctx, 'planejador-editorial', entrada);
    const itens = r.itens
      .map((i) => ({
        data: str(i.data),
        formato: FORMATOS.has(i.formato) ? i.formato : 'carrossel',
        pilar: brand.pilares[i.pilar] ? i.pilar : Object.keys(brand.pilares)[0],
        tema: str(i.tema),
        objetivo: OBJETIVOS.has(i.objetivo) ? i.objetivo : 'educar',
      }))
      .sort((a, b) => a.data.localeCompare(b.data));
    return { itens, provider };
  }

  return { agents, skills, brand, reloadBrand, createContent, reviewContent, planCalendar };
}
