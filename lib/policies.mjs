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
