/* Renderizador dos slides (canvas 1080 x 1350). A mesma função desenha a prévia na tela e o PNG exportado.
   Visual: arte gráfica no topo da capa, título em duas cores, painéis, diagramas (funil, caminho) e rodapé com progresso.
   Só usa a paleta da marca instalada (escuro, claro e destaque). Nenhum gráfico mostra número inventado. */
(function (root) {
  const W = 1080;
  const H = 1350;
  const M = 84;
  const area = W - 2 * M;

  /* ---------- identidade visual configurável (white label) ----------
     Papéis internos: "veludo" = fundo escuro, "prata" = fundo claro, "ambar" = cor de destaque.
     Os nomes ficam por compatibilidade; as cores reais vêm da marca instalada (Studio.config). */
  const PADRAO = {
    paleta: { veludo: '#18151D', prata: '#D8D5DE', ambar: '#FFB21E' },
    fontes: { titulo: { familia: 'Archivo', arquivo: 'assets/fonts/archivo.woff2', peso: '500 900', stretch: '100% 120%' }, texto: { familia: 'Manrope', arquivo: 'assets/fonts/manrope.woff2', peso: '200 800' } },
    logo: null,
  };
  let VELUDO = PADRAO.paleta.veludo;
  let PRATA = PADRAO.paleta.prata;
  let AMBAR = PADRAO.paleta.ambar;
  let TINTA = '#1A1720';
  let AMBAR_PROF = '#E69500';
  let CFG = { nome: 'Social Studio', nomeCurto: 'Social Studio', visual: PADRAO, arte: {} };

  const TEMAS = {};
  const BOTOES = { leads: 'Fale conosco', autoridade: 'Siga a gente', engajamento: 'Comente aqui', educar: 'Link na bio' };
  const ARTES = ['funil', 'alvo', 'rede', 'chat', 'fluxo', 'janela', 'app'];

  const hexN = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const hexS = (r) => '#' + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const misturar = (a, b, t) => { const x = hexN(a); const y = hexN(b); return hexS(x.map((v, i) => v + (y[i] - v) * t)); };
  const lumin = (h) => { const [r, g, b] = hexN(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contr = (a, b) => { const [x, y] = [lumin(a), lumin(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const rgbaDe = (h, a) => { const [r, g, b] = hexN(h); return `rgba(${r},${g},${b},${a})`; };

  /** Das 3 cores da marca (escuro, claro, destaque) sai o resto: tinta, mudos, destaque claro e profundo. */
  function paletaDe(v) {
    const pal = { ...PADRAO.paleta, ...(v?.paleta || {}) };
    const E = pal.veludo;
    const C = pal.prata;
    const D = pal.ambar;
    const tinta = pal.tinta || (lumin(E) < 0.03 ? E : misturar(E, '#000000', 0.35));
    const inkSobreD = contr(tinta, D) >= contr(C, D) ? tinta : C;
    return {
      escuro: E, claro: C, destaque: D, tinta,
      destaqueClaro: pal.ambarClaro || misturar(D, '#FFFFFF', 0.25),
      destaqueProfundo: pal.ambarProfundo || misturar(D, '#000000', 0.1),
      muteEscuro: pal.mudo || misturar(C, E, 0.3),
      muteClaro: misturar(E, C, 0.35),
      muteDestaque: misturar(tinta, D, 0.22),
      inkSobreDestaque: inkSobreD,
      destaqueEscuro: lumin(D) < 0.18,
    };
  }

  function montarTemas(d) {
    VELUDO = d.escuro; PRATA = d.claro; AMBAR = d.destaque; TINTA = d.tinta; AMBAR_PROF = d.destaqueProfundo;
    const veludo = {
      id: 'veludo', bg: d.escuro, fg: d.claro, mute: d.muteEscuro, hi: d.destaque, hiInk: d.inkSobreDestaque, stroke: rgbaDe(d.claro, 0.85),
      panel: rgbaDe(d.claro, 0.07), line: rgbaDe(d.claro, 0.2), dot: rgbaDe(d.claro, 0.16), marca: 'tile',
      accent: 'text', accentFill: d.destaque, accentInk: d.destaque, alt: { bg: d.claro, fg: d.tinta, mute: d.muteClaro },
    };
    const prata = {
      id: 'prata', bg: d.claro, fg: d.tinta, mute: d.muteClaro, hi: d.destaque, hiInk: d.inkSobreDestaque, stroke: rgbaDe(d.tinta, 0.85),
      panel: rgbaDe(d.escuro, 0.07), line: rgbaDe(d.escuro, 0.22), dot: rgbaDe(d.escuro, 0.14), marca: 'preta',
      accent: 'marker', accentFill: d.destaque, accentInk: d.inkSobreDestaque, alt: { bg: d.escuro, fg: d.claro, mute: d.muteEscuro },
    };
    // Destaque muito escuro: o tema de destaque vira texto claro sobre a cor da marca.
    const claroSobre = d.destaqueEscuro;
    const ambar = {
      id: 'ambar', bg: d.destaque, fg: claroSobre ? d.claro : d.tinta, mute: claroSobre ? misturar(d.claro, d.destaque, 0.3) : d.muteDestaque,
      hi: claroSobre ? d.claro : d.escuro, hiInk: claroSobre ? d.escuro : d.destaque, stroke: rgbaDe(claroSobre ? d.claro : d.tinta, 0.9),
      panel: rgbaDe(claroSobre ? d.claro : d.escuro, 0.1), line: rgbaDe(claroSobre ? d.claro : d.escuro, 0.3), dot: rgbaDe(claroSobre ? d.claro : d.escuro, 0.16), marca: claroSobre ? 'tile' : 'preta',
      accent: 'marker', accentFill: claroSobre ? d.claro : d.escuro, accentInk: claroSobre ? d.escuro : d.destaque, alt: { bg: d.escuro, fg: d.claro, mute: d.muteEscuro },
    };
    Object.assign(TEMAS, { veludo, prata, ambar });
  }

  let tintados = {};
  let assetsSig = '';
  /** Aplica a marca instalada (cores, fontes, logo, textos). Chame antes de loadAssets e de desenhar. */
  function config(marca = {}, pilares = {}) {
    const v = marca.visual || PADRAO;
    CFG = {
      nome: marca.nome || 'Social Studio',
      nomeCurto: marca.nomeCurto || marca.nome || 'Social Studio',
      visual: { ...PADRAO, ...v, fontes: { ...PADRAO.fontes, ...(v.fontes || {}) } },
      arte: Object.fromEntries(Object.entries(pilares || {}).filter(([, p]) => p && p.arte).map(([k, p]) => [k, p.arte])),
    };
    montarTemas(paletaDe(CFG.visual));
    Object.assign(BOTOES, { leads: 'Fale conosco', autoridade: `Siga ${CFG.nomeCurto}`, engajamento: 'Comente aqui', educar: 'Link na bio' }, marca.botoes || {});
    tintados = {};
    const sig = JSON.stringify([CFG.visual.fontes, CFG.visual.logo]);
    if (sig !== assetsSig) {
      assetsSig = sig;
      assetsPromise = null;
    }
    return root.Studio;
  }


  const imgs = {};

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Imagem não carregou: ' + src));
      i.src = src;
    });
  }

  let assetsPromise = null;
  function loadAssets() {
    if (assetsPromise) return assetsPromise;
    const f = CFG.visual.fontes;
    const face = (x) => new FontFace(x.familia, `url(${x.arquivo})`, { weight: x.peso || '400 800', ...(x.stretch ? { stretch: x.stretch } : {}) });
    const logo = CFG.visual.logo;
    imgs.logoEscuro = null;
    imgs.logoClaro = null;
    assetsPromise = Promise.all([
      ...[f.titulo, f.texto].filter((x) => x.arquivo).map((x) => face(x).load().then((ff) => document.fonts.add(ff))),
      logo && logo.escuro ? loadImage(logo.escuro).then((i) => (imgs.logoEscuro = i)).catch(() => null) : null,
      logo && logo.claro ? loadImage(logo.claro).then((i) => (imgs.logoClaro = i)).catch(() => null) : null,
    ]).then(() => true);
    return assetsPromise;
  }

  const tituloW = (w, px) => `${w} ${px}px "${CFG.visual.fontes.titulo.familia}", system-ui, sans-serif`;
  const titulo = (px) => tituloW(800, px);
  const corpo = (px, w = 500) => `${w} ${px}px "${CFG.visual.fontes.texto.familia}", system-ui, sans-serif`;

  /* ---------- utilidades ---------- */
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function wrap(ctx, text, maxW) {
    const out = [];
    for (const par of String(text || '').split('\n')) {
      let line = '';
      for (const word of par.split(/\s+/).filter(Boolean)) {
        const t = line ? line + ' ' + word : word;
        if (ctx.measureText(t).width <= maxW || !line) line = t;
        else {
          out.push(line);
          line = word;
        }
      }
      out.push(line);
    }
    return out;
  }

  function fit(ctx, text, { font, maxW, maxH, max, min, lh }) {
    let size = max;
    let lines;
    for (; size >= min; size -= 2) {
      ctx.font = font(size);
      lines = wrap(ctx, text, maxW);
      if (lines.length * size * lh <= maxH) break;
    }
    return { size, lines, height: lines.length * size * lh };
  }

  function drawLines(ctx, lines, x, y, size, lh) {
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, x, y + i * size * lh + (size * lh - size) / 2));
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function caixa(ctx, x, y, w, h, r, fill, stroke, lw = 3) {
    rr(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function circulo(ctx, x, y, r, fill, stroke, lw = 3) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function seta(ctx, x1, y1, x2, y2, cor, lw = 6, cabeca = 22) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    ctx.strokeStyle = cor;
    ctx.fillStyle = cor;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(a) * cabeca * 0.6, y2 - Math.sin(a) * cabeca * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(a - 0.5) * cabeca, y2 - Math.sin(a - 0.5) * cabeca);
    ctx.lineTo(x2 - Math.cos(a + 0.5) * cabeca, y2 - Math.sin(a + 0.5) * cabeca);
    ctx.closePath();
    ctx.fill();
    ctx.lineCap = 'butt';
  }

  function check(ctx, cx, cy, s, cor, lw = 7) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.45, cy + s * 0.02);
    ctx.lineTo(cx - s * 0.12, cy + s * 0.34);
    ctx.lineTo(cx + s * 0.5, cy - s * 0.32);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
  }

  /** Logo pronto para o fundo do tema (pintado com a cor do texto se o logo for de uma cor só). */
  function logoPara(t) {
    const src = t.marca === 'tile' ? imgs.logoEscuro : imgs.logoClaro;
    if (!src) return null;
    if (!CFG.visual.logo?.mono) return src;
    const k = t.id;
    if (!tintados[k]) {
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      const g = c.getContext('2d');
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = t.fg;
      g.fillRect(0, 0, c.width, c.height);
      tintados[k] = c;
    }
    return tintados[k];
  }

  const iniciaisDe = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

  function marca(ctx, t, x, y, h) {
    const img = logoPara(t);
    if (img) {
      const w = (img.width / img.height) * h;
      ctx.drawImage(img, x, y, w, h);
      return w;
    }
    // sem logo: monograma com as iniciais da marca
    caixa(ctx, x, y, h, h, h * 0.24, t.hi);
    ctx.font = tituloW(900, Math.round(h * 0.46));
    ctx.fillStyle = t.hiInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(iniciaisDe(CFG.nomeCurto), x + h / 2, y + h / 2 + h * 0.03);
    ctx.textAlign = 'left';
    return h;
  }

  function texto(ctx, str, x, y, { font, cor, align = 'left', ls = 0, base = 'alphabetic' }) {
    ctx.font = font;
    ctx.fillStyle = cor;
    ctx.textAlign = align;
    ctx.textBaseline = base;
    ctx.letterSpacing = `${ls}px`;
    ctx.fillText(str, x, y);
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
  }

  /* ---------- fundo, grade e brilho ---------- */
  function fundo(ctx, t) {
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, W, H);
  }

  function grade(ctx, dot, x0, y0, x1, y1, passo = 54) {
    for (let y = y0; y <= y1; y += passo) {
      for (let x = x0; x <= x1; x += passo) {
        const fade = 1 - Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
        ctx.globalAlpha = 0.4 + fade * 0.6;
        ctx.fillStyle = dot;
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
    }
    ctx.globalAlpha = 1;
  }

  function brilho(ctx, t, x, y, r, ate = H) {
    const cor = t.id === 'veludo' ? hexA(AMBAR, 0.2) : t.id === 'prata' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.28)';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, cor);
    g.addColorStop(1, cor.replace(/[\d.]+\)$/, '0)'));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, ate);
  }

  function esmaecer(ctx, t, y0, y1) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, hexA(t.bg, 0));
    g.addColorStop(1, hexA(t.bg, 1));
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, W, y1 - y0 + 1);
  }

  /* ---------- título em duas cores ---------- */
  function dividirTitulo(s) {
    const a = String(s.titulo || '').trim();
    if (s.destaque && String(s.destaque).trim()) return [a, String(s.destaque).trim()];
    const m = a.match(/^(.{8,}?[.?!:])\s+(.{4,})$/);
    if (m) return [m[1].replace(/:$/, ''), m[2]];
    const w = a.split(/\s+/);
    if (w.length < 4) return [a, ''];
    const k = Math.max(2, Math.round(w.length * 0.4));
    return [w.slice(0, w.length - k).join(' '), w.slice(w.length - k).join(' ')];
  }

  function medirTitulo(ctx, partes, { maxW, maxH, max, min, lh }) {
    let size = max;
    let A;
    let B;
    for (; size >= min; size -= 2) {
      ctx.font = titulo(size);
      ctx.letterSpacing = `${-size * 0.02}px`;
      A = wrap(ctx, partes[0], maxW - 28);
      B = partes[1] ? wrap(ctx, partes[1], maxW - 28) : [];
      ctx.letterSpacing = '0px';
      if ((A.length + B.length) * size * lh <= maxH) break;
    }
    return { size, A, B, lh, height: (A.length + B.length) * size * lh };
  }

  function desenharTitulo(ctx, t, m, x, y, corBase) {
    const { size, A, B, lh } = m;
    ctx.font = titulo(size);
    ctx.letterSpacing = `${-size * 0.02}px`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = corBase || t.fg;
    A.forEach((l, i) => ctx.fillText(l, x, y + i * size * lh + (size * lh - size) / 2));
    const y2 = y + A.length * size * lh;
    B.forEach((l, i) => {
      const yy = y2 + i * size * lh;
      if (t.accent === 'marker') {
        const w = ctx.measureText(l).width;
        caixa(ctx, x - 14, yy + size * 0.04, w + 28, size * lh - size * 0.04, 12, t.accentFill);
      }
      ctx.fillStyle = t.accentInk;
      ctx.fillText(l, x, yy + (size * lh - size) / 2);
    });
    ctx.letterSpacing = '0px';
    return m.height;
  }

  /* ---------- peças comuns ---------- */
  function topo(ctx, t, opts) {
    const eb = String(opts.eyebrow || CFG.nome).toUpperCase();
    caixa(ctx, M, 92, 10, 34, 5, t.id === 'ambar' ? VELUDO : AMBAR);
    texto(ctx, eb, M + 28, 118, { font: corpo(24, 800), cor: t.fg, ls: 3 });
    const img = imgs[t.marca];
    if (img) marca(ctx, t, W - M - (img.width / img.height) * 54, 80, 54);
  }

  function rodape(ctx, t, i, total, { ultimo } = {}) {
    const gap = 8;
    const sw = (area - gap * (total - 1)) / total;
    const y = H - 118;
    for (let k = 0; k < total; k++) {
      caixa(ctx, M + k * (sw + gap), y, sw, 7, 3.5, k <= i ? (t.id === 'veludo' ? t.hi : t.fg) : t.line);
    }
    texto(ctx, String(CFG.nome).toUpperCase(), M, H - 54, { font: corpo(22, 800), cor: t.mute, ls: 3 });
    if (!ultimo) {
      ctx.font = corpo(22, 800);
      ctx.letterSpacing = '3px';
      const w = ctx.measureText('ARRASTE').width;
      ctx.letterSpacing = '0px';
      texto(ctx, 'ARRASTE', W - M - 58 - w, H - 54, { font: corpo(22, 800), cor: t.fg, ls: 3 });
      seta(ctx, W - M - 46, H - 62, W - M, H - 62, t.fg, 4, 14);
    } else {
      texto(ctx, `${i + 1} / ${total}`, W - M, H - 54, { font: corpo(22, 800), cor: t.mute, align: 'right', ls: 2 });
    }
  }

  /* ---------- artes (só ideia, sem número) ---------- */
  const artes = {
    funil(ctx, t, b) {
      const cx = b.x + b.w / 2;
      const larg = [1, 0.74, 0.5, 0.3, 0.18].map((k) => k * b.w * 0.86);
      const hBanda = 74;
      const gap = 14;
      const y0 = b.y + 120;
      [[-170, 46], [-70, 18], [40, 56], [150, 30], [-30, 86], [100, 100], [200, 70]].forEach(([dx, dy], k) => {
        circulo(ctx, cx + dx, b.y + dy, 11, k % 3 === 0 ? t.hi : null, k % 3 === 0 ? null : t.stroke, 4);
      });
      for (let k = 0; k < 4; k++) {
        const yy = y0 + k * (hBanda + gap);
        const w1 = larg[k];
        const w2 = larg[k + 1];
        ctx.beginPath();
        ctx.moveTo(cx - w1 / 2, yy);
        ctx.lineTo(cx + w1 / 2, yy);
        ctx.lineTo(cx + w2 / 2 - 8, yy + hBanda);
        ctx.lineTo(cx - w2 / 2 + 8, yy + hBanda);
        ctx.closePath();
        ctx.fillStyle = k === 3 ? t.hi : t.panel;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = k === 3 ? t.hi : t.stroke;
        ctx.stroke();
        if (k < 3) caixa(ctx, cx - w2 * 0.28, yy + hBanda / 2 - 5, w2 * 0.56, 10, 5, t.line);
      }
      const yb = y0 + 3 * (hBanda + gap) + hBanda;
      seta(ctx, cx, yb + 6, cx, yb + 70, t.hi, 8, 26);
    },

    rede(ctx, t, b) {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2 + 10;
      const R = Math.min(b.w, b.h) * 0.42;
      ctx.setLineDash([4, 14]);
      circulo(ctx, cx, cy, R, null, t.line, 4);
      circulo(ctx, cx, cy, R * 0.62, null, t.line, 4);
      ctx.setLineDash([]);
      const pts = [0, 1, 2, 3, 4, 5, 6].map((k) => {
        const a = -Math.PI / 2 + (k * Math.PI * 2) / 7 + 0.3;
        const r = k % 2 ? R * 0.62 : R;
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      });
      pts.forEach(([x, y]) => {
        ctx.strokeStyle = t.stroke;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x, y);
        ctx.stroke();
      });
      pts.forEach(([x, y], k) => {
        circulo(ctx, x, y, k % 2 ? 26 : 34, t.bg, t.stroke, 5);
        circulo(ctx, x, y, 9, k === 2 ? t.hi : t.stroke);
      });
      circulo(ctx, cx, cy, 84, hexA(t.id === 'ambar' ? VELUDO : AMBAR, 0.22));
      circulo(ctx, cx, cy, 58, t.hi);
      circulo(ctx, cx, cy, 22, t.hiInk);
    },

    chat(ctx, t, b) {
      const x0 = b.x + 40;
      const w = b.w - 80;
      const bolha = (x, y, ww, hh, fill, borda, barras, corBarra) => {
        caixa(ctx, x, y, ww, hh, 36, fill, borda, 4);
        barras.forEach(([bw, by]) => caixa(ctx, x + 36, y + 36 + by, (ww - 72) * bw, 14, 7, corBarra));
      };
      bolha(x0, b.y + 20, w * 0.7, 150, t.panel, t.stroke, [[1, 0], [0.7, 36], [0.45, 72]], t.line);
      bolha(x0 + w * 0.3, b.y + 200, w * 0.7, 130, t.hi, null, [[1, 0], [0.6, 36]], hexA(t.hiInk, 0.55));
      bolha(x0, b.y + 360, w * 0.7, 120, t.panel, t.stroke, [[0.9, 0], [0.55, 36]], t.line);
      caixa(ctx, x0, b.y + 510, 190, 76, 38, t.panel, t.stroke, 4);
      [0, 1, 2].forEach((k) => circulo(ctx, x0 + 52 + k * 43, b.y + 548, 10, k === 2 ? t.hi : t.stroke));
      circulo(ctx, x0 + w - 22, b.y + 336, 22, t.fg);
      check(ctx, x0 + w - 22, b.y + 336, 22, t.bg, 5);
    },

    janela(ctx, t, b) {
      const x = b.x + 30;
      const y = b.y + 10;
      const w = b.w - 60;
      const h = b.h - 30;
      caixa(ctx, x, y, w, h, 28, t.panel, t.stroke, 4);
      ctx.fillStyle = t.line;
      ctx.fillRect(x + 2, y + 70, w - 4, 3);
      [0, 1, 2].forEach((k) => circulo(ctx, x + 40 + k * 32, y + 36, 9, k === 0 ? t.hi : null, k === 0 ? null : t.stroke, 3));
      caixa(ctx, x + 40, y + 108, w * 0.52, 26, 13, t.stroke);
      caixa(ctx, x + 40, y + 154, w * 0.4, 26, 13, t.stroke);
      caixa(ctx, x + 40, y + 212, w * 0.62, 12, 6, t.line);
      caixa(ctx, x + 40, y + 240, w * 0.5, 12, 6, t.line);
      caixa(ctx, x + 40, y + 300, 230, 70, 16, t.hi);
      caixa(ctx, x + 70, y + 330, 120, 10, 5, hexA(t.hiInk, 0.7));
      caixa(ctx, x + 40, y + 410, w - 80, h - 450, 20, null, t.line, 3);
      [0, 1, 2].forEach((k) => caixa(ctx, x + 64 + k * ((w - 160) / 3 + 16), y + 434, (w - 160) / 3, h - 498, 14, t.panel));
      const cx = x + 40 + 190;
      const cy = y + 360;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 22, cy + 70);
      ctx.lineTo(cx + 36, cy + 48);
      ctx.lineTo(cx + 62, cy + 44);
      ctx.closePath();
      ctx.fillStyle = t.fg;
      ctx.fill();
      ctx.strokeStyle = t.bg;
      ctx.lineWidth = 4;
      ctx.stroke();
    },

    app(ctx, t, b) {
      const pw = 330;
      const ph = b.h - 10;
      const x = b.x + (b.w - pw) / 2;
      const y = b.y;
      caixa(ctx, x, y, pw, ph, 54, t.panel, t.stroke, 5);
      caixa(ctx, x + pw / 2 - 50, y + 20, 100, 16, 8, t.stroke);
      const tw = (pw - 100) / 2;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          const tx = x + 38 + c * (tw + 24);
          const ty = y + 80 + r * (tw * 0.82 + 24);
          const dest = r === 1 && c === 0;
          caixa(ctx, tx, ty, tw, tw * 0.82, 20, dest ? t.hi : t.panel, dest ? null : t.stroke, 3);
          caixa(ctx, tx + 22, ty + 24, tw * 0.4, 10, 5, dest ? hexA(t.hiInk, 0.6) : t.line);
          caixa(ctx, tx + 22, ty + 48, tw * 0.62, 10, 5, dest ? hexA(t.hiInk, 0.4) : t.line);
        }
      }
      caixa(ctx, x + 38, y + ph - 90, pw - 76, 52, 26, t.hi);
      seta(ctx, x - 150, y + 190, x - 30, y + 190, t.stroke, 6, 22);
      seta(ctx, x + pw + 150, y + 330, x + pw + 30, y + 330, t.stroke, 6, 22);
    },

    alvo(ctx, t, b) {
      const cx = b.x + b.w / 2 - 20;
      const cy = b.y + b.h / 2 + 30;
      circulo(ctx, cx, cy, 250, t.panel, t.stroke, 5);
      circulo(ctx, cx, cy, 170, null, t.stroke, 5);
      circulo(ctx, cx, cy, 92, t.hi);
      circulo(ctx, cx, cy, 30, t.hiInk);
      ctx.strokeStyle = t.fg;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + 10, cy - 10);
      ctx.lineTo(cx + 250, cy - 250);
      ctx.stroke();
      [0, 28].forEach((d) => {
        ctx.beginPath();
        ctx.moveTo(cx + 250 - d, cy - 250 + d);
        ctx.lineTo(cx + 250 - d + 56, cy - 250 + d + 4);
        ctx.moveTo(cx + 250 - d, cy - 250 + d);
        ctx.lineTo(cx + 250 - d + 4, cy - 250 + d - 56);
        ctx.stroke();
      });
      ctx.lineCap = 'butt';
      [[-340, 40], [-300, 130], [330, 200], [300, 300]].forEach(([dx, dy], k) => circulo(ctx, cx + dx, cy + dy, 10, k % 2 ? t.hi : null, k % 2 ? null : t.stroke, 4));
    },

    fluxo(ctx, t, b) {
      const n = 3;
      const s = 190;
      const gx = (b.w - 80 - s) / (n - 1);
      const gy = ((b.h - s) / (n - 1)) * 0.86;
      const pos = [...Array(n)].map((_, k) => [b.x + 40 + k * gx, b.y + 10 + (n - 1 - k) * gy]);
      pos.forEach(([x, y], k) => {
        const dest = k === n - 1;
        caixa(ctx, x, y, s, s, 36, dest ? t.hi : t.panel, dest ? null : t.stroke, 5);
        if (dest) check(ctx, x + s / 2, y + s / 2, 64, t.hiInk, 12);
        else {
          caixa(ctx, x + 36, y + 56, s - 72, 14, 7, t.stroke);
          caixa(ctx, x + 36, y + 90, (s - 72) * 0.6, 14, 7, t.line);
          caixa(ctx, x + 36, y + 124, (s - 72) * 0.8, 14, 7, t.line);
        }
        if (k < n - 1) {
          const [nx, ny] = pos[k + 1];
          seta(ctx, x + s + 14, y + s / 2, nx + s * 0.35, y + s / 2, t.hi, 7, 24);
          ctx.setLineDash([2, 14]);
          ctx.strokeStyle = t.line;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(nx + s * 0.35, y + s / 2);
          ctx.lineTo(nx + s * 0.35, ny + s + 14);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      });
    },
  };

  /** As artes são desenhadas num quadro de 912 x 540 e escaladas para caber na caixa pedida (centradas). */
  function desenharArte(ctx, t, chave, c) {
    const NW = 912;
    const NH = 540;
    const k = Math.min(c.w / NW, c.h / NH);
    ctx.save();
    ctx.translate(c.x + (c.w - NW * k) / 2, c.y + (c.h - NH * k) / 2);
    ctx.scale(k, k);
    (artes[chave] || artes.funil)(ctx, t, { x: 0, y: 0, w: NW, h: NH });
    ctx.restore();
  }

  function chaveArte(s, opts) {
    if (s.arte && artes[s.arte]) return s.arte;
    return CFG.arte[opts.pilar] || ARTES[String(s.titulo || '').length % ARTES.length];
  }

  const listaItens = (s, max) => (s.itens && s.itens.length ? s.itens : String(s.texto || '').split('\n')).filter(Boolean).slice(0, max);
  const ACENTO = (t) => (t.id === 'ambar' ? VELUDO : AMBAR);

  /* ---------- layouts ---------- */
  const layouts = {
    capa(ctx, t, s, i, total, opts) {
      brilho(ctx, t, W - 160, 300, 760, 780);
      grade(ctx, t.dot, M, 150, W - M, 700);
      desenharArte(ctx, t, chaveArte(s, opts), { x: M, y: 150, w: area, h: 540 });
      const g0 = ctx.createLinearGradient(0, 560, 0, 780);
      g0.addColorStop(0, hexA(t.bg, 0));
      g0.addColorStop(1, hexA(t.bg, 1));
      ctx.fillStyle = g0;
      ctx.fillRect(0, 560, W, 221);
      marca(ctx, t, M, 64, 64);
      texto(ctx, String(opts.eyebrow || CFG.nome).toUpperCase(), W - M, 108, { font: corpo(22, 800), cor: t.fg, align: 'right', ls: 3 });

      const m = medirTitulo(ctx, dividirTitulo(s), { maxW: area, maxH: 300, max: 100, min: 56, lh: 1.08 });
      const y = 800;
      desenharTitulo(ctx, t, m, M, y);
      const yb = y + m.height + 20;
      caixa(ctx, M, yb, 110, 8, 4, t.id === 'veludo' ? AMBAR : t.hi);
      if (s.texto) {
        const sub = fit(ctx, s.texto, { font: (p) => corpo(p, 600), maxW: area, maxH: 44, max: 32, min: 24, lh: 1.3 });
        ctx.fillStyle = t.mute;
        ctx.font = corpo(sub.size, 600);
        drawLines(ctx, sub.lines, M, yb + 28, sub.size, 1.3);
      }
      rodape(ctx, t, i, total);
    },

    texto(ctx, t, s, i, total, opts) {
      const variante = s.layout || (i % 2 ? 'a' : 'b');
      const num = String(i).padStart(2, '0');
      const partes = dividirTitulo(s);
      if (variante === 'a') {
        topo(ctx, t, opts);
        ctx.font = tituloW(900, 440);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.lineWidth = 4;
        ctx.strokeStyle = t.line;
        ctx.strokeText(num, W - M + 8, 130);
        ctx.textAlign = 'left';
        const m = medirTitulo(ctx, partes, { maxW: area, maxH: 330, max: 84, min: 46, lh: 1.1 });
        const y = 330;
        desenharTitulo(ctx, t, m, M, y);
        let yy = y + m.height + 44;
        if (s.texto) {
          const pad = 44;
          const livre = H - 250 - yy;
          const b = fit(ctx, s.texto, { font: (p) => corpo(p, 500), maxW: area - 2 * pad - 14, maxH: livre - 2 * pad, max: 42, min: 28, lh: 1.42 });
          const alt = b.height + 2 * pad;
          caixa(ctx, M, yy, area, alt, 28, t.panel, t.line, 3);
          caixa(ctx, M, yy + 28, 9, alt - 56, 4.5, ACENTO(t));
          ctx.fillStyle = t.fg;
          ctx.font = corpo(b.size, 500);
          drawLines(ctx, b.lines, M + pad + 14, yy + pad, b.size, 1.42);
          yy += alt;
        }
        const folga = H - 160 - yy;
        if (folga > 220) desenharArte(ctx, t, chaveArte(s, opts), { x: M, y: yy + 24, w: area, h: Math.min(folga - 48, 400) });
      } else {
        const alt = t.alt;
        ctx.fillStyle = alt.bg;
        ctx.fillRect(0, 0, W, 470);
        grade(ctx, t.id === 'veludo' ? hexA(VELUDO, 0.16) : hexA(PRATA, 0.16), M, 150, W - M, 440, 54);
        caixa(ctx, M, 92, 10, 34, 5, AMBAR);
        texto(ctx, String(opts.eyebrow || CFG.nome).toUpperCase(), M + 28, 118, { font: corpo(24, 800), cor: alt.fg, ls: 3 });
        ctx.font = tituloW(900, 330);
        ctx.letterSpacing = '-10px';
        ctx.fillStyle = t.id === 'veludo' ? AMBAR_PROF : AMBAR;
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(num, M - 8, 430);
        ctx.letterSpacing = '0px';
        seta(ctx, W - M - 190, 380, W - M, 380, alt.fg, 8, 30);
        const m = medirTitulo(ctx, partes, { maxW: area, maxH: 330, max: 80, min: 46, lh: 1.1 });
        const y = 540;
        desenharTitulo(ctx, t, m, M, y);
        if (s.texto) {
          const yy = y + m.height + 40;
          const b = fit(ctx, s.texto, { font: (p) => corpo(p, 500), maxW: area, maxH: H - 220 - yy, max: 42, min: 28, lh: 1.42 });
          ctx.fillStyle = t.fg;
          ctx.globalAlpha = 0.92;
          ctx.font = corpo(b.size, 500);
          drawLines(ctx, b.lines, M, yy, b.size, 1.42);
          ctx.globalAlpha = 1;
          const fim = yy + b.height;
          const folga = H - 160 - fim;
          if (folga > 220) desenharArte(ctx, t, chaveArte(s, opts), { x: M, y: fim + 24, w: area, h: Math.min(folga - 48, 400) });
        }
      }
      rodape(ctx, t, i, total);
    },

    lista(ctx, t, s, i, total, opts) {
      topo(ctx, t, opts);
      const m = medirTitulo(ctx, dividirTitulo(s), { maxW: area, maxH: 230, max: 78, min: 44, lh: 1.1 });
      desenharTitulo(ctx, t, m, M, 190);
      const itens = listaItens(s, 6);
      const y0 = 190 + m.height + 50;
      const livre = H - 180 - y0;
      const gap = 18;
      const pad = 26;
      let size = 40;
      let blocos;
      for (; size >= 26; size -= 2) {
        ctx.font = corpo(size, 700);
        blocos = itens.map((it) => wrap(ctx, it, area - 2 * pad - 96));
        const alt = blocos.reduce((a, l) => a + Math.max(72, l.length * size * 1.25) + 2 * pad, 0) + gap * (itens.length - 1);
        if (alt <= livre) break;
      }
      let y = y0;
      blocos.forEach((ls, k) => {
        const h = Math.max(72, ls.length * size * 1.25) + 2 * pad;
        caixa(ctx, M, y, area, h, 24, t.panel, t.line, 3);
        caixa(ctx, M + pad, y + h / 2 - 36, 72, 72, 18, k === 0 ? t.hi : t.fg);
        check(ctx, M + pad + 36, y + h / 2, 38, k === 0 ? t.hiInk : t.bg, 8);
        ctx.fillStyle = t.fg;
        ctx.font = corpo(size, 700);
        drawLines(ctx, ls, M + pad + 96, y + h / 2 - (ls.length * size * 1.25) / 2, size, 1.25);
        y += h + gap;
      });
      rodape(ctx, t, i, total);
    },

    fluxo(ctx, t, s, i, total, opts) {
      topo(ctx, t, opts);
      const m = medirTitulo(ctx, dividirTitulo(s), { maxW: area, maxH: 230, max: 78, min: 44, lh: 1.1 });
      desenharTitulo(ctx, t, m, M, 190);
      const itens = listaItens(s, 5);
      const y0 = 190 + m.height + 54;
      const livre = H - 180 - y0;
      const conector = 34;
      const pad = 16;
      let size = 40;
      let blocos;
      for (; size >= 26; size -= 2) {
        ctx.font = corpo(size, 700);
        blocos = itens.map((it) => wrap(ctx, it, area - 2 * pad - 130));
        const alt = blocos.reduce((a, l) => a + Math.max(72, l.length * size * 1.25) + 2 * pad, 0) + conector * (itens.length - 1);
        if (alt <= livre) break;
      }
      let y = y0;
      const cx = M + pad + 38;
      blocos.forEach((ls, k) => {
        const h = Math.max(72, ls.length * size * 1.25) + 2 * pad;
        const ultimo = k === blocos.length - 1;
        caixa(ctx, M, y, area, h, 26, ultimo ? t.hi : t.panel, ultimo ? null : t.line, 3);
        circulo(ctx, cx, y + h / 2, 38, ultimo ? t.hiInk : t.hi);
        texto(ctx, String(k + 1), cx, y + h / 2 + 1, { font: titulo(38), cor: ultimo ? t.hi : t.hiInk, align: 'center', base: 'middle' });
        ctx.fillStyle = ultimo ? t.hiInk : t.fg;
        ctx.font = corpo(size, 700);
        drawLines(ctx, ls, M + pad + 100, y + h / 2 - (ls.length * size * 1.25) / 2, size, 1.25);
        y += h;
        if (!ultimo) {
          seta(ctx, cx, y + 4, cx, y + conector - 2, t.id === 'veludo' ? t.hi : t.fg, 6, 20);
          y += conector;
        }
      });
      rodape(ctx, t, i, total);
    },

    funil(ctx, t, s, i, total, opts) {
      topo(ctx, t, opts);
      const m = medirTitulo(ctx, dividirTitulo(s), { maxW: area, maxH: 230, max: 78, min: 44, lh: 1.1 });
      desenharTitulo(ctx, t, m, M, 190);
      const itens = listaItens(s, 5);
      const y0 = 190 + m.height + 70;
      const n = itens.length;
      const gap = 12;
      const hBanda = Math.min(128, (H - 200 - y0 - gap * (n - 1)) / n);
      const cx = W / 2;
      [-150, -60, 40, 130].forEach((dx, k) => circulo(ctx, cx + dx, y0 - 34 + (k % 2) * 8, 9, k === 1 ? t.hi : null, k === 1 ? null : t.stroke, 4));
      itens.forEach((it, k) => {
        const w1 = area * (1 - k * (0.56 / Math.max(1, n)));
        const w2 = area * (1 - (k + 1) * (0.56 / Math.max(1, n)));
        const y = y0 + k * (hBanda + gap);
        const ultimo = k === n - 1;
        ctx.beginPath();
        ctx.moveTo(cx - w1 / 2, y);
        ctx.lineTo(cx + w1 / 2, y);
        ctx.lineTo(cx + w2 / 2, y + hBanda);
        ctx.lineTo(cx - w2 / 2, y + hBanda);
        ctx.closePath();
        ctx.fillStyle = ultimo ? t.hi : t.panel;
        ctx.fill();
        if (!ultimo) {
          ctx.lineWidth = 3;
          ctx.strokeStyle = t.line;
          ctx.stroke();
        }
        const f = fit(ctx, it, { font: (p) => corpo(p, 800), maxW: (w1 + w2) / 2 - 90, maxH: hBanda - 20, max: 38, min: 20, lh: 1.15 });
        ctx.fillStyle = ultimo ? t.hiInk : t.fg;
        ctx.font = corpo(f.size, 800);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        f.lines.forEach((l, q) => ctx.fillText(l, cx, y + hBanda / 2 + (q - (f.lines.length - 1) / 2) * f.size * 1.15));
        ctx.textAlign = 'left';
      });
      rodape(ctx, t, i, total);
    },

    /** Duas colunas: o jeito de hoje (apagado, com X) contra o jeito com estrutura (em destaque, com check). Cada item é "hoje | com estrutura". */
    comparacao(ctx, t, s, i, total, opts) {
      topo(ctx, t, opts);
      const m = medirTitulo(ctx, dividirTitulo(s), { maxW: area, maxH: 230, max: 78, min: 44, lh: 1.1 });
      desenharTitulo(ctx, t, m, M, 190);
      const pares = listaItens(s, 4).map((x) => x.split('|').map((p) => p.trim())).filter((p) => p[0] && p[1]);
      const [cabA, cabB] = String(s.texto || '').split('|').map((x) => x.trim()).filter(Boolean).concat(['O jeito de hoje', 'Com estrutura']).slice(0, 2);
      const y0 = 190 + m.height + 70;
      const gap = 22;
      const colW = (area - gap) / 2;
      const rx = M + colW + gap;
      texto(ctx, cabA.toUpperCase(), M + 4, y0, { font: corpo(24, 800), cor: t.mute, ls: 3 });
      texto(ctx, cabB.toUpperCase(), rx + 4, y0, { font: corpo(24, 800), cor: t.id === 'prata' ? TINTA : ACENTO(t), ls: 3 });
      const n = Math.max(1, pares.length);
      const topo0 = y0 + 44;
      const hRow = Math.min(250, (H - 210 - topo0 - gap * (n - 1)) / n);
      pares.forEach(([a, b], k) => {
        const y = topo0 + k * (hRow + gap);
        const pad = 26;
        const ic = 54;
        // esquerda: apagada, com X
        caixa(ctx, M, y, colW, hRow, 24, t.panel, t.line, 3);
        circulo(ctx, M + pad + ic / 2, y + pad + ic / 2, ic / 2, null, t.mute, 3.5);
        ctx.save();
        ctx.strokeStyle = t.mute;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        const cx0 = M + pad + ic / 2;
        const cy0 = y + pad + ic / 2;
        ctx.beginPath(); ctx.moveTo(cx0 - 9, cy0 - 9); ctx.lineTo(cx0 + 9, cy0 + 9); ctx.moveTo(cx0 + 9, cy0 - 9); ctx.lineTo(cx0 - 9, cy0 + 9); ctx.stroke();
        ctx.restore();
        const fa = fit(ctx, a, { font: (p) => corpo(p, 700), maxW: colW - 2 * pad, maxH: hRow - ic - pad * 2 - 8, max: 32, min: 20, lh: 1.25 });
        ctx.fillStyle = t.mute;
        ctx.font = corpo(fa.size, 700);
        drawLines(ctx, fa.lines, M + pad, y + pad + ic + 14, fa.size, 1.25);
        // direita: destaque, com check
        caixa(ctx, rx, y, colW, hRow, 24, t.hi);
        circulo(ctx, rx + pad + ic / 2, y + pad + ic / 2, ic / 2, t.hiInk);
        check(ctx, rx + pad + ic / 2, y + pad + ic / 2 + 1, 28, t.hi, 6);
        const fb = fit(ctx, b, { font: (p) => corpo(p, 800), maxW: colW - 2 * pad, maxH: hRow - ic - pad * 2 - 8, max: 34, min: 20, lh: 1.25 });
        ctx.fillStyle = t.hiInk;
        ctx.font = corpo(fb.size, 800);
        drawLines(ctx, fb.lines, rx + pad, y + pad + ic + 14, fb.size, 1.25);
        // seta que liga os dois lados
        seta(ctx, M + colW - 8, y + hRow / 2, rx + 8, y + hRow / 2, t.mute, 4, 14);
      });
      rodape(ctx, t, i, total);
    },

    destaque(ctx, t, s, i, total) {
      brilho(ctx, t, 220, 260, 700);
      ctx.font = tituloW(900, 620);
      ctx.fillStyle = t.id === 'ambar' ? hexA(VELUDO, 0.9) : t.hi;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('\u201C', M - 24, 560);
      marca(ctx, t, W - M - 73, 80, 64);
      const m = medirTitulo(ctx, dividirTitulo(s), { maxW: area, maxH: 560, max: 96, min: 46, lh: 1.08 });
      const sub = s.texto ? fit(ctx, s.texto, { font: (p) => corpo(p, 500), maxW: area, maxH: 130, max: 38, min: 26, lh: 1.4 }) : null;
      const y = Math.max(380, 640 - (m.height + (sub ? 130 : 0)) / 2 - 60);
      desenharTitulo(ctx, t, m, M, y);
      if (sub) {
        ctx.fillStyle = t.mute;
        ctx.font = corpo(sub.size, 500);
        drawLines(ctx, sub.lines, M, y + m.height + 36, sub.size, 1.4);
      }
      seta(ctx, M, H - 210, W - M, H - 210, ACENTO(t), 16, 64);
      rodape(ctx, t, i, total);
    },

    cta(ctx, t, s, i, total, opts) {
      brilho(ctx, t, W - 120, 220, 700);
      [150, 250, 350, 450].forEach((r, k) => circulo(ctx, W - 80, 160, r, null, k === 0 ? ACENTO(t) : t.line, k === 0 ? 5 : 3));
      marca(ctx, t, M, 80, 92);
      const m = medirTitulo(ctx, dividirTitulo(s), { maxW: area, maxH: 430, max: 96, min: 50, lh: 1.08 });
      const sub = s.texto ? fit(ctx, s.texto, { font: (p) => corpo(p, 500), maxW: area, maxH: 180, max: 40, min: 28, lh: 1.4 }) : null;
      // Regra da marca: o botão nunca diz "Compartilhe", sempre "Link na bio".
      const rotulo = s.botao && !/compartilh/i.test(s.botao) ? s.botao : BOTOES[opts.objetivo] || 'Link na bio';
      const bloco = m.height + (sub ? 40 + sub.height : 0) + 64 + 116;
      const y0 = Math.max(330, 700 - bloco / 2);
      desenharTitulo(ctx, t, m, M, y0);
      let y = y0 + m.height;
      if (sub) {
        ctx.fillStyle = t.mute;
        ctx.font = corpo(sub.size, 500);
        drawLines(ctx, sub.lines, M, y + 40, sub.size, 1.4);
        y += 40 + sub.height;
      }
      y += 64;
      ctx.font = titulo(40);
      const bw = ctx.measureText(rotulo).width + 150;
      const botao = t.id === 'ambar' ? VELUDO : AMBAR;
      const tinta = t.id === 'ambar' ? AMBAR : TINTA;
      caixa(ctx, M, y, bw, 116, 22, botao);
      ctx.fillStyle = tinta;
      ctx.textBaseline = 'middle';
      ctx.font = titulo(40);
      ctx.fillText(rotulo, M + 44, y + 60);
      seta(ctx, M + bw - 92, y + 58, M + bw - 40, y + 58, tinta, 7, 22);
      ctx.fillStyle = t.mute;
      ctx.font = corpo(30, 700);
      ctx.textBaseline = 'alphabetic';
      const b = opts.brand || {};
      if (b.site) ctx.fillText(b.site, M, H - 190);
      if (b.whatsapp) ctx.fillText('WhatsApp ' + b.whatsapp, M, H - 146);
      rodape(ctx, t, i, total, { ultimo: true });
    },
  };

  /** Desenha um slide no canvas (que será redimensionado para 1080 x 1350). */
  function drawSlide(canvas, slide, index, total, opts = {}) {
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const tema = TEMAS[slide.tema] || TEMAS.veludo;
    ctx.save();
    ctx.textAlign = 'left';
    fundo(ctx, tema);
    (layouts[slide.tipo] || layouts.texto)(ctx, tema, slide, index, total, opts);
    ctx.restore();
    return canvas;
  }

  function thumb(slide, index, total, opts, width) {
    const full = document.createElement('canvas');
    drawSlide(full, slide, index, total, opts);
    const c = document.createElement('canvas');
    c.width = width;
    c.height = Math.round((width * H) / W);
    c.getContext('2d').drawImage(full, 0, 0, c.width, c.height);
    return c;
  }

  function toBlob(canvas) {
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }

  /** Peças de desenho reaproveitadas pelo filme do reel (reel/film/film.js). */
  const util = { wrap, fit, rr, caixa, circulo, seta, check, marca, texto, hexA, grade, brilho, dividirTitulo, medirTitulo, desenharTitulo, desenharArte, chaveArte, titulo, corpo };

  montarTemas(paletaDe(PADRAO));
  root.Studio = { W, H, TEMAS, BOTOES, ARTES, config, paletaDe, loadAssets, drawSlide, thumb, toBlob, util };
})(window);
