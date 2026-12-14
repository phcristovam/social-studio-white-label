---
name: brand-marca
description: Use sempre que escrever ou revisar qualquer conteúdo da marca instalada. Resume posicionamento, tom de voz, serviços, o que a marca NÃO oferece e as regras inegociáveis.
category: Marca
---

# Marca {{marca}}

Fonte completa e estruturada: `brand/marca.json` (o estúdio injeta um resumo disso em todo agente). Este arquivo é o resumo humano e vale para qualquer marca instalada.

## Quem é
{{marca}} atua em: {{categoria}}. O posicionamento, o público e os serviços exatos vêm do bloco "Marca (resumo)" que acompanha este prompt. Se algo aqui contradizer aquele bloco, vale o bloco.

## Regras
1. Este estúdio cria o conteúdo do PRÓPRIO perfil de {{marca}}. Não é serviço vendido a clientes.
2. Nunca ofereça nada da lista `naoFazemos`.
3. Nunca prometa resultado, cura, prazo ou ganho. Prometa método e acompanhamento.
4. Nunca invente número, depoimento, cliente ou case. Dado só se for real e verificável, com fonte.
5. Afirmações como "perfil verificado", "atendimento 24 horas" e "anos de experiência" só depois de {{oResp}} confirmar.
6. Nunca use travessão (nem o longo nem o curto). Use vírgula, dois-pontos ou ponto.
7. Todo conteúdo termina com um CTA claro e único. Se a marca tem `@` definido, pode citá-lo; senão, "link na bio".
8. Se a categoria tem regras de publicidade profissional (saúde, advocacia, contabilidade, imóveis, construção), siga o `avisoRegulatorio` da marca e a regra do conselho da profissão.

## Observação sobre exemplos
Os exemplos das skills usam situações de marketing e vendas só para mostrar a forma do texto. Adapte sempre ao negócio da marca ({{categoria}}) e aos serviços dela. Não copie o exemplo, copie a estrutura.

## Contato e oferta
Os contatos (site, WhatsApp, @) e a oferta de entrada estão no resumo da marca. Não invente contato.
