import test from 'node:test';
import assert from 'node:assert/strict';
import { checkContent } from '../server/guard.js';
import { loadBrand } from '../server/registry.js';

const { marca } = loadBrand();
const base = () => ({
  slides: [
    { tipo: 'capa', titulo: 'Leads que somem', texto: 'Estrutura' },
    { tipo: 'texto', titulo: 'O problema', texto: 'Sem registro o lead esfria.' },
    { tipo: 'texto', titulo: 'Ponto', texto: 'Texto curto.' },
    { tipo: 'texto', titulo: 'Ponto 2', texto: 'Texto curto.' },
    { tipo: 'destaque', titulo: 'A virada', texto: '' },
    { tipo: 'cta', titulo: 'Peça a análise', texto: 'Link na bio.' },
  ],
  legenda: 'Abertura forte.\n\nCorpo curto.\n\nPeça a análise gratuita. Link na bio.',
  hashtags: ['#crm', '#vendas', '#marketing', '#leads'],
});

const ids = (r, g) => r.problemas.filter((p) => !g || p.gravidade === g).map((p) => p.id);

test('conteúdo limpo passa sem problemas', () => {
  const r = checkContent(base(), 'carrossel', marca);
  assert.equal(r.aprovado, true);
  assert.deepEqual(r.problemas, []);
});

test('travessão é corrigido sozinho, inclusive entre números', () => {
  const c = base();
  c.slides[1].texto = 'Primeiro \u2014 depois o resto de 5\u20137 itens.';
  c.legenda = 'Veja \u2013 é simples. Link na bio.';
  const r = checkContent(c, 'carrossel', marca);
  assert.equal(r.conteudo.slides[1].texto, 'Primeiro, depois o resto de 5 a 7 itens.');
  assert.ok(!/[\u2013\u2014]/.test(JSON.stringify(r.conteudo)));
  assert.deepEqual(ids(r, 'corrigido'), ['travessao']);
  assert.equal(r.aprovado, true);
});

test('promessa de resultado bloqueia', () => {
  for (const frase of ['Resultado garantido em 30 dias', 'Vamos dobrar suas vendas', 'Sem risco nenhum', 'Garantimos o retorno', 'Funciona 100% das vezes']) {
    const c = base();
    c.slides[1].texto = frase;
    const r = checkContent(c, 'carrossel', marca);
    assert.equal(r.aprovado, false, frase);
    assert.ok(ids(r, 'bloqueio').includes('promessa'), frase);
  }
});

test('número e porcentagem viram aviso, não bloqueio', () => {
  const c = base();
  c.slides[2].texto = 'Aumente em 35% a conversão com R$ 500 de verba.';
  const r = checkContent(c, 'carrossel', marca);
  assert.equal(r.aprovado, true);
  assert.ok(ids(r, 'aviso').includes('numero'));
});

test('quantidade comum ("4 passos") não dispara aviso de número', () => {
  const c = base();
  c.slides[2].texto = 'Nosso método tem 4 passos simples.';
  assert.ok(!ids(checkContent(c, 'carrossel', marca)).includes('numero'));
});

test('posicionamento: gestão de redes sociais gera aviso', () => {
  const c = base();
  c.slides[2].texto = 'Nós cuidamos da gestão de redes sociais da sua empresa.';
  assert.ok(ids(checkContent(c, 'carrossel', marca), 'aviso').includes('posicionamento'));
});

test('afirmações a confirmar geram aviso', () => {
  const c = base();
  c.legenda = 'Somos perfil verificado e atendemos 24 horas. Link na bio.';
  assert.ok(ids(checkContent(c, 'carrossel', marca), 'aviso').includes('afirmacao'));
});

test('carrossel sem CTA no fim gera aviso', () => {
  const c = base();
  c.slides.pop();
  c.slides.push({ tipo: 'texto', titulo: 'Fim', texto: 'Obrigado' });
  assert.ok(ids(checkContent(c, 'carrossel', marca), 'aviso').includes('cta'));
});

test('hashtags fora da faixa e excesso de emoji', () => {
  const c = base();
  c.hashtags = ['#a'];
  c.legenda = 'Oi 🚀🔥💥 vamos! agora! já! Link na bio.';
  const r = checkContent(c, 'carrossel', marca);
  assert.ok(ids(r).includes('hashtags'));
  assert.ok(ids(r).includes('tom'));
});

test('legenda acima de 2200 caracteres bloqueia', () => {
  const c = base();
  c.legenda = 'a'.repeat(2300);
  assert.equal(checkContent(c, 'carrossel', marca).aprovado, false);
});

test('reel: URL falada bloqueia e CTA final é exigido', () => {
  const reel = {
    duracao: 40,
    cenas: [
      { tipo: 'gancho', tempo: '0-3s', fala: 'Seu lead some.', tela: 'Lead some', visual: 'close' },
      { tipo: 'problema', tempo: '3-10s', fala: 'Acontece sempre.', tela: 'Problema', visual: 'plano' },
      { tipo: 'cta', tempo: '34-42s', fala: 'Acesse crizztam-midia.vercel.app agora.', tela: 'Análise', visual: 'close' },
    ],
    legenda: 'Link na bio.',
    hashtags: ['#a', '#b', '#c', '#d'],
  };
  const r = checkContent(reel, 'reel', marca);
  assert.equal(r.aprovado, false);
  assert.ok(ids(r, 'bloqueio').includes('url-falada'));
  reel.cenas[2].fala = 'Peça a análise. O link está na bio.';
  reel.cenas[2].tipo = 'passo';
  const r2 = checkContent(reel, 'reel', marca);
  assert.equal(r2.aprovado, true);
  assert.ok(ids(r2, 'aviso').includes('cta'));
});

test('não altera o objeto de entrada', () => {
  const c = base();
  c.legenda = 'Com \u2014 travessão. Link na bio.';
  const copia = JSON.stringify(c);
  checkContent(c, 'carrossel', marca);
  assert.equal(JSON.stringify(c), copia);
});
