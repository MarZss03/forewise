// Scout real Catalog listings for the demo: which sofas a first-time
// renter in Toronto could actually buy, and what their sellers' policies say
// about stairs, assembly and returns. Usage: node scripts/explore.mjs "query" [limit]

import { searchCatalog } from '../lib/catalog.mjs';
import { sellerPolicies } from '../lib/policies.mjs';

const query = process.argv[2] || 'apartment sofa';
const limit = Number(process.argv[3] || 10);

const SIGNALS = /stair|curb|threshold|room of choice|white glove|front door|ground floor|elevator|restock|unopened|original packag|assembl|days of (delivery|receipt)|within \d+ days|return shipping|final sale|pet|scratch|box dimension|package dimension|carton/i;

const res = await searchCatalog({ query, filters: { ships_to: { country: 'CA', region: 'ON', postal_code: 'M6J 1H4' } }, limit });
for (const p of res.products) {
  const v = p.variants[0];
  const pol = await sellerPolicies(v.seller);
  console.log(`\n### ${p.title}\n${v.seller?.name} | ${v.price.amount / 100} ${v.price.currency} | rating ${p.rating ? p.rating.value + ' (' + p.rating.count + ')' : '-'}\n${v.url?.split('?')[0]}`);
  console.log('specs:', (p.metadata?.tech_specs || []).filter((s) => /dimen|width|depth|height|weight|material|assembl/i.test(s)).join(' | '));
  for (const [type, doc] of Object.entries(pol)) {
    const hits = doc.sentences.filter((s) => SIGNALS.test(s)).slice(0, 6);
    console.log(` ${type} (${doc.ok ? 'ok' : 'unavailable'}):`);
    for (const h of hits) console.log('   -', h.slice(0, 200));
  }
}
