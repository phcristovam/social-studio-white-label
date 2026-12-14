# Social Studio (white label)

Estúdio de criação de conteúdo para Instagram: gera **carrosséis**, **reels em vídeo** e **posts** na identidade de qualquer empresa. Uma equipe de agentes de IA (estrategista, copywriter, roteirista, diretor de arte, diretor de vídeo, revisor de marca e planejador editorial) trabalha com skills de copy, arte e motion, e o revisor automático confere as regras da marca.

Funciona sem IA (modelos prontos por categoria) e fica melhor com IA (Claude Code logado, chave Anthropic ou OpenAI).

## Instalação (3 passos)
1. Instale o [Node.js 20 ou mais novo](https://nodejs.org).
2. Dê dois cliques em `iniciar.bat` (Windows) ou rode `npm start` (qualquer sistema). O navegador abre em http://127.0.0.1:4300/.
3. Na primeira abertura aparece o **assistente de instalação**. Ele pergunta:
   - **Empresa:** nome, responsável, site, WhatsApp, @ do Instagram, slogan;
   - **Logo:** envio do arquivo (PNG, JPG, WEBP ou SVG), com remoção do fundo branco; sem logo, usa as iniciais;
   - **Identidade visual:** 3 cores (escura, clara e destaque) ou paleta pronta, e o par de fontes;
   - **Categoria e serviços:** cada serviço vira um pilar de conteúdo; opcional, o que a empresa NÃO oferece e a oferta de entrada.

Dá para refazer tudo depois em **Marca e pilares > Refazer a configuração da marca**.

## O que o assistente gera
- `brand/marca.json`: dados, tom de voz, regras, termos proibidos e identidade visual da empresa.
- `brand/pillars.json`: pilares de conteúdo (um por serviço, mais "Como trabalhamos" e "Dúvidas de quem vai contratar").
- `web/assets/marca/`: logo e fontes da empresa.

Esses arquivos são da instalação de cada cliente e ficam fora do Git (`.gitignore`).

## Categorias já incluídas
Marketing, saúde e clínicas, odontologia, advocacia, contabilidade, imobiliária, educação, beleza e estética, alimentação, tecnologia, arquitetura e construção, varejo e outros. As áreas reguladas (saúde, odontologia, advocacia, contabilidade, imobiliária, construção) trazem um aviso para conferir as regras do conselho da profissão e termos proibidos próprios. Isso é um lembrete, não orientação jurídica.

## Reels em vídeo
O vídeo (voz, trilha, efeitos, legenda e motion na identidade da marca) é produzido com o [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) (MIT). Instale a biblioteca em `~/lemo-opuscar` (ou aponte `OPUSCAR_DIR`) e o botão "Produzir vídeo" fica ativo. A locução usa internet.

## Desenvolvimento
- `npm test` roda a suíte. Os testes usam uma marca de exemplo em `tests/fixtures/brand-crizztam/`.
- Variáveis úteis: `STUDIO_BRAND_DIR` (onde ficam `marca.json` e `pillars.json`), `STUDIO_ASSETS_DIR`, `STUDIO_DATA_DIR`.
- Os textos de agentes e skills (`.claude/`) usam marcadores como `{{marca}}`, `{{marcaCurta}}` e `{{oResp}}`, trocados pelos dados da marca instalada.
- O estúdio escuta só em `127.0.0.1`. Se for hospedado online, coloque login antes: o assistente não tem autenticação.

## Estado atual
Código do assistente, gerador de pilares, visual configurável e troca de marcadores prontos e testados por unidade. Ainda falta validar o assistente de ponta a ponta no navegador e atualizar `CLAUDE.md` e `docs/` (herdados do projeto original).
