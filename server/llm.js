import { spawn } from 'node:child_process';
import os from 'node:os';

/**
 * Provedores de IA. Todos recebem (system, user) e devolvem texto.
 *  - offline    : sem IA, usa os modelos prontos (server/offline.js). Sempre disponível.
 *  - claude-cli : usa o Claude Code instalado e logado nesta máquina (sem chave de API).
 *  - anthropic  : API da Anthropic (ANTHROPIC_API_KEY).
 *  - openai     : API da OpenAI (OPENAI_API_KEY).
 */

let cliCache = { at: 0, ready: false, reason: '' };

export function resetProviderCache() {
  cliCache = { at: 0, ready: false, reason: '' };
}

function run(cmd, args, { input, timeout = 120000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      shell: process.platform === 'win32',
      cwd: os.tmpdir(),
      windowsHide: true,
    });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Tempo esgotado (${timeout / 1000}s) ao chamar ${cmd}`));
    }, timeout);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, out, err });
    });
    if (input) child.stdin.write(input);
    child.stdin.end();
  });
}

async function claudeCliStatus() {
  if (Date.now() - cliCache.at < 60000) return cliCache;
  try {
    const { out } = await run('claude', ['auth', 'status'], { timeout: 15000 });
    const j = JSON.parse(out);
    cliCache = { at: Date.now(), ready: !!j.loggedIn, reason: j.loggedIn ? '' : 'Claude Code instalado, mas sem login. Rode "claude" no terminal e entre na sua conta.' };
  } catch {
    cliCache = { at: Date.now(), ready: false, reason: 'Claude Code não encontrado neste computador.' };
  }
  return cliCache;
}

export async function listProviders() {
  const cli = await claudeCliStatus();
  const list = [
    { id: 'offline', label: 'Modelos prontos (sem IA)', ready: true, reason: '' },
    { id: 'claude-cli', label: 'Claude (conta logada no Claude Code)', ready: cli.ready, reason: cli.reason },
    { id: 'anthropic', label: 'Claude (chave de API)', ready: !!process.env.ANTHROPIC_API_KEY, reason: process.env.ANTHROPIC_API_KEY ? '' : 'Defina ANTHROPIC_API_KEY no arquivo .env' },
    { id: 'openai', label: 'OpenAI (chave de API)', ready: !!process.env.OPENAI_API_KEY, reason: process.env.OPENAI_API_KEY ? '' : 'Defina OPENAI_API_KEY no arquivo .env' },
  ];
  const wanted = (process.env.LLM_PROVIDER || 'auto').toLowerCase();
  let padrao = 'offline';
  if (wanted !== 'auto' && list.find((p) => p.id === wanted)?.ready) padrao = wanted;
  else if (wanted === 'auto') padrao = list.find((p) => p.id !== 'offline' && p.ready)?.id || 'offline';
  return { providers: list, padrao };
}

export async function resolveProvider(requested) {
  const { providers, padrao } = await listProviders();
  if (!requested || requested === 'auto') return padrao;
  const p = providers.find((x) => x.id === requested);
  return p?.ready ? requested : padrao;
}

export async function chat(provider, { system, user }) {
  if (provider === 'claude-cli') {
    const { out, err, code } = await run('claude', ['-p', '--output-format', 'json', '--max-turns', '1'], {
      input: `${system}\n\n---\n\n${user}`,
      timeout: 180000,
    });
    let j;
    try {
      j = JSON.parse(out);
    } catch {
      throw new Error(`Claude Code devolveu algo ilegível (código ${code}). ${err.slice(0, 200)}`);
    }
    if (j.is_error) throw new Error(`Claude Code: ${j.result || 'erro'}`);
    return String(j.result || '');
  }

  if (provider === 'anthropic') {
    const res = await fetch(`${process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'}/v1/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
        max_tokens: 4096,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${j.error?.message || 'erro'}`);
    return (j.content || []).map((b) => b.text || '').join('');
  }

  if (provider === 'openai') {
    const res = await fetch(`${process.env.OPENAI_BASE_URL || 'https://api.openai.com'}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4.1',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        response_format: { type: 'json_object' },
      }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${j.error?.message || 'erro'}`);
    return j.choices?.[0]?.message?.content || '';
  }

  throw new Error(`Provedor desconhecido: ${provider}`);
}

/** Extrai o primeiro objeto JSON de um texto (aceita cercas de código e texto em volta). */
export function extractJson(text) {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const start = s.indexOf('{');
  if (start < 0) throw new Error('Resposta sem JSON');
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return JSON.parse(s.slice(start, i + 1));
  }
  throw new Error('JSON incompleto na resposta');
}
