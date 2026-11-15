// Seller policies come from the Catalog response itself:
// variants[].seller.links[] = [{ type: 'shipping_policy' | 'refund_policy' | ..., url }]
// We fetch those exact pages so every claim can be quoted and linked.

import { htmlToText, sentences } from './text.mjs';

const cache = new Map(); // url -> Promise<{url, text, sentences, ok}>
const TTL_MS = 60 * 60 * 1000;

async function load(url) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'BeforeIBuy-prototype/1.0', Accept: 'text/html' },
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return { url, ok: false, status: res.status, text: '', sentences: [] };
    const html = await res.text();
    // Policy pages wrap the policy in a container; prefer it when present.
    const body =
      html.match(/<div[^>]+class="[^"]*shopify-policy__body[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i)?.[1] ||
      html.match(/<main[\s\S]*?<\/main>/i)?.[0] ||
      html;
    const text = htmlToText(body);
    return { url, ok: true, text, sentences: sentences(text), at: Date.now() };
  } catch (e) {
    return { url, ok: false, error: String(e.message || e), text: '', sentences: [] };
  }
}

export function fetchPolicy(url) {
  const hit = cache.get(url);
  if (hit && (!hit.at || Date.now() - hit.at < TTL_MS)) return hit.promise;
  const promise = load(url);
  cache.set(url, { promise, at: Date.now() });
  return promise;
}

export async function sellerPolicies(seller) {
  const links = seller?.links || [];
  const want = ['shipping_policy', 'refund_policy'];
  const out = {};
  await Promise.all(
    want.map(async (type) => {
      const link = links.find((l) => l.type === type);
      out[type] = link ? { type, ...(await fetchPolicy(link.url)) } : { type, ok: false, missing: true, sentences: [] };
    }),
  );
  return out;
}

// The merchant's own help pages, beyond the Shopify-hosted policies:
// an FAQ (where stores often state return conditions, fees and care) and the
// page a shopper uses to contact them. Probed at the usual Shopify paths; a
// path that 404s or bounces to the home page doesn't count.
const FAQ_PATHS = ['/pages/faq', '/pages/faqs', '/pages/frequently-asked-questions', '/pages/help'];
const CONTACT_PATHS = ['/pages/contact/help', '/pages/contact-us', '/pages/contact', '/pages/customer-service', '/pages/help'];

async function probe(origin, paths) {
  for (const p of paths) {
    try {
      const res = await fetch(origin + p, { headers: { 'User-Agent': 'Mozilla/5.0 (Forewise prototype)', Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(12_000) });
      if (!res.ok) continue;
      const finalPath = new URL(res.url).pathname.replace(/\/$/, '');
      if (finalPath !== p) continue; // redirected somewhere else, e.g. the home page
      return { url: origin + p, html: await res.text() };
    } catch {}
  }
  return null;
}

const pageCache = new Map();
export function merchantPages(sellerUrl) {
  let origin;
  try { origin = new URL(sellerUrl).origin; } catch { return Promise.resolve({ faq: null, support: null }); }
  const hit = pageCache.get(origin);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise;
  const promise = (async () => {
    const [faq, support] = await Promise.all([probe(origin, FAQ_PATHS), probe(origin, CONTACT_PATHS)]);
    let faqOut = null;
    if (faq) {
      const main = faq.html.match(/<main[\s\S]*?<\/main>/i)?.[0] || faq.html;
      // FAQs repeat answers across tabs; keep each sentence once.
      const seen = new Set();
      const list = sentences(htmlToText(main)).filter((s) => !seen.has(s.text) && seen.add(s.text));
      faqOut = { url: faq.url, sentences: list };
    }
    return { faq: faqOut, support: support ? { url: support.url } : null };
  })();
  pageCache.set(origin, { promise, at: Date.now() });
  return promise;
}
