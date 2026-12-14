---
name: arte-canvas
description: Use ao definir ou ajustar o visual dos slides de {{marcaCurta}}. Temas de cor, layouts por tipo de slide, tipografia e como o renderizador em canvas (web/render.js) desenha o PNG final.
category: Arte
---

# Arte dos slides (canvas)

## Formato
1080 x 1350 px (4:5), o melhor ocupante de feed. O mesmo código (`web/render.js`) desenha a prévia na tela e o PNG exportado.

## Temas
| Tema | Fundo | Texto | Quando |
|---|---|---|---|
| `veludo` | #18151D | Prata #D8D5DE | Cor dominante em cerca de 2 de 3 carrosséis |
| `prata` | #D8D5DE | Tinta #1A1720 | Cor dominante nos outros carrosséis (inverte a predominância) |
| `ambar` | #FFB21E | Tinta #1A1720 | Só a virada (destaque), no máximo 2 slides |

Cada carrossel tem UMA cor dominante (veludo ou prata) na capa, no CTA e em cerca de 2 de cada 3 slides. A outra entra de contraponto, nunca em dois slides seguidos. Em fundo prata e âmbar o destaque do título vira marcador (faixa de âmbar ou veludo atrás do texto), porque âmbar como texto sobre prata não tem contraste.

## Layouts (definidos pelo tipo do slide)
Referência: carrosséis com arte grande no topo esmaecendo para a cor de fundo, título pesado em duas cores, rótulo pequeno, "ARRASTE" no pé. Sem fotos, a arte é desenhada no canvas.
- `capa`: arte do pilar (funil, alvo, rede, chat, janela, app, fluxo) no topo sobre grade de pontos, título em duas cores, barra de destaque, subtítulo, progresso e "ARRASTE".
- `texto`: duas variantes que se alternam. A: número fantasma, título, parágrafo em painel com filete âmbar e mini arte no vazio. B: bloco superior com a cor invertida e número gigante, título e parágrafo.
- `lista`: cartões com ícone de check, primeiro item em destaque.
- `fluxo`: passos numerados ligados por setas, último passo em destaque.
- `funil`: faixas que afunilam, a última em destaque.
- `comparacao`: duas colunas lado a lado, esquerda apagada com X (o jeito de hoje), direita em destaque com check (o jeito com estrutura). Cada item é `hoje | com estrutura`; `texto` guarda os títulos das colunas. Rótulo âmbar sobre prata usa a tinta.
- `destaque`: aspas gigantes, frase de impacto e seta larga no pé.
- `cta`: anéis, título, botão retangular de cantos suaves com seta, site e WhatsApp.
- Rodapé de todos: barras de progresso, marca e "ARRASTE".

## Tipografia
Archivo 800 nos títulos, Manrope nos textos. O renderizador reduz o corpo da fonte até o texto caber, nunca corta.

## Assinatura visual
Título em duas cores (a segunda parte em âmbar, ou em marcador no fundo prata e âmbar) e filete âmbar. Âmbar é acento: 10% da peça. Gráficos são conceituais: nunca desenhe barras ou números que pareçam dado real.

## Para evoluir
Novos layouts entram em `web/render.js` (função por tipo) e o tipo entra na lista do `copywriter`. Nunca criar cor nova fora da paleta.
