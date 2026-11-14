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
