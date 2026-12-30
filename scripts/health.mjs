// Weekly health check of the "Try a real product" menu against the live site.
// Products sell out and leave Shopify Catalog; this catches it before a visitor does.
// probe=1 keeps these checks out of the merchant's shopper insights.
// Usage: node scripts/health.mjs [base-url]   (exits 1 if any product needs attention)
import { appendFileSync } from 'node:fs';
import { DEMO } from './qa-demo.mjs';

const BASE = (process.argv[2] || process.env.FOREWISE_URL || 'https://forewise.onrender.com').replace(/\/$/, '');

// A free Render instance sleeps when idle; wake it before timing anything.
async function wake() {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(60_000) });
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 10_000));
  }
  throw new Error(`${BASE} did not wake up`);
}

async function checkOne(link) {
  const r = await fetch(`${BASE}/api/check?probe=1&url=${encodeURIComponent(link)}`, { signal: AbortSignal.timeout(120_000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.product) return { ok: false, note: j.error || `HTTP ${r.status}` };
  const v = j.product.variant || {};
  if (v.linkedUnavailable) return { ok: false, note: `the linked size or colour is unavailable (checked ${v.title || 'another option'} instead)` };
  if (!j.checkout) return { ok: false, note: 'the store refused a checkout (sold out or not shippable to Canada?)' };
  return { ok: true, note: `${j.product.title} · ${j.findings?.length ?? 0} answers` };
}

await wake();
const rows = [];
for (const [name, link] of DEMO) {
  let res;
  try {
    res = await checkOne(link);
  } catch (e) {
    // One retry: Catalog sometimes rate-limits a burst of checks.
    await new Promise((r) => setTimeout(r, 5_000));
    try { res = await checkOne(link); } catch (e2) { res = { ok: false, note: String(e2.message || e2) }; }
  }
  rows.push({ name, link, ...res });
  console.log(`${res.ok ? 'ok  ' : 'FAIL'} ${name}: ${res.note}`);
}

const bad = rows.filter((r) => !r.ok);
if (process.env.GITHUB_STEP_SUMMARY) {
  const md = [
    `### Demo products on ${BASE}: ${rows.length - bad.length} of ${rows.length} OK`,
    '',
    '| | Product | Result |',
    '|---|---|---|',
    ...rows.map((r) => `| ${r.ok ? '✅' : '❌'} | [${r.name}](${r.link}) | ${r.note.replace(/\|/g, '/')} |`),
  ].join('\n');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
}
if (bad.length) {
  console.log(`\n${bad.length} demo product(s) need a replacement link in public/index.html, public/merchant.js and scripts/qa-demo.mjs.`);
  process.exit(1);
}
