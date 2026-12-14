---
name: motion-de-producao
description: Use ao dirigir ou ajustar o motion dos reels de {{marcaCurta}} para ter cara de produção: palco com luz e grade, superfícies de vidro em camadas, câmera 2.5D, easing com um overshoot, partículas com rastro, anéis de confirmação, transição por zoom e som de interface.
category: Vídeo
---

# Motion com cara de produção

Adaptada da gramática do estilo `dark-keynote` do Lemo-Opuscar (MIT) e do `living-screencast` (cursor e causa e efeito), sem copiar nome, fonte, interface ou música de terceiros. Aqui tudo é desenhado em `reel/film/film.js`, com a paleta de {{marcaCurta}}.

## O que separa "simples" de "produção"
1. **Palco, não fundo chapado.** Base na cor escolhida, brilho grande e suave fora do centro que respira, grade de 48 px (1 de cada 4 linhas mais forte), vinheta nos cantos e bokeh em 3 profundidades que se move com paralaxe. A grade e o brilho nunca se mexem sozinhos além de um drift lento: quem os desloca é a câmera.
2. **Superfícies em camadas.** Cartão com degradê de duas tonalidades, borda de 2 px com gradiente (luz no canto superior esquerdo), filete de luz no topo, sombra grande e suave. Um brilho diagonal passa uma vez ao entrar (o "sweep"). Elemento em foco ganha halo âmbar (glow), os demais escurecem um pouco (dim).
3. **Câmera 2.5D.** Cada cena empurra de 1,00 a 1,055 e desliza alguns pixels. Título, componente e cabeçalho andam juntos; a legenda fica parada, para ler bem.
4. **Easing com intenção.** Entrada com `ease-out` forte, chegada com um overshoot pequeno (`back` até 1,8) e assenta. Nada de flutuar em senoide em tudo: só o que está vivo (nós, partículas) tem drift de poucos pixels.
5. **Partículas com rastro e brilho** para mostrar fluxo (lead, mensagem, dado). Rastro de 5 a 6 pontos que somem, brilho radial atrás.
6. **Confirmação é um evento.** Quando algo termina: o check é desenhado traço a traço, um anel âmbar expande e some, o elemento pulsa uma vez. Sem isso a mudança de estado passa despercebida.
7. **Causa e efeito.** O cursor chega por curva (nunca em linha reta), aperta (escala 0,86), solta onda de clique, e só então o botão muda para "Enviado". Texto digitado aparece letra a letra com cursor piscando.
8. **Transição entre cenas é movimento de câmera**, não corte nem fade: a cena que sai se afasta com desfoque, a que entra vem de 0,93 para 1 com o foco voltando, e um flash de luz sobe e desce em 0,42 s.
9. **Título com revelação por máscara.** Cada linha sobe de dentro de uma janela recortada, a pílula da palavra-chave cresce da esquerda, e um ponto pulsa como etiqueta.
10. **Som de interface.** Todo elemento que entra faz um pop curto; clique, tecla, swipe, check (ding baixo) e whoosh no gráfico. Os sons caem nos mesmos tempos do filme (`reel/mix.py` lê o `motion` de cada cena).

## Componentes (campo `motion` de cada cena)
| motion | Como se mexe |
|---|---|
| `comparar` | planilha com célula esquecida piscando x quadro de tarefas; chave liga, cartão de usuário atravessa as colunas e vira check |
| `riscar` | notificações caem e assentam, as erradas são riscadas com traço âmbar e escurecem, a certa ganha halo, check e anel |
| `grafico` | painel com gráfico de área; a curva boa se desenha com brilho, foco acompanha, tooltip e linha guia. Etiqueta "ILUSTRAÇÃO", sem número |
| `lista` | checklist com ícone, estado "em curso" que vira "feito", check desenhado e anel |
| `progresso` | barras com degradê e brilho que corre, partícula na ponta e anel de progresso geral |
| `fluxo` | nós de vidro ligados por curvas pontilhadas, partículas com rastro, anel ao chegar em cada nó, último nó em destaque |
| `rede` | hub com ondas, nós de vidro flutuando e pacotes indo e vindo |
| `chat` | conversa com cabeçalho, "digitando...", balões com rabo e confirmação de leitura |
| `funil` | faixas de vidro, partículas que descem, as que vazam saem para o lado, conversão no fim |
| `botao` | formulário com texto digitado, cursor em curva, clique, botão com brilho que vira "Enviado" |
| `janela`, `app`, `alvo` | arte do pilar dentro de um cartão, com cursor |

## Regras que não mudam
- Só a paleta da marca. Âmbar é o acento e o único elemento que brilha; se dois elementos brilham, um está errado.
- Texto dos componentes vem da fala do roteiro, nunca inventado. Gráficos são conceituais.
- Texto essencial fora dos 14% de cima e dos 35% de baixo; legenda falada na faixa de 58% a 66%.
- Tempo de leitura de qualquer texto na tela: letras ÷ 15 + 1,5 s.
- Determinístico: sem `Math.random` nem `Date.now`; variação vem de `hash(i)`.
- Anel de confirmação só em ação concluída (check, chegada, clique). Não decore.

## Como ajustar
1. Edite o componente em `reel/film/film.js` (uma função por `motion`).
2. Confira quadros sem renderizar o vídeo: `node core/render/still.mjs <pasta> <t...> --size 1080x1920` na biblioteca. Olhe cada cena nas 3 cores (veludo, prata, âmbar) e no instante em que o elemento está mais cheio.
3. Cuidado com âmbar sobre âmbar (some) e superfície clara sobre prata (precisa de sombra e borda).
4. Rode `npm test` e produza um reel completo antes de dizer que está pronto.
