// Find demo candidates: real listings whose own text states care or size terms.
// Usage: node scripts/scout.mjs "query" [limit]
import { searchCatalog } from '../lib/catalog.mjs';
import { htmlToText } from '../lib/text.mjs';
const res = await searchCatalog({ query: process.argv[2], filters: { ships_to: { country: 'CA', region: 'BC' } }, limit: Number(process.argv[3] || 12) });
for (const p of res.products || []) {
  const v = p.variants[0];
  if (v.price.currency !== 'CAD') continue;
  const t = htmlToText(p.description?.html || p.description?.plain || '');
  const care = t.split('\n').filter((l) => /wash|dry|bleach|iron|dimension|assembl/i.test(l) && l.length < 160).slice(0, 5);
  console.log(`\n${p.title.slice(0, 70)} | ${v.seller.name} | ${v.price.amount / 100} | rating ${p.rating ? p.rating.value + '/' + p.rating.count : '-'}\n  ${v.url.split('?')[0]}`);
  for (const c of care) console.log('   ·', c);
}
