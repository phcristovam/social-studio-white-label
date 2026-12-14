import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, readJson, slug, stamp, writeJson } from './util.js';

const POSTS = path.join(DATA_DIR, 'posts');
const CAL = path.join(DATA_DIR, 'calendar.json');

const safeId = (id) => /^[a-z0-9-]+$/.test(id);

export function savePost(post) {
  if (!post.id) post.id = `${stamp()}-${slug(post.tema)}`;
  const agora = new Date().toISOString();
  post.criadoEm = post.criadoEm || agora;
  post.atualizadoEm = agora;
  writeJson(path.join(POSTS, `${post.id}.json`), post);
  return post;
}

export function getPost(id) {
  if (!safeId(id)) return null;
  return readJson(path.join(POSTS, `${id}.json`));
}

export function deletePost(id) {
  if (!safeId(id)) return false;
  const f = path.join(POSTS, `${id}.json`);
  if (!fs.existsSync(f)) return false;
  fs.unlinkSync(f);
  return true;
}

export function listPosts() {
  if (!fs.existsSync(POSTS)) return [];
  return fs
    .readdirSync(POSTS)
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJson(path.join(POSTS, f)))
    .filter(Boolean)
    .map((p) => ({
      id: p.id,
      formato: p.formato,
      pilar: p.pilar,
      tema: p.tema,
      status: p.status,
      provider: p.provider,
      criadoEm: p.criadoEm,
      atualizadoEm: p.atualizadoEm,
      titulo: p.conteudo?.slides?.[0]?.titulo || p.conteudo?.cenas?.[0]?.tela || p.tema,
      conteudo: p.conteudo,
    }))
    .sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
}

export function getCalendar() {
  return readJson(CAL, { itens: [] });
}

export function saveCalendar(cal) {
  cal.itens.sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
  writeJson(CAL, cal);
  return cal;
}

export function addCalendarItems(novos) {
  const cal = getCalendar();
  const base = Date.now();
  novos.forEach((n, i) => {
    cal.itens.push({ id: `c${base.toString(36)}${i}`, status: 'planejado', postId: null, ...n });
  });
  return saveCalendar(cal);
}

export function patchCalendarItem(id, patch) {
  const cal = getCalendar();
  const item = cal.itens.find((i) => i.id === id);
  if (!item) return null;
  Object.assign(item, patch);
  saveCalendar(cal);
  return item;
}

export function removeCalendarItem(id) {
  const cal = getCalendar();
  const n = cal.itens.length;
  cal.itens = cal.itens.filter((i) => i.id !== id);
  saveCalendar(cal);
  return cal.itens.length < n;
}
