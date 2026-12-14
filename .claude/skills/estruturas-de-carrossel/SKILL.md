---
name: estruturas-de-carrossel
description: Use para escolher a estrutura do carrossel conforme o tipo de ideia (passo a passo, mito, funil, iceberg, comparação) e como montar com os layouts disponíveis.
category: Arte
---

# Estruturas de carrossel

Adaptada de `baoyu-infographic` (JimLiu, MIT): ali são 21 layouts de infográfico. Aqui, os que servem a carrossel de agência e como montá-los com os 5 tipos de slide do estúdio (`capa`, `texto`, `lista`, `destaque`, `cta`).

## Qual estrutura para qual ideia
| Ideia | Estrutura | Como montar hoje | Layout novo a criar |
|---|---|---|---|
| Passo a passo, método | **Progressão linear** | capa, 1 slide `texto` por passo, `lista` de resumo, CTA | linha do tempo com bolinhas numeradas |
| Mito x verdade, erro x acerto | **Comparação binária** | slides alternando `texto` (erro, tema prata) e `texto` (acerto, tema veludo) | slide dividido em duas colunas |
| Do problema à solução | **Ponte** | capa, problema, agitação, virada em `destaque`, solução, CTA (é o padrão do estúdio) | nenhum |
| Caminho do lead | **Funil** | um slide por etapa (anúncio, página, atendimento, CRM, venda) e onde vaza | funil desenhado |
| O que se vê x o que está por trás | **Iceberg** | `destaque` com "o que todo mundo vê" e depois slides do que está embaixo. Casa com "{{bordao}}" | camadas com linha d'água |
| Um objetivo ligado a vários serviços | **Hub e raios** | `lista` central e um slide por serviço | órbita (como a do site) |
| Checklist | **Lista** | `lista` com 3 a 5 itens por slide | nenhum |
| Diagnóstico rápido | **Perguntas** | cada slide uma pergunta sim ou não, fecho com `destaque` | cartão de pergunta |

## Regras
- **Escolha a estrutura antes de escrever**, pelo tipo da ideia, e diga qual no briefing.
- Uma ideia por slide. A estrutura é o que prende o leitor ao deslizar.
- Slide 2 é o que mais decide a retenção: precisa criar a necessidade de ver o 3.
- Penúltimo slide é a virada. Último é CTA, sempre.
- Alterne ritmo: depois de dois slides de texto, entre com lista ou destaque.
- Sem dado inventado: onde um infográfico mostraria número, use situação concreta.

## Para evoluir o estúdio
Cada "layout novo" acima é uma função em `web/render.js` mais um tipo na lista `TIPOS` de `server/pipeline.js` e `web/app.js`. O mais valioso primeiro: **comparação em duas colunas** e **funil**.
