/* Social Studio (white label): interface. JavaScript puro, sem build. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'text') n.textContent = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) n.append(kid.nodeType ? kid : document.createTextNode(kid));
    return n;
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      method: opts.method || 'GET',
      headers: opts.body ? { 'content-type': 'application/json' } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.erro || `Erro ${res.status}`);
    return data;
  }

  const semTravessao = (t) => String(t).replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, '$1 a $2').replace(/\s*[\u2013\u2014]\s*/g, ', ');
  const slug = (t) => String(t || 'post').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'post';
  const NOME_FORMATO = { carrossel: 'Carrossel', reel: 'Reel', post: 'Post' };
  const NOME_OBJ = { educar: 'Educar', autoridade: 'Autoridade', engajamento: 'Engajamento', leads: 'Gerar leads' };
  const TIPOS = ['capa', 'texto', 'lista', 'fluxo', 'funil', 'comparacao', 'destaque', 'cta'];
  const NOME_COR = { veludo: 'Fundo escuro', prata: 'Fundo claro', ambar: 'Cor de destaque', ambarClaro: 'Destaque claro', ambarProfundo: 'Destaque profundo', tinta: 'Tinta', mudo: 'Cinza de apoio' };
  const TEMAS = { veludo: 'Fundo escuro', prata: 'Fundo claro', ambar: 'Cor de destaque' };

  let S = null; // estado vindo do servidor
  let post = null;
  let sel = 0;
  let calItemId = null;
  let saveTimer = null;
  let reviewTimer = null;

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => (t.hidden = true), 3600);
  }

  /* ---------- navegação ---------- */
  function go(view) {
    $$('.view').forEach((v) => v.classList.toggle('on', v.id === `v-${view}`));
    $$('.nav button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
    if (location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
    if (view === 'biblioteca') renderLibrary();
    if (view === 'calendario') renderCalendar();
    if (view === 'tendencias' && !$('#t-lista').children.length) carregarTendencias();
  }

  /* ---------- formulário ---------- */
  const formato = () => $('input[name=formato]:checked').value;

  function fillProviders() {
    const sel = $('#f-provider');
    sel.innerHTML = '';
    const padrao = S.providers.find((p) => p.id === S.providerPadrao);
    sel.append(el('option', { value: 'auto', text: 'Automático' }));
    for (const p of S.providers) sel.append(el('option', { value: p.id, disabled: !p.ready, text: p.ready ? p.label : `${p.label} (indisponível)` }));
    const badge = $('#provider-badge');
    badge.innerHTML = '';
    badge.append(el('b', { text: padrao.label }));
    if (padrao.id === 'offline') badge.append('Para ligar a IA, entre no Claude Code ou ponha uma chave no arquivo .env.');
    else badge.append('IA ligada. Os agentes escrevem de verdade.');
  }

  function fillPilares() {
    const s = $('#f-pilar');
    s.innerHTML = '';
    for (const [id, p] of Object.entries(S.pilares)) s.append(el('option', { value: id, text: p.nome }));
    renderTemasSugeridos();
  }

  function renderTemasSugeridos() {
    const box = $('#temas-sugeridos');
    box.innerHTML = '';
    for (const t of S.pilares[$('#f-pilar').value].temas) {
      box.append(el('button', { type: 'button', text: t, onclick: () => { $('#f-tema').value = t; $('#f-tema').focus(); } }));
    }
  }

  function syncFormato() {
    $('#f-slides-wrap').hidden = formato() !== 'carrossel';
    renderTeamIdle();
  }

  /* ---------- equipe trabalhando ---------- */
  const agTitle = (id) => (S.agents.find((a) => a.id === id)?.title || id).replace(/ de (carrossel e post|reels|conteúdo)$/, '');

  function fluxo() {
    return formato() === 'reel'
      ? ['estrategista', 'roteirista', 'diretor-de-video', 'revisor-de-marca']
      : ['estrategista', 'copywriter', 'diretor-de-arte', 'revisor-de-marca'];
  }

  function renderTeamIdle() {
    const ol = $('#team');
    ol.innerHTML = '';
    for (const id of fluxo()) {
      const a = S.agents.find((x) => x.id === id);
      ol.append(el('li', { class: 'idle', 'data-agent': id }, el('span', { class: 'dot' }), el('div', {}, el('b', { text: agTitle(id) }), el('small', { text: a ? a.description.split('. ')[0] + '.' : '' }))));
    }
  }

  function stepEvent(ev) {
    const li = $(`#team li[data-agent="${ev.agent}"]`);
    if (!li) return;
    li.className = ev.status;
    $('.dot', li).textContent = ev.status === 'done' || ev.status === 'fallback' ? '✓' : '';
    const small = $('small', li);
    if (ev.status === 'running') small.textContent = 'Trabalhando...';
    else small.textContent = ev.aviso || ev.resumo || '';
  }

  /* ---------- gerar ---------- */
  async function gerar(e) {
    e?.preventDefault();
    const btn = $('#btn-criar');
    const tema = $('#f-tema').value.trim();
    if (!tema) {
      $('#f-tema').focus();
      toast('Escreva o tema do conteúdo primeiro.');
      return;
    }
    btn.disabled = true;
    btn.textContent = 'A equipe está trabalhando...';
    renderTeamIdle();
    const body = {
      formato: formato(),
      pilar: $('#f-pilar').value,
      tema,
      objetivo: $('#f-objetivo').value,
      numeroSlides: Number($('#f-slides').value) || 7,
      provider: $('#f-provider').value,
      calItemId,
    };
    calItemId = null;
    try {
      const res = await fetch('/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      let done = null;
      const fila = [];
      const lidar = async (ev) => {
        if (ev.type === 'step') {
          stepEvent(ev);
          await new Promise((r) => setTimeout(r, ev.status === 'running' ? 0 : 260));
        } else if (ev.type === 'done') done = ev.post;
        else if (ev.type === 'error') throw new Error(ev.message);
      };
      for (;;) {
        const { done: fim, value } = await reader.read();
        if (fim) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const linha = buf.slice(0, i);
          buf = buf.slice(i + 1);
          if (linha.trim()) fila.push(JSON.parse(linha));
        }
        while (fila.length) await lidar(fila.shift());
      }
      if (!done) throw new Error('A equipe não devolveu o conteúdo.');
      await Studio.loadAssets();
      setPost(done);
      refreshCount();
      toast('Conteúdo criado e salvo como rascunho.');
    } catch (err) {
      toast(`Não deu certo: ${err.message}`);
      console.error(err);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Criar com a equipe';
    }
  }

  /* ---------- post na tela ---------- */
  const slides = () => post.conteudo.slides || [];
  const cenas = () => post.conteudo.cenas || [];
  const total = () => (post.formato === 'reel' ? cenas().length : slides().length);
  const artOpts = () => ({ objetivo: post.objetivo, pilar: post.pilar, eyebrow: S.pilares[post.pilar]?.nome, brand: { site: S.marca.site, whatsapp: S.marca.whatsapp } });

  function setPost(p) {
    post = p;
    sel = 0;
    $('#stage-empty').hidden = true;
    $('#stage').hidden = false;
    $('#editor').hidden = false;
    renderAll();
  }

  function renderAll() {
    const reel = post.formato === 'reel';
    $('#post-titulo').textContent = post.tema;
    $('#post-meta').textContent = `${NOME_FORMATO[post.formato]} | ${S.pilares[post.pilar]?.nome || post.pilar} | ${NOME_OBJ[post.objetivo] || post.objetivo} | ${post.provider === 'offline' ? 'modelos prontos' : 'IA'}`;
    renderStatus();
    $('#stage-slides').hidden = reel;
    $('#stage-reel').hidden = !reel;
    $('#reel-video').hidden = !reel;
    $('#reel-previa').hidden = !reel;
    if (reel) { renderVideo(); renderPrevia(); } else { clearTimeout(videoTimer); $('#reel-previa').replaceChildren(); }
    $('#btn-baixar').hidden = reel;
    $('#btn-baixar-um').hidden = reel;
    $('#btn-roteiro').hidden = !reel;
    $('#ed-legenda').value = post.conteudo.legenda || '';
    $('#ed-tags').value = (post.conteudo.hashtags || []).join(' ');
    updateLegendaCount();
    reel ? renderStoryboard() : renderSlides();
    renderEditorFields();
    renderReview();
    $('#save-state').textContent = 'Tudo salvo.';
  }

  function renderStatus() {
    const s = $('#post-status');
    s.textContent = post.status === 'aprovado' ? 'Aprovado' : 'Rascunho';
    s.className = `pill ${post.status === 'aprovado' ? 'ok' : ''}`;
    $('#btn-aprovar').textContent = post.status === 'aprovado' ? 'Voltar para rascunho' : 'Aprovar';
  }

  function drawCurrent() {
    const c = $('#canvas');
    Studio.drawSlide(c, slides()[sel], sel, slides().length, artOpts());
  }

  function renderSlides() {
    sel = Math.min(sel, slides().length - 1);
    drawCurrent();
    $('#slide-pos').textContent = `Slide ${sel + 1} de ${slides().length}`;
    $('#prev').disabled = sel === 0;
    $('#next').disabled = sel >= slides().length - 1;
    const film = $('#filmstrip');
    film.innerHTML = '';
    slides().forEach((s, i) => {
      film.append(el('button', { type: 'button', class: i === sel ? 'on' : '', 'aria-label': `Ir para o slide ${i + 1}`, onclick: () => selectSlide(i) }, Studio.thumb(s, i, slides().length, artOpts(), 168)));
    });
  }

  function refreshThumb() {
    const b = $$('#filmstrip button')[sel];
    if (b) b.replaceChildren(Studio.thumb(slides()[sel], sel, slides().length, artOpts(), 168));
  }

  function selectSlide(i) {
    sel = i;
    if (post.formato === 'reel') {
      $$('.cena').forEach((c, k) => c.classList.toggle('on', k === i));
    } else {
      drawCurrent();
      $('#slide-pos').textContent = `Slide ${sel + 1} de ${slides().length}`;
      $('#prev').disabled = sel === 0;
      $('#next').disabled = sel >= slides().length - 1;
      $$('#filmstrip button').forEach((b, k) => b.classList.toggle('on', k === i));
    }
    renderEditorFields();
  }

  /* ---------- vídeo do reel (Lemo-Opuscar) ---------- */
  let videoTimer = null;
  let videoVoz = 'antonio';
  const CORES_VIDEO = [
    { id: 'auto', nome: 'Automática', dica: 'A equipe escolhe e alterna' },
    { id: 'veludo', nome: 'Fundo escuro', cor: '#18151D' },
    { id: 'prata', nome: 'Fundo claro', cor: '#D8D5DE' },
    { id: 'ambar', nome: 'Cor de destaque', cor: '#FFB21E' },
  ];
  let videoCor = (() => { try { return localStorage.getItem('studio.videoCor') || 'veludo'; } catch { return 'veludo'; } })();

  /* ---------- prévia animada do motion (sem renderizar o vídeo) ---------- */
  function renderPrevia() {
    const box = $('#reel-previa');
    if (!post || post.formato !== 'reel' || !cenas().length) { box.replaceChildren(); return; }
    const id = post.id;
    const frame = el('iframe', { class: 'previa-frame', title: 'Prévia animada do reel', loading: 'lazy' });
    frame.src = `/film/index.html?auto=1&src=${encodeURIComponent(`/api/posts/${id}/previa?cor=${videoCor}&_=${Date.now()}`)}`;
    const chips = cenas().map((_, i) => el('button', { type: 'button', class: 'chip', text: String(i + 1), title: `Ir para a cena ${i + 1}`, onclick: () => frame.contentWindow?.postMessage({ tipo: 'cena', i }, '*') }));
    let tocando = true;
    const bt = el('button', { type: 'button', class: 'btn btn-ghost btn-small', text: 'Pausar', onclick: () => { tocando = !tocando; frame.contentWindow?.postMessage({ tipo: tocando ? 'tocar' : 'pausa' }, '*'); bt.textContent = tocando ? 'Pausar' : 'Tocar'; } });
    const atualizar = el('button', { type: 'button', class: 'btn btn-ghost btn-small', text: 'Atualizar prévia', onclick: async () => { clearTimeout(saveTimer); await salvar(); renderPrevia(); } });
    const onMsg = (e) => {
      if (!$('#reel-previa').contains(frame)) { removeEventListener('message', onMsg); return; }
      if (e.source === frame.contentWindow && e.data?.tipo === 'tempo') chips.forEach((c, i) => c.classList.toggle('on', i === e.data.cena));
    };
    addEventListener('message', onMsg);
    box.replaceChildren(
      el('div', { class: 'block-h' }, el('h3', { text: 'Prévia animada' }), el('small', { class: 'muted', text: 'Só o movimento, sem voz e sem gerar o vídeo. Muda com a cor escolhida abaixo.' })),
      el('div', { class: 'video-wrap' }, frame),
      el('div', { class: 'previa-bar' }, bt, el('div', { class: 'chips' }, chips), atualizar),
    );
  }

  async function renderVideo() {
    clearTimeout(videoTimer);
    const box = $('#reel-video');
    const id = post.id;
    let r;
    try {
      r = await api(`/api/posts/${id}/video`);
    } catch (e) {
      box.replaceChildren(el('p', { class: 'muted', text: `Não consegui consultar o vídeo: ${e.message}` }));
      return;
    }
    if (!post || post.id !== id) return;
    const s = r.estado;
    const rodando = s && s.status === 'rodando';
    const kids = [el('div', { class: 'block-h' }, el('h3', { text: 'Vídeo do reel' }), el('small', { class: 'muted', text: 'Feito em código com o Lemo-Opuscar' }))];

    if (s && s.status === 'pronto') {
      const base = `/api/videos/${id}`;
      kids.push(
        el('div', { class: 'video-wrap' }, el('video', { controls: true, preload: 'metadata', poster: s.arquivos.poster ? `${base}/poster.jpg` : null, src: `${base}/reel.mp4?v=${encodeURIComponent(s.terminouEm || '')}` })),
        el('p', { class: 'muted small', text: `${s.duracao ? Math.round(s.duracao) + ' s' : ''} | 1080 x 1920 | ${s.comVoz ? 'com locução em português' : 'sem locução'}${s.cor && s.cor !== 'auto' ? ' | cor ' + ({ veludo: 'Preto Veludo', prata: 'Prata Lunar', ambar: 'Âmbar Letreiro' }[s.cor] || s.cor) : ''}${s.leitura === 'atencao' ? ' | atenção: alguma frase passa rápido para ler' : ''}` }),
        el('div', { class: 'actions' },
          el('a', { class: 'btn btn-amber', href: `${base}/reel.mp4?baixar=1`, download: '', text: 'Baixar vídeo (.mp4)' }),
          s.arquivos.poster ? el('a', { class: 'btn btn-ghost', href: `${base}/poster.jpg?baixar=1`, download: '', text: 'Baixar capa (.jpg)' }) : null,
          s.arquivos.legenda ? el('a', { class: 'btn btn-ghost', href: `${base}/reel.srt?baixar=1`, download: '', text: 'Baixar legenda (.srt)' }) : null,
        ),
      );
    }

    if (rodando || (s && s.status === 'erro')) {
      kids.push(el('ol', { class: 'team video-etapas' }, s.etapas.map((e) => el('li', { class: { ok: 'done', aviso: 'fallback', rodando: 'running', erro: 'error', espera: 'idle' }[e.status] || 'idle' },
        el('span', { class: 'dot' }, e.status === 'ok' || e.status === 'aviso' ? '✓' : ''),
        el('div', {}, el('b', { text: e.label }), el('small', { text: e.status === 'rodando' ? 'Trabalhando...' : e.aviso || (e.ms ? `${(e.ms / 1000).toFixed(1)} s` : '') }))))));
    }
    if (s && s.status === 'erro') kids.push(el('p', { class: 'erro-video', text: `Não deu certo: ${s.erro}` }));
    if (r.ambiente.length && !rodando) kids.push(el('p', { class: 'erro-video', text: r.ambiente.join(' ') }));

    if (!rodando) {
      const voz = el('select', {}, (S.vozes || []).map((v) => el('option', { value: v.id, text: v.nome })));
      voz.value = videoVoz;
      voz.addEventListener('change', () => (videoVoz = voz.value));
      const cores = el('div', { class: 'cor-pick', role: 'radiogroup', 'aria-label': 'Cor predominante do vídeo' },
        CORES_VIDEO.map((c) => el('button', {
          type: 'button', role: 'radio', 'aria-checked': String(c.id === videoCor), class: `cor-op ${c.id === videoCor ? 'on' : ''}`, title: c.dica || c.nome,
          onclick: () => { videoCor = c.id; if (post && post.formato === 'reel') renderPrevia(); try { localStorage.setItem('studio.videoCor', c.id); } catch { /* sem armazenamento */ } $$('.cor-op').forEach((b, k) => { const on = CORES_VIDEO[k].id === videoCor; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); },
        }, el('i', { class: `sw ${c.id}`, style: c.cor ? `background:${c.cor}` : null }), c.nome)),
      );
      kids.push(el('div', { class: 'field cor-campo' }, el('span', { text: 'Cor predominante do vídeo' }), cores));
      kids.push(el('div', { class: 'video-form' },
        el('label', { class: 'field' }, 'Locução', voz),
        el('button', { type: 'button', class: 'btn btn-amber', disabled: r.ambiente.length > 0, text: s && s.status === 'pronto' ? 'Produzir de novo' : 'Produzir vídeo com Opuscar', onclick: produzirVideo }),
      ));
      kids.push(el('p', { class: 'muted small', text: 'Cenas animadas na identidade da sua marca, locução, trilha, efeitos e legenda. Leva alguns minutos. A locução usa internet.' }));
    } else {
      kids.push(el('p', { class: 'muted small', text: 'Produzindo o vídeo. Pode continuar usando o estúdio; esta tela atualiza sozinha.' }));
      videoTimer = setTimeout(renderVideo, 2500);
    }
    box.replaceChildren(...kids);
  }

  async function produzirVideo() {
    clearTimeout(saveTimer);
    await salvar();
    try {
      await api(`/api/posts/${post.id}/video`, { method: 'POST', body: { voz: videoVoz, cor: videoCor } });
    } catch (e) {
      toast(e.message);
    }
    renderVideo();
  }

  function renderStoryboard() {
    sel = Math.min(sel, cenas().length - 1);
    const box = $('#stage-reel');
    box.innerHTML = '';
    const story = el('div', { class: 'story' });
    cenas().forEach((c, i) => {
      story.append(
        el('div', { class: `cena ${i === sel ? 'on' : ''}`, onclick: () => selectSlide(i) },
          el('div', { class: 'tela', text: c.tela }),
          el('div', {},
            el('h4', {}, c.tipo.charAt(0).toUpperCase() + c.tipo.slice(1), el('small', { text: c.tempo })),
            el('p', { class: 'fala', text: `"${c.fala}"` }),
            el('p', { class: 'visual', text: c.visual }),
            post.conteudo.plano?.cenas?.[i] ? el('p', { class: 'visual', text: `Vídeo: ${post.conteudo.plano.cenas[i].layout}, arte ${post.conteudo.plano.cenas[i].arte}, fundo ${TEMAS[post.conteudo.plano.cenas[i].tema] || post.conteudo.plano.cenas[i].tema}` }) : null,
          ),
        ),
      );
    });
    box.append(story, el('p', { class: 'muted small', text: `Duração estimada: ${post.conteudo.duracao}s. Trilha: ${post.conteudo.trilha || 'a definir'}` }));
  }

  /* ---------- editor ---------- */
  function bindText(node, get, set) {
    node.value = get();
    node.addEventListener('input', () => {
      if (/[\u2013\u2014]/.test(node.value)) {
        const pos = node.selectionStart;
        node.value = semTravessao(node.value);
        node.setSelectionRange(pos, pos);
      }
      set(node.value);
      changed();
    });
  }

  function field(label, node) {
    return el('label', { class: 'field' }, label, node);
  }

  function renderEditorFields() {
    const box = $('#ed-slide');
    box.innerHTML = '';
    if (post.formato === 'reel') {
      const c = cenas()[sel];
      if (!c) return;
      box.append(el('div', { class: 'block-h' }, el('h3', { text: `Cena ${sel + 1} de ${cenas().length}` })));
      const tempo = el('input', { type: 'text' });
      bindText(tempo, () => c.tempo, (v) => (c.tempo = v));
      const fala = el('textarea', { rows: 3 });
      bindText(fala, () => c.fala, (v) => (c.fala = v));
      const tela = el('input', { type: 'text' });
      bindText(tela, () => c.tela, (v) => { c.tela = v; const t = $$('.cena .tela')[sel]; if (t) t.textContent = v; });
      const visual = el('textarea', { rows: 3 });
      bindText(visual, () => c.visual, (v) => (c.visual = v));
      box.append(el('div', { class: 'duo2' }, field('Tempo', tempo), field('Texto na tela', tela)), field('Fala', fala), field('Direção visual', visual));
      return;
    }
    const s = slides()[sel];
    if (!s) return;
    box.append(el('div', { class: 'block-h' }, el('h3', { text: `Slide ${sel + 1} de ${slides().length}` })));
    const tipo = el('select', {}, TIPOS.map((t) => el('option', { value: t, text: t.charAt(0).toUpperCase() + t.slice(1) })));
    tipo.value = s.tipo;
    tipo.addEventListener('change', () => { s.tipo = tipo.value; changed(true); renderEditorFields(); });
    const tema = el('select', {}, Object.entries(TEMAS).map(([k, v]) => el('option', { value: k, text: v })));
    tema.value = s.tema || 'veludo';
    tema.addEventListener('change', () => { s.tema = tema.value; changed(); });
    const tit = el('textarea', { rows: 2 });
    bindText(tit, () => s.titulo, (v) => (s.titulo = v));
    box.append(el('div', { class: 'duo2' }, field('Tipo', tipo), field('Cor', tema)), field('Título', tit));
    if (['lista', 'fluxo', 'funil', 'comparacao'].includes(s.tipo)) {
      const it = el('textarea', { rows: 5 });
      bindText(it, () => (s.itens || []).join('\n'), (v) => (s.itens = v.split('\n')));
      box.append(field(s.tipo === 'comparacao' ? 'Pares (um por linha, assim: jeito de hoje | jeito com estrutura)' : 'Itens (um por linha)', it));
      if (s.tipo === 'comparacao') {
        const cab = el('input', { type: 'text', placeholder: 'O jeito de hoje | Com estrutura' });
        bindText(cab, () => s.texto || '', (v) => (s.texto = v));
        box.append(field('Títulos das colunas (esquerda | direita)', cab));
      }
    } else {
      const tx = el('textarea', { rows: 4 });
      bindText(tx, () => s.texto || '', (v) => (s.texto = v));
      box.append(field(s.tipo === 'capa' ? 'Subtítulo' : 'Texto', tx));
    }
    if (s.tipo === 'cta') {
      const bt = el('input', { type: 'text', placeholder: Studio.BOTOES[post.objetivo] || 'Link na bio' });
      bindText(bt, () => s.botao || '', (v) => (s.botao = v));
      box.append(field('Texto do botão', bt));
    }
    box.append(
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn btn-ghost btn-small', text: 'Antes', onclick: () => mover(-1) }),
        el('button', { type: 'button', class: 'btn btn-ghost btn-small', text: 'Depois', onclick: () => mover(1) }),
        el('button', { type: 'button', class: 'btn btn-ghost btn-small', text: 'Duplicar', onclick: duplicar }),
        el('button', { type: 'button', class: 'btn btn-ghost btn-small btn-danger', text: 'Excluir', onclick: excluir }),
      ),
    );
  }

  function mover(d) {
    const j = sel + d;
    if (j < 0 || j >= slides().length) return;
    [slides()[sel], slides()[j]] = [slides()[j], slides()[sel]];
    sel = j;
    changed(true);
    renderSlides();
    renderEditorFields();
  }
  function duplicar() {
    if (post.formato === 'post') return toast('Post tem um slide só.');
    slides().splice(sel + 1, 0, structuredClone(slides()[sel]));
    sel++;
    changed(true);
    renderSlides();
    renderEditorFields();
  }
  function excluir() {
    if (slides().length <= 1) return toast('O conteúdo precisa de pelo menos um slide.');
    slides().splice(sel, 1);
    sel = Math.min(sel, slides().length - 1);
    changed(true);
    renderSlides();
    renderEditorFields();
  }

  function updateLegendaCount() {
    const n = ($('#ed-legenda').value || '').length;
    const c = $('#legenda-count');
    c.textContent = `${n} de 2200`;
    c.style.color = n > 2200 ? 'var(--erro)' : '';
  }

  /* ---------- salvar e revisar ---------- */
  function changed(redrawThumbs) {
    if (post.formato !== 'reel') {
      drawCurrent();
      if (redrawThumbs) renderSlides();
      else refreshThumb();
    }
    $('#save-state').textContent = 'Salvando...';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(salvar, 700);
  }

  async function salvar() {
    try {
      await api(`/api/posts/${post.id}`, { method: 'PUT', body: post });
      const r = await api('/api/review', { method: 'POST', body: { conteudo: post.conteudo, formato: post.formato } });
      post.revisao = r.revisao;
      renderReview();
      $('#save-state').textContent = 'Tudo salvo.';
      refreshCount();
    } catch (e) {
      $('#save-state').textContent = `Não salvou: ${e.message}`;
    }
  }

  function renderReview() {
    const r = post.revisao || { problemas: [], aprovado: true };
    const abertos = r.problemas.filter((p) => p.gravidade !== 'corrigido');
    const bloq = abertos.filter((p) => p.gravidade === 'bloqueio').length;
    const pill = $('#rev-pill');
    pill.textContent = bloq ? `${bloq} bloqueio(s)` : abertos.length ? `${abertos.length} aviso(s)` : 'Tudo certo';
    pill.className = `pill ${bloq ? 'bad' : abertos.length ? 'warn' : 'ok'}`;
    $('#rev-resumo').textContent = r.resumo || '';
    const ul = $('#rev-lista');
    ul.innerHTML = '';
    const ordem = { bloqueio: 0, aviso: 1, corrigido: 2 };
    [...r.problemas].sort((a, b) => ordem[a.gravidade] - ordem[b.gravidade]).forEach((p) => {
      ul.append(el('li', { class: p.gravidade }, el('b', { text: `${p.onde}: ${p.mensagem}` }), p.sugestao ? el('span', { text: p.sugestao }) : null));
    });
  }

  /* ---------- exportar ---------- */
  function baixar(blob, nome) {
    const a = el('a', { href: URL.createObjectURL(blob), download: nome });
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  const textoLegenda = () => `${post.conteudo.legenda}\n\n${(post.conteudo.hashtags || []).join(' ')}`;

  async function baixarUm() {
    const blob = await Studio.toBlob($('#canvas'));
    baixar(blob, `${slug(post.tema)}-slide-${String(sel + 1).padStart(2, '0')}.png`);
  }

  async function baixarZip() {
    const arquivos = [];
    for (let i = 0; i < slides().length; i++) {
      const c = document.createElement('canvas');
      Studio.drawSlide(c, slides()[i], i, slides().length, artOpts());
      const blob = await Studio.toBlob(c);
      arquivos.push({ nome: `${slug(post.tema)}-slide-${String(i + 1).padStart(2, '0')}.png`, dados: new Uint8Array(await blob.arrayBuffer()) });
    }
    arquivos.push({ nome: 'legenda.txt', dados: new TextEncoder().encode(textoLegenda()) });
    baixar(Zip.zip(arquivos), `${slug(post.tema)}.zip`);
    toast('Baixando os slides em .zip');
  }

  function baixarRoteiro() {
    const c = post.conteudo;
    const linhas = [`ROTEIRO: ${post.tema}`, `Duração: ${c.duracao}s`, `Trilha: ${c.trilha}`, ''];
    c.cenas.forEach((x, i) => linhas.push(`CENA ${i + 1} (${x.tempo})`, `Fala: ${x.fala}`, `Tela: ${x.tela}`, `Visual: ${x.visual}`, ''));
    linhas.push('LEGENDA', textoLegenda());
    baixar(new Blob([linhas.join('\n')], { type: 'text/plain;charset=utf-8' }), `${slug(post.tema)}-roteiro.txt`);
  }

  async function aprovar() {
    if (post.status !== 'aprovado' && post.revisao && !post.revisao.aprovado) return toast('Há bloqueios na revisão de marca. Corrija antes de aprovar.');
    post.status = post.status === 'aprovado' ? 'rascunho' : 'aprovado';
    renderStatus();
    await salvar();
    toast(post.status === 'aprovado' ? 'Aprovado.' : 'Voltou para rascunho.');
  }

  /* ---------- biblioteca ---------- */
  async function refreshCount() {
    try {
      const l = await api('/api/posts');
      $('#n-posts').textContent = l.length || '';
    } catch {}
  }

  async function abrir(id) {
    await Studio.loadAssets();
    const p = await api(`/api/posts/${id}`);
    $(`input[name=formato][value=${p.formato}]`).checked = true;
    $('#f-pilar').value = p.pilar;
    renderTemasSugeridos();
    $('#f-tema').value = p.tema;
    $('#f-objetivo').value = p.objetivo;
    syncFormato();
    go('criar');
    setPost(p);
  }

  async function renderLibrary() {
    await Studio.loadAssets();
    const filtro = $('#lib-filtro').value;
    const lista = (await api('/api/posts')).filter((p) => !filtro || p.status === filtro);
    $('#n-posts').textContent = (await api('/api/posts')).length || '';
    const grid = $('#lib-grid');
    grid.innerHTML = '';
    if (!lista.length) {
      grid.append(el('p', { class: 'vazio', text: 'Nada por aqui ainda. Crie o primeiro conteúdo na aba Criar.' }));
      return;
    }
    for (const p of lista) {
      const th = p.formato === 'reel' ? el('div', { class: 'rl', text: p.conteudo.cenas?.[0]?.tela || p.tema }) : Studio.thumb(p.conteudo.slides[0], 0, p.conteudo.slides.length, { objetivo: p.objetivo, pilar: p.pilar, eyebrow: S.pilares[p.pilar]?.nome, brand: { site: S.marca.site, whatsapp: S.marca.whatsapp } }, 360);
      grid.append(
        el('div', { class: 'card' },
          el('div', { class: 'thumb', onclick: () => abrir(p.id) }, th),
          el('div', { class: 'info' },
            el('b', { text: p.tema }),
            el('div', { class: 'row' },
              el('span', { class: 'pill', text: NOME_FORMATO[p.formato] }),
              el('span', { class: `pill ${p.status === 'aprovado' ? 'ok' : ''}`, text: p.status === 'aprovado' ? 'Aprovado' : 'Rascunho' }),
            ),
            el('div', { class: 'row' },
              el('small', { class: 'muted', text: new Date(p.criadoEm).toLocaleDateString('pt-BR') }),
              el('button', { class: 'btn btn-ghost btn-small', type: 'button', text: 'Abrir', onclick: () => abrir(p.id) }),
              el('button', { class: 'btn btn-ghost btn-small btn-danger', type: 'button', text: 'Excluir', onclick: async () => { if (confirm('Excluir este conteúdo?')) { await api(`/api/posts/${p.id}`, { method: 'DELETE' }); renderLibrary(); } } }),
            ),
          ),
        ),
      );
    }
  }

  /* ---------- calendário ---------- */
  const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const parseData = (s) => new Date(`${s}T12:00:00`);
  const dm = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  function segundaDe(d) {
    const x = new Date(d);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  }

  async function renderCalendar() {
    const cal = await api('/api/calendar');
    const box = $('#cal-lista');
    box.innerHTML = '';
    if (!cal.itens.length) {
      box.append(el('p', { class: 'vazio', text: 'Nenhum post planejado. Escolha o período acima e clique em Planejar com a equipe.' }));
      return;
    }
    const grupos = new Map();
    for (const i of cal.itens) {
      const k = dm(segundaDe(parseData(i.data)));
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(i);
    }
    for (const [semana, itens] of grupos) {
      const bloco = el('div', { class: 'semana' }, el('h3', { text: `Semana de ${semana}` }));
      for (const i of itens) {
        const d = parseData(i.data);
        bloco.append(
          el('div', { class: `item ${i.status}` },
            el('div', { class: 'dia' }, el('b', { text: dm(d) }), el('small', { text: DIAS[d.getDay()] })),
            el('span', { class: 'pill', text: NOME_FORMATO[i.formato] }),
            el('span', { class: 'muted', text: S.pilares[i.pilar]?.nome || i.pilar }),
            el('div', { class: 'tema' }, i.tema, el('small', { class: 'muted', text: ` | ${NOME_OBJ[i.objetivo]}` })),
            el('div', { class: 'btns' },
              i.postId
                ? el('button', { class: 'btn btn-ghost btn-small', type: 'button', text: 'Abrir', onclick: () => abrir(i.postId).catch(() => toast('Esse conteúdo foi excluído.')) })
                : el('button', { class: 'btn btn-amber btn-small', type: 'button', text: 'Criar', onclick: () => criarDoCalendario(i) }),
              el('button', { class: 'btn btn-ghost btn-small btn-danger', type: 'button', text: 'Remover', onclick: async () => { await api(`/api/calendar/${i.id}`, { method: 'DELETE' }); renderCalendar(); } }),
            ),
          ),
        );
      }
      box.append(bloco);
    }
  }

  function criarDoCalendario(i) {
    $(`input[name=formato][value=${i.formato}]`).checked = true;
    $('#f-pilar').value = i.pilar;
    renderTemasSugeridos();
    $('#f-tema').value = i.tema;
    $('#f-objetivo').value = i.objetivo;
    syncFormato();
    calItemId = i.id;
    go('criar');
    gerar();
  }

  async function planejar(e) {
    e.preventDefault();
    const btn = $('#btn-plan');
    btn.disabled = true;
    btn.textContent = 'Planejando...';
    try {
      await api('/api/calendar/plan', { method: 'POST', body: { inicio: $('#plan-inicio').value || undefined, semanas: Number($('#plan-semanas').value), porSemana: Number($('#plan-por').value), provider: $('#f-provider').value } });
      await renderCalendar();
      toast('Calendário planejado.');
    } catch (err) {
      toast(`Não deu certo: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Planejar com a equipe';
    }
  }

  /* ---------- tendências de mercado ---------- */
  let tendSeq = 0;
  async function carregarTendencias() {
    const seq = ++tendSeq;
    const lista = $('#t-lista');
    lista.innerHTML = '';
    $('#t-aviso').textContent = 'Buscando o que o mercado está comentando...';
    $('#t-noticias-h').hidden = true;
    $('#t-noticias').innerHTML = '';
    try {
      const r = await api('/api/trends', { method: 'POST', body: { pilar: $('#t-pilar').value, provider: $('#f-provider').value } });
      if (seq !== tendSeq) return;
      $('#t-aviso').textContent = r.aviso || (r.manchetes.length ? `Temas feitos pela IA a partir de ${r.manchetes.length} manchetes dos últimos 7 dias.` : '');
      for (const s of r.sugestoes) {
        lista.append(el('article', { class: 'trend' },
          el('div', { class: 'row' }, el('span', { class: 'pill', text: NOME_FORMATO[s.formato] }), el('span', { class: 'pill', text: NOME_OBJ[s.objetivo] }), s.origem === 'noticia' ? el('span', { class: 'pill', text: 'Em alta' }) : null),
          el('b', { text: s.tema }),
          s.angulo ? el('p', { text: s.angulo }) : null,
          s.motivo ? el('p', { text: s.motivo }) : null,
          s.noticia ? el('p', { class: 'src' }, 'Base: ', el('a', { href: s.noticia.link, target: '_blank', rel: 'noopener', text: s.noticia.titulo }), s.noticia.fonte ? ` (${s.noticia.fonte})` : '') : null,
          el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn btn-amber', text: 'Usar este tema', onclick: () => usarTendencia(r.pilar, s) }))));
      }
      if (r.manchetes.length) {
        $('#t-noticias-h').hidden = false;
        for (const n of r.manchetes) $('#t-noticias').append(el('li', {}, el('a', { href: n.link, target: '_blank', rel: 'noopener', text: n.titulo }), el('small', { text: n.fonte })));
      }
    } catch (err) {
      if (seq === tendSeq) $('#t-aviso').textContent = `Não deu certo: ${err.message}`;
    }
  }

  function usarTendencia(pilar, s) {
    $(`input[name=formato][value=${s.formato}]`).checked = true;
    $('#f-pilar').value = pilar;
    renderTemasSugeridos();
    $('#f-tema').value = s.tema;
    $('#f-objetivo').value = s.objetivo;
    syncFormato();
    calItemId = null;
    go('criar');
    $('#f-tema').focus();
    toast('Tema levado para o Criar conteúdo. Ajuste se quiser e clique em Criar.');
  }

  /* ---------- equipe e marca ---------- */
  function renderEquipe() {
    const box = $('#agentes');
    box.innerHTML = '';
    for (const a of S.agents) {
      box.append(
        el('article', { class: 'ag' },
          el('h3', { text: a.title }),
          el('p', { text: a.description }),
          el('div', { class: 'tags' }, a.model ? el('span', { class: 'tag model', text: `modelo ${a.model}` }) : null, a.skills.map((s) => el('span', { class: 'tag', text: s }))),
          el('details', {}, el('summary', { text: 'Ver instruções do agente' }), el('pre', { text: a.body })),
          el('small', { class: 'muted', text: a.file }),
        ),
      );
    }
    const sk = $('#skills');
    sk.innerHTML = '';
    const ORDEM = ['Marca', 'Pesquisa e ideias', 'Texto', 'Arte', 'Vídeo', 'Revisão', 'Planejamento', 'Orquestração', 'Outras'];
    const grupos = {};
    for (const s of S.skills) (grupos[s.category] ||= []).push(s);
    for (const cat of ORDEM.filter((c) => grupos[c])) {
      sk.append(el('h3', { class: 'cat', text: `${cat} (${grupos[cat].length})` }));
      for (const s of grupos[cat]) {
        const quem = S.agents.filter((a) => a.skills.includes(s.id)).map((a) => a.id);
        sk.append(
          el('article', { class: 'ag' },
            el('h3', { text: s.id }),
            el('p', { text: s.description }),
            el('div', { class: 'tags' }, quem.length ? quem.map((q) => el('span', { class: 'tag model', text: q })) : el('span', { class: 'tag model', text: 'Claude Code (cadeia inteira)' })),
            el('details', {}, el('summary', { text: 'Ler a skill' }), el('pre', { text: s.body })),
            el('small', { class: 'muted', text: s.file }),
          ),
        );
      }
    }
  }

  function renderMarca() {
    const m = S.marca;
    const box = $('#marca');
    box.innerHTML = '';
    const lista = (arr) => el('ul', {}, arr.map((x) => el('li', { text: x })));
    box.append(
      m.bordao ? el('p', { class: 'bordao', text: m.bordao }) : null,
      el('p', { class: 'lead', text: m.posicionamento }),
      el('div', { class: 'paleta' }, Object.entries(m.visual.paleta).map(([k, v]) => el('div', { class: 'sw' }, el('i', { style: `background:${v}` }), el('div', {}, el('b', { text: NOME_COR[k] || k }), v)))),
      el('div', { class: 'marca-grid' },
        el('div', { class: 'panel' }, el('h3', { text: 'Tom de voz' }), lista(m.tom)),
        el('div', { class: 'panel' }, el('h3', { text: 'Regras inegociáveis' }), lista(m.regras)),
        el('div', { class: 'panel' }, m.naoFazemos?.length ? el('h3', { text: `O que ${m.nomeCurto || m.nome} não faz` }) : el('h3', { text: 'Sobre este estúdio' }), m.naoFazemos?.length ? lista(m.naoFazemos) : null, el('p', { class: 'muted small', text: m.nota })),
      ),
      el('h2', { class: 'sub', text: 'Pilares de conteúdo' }),
      el('div', { class: 'cards' }, Object.values(S.pilares).map((p) => el('article', { class: 'ag' }, el('h3', { text: p.nome }), el('p', { text: p.resumo }), el('small', { class: 'muted', text: `Dor: ${p.dor}` }), el('div', { class: 'tags' }, p.hashtags.map((h) => el('span', { class: 'tag model', text: h })))))),
      el('div', { class: 'actions', style: 'margin-top:22px' }, el('button', { type: 'button', class: 'btn btn-ghost', text: 'Refazer a configuração da marca', onclick: () => Setup.abrir({ onFeito: () => location.reload() }) }), el('small', { class: 'muted', text: 'Troca nome, logo, cores, fontes, categoria e serviços. Os pilares são refeitos.' })),
    );
  }

  /* ---------- identidade da marca instalada: cores da interface, fontes, logo e nome ---------- */
  function aplicarVisual() {
    const m = S.marca;
    Studio.config(m, S.pilares);
    const v = m.visual || {};
    const d = Studio.paletaDe(v);
    const mix = (a, b, t) => { const x = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)); const y = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return '#' + x.map((p, i) => Math.round(p + (y[i] - p) * t).toString(16).padStart(2, '0')).join(''); };
    const rg = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
    const r = document.documentElement.style;
    r.setProperty('--veludo', d.escuro);
    r.setProperty('--rail', mix(d.escuro, '#000000', 0.2));
    r.setProperty('--surface', mix(d.escuro, d.claro, 0.06));
    r.setProperty('--surface-2', mix(d.escuro, d.claro, 0.1));
    r.setProperty('--prata', d.claro);
    r.setProperty('--mudo', d.muteEscuro);
    r.setProperty('--dim', mix(d.claro, d.escuro, 0.45));
    r.setProperty('--ambar', d.destaque);
    r.setProperty('--ambar-hi', d.destaqueClaro);
    r.setProperty('--ambar-deep', d.destaqueProfundo);
    r.setProperty('--ink-destaque', d.inkSobreDestaque);
    r.setProperty('--linha', rg(d.claro, 0.09));
    r.setProperty('--linha-forte', rg(d.claro, 0.18));
    const f = v.fontes || {};
    if (f.titulo?.familia) r.setProperty('--font-display', `'${f.titulo.familia}', system-ui, sans-serif`);
    if (f.texto?.familia) r.setProperty('--font-text', `'${f.texto.familia}', system-ui, sans-serif`);
    for (const x of [f.titulo, f.texto]) {
      if (x?.arquivo && !['Archivo', 'Manrope'].includes(x.familia)) new FontFace(x.familia, `url(${x.arquivo})`, { weight: x.peso || '400 800' }).load().then((ff) => document.fonts.add(ff)).catch(() => null);
    }
    const nomes = v.nomesCores || {};
    for (const k of ['veludo', 'prata', 'ambar']) {
      if (nomes[k]) { NOME_COR[k] = nomes[k]; TEMAS[k] = nomes[k]; }
      const c = CORES_VIDEO.find((x) => x.id === k);
      if (c) { c.nome = nomes[k] || c.nome; c.cor = v.paleta?.[k] || c.cor; }
    }
    document.title = `Social Studio | ${m.nome}`;
    $('#brand-nome').textContent = m.nome;
    const logo = $('#brand-logo');
    logo.replaceChildren();
    const src = v.logo?.escuro;
    if (src) {
      const img = el('img', { src, alt: '', height: 40 });
      if (v.logo.mono) img.style.filter = 'brightness(0) invert(1)';
      logo.append(img);
      $('#favicon').href = src;
    } else {
      logo.append(el('b', { class: 'monograma', text: String(m.nomeCurto || m.nome).split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() }));
    }
  }

  /* ---------- início ---------- */
  async function init() {
    S = await api('/api/state');
    if (!S.configurado) {
      Setup.abrir({ onFeito: () => location.reload() });
      return;
    }
    aplicarVisual();
    $('#versao').textContent = `v${S.versao}`;
    fillProviders();
    fillPilares();
    syncFormato();
    renderEquipe();
    renderMarca();
    refreshCount();

    $$('.nav button').forEach((b) => b.addEventListener('click', () => go(b.dataset.view)));
    $('#f-pilar').addEventListener('change', renderTemasSugeridos);
    $$('input[name=formato]').forEach((r) => r.addEventListener('change', syncFormato));
    $('#brief').addEventListener('submit', gerar);
    $('#prev').addEventListener('click', () => selectSlide(Math.max(0, sel - 1)));
    $('#next').addEventListener('click', () => selectSlide(Math.min(slides().length - 1, sel + 1)));
    document.addEventListener('keydown', (e) => {
      if (!post || post.formato === 'reel' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !$('#v-criar').classList.contains('on')) return;
      if (e.key === 'ArrowLeft') selectSlide(Math.max(0, sel - 1));
      if (e.key === 'ArrowRight') selectSlide(Math.min(slides().length - 1, sel + 1));
    });
    bindText($('#ed-legenda'), () => '', (v) => { post.conteudo.legenda = v; updateLegendaCount(); });
    $('#ed-tags').addEventListener('input', (e) => {
      post.conteudo.hashtags = e.target.value.split(/[\s,]+/).filter(Boolean).map((h) => (h.startsWith('#') ? h : `#${h}`));
      changed();
    });
    $('#btn-aprovar').addEventListener('click', aprovar);
    $('#btn-baixar').addEventListener('click', baixarZip);
    $('#btn-baixar-um').addEventListener('click', baixarUm);
    $('#btn-roteiro').addEventListener('click', baixarRoteiro);
    $('#btn-copiar').addEventListener('click', async () => { await navigator.clipboard.writeText(textoLegenda()); toast('Legenda copiada.'); });
    $('#lib-filtro').addEventListener('change', renderLibrary);
    $('#plan-form').addEventListener('submit', planejar);
    for (const [id, p] of Object.entries(S.pilares)) $('#t-pilar').append(el('option', { value: id, text: p.nome }));
    $('#t-pilar').addEventListener('change', carregarTendencias);
    $('#t-atualizar').addEventListener('click', carregarTendencias);

    await Studio.loadAssets();
    const v = location.hash.slice(1);
    go(['criar', 'tendencias', 'biblioteca', 'calendario', 'equipe', 'marca'].includes(v) ? v : 'criar');
  }

  // O campo da legenda precisa começar vazio até existir um post.
  init().catch((e) => {
    document.body.prepend(el('p', { style: 'padding:20px;color:#FF7A6B', text: `Não foi possível iniciar: ${e.message}` }));
    console.error(e);
  });
})();
