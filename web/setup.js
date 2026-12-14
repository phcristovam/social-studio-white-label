/* Assistente de instalação (white label): empresa, logo, identidade visual, categoria e serviços.
   Roda na primeira abertura e pode ser reaberto em "Marca e pilares". JavaScript puro, sem build. */
(function () {
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'value') e.value = v;
      else if (k === 'checked') e.checked = !!v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  };
  const HEX = /^#[0-9a-f]{6}$/i;
  const api = async (url, opts = {}) => {
    const r = await fetch(url, { headers: { 'content-type': 'application/json' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error((d.erros && d.erros.join(' ')) || d.erro || `Erro ${r.status}`), { dados: d });
    return d;
  };

  const PASSOS = ['Sua empresa', 'Logo', 'Identidade visual', 'Categoria e serviços', 'Revisar e criar'];
  const PESOS_PREVIA = '400;700';

  function abrir({ onFeito } = {}) {
    return api('/api/setup').then((cfg) => montar(cfg, onFeito));
  }

  function montar(cfg, onFeito) {
    const edit = !!cfg.marca;
    const m = cfg.marca || {};
    const E = {
      nome: m.nome || '', nomeCurto: m.nomeCurto && m.nomeCurto !== m.nome ? m.nomeCurto : '', responsavel: m.responsavel || '', site: m.site || '', whatsapp: m.whatsapp || '', handle: m.handle || '',
      descricao: m.descricaoInformada || '', bordao: m.bordao || '', ofertaEntrada: m.ofertaEntrada || 'Orçamento sem compromisso',
      categoria: m.categoria || '', publico: m.publico || '', servicos: [...(m.servicos || [])], naoFazemos: (m.naoFazemos || []).join('\n'),
      cores: { escuro: m.visual?.paleta?.veludo || cfg.paletas[0].escuro, claro: m.visual?.paleta?.prata || cfg.paletas[0].claro, destaque: m.visual?.paleta?.ambar || cfg.paletas[0].destaque },
      fonte: m.fonteId || 'archivo-manrope', logo: '', logoOriginal: null, logoModo: m.visual?.logo?.mono ? 'mono' : 'original', manterLogo: !!m.visual?.logo?.escuro, semFundoBranco: true, usarIA: !!cfg.ia,
    };
    let passo = 0;
    const raiz = h('div', { id: 'setup', class: 'setup', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Assistente de instalação' });
    document.body.append(raiz);
    document.body.classList.add('setup-aberto');
    const erros = h('div', { class: 'setup-erros', role: 'alert', hidden: true });

    /* ---------- campos ---------- */
    const campo = (rot, el, dica) => h('label', { class: 'sf' }, h('span', { text: rot }), el, dica ? h('small', { class: 'muted', text: dica }) : null);
    const entrada = (chave, ph = '', tipo = 'text', alvo = E) => h('input', { type: tipo, placeholder: ph, value: alvo[chave], oninput: (e) => { alvo[chave] = e.target.value; previa(); } });

    /* ---------- logo: arquivo -> PNG limpo ---------- */
    async function lerLogo(file) {
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Não consegui abrir essa imagem. Use PNG, JPG, WEBP ou SVG.')); i.src = url; });
        const w0 = img.naturalWidth || 512;
        const h0 = img.naturalHeight || 512;
        const k = Math.min(1, 480 / Math.max(w0, h0)) * (img.naturalWidth ? 1 : 1);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w0 * k));
        c.height = Math.max(1, Math.round(h0 * k));
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, c.width, c.height);
        return c;
      } finally { URL.revokeObjectURL(url); }
    }
    function temFundoBranco(c) {
      const g = c.getContext('2d');
      const px = (x, y) => g.getImageData(x, y, 1, 1).data;
      return [[0, 0], [c.width - 1, 0], [0, c.height - 1], [c.width - 1, c.height - 1]].every(([x, y]) => { const d = px(x, y); return d[3] > 240 && d[0] > 235 && d[1] > 235 && d[2] > 235; });
    }
    function tiraFundoBranco(c) {
      const o = document.createElement('canvas');
      o.width = c.width; o.height = c.height;
      const g = o.getContext('2d', { willReadFrequently: true });
      g.drawImage(c, 0, 0);
      const d = g.getImageData(0, 0, o.width, o.height);
      for (let i = 0; i < d.data.length; i += 4) {
        const m = Math.min(d.data[i], d.data[i + 1], d.data[i + 2]);
        if (m >= 245) d.data[i + 3] = 0;
        else if (m > 205) d.data[i + 3] = Math.round(d.data[i + 3] * (245 - m) / 40);
      }
      g.putImageData(d, 0, 0);
      return o;
    }
    function recortaVazio(c) {
      const g = c.getContext('2d');
      const { data, width: w, height: hh } = g.getImageData(0, 0, c.width, c.height);
      let x0 = w, y0 = hh, x1 = 0, y1 = 0;
      for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 <= x0 || y1 <= y0) return c;
      const o = document.createElement('canvas');
      o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
      o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
      return o;
    }
    function atualizaLogo() {
      if (!E.logoOriginal) { E.logo = ''; return; }
      let c = E.logoOriginal.branco && E.semFundoBranco ? tiraFundoBranco(E.logoOriginal.canvas) : E.logoOriginal.canvas;
      c = recortaVazio(c);
      E.logo = c.toDataURL('image/png');
      E.manterLogo = false;
    }

    /* ---------- prévia ao vivo (slides desenhados com o mesmo motor da exportação) ---------- */
    let canvasA = null;
    let canvasB = null;
    let previaTimer = null;
    const fontesPrevia = new Set();
    async function garanteFontePrevia(fam) {
      if (!fam || ['Archivo', 'Manrope'].includes(fam) || fontesPrevia.has(fam)) return;
      fontesPrevia.add(fam);
      const l = h('link', { rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fam).replace(/%20/g, '+')}:wght@${PESOS_PREVIA}&display=swap` });
      document.head.append(l);
      try { await Promise.race([document.fonts.load(`700 40px "${fam}"`), new Promise((r) => setTimeout(r, 2500))]); } catch { /* sem internet: segue com a fonte padrão */ }
    }
    function visualAtual() {
      const par = cfg.fontes.find((f) => f.id === E.fonte) || cfg.fontes[0];
      const emb = { Archivo: { arquivo: 'assets/fonts/archivo.woff2', peso: '500 900', stretch: '100% 120%' }, Manrope: { arquivo: 'assets/fonts/manrope.woff2', peso: '200 800' } };
      const f = (fam) => ({ familia: fam, arquivo: emb[fam]?.arquivo || '', peso: emb[fam]?.peso || '400 700', ...(emb[fam]?.stretch ? { stretch: emb[fam].stretch } : {}) });
      return { paleta: { veludo: E.cores.escuro, prata: E.cores.claro, ambar: E.cores.destaque }, fontes: { titulo: f(par.titulo), texto: f(par.texto) } };
    }
    function previa() {
      clearTimeout(previaTimer);
      previaTimer = setTimeout(desenharPrevia, 120);
    }
    async function desenharPrevia() {
      if (!canvasA || !HEX.test(E.cores.escuro) || !HEX.test(E.cores.claro) || !HEX.test(E.cores.destaque)) return;
      const par = cfg.fontes.find((f) => f.id === E.fonte) || cfg.fontes[0];
      await Promise.all([garanteFontePrevia(par.titulo), garanteFontePrevia(par.texto)]);
      const visual = visualAtual();
      Studio.config({ nome: E.nome || 'Sua empresa', nomeCurto: E.nomeCurto || E.nome || 'Sua empresa', visual: { ...visual, logo: E.logo ? { escuro: E.logo, claro: E.logo, mono: E.logoModo === 'mono' } : (E.manterLogo ? m.visual?.logo : null) } }, {});
      try { await Studio.loadAssets(); } catch { /* segue com o que carregou */ }
      const sl = { tipo: 'capa', titulo: 'Seu título aparece assim, com destaque na ponta', texto: E.nome || 'Sua empresa', destaque: 'com destaque na ponta' };
      const sl2 = { tipo: 'texto', titulo: 'Um ponto importante, explicado simples', texto: 'Texto de exemplo para ver a leitura, o contraste e o ritmo dos slides da sua marca.' };
      Studio.drawSlide(canvasA, sl, 0, 7, { objetivo: 'educar', dominante: 'veludo' });
      Studio.drawSlide(canvasB, sl2, 2, 7, { objetivo: 'educar', dominante: 'prata' });
    }

    /* ---------- passos ---------- */
    const corpo = h('div', { class: 'setup-corpo' });
    const lateral = h('aside', { class: 'setup-previa' }, h('h3', { text: 'Como vai ficar' }), h('p', { class: 'muted small', text: 'Esses slides já usam o que você escolhe. A fonte final é baixada ao concluir.' }));
    canvasA = h('canvas', { width: 1080, height: 1350, 'aria-label': 'Prévia do slide de capa' });
    canvasB = h('canvas', { width: 1080, height: 1350, 'aria-label': 'Prévia de um slide de texto' });
    lateral.append(h('div', { class: 'previa-par' }, canvasA, canvasB));

    function p1() {
      return h('div', { class: 'passo' },
        h('h2', { text: edit ? 'Dados da empresa' : 'Vamos montar o seu estúdio' }),
        h('p', { class: 'lead', text: 'Responda com calma. Dá para mudar tudo depois em "Marca e pilares".' }),
        h('div', { class: 'grid2' },
          campo('Nome da empresa *', entrada('nome', 'Ex.: Clínica Sorriso Bela')),
          campo('Como o público chama a empresa?', entrada('nomeCurto', 'Opcional, ex.: Sorriso Bela'), 'Usado em frases como "siga a Sorriso Bela".'),
          campo('Seu nome (quem aprova os posts)', entrada('responsavel', 'Ex.: Maria Souza')),
          campo('Site', entrada('site', 'ex.: minhaempresa.com.br')),
          campo('WhatsApp', entrada('whatsapp', '(11) 99999-9999')),
          campo('@ do Instagram', entrada('handle', '@minhaempresa'), 'Se deixar em branco, os posts dizem "link na bio".'),
        ),
        campo('Em uma frase, o que a empresa faz?', h('textarea', { rows: 2, oninput: (e) => (E.descricao = e.target.value), placeholder: 'Opcional. Se vazio, o estúdio monta a frase com a categoria e os serviços.', value: E.descricao })),
        campo('Slogan ou frase da marca', entrada('bordao', 'Opcional, ex.: Cuidar de você é o nosso jeito.'), 'Aparece no máximo uma vez por post.'),
      );
    }

    function p2() {
      const mostra = h('div', { class: 'logo-previa' });
      const arq = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml', onchange: async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          const c = await lerLogo(f);
          E.logoOriginal = { canvas: c, branco: temFundoBranco(c) };
          E.semFundoBranco = E.logoOriginal.branco;
          atualizaLogo();
          erros.hidden = true;
          render();
        } catch (er) { mostraErro([er.message]); }
      } });
      const tem = !!E.logo || (E.manterLogo && m.visual?.logo?.escuro);
      const src = E.logo || (E.manterLogo ? m.visual?.logo?.escuro : '');
      const q = (bg, fg) => h('div', { class: 'lp', style: `background:${bg}` }, src ? h('img', { src, alt: 'Logo', style: E.logoModo === 'mono' ? `filter:brightness(0) invert(${fg === '#fff' ? 1 : 0})` : '' }) : h('span', { text: 'sem logo', style: `color:${fg}` }));
      mostra.append(q(E.cores.escuro, '#fff'), q(E.cores.claro, '#000'));
      return h('div', { class: 'passo' },
        h('h2', { text: 'Logo da empresa' }),
        h('p', { class: 'lead', text: 'Envie o logo em PNG, JPG, WEBP ou SVG. De preferência com fundo transparente. Sem logo, o estúdio usa as iniciais da empresa.' }),
        campo('Arquivo do logo', arq),
        tem ? mostra : null,
        E.logoOriginal?.branco ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: E.semFundoBranco, onchange: (e) => { E.semFundoBranco = e.target.checked; atualizaLogo(); render(); } }), 'Remover o fundo branco do logo') : null,
        tem ? h('div', { class: 'radios' },
          h('label', { class: 'check' }, h('input', { type: 'radio', name: 'lm', checked: E.logoModo === 'original', onchange: () => { E.logoModo = 'original'; render(); } }), 'Usar o logo com as cores originais'),
          h('label', { class: 'check' }, h('input', { type: 'radio', name: 'lm', checked: E.logoModo === 'mono', onchange: () => { E.logoModo = 'mono'; render(); } }), 'Pintar o logo com a cor do texto de cada slide (logo de uma cor só)'),
        ) : null,
        tem ? h('button', { type: 'button', class: 'btn btn-ghost btn-small', text: 'Remover logo', onclick: () => { E.logo = ''; E.logoOriginal = null; E.manterLogo = false; if (m.visual) m.visual = { ...m.visual, logo: null }; render(); } }) : null,
      );
    }

    function corInput(chave, rot) {
      const t = h('input', { type: 'text', value: E.cores[chave], maxlength: 7, class: 'hex' });
      const c = h('input', { type: 'color', value: HEX.test(E.cores[chave]) ? E.cores[chave] : '#000000', 'aria-label': rot });
      c.addEventListener('input', () => { E.cores[chave] = c.value.toUpperCase(); t.value = E.cores[chave]; previa(); });
      t.addEventListener('input', () => { E.cores[chave] = t.value.trim(); if (HEX.test(E.cores[chave])) c.value = E.cores[chave]; previa(); });
      return h('div', { class: 'cor-campo' }, h('span', { text: rot }), h('div', { class: 'cor-linha' }, c, t));
    }
    function p3() {
      const sw = h('div', { class: 'paletas' }, cfg.paletas.map((p) => h('button', { type: 'button', class: `paleta ${p.escuro === E.cores.escuro && p.claro === E.cores.claro && p.destaque === E.cores.destaque ? 'on' : ''}`, title: p.nome, onclick: () => { E.cores = { escuro: p.escuro, claro: p.claro, destaque: p.destaque }; render(); } },
        h('i', { style: `background:${p.escuro}` }), h('i', { style: `background:${p.claro}` }), h('i', { style: `background:${p.destaque}` }), h('span', { text: p.nome }))));
      const fonte = h('select', { onchange: (e) => { E.fonte = e.target.value; previa(); } }, cfg.fontes.map((f) => h('option', { value: f.id, text: f.nome, selected: f.id === E.fonte })));
      return h('div', { class: 'passo' },
        h('h2', { text: 'Identidade visual' }),
        h('p', { class: 'lead', text: 'Escolha uma paleta pronta ou use as cores da sua marca. A regra é 60% cor escura, 30% cor clara e 10% destaque.' }),
        sw,
        h('div', { class: 'cores3' }, corInput('escuro', 'Cor escura (fundo)'), corInput('claro', 'Cor clara (fundo e texto)'), corInput('destaque', 'Cor de destaque')),
        campo('Fontes', fonte, 'As fontes são baixadas do Google Fonts ao concluir. Sem internet, o estúdio usa Archivo e Manrope.'),
      );
    }

    function p4() {
      const cat = cfg.categorias.find((c) => c.id === E.categoria);
      const lista = h('div', { class: 'chips-serv' });
      const pinta = () => {
        lista.replaceChildren(...E.servicos.map((s, i) => h('span', { class: 'chip-serv' }, s, h('button', { type: 'button', 'aria-label': `Remover ${s}`, text: '×', onclick: () => { E.servicos.splice(i, 1); pinta(); sug(); } }))));
      };
      const sugBox = h('div', { class: 'sugestoes' });
      const sug = () => {
        sugBox.replaceChildren(...(cat?.servicosSugeridos || []).filter((s) => !E.servicos.includes(s)).map((s) => h('button', { type: 'button', class: 'chip', text: `+ ${s}`, onclick: () => { if (E.servicos.length < 8) { E.servicos.push(s); pinta(); sug(); } } })));
      };
      const novo = h('input', { type: 'text', placeholder: 'Digite um serviço e aperte Enter', onkeydown: (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const v = novo.value.trim();
        if (v.length >= 2 && E.servicos.length < 8 && !E.servicos.includes(v)) { E.servicos.push(v); novo.value = ''; pinta(); sug(); }
      } });
      const sel = h('select', { onchange: (e) => {
        const antes = cfg.categorias.find((c) => c.id === E.categoria);
        E.categoria = e.target.value;
        const c = cfg.categorias.find((x) => x.id === E.categoria);
        if (!E.publico || (antes && E.publico === antes.publico)) E.publico = c?.publico || '';
        render();
      } }, h('option', { value: '', text: 'Escolha a categoria...' }), cfg.categorias.map((c) => h('option', { value: c.id, text: c.nome, selected: c.id === E.categoria })));
      pinta(); sug();
      return h('div', { class: 'passo' },
        h('h2', { text: 'Categoria e serviços' }),
        h('p', { class: 'lead', text: 'Cada serviço vira um pilar de conteúdo. Até 8 serviços, e o estúdio ainda cria os pilares "Como trabalhamos" e "Dúvidas de quem vai contratar".' }),
        campo('Categoria do negócio *', sel),
        cat?.aviso ? h('p', { class: 'aviso-reg', text: cat.aviso }) : null,
        h('div', { class: 'sf' }, h('span', { text: 'Serviços ou produtos que a empresa oferece *' }), lista, novo, sugBox),
        campo('Quem é o cliente ideal?', h('textarea', { rows: 2, oninput: (e) => (E.publico = e.target.value), value: E.publico })),
        h('div', { class: 'grid2' },
          campo('Oferta de entrada', entrada('ofertaEntrada', 'Ex.: Avaliação gratuita'), 'Vira o botão dos posts de captação de contatos.'),
          campo('O que a empresa NÃO oferece (um por linha)', h('textarea', { rows: 2, oninput: (e) => (E.naoFazemos = e.target.value), value: E.naoFazemos, placeholder: 'Opcional' }), 'O revisor avisa se algum post oferecer isso.'),
        ),
      );
    }

    function p5() {
      const cat = cfg.categorias.find((c) => c.id === E.categoria);
      const li = (a, b) => h('li', {}, h('b', { text: `${a}: ` }), b || '(em branco)');
      return h('div', { class: 'passo' },
        h('h2', { text: 'Tudo certo? Revise e crie' }),
        h('ul', { class: 'resumo' },
          li('Empresa', E.nome), li('Categoria', cat?.nome), li('Serviços', E.servicos.join(', ')), li('Cores', `${E.cores.escuro}, ${E.cores.claro}, ${E.cores.destaque}`), li('Logo', E.logo || E.manterLogo ? 'enviado' : 'sem logo (iniciais)'), li('Contato', [E.site, E.whatsapp, E.handle && `@${E.handle.replace(/^@/, '')}`].filter(Boolean).join(' | ')),
        ),
        cfg.ia ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: E.usarIA, onchange: (e) => (E.usarIA = e.target.checked) }), `Usar a IA (${cfg.ia}) para escrever os pilares de conteúdo (leva alguns segundos a mais)`) : h('p', { class: 'muted small', text: 'Sem IA conectada, os pilares saem de modelos prontos da categoria. Quando ligar uma IA, refaça este passo para ela reescrever tudo.' }),
        edit ? h('p', { class: 'aviso-reg', text: 'Ao concluir, os pilares são refeitos. Posts já criados continuam na biblioteca.' }) : null,
      );
    }

    /* ---------- navegação ---------- */
    function valida() {
      const e = [];
      if (passo === 0 && E.nome.trim().length < 2) e.push('Informe o nome da empresa.');
      if (passo === 2) for (const [k, rot] of [['escuro', 'escura'], ['claro', 'clara'], ['destaque', 'de destaque']]) if (!HEX.test(E.cores[k])) e.push(`A cor ${rot} precisa ter o formato #RRGGBB.`);
      if (passo === 3) { if (!E.categoria) e.push('Escolha a categoria.'); if (!E.servicos.length) e.push('Adicione pelo menos um serviço.'); }
      return e;
    }
    function mostraErro(lista) { erros.hidden = !lista.length; erros.replaceChildren(...lista.map((t) => h('p', { text: t }))); }

    async function concluir(btn) {
      btn.disabled = true;
      btn.textContent = 'Criando o seu estúdio...';
      try {
        const corpoEnvio = { ...E, logoOriginal: undefined, logo: E.logo };
        const r = await api('/api/setup', { method: 'POST', body: corpoEnvio });
        raiz.replaceChildren(h('div', { class: 'setup-fim' },
          h('h2', { text: 'Estúdio criado!' }),
          h('p', { class: 'lead', text: `Pilares criados: ${r.pilares.join(', ')}.` }),
          r.avisos?.length ? h('ul', { class: 'avisos' }, r.avisos.map((a) => h('li', { text: a }))) : null,
          h('button', { class: 'btn btn-amber', type: 'button', text: 'Começar a criar', onclick: () => { document.body.classList.remove('setup-aberto'); raiz.remove(); (onFeito || (() => location.reload()))(); } }),
        ));
      } catch (er) {
        btn.disabled = false;
        btn.textContent = 'Criar meu estúdio';
        mostraErro([er.message, ...((er.dados?.avisos) || [])]);
      }
    }

    function render() {
      const nav = h('ol', { class: 'setup-passos' }, PASSOS.map((n, i) => h('li', { class: i === passo ? 'on' : i < passo ? 'ok' : '' }, h('i', { text: i < passo ? '✓' : String(i + 1) }), n)));
      const ps = [p1, p2, p3, p4, p5][passo]();
      const voltar = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Voltar', disabled: passo === 0, onclick: () => { passo--; mostraErro([]); render(); } });
      const ultimo = passo === PASSOS.length - 1;
      const seguir = h('button', { class: 'btn btn-amber', type: 'button', text: ultimo ? 'Criar meu estúdio' : 'Continuar', onclick: (ev) => {
        const e = valida();
        if (e.length) return mostraErro(e);
        mostraErro([]);
        if (ultimo) return concluir(ev.currentTarget);
        passo++; render();
      } });
      const cancelar = edit ? h('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancelar', onclick: () => { document.body.classList.remove('setup-aberto'); raiz.remove(); } }) : null;
      corpo.replaceChildren(nav, ps, erros, h('div', { class: 'setup-acoes' }, voltar, cancelar, seguir));
      previa();
    }

    raiz.append(h('div', { class: 'setup-card' }, corpo, lateral));
    render();
  }

  window.Setup = { abrir };
})();
