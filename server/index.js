import { loadEnv } from './util.js';
import { createServer } from './app.js';

loadEnv();

const port = Number(process.env.PORT) || 4300;
createServer().listen(port, '127.0.0.1', () => {
  console.log(`Social Studio rodando em http://127.0.0.1:${port}/`);
});
