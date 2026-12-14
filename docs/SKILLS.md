# Mapa de skills

O estúdio tem **7 agentes** e **23 skills**. Cada skill é uma pasta em `.claude/skills/<nome>/SKILL.md`; cada agente lista as suas no campo `skills:` do próprio arquivo em `.claude/agents/`. Ao chamar a IA, o estúdio coloca no prompt do agente as instruções dele mais o texto completo de cada skill dele (teste automático confere isso).

## Por função

| Função | Skill | Quem usa | De onde veio |
|---|---|---|---|
| **Marca** | `brand-marca` | todos | própria (site e guia de marca) |
| **Pesquisa e ideias** | `ideacao-de-pautas` | estrategista, planejador | adaptada de `creative-ideation` (SHL0MS, MIT) |
| | `pesquisa-de-mercado` | estrategista, planejador | adaptada de `competitor-news-monitor` |
| **Texto** | `angulos-e-ganchos` | estrategista, copywriter | adaptada de `mp-agente-copy` |
| | `frameworks-de-copy` | estrategista, copywriter, roteirista | adaptada de `sw-copywriting` |
| | `carrossel-instagram` | copywriter | própria |
| | `post-estatico` | copywriter | própria |
| | `legenda-e-hashtags` | estrategista, copywriter, roteirista | própria |
| | `seo-e-descoberta` | copywriter, roteirista | adaptada de `seo-content` (AgriciDaniel, MIT) |
| | `variacao-e-repeticao` | estrategista, copywriter, roteirista, revisor | própria: rodízio de estruturas, ganchos e aberturas, e checagem contra os posts recentes |
| | `voz-humana` | copywriter, roteirista, revisor | adaptada de `humanizer` (blader, MIT), em português |
| **Arte** | `arte-canvas` | diretor de arte | própria (descreve `web/render.js`) |
| | `direcao-de-arte-social` | diretor de arte | adaptada de `mp-agente-arte`, `claude-design`, `frontend-design` |
| | `estruturas-de-carrossel` | copywriter, diretor de arte | adaptada de `baoyu-infographic` (JimLiu, MIT) |
| **Vídeo** | `reel-roteiro` | roteirista | própria, com a conta de tempo de `mp-agente-roteiro` |
| | `edicao-reel-ffmpeg` | roteirista, diretor de vídeo | adaptada de `ffmpeg-video-editing` e `editar-ads-simples` |
| | `motion-de-producao` | diretor de vídeo | própria, adaptada da gramática do `dark-keynote` e do `living-screencast` (Lemo-Opuscar, MIT) |
| | `producao-de-reel-opuscar` | roteirista, diretor de vídeo | própria, sobre o Lemo-Opuscar (MIT): filme em código com locução, trilha, efeitos e master |
| **Revisão** | `revisao-de-marca` | revisor | própria (descreve `server/guard.js`) |
| | `verificacao-de-fatos` | estrategista, revisor | adaptada de `grounded-citations` |
| **Planejamento** | `calendario-editorial` | planejador | própria |
| | `metricas-de-conteudo` | planejador | própria |
| **Orquestração** | `orquestracao-do-estudio` | Claude Code (cadeia inteira) | adaptada de `mp-estudio-criativo` |

## Por agente

| Agente | Skills |
|---|---|
| estrategista | variacao-e-repeticao, brand-marca, ideacao-de-pautas, angulos-e-ganchos, frameworks-de-copy, verificacao-de-fatos, pesquisa-de-mercado, legenda-e-hashtags |
| copywriter | variacao-e-repeticao, brand-marca, carrossel-instagram, post-estatico, estruturas-de-carrossel, frameworks-de-copy, angulos-e-ganchos, voz-humana, legenda-e-hashtags, seo-e-descoberta |
| roteirista | variacao-e-repeticao, brand-marca, reel-roteiro, frameworks-de-copy, voz-humana, legenda-e-hashtags, seo-e-descoberta, edicao-reel-ffmpeg, producao-de-reel-opuscar |
| diretor-de-video | brand-marca, reel-roteiro, producao-de-reel-opuscar, motion-de-producao, direcao-de-arte-social, arte-canvas, edicao-reel-ffmpeg, voz-humana |
| diretor-de-arte | brand-marca, arte-canvas, direcao-de-arte-social, estruturas-de-carrossel |
| revisor-de-marca | variacao-e-repeticao, brand-marca, revisao-de-marca, voz-humana, verificacao-de-fatos |
| planejador-editorial | brand-marca, calendario-editorial, ideacao-de-pautas, pesquisa-de-mercado, metricas-de-conteudo |

## O que foi adaptado e o que ficou de fora

As skills "adaptadas" foram **reescritas** para a Crizztam (português, sem travessão, sem regra de outra marca), não copiadas. Ficaram de fora de propósito as skills específicas da Meu Patrimônio (marca verde, regras de compliance financeiro, MP PRO), porque misturariam duas identidades e duas regras de conteúdo.

Podem entrar depois, se fizer sentido: `pdf` e `docx` (carrossel em PDF para LinkedIn), `google-workspace` (calendário no Google Agenda), `mp-clickup` (tarefas) trocado por uma versão Crizztam, `mp-ga4-analytics` e `mp-meta-ads-report` (puxar métricas reais), `voicestudio-local-tts` (locução em off), `landing-page-lead-capture` (destino do CTA).

## Como mudar ou criar uma skill

1. Edite o `SKILL.md`. Cabeçalho obrigatório: `name` (igual ao nome da pasta), `description` (quando usar, em uma frase) e `category`.
2. Para um agente passar a usar a skill, acrescente o nome no `skills:` dele.
3. Rode `npm test`: os testes avisam se uma skill citada não existe, está vazia, sem categoria ou tem travessão.
4. Reinicie o estúdio (`Ctrl+C` e `npm start`) para ler os arquivos de novo.
