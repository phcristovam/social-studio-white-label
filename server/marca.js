/** Configuração da marca (white label): onde fica, como validar o que o instalador informa e como montar marca.json. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson, writeJson, slug } from './util.js';
import { baixarFontes as baixarFontesPadrao } from './fontes.js';
import { gerarPilares as gerarPilaresPadrao } from './pilares.js';

export const BRAND_DIR = process.env.STUDIO_BRAND_DIR ? path.resolve(process.env.STUDIO_BRAND_DIR) : path.join(ROOT, 'brand');
export const ASSETS_DIR = process.env.STUDIO_ASSETS_DIR ? path.resolve(process.env.STUDIO_ASSETS_DIR) : path.join(ROOT, 'web', 'assets');

const SEM_TRAVESSAO = (t) => String(t ?? '').replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, '$1 a $2').replace(/\s*[\u2013\u2014]\s*/g, ', ');
const limpo = (t, max = 200) => SEM_TRAVESSAO(t).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export const carregarCategorias = () => readJson(path.join(ROOT, 'brand', 'categorias.json'), { base: {}, categorias: {}, paletas: [], fontes: [] });

export function carregarMarca(dir = BRAND_DIR) {
  return { marca: readJson(path.join(dir, 'marca.json'), {}), pilares: readJson(path.join(dir, 'pillars.json'), {}) };
}

export const estaConfigurada = (brand) => !!brand?.marca?.configurado && Object.keys(brand?.pilares || {}).length > 0;

/* ---------- cores ---------- */
export const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export function luminancia(hex) {
  const [r, g, b] = rgb(hex).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/* ---------- contatos ---------- */
export function normalizaWhatsapp(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (!d) return { texto: '', link: '' };
  if (d.length <= 11) d = `55${d}`;
  const nac = d.startsWith('55') ? d.slice(2) : d;
  const fmt = nac.length === 11 ? `(${nac.slice(0, 2)}) ${nac.slice(2, 7)}-${nac.slice(7)}` : nac.length === 10 ? `(${nac.slice(0, 2)}) ${nac.slice(2, 6)}-${nac.slice(6)}` : nac;
  return { texto: d.startsWith('55') ? `+55 ${fmt}` : `+${d}`, link: `https://wa.me/${d}` };
}

const listaPt = (a) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} e ${a.at(-1)}`);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Valida o que o instalador preencheu. Devolve `erros` (impedem salvar), `avisos` e os `dados` já limpos. */
export function validarSetup(input = {}, cfg = carregarCategorias()) {
  const erros = [];
  const avisos = [];
  const d = {};
  d.nome = limpo(input.nome, 60);
  if (d.nome.length < 2) erros.push('Informe o nome da empresa.');
  d.nomeCurto = limpo(input.nomeCurto, 40) || d.nome;
  d.responsavel = limpo(input.responsavel, 60);
  d.site = limpo(input.site, 120).replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  d.whatsapp = limpo(input.whatsapp, 30);
  d.handle = limpo(input.handle, 40).replace(/^@+/, '');
  d.descricao = limpo(input.descricao, 280);
  d.bordao = limpo(input.bordao, 80);
  d.ofertaEntrada = limpo(input.ofertaEntrada, 40) || 'Orçamento sem compromisso';
  d.categoria = String(input.categoria || '');
  if (!cfg.categorias[d.categoria]) erros.push('Escolha a categoria do negócio.');
  const cat = cfg.categorias[d.categoria] || cfg.categorias.servicos || {};
  d.publico = limpo(input.publico, 240) || cat.publico || '';
  const lista = (v, max, tam) => [...new Set((Array.isArray(v) ? v : String(v || '').split('\n')).map((x) => limpo(x, tam)).filter((x) => x.length >= 2))].slice(0, max);
  d.servicos = lista(input.servicos, 8, 60);
  if (!d.servicos.length) erros.push('Informe pelo menos um serviço ou produto.');
  if (Array.isArray(input.servicos) && input.servicos.length > 8) avisos.push('Usei só os 8 primeiros serviços.');
  d.naoFazemos = lista(input.naoFazemos, 8, 60);
  const c = input.cores || {};
  d.cores = { escuro: String(c.escuro || '').trim(), claro: String(c.claro || '').trim(), destaque: String(c.destaque || '').trim() };
  for (const k of ['escuro', 'claro', 'destaque']) if (!HEX.test(d.cores[k])) erros.push(`A cor ${k} precisa ter o formato #RRGGBB.`);
  if (!erros.length) {
    if (luminancia(d.cores.escuro) > 0.18) avisos.push('A cor escura está clara demais para fundo. Os textos claros podem perder leitura.');
    if (luminancia(d.cores.claro) < 0.45) avisos.push('A cor clara está escura demais para ser fundo claro.');
    if (contraste(d.cores.escuro, d.cores.claro) < 7) avisos.push('Pouco contraste entre a cor escura e a clara.');
    if (contraste(d.cores.escuro, d.cores.destaque) < 3) avisos.push('A cor de destaque tem pouco contraste com o fundo escuro.');
  }
  d.fonte = String(input.fonte || 'archivo-manrope');
  if (!cfg.fontes.some((f) => f.id === d.fonte)) d.fonte = 'archivo-manrope';
  d.logo = typeof input.logo === 'string' && input.logo.startsWith('data:image/png;base64,') ? input.logo : '';
  if (d.logo && Buffer.from(d.logo.split(',')[1] || '', 'base64').length > 3 * 1024 * 1024) {
    erros.push('O logo ficou grande demais (limite de 3 MB).');
    d.logo = '';
  }
  d.logoModo = input.logoModo === 'mono' ? 'mono' : 'original';
  d.manterLogo = !!input.manterLogo;
  d.usarIA = !!input.usarIA;
  return { erros, avisos, dados: d };
}

/** Monta marca.json a partir dos dados validados. `fontes` e `logo` chegam já resolvidos (arquivos gravados). */
export function construirMarca(d, cfg = carregarCategorias(), { fontes, logo } = {}) {
  const cat = cfg.categorias[d.categoria] || cfg.categorias.servicos;
  const base = cfg.base;
  const site = d.site;
  const w = normalizaWhatsapp(d.whatsapp);
  const aviso = cat.aviso || '';
  const marca = {
    configurado: true,
    nome: d.nome,
    nomeCurto: d.nomeCurto,
    responsavel: d.responsavel,
    categoria: d.categoria,
    categoriaNome: cat.nome,
    fonteId: d.fonte,
    descricaoInformada: d.descricao,
    site,
    siteCompleto: site ? `https://${site}/` : '',
    whatsapp: w.texto,
    whatsappLink: w.link,
    handle: d.handle,
    handleNota: 'Quando o @ do Instagram estiver preenchido, os CTAs podem citá-lo. Enquanto estiver vazio, usam "link na bio".',
    posicionamento: d.descricao || `${d.nome} é ${cat.descricao} que oferece ${listaPt(d.servicos.map((s) => s.toLowerCase()))}.`,
    bordao: d.bordao,
    publico: d.publico,
    tom: base.tom,
    servicos: d.servicos,
    naoFazemos: d.naoFazemos,
    nota: `Este estúdio cria o conteúdo do PRÓPRIO perfil de ${d.nome}. Não é um serviço vendido a clientes.`,
    regras: [...base.regras, ...(d.naoFazemos.length ? [`Nunca oferecer: ${listaPt(d.naoFazemos.map((x) => x.toLowerCase()))}. ${d.nomeCurto} não faz isso.`] : []), ...(aviso ? [aviso] : [])],
    termosProibidos: [...new Set([...base.termosProibidos, ...(cat.proibidos || [])])],
    claimsAConfirmar: base.claimsAConfirmar,
    avisoRegulatorio: aviso,
    padroesProibidos: d.naoFazemos.map((x) => esc(x).replace(/\s+/g, '\\s+')),
    ofertaEntrada: d.ofertaEntrada,
    botoes: { leads: d.ofertaEntrada, autoridade: `Siga ${d.nomeCurto}`, engajamento: 'Comente aqui', educar: 'Link na bio' },
    hashtagBase: `#${slug(d.nomeCurto, 30).replace(/-/g, '')}`,
    cta: {
      leads: `Quer saber mais? ${d.ofertaEntrada}. Link na bio.`,
      autoridade: `Salve este post para consultar depois e siga ${d.nomeCurto} para ver o próximo.`,
      engajamento: 'E no seu caso, isso acontece? Conta nos comentários.',
      educar: 'Se fez sentido, envie para quem precisa ver isso.',
    },
    visual: {
      paleta: { veludo: d.cores.escuro, prata: d.cores.claro, ambar: d.cores.destaque },
      nomesCores: { veludo: 'Fundo escuro', prata: 'Fundo claro', ambar: 'Cor de destaque' },
      regraDeUso: '60% cor escura, 30% cor clara, 10% cor de destaque (acento, nunca fundo de texto longo).',
      fontes,
      logo,
      temasDeSlide: ['veludo', 'prata', 'ambar'],
    },
  };
  return marca;
}

/** Grava logo, fontes, marca.json e pillars.json. Funções de rede entram por injeção (testes). */
export async function aplicarSetup(input, { brandDir = BRAND_DIR, assetsDir = ASSETS_DIR, fetchFn = fetch, chat = null, gerarPilares = gerarPilaresPadrao, baixarFontes = baixarFontesPadrao } = {}) {
  const cfg = carregarCategorias();
  const { erros, avisos, dados } = validarSetup(input, cfg);
  if (erros.length) return { ok: false, erros, avisos };
  const pasta = path.join(assetsDir, 'marca');
  fs.mkdirSync(pasta, { recursive: true });
  let logo = { escuro: null, claro: null, mono: false };
  if (dados.logo) {
    fs.writeFileSync(path.join(pasta, 'logo.png'), Buffer.from(dados.logo.split(',')[1], 'base64'));
    logo = { escuro: 'assets/marca/logo.png', claro: 'assets/marca/logo.png', mono: dados.logoModo === 'mono' };
  } else if (dados.manterLogo && fs.existsSync(path.join(pasta, 'logo.png'))) {
    logo = { escuro: 'assets/marca/logo.png', claro: 'assets/marca/logo.png', mono: dados.logoModo === 'mono' };
  } else {
    fs.rmSync(path.join(pasta, 'logo.png'), { force: true });
  }
  const par = cfg.fontes.find((f) => f.id === dados.fonte);
  const f = await baixarFontes(par, { destino: pasta, fetchFn });
  avisos.push(...f.avisos);
  const marca = construirMarca(dados, cfg, { fontes: f.fontes, logo });
  const p = await gerarPilares({ marca, cfg, chat: dados.usarIA ? chat : null });
  if (p.aviso) avisos.push(p.aviso);
  writeJson(path.join(brandDir, 'marca.json'), marca);
  writeJson(path.join(brandDir, 'pillars.json'), p.pilares);
  return { ok: true, avisos, marca, pilares: p.pilares, origemPilares: p.origem };
}
