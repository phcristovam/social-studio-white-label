/** Fontes do white label: padrão embutido (Archivo e Manrope) ou variável do Google Fonts baixada na instalação. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './util.js';

const EMBUTIDAS = { Archivo: { arquivo: 'archivo.woff2', peso: '500 900', stretch: '100% 120%' }, Manrope: { arquivo: 'manrope.woff2', peso: '200 800' } };
/** Faixa de peso variável disponível de cada família (pedir fora dela dá erro 400 no Google Fonts). */
const PESOS = { Inter: [100, 900], Montserrat: [100, 900], Sora: [100, 800], 'DM Sans': [100, 900], Outfit: [100, 900], 'Plus Jakarta Sans': [200, 800], 'Playfair Display': [400, 900], Fraunces: [100, 900], Nunito: [200, 900], 'Space Grotesk': [300, 700] };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

/** Acha, no CSS do Google Fonts, a URL do bloco `latin` (português cabe nele). */
export function urlLatin(css) {
  const blocos = String(css).split(/\/\*\s*([a-z0-9-]+)\s*\*\//i);
  for (let i = 1; i < blocos.length; i += 2) {
    if (blocos[i].toLowerCase() === 'latin') {
      const m = /url\((https:\/\/[^)]+\.woff2)\)/.exec(blocos[i + 1]);
      if (m) return m[1];
    }
  }
  const m = /url\((https:\/\/[^)]+\.woff2)\)/.exec(css);
  return m ? m[1] : null;
}

async function baixarUma(familia, destino, fetchFn) {
  if (EMBUTIDAS[familia]) {
    const e = EMBUTIDAS[familia];
    fs.copyFileSync(path.join(ROOT, 'web', 'assets', 'fonts', e.arquivo), destino);
    return { peso: e.peso, ...(e.stretch ? { stretch: e.stretch } : {}) };
  }
  const faixa = PESOS[familia];
  if (!faixa) throw new Error(`Fonte não suportada: ${familia}`);
  const q = `family=${encodeURIComponent(familia).replace(/%20/g, '+')}:wght@${faixa[0]}..${faixa[1]}&display=swap`;
  const r = await fetchFn(`https://fonts.googleapis.com/css2?${q}`, { headers: { 'user-agent': UA } });
  if (!r.ok) throw new Error(`Google Fonts respondeu ${r.status} para ${familia}`);
  const url = urlLatin(await r.text());
  if (!url) throw new Error(`Não achei o arquivo da fonte ${familia}`);
  const f = await fetchFn(url);
  if (!f.ok) throw new Error(`Falha ao baixar ${familia} (${f.status})`);
  const buf = Buffer.from(await f.arrayBuffer());
  if (buf.length < 2000) throw new Error(`Arquivo de fonte inválido para ${familia}`);
  fs.writeFileSync(destino, buf);
  return { peso: `${faixa[0]} ${faixa[1]}` };
}

/** Baixa o par de fontes. Se falhar (sem internet), usa o par padrão e devolve um aviso. */
export async function baixarFontes(par, { destino, fetchFn = fetch }) {
  const avisos = [];
  const slots = { titulo: par.titulo, texto: par.texto };
  const out = {};
  for (const [slot, familia] of Object.entries(slots)) {
    const arq = path.join(destino, `fonte-${slot}.woff2`);
    try {
      const meta = await baixarUma(familia, arq, fetchFn);
      out[slot] = { familia, arquivo: `assets/marca/fonte-${slot}.woff2`, ...meta };
    } catch (e) {
      const padrao = slot === 'titulo' ? 'Archivo' : 'Manrope';
      const meta = await baixarUma(padrao, arq, fetchFn);
      out[slot] = { familia: padrao, arquivo: `assets/marca/fonte-${slot}.woff2`, ...meta };
      avisos.push(`Não consegui baixar a fonte ${familia} (${e.message}). Usei ${padrao}. Rode a configuração de novo com internet para trocar.`);
    }
  }
  return { fontes: out, avisos };
}
