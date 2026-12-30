// Regression tests: each case is a real sentence from a live listing or
// policy that once produced a wrong claim (see docs/qa.md). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFurniture, parseDimensions } from '../lib/rules/furniture.mjs';
import { checkLaundry } from '../lib/rules/laundry.mjs';
import { sentences } from '../lib/text.mjs';

const home = { city: 'Vancouver', region: 'BC', floor: 3, elevator: false, assemble: 'no' };
const run = ({ ship = '', refund = '', desc = '', specs = [], title = 'Test Sofa', price = 100000 } = {}) =>
  Object.fromEntries(
    checkFurniture({
      product: { title, descriptionText: desc, metadata: { tech_specs: specs } },
      variant: { url: 'https://shop.test/products/x', price: { amount: price, currency: 'CAD' } },
      policies: {
        shipping_policy: { url: 'https://shop.test/s', sentences: sentences(ship) },
        refund_policy: { url: 'https://shop.test/r', sentences: sentences(refund) },
      },
      checkout: null,
      home,
    }).map((f) => [f.id, f]),
  );

test('dimensions: ignores drawer, cushion and mattress sizes', () => {
  assert.equal(parseDimensions(['Inner size of big drawer: 25.5" x 20" x 5"(L x W x H)']), null);
  assert.equal(parseDimensions(['Seat cushion thickness 17 cm / 6.7"']), null);
});

test('dimensions: reads cm when the unit trails the numbers', () => {
  const d = parseDimensions(['Overall dimensions: 168cm×208cm×90cm']);
  assert.equal(d.unit, 'cm');
  assert.equal(Math.min(...d.nums), 90);
});

test('fit: two dimensions are not enough to promise a doorway', () => {
  assert.equal(run({ desc: 'Overall Dimensions: 97 in W x 57 in D' }).fit.status, 'unknown');
});

test('delivery: a free-shipping threshold is not threshold delivery', () => {
  assert.equal(run({ ship: 'Free shipping on orders over a set threshold (if applicable).' }).getting_in.status, 'unknown');
});

test('delivery: "contact us if you prefer upstairs" is an option, not the standard', () => {
  const f = run({ ship: 'Our third-party standard shipping is the curbside or front door of your building. If you would prefer to have our delivery team deliver your new furniture upstairs and/or inside your home, please contact our service team.' }).getting_in;
  assert.equal(f.status, 'watch');
});

test('delivery: "we do not offer in-home delivery" is not an upgrade', () => {
  const f = run({ ship: 'Packages are delivered to the front door of your shipping address. We do not offer in-home delivery or assembly.' }).getting_in;
  assert.match(f.title, /Delivery stops before/);
});

test('delivery: stairs fee is multiplied by flights and scoped to its area', () => {
  const f = run({ ship: 'For Greater Vancouver Area Deliveries\nAn additional $50 charge per flight of stairs (between two levels) must be disclosed when booking your delivery.' }).getting_in;
  assert.equal(f.cost, 10000);
});

test('returns: refund processing days are not a return window', () => {
  assert.equal(run({ refund: 'If approved, the refund will be processed to your original payment method within 10 business days.' }).if_wrong.status, 'unknown');
});

test('returns: a damage-report deadline is not a return window', () => {
  assert.equal(run({ refund: 'Shipping damage or incorrect item: please notify us within 48 hours of delivery with supporting photos.' }).if_wrong.status, 'unknown');
});

test('returns: a restocking fee above an order threshold does not apply below it', () => {
  const f = run({ price: 20999, refund: 'Returns are accepted within 30 days of delivery. Orders over $1,000 CAD may be subject to a 10% restocking fee.' }).if_wrong;
  assert.equal(f.cost, 0);
});

test('returns: a conditional fee says "may", a firm one says "at least"', () => {
  assert.match(run({ refund: 'A 20% restocking fee may apply to any approved return.' }).if_wrong.title, /may cost/);
  assert.match(run({ refund: 'A 25% restocking fee applies to all approved returns.' }).if_wrong.title, /at least/);
});

test('returns: a fee for refused deliveries is not a return cost', () => {
  assert.equal(run({ refund: 'If your order is returned due to a failed or refused delivery, a restocking fee of 50% of the total order value applies.' }).if_wrong.cost, 0);
});

test('assembly: "easy to assemble" means assembly is needed', () => {
  assert.equal(run({ desc: 'Easy to Assemble: It takes only 40 minutes to put together.' }).assembly.status, 'watch');
});

test('laundry: lay flat conflicts with a tumble-dry routine; silence stays unknown', () => {
  const p = (d) => ({ product: { title: 'Sweater', descriptionText: d }, variant: { url: 'https://x' }, home: { wash: 'cold', dry: 'tumble_low' } });
  const a = Object.fromEntries(checkLaundry(p('Machine wash cold on delicate setting\nLay flat to Dry')).map((f) => [f.id, f]));
  assert.equal(a.wash.status, 'ok');
  assert.equal(a.dry.status, 'watch');
  const b = Object.fromEntries(checkLaundry(p('Machine wash cold')).map((f) => [f.id, f]));
  assert.equal(b.dry.status, 'unknown');
});

import { checkCustom } from '../lib/rules/custom.mjs';
const mine = (items, { desc = '', ship = '', refund = '' } = {}) =>
  checkCustom({
    product: { title: 'Test Sofa', descriptionText: desc },
    variant: { url: 'https://shop.test/p' },
    policies: { shipping_policy: { url: 's', sentences: sentences(ship) }, refund_policy: { url: 'r', sentences: sentences(refund) } },
    items,
  });

test('checklist: booking notice is not delivery time', () => {
  assert.equal(mine(['Arrives within 2 weeks'], { ship: 'Deliveries are scheduled 5 to 10 days in advance, Monday through Saturday.' })[0].status, 'unknown');
});

test('checklist: a stated delivery time is judged against two weeks', () => {
  assert.equal(mine(['Arrives within 2 weeks'], { ship: 'Orders are delivered within 3 to 5 weeks.' })[0].status, 'watch');
});

test('checklist: free text is shown, never judged', () => {
  const [f] = mine(['Solid wood'], { desc: 'Solid Wood Construction: Crafted from durable solid Rubber wood.' });
  assert.equal(f.status, 'unknown');
  assert.match(f.title, /mentioned/);
});

test('checklist: a restocking fee means returns are not free', () => {
  assert.equal(mine(['Free returns'], { refund: 'A 25% restocking fee applies to all approved returns.' })[0].status, 'watch');
});

test('checklist: "Made in USA" never matches "Made in cotton"', () => {
  const [f] = mine(['Made in USA'], { desc: 'Made in cotton blend.' });
  assert.equal(f.status, 'unknown');
  assert.match(f.title, /not stated/);
});

test('checklist: origin is a country check', () => {
  assert.match(mine(['Made in USA'], { desc: 'Made in Portugal from 100% cotton.' })[0].title, /no, made in Portugal/);
  assert.equal(mine(['Made in Canada'], { desc: 'Proudly Canadian-made in Ontario.' })[0].status, 'ok');
});

test('checklist: limits compare the stated number', () => {
  assert.equal(mine(['Under 30 lbs'], { desc: 'Weight: 25 lbs' })[0].status, 'ok');
  assert.equal(mine(['Under 70 inches wide'], { desc: 'Dimensions: 72" W x 34" D x 30" H' })[0].status, 'watch');
});

test('checklist: free text needs whole words, not fragments', () => {
  assert.equal(mine(['Wood'], { desc: 'Wooden legs.' })[0].status, 'unknown');
  assert.match(mine(['Wood'], { desc: 'Wooden legs.' })[0].title, /not stated/);
});

test('returns: "we cannot accept returns on sale items" is caught with an auto discount', () => {
  const f = checkFurniture({
    product: { title: 'Desk', descriptionText: '' },
    variant: { url: 'https://x', price: { amount: 22665, currency: 'CAD' } },
    policies: { shipping_policy: { url: 's', sentences: [] }, refund_policy: { url: 'r', sentences: sentences('Unfortunately, we cannot accept returns on sale items or gift cards.') } },
    checkout: { totals: [{ type: 'total', amount: 19209 }], discounts: [{ title: 'MGBF', amount: 5666, automatic: true }], goods: 16999, total: 19209 },
    home,
  }).find((x) => x.id === 'discount');
  assert.equal(f.status, 'watch');
});

test('returns: a fee for items "priced $800 or more" does not apply at $239', () => {
  assert.equal(run({ price: 23900, refund: 'If you are returning a high-value item priced $800 CAD or more, a restocking fee of 10% may apply.' }).if_wrong.cost, 0);
});

test('returns: "You have a full 30 days" is a return window', () => {
  assert.match(run({ refund: 'Easy returns: You have a full 30 days from the date of purchase to bring back any items you do not wish to keep.' }).if_wrong.title, /30-day/);
});

test('checklist: "hassle-free return process" is not free returns', () => {
  assert.equal(mine(['Free returns'], { refund: "Here's how our hassle-free return process works:" })[0].status, 'unknown');
});

test('checklist: "if not covered by warranty" is not "no warranty"', () => {
  assert.notEqual(mine(['Comes with a warranty'], { refund: 'Yard sale items may also incur a restocking fee if not covered by warranty.' })[0].status, 'watch');
});

test('returns: a restocking sentence is not the window; months are understood', () => {
  const f = run({ refund: 'Unopened and unused items can be returned within 12 months from the original order date. A restocking fee of 10% may apply even within 30 days of purchase.' }).if_wrong;
  assert.match(f.title, /12-month|may cost/);
});

test('checklist: a prepaid label with a $9.99 return fee is not free returns', () => {
  const [f] = mine(['Free returns'], { refund: "We'll provide a prepaid return label, and a flat return fee of $9.99 will be deducted from the refunded amount to cover shipping costs." });
  assert.equal(f.status, 'watch');
  assert.match(f.title, /\$9\.99 return fee/);
});

test('returns: a window stated for domestic orders says so', () => {
  assert.match(run({ refund: 'We accept returns of domestic orders within 30 days of the date the order was shipped.' }).if_wrong.detail, /domestic orders/);
});

test('returns: in-store terms do not apply to an online buyer', () => {
  const f = run({ refund: 'Return/refund policy for in-store (in-person) orders\nWe have a 21-day return policy.\nReturn/refund policy for online orders\nWe have a 14-day return policy, which means you have 14 days after receiving your item to request a return.' }).if_wrong;
  assert.match(f.title, /14-day/);
});

test('returns: "at the expense of the customer" means you pay return shipping, and approval-first is said', () => {
  const policy = 'We have a 14-day return policy, which means you have 14 days after receiving your item to request a return.\n1 - Contact us at sales@shop.test , and have confirmation of return prior to shipping.\nNOTE - The cost of returning an item will be at the expense of the customer, unless other terms have been agreed upon prior to return shipment taking place.';
  const f = run({ refund: policy }).if_wrong;
  assert.match(f.detail, /Return shipping is on you/);
  assert.match(f.detail, /Ask the store before sending it back/);
  assert.match(mine(['Free returns'], { refund: policy })[0].title, /no, you pay return shipping/);
});

test('returns: a flat return fee and wear conditions are stated for clothing', () => {
  const f = checkFurniture({
    product: { title: 'Tee', descriptionText: '' },
    variant: { url: 'https://x', price: { amount: 6800, currency: 'CAD' } },
    policies: { shipping_policy: { url: 's', sentences: [] }, refund_policy: { url: 'r', sentences: sentences('We accept returns of domestic orders within 30 days of the date the order was shipped.\nReturns will be subject to a $6 return shipping fee, which will be deducted from your refund.\nIf you select store credit, the return shipping fee will be waived.\nProducts must returned unworn, unwashed, in their original condition and with all tags attached.') } },
    checkout: null, home, bulky: false,
  }).find((x) => x.id === 'if_wrong');
  assert.match(f.title, /30-day returns, \$6 return fee/);
  assert.match(f.detail, /unworn and unwashed, tags on/);
  assert.match(f.detail, /unless you take store credit/);
});

test('fit: "available in 30AA–38AA" and "designed for smaller busts" are a heads-up', () => {
  const a = Object.fromEntries(checkLaundry({ product: { title: 'T-Shirt Bra', descriptionText: 'Our most-loved T-shirt bra, now specifically designed for smaller busts. Available in 30AA–38AA. Fits true to your SKIMS bra size .' }, variant: { url: 'https://x' }, home: { wash: 'cold', dry: 'tumble_low' } }).map((x) => [x.id, x]));
  assert.equal(a.fit.status, 'watch');
  assert.match(a.fit.title, /smaller busts: 30AA–38AA only/);
});

test('washing: inferred "Machine washable" is used but labelled as inferred', () => {
  const a = Object.fromEntries(checkLaundry({ product: { title: 'Tee', descriptionText: 'Fits true to size.', metadata: { tech_specs: ['Care Instructions: Machine washable'] } }, variant: { url: 'https://x' }, home: { wash: 'cold', dry: 'tumble_low' } }).map((x) => [x.id, x]));
  assert.match(a.wash.title, /temperature not stated/);
  assert.match(a.wash.detail, /inferred/);
  assert.equal(a.fit.status, 'ok');
});

test('checklist: "Products marked Final Sale cannot be returned" is not a no for this item; a $6 fee is', () => {
  const [f] = mine(['Free returns'], { refund: 'Returns will be subject to a $6 return shipping fee, which will be deducted from your refund.\nProducts marked "Final Sale" cannot be returned.' });
  assert.match(f.title, /no, \$6 return fee/);
});

test('checklist: processing time is not delivery time', () => {
  assert.equal(mine(['Arrives within 2 weeks'], { ship: 'Please expect a processing time of 3-4 business days for orders placed with standard shipping.' })[0].status, 'unknown');
});

// ---- intent to evidence (Stanley 1913 audit, 2026-11-15) ----
import { checkDrinkware } from '../lib/rules/drinkware.mjs';
import { intentOf } from '../lib/rules/intent.mjs';
const faqOf = (text) => ({ url: 'https://shop.test/pages/faq', sentences: sentences(text) });
const mineFaq = (items, { refund = '', faq = '' } = {}) =>
  checkCustom({
    product: { title: 'The Quencher | 40 OZ', descriptionText: '' },
    variant: { url: 'https://shop.test/p' },
    policies: { shipping_policy: { url: 's', sentences: [] }, refund_policy: { url: 'r', sentences: sentences(refund) } },
    faq: faqOf(faq),
    items,
  });

test('intent: "Can I return it after opening it?" is a returns question about an opened item', () => {
  assert.deepEqual(intentOf('Can I return it after opening it?'), { topic: 'returns', condition: 'opened', want: 'eligible' });
  assert.equal(intentOf('Returnable once worn')?.condition, 'opened');
  assert.equal(intentOf('Pet-friendly'), null);
});

test('intent: "must be unused… original packaging" answers the opened-item question as an interpretation', () => {
  const [f] = mineFaq(['Can I return it after opening it?'], { refund: 'Returned item(s) must be unused, undamaged, and returned in its original packaging.' });
  assert.equal(f.status, 'watch');
  assert.equal(f.basis, 'interpreted');
  assert.match(f.title, /Likely no/);
  assert.match(f.evidence[0].quote, /unused, undamaged/);
});

test('intent: a store that says opened items are accepted is a direct yes', () => {
  const [f] = mineFaq(['Can I return it if I opened it?'], { refund: 'Opened items can be returned within 30 days.' });
  assert.equal(f.status, 'ok');
  assert.equal(f.basis, 'store');
});

test('intent: a 45-day question against a 30-day window is a no from the store', () => {
  const [f] = mineFaq(['Can I return it within 45 days?'], { faq: 'Returns and Refunds\nWe accept returns within (30) days for a refund minus any shipping fees.' });
  assert.equal(f.status, 'watch');
  assert.match(f.title, /window is 30 days/);
});

test('free returns: "a refund minus any shipping fees" in the FAQ is not free', () => {
  const [f] = mineFaq(['Free returns'], { faq: 'Returns and Refunds\nWe accept returns within (30) days for a refund minus any shipping fees.' });
  assert.equal(f.status, 'watch');
  assert.match(f.title, /refund minus shipping fees/);
});

test('free returns: "we will shoulder the cost of all return shipping fees" is a yes, not a fee', () => {
  const [f] = mineFaq(['Free returns'], { faq: 'Returns and Refunds\nWe will shoulder the cost of all return shipping fees.' });
  assert.equal(f.status, 'ok');
});

test('drinkware: listing words answer leaks, cup holder and temperature; a hedged FAQ line is only a pointer', () => {
  const a = Object.fromEntries(checkDrinkware({
    product: { title: 'Tumbler', descriptionText: "This leakproof, insulated tumbler keeps drinks cold for 11 hours, iced for 2 days. It fits comfortably in your car's cupholder." },
    variant: { url: 'https://x' },
    faq: faqOf("Product Information\nThe bottom of your product will show if it's dishwasher safe.\nPlease hand-wash any items that are not dishwasher safe."),
    home: { dishwasher: 'yes', cupholder: 'yes' },
  }).map((x) => [x.id, x]));
  assert.equal(a.leaks.status, 'ok');
  assert.equal(a.cupholder.status, 'ok');
  assert.match(a.temp.title, /Cold 11 h, Iced 2 days/);
  assert.equal(a.dishwasher.status, 'unknown');
  assert.equal(a.dishwasher.evidence.length, 1);
});

test('drinkware: FAQ lines about other products (food jars, coolers) are not evidence', () => {
  const a = Object.fromEntries(checkDrinkware({
    product: { title: 'Tumbler', descriptionText: '' }, variant: { url: 'https://x' },
    faq: faqOf('Product Information\nOur coffee makers, insulated food jars, and cook sets are dishwasher safe.'),
    home: { dishwasher: 'yes' },
  }).map((x) => [x.id, x]));
  assert.equal(a.dishwasher.status, 'unknown');
});

test('intent: "opened items may still be returnable, but a restocking fee may apply" is a yes with a cost', () => {
  const [f] = mineFaq(['Can I return it after opening it?'], { refund: 'Opened items may still be returnable, but a restocking fee may apply.' });
  assert.equal(f.status, 'watch');
  assert.match(f.title, /Yes, but a restocking fee may apply/);
});

test('shipping: an appointment call 1–2 days before delivery is not a delivery time', () => {
  assert.equal(mine(['Arrives within 2 weeks'], { ship: 'An appointment call is made 1–2 days before your delivery date to schedule an estimated time of delivery.' })[0].status, 'unknown');
});

test('shipping: "ship orders within 1-2 business days" is dispatch, not delivery', () => {
  assert.equal(mine(['Arrives within 2 weeks'], { ship: 'We strive to ship orders within 1-2 business days of placement.' })[0].status, 'unknown');
});

// ---- merchant insights ----
import { productKey } from '../lib/insights.mjs';
test('insights: one key per product page, whatever variant or tracking the link carries', () => {
  assert.equal(productKey('https://www.skims.com/products/Fits-Everybody-T-Shirt-Cocoa?variant=1&utm_source=x'), 'skims.com/fits-everybody-t-shirt-cocoa');
  assert.equal(productKey('https://ca.stanley1913.com/collections/x/products/quencher?variant=2'), 'ca.stanley1913.com/quencher');
  assert.equal(productKey('https://shop.test/pages/faq'), null);
});

// ---- toys, beauty and no-returns stores (Mattel, Kylie Cosmetics, Gymshark; 2026-11-15) ----
import { checkToys, checkBeauty } from '../lib/rules/goods.mjs';
test('returns: "all sales are final… we do not accept returns" (with a non-breaking space) is no returns', () => {
  const a = run({ refund: 'all sales are final,\u00a0non-cancellable and non-refundable. we do not accept returns of products.\nyou are entitled to a refund in the event that the product arrives damaged.' });
  assert.equal(a.if_wrong.status, 'watch');
  assert.match(a.if_wrong.title, /No returns/);
  assert.match(a.if_wrong.detail, /arrives damaged/);
});
test('returns: "sale items are final" is not a no-returns store', () => {
  const a = run({ refund: 'You may return items within 30 days of delivery.\nAll sale items are final.' });
  assert.doesNotMatch(a.if_wrong.title, /No returns/);
});
test('intent: "in their original condition" is "only if still like new", not a flat no', () => {
  const [f] = mineFaq(['Can I return it after opening it?'], { refund: 'You may return the items in their original condition within 30 days of delivery.' });
  assert.match(f.title, /Only if it’s still like new/);
});
test('intent: "in the condition received and in the complete original box" rules out an opened box', () => {
  const [f] = mineFaq(['Can I return it after opening it?'], { faq: 'Returns\nYou may return your selection within 30 days of receipt.\nYour item(s) must be in the condition received and in the complete original box and/or packaging.' });
  assert.match(f.title, /Likely no/);
});
test('toys: a light-up doll with no battery line gets the battery question; "cannot stand alone" is a heads-up', () => {
  const a = Object.fromEntries(checkToys({ product: { title: 'Holiday Doll', descriptionText: 'She wears a sweater with a light up star. Barbie doll cannot stand alone.', metadata: { tech_specs: ['Recommended Age Group: 6 years or older', 'Doll Type: Fashion, Collectible'] } }, variant: { url: 'https://x' }, home: { forwho: 'child' } }).map((x) => [x.id, x]));
  assert.equal(a.batteries.status, 'unknown');
  assert.equal(a.stand.status, 'watch');
  assert.match(a.age.title, /Ages 6\+/);
  assert.equal(a.collector.status, 'watch');
});
test('beauty: shade and vegan come from the spec, labelled as Shopify’s', () => {
  const a = Object.fromEntries(checkBeauty({ product: { title: 'Matte Lip Kit', descriptionText: 'matte liquid lipstick and lip liner duo', metadata: { tech_specs: ['Lipstick shade: Candy K (Pink, Brown)', 'Vegan: Yes'] } }, variant: { url: 'https://x' }, home: { sensitive: 'no' } }).map((x) => [x.id, x]));
  assert.match(a.shade.title, /Candy K .*Shopify/);
  assert.equal(a.ethics.basis, 'inferred');
  assert.equal(a.ingredients.status, 'unknown');
});
test('intent: a store with no returns answers "after opening?" with no', () => {
  const [f] = mineFaq(['Can I return it after opening it?'], { refund: 'all sales are final, non-cancellable and non-refundable. we do not accept returns of products.' });
  assert.match(f.title, /No, all sales are final/);
});
test('free returns: "all sales are final" says why', () => {
  const [f] = mineFaq(['Free returns'], { refund: 'all sales are final, non-cancellable and non-refundable.' });
  assert.match(f.title, /no, all sales are final/);
});

// ---- a yes only Shopify inferred is the shopper's to decide ----
import { inferredToDecide } from '../lib/forewise.mjs';
test('inferred: "Machine washable" from Shopify’s inferred spec alone is to decide, not confirmed', () => {
  const [f, g] = inferredToDecide([
    { id: 'wash', topic: 'Washing', status: 'ok', basis: 'inferred', title: 'Machine washable, temperature not stated', evidence: [{ quote: 'Care Instructions: Machine washable', source: { kind: 'catalog_inferred' } }] },
    { id: 'fit', topic: 'Fit', status: 'ok', basis: 'store', title: 'Fits true to size', evidence: [{ quote: 'Fits true to size.', source: { kind: 'catalog' } }] },
  ], 'FITS EVERYBODY T-SHIRT | COCOA');
  assert.equal(f.status, 'watch');
  assert.match(f.detail, /Only Shopify’s inferred spec/);
  assert.ok(f.ask);
  assert.equal(g.status, 'ok');
});

// A link to a sold-out size or colour (seen live: a tentree sweater on CHANGE)
// made Catalog answer not_found although the product was still on sale.
import { resolve, withoutVariant, pickVariant } from '../lib/forewise.mjs';

const PAGE = 'https://shop.test/products/sweater';
const sweater = {
  id: 'gid://shopify/Product/1',
  title: 'Sweater',
  variants: [
    { id: 'gid://shopify/ProductVariant/10', url: `${PAGE}?variant=10`, availability: { available: false } },
    { id: 'gid://shopify/ProductVariant/11', url: `${PAGE}?variant=11`, availability: { available: true } },
  ],
};
const fakeCatalog = (known) => async ([id]) =>
  known.includes(id) ? { products: [structuredClone(sweater)] } : { products: [], messages: [{ code: 'not_found' }] };

test('variant links: strips only the variant, keeps the page', () => {
  assert.equal(withoutVariant(`${PAGE}?variant=99&ref=a`), `${PAGE}?ref=a`);
  assert.equal(withoutVariant(PAGE), null);
  assert.equal(withoutVariant('not a url'), null);
});

test('variant links: a sold-out option falls back to the product and says so', async () => {
  const r = await resolve(`${PAGE}?variant=99`, home, { lookupCatalog: fakeCatalog([PAGE]), findByLink: async () => null });
  assert.equal(r.linkedOptionUnavailable, true);
  assert.equal(r.variant.id, 'gid://shopify/ProductVariant/11'); // in stock, not the first listed
  assert.equal(r.exactVariantId, r.variant.id); // never checks out the vanished id
});

test('variant links: an option Catalog still has is kept exactly, no fallback', async () => {
  const r = await resolve(`${PAGE}?variant=10`, home, { lookupCatalog: fakeCatalog([`${PAGE}?variant=10`]) });
  assert.equal(r.linkedOptionUnavailable, false);
  assert.equal(r.exactVariantId, 'gid://shopify/ProductVariant/10');
});

test('variant links: a product Catalog does not have still fails honestly', async () => {
  await assert.rejects(
    resolve(`${PAGE}?variant=99`, home, { lookupCatalog: fakeCatalog([]), findByLink: async () => null }),
    (e) => e.status === 404 && /sold out or no longer listed/.test(e.message),
  );
});

test('variant links: a plain product link checks an option in stock', async () => {
  const r = await resolve(PAGE, home, { lookupCatalog: fakeCatalog([PAGE]) });
  assert.equal(r.variant.id, 'gid://shopify/ProductVariant/11');
  assert.equal(r.linkedOptionUnavailable, false);
  assert.equal(pickVariant(sweater, PAGE).id, 'gid://shopify/ProductVariant/10'); // the default without preferAvailable
});
