# Roadmap

## Pronto (v0.1, piloto)
- Equipe de 6 agentes e 20 skills (marca, texto, arte, vídeo, revisão, pesquisa, planejamento, orquestração), no formato do Claude Code (`.claude/`)
- Criação de carrossel, reel e post estático com revisão de marca automática
- Editor visual com salvamento automático e exportação em PNG e `.zip`
- Biblioteca, calendário editorial e páginas de equipe e marca
- Provedores: modelos prontos, Claude Code logado, Anthropic, OpenAI

## Entregue depois do piloto
- Aba Tendências de mercado, carrosséis com visual de referência, botão do CTA sempre "Link na bio"
- Reel em vídeo (Lemo-Opuscar) com motion de interface, voz, trilha, sons de interface e cor predominante escolhida
- Prévia animada do reel na tela, sem gerar o vídeo
- Baixar a capa do reel (.jpg) e exportar o calendário para agenda (.ics, serve ao Google Agenda)
- Slide de comparação (hoje x com estrutura) e copy com variação (bancos por pilar, estruturas em rodízio, checagem de repetição)
- Aprovação em duas etapas já existe como rascunho e aprovado

## Próximos passos sugeridos (a combinar com o Pedro)

### Para validar logo
1. Ligar a IA de verdade (Claude Code logado ou chave) e comparar a qualidade com os modelos prontos.
2. Definir o `@` do Instagram em `brand/crizztam.json` (campo `handle`) para entrar nos slides e nos CTAs.
3. Confirmar as afirmações pendentes: "perfil verificado", "atendimento 24 horas", "8+ anos". Hoje o revisor avisa quando aparecem.
4. Fotos e cases reais (com autorização) para criar um pilar de prova social. Nada é inventado.

### Conteúdo
- Formato **Stories** (1080 x 1920) e capa de reel com título (hoje a capa é um quadro do vídeo)
- Layout de slide com foto do Pedro (precisa de foto sua, com autorização)
- Carrossel em formato LinkedIn (PDF)
- Biblioteca de ganchos que performaram (alimentada pelas métricas)

### Fluxo
- Agente **analista**: lê as métricas dos posts publicados (alcance, salvamentos, cliques) e sugere o próximo pilar. A skill `metricas-de-conteudo` já existe; falta o campo `metricas` em cada post e a tela para preencher
- Pesquisa semanal automática (`pesquisa-de-mercado`) salvando em `data/pesquisa/`
- Layouts de slide novos pedidos pelas skills: comparação em duas colunas, funil, iceberg (veja `estruturas-de-carrossel`)
- Edição guiada de reel: gerar legenda `.ass` com a marca a partir do roteiro (`edicao-reel-ffmpeg`)
- Etapa extra de aprovação (em revisão do Pedro) entre rascunho e aprovado
- Exportar o calendário direto para o ClickUp (o arquivo .ics já serve ao Google Agenda)
- Publicação automática (Instagram Graph API) depois de aprovado

### Técnico
- Exportar PNG no servidor (Chromium) para gerar sem abrir a tela
- Histórico de versões de cada post
- Publicar o estúdio online (Vercel) com login simples, para usar do celular
