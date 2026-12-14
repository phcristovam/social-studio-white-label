---
name: producao-de-reel-opuscar
description: Use para transformar o roteiro do reel em vídeo pronto com o Lemo-Opuscar (filme feito em código): cenas animadas na marca, locução em português, trilha, efeitos, legenda e master em -14 LUFS. Não é só roteiro.
category: Vídeo
---

# Produção de reel com o Lemo-Opuscar

O Lemo-Opuscar é uma biblioteca de filmes feitos em código (github.com/lemomo-ai/lemo-opuscar, licença MIT). Aqui ele é o motor que transforma o roteiro em **MP4 vertical 1080 x 1920**. Sem gravação de câmera, sem banco de imagens: cada quadro é desenhado por código, com a identidade de {{marcaCurta}}.

## Como o estúdio usa
1. **Roteirista** escreve cenas (fala, tela, visual).
2. **Diretor de vídeo** define para cada cena o layout, a cor, a arte, a palavra de destaque e a trilha (campo `plano` do conteúdo).
3. Na tela do reel, o botão **Produzir vídeo** roda `server/video.js`, que monta uma pasta de projeto em `data/videos/<id>/` e chama as ferramentas da biblioteca (`$LIB`, padrão `~/lemo-opuscar`, ou a variável `OPUSCAR_DIR`).

## Pipeline (as 7 etapas)
| Etapa | O que acontece | Ferramenta |
|---|---|---|
| Preparar | copia o modelo do filme (`reel/film/`), a fonte e o logo | `server/video.js` |
| Voz | locução em português do Brasil, uma fala por cena | `core/tts/tts_zh.py` (edge-tts, voz `pt-BR-AntonioNeural` ou `pt-BR-FranciscaNeural`, precisa de internet) |
| Linha do tempo | cada cena dura o que a voz pede, nunca menos que o tempo de leitura do texto da tela | `montarLinhaDoTempo` |
| Trilha | música original sintetizada (graves, pad, notas curtas) com ducking sob a voz, whoosh nas trocas de cena, thump na virada, ding no CTA | `reel/mix.py` com `core/audio/sfx.py` |
| Imagem | renderiza quadro a quadro em Chrome sem tela, 24 fps | `core/render/video.mjs --size 1080x1920` |
| Master | junta imagem e som, loudness -14 LUFS, pico até -1 dBTP | `core/render/mux.sh` |
| Conferir | todo texto da tela precisa ficar o tempo mínimo de leitura | `core/render/readcheck.mjs` |

Entrega em `data/videos/<id>/`: `reel.mp4`, `poster.jpg`, `reel.srt`, mais o código-fonte do filme.

## Estilo do vídeo: motion de interface
O acabamento (palco, vidro, câmera, partículas, transições, som de interface) está em `motion-de-producao`. Leia antes de mexer no filme.
Referência: motions com título em caixa alta e palavra-chave em pílula, componentes de UI que se montam e se mexem (cartões, listas que ganham check, gráfico que se desenha, barras que enchem, fluxo com pulso, chat com "digitando", botão com cursor que clica) e legenda palavra por palavra. Cada cena tem um `motion`:
| Cena | Motions |
|---|---|
| gancho | `comparar` (quando o tema é "A não é B"), `funil`, `rede`, `chat`, `fluxo`, `janela`, `app`, `alvo` |
| problema | `riscar` (itens do problema são riscados e o certo ganha check) |
| virada | `grafico` (duas linhas, a boa sobe e se desenha) |
| passo | `lista` ou `progresso` (barras que enchem) |
| cta | `botao` (formulário, botão "Link na bio", cursor, clique e "Pronto") |
Textos dos componentes vêm do roteiro (frases da fala), nunca inventados. O gráfico é conceitual e traz a etiqueta "ILUSTRAÇÃO", sem número.

## Cor predominante
Na tela do reel, o seletor **Cor predominante do vídeo** define o fundo de todas as cenas: Preto Veludo, Prata Lunar, Âmbar Letreiro ou Automática (a equipe escolhe e alterna). Só a cena da virada inverte para dar impacto (âmbar sobre veludo e prata, veludo sobre âmbar). A escolha fica guardada no navegador como padrão.

## Regras de direção (valem para o roteirista e o diretor de vídeo)
- **Ritmo:** alternar rápido e lento, com um respiro. Fala curta por cena (até 18 palavras), tela com até 8 palavras.
- **Leitura:** texto na tela fica no mínimo letras ÷ 15 + 1,5 s. Se a frase for longa, a cena se alonga; prefira encurtar a frase.
- **Zonas seguras (Instagram):** texto essencial fora dos 14% de cima e dos 35% de baixo. A legenda falada fica na faixa de 58% a 66% da altura.
- **Cor:** uma cor dominante por vídeo (Preto Veludo ou Prata Lunar), a outra de contraponto, Âmbar na virada e nos acentos. Nunca criar cor fora da paleta.
- **Arte:** funil, alvo, rede, chat, fluxo, janela ou app, sempre sem número que pareça dado real.
- **Fala:** nunca ler endereço de site, só "link na bio". Sem promessa de resultado, sem número inventado, sem travessão. Escrever como se fala (a voz lê o que está escrito).
- **Fechamento:** CTA com botão "Link na bio" e pelo menos 1 s de silêncio no fim.
- **Créditos:** a biblioteca e a voz têm licenças próprias (edge-tts usa o serviço de voz da Microsoft; conferir os termos para uso comercial). A trilha e os efeitos são gerados no próprio filme.

## Estilos da biblioteca (para evoluir o visual)
A biblioteca tem 66 estilos (Swiss Motion Graphics, Dark Tech Keynote, Data Storytelling, Pictogram Motion e outros), cada um com `STYLE.md` e demo. O estilo padrão do estúdio é próprio de {{marcaCurta}} e vive em `reel/film/`. Para criar um estilo novo, siga `AGENTS.md` e `MY-STYLES.md` da biblioteca: escrever o `TREATMENT.md` antes de abrir a demo, provar o visual em quadros de teste (`core/render/still.mjs`) e só depois renderizar.

## Quando algo falha
- **Sem internet:** a locução não é gerada e o vídeo sai só com legenda e trilha, com aviso na tela.
- **Biblioteca ausente:** o estúdio mostra o comando exato para instalar (`git clone` e `setup.sh deps`).
- **Render lento:** um reel de 40 s leva alguns minutos. Só um vídeo por vez.
