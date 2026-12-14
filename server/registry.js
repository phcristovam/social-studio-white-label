import fs from 'node:fs';
import { carregarMarca } from './marca.js';
import path from 'node:path';
import { ROOT, readJson } from './util.js';

const AGENTS_DIR = path.join(ROOT, '.claude', 'agents');
const SKILLS_DIR = path.join(ROOT, '.claude', 'skills');

/** Lê o bloco de metadados (frontmatter) de um arquivo .md. */
export function parseMarkdown(text) {
  const m = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: text.trim() };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i < 1) continue;
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: m[2].trim() };
}

export function loadSkills() {
  if (!fs.existsSync(SKILLS_DIR)) return [];
  return fs
    .readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const file = path.join(SKILLS_DIR, d.name, 'SKILL.md');
      if (!fs.existsSync(file)) return null;
      const { meta, body } = parseMarkdown(fs.readFileSync(file, 'utf8'));
      return { id: meta.name || d.name, description: meta.description || '', category: meta.category || 'Outras', body, file: path.relative(ROOT, file).replace(/\\/g, '/') };
    })
    .filter(Boolean);
}

export function loadAgents() {
  if (!fs.existsSync(AGENTS_DIR)) return [];
  return fs
    .readdirSync(AGENTS_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const file = path.join(AGENTS_DIR, f);
      const { meta, body } = parseMarkdown(fs.readFileSync(file, 'utf8'));
      const id = meta.name || f.replace(/\.md$/, '');
      const title = (body.match(/^#\s+(.+)$/m) || [null, id])[1];
      return {
        id,
        title,
        description: meta.description || '',
        model: meta.model || '',
        skills: (meta.skills || '').split(',').map((s) => s.trim()).filter(Boolean),
        body,
        file: path.relative(ROOT, file).replace(/\\/g, '/'),
      };
    });
}

export function loadBrand(dir) {
  return carregarMarca(dir);
}

/** Troca os marcadores dos textos de agentes e skills pelos dados da marca instalada. */
export function aplicarMarca(texto, marca = {}) {
  const nome = marca.nome || 'a marca';
  const curto = marca.nomeCurto || nome;
  const resp = marca.responsavel || 'o responsável';
  const primeiro = resp.split(' ')[0];
  return String(texto ?? '')
    .replaceAll('{{marca}}', nome)
    .replaceAll('{{marcaCurta}}', curto)
    .replaceAll('{{responsavel}}', resp)
    .replaceAll('{{responsavelCurto}}', marca.responsavel ? primeiro : 'o responsável')
    .replaceAll('{{oResp}}', marca.responsavel || 'o responsável')
    .replaceAll('{{doResp}}', marca.responsavel ? `de ${marca.responsavel}` : 'do responsável')
    .replaceAll('{{aoResp}}', marca.responsavel ? `a ${marca.responsavel}` : 'ao responsável')
    .replaceAll('{{categoria}}', marca.categoriaNome || 'negócio')
    .replaceAll('{{bordao}}', marca.bordao || '');
}

/** Prompt de sistema de um agente: instruções + skills + resumo da marca. */
export function buildSystemPrompt(agent, skills, brand) {
  const skillText = agent.skills
    .map((id) => skills.find((s) => s.id === id))
    .filter(Boolean)
    .map((s) => `### Skill: ${s.id}\n${aplicarMarca(s.body, brand.marca)}`)
    .join('\n\n');
  const b = brand.marca;
  const resumo = {
    nome: b.nome,
    posicionamento: b.posicionamento,
    bordao: b.bordao,
    tom: b.tom,
    servicos: b.servicos,
    naoFazemos: b.naoFazemos,
    regras: b.regras,
    termosProibidos: b.termosProibidos,
  };
  return [
    `Você é o agente "${agent.id}" do estúdio de conteúdo de ${b.nome}.`,
    aplicarMarca(agent.body, b),
    skillText && `## Skills que você domina\n${skillText}`,
    `## Marca (resumo)\n${JSON.stringify(resumo, null, 2)}`,
    '## Formato da resposta\nResponda SOMENTE com um objeto JSON válido, sem texto antes ou depois e sem cercas de código. Nunca use travessão.',
  ]
    .filter(Boolean)
    .join('\n\n');
}
