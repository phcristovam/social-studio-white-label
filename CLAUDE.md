# Crizztam Social Studio: guia para o Claude Code

Estúdio local de criação de conteúdo para as redes sociais da Crizztam Mídia (agência de Pedro Cristovam). Node.js puro, zero dependências, interface em JS puro. Leia `README.md` e `docs/ARQUITETURA.md` antes de mexer.

## Regras de trabalho
- Conversar e escrever tudo em **português do Brasil**, em linguagem simples. O Pedro não é técnico em programação: explique com exemplo concreto e execute os passos por ele.
- **Nunca usar travessão** (o caractere longo ou o curto) em nenhum texto, código, copy ou documentação. Use vírgula, dois-pontos ou ponto. Em testes e regex, escreva como `\u2014` e `\u2013`.
- Este estúdio cria conteúdo do **próprio perfil da Crizztam**. A agência NÃO vende gestão de redes sociais nem calendário de postagens. Nunca escreva copy que ofereça isso.
- Nunca prometer resultado, nunca inventar número, cliente, depoimento ou case. Afirmações como "perfil verificado", "24 horas", "8+ anos" só depois de confirmadas.
- Identidade visual: Preto Veludo `#18151D` (60%), Prata Lunar `#D8D5DE` (30%), Âmbar Letreiro `#FFB21E` (10%). Fontes Archivo (títulos) e Manrope (texto). Não criar cores fora da paleta.

## Mapa
- `.claude/agents/*.md`: agentes (estrategista, copywriter, roteirista, diretor-de-arte, revisor-de-marca, planejador-editorial). Fonte única, lida pelo estúdio e pelo Claude Code.
- `.claude/skills/*/SKILL.md`: 23 skills (marca, texto, arte, vídeo, revisão, pesquisa, planejamento, orquestração). Mapa em `docs/SKILLS.md`. Para rodar a cadeia inteira pelo Claude Code, siga `orquestracao-do-estudio`.
- `brand/crizztam.json` e `brand/pillars.json`: marca e pilares. Mudou aqui, muda em todo o estúdio.
- `server/pipeline.js`: orquestra os agentes. `server/guard.js`: regras de marca em código. `server/offline.js`: modo sem IA. `server/llm.js`: provedores.
- `server/video.js` + `reel/`: produção do vídeo do reel com o Lemo-Opuscar (`reel/film/` é o filme em código, `reel/mix.py` a trilha). Biblioteca em `~/lemo-opuscar` ou `OPUSCAR_DIR`. Skill `producao-de-reel-opuscar`, agente `diretor-de-video`.
- `web/`: interface. `web/render.js` desenha os slides em canvas.

## Comandos
- `npm start` abre em http://127.0.0.1:4300/ (ou `iniciar.bat` no Windows)
- `npm test` roda os testes (devem passar todos antes de qualquer commit)
- `npm run e2e` teste no navegador (precisa de `PLAYWRIGHT_CORE`)

## Ao mudar algo
1. Mudou regra de marca: atualize `server/guard.js`, o teste em `tests/guard.test.js` e a skill `revisao-de-marca`.
2. Mudou agente: confira o validador em `server/pipeline.js` e a versão offline em `server/offline.js` (mesma entrada e mesma saída).
3. Mudou o visual dos slides: confira em `tests/e2e.cjs` e abra uma prévia (desktop e celular) antes de dizer que está pronto. Suba `?v=` dos arquivos em `web/index.html`.
4. Commits em português, um assunto por commit. Peça aprovação do Pedro antes de dar push de mudanças visuais.
