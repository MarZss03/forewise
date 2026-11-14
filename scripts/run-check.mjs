// Run a full Forewise check from the terminal. Usage: node scripts/run-check.mjs <url> [furniture|apparel]
import { check } from '../lib/forewise.mjs';
const url = process.argv[2];
const home = { city: 'Vancouver', region: 'BC', floor: 3, elevator: false, assemble: 'no', wash: 'cold', dry: 'tumble_low', stove: 'induction', dishwasher: 'yes' };
const r = await check(url, home);
console.log(r.category, '|', r.product.title, '|', r.product.seller.name, '|', r.product.variant.title, r.product.variant.price.amount / 100);
for (const t of r.trace) console.log(' trace', t.ok ? 'ok ' : 'ERR', t.label, '-', t.detail, `${t.ms}ms`);
for (const f of r.findings) {
  console.log(`\n[${f.status}${f.lead ? ' LEAD' : ''}] ${f.topic}: ${f.title}`);
  if (f.detail) console.log('   ', f.detail);
  for (const e of f.evidence) console.log('    “' + e.quote.slice(0, 160) + '”', '|', e.source.kind, e.section ? `[${e.section}]` : '');
  if (f.breakdown) console.log('    breakdown', JSON.stringify(f.breakdown));
  if (f.ask) console.log('    ASK:', f.ask);
}
