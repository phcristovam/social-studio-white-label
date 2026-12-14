/* Filme do reel (1080 x 1920), na identidade da marca instalada, no formato do Lemo-Opuscar: a imagem é uma função do tempo.
   Contrato da página: window.DUR, window.render(t), window.READY, window.TEXTS(t), window.EV.
   Estilo "produção de interface": palco com grade e luz, superfícies de vidro em 3 camadas, câmera 2.5D com paralaxe,
   componentes que se montam (planilha x quadro de tarefas, notificações, dashboard, checklist, pipeline com partículas,
   conversa, funil, formulário com cursor), título com revelação por máscara, transição por zoom com flash e legenda palavra por palavra.
   Só a paleta da marca instalada. Sem Math.random e sem Date.now. Nenhum gráfico mostra número que pareça dado real. */
(() => {
  const W = 1080;
  const H = 1920;
  const M = 84;
  const area = W - 2 * M;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const eo = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const back = (x, s = 1.3) => { x = clamp(x) - 1; return 1 + x * x * ((s + 1) * x + s); };
  const spring = (x) => { x = Math.max(0, x); return x === 0 ? 0 : 1 - Math.exp(-6.5 * x) * Math.cos(15 * x); };
  const hash = (n) => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
  const pr = (lt, a, d) => clamp((lt - a) / d);
  const tp = (s, lt, t0, cps = 16) => s.slice(0, Math.max(0, Math.min(s.length, Math.floor((lt - t0) * cps))));

  const main = document.createElement('canvas');
  main.width = W;
  main.height = H;
  main.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;display:block';
  document.body.style.cssText = 'margin:0;background:#18151D;overflow:hidden';
  document.body.append(main);
  const mg = main.getContext('2d');
  const mkOff = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const offA = mkOff();
  const offB = mkOff();
  let g = mg;

  let C = null;
  let U = null;
  let TM = null;

  /* ---------- paletas (só as da marca) ---------- */
  /* Cores vêm da marca instalada (content.json -> marca.visual). Papéis: escuro, claro e destaque. */
  let ESC = '#18151D';
  let CLR = '#D8D5DE';
  let AMBAR = '#FFB21E';
  let TINTA = '#1A1720';
  let INK = '#1A1720';
  let AMBAR_PROF = '#E69500';
  let AMBAR_HI = '#FFC955';
  let AMBAR_PALE = '#FFE08A';
  let RGBD = '255,178,30';
  let RGBC = '216,213,222';
  let RGBE = '24,21,29';
  let PAL = {};
  const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mixc = (a, b, t) => '#' + hx(a).map((v, i) => Math.round(v + (hx(b)[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
  const rgbS = (h) => hx(h).join(',');

  function montarPal(visual) {
    const d = Studio.paleta ? Studio.paleta(visual) : Studio.paletaDe(visual);
    ESC = d.escuro; CLR = d.claro; AMBAR = d.destaque; TINTA = d.tinta; INK = d.inkSobreDestaque;
    AMBAR_PROF = d.destaqueProfundo; AMBAR_HI = d.destaqueClaro; AMBAR_PALE = mixc(d.destaque, '#FFFFFF', 0.5);
    RGBD = rgbS(AMBAR); RGBC = rgbS(CLR); RGBE = rgbS(ESC);
    const s0 = mixc(ESC, CLR, 0.1);
    const s1 = mixc(ESC, CLR, 0.04);
    const ink = mixc(CLR, '#FFFFFF', 0.55);
    PAL = {
      veludo: { id: 'veludo', bg: ESC, fg: CLR, mute: d.muteEscuro, line: `rgba(${RGBC},0.16)`, dot: `rgba(${RGBC},0.10)`,
        pillBg: `rgba(${RGBD},0.22)`, pillInk: AMBAR, s0, s1, rim: 'rgba(255,255,255,0.26)', rim2: 'rgba(255,255,255,0.05)',
        shadow: 'rgba(0,0,0,0.55)', ink, sub: d.muteEscuro, ibg: `rgba(${RGBC},0.10)`, ca: AMBAR, caInk: INK, track: `rgba(${RGBC},0.12)`, hl: 'rgba(255,255,255,0.18)' },
      prata: { id: 'prata', bg: CLR, fg: TINTA, mute: d.muteClaro, line: `rgba(${RGBE},0.16)`, dot: `rgba(${RGBE},0.10)`,
        pillBg: AMBAR, pillInk: INK, s0: '#FFFFFF', s1: mixc(CLR, '#FFFFFF', 0.6), rim: 'rgba(255,255,255,0.95)', rim2: `rgba(${RGBE},0.10)`,
        shadow: `rgba(${RGBE},0.26)`, ink: TINTA, sub: d.muteClaro, ibg: `rgba(${RGBE},0.07)`, ca: AMBAR, caInk: INK, track: `rgba(${RGBE},0.10)`, hl: 'rgba(255,255,255,0.9)' },
      ambar: { id: 'ambar', bg: AMBAR, fg: INK, mute: mixc(INK, AMBAR, 0.3), line: `rgba(${rgbS(INK)},0.24)`, dot: `rgba(${rgbS(INK)},0.14)`,
        pillBg: ESC, pillInk: AMBAR, s0, s1: ESC, rim: 'rgba(255,255,255,0.28)', rim2: 'rgba(255,255,255,0.05)',
        shadow: `rgba(${RGBE},0.45)`, ink, sub: d.muteEscuro, ibg: `rgba(${RGBC},0.10)`, ca: AMBAR, caInk: INK, track: `rgba(${RGBC},0.14)`, hl: 'rgba(255,255,255,0.18)' },
    };
  }

  const ROTULO = { gancho: 'O TEMA', problema: 'O PROBLEMA', virada: 'A VIRADA', passo: 'PASSO', cta: 'PRÓXIMO PASSO' };

  const cenaEm = (t) => {
    let k = 0;
    for (let i = 0; i < C.cenas.length; i++) if (t >= C.cenas[i].t0) k = i;
    return k;
  };
  const hexAlpha = (hex, a) => U.hexA(hex, a);

  /* ---------- superfícies de vidro ---------- */
  function card(P, x, y, w, h, o = {}, fn) {
    const { r = 32, a = 1, dy = 0, dx = 0, sc = 1, rot = 0, glow = 0, dim = 0, sweep = -1, lift = 0, blur = 0 } = o;
    g.save();
    g.globalAlpha *= a;
    const cx = x + w / 2;
    const cy = y + h / 2;
    g.translate(cx + dx, cy + dy);
    if (rot) g.rotate(rot);
    g.scale(sc, sc);
    g.translate(-cx, -cy);
    g.shadowColor = P.shadow;
    g.shadowBlur = 54 + lift * 30;
    g.shadowOffsetY = 22 + lift * 16;
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, P.s0);
    gr.addColorStop(1, P.s1);
    U.caixa(g, x, y, w, h, r, gr);
    g.shadowColor = 'transparent';
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;
    const rg = g.createLinearGradient(x, y, x + w * 0.7, y + h);
    rg.addColorStop(0, P.rim);
    rg.addColorStop(0.45, 'rgba(255,255,255,0.03)');
    rg.addColorStop(1, P.rim2);
    U.caixa(g, x, y, w, h, r, null, rg, 2);
    g.save();
    U.rr(g, x, y, w, h, r);
    g.clip();
    g.fillStyle = P.hl;
    g.fillRect(x + r * 0.5, y + 1, w - r, 1.6);
    if (fn) fn();
    if (sweep >= 0 && sweep <= 1) {
      const bx = lerp(x - w * 0.5, x + w * 1.2, eio(sweep));
      const sg = g.createLinearGradient(bx - 120, y, bx + 120, y + h * 0.35);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.20)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sg;
      g.fillRect(x, y, w, h);
    }
    if (dim > 0) {
      g.fillStyle = hexAlpha(P.bg, dim);
      g.fillRect(x, y, w, h);
    }
    g.restore();
    if (glow > 0) {
      g.shadowColor = hexAlpha(AMBAR, 0.6 * glow);
      g.shadowBlur = 56 * glow;
      U.caixa(g, x, y, w, h, r, null, hexAlpha(AMBAR, 0.95 * glow), 3.5);
      g.shadowColor = 'transparent';
      g.shadowBlur = 0;
    }
    g.restore();
    void blur;
  }

  function glifo(tipo, cx, cy, s, col, lw) {
    g.save();
    g.strokeStyle = col;
    g.fillStyle = col;
    g.lineWidth = lw || Math.max(4, s * 0.09);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const k = s / 2;
    const L = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(cx + x1 * k, cy + y1 * k); g.lineTo(cx + x2 * k, cy + y2 * k); g.stroke(); };
    if (tipo === 'doc') {
      U.caixa(g, cx - k * 0.62, cy - k * 0.8, k * 1.24, k * 1.6, 8, null, col, g.lineWidth);
      L(-0.32, -0.3, 0.32, -0.3); L(-0.32, 0.05, 0.32, 0.05); L(-0.32, 0.4, 0.1, 0.4);
    } else if (tipo === 'sheet') {
      U.caixa(g, cx - k * 0.85, cy - k * 0.7, k * 1.7, k * 1.4, 8, null, col, g.lineWidth);
      L(-0.85, -0.2, 0.85, -0.2); L(-0.85, 0.25, 0.85, 0.25); L(-0.15, -0.7, -0.15, 0.7);
    } else if (tipo === 'kanban') {
      [-0.62, 0, 0.62].forEach((o, i) => U.caixa(g, cx + (o - 0.24) * k, cy - k * 0.7, k * 0.48, k * (1.4 - i * 0.35), 6, null, col, g.lineWidth));
    } else if (tipo === 'bolt') {
      g.beginPath();
      g.moveTo(cx + k * 0.15, cy - k * 0.85); g.lineTo(cx - k * 0.5, cy + k * 0.1); g.lineTo(cx - k * 0.02, cy + k * 0.1);
      g.lineTo(cx - k * 0.2, cy + k * 0.85); g.lineTo(cx + k * 0.5, cy - k * 0.2); g.lineTo(cx + k * 0.02, cy - k * 0.2);
      g.closePath();
      g.fill();
    } else if (tipo === 'user') {
      g.beginPath(); g.arc(cx, cy - k * 0.3, k * 0.34, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(cx, cy + k * 0.85, k * 0.68, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    } else if (tipo === 'chat') {
      U.caixa(g, cx - k * 0.8, cy - k * 0.6, k * 1.6, k * 1.1, 14, null, col, g.lineWidth);
      g.beginPath(); g.moveTo(cx - k * 0.3, cy + k * 0.5); g.lineTo(cx - k * 0.5, cy + k * 0.88); g.lineTo(cx + k * 0.05, cy + k * 0.5); g.stroke();
    } else if (tipo === 'chart') {
      [[-0.55, 0.5], [-0.1, 0.1], [0.35, -0.4]].forEach(([o, top]) => U.caixa(g, cx + k * o, cy + k * top, k * 0.34, k * (0.8 - top), 5, col));
    } else if (tipo === 'gear') {
      g.beginPath(); g.arc(cx, cy, k * 0.42, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; L(Math.cos(a) * 0.62, Math.sin(a) * 0.62, Math.cos(a) * 0.86, Math.sin(a) * 0.86); }
    } else if (tipo === 'bell') {
      g.beginPath(); g.moveTo(cx - k * 0.6, cy + k * 0.35); g.quadraticCurveTo(cx - k * 0.6, cy - k * 0.8, cx, cy - k * 0.8); g.quadraticCurveTo(cx + k * 0.6, cy - k * 0.8, cx + k * 0.6, cy + k * 0.35); g.closePath(); g.stroke();
      L(-0.75, 0.38, 0.75, 0.38); g.beginPath(); g.arc(cx, cy + k * 0.68, k * 0.14, 0, Math.PI * 2); g.fill();
    } else if (tipo === 'check') {
      U.check(g, cx, cy, k * 1.2, col, g.lineWidth * 1.2);
    } else if (tipo === 'x') {
      L(-0.45, -0.45, 0.45, 0.45); L(0.45, -0.45, -0.45, 0.45);
    } else if (tipo === 'alert') {
      L(0, -0.55, 0, 0.15); g.beginPath(); g.arc(cx, cy + k * 0.55, k * 0.1, 0, Math.PI * 2); g.fill();
    } else if (tipo === 'send') {
      g.beginPath(); g.moveTo(cx - k * 0.8, cy - k * 0.6); g.lineTo(cx + k * 0.85, cy); g.lineTo(cx - k * 0.8, cy + k * 0.6); g.lineTo(cx - k * 0.5, cy); g.closePath(); g.fill();
    }
    g.restore();
  }

  function selo(tipo, cx, cy, d, fundo, col) {
    if (fundo) U.circulo(g, cx, cy, d / 2, fundo);
    glifo(tipo, cx, cy, d * 0.56, col);
  }

  function tile(P, tipo, cx, cy, d, { on = false, r = 0.3 } = {}) {
    U.caixa(g, cx - d / 2, cy - d / 2, d, d, d * r, on ? P.ca : P.ibg);
    glifo(tipo, cx, cy, d * 0.54, on ? P.caInk : P.ink);
  }

  /** Traço do check desenhado aos poucos (u de 0 a 1). */
  function checkDraw(cx, cy, s, col, u, lw = 7) {
    const pts = [[cx - s * 0.45, cy + s * 0.02], [cx - s * 0.12, cy + s * 0.34], [cx + s * 0.5, cy - s * 0.32]];
    const l1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    const l2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
    const tot = (l1 + l2) * clamp(u);
    g.save();
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    if (tot <= l1) g.lineTo(pts[0][0] + ((pts[1][0] - pts[0][0]) * tot) / l1, pts[0][1] + ((pts[1][1] - pts[0][1]) * tot) / l1);
    else { g.lineTo(pts[1][0], pts[1][1]); const q = (tot - l1) / l2; g.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * q, pts[1][1] + (pts[2][1] - pts[1][1]) * q); }
    g.stroke();
    g.restore();
  }

  function anel(cx, cy, r0, r1, u, cor, lw = 4) {
    if (u <= 0 || u >= 1) return;
    g.save();
    g.globalAlpha *= 1 - u;
    U.circulo(g, cx, cy, lerp(r0, r1, eo(u)), null, cor, lw * (1 - u * 0.6));
    g.restore();
  }

  function cursor(x, y, clique = 0) {
    if (clique > 0 && clique < 1) {
      g.save();
      g.globalAlpha = (1 - clique) * 0.9;
      U.circulo(g, x, y, 12 + clique * 70, null, '#FFFFFF', 5);
      U.circulo(g, x, y, 12 + clique * 34, hexAlpha('#FFFFFF', 0.25));
      g.restore();
    }
    g.save();
    g.translate(x, y);
    const s = clique > 0 && clique < 0.22 ? 0.86 : 1;
    g.scale(s * 1.55, s * 1.55);
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(0, 30); g.lineTo(8, 23); g.lineTo(14, 36); g.lineTo(20, 33); g.lineTo(14, 21); g.lineTo(25, 21); g.closePath();
    g.fillStyle = '#FFFFFF';
    g.strokeStyle = ESC;
    g.lineWidth = 3;
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 12;
    g.shadowOffsetY = 4;
    g.fill();
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;
    g.stroke();
    g.restore();
  }

  function linhaTexto(P, txt, x, y, w, h, { max = 36, min = 22, cor, peso = 800, align = 'left' } = {}) {
    const f = U.fit(g, txt, { font: (p) => U.corpo(p, peso), maxW: w, maxH: h, max, min, lh: 1.15 });
    g.fillStyle = cor || P.ink;
    g.font = U.corpo(f.size, peso);
    g.textAlign = align;
    g.textBaseline = 'top';
    const y0 = y + (h - f.height) / 2;
    f.lines.forEach((l, i) => g.fillText(l, x, y0 + i * f.size * 1.15 + (f.size * 1.15 - f.size) / 2));
    g.textAlign = 'left';
    return f;
  }

  const bez = (p0, p1, p2, t) => {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
  };

  /** Partícula com rastro e brilho. */
  function particula(x, y, r, cor, trail = null) {
    if (trail) {
      trail.forEach(([tx, ty], k) => {
        g.save();
        g.globalAlpha *= (k / trail.length) * 0.5;
        U.circulo(g, tx, ty, r * (0.35 + 0.5 * (k / trail.length)), cor);
        g.restore();
      });
    }
    const gl = g.createRadialGradient(x, y, 0, x, y, r * 3.2);
    gl.addColorStop(0, hexAlpha(AMBAR, 0.55));
    gl.addColorStop(1, hexAlpha(AMBAR, 0));
    g.fillStyle = gl;
    g.fillRect(x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4);
    U.circulo(g, x, y, r, cor);
  }

  /* ---------- palco: grade, luz, partículas com profundidade ---------- */
  function palco(P, t, cam) {
    g.fillStyle = P.bg;
    g.fillRect(0, 0, W, H);
    const gx = W - 90 + Math.sin(t * 0.45) * 70 - cam.x * 0.4;
    const gy = 380 + Math.cos(t * 0.38) * 50;
    const gl = g.createRadialGradient(gx, gy, 0, gx, gy, 1050);
    const cor = P.id === 'veludo' ? hexAlpha(AMBAR, 0.19) : P.id === 'prata' ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.32)';
    gl.addColorStop(0, cor);
    gl.addColorStop(1, cor.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = gl;
    g.fillRect(0, 0, W, H);
    const gl2 = g.createRadialGradient(120 - cam.x * 0.2, 1500, 0, 120, 1500, 800);
    const c2 = P.id === 'veludo' ? `rgba(${RGBC},0.07)` : 'rgba(255,255,255,0.35)';
    gl2.addColorStop(0, c2);
    gl2.addColorStop(1, c2.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = gl2;
    g.fillRect(0, 700, W, H - 700);
    // grade de módulo 48 com paralaxe
    const mod = 48;
    const ox = -(cam.x * 0.5) % mod;
    const oy = -(cam.y * 0.5) % mod;
    g.save();
    g.lineWidth = 1;
    for (let i = -1; i < W / mod + 2; i++) {
      g.strokeStyle = P.id === 'veludo' ? `rgba(${RGBC},${i % 4 === 0 ? 0.07 : 0.035})` : `rgba(${RGBE},${i % 4 === 0 ? 0.10 : 0.05})`;
      const x = ox + i * mod + 0.5;
      g.beginPath(); g.moveTo(x, 150); g.lineTo(x, H - 120); g.stroke();
    }
    for (let j = 0; j < H / mod + 2; j++) {
      g.strokeStyle = P.id === 'veludo' ? `rgba(${RGBC},${j % 4 === 0 ? 0.07 : 0.035})` : `rgba(${RGBE},${j % 4 === 0 ? 0.10 : 0.05})`;
      const y = oy + j * mod + 0.5;
      if (y > 150 && y < H - 120) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    }
    g.restore();
    // vinheta
    const vg = g.createRadialGradient(W / 2, H / 2, 600, W / 2, H / 2, 1250);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, P.id === 'veludo' ? 'rgba(0,0,0,0.5)' : `rgba(${RGBE},0.18)`);
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
    // bokeh em 3 profundidades
    for (let i = 0; i < 34; i++) {
      const z = 0.4 + hash(i + 11) * 1.4;
      const sp = 9 + hash(i + 50) * 22;
      const x = ((hash(i) * W - cam.x * z * 0.9 + Math.sin(t * 0.5 + i) * 14) % (W + 80) + W + 80) % (W + 80) - 40;
      const y = H - ((hash(i + 99) * H + t * sp * z) % H);
      const r = (3 + hash(i + 7) * 7) * z;
      const gg = g.createRadialGradient(x, y, 0, x, y, r * 2.2);
      const base = P.id === 'veludo' ? (i % 4 === 0 ? RGBD : RGBC) : RGBE;
      const al = (P.id === 'veludo' ? 0.28 : 0.16) * (0.45 + 0.4 * hash(i + 3)) * (z > 1.3 ? 0.55 : 1);
      gg.addColorStop(0, `rgba(${base},${al})`);
      gg.addColorStop(1, `rgba(${base},0)`);
      g.fillStyle = gg;
      g.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
    }
  }

  /* ---------- cabeçalho, título e legenda ---------- */
  function cabecalho(P, i, c, t, lt) {
    const n = C.cenas.length;
    const a = eo(lt / 0.5);
    g.save();
    g.globalAlpha *= a;
    U.texto(g, `${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`, M, 88, { font: U.corpo(24, 800), cor: P.fg, ls: 2 });
    const rot = c.tipo === 'passo' && c.plano.numero ? `PASSO ${c.plano.numero}` : ROTULO[c.tipo] || '';
    U.texto(g, `· ${rot}`, M + 118, 88, { font: U.corpo(24, 800), cor: P.mute, ls: 3 });
    U.caixa(g, M, 114, area - 190, 4, 2, P.line);
    const pw = (area - 190) * clamp(t / C.dur);
    U.caixa(g, M, 114, pw, 4, 2, P.id === 'ambar' ? ESC : AMBAR);
    particula(M + pw, 116, 5, P.id === 'ambar' ? ESC : AMBAR);
    U.marca(g, TM[P.id], W - M - 66, 58, 56);
    g.restore();
  }

  function titulo(P, c, lt, y) {
    const txt = String(c.tela || '').toUpperCase();
    const partes = U.dividirTitulo({ titulo: txt, destaque: String(c.plano.destaque || '').toUpperCase() });
    const m = U.medirTitulo(g, partes, { maxW: area, maxH: 330, max: 92, min: 54, lh: 1.1 });
    const linhas = [...m.A.map((l) => [l, false]), ...m.B.map((l) => [l, true])];
    const lh = m.size * m.lh;
    // etiqueta (kicker) com ponto pulsante
    const kp = eo(lt / 0.4);
    g.save();
    g.globalAlpha *= kp;
    U.circulo(g, M + 8, y - 46, 8 + 2 * Math.sin(lt * 5), P.id === 'ambar' ? ESC : AMBAR);
    g.restore();
    linhas.forEach(([l, acento], k) => {
      const p = eo((lt - 0.06 - k * 0.11) / 0.45);
      if (p <= 0) return;
      const yy = y + k * lh;
      g.save();
      U.rr(g, M - 24, yy - 6, area + 48, lh + 12, 8);
      g.clip();
      g.font = U.titulo(m.size);
      g.letterSpacing = `${-m.size * 0.02}px`;
      g.textBaseline = 'top';
      const w = g.measureText(l).width;
      if (acento) {
        const pp = eo((lt - 0.28 - k * 0.11) / 0.5);
        g.save();
        g.translate(M - 14, yy);
        U.caixa(g, 0, m.size * 0.03, (w + 28) * pp, lh - m.size * 0.03, 16, P.pillBg);
        g.restore();
      }
      g.fillStyle = acento ? P.pillInk : P.fg;
      g.fillText(l, M, yy + (lh - m.size) / 2 + (1 - p) * lh * 0.95);
      g.restore();
    });
    g.letterSpacing = '0px';
    return m.height;
  }

  function legenda(P, t) {
    const cena = C.cenas[cenaEm(t)];
    const b = (cena.chunks || []).find((c) => t >= c.t0 && t < c.t1 + 0.02);
    if (!b) return;
    const palavras = b.text.split(/\s+/);
    const pesos = palavras.map((w) => w.length + 2);
    const soma = pesos.reduce((a, c) => a + c, 0);
    let acc = b.t0;
    const ini = pesos.map((p) => { const s = acc; acc += ((b.t1 - b.t0) * p) / soma; return s; });
    let atual = 0;
    ini.forEach((s, k) => { if (t >= s) atual = k; });
    const size = 58;
    g.font = U.titulo(size);
    const larg = palavras.map((w) => g.measureText(w).width);
    const esp = g.measureText(' ').width + 4;
    const linhas = [[]];
    let ac = 0;
    palavras.forEach((w, k) => {
      if (ac + larg[k] > area - 40 && linhas[linhas.length - 1].length) { linhas.push([]); ac = 0; }
      linhas[linhas.length - 1].push(k);
      ac += larg[k] + esp;
    });
    const lh = size * 1.42;
    const y0 = 1150 + (2 - linhas.length) * lh * 0.5;
    const p = eo((t - b.t0) / 0.12) * (1 - eo((t - (b.t1 - 0.06)) / 0.08));
    g.save();
    g.globalAlpha = p;
    g.translate(0, (1 - p) * 14);
    g.textBaseline = 'top';
    linhas.forEach((ln, r) => {
      const tw = ln.reduce((a, k) => a + larg[k] + esp, -esp);
      let x = (W - tw) / 2;
      const y = y0 + r * lh;
      ln.forEach((k) => {
        const cur = k === atual;
        if (cur) {
          const pp = back((t - ini[k]) / 0.16, 1.6);
          g.save();
          g.translate(x + larg[k] / 2, y + lh / 2);
          g.scale(0.94 + 0.06 * pp, 0.94 + 0.06 * pp);
          g.translate(-(x + larg[k] / 2), -(y + lh / 2));
          g.shadowColor = P.pillBg === AMBAR ? hexAlpha(AMBAR, 0.45) : 'rgba(0,0,0,0.3)';
          g.shadowBlur = 24;
          U.caixa(g, x - 14, y + 2, larg[k] + 28, lh - 6, 14, P.pillBg);
          g.shadowBlur = 0;
          g.fillStyle = P.pillInk;
          g.font = U.titulo(size);
          g.fillText(palavras[k], x, y + (lh - size) / 2);
          g.restore();
        } else {
          g.fillStyle = P.fg;
          g.globalAlpha = p * (k < atual ? 1 : 0.38);
          g.font = U.titulo(size);
          g.fillText(palavras[k], x, y + (lh - size) / 2);
          g.globalAlpha = p;
        }
        x += larg[k] + esp;
      });
    });
    g.restore();
  }

  /* ---------- componentes ---------- */
  const itensDe = (c, n, pad) => {
    const it = (c.plano.itens || []).filter(Boolean);
    return (it.length >= 2 ? it : pad).slice(0, n);
  };

  const KINDS = {
    /* planilha x quadro de tarefas, com chave que alterna */
    comparar(P, c, lt, b) {
      const [A, B] = c.plano.rotulos?.length >= 2 ? c.plano.rotulos : ['Hoje', 'Com estrutura'];
      const cw = (b.w - 64) / 2;
      const ch = Math.min(b.h, 470);
      const y = b.y + (b.h - ch) / 2 + 20;
      const t1 = eo(pr(lt, 0.0, 0.6));
      const t2 = eo(pr(lt, 0.18, 0.6));
      const on = eio(pr(lt, 1.25, 0.45));
      // chave
      const kx = b.x + b.w / 2 - 70;
      const ky = y - 46;
      g.save();
      g.globalAlpha *= eo(pr(lt, 0.3, 0.4));
      U.caixa(g, kx, ky - 22, 140, 44, 22, on > 0.5 ? P.ca : P.ibg);
      U.circulo(g, kx + 22 + on * 96, ky, 17, on > 0.5 ? P.caInk : P.sub);
      g.restore();
      // cartão A: planilha
      const dimA = 0.5 * on;
      card(P, b.x, y, cw, ch, { a: t1, dy: (1 - t1) * 70, sc: 1 - 0.04 * on, dim: dimA, sweep: pr(lt, 0.15, 0.9) }, () => {
        const x0 = b.x + 26;
        tile(P, 'sheet', x0 + 28, y + 50, 56);
        linhaTexto(P, A, x0 + 70, y + 24, cw - 120, 54, { max: 30, min: 20 });
        const gx = x0;
        const gy = y + 100;
        const rows = 6;
        const cols = 4;
        const cwid = (cw - 52) / cols;
        const rh = (ch - 130) / rows;
        const shake = Math.sin(lt * 2.4) * 3 * (1 - on);
        g.strokeStyle = P.line;
        g.lineWidth = 1.5;
        for (let r2 = 0; r2 <= rows; r2++) { g.beginPath(); g.moveTo(gx, gy + r2 * rh + shake * (r2 % 2 ? 1 : 0)); g.lineTo(gx + cols * cwid, gy + r2 * rh + shake * (r2 % 2 ? 1 : 0)); g.stroke(); }
        for (let c2 = 0; c2 <= cols; c2++) { g.beginPath(); g.moveTo(gx + c2 * cwid, gy); g.lineTo(gx + c2 * cwid, gy + rows * rh); g.stroke(); }
        for (let r2 = 0; r2 < rows; r2++) for (let c2 = 0; c2 < cols; c2++) {
          const f = hash(r2 * 7 + c2 * 3 + 1);
          if (f < 0.25) continue;
          const wbar = (cwid - 22) * (0.3 + 0.6 * hash(r2 * 5 + c2 + 9));
          U.caixa(g, gx + c2 * cwid + 11, gy + r2 * rh + rh / 2 - 5 + (r2 === 0 ? 0 : shake * (r2 % 2 ? 1 : 0)), wbar * eo(pr(lt, 0.2 + r2 * 0.07 + c2 * 0.03, 0.4)), 10, 5, r2 === 0 ? P.sub : P.line);
        }
        // célula esquecida pisca
        const bl = 0.5 + 0.5 * Math.sin(lt * 7);
        const fx = gx + 2 * cwid;
        const fy = gy + 3 * rh;
        U.caixa(g, fx + 3, fy + 3, cwid - 6, rh - 6, 6, hexAlpha(AMBAR, 0.12 + 0.12 * bl), hexAlpha(AMBAR, 0.5 + 0.5 * bl), 3);
        glifo('alert', fx + cwid / 2, fy + rh / 2, 26, AMBAR, 4);
      });
      // cartão B: quadro de tarefas
      const glowB = on;
      card(P, b.x + cw + 64, y, cw, ch, { a: t2, dy: (1 - t2) * 70, sc: 1 + 0.03 * on, glow: glowB * (0.75 + 0.25 * Math.sin(lt * 5)), sweep: pr(lt, 0.4, 0.9), lift: on }, () => {
        const x0 = b.x + cw + 64 + 26;
        tile(P, 'kanban', x0 + 28, y + 50, 56, { on: on > 0.5 });
        linhaTexto(P, B, x0 + 70, y + 24, cw - 120, 54, { max: 30, min: 20 });
        const cols = 3;
        const cwid = (cw - 52 - 24) / cols;
        const top = y + 108;
        for (let k = 0; k < cols; k++) {
          const cx = x0 + k * (cwid + 12);
          U.caixa(g, cx, top, cwid, ch - 136, 14, P.ibg);
          U.caixa(g, cx + 12, top + 14, cwid * 0.5, 9, 4.5, P.sub);
          [0, 1].forEach((j) => {
            if (k === 0 && j === 0) return;
            const ph = (k + j) % 2 === 0 ? 0.8 : 0.6;
            U.caixa(g, cx + 10, top + 44 + j * 78 + (k === 1 ? 0 : 0), cwid - 20, 62, 11, P.track);
            U.caixa(g, cx + 22, top + 60 + j * 78, (cwid - 44) * ph, 8, 4, P.line);
          });
        }
        // cartão que atravessa as colunas
        const u1 = eio(pr(lt, 0.55, 0.7));
        const u2 = eio(pr(lt, 1.55, 0.7));
        const col = u1 + u2;
        const mx = x0 + col * (cwid + 12) + 10;
        const my = top + 44 - Math.sin(Math.PI * clamp(u1)) * 18 - Math.sin(Math.PI * clamp(u2)) * 18 + (col > 1 ? 0 : 0);
        g.save();
        g.shadowColor = 'rgba(0,0,0,0.35)';
        g.shadowBlur = 26;
        g.shadowOffsetY = 12;
        U.caixa(g, mx, my, cwid - 20, 70, 12, P.ca);
        g.restore();
        selo('user', mx + 26, my + 35, 34, hexAlpha(INK, 0.14), P.caInk);
        U.caixa(g, mx + 52, my + 20, (cwid - 90) * 0.8, 8, 4, hexAlpha(INK, 0.5));
        U.caixa(g, mx + 52, my + 40, (cwid - 90) * 0.5, 8, 4, hexAlpha(INK, 0.3));
        if (u2 >= 1) { g.save(); g.translate(mx + cwid - 34, my + 6); const pp = back((lt - 2.25) / 0.35, 2.4); g.scale(clamp(pp, 0, 1.15), clamp(pp, 0, 1.15)); selo('check', 0, 0, 36, P.ink === TINTA ? TINTA : INK, AMBAR); g.restore(); }
      });
    },

    /* notificações que caem, riscadas, e a resposta certa que se destaca */
    riscar(P, c, lt, b) {
      const it = itensDe(c, 3, ['O jeito de hoje', 'O que se repete', 'O que falta']);
      const n = it.length;
      const rh = Math.min(136, (b.h - (n - 1) * 24) / n);
      it.forEach((txt, i) => {
        const ultimo = i === n - 1 && n > 1;
        const t0 = 0.1 + i * 0.4;
        const p = clamp((lt - t0) / 0.55);
        const drop = (1 - back(p, 1.6)) * -150;
        const squash = p > 0.55 && p < 0.85 ? Math.sin(((p - 0.55) / 0.3) * Math.PI) * 0.05 : 0;
        const y = b.y + i * (rh + 24);
        const s = ultimo ? 0 : eo(pr(lt, 0.95 + i * 0.5, 0.45));
        const ck = pr(lt, 1.55, 0.5);
        const shiftX = -s * 40;
        card(P, b.x, y, b.w, rh, { a: eo(p * 1.6), dy: drop, sc: 1 + (ultimo ? 0.03 * eo(ck) : -0.02 * s), r: 28, glow: ultimo ? eo(ck) * (0.8 + 0.2 * Math.sin(lt * 5)) : 0, dim: 0.3 * s, dx: shiftX, sweep: p > 0 ? pr(lt, t0 + 0.2, 0.8) : -1 }, () => {
          const xx = b.x + 28;
          const cy = y + rh / 2;
          g.save();
          g.translate(0, 0);
          if (ultimo) tile(P, 'check', xx + 34, cy, 68, { on: ck > 0.2 });
          else tile(P, i === 0 ? 'bell' : 'x', xx + 34, cy, 68);
          const a0 = g.globalAlpha;
          g.globalAlpha = a0 * (1 - 0.5 * s);
          const f = linhaTexto(P, txt, xx + 90, y + 10, b.w - 260, rh - 20, { max: 34, min: 22 });
          g.globalAlpha = a0;
          if (s > 0) {
            g.font = U.corpo(f.size, 800);
            const wmax = Math.max(...f.lines.map((l) => g.measureText(l).width));
            const sy = cy;
            g.shadowColor = hexAlpha(AMBAR, 0.7);
            g.shadowBlur = 14;
            U.caixa(g, xx + 84, sy - 3, (wmax + 14) * s, 7, 3.5, AMBAR);
            g.shadowBlur = 0;
          }
          // selo à direita
          const sx = b.x + b.w - 100;
          U.caixa(g, sx - 12, cy - 22, 100, 44, 22, ultimo ? (ck > 0.2 ? P.ca : P.ibg) : P.ibg);
          linhaTexto(P, ultimo ? 'certo' : 'nao', sx - 12, cy - 22, 100, 44, { max: 22, min: 16, align: 'left', cor: ultimo && ck > 0.2 ? P.caInk : P.sub });
          g.restore();
        });
        void squash;
      });
    },

    /* painel com gráfico de área, tooltip e foco que acompanha a curva */
    grafico(P, c, lt, b) {
      const [R1, R2] = c.plano.rotulos?.length >= 2 ? [c.plano.rotulos[0], c.plano.rotulos[1]] : ['Sem processo', 'Com processo'];
      const p = eo(pr(lt, 0, 0.55));
      const hh = Math.min(b.h, 500);
      const y = b.y + (b.h - hh) / 2 + 10;
      card(P, b.x, y, b.w, hh, { a: p, dy: (1 - p) * 60, sweep: pr(lt, 0.1, 1.0) }, () => {
        const px = b.x + 64;
        const py = y + 120;
        const pw = b.w - 128;
        const ph = hh - 200;
        // legenda
        U.circulo(g, b.x + 54, y + 50, 9, P.ca);
        U.texto(g, R2.toUpperCase(), b.x + 76, y + 59, { font: U.corpo(21, 800), cor: P.ink, ls: 2 });
        U.circulo(g, b.x + 54 + 330, y + 50, 9, null, P.sub, 3);
        U.texto(g, R1.toUpperCase(), b.x + 76 + 330, y + 59, { font: U.corpo(21, 800), cor: P.sub, ls: 2 });
        // grade
        g.strokeStyle = P.line;
        g.lineWidth = 1.5;
        for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(px, py + (ph * k) / 4); g.lineTo(px + pw, py + (ph * k) / 4); g.stroke(); }
        for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(px + (pw * k) / 8, py + ph); g.lineTo(px + (pw * k) / 8, py + ph + 10); g.stroke(); }
        const sobe = [0.12, 0.2, 0.17, 0.3, 0.4, 0.37, 0.58, 0.8, 0.95];
        const fica = [0.12, 0.19, 0.1, 0.2, 0.12, 0.2, 0.11, 0.18, 0.13];
        const pts = (ys) => ys.map((v, i) => [px + (pw * i) / (ys.length - 1), py + ph - v * ph]);
        const caminho = (ps, upto) => {
          g.beginPath();
          g.moveTo(ps[0][0], ps[0][1]);
          for (let i = 1; i < ps.length; i++) { const mx = (ps[i - 1][0] + ps[i][0]) / 2; g.bezierCurveTo(mx, ps[i - 1][1], mx, ps[i][1], ps[i][0], ps[i][1]); }
          void upto;
        };
        const u = eio(pr(lt, 0.4, 2.3));
        const clipTo = (fn) => { g.save(); g.beginPath(); g.rect(px - 12, py - 30, (pw + 24) * u, ph + 60); g.clip(); fn(); g.restore(); };
        const pF = pts(fica);
        const pS = pts(sobe);
        clipTo(() => { g.strokeStyle = P.sub; g.lineWidth = 5; g.lineCap = 'round'; g.setLineDash([2, 14]); caminho(pF); g.stroke(); g.setLineDash([]); });
        clipTo(() => {
          caminho(pS);
          g.lineTo(pS[pS.length - 1][0], py + ph);
          g.lineTo(pS[0][0], py + ph);
          g.closePath();
          const ag = g.createLinearGradient(0, py, 0, py + ph);
          ag.addColorStop(0, hexAlpha(AMBAR, 0.38));
          ag.addColorStop(1, hexAlpha(AMBAR, 0));
          g.fillStyle = ag;
          g.fill();
          g.shadowColor = hexAlpha(AMBAR, 0.7);
          g.shadowBlur = 18;
          g.strokeStyle = AMBAR;
          g.lineWidth = 9;
          g.lineJoin = 'round';
          g.lineCap = 'round';
          caminho(pS);
          g.stroke();
          g.shadowBlur = 0;
        });
        const k = (sobe.length - 1) * u;
        const i0 = Math.min(sobe.length - 2, Math.floor(k));
        const f = k - i0;
        const hx = px + pw * u;
        const hy = py + ph - (sobe[i0] + (sobe[i0 + 1] - sobe[i0]) * f) * ph;
        g.save();
        g.setLineDash([3, 10]);
        g.strokeStyle = hexAlpha(AMBAR, 0.55);
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx, py + ph); g.stroke();
        g.setLineDash([]);
        g.restore();
        const pulso = 1 + 0.18 * Math.sin(lt * 7);
        U.circulo(g, hx, hy, 30 * pulso, hexAlpha(AMBAR, 0.25));
        U.circulo(g, hx, hy, 15, AMBAR);
        U.circulo(g, hx, hy, 6, INK);
        // tooltip
        if (u > 0.08) {
          const tw = 190;
          const tx = clamp(hx - tw / 2, px - 10, px + pw - tw + 10);
          const ty = hy - 78;
          g.save();
          g.shadowColor = 'rgba(0,0,0,0.3)';
          g.shadowBlur = 22;
          U.caixa(g, tx, ty, tw, 50, 14, P.ca);
          g.restore();
          linhaTexto(P, R2, tx + 8, ty + 4, tw - 16, 42, { max: 22, min: 15, align: 'left', cor: P.caInk });
        }
        U.texto(g, 'ILUSTRAÇÃO', b.x + b.w - 44, y + hh - 26, { font: U.corpo(17, 800), cor: P.sub, align: 'right', ls: 3 });
        anel(hx, hy, 16, 80, pr(lt, 2.7, 0.7), AMBAR, 4);
      });
    },

    /* checklist: linhas com ícone, traço de check desenhado e etiqueta "feito" */
    lista(P, c, lt, b) {
      const it = itensDe(c, 3, ['Primeiro ponto', 'Segundo ponto', 'Terceiro ponto']);
      const n = it.length;
      const rh = Math.min(142, (b.h - (n - 1) * 24) / n);
      it.forEach((txt, i) => {
        const t0 = 0.12 + i * 0.5;
        const p = eo(pr(lt, t0, 0.55));
        const y = b.y + i * (rh + 24);
        const ck = pr(lt, t0 + 0.5, 0.35);
        const feito = ck >= 1;
        card(P, b.x, y, b.w, rh, { a: p, dx: (1 - p) * 120, r: 30, glow: feito ? 0.5 * (1 - eo(pr(lt, t0 + 0.9, 0.5))) : 0, sweep: pr(lt, t0 + 0.1, 0.8) }, () => {
          const cy = y + rh / 2;
          tile(P, ['doc', 'gear', 'chart'][i % 3], b.x + 70, cy, 70, { on: feito });
          linhaTexto(P, txt, b.x + 128, y + 10, b.w - 372, rh - 20, { max: 34, min: 22 });
          const bx = b.x + b.w - 206;
          U.caixa(g, bx - 8, cy - 25, 120, 50, 25, feito ? hexAlpha(AMBAR, 0.22) : P.ibg);
          linhaTexto(P, feito ? 'feito' : 'em curso', bx + 12, cy - 25, 92, 50, { max: 22, min: 15, align: 'left', cor: feito ? (P.id === 'prata' ? TINTA : AMBAR) : P.sub });
          const rx = b.x + b.w - 52;
          U.circulo(g, rx, cy, 26, feito ? P.ca : null, feito ? null : P.sub, 3);
          if (ck > 0) checkDraw(rx, cy + 1, 32, P.caInk, ck, 6);
        });
        if (feito) anel(b.x + b.w - 52, y + rh / 2, 26, 90, pr(lt, t0 + 0.85, 0.6), AMBAR, 4);
      });
    },

    /* barras que enchem com brilho, anel de progresso geral */
    progresso(P, c, lt, b) {
      const it = itensDe(c, 3, ['Etapa um', 'Etapa dois', 'Etapa três']);
      const p = eo(pr(lt, 0, 0.55));
      const hh = Math.min(b.h, 470);
      const y = b.y + (b.h - hh) / 2 + 10;
      card(P, b.x, y, b.w, hh, { a: p, dy: (1 - p) * 60, sweep: pr(lt, 0.1, 1) }, () => {
        const n = it.length;
        const top = y + 36;
        const rh = (hh - 72) / n;
        const total = it.reduce((a, _, i) => a + eio(pr(lt, 0.35 + i * 0.6, 1.0)), 0) / n;
        // anel geral
        const rx = b.x + b.w - 104;
        const ry = y + 96;
        U.circulo(g, rx, ry, 50, null, P.track, 10);
        g.save();
        g.strokeStyle = P.ca; g.lineWidth = 10; g.lineCap = 'round';
        g.shadowColor = hexAlpha(AMBAR, 0.6); g.shadowBlur = 14;
        g.beginPath(); g.arc(rx, ry, 50, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * total); g.stroke();
        g.restore();
        if (total > 0.985) checkDraw(rx, ry + 1, 40, P.ink, pr(lt, 2.4, 0.35), 7);
        it.forEach((txt, i) => {
          const yy = top + i * rh;
          const u = eio(pr(lt, 0.35 + i * 0.6, 1.0));
          const ap = eo(pr(lt, 0.15 + i * 0.12, 0.4));
          g.save();
          g.globalAlpha *= ap;
          tile(P, ['doc', 'bolt', 'chart'][i % 3], b.x + 70, yy + rh * 0.36, 62, { on: u >= 1 });
          linhaTexto(P, txt, b.x + 118, yy + 4, b.w - 340, 56, { max: 30, min: 20 });
          const tw = b.w - 118 - 150;
          const by = yy + rh * 0.36 + 18;
          U.caixa(g, b.x + 118, by, tw, 20, 10, P.track);
          if (u > 0) {
            const fw = Math.max(20, tw * u);
            const gr = g.createLinearGradient(b.x + 118, 0, b.x + 118 + fw, 0);
            gr.addColorStop(0, AMBAR_PROF);
            gr.addColorStop(1, AMBAR_HI);
            U.caixa(g, b.x + 118, by, fw, 20, 10, gr);
            // brilho que corre
            g.save(); U.rr(g, b.x + 118, by, fw, 20, 10); g.clip();
            const sx = b.x + 118 + ((lt * 380 + i * 90) % (fw + 140)) - 70;
            const sg = g.createLinearGradient(sx - 40, 0, sx + 40, 0);
            sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = sg; g.fillRect(sx - 40, by, 80, 20);
            g.restore();
            particula(b.x + 118 + fw, by + 10, 5, AMBAR_PALE);
          }
          if (u >= 1) { const ck = pr(lt, 1.35 + i * 0.6, 0.35); U.circulo(g, b.x + b.w - 52 - (i === 0 ? 0 : 0), by + 10, 0, null); void ck; }
          g.restore();
        });
      });
    },

    /* pipeline: nós de vidro, curvas, partículas com rastro, anéis ao chegar */
    fluxo(P, c, lt, b) {
      const rot = (c.plano.rotulos?.length >= 3 ? c.plano.rotulos : ['Anúncio', 'Página', 'Atendimento', 'CRM']).slice(0, 4);
      const n = rot.length;
      const icones = ['user', 'doc', 'chat', 'chart'];
      const gx = b.w / n;
      const cy0 = b.y + b.h / 2 - 10;
      const pos = rot.map((_, i) => [b.x + gx * i + gx / 2, cy0 + (i % 2 ? 62 : -62)]);
      // trilhas
      for (let i = 0; i < n - 1; i++) {
        const u = eo(pr(lt, 0.45 + i * 0.5, 0.5));
        const a = pos[i];
        const z = pos[i + 1];
        const ctl = [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2 + (i % 2 ? 70 : -70)];
        g.save();
        g.strokeStyle = P.line;
        g.lineWidth = 6;
        g.lineCap = 'round';
        g.setLineDash([2, 16]);
        g.beginPath();
        for (let s = 0; s <= 24 * u; s++) { const q = bez(a, ctl, z, s / 24); if (s === 0) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]); }
        g.stroke();
        g.setLineDash([]);
        g.restore();
        if (u >= 1) {
          for (let k = 0; k < 2; k++) {
            const ph = (lt * 0.8 + i * 0.33 + k * 0.5) % 1;
            const tr = [];
            for (let q = 6; q >= 1; q--) tr.push(bez(a, ctl, z, clamp(ph - q * 0.025)));
            const q = bez(a, ctl, z, ph);
            particula(q[0], q[1], 8, AMBAR, tr);
          }
        }
      }
      pos.forEach(([x, y], i) => {
        const t0 = 0.1 + i * 0.5;
        const pp = back((lt - t0) / 0.55, 1.8);
        const ultimo = i === n - 1;
        const arrive = pr(lt, 0.9 + i * 0.5, 0.7);
        const fl = Math.sin(lt * 1.8 + i) * 5;
        g.save();
        g.translate(x, y + fl);
        const sc = clamp(pp, 0, 1.15);
        g.scale(sc, sc);
        card(P, -76, -76, 152, 152, { r: 44, glow: ultimo ? 0.9 : 0, a: 1 }, null);
        if (ultimo) { g.save(); g.fillStyle = hexAlpha(AMBAR, 0.9); U.rr(g, -70, -70, 140, 140, 40); g.fill(); g.restore(); }
        glifo(ultimo ? 'check' : icones[i % 4], 0, 0, 68, ultimo ? P.caInk : P.ink);
        g.restore();
        if (i > 0) anel(x, y + fl, 78, 120, arrive, AMBAR, 4);
        g.save();
        g.globalAlpha *= clamp(pp);
        const f = U.fit(g, rot[i], { font: (q) => U.corpo(q, 800), maxW: gx - 6, maxH: 70, max: 28, min: 17, lh: 1.1 });
        g.font = U.corpo(f.size, 800); g.fillStyle = P.fg; g.textAlign = 'center'; g.textBaseline = 'top';
        f.lines.forEach((l, k) => g.fillText(l, x, y + 104 + k * f.size * 1.1));
        g.restore();
        g.textAlign = 'left';
      });
    },

    /* rede: hub central, nós de vidro, pacotes indo e vindo */
    rede(P, c, lt, b) {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2 + 10;
      const R = 190;
      const nodes = [0, 1, 2, 3, 4, 5, 6].map((k) => {
        const a = -Math.PI / 2 + (k * Math.PI * 2) / 7 + 0.3;
        const r = k % 2 ? R * 0.74 : R * 1.12;
        return [cx + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r * 0.92];
      });
      g.save();
      g.setLineDash([3, 14]);
      U.circulo(g, cx, cy, R * 0.9, null, P.line, 3);
      U.circulo(g, cx, cy, R * 1.45, null, P.line, 2);
      g.setLineDash([]);
      g.restore();
      const icones = ['user', 'chat', 'doc', 'bell', 'user', 'chart', 'doc'];
      nodes.forEach(([x, y], k) => {
        const u = eo(pr(lt, 0.2 + k * 0.14, 0.45));
        const ctl = [(cx + x) / 2 + (k % 2 ? 30 : -30), (cy + y) / 2 + (k % 2 ? -26 : 26)];
        g.save();
        g.strokeStyle = P.line; g.lineWidth = 4; g.lineCap = 'round';
        g.beginPath();
        for (let s = 0; s <= 20 * u; s++) { const q = bez([cx, cy], ctl, [x, y], s / 20); if (s === 0) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]); }
        g.stroke();
        g.restore();
        const p = back((lt - (0.3 + k * 0.14)) / 0.45, 1.8);
        if (p > 0) {
          const fl = Math.sin(lt * 1.6 + k * 1.3) * 5;
          g.save(); g.translate(x, y + fl); g.scale(clamp(p, 0, 1.15), clamp(p, 0, 1.15));
          card(P, -40, -40, 80, 80, { r: 26, glow: k === 2 ? 0.5 : 0 }, () => glifo(icones[k], 0, 0, 38, k === 2 ? AMBAR : P.ink));
          g.restore();
        }
        if (lt > 1.3 && u >= 1) {
          const dir = k % 2 ? -1 : 1;
          const ph = dir > 0 ? (lt * 0.6 + k * 0.29) % 1 : 1 - ((lt * 0.6 + k * 0.29) % 1);
          const tr = [];
          for (let q = 5; q >= 1; q--) tr.push(bez([cx, cy], ctl, [x, y], clamp(ph - dir * q * 0.03)));
          const q = bez([cx, cy], ctl, [x, y], ph);
          particula(q[0], q[1], 7, AMBAR, tr);
        }
      });
      const pc = back(lt / 0.55, 1.8);
      for (let k = 0; k < 3; k++) anel(cx, cy, 60, 220, ((lt * 0.5 + k / 3) % 1), AMBAR, 3);
      g.save();
      g.translate(cx, cy);
      g.scale(clamp(pc, 0, 1.1), clamp(pc, 0, 1.1));
      g.shadowColor = hexAlpha(AMBAR, 0.7); g.shadowBlur = 50;
      U.circulo(g, 0, 0, 64, AMBAR);
      g.shadowBlur = 0;
      U.circulo(g, 0, 0, 26, INK);
      U.circulo(g, 0, 0, 10, AMBAR);
      g.restore();
    },

    /* conversa estilo mensageiro, com "digitando" e confirmação de leitura */
    chat(P, c, lt, b) {
      const p = eo(pr(lt, 0, 0.5));
      const hh = Math.min(b.h, 520);
      const y = b.y + (b.h - hh) / 2 + 6;
      card(P, b.x, y, b.w, hh, { a: p, dy: (1 - p) * 60, sweep: pr(lt, 0.1, 0.9) }, () => {
        // cabeçalho
        U.caixa(g, b.x, y, b.w, 96, 0, P.ibg);
        selo('user', b.x + 58, y + 48, 56, P.track, P.ink);
        U.circulo(g, b.x + 80, y + 70, 9, AMBAR);
        U.caixa(g, b.x + 100, y + 30, 180, 14, 7, P.ink);
        U.caixa(g, b.x + 100, y + 54, 110, 10, 5, P.sub);
        glifo('send', b.x + b.w - 56, y + 48, 34, P.sub);
        const w = b.w * 0.66;
        const msgs = [
          { x: b.x + 26, y: y + 120, t: 0.3, h: 104, me: false },
          { x: b.x + b.w - w - 26, y: y + 244, t: 1.3, h: 92, me: true },
          { x: b.x + 26, y: y + 356, t: 2.3, h: 104, me: false },
        ];
        msgs.forEach((m, i) => {
          if (lt > m.t - 0.55 && lt < m.t) {
            const ox = m.me ? m.x + m.w : m.x;
            void ox;
            U.caixa(g, m.x, m.y + 18, 150, 62, 31, P.ibg);
            [0, 1, 2].forEach((k) => U.circulo(g, m.x + 40 + k * 35, m.y + 49 - Math.abs(Math.sin(lt * 9 + k * 0.7)) * 9, 8, P.sub));
          }
          const q = back((lt - m.t) / 0.4, 1.7);
          if (q <= 0) return;
          g.save();
          const cxm = m.x + w / 2;
          g.translate(cxm, m.y + m.h);
          g.scale(clamp(q, 0, 1.06), clamp(q, 0, 1.06));
          g.translate(-cxm, -(m.y + m.h));
          g.globalAlpha *= clamp(q * 1.6);
          g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 18; g.shadowOffsetY = 8;
          U.caixa(g, m.x, m.y, w, m.h, 30, m.me ? P.ca : P.track);
          g.shadowBlur = 0; g.shadowOffsetY = 0;
          // rabo
          g.beginPath();
          if (m.me) { g.moveTo(m.x + w - 14, m.y + m.h - 20); g.lineTo(m.x + w + 14, m.y + m.h + 2); g.lineTo(m.x + w - 40, m.y + m.h - 4); }
          else { g.moveTo(m.x + 14, m.y + m.h - 20); g.lineTo(m.x - 14, m.y + m.h + 2); g.lineTo(m.x + 40, m.y + m.h - 4); }
          g.fillStyle = m.me ? P.ca : P.track; g.fill();
          const cor = m.me ? hexAlpha(INK, 0.62) : P.sub;
          const wr = (w - 70);
          U.caixa(g, m.x + 36, m.y + 28, wr * 0.92 * eo(pr(lt, m.t + 0.1, 0.5)), 14, 7, cor);
          U.caixa(g, m.x + 36, m.y + 58, wr * (m.me ? 0.5 : 0.66) * eo(pr(lt, m.t + 0.3, 0.5)), 14, 7, cor);
          if (m.me) { glifo('check', m.x + w - 56, m.y + m.h - 24, 22, INK, 4); glifo('check', m.x + w - 44, m.y + m.h - 24, 22, INK, 4); }
          g.restore();
        });
      });
    },

    /* funil de vidro, partículas descendo, vazamentos e conversão no fim */
    funil(P, c, lt, b) {
      const rot = (c.plano.rotulos?.length >= 3 ? c.plano.rotulos : ['Contato', 'Conversa', 'Proposta', 'Venda']).slice(0, 4);
      const cx = b.x + b.w / 2 + 60;
      const top = b.y + 20;
      const hB = 92;
      const gap = 14;
      const ws = [1, 0.74, 0.5, 0.3, 0.17].map((k) => k * (b.w - 200));
      for (let k = 0; k < 4; k++) {
        const yy = top + 20 + k * (hB + gap);
        const p = eo(pr(lt, 0.05 + k * 0.13, 0.45));
        g.save();
        g.globalAlpha *= p;
        g.translate(0, (1 - p) * -40);
        const last = k === 3;
        g.shadowColor = P.shadow; g.shadowBlur = 30; g.shadowOffsetY = 14;
        g.beginPath(); g.moveTo(cx - ws[k] / 2, yy); g.lineTo(cx + ws[k] / 2, yy); g.lineTo(cx + ws[k + 1] / 2 - 8, yy + hB); g.lineTo(cx - ws[k + 1] / 2 + 8, yy + hB); g.closePath();
        const gr = g.createLinearGradient(0, yy, 0, yy + hB);
        gr.addColorStop(0, last ? AMBAR_HI : P.s0); gr.addColorStop(1, last ? AMBAR_PROF : P.s1);
        g.fillStyle = gr; g.fill();
        g.shadowBlur = 0; g.shadowOffsetY = 0;
        g.lineWidth = 2; g.strokeStyle = last ? hexAlpha('#FFFFFF', 0.4) : P.rim; g.stroke();
        g.restore();
        // rótulo à esquerda com linha guia
        g.save();
        g.globalAlpha *= p;
        const lx = b.x;
        U.circulo(g, lx + 8, yy + hB / 2, 7, last ? P.ca : P.sub);
        g.strokeStyle = P.line; g.lineWidth = 2; g.setLineDash([2, 8]);
        g.beginPath(); g.moveTo(lx + 22, yy + hB / 2); g.lineTo(cx - ws[k] / 2 + (ws[k] - ws[k + 1]) / 4 - 10, yy + hB / 2); g.stroke(); g.setLineDash([]);
        U.texto(g, String(rot[k] || '').toUpperCase(), lx + 22, yy + hB / 2 - 14, { font: U.corpo(22, 800), cor: P.fg, ls: 2 });
        g.restore();
      }
      const yb = top + 20 + 4 * (hB + gap) - gap;
      for (let i = 0; i < 18; i++) {
        const u = pr(lt, 0.5 + i * 0.09, 1.9);
        if (u <= 0) continue;
        const h = hash(i + 3);
        const leak = h < 0.5;
        const dropU = leak ? 0.25 + 0.5 * hash(i + 9) : 9;
        const x0 = cx + (hash(i + 21) - 0.5) * 0.55 * ws[0] * (1 - Math.min(u, 1) * 0.85);
        const yy = top + 6 + Math.min(u, 1) * (yb - top);
        const out = u > dropU ? (u - dropU) * 420 * (h < 0.25 ? -1 : 1) : 0;
        const a = u > dropU ? clamp(1 - (u - dropU) * 2.2) : 1;
        if (a <= 0) continue;
        g.save();
        g.globalAlpha *= a;
        if (leak) U.circulo(g, x0 + out, yy + (u > dropU ? (u - dropU) * 180 : 0), 9, P.sub);
        else particula(x0, yy, 9, AMBAR);
        g.restore();
      }
      const pc = back((lt - 2.3) / 0.45, 2);
      if (pc > 0) { g.save(); g.translate(cx, yb + 40); g.scale(clamp(pc, 0, 1.15), clamp(pc, 0, 1.15)); g.shadowColor = hexAlpha(AMBAR, 0.7); g.shadowBlur = 40; selo('check', 0, 0, 76, AMBAR, TINTA); g.restore(); anel(cx, yb + 40, 30, 130, pr(lt, 2.4, 0.7), AMBAR, 4); }
    },

    /* formulário com texto digitado, cursor em curva, clique e sucesso */
    botao(P, c, lt, b) {
      const rot = c.botao || 'Link na bio';
      const p = eo(pr(lt, 0, 0.5));
      const fh = 270;
      card(P, b.x, b.y, b.w, fh, { a: p, dy: (1 - p) * 60, sweep: pr(lt, 0.1, 0.9) }, () => {
        const campos = [['Nome', 'Seu nome', 0.7], ['WhatsApp', 'Seu contato', 1.45]];
        campos.forEach(([lab, ph, t0], i) => {
          const yy = b.y + 34 + i * 112;
          U.texto(g, lab.toUpperCase(), b.x + 44, yy + 20, { font: U.corpo(17, 800), cor: P.sub, ls: 3 });
          const focus = lt > t0 && lt < t0 + 0.9;
          U.caixa(g, b.x + 44, yy + 32, b.w - 88, 62, 16, P.ibg, focus ? P.ca : P.line, focus ? 3 : 1.5);
          const txt = tp(i === 0 ? 'Maria Souza' : '27 9 0000 0000', lt, t0, 17);
          if (txt) { g.font = U.corpo(30, 700); g.fillStyle = P.ink; g.textBaseline = 'middle'; g.fillText(txt, b.x + 66, yy + 64); }
          else { g.font = U.corpo(28, 600); g.fillStyle = P.sub; g.textBaseline = 'middle'; g.globalAlpha *= 0.7; g.fillText(ph, b.x + 66, yy + 64); g.globalAlpha /= 0.7; }
          if (focus && Math.floor(lt * 3) % 2 === 0) { const wtxt = (g.font = U.corpo(30, 700), g.measureText(txt).width); U.caixa(g, b.x + 68 + wtxt, yy + 46, 3, 36, 1.5, P.ink); }
        });
      });
      const bw = Math.min(b.w, 640);
      const by = b.y + fh + 44;
      const ap = back((lt - 0.5) / 0.55, 1.7);
      const clique = pr(lt, 2.35, 0.7);
      const press = clique > 0 && clique < 0.22 ? 0.95 : 1;
      const feito = lt > 2.75;
      if (ap > 0) {
        g.save();
        g.translate(b.x + bw / 2, by + 62);
        const sc = clamp(ap, 0, 1.08) * press * (feito ? 1.02 : 1);
        g.scale(sc, sc);
        g.translate(-(b.x + bw / 2), -(by + 62));
        g.shadowColor = hexAlpha(AMBAR, feito ? 0.7 : 0.35); g.shadowBlur = feito ? 50 : 30; g.shadowOffsetY = 12;
        const gr = g.createLinearGradient(0, by, 0, by + 124);
        gr.addColorStop(0, AMBAR_HI); gr.addColorStop(1, AMBAR_PROF);
        U.caixa(g, b.x, by, bw, 124, 24, P.id === 'ambar' ? ESC : gr);
        g.shadowBlur = 0; g.shadowOffsetY = 0;
        g.save(); U.rr(g, b.x, by, bw, 124, 24); g.clip();
        const sx = b.x + ((lt * 520) % (bw + 300)) - 150;
        const sg = g.createLinearGradient(sx - 60, by, sx + 60, by + 124);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.35)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = sg; g.fillRect(b.x, by, bw, 124);
        g.restore();
        const tinta = P.id === 'ambar' ? AMBAR : INK;
        g.fillStyle = tinta; g.font = U.titulo(46); g.textBaseline = 'middle';
        g.fillText(feito ? 'Enviado' : rot, b.x + 52, by + 64);
        if (feito) checkDraw(b.x + bw - 80, by + 64, 54, tinta, pr(lt, 2.75, 0.35), 8);
        else U.seta(g, b.x + bw - 112, by + 62, b.x + bw - 54, by + 62, tinta, 8, 24);
        g.restore();
        anel(b.x + bw * 0.62, by + 70, 20, 150, pr(lt, 2.75, 0.8), AMBAR, 5);
      }
      const u = eio(pr(lt, 1.7, 0.8));
      const p0 = [b.x + b.w - 40, b.y + 130];
      const p1 = [b.x + bw * 0.9, by - 30];
      const p2 = [b.x + bw * 0.62, by + 76];
      const q = bez(p0, p1, p2, u);
      if (lt > 1.6) cursor(q[0], q[1], clique);
    },

    fallback(P, c, lt, b) {
      const p = back(lt / 0.7, 1.3);
      const hh = Math.min(b.h, 520);
      const y = b.y + (b.h - hh) / 2;
      card(P, b.x, y, b.w, hh, { a: clamp(p * 1.4), dy: (1 - clamp(p)) * 60, sweep: pr(lt, 0.15, 0.9) }, () => {
        g.save();
        g.translate(b.x + b.w / 2, y + hh / 2 + Math.sin(lt * 1.6) * 6);
        const s = Math.min((b.w - 40) / 912, (hh - 20) / 540);
        g.scale(s, s);
        g.translate(-456, -270);
        U.desenharArte(g, TM[P.id], c.plano.arte || 'janela', { x: 0, y: 0, w: 912, h: 540 });
        g.restore();
      });
      const u = eio(pr(lt, 1.2, 0.9));
      if (lt > 1.2) cursor(b.x + b.w * 0.75 - u * 110, y + hh * 0.75 - u * 90, pr(lt, 2.2, 0.7));
    },
  };
  KINDS.janela = KINDS.fallback;
  KINDS.app = KINDS.fallback;
  KINDS.alvo = KINDS.fallback;

  /* ---------- cena inteira num canvas fora de tela ---------- */
  function desenhaCena(ctx, i, t) {
    g = ctx;
    const c = C.cenas[i];
    const P = PAL[c.plano.tema] || PAL.veludo;
    const lt = Math.max(0, t - c.t0);
    const d = c.t1 - c.t0;
    const camU = clamp(lt / d);
    const cam = { x: Math.sin(i * 1.7) * 26 * (camU - 0.5) * 2, y: -10 * camU, z: 1 + 0.055 * camU };
    g.save();
    g.clearRect(0, 0, W, H);
    palco(P, t, cam);
    g.save();
    // câmera 2.5D: empurra levemente e desliza
    g.translate(W / 2, 820);
    g.scale(cam.z, cam.z);
    g.translate(-W / 2 + cam.x, -820 + cam.y);
    cabecalho(P, i, c, t, lt);
    const th = titulo(P, c, lt, 290);
    const sy = Math.max(560, 290 + th + 90);
    const bh = Math.min(540, 1125 - sy);
    (KINDS[c.plano.motion] || KINDS.fallback)(P, c, lt, { x: M, y: sy, w: area, h: bh });
    g.restore();
    g.restore();
    return P;
  }

  function render(t) {
    if (!C) return;
    const i = cenaEm(t);
    const c = C.cenas[i];
    const lt = Math.max(0, t - c.t0);
    const IN = 0.42;
    g = mg;
    mg.setTransform(1, 0, 0, 1, 0, 0);
    mg.globalAlpha = 1;
    mg.filter = 'none';
    mg.clearRect(0, 0, W, H);
    const P = desenhaCena(offA.getContext('2d'), i, t);
    mg.fillStyle = P.bg;
    mg.fillRect(0, 0, W, H);
    if (i > 0 && lt < IN) {
      // cena anterior congelada no último quadro, se afastando com desfoque
      const u = lt / IN;
      desenhaCena(offB.getContext('2d'), i - 1, C.cenas[i - 1].t1 - 0.02);
      mg.save();
      const so = 1 + 0.16 * eo(u);
      mg.translate(W / 2, H / 2);
      mg.scale(so, so);
      mg.translate(-W / 2, -H / 2);
      mg.globalAlpha = 1 - eo(u * 1.2);
      mg.filter = `blur(${(10 * eo(u)).toFixed(1)}px)`;
      mg.drawImage(offB, 0, 0);
      mg.restore();
      mg.save();
      const si = 0.93 + 0.07 * eo(u);
      mg.translate(W / 2, H / 2);
      mg.scale(si, si);
      mg.translate(-W / 2, -H / 2);
      mg.globalAlpha = eo(u * 1.5);
      mg.filter = `blur(${(8 * (1 - eo(u))).toFixed(1)}px)`;
      mg.drawImage(offA, 0, 0);
      mg.restore();
      // flash de luz no corte
      mg.save();
      mg.globalAlpha = 0.28 * Math.sin(Math.PI * u);
      const fg = mg.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, 900);
      fg.addColorStop(0, '#FFFFFF');
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      mg.fillStyle = fg;
      mg.fillRect(0, 0, W, H);
      mg.restore();
    } else {
      mg.drawImage(offA, 0, 0);
    }
    g = mg;
    legenda(P, t);
  }

  /** Modo prévia (só na tela do estúdio): toca em laço e obedece a mensagens do painel. */
  function previa() {
    let tocando = true;
    let t0 = performance.now();
    let base = 0;
    const agora = () => (tocando ? (performance.now() - t0) / 1000 + base : base) % C.dur;
    addEventListener('message', (e) => {
      const m = e.data || {};
      if (m.tipo === 'cena' && C.cenas[m.i]) { base = C.cenas[m.i].t0 + 0.35; t0 = performance.now(); }
      if (m.tipo === 'pausa') { base = agora(); tocando = false; }
      if (m.tipo === 'tocar') { t0 = performance.now(); tocando = true; }
    });
    const quadro = () => {
      const t = agora();
      render(t);
      parent.postMessage({ tipo: 'tempo', t, cena: cenaEm(t), tocando }, '*');
      requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  }

  window.render = render;
  window.TEXTS = (t) => {
    if (!C) return [];
    const i = cenaEm(t);
    return [{ id: `tela-${i}`, text: C.cenas[i].tela, x0: M, y0: 290, x1: W - M, y1: 640 }];
  };
  window.EV = [];

  (async () => {
    const q = new URLSearchParams(location.search);
    C = await (await fetch(q.get('src') || 'content.json')).json();
    Studio.config(C.marca || {}, {});
    await Studio.loadAssets();
    U = Studio.util;
    TM = Studio.TEMAS;
    montarPal(C.marca?.visual);
    window.DUR = C.dur;
    window.EV = C.eventos || [];
    window.READY = true;
    if (q.get('auto')) previa();
  })().catch((e) => {
    console.error(e);
    throw e;
  });
})();
