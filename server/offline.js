/**
 * Modo offline: versão sem IA de cada agente. Monta o conteúdo a partir dos modelos
 * da marca (brand/pillars.json). Entrada e saída têm exatamente o mesmo formato que
 * os agentes de IA (.claude/agents/*.md), então o resto do estúdio não percebe a diferença.
 */

function hash(str) {
  let h = 2166136261;
  for (const ch of String(str)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function rng(seed) {
  let s = hash(seed) || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const pick = (arr, r) => arr[Math.floor(r() * arr.length) % arr.length];
const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const limpa = (t) => String(t || '').trim().replace(/[.!?]+$/, '');

function shuffleKeepOrder(list, k, r) {
  const idx = list.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, k).sort((a, b) => a - b).map((i) => list[i]);
}

/** Chamadas para ação com o nome e a oferta de entrada da marca. */
function ctas(marca) {
  const curto = marca.nomeCurto || marca.nome || 'a gente';
  const oferta = marca.ofertaEntrada || 'Orçamento sem compromisso';
  return {
    titulo: {
      leads: [
        ['Quer conversar sobre o seu caso?', `${oferta}. Link na bio.`],
        ['Vamos olhar o seu caso?', 'Uma conversa curta, sem compromisso. Link na bio.'],
        ['Ficou com alguma dúvida?', `Fale com ${curto}. Link na bio.`],
      ],
      autoridade: [
        [`Salve este post e siga ${curto}`, 'Conteúdo explicado sem enrolação.'],
        ['Guarde para consultar depois', `Siga ${curto} para ver o próximo.`],
      ],
      engajamento: [
        ['E no seu caso?', 'Conta nos comentários como é por aí.'],
        ['Qual destes você já viveu?', 'Responde nos comentários, a gente conversa.'],
      ],
      educar: [
        ['Envie para quem precisa ver isto', 'Se fez sentido, mande para essa pessoa.'],
        ['Alguém que você conhece precisa disto', 'Mande este post para ela.'],
      ],
    },
    fala: {
      leads: `Quer conversar sobre o seu caso? ${oferta}. O link está na bio.`,
      autoridade: `Salve este vídeo para consultar depois e siga ${curto} para ver o próximo.`,
      engajamento: 'E no seu caso, isso acontece? Responde aqui nos comentários.',
      educar: 'Se fez sentido, manda esse vídeo para quem precisa ver isso.',
    },
  };
}


const unique = (arr) => [...new Set(arr)];
const lcfirst = (s) => (/^[A-ZÀ-Ý][a-zà-ÿ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const semPonto = (s) => String(s || '').replace(/[.!?]+$/, '');
const ESTRUTURAS = ['ponte', 'mito', 'diagnostico', 'cena'];

/** Escolhe uma estrutura que não tenha sido usada nos posts mais recentes. */
function escolheEstrutura(r, recentes = [], permitidas = ESTRUTURAS) {
  const evitar = new Set(recentes.slice(0, 2).map((x) => x.estrutura).filter(Boolean));
  const livres = permitidas.filter((e) => !evitar.has(e));
  return pick(livres.length ? livres : permitidas, r);
}

/** Frases curtas da fala, para virar linhas de UI no vídeo (nada é inventado: vem do roteiro). */
function frasesDe(fala, max = 3) {
  return String(fala || '')
    .split(/(?<=[.!?;])\s+|,\s+/)
    .map((s) => s.trim().replace(/[.!?;,]+$/, ''))
    .filter((s) => s.length >= 8 && s.length <= 62)
    .slice(0, max);
}

const FLUXO_PADRAO = ['Contato', 'Conversa', 'Proposta', 'Entrega'];

function motionDe(c, i, layout, arte, input, brand, h) {
  const tema = String(input.tema || c.tela || '');
  const partes = tema.split(/\s+(?:não é|nao e|ou|x|vs\.?)\s+/i).map((s) => s.trim()).filter(Boolean);
  const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const pontos = (brand?.pilares?.[input.pilar]?.pontos || []).map((p) => p.t);
  const itens = frasesDe(c.fala);
  const comItens = (n) => (itens.length >= 2 ? itens : [...itens, ...pontos].slice(0, n));
  let motion;
  let rotulos;
  if (layout === 'manchete') {
    motion = partes.length === 2 ? 'comparar' : arte === 'janela' || arte === 'app' || arte === 'alvo' ? arte : ['funil', 'rede', 'chat', 'fluxo'].includes(arte) ? arte : 'rede';
    if (motion === 'comparar') rotulos = [cap1(partes[0]).slice(0, 26), cap1(partes[1]).slice(0, 26)];
  } else if (layout === 'problema') motion = 'riscar';
  else if (layout === 'virada') {
    motion = 'grafico';
    rotulos = ['Sem processo', 'Com processo'];
  } else if (layout === 'passo') motion = 'lista';
  else motion = 'botao';
  if (layout === 'passo') motion = i % 2 ? 'progresso' : 'lista';
  if (motion === 'fluxo') rotulos = brand?.pilares?.[input.pilar]?.fluxo || FLUXO_PADRAO;
  return { motion, rotulos: rotulos || [], itens: ['riscar', 'lista', 'progresso'].includes(motion) ? comItens(3) : [] };
}

export const offlineAgents = {
  estrategista(input, brand) {
    const r = rng(`${input.seed ?? Math.random()}|${input.tema}|e`);
    const p = brand.pilares[input.pilar] || Object.values(brand.pilares)[0];
    const tema = cap(limpa(input.tema)) || pick(p.temas, r);
    const objetivo = brand.marca.cta[input.objetivo] ? input.objetivo : 'educar';
    // Prefere um gancho curto; se nenhum couber na capa, usa o próprio tema.
    const opcoes = p.ganchos.map((g) => g.replace('{tema}', tema)).filter((g) => g.length <= 72);
    const usados = new Set((input.recentes || []).map((x) => String(x.gancho || '').toLowerCase()));
    const livres = opcoes.filter((g) => !usados.has(g.toLowerCase()));
    const escolha = livres.length ? livres : opcoes;
    const gancho = escolha.length ? pick(escolha, r) : tema;
    const dor = pick(p.dores && p.dores.length ? p.dores : [p.dor], r);
    const avisos = [];
    if (/\d+\s?%|R\$/.test(tema)) avisos.push('O tema cita número. Só use com dado real e fonte.');
    if (/redes sociais|postagem|instagram|conte[uú]do/i.test(tema)) {
      if ((brand.marca.naoFazemos || []).length) avisos.push(`Tema perto de redes sociais: lembre que ${brand.marca.nomeCurto || 'a marca'} não oferece ${brand.marca.naoFazemos.join(', ').toLowerCase()}.`);
    }
    return {
      angulo: `${p.nome}: ${tema}`,
      dor,
      insight: p.insight,
      publico: brand.marca.publico,
      gancho,
      cta: brand.marca.cta[objetivo],
      pontos: p.pontos.map((x) => x.t),
      avisos,
      tema,
      objetivo,
    };
  },

  copywriter(input, brand) {
    const { brief, formato } = input;
    const pid = input.pilar;
    const p = brand.pilares[pid] || Object.values(brand.pilares)[0];
    const r = rng(`${input.seed ?? Math.random()}|${brief.gancho}|c`);
    const objetivo = brief.objetivo || 'educar';
    const CT = ctas(brand.marca);
    const [ctaTitulo, ctaTexto] = pick(CT.titulo[objetivo] || CT.titulo.educar, r);
    const tags = unique([...p.hashtags, (brand.marca.hashtagBase || '#' + String(brand.marca.nomeCurto || 'marca').toLowerCase().replace(/[^a-z0-9]/g, ''))]).slice(0, 6);
    const dor = brief.dor || p.dor;
    const mitos = p.mitos || [];
    const cenas = p.cenas || [];
    const perguntas = p.perguntas || [];

    if (formato === 'post') {
      const frases = [
        p.insight.length <= 90 ? p.insight : null,
        dor.length <= 90 ? dor : null,
        mitos[0] && mitos[0].verdade.length <= 90 ? mitos[0].verdade : null,
        mitos[1] && mitos[1].verdade.length <= 90 ? mitos[1].verdade : null,
      ].filter(Boolean);
      const frase = pick(frases.length ? frases : [p.insight], r);
      return {
        slides: [{ tipo: 'destaque', titulo: frase, texto: '' }],
        legenda: [brief.gancho, frase === dor ? cenas[0] || p.resumo : dor, brief.cta].join('\n\n'),
        hashtags: tags,
      };
    }

    const n = Math.min(10, Math.max(6, Number(input.numeroSlides) || 7));
    const comGrafico = n >= 7;
    const miolo = n - 3 - (comGrafico ? 1 : 0);
    const permitidas = ESTRUTURAS.filter((e) => (e !== 'mito' || mitos.length) && (e !== 'diagnostico' || perguntas.length >= 3) && (e !== 'cena' || cenas.length >= 2));
    const estrutura = escolheEstrutura(r, input.recentes, permitidas.length ? permitidas : ['ponte']);
    const abertura = {
      ponte: [{ tipo: 'texto', titulo: dor, texto: cenas[0] || p.resumo }],
      mito: mitos.slice(0, 2).map((m) => ({ tipo: 'texto', titulo: `Mito: ${semPonto(m.mito)}`, texto: `Verdade: ${m.verdade}` })),
      diagnostico: [{ tipo: 'lista', titulo: 'Faça este teste rápido', itens: perguntas.slice(0, 3) }],
      cena: [{ tipo: 'texto', titulo: 'Imagine esta cena', texto: cenas[0] }, { tipo: 'texto', titulo: dor, texto: cenas[1] }],
    }[estrutura];
    const pontos = shuffleKeepOrder(p.pontos, Math.min(Math.max(1, miolo), p.pontos.length), r);
    const slides = [
      { tipo: 'capa', titulo: brief.gancho, texto: brief.gancho.includes(p.nome) ? brand.marca.nome : p.nome },
      ...[...abertura, ...pontos.map((x) => ({ tipo: 'texto', titulo: x.t, texto: x.x }))].slice(0, miolo),
    ];
    const pares = mitos.filter((x) => x.mito.length <= 80 && x.verdade.length <= 90).slice(0, 3);
    if (comGrafico && pares.length >= 2 && estrutura !== 'mito' && r() < 0.34) {
      slides.push({ tipo: 'comparacao', titulo: pick(['O mito e o que é verdade', 'Do que se acredita ao que funciona', 'Antes de decidir, compare'], r), texto: 'O que se diz | O que é verdade', itens: pares.map((x) => `${x.mito} | ${x.verdade}`) });
    } else if (comGrafico) {
      const funil = ['estrutura', 'performance', 'landing'].includes(pid);
      slides.push({ tipo: funil ? 'funil' : 'fluxo', titulo: pick(funil ? ['Onde o lead se perde no caminho', 'O funil visto de cima', 'Por onde o contato escapa'] : ['O caminho certo, passo a passo', 'Como isso funciona na prática', 'O fluxo, da entrada à entrega'], r), itens: p.pontos.slice(0, 5).map((x) => x.t) });
    }
    const virada = estrutura === 'diagnostico' ? pick(['Se alguma resposta foi não, ali está o furo do seu caminho.', 'Uma resposta não já mostra por onde começar.'], r) : p.insight;
    slides.push({ tipo: 'destaque', titulo: virada, texto: '' });
    slides.push({ tipo: 'cta', titulo: ctaTitulo, texto: ctaTexto });

    const abre = { ponte: cenas[0] || p.resumo, mito: mitos[0] ? `${semPonto(mitos[0].mito)}? ${mitos[0].verdade}` : dor, diagnostico: `${perguntas[0]} ${perguntas[1]}`, cena: cenas[0] }[estrutura];
    const legenda = [brief.gancho, abre, pontos.slice(0, 4).map((x) => `• ${x.t}`).join('\n'), brief.cta].join('\n\n');
    return { slides, legenda, hashtags: tags, estrutura };
  },

  roteirista(input, brand) {
    const { brief } = input;
    const p = brand.pilares[input.pilar] || Object.values(brand.pilares)[0];
    const r = rng(`${input.seed ?? Math.random()}|${brief.gancho}|r`);
    const objetivo = brief.objetivo || 'educar';
    const passos = shuffleKeepOrder(p.pontos, 2, r);
    const telaCurta = (t) => (t.split(/\s+/).length <= 8 ? t : p.nome);
    const dor = brief.dor || p.dor;
    const mitos = p.mitos || [];
    const cenasP = p.cenas || [];
    const estrutura = escolheEstrutura(r, input.recentes, ['ponte', ...(mitos.length ? ['mito'] : []), ...(cenasP.length ? ['cena'] : [])]);
    const abertura = {
      ponte: { fala: cenasP[0] || p.resumo, tela: 'O problema real' },
      mito: { fala: mitos[0] ? `Quase todo mundo ouve que ${lcfirst(semPonto(mitos[0].mito))}.` : p.resumo, tela: 'O mito' },
      cena: { fala: cenasP[0] || p.resumo, tela: 'Uma cena comum' },
    }[estrutura];
    const viradaFala = estrutura === 'mito' && mitos[0] ? mitos[0].verdade : p.insight;
    const cenas = [
      { tipo: 'gancho', tempo: '0-3s', fala: dor, tela: telaCurta(brief.tema || brief.gancho), visual: 'Close no rosto, olhando para a câmera. Texto grande na tela desde o primeiro quadro.' },
      { tipo: 'problema', tempo: '3-10s', fala: abertura.fala, tela: abertura.tela, visual: 'Plano médio, mesmo cenário. Luz de janela, sem cortes bruscos.' },
      { tipo: 'virada', tempo: '10-18s', fala: viradaFala, tela: estrutura === 'mito' ? 'O que é verdade' : p.nome, visual: 'Corte seco e mais energia. A frase central aparece escrita na tela.' },
      { tipo: 'passo', tempo: '18-26s', fala: passos[0].x, tela: passos[0].t, visual: 'Mostre a tela do computador ou anote o ponto numa folha, perto da câmera.' },
      { tipo: 'passo', tempo: '26-34s', fala: passos[1].x, tela: passos[1].t, visual: 'Mesmo recurso do passo anterior, para manter o ritmo.' },
      { tipo: 'cta', tempo: '34-42s', fala: ctas(brand.marca).fala[objetivo] || ctas(brand.marca).fala.educar, tela: objetivo === 'leads' ? `${brand.marca.ofertaEntrada || 'Fale conosco'}, link na bio` : 'Salve e compartilhe', visual: 'Volta ao close no rosto. Gesto simples apontando para baixo (link na bio).' },
    ];
    return {
      duracao: 42,
      cenas,
      estrutura,
      trilha: 'Batida leve instrumental, volume baixo, sem letra.',
      legenda: [brief.gancho, brief.cta].join('\n\n'),
      hashtags: unique([...p.hashtags, (brand.marca.hashtagBase || '#' + String(brand.marca.nomeCurto || 'marca').toLowerCase().replace(/[^a-z0-9]/g, ''))]).slice(0, 5),
    };
  },

  'diretor-de-arte'(input) {
    const slides = input.slides || [];
    // Cor dominante do carrossel: Veludo (2 de 3) ou Prata (1 de 3), decidida pelo conteúdo. A outra entra de contraponto.
    let h = 7;
    for (const s of slides) for (const c of String(s.titulo || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const dom = h % 3 === 0 ? 'prata' : 'veludo';
    const sec = dom === 'veludo' ? 'prata' : 'veludo';
    let corpo = 0;
    let anterior = dom;
    const out = slides.map((s) => {
      let tema = dom;
      if (s.tipo === 'destaque') tema = 'ambar';
      else if (s.tipo !== 'capa' && s.tipo !== 'cta') {
        if ((s.tipo === 'funil' || s.tipo === 'fluxo' || corpo % 3 === 2) && anterior !== sec) tema = sec;
        corpo++;
      }
      anterior = tema;
      return { tipo: s.tipo, tema };
    });
    return { slides: out, notas: `${dom === 'veludo' ? 'O fundo escuro' : 'O fundo claro'} predomina, ${sec === 'veludo' ? 'o fundo escuro' : 'o fundo claro'} faz o contraponto e a cor de destaque aparece na virada e nos destaques.` };
  },

  /** Direção do vídeo do reel: layout, cor, arte e música de cada cena. Mesma entrada e saída do agente de IA. */
  'diretor-de-video'(input, brand) {
    const cenas = input.cenas || [];
    const ARTES = ['funil', 'alvo', 'rede', 'chat', 'fluxo', 'janela', 'app'];
    const h = hash(cenas.map((c) => c.tela || c.fala || '').join('|'));
    const dom = h % 3 === 0 ? 'prata' : 'veludo';
    const sec = dom === 'veludo' ? 'prata' : 'veludo';
    const principal = brand.pilares?.[input.pilar]?.arte || ARTES[h % ARTES.length];
    const outras = ARTES.filter((a) => a !== principal);
    let passos = 0;
    let anterior = dom;
    const out = cenas.map((c, i) => {
      let layout = 'manchete';
      let tema = dom;
      let arte = principal;
      let numero = '';
      if (c.tipo === 'problema') {
        layout = 'problema';
        tema = sec;
        arte = outras[h % outras.length];
      } else if (c.tipo === 'virada') {
        layout = 'virada';
        tema = 'ambar';
        arte = principal;
      } else if (c.tipo === 'passo') {
        layout = 'passo';
        passos++;
        numero = String(passos);
        tema = passos % 2 === 0 && anterior !== sec ? sec : dom;
        arte = passos === 1 ? 'fluxo' : outras[(h + passos) % outras.length];
        if (arte === principal) arte = 'funil';
      } else if (c.tipo === 'cta') {
        layout = 'cta';
        tema = dom;
        arte = principal;
      }
      anterior = tema;
      return { layout, tema, arte, destaque: '', numero, ...motionDe(c, i, layout, arte, input, brand, h) };
    });
    const bpm = [92, 100, 108, 116][h % 4];
    const raiz = [98, 110, 123.47][(h >>> 3) % 3];
    return {
      dominante: dom,
      musica: { bpm, raiz },
      cenas: out,
      notas: `${dom === 'veludo' ? 'Preto Veludo' : 'Prata Lunar'} predomina, ${sec === 'veludo' ? 'Preto Veludo' : 'Prata Lunar'} faz o contraponto, Âmbar na virada. Trilha a ${bpm} bpm.`,
    };
  },

  'revisor-de-marca'() {
    return {
      aprovado: true,
      nota: null,
      problemas: [],
      resumo: 'Sem IA nesta etapa: valeram só as checagens automáticas de marca.',
    };
  },

  'planejador-editorial'(input, brand) {
    const semanas = Math.min(4, Math.max(1, Number(input.semanas) || 2));
    const porSemana = Math.min(5, Math.max(2, Number(input.porSemana) || 3));
    const dias = { 2: [1, 3], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5] }[porSemana];
    const objetivos = {
      2: ['educar', 'leads'],
      3: ['educar', 'autoridade', 'leads'],
      4: ['educar', 'autoridade', 'engajamento', 'leads'],
      5: ['educar', 'autoridade', 'engajamento', 'educar', 'leads'],
    }[porSemana];
    const ids = Object.keys(brand.pilares);
    const resto = ids.filter((i) => i !== 'estrutura');
    const formatos = ['carrossel', 'reel', 'post'];
    const usados = new Set((input.historico || []).map((t) => String(t).toLowerCase()));
    const uso = {};
    // Primeira segunda-feira a partir da data de início (ou de hoje).
    const base = input.inicio ? new Date(`${input.inicio}T12:00:00`) : new Date();
    base.setHours(12, 0, 0, 0);
    base.setDate(base.getDate() + ((8 - base.getDay()) % 7));
    let rot = 0;
    let fmt = 0;
    const itens = [];
    for (let w = 0; w < semanas; w++) {
      dias.forEach((d, j) => {
        const data = new Date(base);
        data.setDate(base.getDate() + w * 7 + (d - 1));
        const pilar = j === 0 ? 'estrutura' : resto[rot++ % resto.length];
        const pp = brand.pilares[pilar];
        uso[pilar] = uso[pilar] || 0;
        let tema = pp.temas[uso[pilar]++ % pp.temas.length];
        for (let t = 0; usados.has(tema.toLowerCase()) && t < pp.temas.length; t++) tema = pp.temas[uso[pilar]++ % pp.temas.length];
        usados.add(tema.toLowerCase());
        const p2 = (n) => String(n).padStart(2, '0');
        itens.push({
          data: `${data.getFullYear()}-${p2(data.getMonth() + 1)}-${p2(data.getDate())}`,
          formato: formatos[fmt++ % formatos.length],
          pilar,
          tema,
          objetivo: objetivos[j],
        });
      });
    }
    return { itens };
  },
};
