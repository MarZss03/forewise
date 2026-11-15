// Forewise server: static files + three JSON routes. No dependencies.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, ask, alternatives, resolve, categoryOf, trimProduct } from './lib/forewise.mjs';
import { recordCheck, recordAsk, insightsFor } from './lib/insights.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const PORT = Number(process.env.PORT || 5180);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };

const cache = new Map();
const cached = (key, ms, fn) => {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.value;
  const value = fn().catch((e) => { cache.delete(key); throw e; });
  cache.set(key, { at: Date.now(), value });
  return value;
};

function readHome(q) {
  const n = (v, d) => (Number.isFinite(Number(v)) && v !== '' ? Number(v) : d);
  return {
    city: (q.get('city') || 'Vancouver').slice(0, 60),
    region: (q.get('region') || 'BC').slice(0, 4).toUpperCase(),
    floor: Math.min(40, Math.max(1, n(q.get('floor'), 1))),
    elevator: q.get('elevator') === '1',
    assemble: q.get('assemble') === 'no' ? 'no' : 'yes',
    wash: q.get('wash') === 'warm' ? 'warm' : 'cold',
    stove: ['induction', 'gas', 'electric'].includes(q.get('stove')) ? q.get('stove') : 'electric',
    dishwasher: q.get('dishwasher') === 'no' ? 'no' : 'yes',
    cupholder: q.get('cupholder') === 'no' ? 'no' : 'yes',
    sensitive: q.get('sensitive') === 'yes' ? 'yes' : 'no',
    forwho: q.get('forwho') === 'collector' ? 'collector' : 'child',
    custom: q.getAll('c').map((s) => s.trim().slice(0, 60)).filter(Boolean).slice(0, 6),
    dry: q.get('dry') === 'hang' ? 'hang' : 'tumble_low',
  };
}

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};

async function body(req) {
  let s = '';
  for await (const c of req) { s += c; if (s.length > 20_000) throw new Error('Body too large'); }
  return JSON.parse(s || '{}');
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/check') {
      const input = url.searchParams.get('url')?.trim();
      if (!input || !/^https?:\/\/|^gid:\/\/shopify\//.test(input)) return send(res, 400, { error: 'Paste a product link that starts with https://' });
      const home = readHome(url.searchParams);
      const key = `check:${input}:${JSON.stringify(home)}`;
      const report = await cached(key, 10 * 60_000, () => check(input, home));
      // Shopper checks feed the merchant's insights; the merchant page's own probe doesn't.
      if (url.searchParams.get('probe') !== '1') recordCheck(report, home, input);
      return send(res, 200, report);
    }
    if (url.pathname === '/api/resolve') {
      const input = url.searchParams.get('url')?.trim();
      if (!input || !/^https?:\/\//.test(input)) return send(res, 400, { error: 'Paste a product link that starts with https://' });
      const home = readHome(url.searchParams);
      const out = await cached(`resolve:${input}`, 10 * 60_000, async () => {
        const { product, variant } = await resolve(input, home);
        return { category: categoryOf(product), product: trimProduct(product, variant) };
      });
      return send(res, 200, out);
    }
    if (url.pathname === '/api/alternatives') {
      const id = url.searchParams.get('id');
      if (!id?.startsWith('gid://shopify/')) return send(res, 400, { error: 'Missing product id' });
      const home = readHome(url.searchParams);
      const key = `alt:${id}:${JSON.stringify(home)}`;
      const hint = { title: (url.searchParams.get('title') || '').slice(0, 200), price: Number(url.searchParams.get('price')) || 0 };
      return send(res, 200, { items: await cached(key, 30 * 60_000, () => alternatives(id, home, url.searchParams.get('exclude'), hint)) });
    }
    if (url.pathname === '/api/ask' && req.method === 'POST') {
      const { sellerUrl, question, ids, home, product, topic } = await body(req);
      if (product && topic) recordAsk(product, String(topic));
      if (!/^https:\/\//.test(sellerUrl || '') || !question || question.length > 600) return send(res, 400, { error: 'Bad question' });
      const key = `ask:${sellerUrl}:${question}`;
      return send(res, 200, await cached(key, 30 * 60_000, () => ask(sellerUrl, question, (ids || []).slice(0, 10), home || {})));
    }
    if (url.pathname === '/api/insights') {
      const link = url.searchParams.get('url')?.trim();
      if (!link || !/^https?:\/\//.test(link)) return send(res, 400, { error: 'Missing product link' });
      return send(res, 200, await insightsFor(link));
    }
    if (url.pathname === '/api/health') return send(res, 200, { ok: true });

    // static
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    if (!path || path.endsWith('/') || path.endsWith('\\')) path += 'index.html';
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT)) return send(res, 403, 'Forbidden', 'text/plain');
    const data = await readFile(file).catch(() => null);
    if (!data) return send(res, 404, 'Not found', 'text/plain');
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  } catch (e) {
    console.error(url.pathname, e);
    send(res, e.status || 502, { error: e.status ? e.message : 'Something went wrong reaching Shopify. Try again in a moment.' });
  }
});

server.listen(PORT, () => console.log(`Forewise on http://localhost:${PORT}`));
