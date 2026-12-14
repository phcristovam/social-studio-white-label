/** Exporta o calendário editorial como arquivo .ics (Google Agenda, Apple Calendar, Outlook). Dia inteiro, sem horário inventado. */
const limpa = (t) => String(t ?? '').replace(/[\u2013\u2014]/g, ',').replace(/\s+/g, ' ').trim();
const esc = (t) => limpa(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,');

const NOME_FORMATO = { carrossel: 'Carrossel', reel: 'Reel', post: 'Post' };

function dobra(linha) {
  // RFC 5545: linhas de no máximo 75 caracteres, continuação começa com espaço
  const out = [];
  let resto = linha;
  while (resto.length > 74) {
    out.push(resto.slice(0, 74));
    resto = ` ${resto.slice(74)}`;
  }
  out.push(resto);
  return out;
}

const soDigitos = (d) => String(d).replace(/-/g, '');
const proximoDia = (d) => {
  const [a, m, dia] = String(d).split('-').map(Number);
  const x = new Date(Date.UTC(a, m - 1, dia + 1));
  return `${x.getUTCFullYear()}${String(x.getUTCMonth() + 1).padStart(2, '0')}${String(x.getUTCDate()).padStart(2, '0')}`;
};

export function calendarioIcs(cal, brand, agora = new Date()) {
  const carimbo = agora.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Crizztam Midia//Social Studio//PT', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(`${brand?.marca?.nome || 'Crizztam'} conteudo`)}`];
  for (const i of cal?.itens || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(i.data || '')) continue;
    const pilar = brand?.pilares?.[i.pilar]?.nome || i.pilar || '';
    const desc = [`Pilar: ${pilar}`, i.objetivo ? `Objetivo: ${i.objetivo}` : '', i.postId ? 'Conteúdo já criado no estúdio.' : 'Ainda não criado.'].filter(Boolean).join('\n');
    linhas.push(
      'BEGIN:VEVENT',
      `UID:${i.id}@crizztam-social-studio`,
      `DTSTAMP:${carimbo}`,
      `DTSTART;VALUE=DATE:${soDigitos(i.data)}`,
      `DTEND;VALUE=DATE:${proximoDia(i.data)}`,
      `SUMMARY:${esc(`${NOME_FORMATO[i.formato] || 'Conteúdo'}: ${i.tema}`)}`,
      `DESCRIPTION:${esc(desc).replace(/\n/g, '\\n')}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  linhas.push('END:VCALENDAR');
  return `${linhas.flatMap(dobra).join('\r\n')}\r\n`;
}
