// Dump one Catalog product as the app would see it. Usage: node scripts/inspect.mjs <product-url|gid>
import { lookupCatalog, getProduct } from '../lib/catalog.mjs';
import { htmlToText } from '../lib/text.mjs';
const id = process.argv[2];
const ctx = { address_country: 'CA', address_region: 'BC', postal_code: 'V5N 1A1', currency: 'CAD', language: 'en' };
const look = await lookupCatalog([id], ctx);
const p = look.products?.[0];
if (!p) { console.log(JSON.stringify(look).slice(0, 1500)); process.exit(1); }
const full = (await getProduct(p.id, ctx)).product || p;
console.log('id', full.id, '|', full.title);
console.log('rating', JSON.stringify(full.rating), '| options', JSON.stringify(full.options));
for (const v of full.variants.slice(0, 6)) console.log(' variant', v.id, v.title, v.price.amount / 100, v.price.currency, v.availability?.status, '\n  ', v.url, '\n  ', v.checkout_url);
console.log('seller', JSON.stringify(full.variants[0].seller));
console.log('metadata', JSON.stringify(full.metadata, null, 1));
console.log('--- description text ---\n' + htmlToText(full.description?.html || full.description?.plain || '').slice(0, 3000));
