---
name: orquestracao-do-estudio
description: Use quando {{oResp}} pedir uma peça inteira (do briefing à aprovação) pelo Claude Code. Cadeia estrategista, redator, arte e revisão, com briefing escrito e bloqueantes.
category: Orquestração
---

# Orquestração do estúdio

Adaptada de `mp-estudio-criativo` (cadeia de 3 agentes do estúdio da Meu Patrimônio) para a equipe de {{marcaCurta}}. A mesma cadeia roda sozinha dentro do estúdio (`server/pipeline.js`) e pode rodar no Claude Code chamando os agentes de `.claude/agents` um a um.

## Quando usar a cadeia inteira
Peça nova de carrossel, reel ou post. Para peça pequena (uma legenda, uma troca de CTA), use só o agente certo e diga que pulou a cadeia.

## Sempre em sequência, nunca em paralelo
| # | Agente | Entrega | Pergunta que responde |
|---|---|---|---|
| 1 | estrategista | briefing | o que dizer e por quê |
| 2 | copywriter ou roteirista | texto ou roteiro | com quais palavras |
| 3 | diretor-de-arte (carrossel e post) ou diretor-de-video (reel) | temas e direção visual, ou plano de cenas e trilha | como se vê |
| 4 | revisor-de-marca | aprovado ou lista de problemas | pode publicar |

Rodar juntos gera três peças diferentes sobre o mesmo tema.

No reel, depois do passo 4, produza o vídeo seguindo `producao-de-reel-opuscar` (voz, trilha, render, master), em vez de entregar só o roteiro.

## Passo 0: briefing escrito
Antes de chamar qualquer agente, preencha:
```
Formato:        carrossel | reel | post
Pilar:          (id de brand/pillars.json)
Tema:           
Objetivo:       leads | autoridade | engajamento | educar
Público:        (padrão: dono de pequena ou média empresa)
Promessa permitida: método e acompanhamento, nunca resultado
Prova disponível:   (só o que existe e foi confirmado)
CTA:            um só
Fora do assunto:    gestão de redes sociais, promessa, número inventado
```
O que não souber vira `PERGUNTAR`. Nunca invente prova, número, data ou preço. Com dois `PERGUNTAR` ou mais, pare e faça **uma** pergunta {{aoResp}} com opções.

## Passando o bastão
Cole o **conteúdo inteiro** do passo anterior para o próximo agente, não um resumo (o resumo corta justamente o detalhe que faltava). Leia o resultado de verdade antes de seguir.

## Bloqueantes
- **Decisão {{doResp}}** (oferta, prazo, afirmação a confirmar): pare e pergunte.
- **Conserto entre etapas** (o texto cortou a fala que sustentava um dado): devolva ao agente dono da etapa com a correção exata, sem incomodar {{oResp}}.
- **Marca e ética** mandam sempre, mesmo contra o pedido de estilo: nada de promessa de resultado, número inventado ou oferta de gestão de redes.

## Estado em disco
Tudo fica no post salvo (`data/posts/<id>.json`): briefing, conteúdo, revisão e o log de cada agente. Ao retomar, leia o arquivo e continue de onde parou.

## Entrega {{aoResp}}
Resumo curto: o ângulo escolhido, a estrutura do conteúdo em uma linha, a ideia visual, **o que a revisão cortou** e o que ele precisa confirmar. Sem adjetivo e sem repetir o processo.

## Erros comuns
- Rodar sem briefing: o primeiro agente inventa o público e os outros herdam o erro.
- Aceitar "feito" sem abrir o arquivo.
- Mudar o texto na etapa de arte. Texto é do redator, visual é do diretor de arte.
