// Full check with the buyer's own must-haves. Usage: node scripts/check-with.mjs <url> "Must-have one" "Must-have two"
import { check } from '../lib/forewise.mjs';
const [url, ...custom] = process.argv.slice(2);
const home = { city: 'Toronto', region: 'ON', wash: 'cold', dry: 'hang', dishwasher: 'yes', custom };
const r = await check(url, home);
console.log(r.category, '|', r.product.title, '|', r.product.seller.name, '|', r.product.variant.title, r.product.variant.price.amount / 100);
for (const t of r.trace) console.log(' trace', t.ok ? 'ok ' : 'ERR', t.label, '-', t.detail);
for (const f of r.findings) {
  console.log(`\n[${f.status}${f.basis ? ' · ' + f.basis : ''}${f.lead ? ' LEAD' : ''}] ${f.topic}: ${f.title}`);
  if (f.detail) console.log('   ', f.detail);
  for (const e of f.evidence) console.log('    “' + e.quote.slice(0, 170) + '”', '|', e.source.kind, e.source.label);
  if (f.ask) console.log('    ASK:', f.ask);
}
