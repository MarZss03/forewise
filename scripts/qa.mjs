// Real-data QA: run the furniture rules over live Catalog results and print
// every claim next to the sentence it rests on, so a human can mark each one
// right or wrong. No checkout sessions are created here.
// Usage: node scripts/qa.mjs [perQuery=6] ["query,query"] > docs/qa-run.txt

import { searchCatalog } from '../lib/catalog.mjs';
import { sellerPolicies } from '../lib/policies.mjs';
import { htmlToText } from '../lib/text.mjs';
import { checkFurniture } from '../lib/rules/furniture.mjs';

const per = Number(process.argv[2] || 6);
const QUERIES = (process.argv[3] || '2-seater sofa,sofa bed,queen bed frame,dresser 6 drawer,dining table,accent chair').split(',');
const home = { city: 'Toronto', region: 'ON', floor: 3, elevator: false, assemble: 'no' };

const tally = { products: 0, ok: 0, watch: 0, unknown: 0, noPolicies: 0 };
const seen = new Set();
for (const query of QUERIES) {
  const res = await searchCatalog({ query, filters: { ships_to: { country: 'CA', region: 'ON' } }, limit: per * 2 });
  let n = 0;
  for (const p of res.products || []) {
    const v = p.variants?.[0];
    if (!v?.seller || seen.has(v.seller.id) || n >= per) continue;
    seen.add(v.seller.id);
    n++;
    p.descriptionText = htmlToText(p.description?.html || p.description?.plain || '');
    const policies = await sellerPolicies(v.seller);
    if (!policies.shipping_policy.sentences.length && !policies.refund_policy.sentences.length) tally.noPolicies++;
    const findings = checkFurniture({ product: p, variant: v, policies, checkout: null, home });
    tally.products++;
    console.log(`\n=== [${query}] ${p.title.slice(0, 70)} | ${v.seller.name} | ${v.price.amount / 100} ${v.price.currency}`);
    console.log(`    ${v.url?.split('?')[0]}`);
    for (const f of findings) {
      tally[f.status]++;
      console.log(`  [${f.status}] ${f.topic}: ${f.title}`);
      for (const e of f.evidence) console.log(`        “${e.quote.slice(0, 180)}”${e.section ? ` [${e.section}]` : ''}`);
    }
  }
}
console.log('\nTALLY', JSON.stringify(tally));
