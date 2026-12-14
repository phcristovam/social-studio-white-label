import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const { chat, listProviders, resolveProvider, resetProviderCache } = await import('../server/llm.js');

/** Servidor falso que imita a API da Anthropic e da OpenAI e guarda o que recebeu. */
async function apiFalsa() {
  const recebidos = [];
  const srv = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => (raw += d));
    req.on('end', () => {
      recebidos.push({ url: req.url, headers: req.headers, body: JSON.parse(raw) });
      res.setHeader('content-type', 'application/json');
      if (req.url === '/v1/messages') {
        if (req.headers['x-api-key'] === 'chave-ruim') {
          res.statusCode = 401;
          return res.end(JSON.stringify({ error: { message: 'chave inválida' } }));
        }
        return res.end(JSON.stringify({ content: [{ type: 'text', text: '{"ok":"anthropic"}' }] }));
      }
      res.end(JSON.stringify({ choices: [{ message: { content: '{"ok":"openai"}' } }] }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { srv, recebidos, url: `http://127.0.0.1:${srv.address().port}` };
}

test('anthropic: monta a requisição certa e lê o texto da resposta', async () => {
  const f = await apiFalsa();
  process.env.ANTHROPIC_API_KEY = 'chave-boa';
  process.env.ANTHROPIC_BASE_URL = f.url;
  try {
    const out = await chat('anthropic', { system: 'SISTEMA', user: 'USUARIO' });
    assert.equal(out, '{"ok":"anthropic"}');
    const r = f.recebidos[0];
    assert.equal(r.headers['x-api-key'], 'chave-boa');
    assert.equal(r.headers['anthropic-version'], '2023-06-01');
    assert.equal(r.body.system, 'SISTEMA');
    assert.deepEqual(r.body.messages, [{ role: 'user', content: 'USUARIO' }]);
    assert.ok(r.body.max_tokens > 0 && r.body.model);
    process.env.ANTHROPIC_API_KEY = 'chave-ruim';
    await assert.rejects(chat('anthropic', { system: 's', user: 'u' }), /401.*chave inválida/);
  } finally {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_BASE_URL;
    f.srv.close();
  }
});

test('openai: monta a requisição certa e lê o texto da resposta', async () => {
  const f = await apiFalsa();
  process.env.OPENAI_API_KEY = 'sk-teste';
  process.env.OPENAI_BASE_URL = f.url;
  try {
    assert.equal(await chat('openai', { system: 'S', user: 'U' }), '{"ok":"openai"}');
    const r = f.recebidos[0];
    assert.equal(r.headers.authorization, 'Bearer sk-teste');
    assert.deepEqual(r.body.messages.map((m) => m.role), ['system', 'user']);
  } finally {
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_BASE_URL;
    f.srv.close();
  }
});

test('provedores: sem chave só o offline está pronto, e o padrão é offline', async () => {
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;
  const antes = process.env.PATH;
  process.env.PATH = os.tmpdir(); // garante que não existe "claude" no caminho
  resetProviderCache();
  try {
    const { providers, padrao } = await listProviders();
    assert.equal(padrao, 'offline');
    assert.deepEqual(providers.filter((p) => p.ready).map((p) => p.id), ['offline']);
    assert.equal(await resolveProvider('anthropic'), 'offline', 'provedor indisponível cai para o padrão');
  } finally {
    process.env.PATH = antes;
    resetProviderCache();
  }
});

test('provedores: chave de API liga o provedor e vira o padrão no modo automático', async () => {
  process.env.ANTHROPIC_API_KEY = 'x';
  delete process.env.LLM_PROVIDER;
  const antes = process.env.PATH;
  process.env.PATH = os.tmpdir(); // sem "claude" no caminho: o Claude Code real também aceitaria essa chave
  resetProviderCache();
  try {
    const { padrao } = await listProviders();
    assert.equal(padrao, 'anthropic');
    assert.equal(await resolveProvider('offline'), 'offline', 'o usuário ainda pode escolher offline');
    process.env.LLM_PROVIDER = 'offline';
    assert.equal((await listProviders()).padrao, 'offline');
  } finally {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.LLM_PROVIDER;
    process.env.PATH = antes;
    resetProviderCache();
  }
});

test('claude-cli: detecta login e lê o resultado (usando um "claude" falso no PATH)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-falso-'));
  const shim = path.join(dir, 'shim.cjs');
  fs.writeFileSync(
    shim,
    `const a = process.argv.slice(2);
if (a[0] === 'auth') { console.log(JSON.stringify({ loggedIn: true, authMethod: 'oauth' })); process.exit(0); }
let input = ''; process.stdin.on('data', d => input += d);
process.stdin.on('end', () => {
  if (!a.includes('-p') || !a.includes('json')) { console.log(JSON.stringify({ is_error: true, result: 'args errados ' + a.join(' ') })); return; }
  if (input.includes('FALHAR')) { console.log(JSON.stringify({ is_error: true, result: 'sessão expirada' })); return; }
  console.log(JSON.stringify({ type: 'result', is_error: false, result: '{"eco":' + JSON.stringify(input.length > 5) + '}' }));
});`,
  );
  const exe = process.platform === 'win32' ? path.join(dir, 'claude.cmd') : path.join(dir, 'claude');
  fs.writeFileSync(exe, process.platform === 'win32' ? `@echo off\r\nnode "${shim}" %*\r\n` : `#!/bin/sh\nexec node "${shim}" "$@"\n`);
  if (process.platform !== 'win32') fs.chmodSync(exe, 0o755);
  const antes = process.env.PATH;
  process.env.PATH = `${dir}${path.delimiter}${antes}`;
  delete process.env.LLM_PROVIDER;
  resetProviderCache();
  try {
    const { providers, padrao } = await listProviders();
    assert.equal(providers.find((p) => p.id === 'claude-cli').ready, true);
    assert.equal(padrao, 'claude-cli');
    assert.equal(await chat('claude-cli', { system: 'S', user: 'U' }), '{"eco":true}');
    await assert.rejects(chat('claude-cli', { system: 'S', user: 'FALHAR' }), /sessão expirada/);
  } finally {
    process.env.PATH = antes;
    resetProviderCache();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
