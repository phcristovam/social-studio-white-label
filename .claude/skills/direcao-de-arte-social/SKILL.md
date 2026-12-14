---
name: direcao-de-arte-social
description: Use para especificar o visual de posts, carrosséis e reels de {{marcaCurta}}: metáfora central, medidas, contraste, zonas seguras e checagem visual obrigatória.
category: Arte
---

# Direção de arte para social

Adaptada de `mp-agente-arte` (direção de arte do estúdio da Meu Patrimônio) e de `claude-design` e `frontend-design`, usando a identidade de {{marcaCurta}} (Preto Veludo, Prata Lunar, Âmbar Letreiro).

## Uma metáfora central, paga no fim
Escolha **um** objeto concreto das palavras-chave visuais do texto (funil, relógio, balão de mensagem, formulário, letreiro aceso) e carregue do primeiro ao último slide, com pagamento no CTA. Uma metáfora nova por slide parece colagem. Objetos que combinam com a marca: **letreiro** (o âmbar é a luz que acende), **trilho ou caminho** (estrutura), **funil**.

## Direção precisa, nunca em adjetivo
"Moderno, clean, impactante" não é executável. Escreva hex, px, segundos e nome do arquivo.

## Medidas
| Formato | Tamanho | Observações |
|---|---|---|
| Carrossel e post | 1080 x 1350 (4:5) | margem lateral de 96 px (cobre o recorte 3:4 do grid do perfil) |
| Stories e reel | 1080 x 1920 (9:16) | evitar texto nos 14% de cima e nos 35% de baixo (interface do app e legenda) |
| Quadrado | 1080 x 1080 | só quando o canal exigir |

## Tipografia no canvas final
Título Archivo 800: 72 a 108 px na capa, 56 a 84 px nos demais. Texto Manrope: 36 a 46 px, nunca abaixo de 30. Linhas de até 20 palavras. O renderizador reduz a fonte até caber; se precisar reduzir muito, o texto está longo demais, corte o texto.

## Cor e contraste
- 60% Preto Veludo, 30% Prata Lunar, 10% Âmbar Letreiro.
- Texto corrido com contraste mínimo de 4.5:1. Âmbar sobre veludo passa; âmbar sobre prata NÃO, use tinta `#1A1720`.
- Âmbar é acento (barra, marcador, botão). Fundo âmbar só em 1 ou 2 slides por peça.

## Imagem
- **Não gerar a peça final por IA de imagem:** texto em português sai errado e o logo não reproduz. IA ou banco servem para a FOTO, o layout é feito no renderizador com fonte real.
- Foto {{doResp}}: fundo escuro ou neutro, luz de janela, nunca recortada com borda serrilhada.
- Ícones: um só estilo de traço (outline). Nunca emoji.

## Variação de verdade
Variação de layout muda o eixo de leitura, o peso do bloco principal ou a posição do elemento. Trocar só a cor não conta.

## Checagem visual obrigatória
O canvas não avisa quando algo não cabe. Antes de aprovar, olhe:
- [ ] Título inteiro visível, sem sobrar linha fora do slide
- [ ] Rodapé com logo e contador completos
- [ ] Contraste legível no celular (reduza a prévia a 300 px de largura)
- [ ] Slide 1 funciona sozinho como miniatura do grid
- [ ] Nenhum slide sem um ponto focal claro
