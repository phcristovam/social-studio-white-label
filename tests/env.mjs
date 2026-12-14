// Carregado antes de cada arquivo de teste (node --import). Os testes usam a marca de exemplo (Crizztam) como fixture.
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
process.env.STUDIO_BRAND_DIR = path.join(aqui, 'fixtures', 'brand-crizztam');
process.env.STUDIO_ASSETS_DIR ||= fs.mkdtempSync(path.join(os.tmpdir(), 'studio-assets-'));
