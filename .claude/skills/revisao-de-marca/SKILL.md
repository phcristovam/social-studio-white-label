---
name: revisao-de-marca
description: Use para revisar conteúdo de {{marcaCurta}} antes de aprovar. Lista as checagens automáticas do estúdio (server/guard.js) e as checagens humanas de tom, clareza e posicionamento.
category: Revisão
---

# Revisão de marca

## Repetição (aviso)
O guard avisa quando dois slides ou cenas dizem quase a mesma coisa, quando o bordão "{{bordao}}" aparece mais de uma vez na peça e quando a abertura é igual à de um post recente. Não bloqueia, mas peça ao redator para trocar uma das ideias.

## Checagens automáticas (código em `server/guard.js`)
| Regra | Gravidade | O que pega |
|---|---|---|
| travessão | corrigido sozinho | qualquer travessão longo ou curto, trocado por vírgula |
| promessa | bloqueio | "garantido", "100%", "dobrar vendas", "sem risco", "milagre" |
| url-falada | bloqueio | endereço de site dentro da fala de um reel |
| numero | aviso | "%", "R$" e "x vezes" (só com fonte real) |
| posicionamento | aviso | gestão de redes sociais, calendário de postagens |
| afirmacao | aviso | "perfil verificado", "24 horas", "8+ anos" (confirmar antes) |
| tamanho | aviso | título, texto, legenda ou duração acima do limite |
| cta | aviso | último slide ou cena sem chamada para ação |
| hashtags | aviso | menos de 3 ou mais de 10 |
| tom | aviso | exclamações e emojis em excesso |

## Checagens humanas (para o agente revisor)
1. Soa como {{marcaCurta}}: direto, consultivo, sóbrio.
2. A ideia central aparece em 5 segundos.
3. Nada contradiz "{{bordao}}".
4. Nenhuma promessa sutil de resultado.
5. CTA único. Legenda complementa os slides.
6. Fatos que dependem de confirmação {{doResp}} estão sinalizados.

## Como reportar
Específico: onde está o problema, por que é um problema e a frase de substituição sugerida. Bloqueio impede aprovar; aviso {{oResp}} decide.
