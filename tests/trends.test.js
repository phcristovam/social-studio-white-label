import test from 'node:test';
import assert from 'node:assert/strict';
import { createStudio } from '../server/pipeline.js';
import { createTrends, parseRss } from '../server/trends.js';

const studio = createStudio();
const SEM_TRAVESSAO = /[\u2013\u2014]/;

const RSS = `<rss><channel>
<item><title>Empresas adotam IA no WhatsApp \u2014 Jornal X</title><link>https://ex.com/1</link><pubDate>Sat, 12 Dec 2026 10:00:00 GMT</pubDate><source url="https://x">Jornal X</source></item>
<item><title>CRM cresce entre pequenas empresas - Portal Y</title><link>https://ex.com/2</link><pubDate>Fri, 11 Dec 2026 10:00:00 GMT</pubDate><source url="https://y">Portal Y</source></item>
</channel></rss>`;
const fakeFetch = async () => ({ ok: true, text: async () => RSS });

test('parseRss separa título e fonte e tira travessão', () => {
  const itens = parseRss(RSS);
  assert.equal(itens.length, 2);
  assert.equal(itens[1].titulo, 'CRM cresce entre pequenas empresas');
  assert.equal(itens[1].fonte, 'Portal Y');
  assert.ok(!SEM_TRAVESSAO.test(itens[0].titulo));
});

test('tendências sem IA: temas prontos do pilar mais notícias', async () => {
  const t = createTrends({ brand: studio.brand, fetchFn: fakeFetch, chatFn: async () => '' });
  const r = await t.suggest({ pilar: 'crm', provider: 'offline' });
  assert.equal(r.pilar, 'crm');
  assert.ok(r.sugestoes.length >= 4);
  assert.ok(r.sugestoes.some((s) => s.origem === 'noticia' && s.noticia.link));
  for (const s of r.sugestoes) assert.ok(s.tema && !SEM_TRAVESSAO.test(JSON.stringify(s)));
});

test('tendências com IA: usa a resposta, limpa travessão e liga a manchete', async () => {
  const chatFn = async () => '```json\n{"sugestoes":[{"tema":"Lead que espera \u2014 esfria","angulo":"x","formato":"reel","objetivo":"leads","motivo":"y","manchete":0},{"tema":"Outro tema","formato":"invalido","objetivo":"invalido","manchete":99}]}\n```';
  const t = createTrends({ brand: studio.brand, fetchFn: fakeFetch, chatFn });
  const r = await t.suggest({ pilar: 'ia-whatsapp', provider: 'claude-cli' });
  assert.equal(r.provider, 'claude-cli');
  assert.equal(r.sugestoes.length, 2);
  assert.ok(!SEM_TRAVESSAO.test(r.sugestoes[0].tema));
  assert.equal(r.sugestoes[0].noticia.link, 'https://ex.com/1');
  assert.equal(r.sugestoes[1].formato, 'carrossel');
  assert.equal(r.sugestoes[1].noticia, undefined);
});

test('tendências: IA que falha cai para os modelos prontos e avisa', async () => {
  const t = createTrends({ brand: studio.brand, fetchFn: fakeFetch, chatFn: async () => 'sem json' });
  const r = await t.suggest({ pilar: 'landing', provider: 'claude-cli' });
  assert.equal(r.provider, 'offline');
  assert.match(r.aviso, /IA não respondeu/);
  assert.ok(r.sugestoes.length >= 4);
});
