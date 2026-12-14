// Roda o teste de navegador (tests/e2e.cjs) contra um servidor temporário, com pasta de dados
// descartável, para não sujar a sua biblioteca de conteúdos.
// Requer o pacote playwright-core: defina PLAYWRIGHT_CORE com o caminho dele (ou instale com "npm i -D playwright-core").
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dados = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-e2e-'));
const porta = process.env.E2E_PORT || '4399';
const prints = process.env.E2E_SHOTS || path.join(raiz, 'shots');

const servidor = spawn(process.execPath, ['server/index.js'], {
  cwd: raiz,
  env: { ...process.env, PORT: porta, STUDIO_DATA_DIR: dados, LLM_PROVIDER: 'offline' },
  stdio: 'inherit',
});

const limpar = () => {
  servidor.kill();
  fs.rmSync(dados, { recursive: true, force: true });
};

await new Promise((r) => setTimeout(r, 1500));
const teste = spawn(process.execPath, ['tests/e2e.cjs', `http://127.0.0.1:${porta}/`, prints], { cwd: raiz, stdio: 'inherit' });
teste.on('exit', (code) => {
  limpar();
  process.exit(code ?? 1);
});
