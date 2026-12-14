# Arquitetura

Projeto em Node.js puro (sem dependências) com interface em JavaScript puro. Um servidor local serve a interface e expõe uma API JSON; os dados ficam em arquivos `.json` dentro de `data/`.

## Fluxo de criação de um conteúdo

```
Formulário (web/app.js)
   POST /api/generate  (resposta em linhas JSON, uma por evento)
        |
        v
server/pipeline.js  createContent()
   1. estrategista        -> brief (ângulo, dor, gancho, CTA)
   2. copywriter          -> slides + legenda + hashtags        (carrossel e post)
      roteirista          -> cenas com fala/tela/visual + legenda (reel)
      diretor-de-video    -> plano visual de cada cena e trilha (reel)
      (botão) server/video.js -> Lemo-Opuscar: voz, trilha, render, master -> reel.mp4
   3. diretor-de-arte     -> tema de cor de cada slide          (carrossel e post)
   4. revisão de marca    -> server/guard.js (regras em código)
                             + agente revisor-de-marca (só com IA)
                             + 1 rodada de correção se algo bloquear (só com IA)
        |
        v
server/store.js salva data/posts/<id>.json  -> evento final "done"
```

Cada passo emite um evento (`running`, depois `done` ou `fallback`) que a tela usa para mostrar a equipe trabalhando.

## Agente = arquivo

`.claude/agents/<nome>.md`:

```markdown
---
name: copywriter
description: quando usar este agente (frase curta)
skills: brand-marca, carrossel-instagram
model: sonnet
---
# Título do agente
instruções, regras e o formato JSON de saída
```

`server/registry.js` lê esses arquivos. Para chamar a IA, o `pipeline` monta o prompt de sistema assim: instruções do agente + corpo de cada skill listada em `skills:` + resumo da marca (`brand/crizztam.json`). A entrada vai como JSON no prompt do usuário e a resposta deve ser um único objeto JSON.

Validação: cada agente tem um validador em `pipeline.js`. Resposta inválida é repetida **uma vez** com a mensagem do erro. Se falhar de novo, o passo usa o modelo pronto (`server/offline.js`) e o evento sai com status `fallback` e um aviso.

## Skill = pasta

`.claude/skills/<nome>/SKILL.md` com `name`, `description` e `category` no cabeçalho (a categoria agrupa as skills na tela Equipe). Mapa completo em `docs/SKILLS.md`. É conhecimento reutilizável (regras, fórmulas, limites) que os agentes citam em `skills:`. A mesma pasta é lida pelo Claude Code.

## Provedores de IA (`server/llm.js`)

| id | como funciona |
|---|---|
| `offline` | sem IA: `server/offline.js` (um modelo por agente, mesma entrada e saída) |
| `claude-cli` | roda `claude -p --output-format json` (Claude Code logado, sem chave) |
| `anthropic` | API de mensagens, `ANTHROPIC_API_KEY` (`ANTHROPIC_BASE_URL` e `ANTHROPIC_MODEL` opcionais) |
| `openai` | API de chat, `OPENAI_API_KEY` |

Escolha: `LLM_PROVIDER` no `.env` (`auto` pega o melhor pronto) e o seletor "Quem escreve" na tela. Para adicionar um provedor novo, inclua-o em `listProviders()` e em `chat()`.

## Revisão de marca (`server/guard.js`)

`checkContent(conteudo, formato, marca)` devolve `{ aprovado, problemas, conteudo }`. Gravidades: `corrigido` (já arrumado, ex.: travessão), `bloqueio` (impede aprovar) e `aviso` (o Pedro decide). A mesma função roda na geração e a cada edição na tela (`POST /api/review`).

## Desenho dos slides (`web/render.js`)

Canvas 1080 x 1350. Um desenhista por tipo de slide (`capa`, `texto`, `lista`, `destaque`, `cta`) e três temas (`veludo`, `prata`, `ambar`). O texto se ajusta sozinho ao espaço (reduz a fonte, nunca corta). A mesma função desenha a prévia, as miniaturas e o PNG exportado. O `.zip` é montado no navegador (`web/zip.js`).

## API

| Método e rota | O que faz |
|---|---|
| `GET /api/state` | agentes, skills, marca, pilares, provedores |
| `POST /api/generate` | cria um conteúdo (resposta em NDJSON) e salva como rascunho |
| `POST /api/review` | revisão rápida de marca de um conteúdo editado |
| `GET/PUT/DELETE /api/posts[/:id]` | biblioteca |
| `GET /api/calendar` | calendário |
| `POST /api/calendar/plan` | planeja semanas (agente `planejador-editorial`) |
| `PATCH/DELETE /api/calendar/:id` | atualiza ou remove um item |

## Como estender

- **Novo agente:** crie `.claude/agents/<nome>.md`, adicione o validador em `pipeline.js`, a versão offline em `offline.js` e o passo em `createContent`.
- **Nova skill:** crie `.claude/skills/<nome>/SKILL.md` e cite no `skills:` do agente.
- **Novo pilar:** adicione em `brand/pillars.json` (nome, dor, insight, ganchos com `{tema}`, 6 pontos, temas, hashtags). Aparece sozinho na tela e no calendário.
- **Novo layout de slide:** função em `layouts` de `web/render.js`, tipo na lista `TIPOS` de `pipeline.js` e `app.js`, e documente em `arte-canvas`.

## Testes

`tests/guard.test.js` (regras de marca), `tests/pipeline.test.js` (agentes offline e com IA simulada, calendário), `tests/api.test.js` (servidor), `tests/llm.test.js` (provedores com servidores falsos), `tests/e2e.cjs` (navegador, via `scripts/e2e.mjs`).

Limitação conhecida: os provedores `anthropic`, `openai` e `claude-cli` são testados contra servidores e programas **falsos** que imitam o formato de resposta. Ainda não foram exercitados com uma conta real.
