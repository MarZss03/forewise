// The whole check, in order:
// 1. Shopify Catalog (UCP lookup_catalog): which exact item and seller is this?
// 2. The seller's own policies, linked from that Catalog record.
// 3. A live UCP checkout session at that seller: the real price, tax and automatic discounts.
// 4. Rules that hold the buyer's home against those sources and quote them.

import { lookupCatalog, searchCatalog } from './catalog.mjs';
import { sellerPolicies, merchantPages, fetchPolicy } from './policies.mjs';
import { checkToys, checkBeauty, TOYS, BEAUTY } from './rules/goods.mjs';
import { answerIntent } from './rules/intent.mjs';
import { createCheckout, askBusiness } from './store.mjs';
import { htmlToText } from './text.mjs';
import { checkFurniture } from './rules/furniture.mjs';
import { checkLaundry } from './rules/laundry.mjs';
import { checkKitchen } from './rules/kitchen.mjs';
import { checkCustom, leadTimeDays } from './rules/custom.mjs';
import { checkDrinkware, DRINKWARE } from './rules/drinkware.mjs';
import { money } from './text.mjs';

// Which questions make sense depends on what the thing is. Anything we don't
// recognise gets only the checks that apply to every purchase: returns and price.
const LAUNDRY = /\b(sweater|cardigan|hoodie|shirt|tee|t-shirt|jacket|coat|pants|jeans|knit|pullover|crew|bra|bralette|bodysuit|leggings|underwear|briefs?|thong|boxers?|shorts|socks|dress|skirt|loungewear|pajamas?|robe|rug|duvet|sheets?|towels?|blanket|throw|curtains?|pillowcases?)\b/i;
const KITCHEN = /\b(cookware|frying pan|fry pan|skillet|saucepan|sauté pan|dutch oven|wok|pots?( and | & )pans)\b/i;
const FURNITURE = /\b(sofa|loveseat|sectional|couch|futon|sleeper|chair|bed frame|bed|dresser|chest of drawers|nightstand|desk|table|bookshelf|bookcase|shelf|wardrobe|cabinet|tv stand|console|bench|ottoman|stool)\b/i;

export function categoryOf(product) {
  const t = product.title || '';
  if (KITCHEN.test(t)) return 'kitchen';
  if (DRINKWARE.test(t)) return 'drinkware';
  // Before clothing: a "Holiday Sweater Doll" is a toy, a "Lip Kit" is makeup.
  if (TOYS.test(t)) return 'toys';
  if (BEAUTY.test(t)) return 'beauty';
  if (LAUNDRY.test(t) && !/\b(rug pad|chair|table)\b/i.test(t)) return 'laundry';
  if (FURNITURE.test(t)) return 'furniture';
  return 'general';
}

export function contextFor(home) {
  return { address_country: 'CA', address_region: home.region || 'BC', currency: 'CAD', language: 'en' };
}

export function pickVariant(product, inputUrl, { preferAvailable = false } = {}) {
  const want = inputUrl ? new URL(inputUrl) : null;
  const variantParam = want?.searchParams.get('variant');
  const byId = variantParam && product.variants.find((v) => v.id.endsWith(`/${variantParam}`));
  const sameHost = (v) => v.url && new URL(v.url).host === want.host;
  const inStock = (v) => v.availability?.available !== false;
  const byHost = want && ((preferAvailable && product.variants.find((v) => sameHost(v) && inStock(v))) || product.variants.find(sameHost));
  return byId || byHost || (preferAvailable && product.variants.find(inStock)) || product.variants[0];
}

// The same product page without the size/colour the link picked.
export function withoutVariant(link) {
  try {
    const u = new URL(link);
    if (!u.searchParams.has('variant')) return null;
    u.searchParams.delete('variant');
    return u.toString();
  } catch {
    return null;
  }
}

export function trimProduct(p, v) {
  return {
    id: p.id,
    title: p.title,
    image: v.media?.[0]?.url || p.media?.[0]?.url || null,
    imageAlt: v.media?.[0]?.alt_text || p.media?.[0]?.alt_text || p.title,
    rating: p.rating || v.rating || null,
    variant: {
      id: v.id,
      title: v.title,
      price: v.price,
      list_price: v.list_price || null,
      available: v.availability?.available ?? null,
      url: v.url,
      checkout_url: v.checkout_url,
      options: v.options || [],
    },
    seller: { id: v.seller?.id, name: v.seller?.name, url: v.seller?.url },
  };
}

// lookup_catalog sometimes misses a URL that search_catalog returns verbatim
// (seen with skims.com). Fall back to searching the link's own product name and
// accept only a result on the same store with the same product path.
async function findByLink(link, home) {
  const u = new URL(link);
  const handle = u.pathname.match(/\/products\/([^/?#]+)/)?.[1];
  if (!handle) return null;
  const query = handle.replace(/[-_]+/g, ' ');
  const res = await searchCatalog({ query, context: contextFor(home), limit: 10 });
  const samePage = (v) => {
    try {
      const w = new URL(v.url);
      return w.host.replace(/^www\./, '') === u.host.replace(/^www\./, '') && w.pathname.replace(/\/$/, '').endsWith(`/products/${handle}`);
    } catch {
      return false;
    }
  };
  return (res.products || []).find((p) => p.variants?.some(samePage)) || null;
}

export async function resolve(input, home, deps = {}) {
  const lookup = deps.lookupCatalog || lookupCatalog;
  const byLink = deps.findByLink || findByLink;
  const t0 = Date.now();
  const res = await lookup([input], contextFor(home));
  let product = res.products?.[0];
  let via = 'lookup_catalog';
  // A link to a size or colour that sold out can vanish from Catalog while
  // the product is still on sale. Look up the product page itself, and say
  // plainly that the linked option is unavailable rather than failing.
  let linkedOptionUnavailable = false;
  const base = !product && withoutVariant(input);
  if (base) {
    product = (await lookup([base], contextFor(home))).products?.[0];
    if (product) {
      via = 'lookup_catalog (the linked size or colour is unavailable)';
      linkedOptionUnavailable = true;
    }
  }
  if (!product && /^https?:/.test(input)) {
    product = await byLink(input, home);
    via = 'search_catalog (lookup missed this link)';
  }
  if (!product) {
    const msg = res.messages?.[0];
    const err = new Error(
      msg?.code === 'not_found'
        ? 'Shopify Catalog doesn’t have this link. The product may be sold out or no longer listed, and Forewise works only with products sold by Shopify merchants.'
        : 'Shopify Catalog couldn’t resolve this link.',
    );
    err.status = 404;
    throw err;
  }
  product.descriptionText = htmlToText(product.description?.html || product.description?.plain || '');
  const link = /^https?:/.test(input) ? input : null;
  // No size or colour in the link, or the linked one is gone: check one the store has in stock.
  const variant = pickVariant(product, link, { preferAvailable: linkedOptionUnavailable || !withoutVariant(link) });
  // Catalog may hold only some of a store's variants. If the link names one
  // Catalog didn't return (a size, a colour), keep that exact id: the
  // store's own UCP checkout will confirm it, and we never silently swap in a
  // sibling. The one exception is an option Catalog no longer has at all,
  // and then the shopper is told (linkedOptionUnavailable).
  const param = !linkedOptionUnavailable && link && new URL(link).searchParams.get('variant');
  const exactVariantId = param && !variant.id.endsWith(`/${param}`) ? `gid://shopify/ProductVariant/${param}` : variant.id;
  return { product, variant, exactVariantId, via, linkedOptionUnavailable, ms: Date.now() - t0 };
}

export async function check(input, home) {
  const trace = [];
  const step = async (label, detail, fn) => {
    const t = Date.now();
    try {
      const out = await fn();
      trace.push({ label, detail: typeof detail === 'function' ? detail(out) : detail, ms: Date.now() - t, ok: true });
      return out;
    } catch (e) {
      trace.push({ label, detail: String(e.message || e), ms: Date.now() - t, ok: false });
      return null;
    }
  };

  const resolved = await resolve(input, home);
  const { product, variant } = resolved;
  trace.push({ label: `Shopify Catalog · ${resolved.via}`, detail: `${product.title} · ${variant.seller?.name}`, ms: resolved.ms, ok: true });

  const category = categoryOf(product);
  let findings = [];

  const [policies, co, pages] = await Promise.all([
    step('Seller policies', (p) => `shipping ${p.shipping_policy.sentences.length} · refund ${p.refund_policy.sentences.length} sentences`, () =>
      sellerPolicies(variant.seller),
    ),
    step('UCP · create_checkout', (c) => `${c.session.status} · ${c.session.line_items?.[0]?.item?.title || ''}`, () =>
      createCheckout(variant.seller.url, resolved.exactVariantId, contextFor(home)),
    ),
    step('Store FAQ and contact page', (p) => `${p.faq ? `FAQ ${p.faq.sentences.length} sentences` : 'no FAQ page'} · ${p.support ? 'contact page found' : 'no contact page'}`, () =>
      merchantPages(variant.seller.url),
    ),
  ]);
  const faq = pages?.faq || null;

  // A refund policy that only points to the store's own returns page ("View our return policies here: …"): read that page.
  const refDoc = policies?.refund_policy;
  if (refDoc && refDoc.sentences.length < 6) {
    const link = (refDoc.text || '').match(/https?:\/\/[^\s"'<>)]+\/pages\/[^\s"'<>)]*return[^\s"'<>)]*/i)?.[0];
    let same = false;
    try { same = link && new URL(link).host.replace(/^www\./, '') === new URL(variant.seller.url).host.replace(/^www\./, ''); } catch {}
    if (same) {
      const page = await step('Store returns page', (p) => `${p.sentences.length} sentences`, () => fetchPolicy(link));
      if (page?.ok && page.sentences.length > refDoc.sentences.length) policies.refund_policy = { ...page, type: 'refund_policy', kind: 'merchant_page', label: 'Store returns page' };
    }
  }

  // A checkout the store refuses (sold out, not shippable) is a finding, not a CA$0 price.
  const coError = co?.session?.ucp?.status === 'error' ? (co.session.messages || []).find((m) => m.type === 'error') : null;
  const checkout = co && !coError ? summarizeCheckout(co.session) : null;
  const shown = trimProduct(product, variant);
  shown.variant.linkedUnavailable = !!resolved.linkedOptionUnavailable;
  const line = co?.session.line_items?.[0]?.item;
  if (line) {
    // The store's checkout is the authority on the exact variant.
    const sep = line.title.lastIndexOf(' - ');
    shown.variant.id = line.id;
    shown.variant.title = sep > 0 ? line.title.slice(sep + 3) : '';
    shown.variant.confirmed = true;
    // Did the buyer's link name this size/colour, or is it the store's first option?
    shown.variant.fromLink = /^https?:/.test(input) && new URL(input).searchParams.has('variant') && !resolved.linkedOptionUnavailable;
    shown.variant.price = { amount: line.price, currency: checkout.currency || shown.variant.price.currency };
    if (line.image_url) shown.image = line.image_url;
  }

  // Returns and checkout price apply to every purchase; delivery, fit and
  // assembly only to furniture. Each category adds its own routine checks.
  const commerce = checkFurniture({
    product,
    variant,
    policies: policies || { shipping_policy: { sentences: [] }, refund_policy: { sentences: [] } },
    checkout,
    home,
    bulky: category === 'furniture',
  });
  const common = commerce.filter((f) => f.id === 'if_wrong' || f.id === 'discount');
  if (category === 'furniture') findings = commerce;
  else if (category === 'laundry') findings = [...checkLaundry({ product, variant, home }), ...common];
  else if (category === 'kitchen') findings = [...checkKitchen({ product, variant, home }), ...common];
  else if (category === 'drinkware') findings = [...checkDrinkware({ product, variant, policies, faq, home }), ...common];
  else if (category === 'toys') findings = [...checkToys({ product, variant, home }), ...common];
  else if (category === 'beauty') findings = [...checkBeauty({ product, variant, home }), ...common];
  else findings = common;

  if (coError) {
    const sold = coError.code === 'out_of_stock';
    findings.unshift({ id: 'stock', topic: 'Availability', status: 'watch', severity: 'high', basis: 'store', title: sold ? 'Sold out in this size and colour' : `The store’s checkout refused it: ${coError.content}`, detail: sold ? 'The store’s live checkout says so. Another size or colour may be in stock on its page.' : '', evidence: [{ quote: `${coError.content} (${coError.code})`, data: true, section: '', source: { kind: 'ucp_checkout', label: 'Live UCP checkout session' } }], ask: null, exception: 'I’ll pick another size or colour' });
  }
  // Toys and makeup are often bought as gifts or tried once: can it go back once opened? Asked for the buyer.
  const wrongF = findings.find((f) => f.id === 'if_wrong');
  if ((category === 'toys' || category === 'beauty') && !wrongF?.noReturns && !(home.custom || []).some((c) => /open/i.test(c))) {
    const doc = policies?.refund_policy;
    const rl = [
      ...(doc?.sentences || []).map((s) => ({ text: s.text, section: s.section, src: { kind: doc.kind || 'seller_policy', label: doc.label || 'Seller refund policy', url: doc.url } })),
      ...(faq?.sentences || []).map((s) => ({ text: s.text, section: s.section, src: { kind: 'merchant_faq', label: 'Store FAQ', url: faq.url } })),
    ];
    const a = answerIntent({ topic: 'returns', condition: 'opened' }, rl);
    findings.push(a
      ? { id: 'opened', topic: 'Once opened', status: a.status, severity: a.severity, basis: a.basis, title: a.answer, detail: a.detail, evidence: a.evidence, ask: a.basis === 'interpreted' ? 'Can I return it once the box is opened?' : null }
      : { id: 'opened', topic: 'Once opened', status: 'unknown', basis: 'missing', title: 'Not stated', detail: '', evidence: [], ask: 'Can I return it once the box is opened?' });
  }

  // Universal checks: shipping (furniture has its own delivery check) and warranty.
  if (category !== 'furniture') findings.push(shippingFinding({ product, policies, faq, checkout, price: shown.variant.price, home }));

  // Warranty, when the store states one: part of any professional checklist.
  const [w] = checkCustom({ product, variant, policies, faq, items: ['Comes with a warranty'] });
  const wq = w.status === 'ok' && w.evidence[0]?.quote;
  if (wq && !(home.custom || []).some((c) => /warrant|guarantee/i.test(c))) {
    const len = wq.match(/(\d+)[- ]?(years?|months?)/i);
    const life = /lifetime|life of the product/i.test(wq);
    const scopeOnly = wq.match(/on (the )?([a-z ]+?) only/i)?.[2];
    const notIncl = wq.match(/\(not including ([^)]+)\)/i)?.[1];
    findings.push({
      id: 'warranty',
      topic: 'Warranty',
      status: 'ok',
      title: `${life ? 'Lifetime' : len ? `${len[1]}-${len[2].toLowerCase().replace(/s$/, '')}` : 'Stated'} warranty${scopeOnly ? `, ${scopeOnly.toLowerCase()} only` : ''}${notIncl ? `, not ${notIncl.toLowerCase()}` : ''}`,
      detail: '',
      evidence: w.evidence,
      ask: null,
    });
  } else if (!wq && category !== 'laundry' && !(home.custom || []).some((c) => /warrant|guarantee/i.test(c))) {
    // Durable goods: say plainly when no warranty is stated.
    findings.push({ id: 'warranty', topic: 'Warranty', status: 'unknown', basis: 'missing', title: 'Not stated', detail: '', evidence: [], ask: `Does the ${product.title.split('|')[0].trim()} come with a warranty, and what does it cover?` });
  }

  // The buyer's own must-haves, answered from the same sources.
  findings.push(...checkCustom({ product, variant, policies, faq, items: home.custom || [] }));

  // A possible final sale changes what "sending it back" means.
  const finalSale = findings.find((f) => f.id === 'discount' && f.status === 'watch');
  const wrong = findings.find((f) => f.id === 'if_wrong');
  if (finalSale && wrong && wrong.status !== 'unknown') {
    wrong.detail = `If the discount makes it final sale, it can’t go back at all. ${wrong.detail}`;
  }

  // Every finding says how it was reached: the store said it, Forewise read it from the store's terms, or nobody says.
  for (const f of findings) if (!f.basis) f.basis = f.status === 'unknown' ? 'missing' : f.evidence?.[0]?.source?.kind === 'catalog_inferred' ? 'inferred' : 'store';
  inferredToDecide(findings, product.title);
  const support = pages?.support?.url || null;
  return { category, product: shown, findings: rank(findings), checkout, support, faqUrl: faq?.url || null, trace, checkedAt: new Date().toISOString() };
}

// A yes that only Shopify's inferred spec gives isn't confirmed by the store, so the
// shopper decides: it moves to "to decide", says why, and can be asked of the store.
export function inferredToDecide(findings, title = '') {
  const short = title.split('|')[0].replace(/\s+/g, ' ').trim();
  for (const f of findings) {
    const onlyInferred = f.evidence?.length && f.evidence.every((e) => e.source?.kind === 'catalog_inferred');
    if (f.status !== 'ok' || !(f.basis === 'inferred' || onlyInferred)) continue;
    f.status = 'watch';
    f.severity = 'normal';
    f.basis = 'inferred';
    f.detail = 'Only Shopify’s inferred spec says so. The store itself doesn’t.';
    f.ask = f.ask || `Can you confirm this for the ${short}: ${(f.mine ? f.label : f.topic).toLowerCase()}?`;
    f.exception = 'Good enough for me';
  }
  return findings;
}

// Shipping cost and time, from the store's shipping policy and FAQ.
// A UCP checkout without an address doesn't price shipping, so this is what the store states.
const FREE_OVER = /\bfree (?:standard )?shipping\b[^.]{0,40}?\b(?:over|above|of|orders? (?:over|above|of))\s*(?:CA|C)?\$\s?(\d+(?:\.\d{2})?)/i;
export function shippingFinding({ product, policies, faq, price }) {
  const lines = [
    ...(policies?.shipping_policy?.sentences || []).map((s) => ({ text: s.text, section: '', src: { kind: 'seller_policy', label: 'Seller shipping policy', url: policies.shipping_policy.url } })),
    ...(faq?.sentences || []).filter((s) => /ship|deliver/i.test(s.text + ' ' + (s.section || ''))).map((s) => ({ text: s.text, section: s.section, src: { kind: 'merchant_faq', label: 'Store FAQ', url: faq.url } })),
  ];
  const ev = (l) => ({ quote: l.text, section: l.src.kind === 'merchant_faq' ? l.section || '' : '', source: l.src });
  const free = lines.map((l) => ({ l, m: l.text.match(FREE_OVER) })).find((x) => x.m);
  const lt = leadTimeDays(lines);
  const ltLine = lt && lines.find((l) => l.text === lt.sentence.text);
  const evidence = [free && ev(free.l), ltLine && ev(ltLine)].filter(Boolean);
  const when = lt ? `, arrives in up to ${lt.days} days` : '';
  if (free) {
    const over = Number(free.m[1]) * 100;
    const amount = price?.amount ?? 0;
    const cur = price?.currency || 'CAD';
    if (amount >= over) return { id: 'shipping', topic: 'Shipping', status: 'ok', basis: 'interpreted', title: `Free shipping, orders over ${money(over, cur)}${when}`, detail: '', evidence, ask: null };
    return { id: 'shipping', topic: 'Shipping', status: 'watch', basis: 'interpreted', title: `Shipping extra: free only over ${money(over, cur)}${when}`, detail: `This is ${money(amount, cur)} on its own. The exact cost shows at checkout once you add an address.`, evidence, ask: null };
  }
  if (lt) return { id: 'shipping', topic: 'Shipping', status: 'ok', basis: 'store', title: `Arrives in up to ${lt.days} days; cost shown at checkout`, detail: '', evidence, ask: null };
  return { id: 'shipping', topic: 'Shipping', status: 'unknown', basis: 'missing', title: 'Cost and time not stated', detail: 'The exact cost shows at checkout once you add an address.', evidence: [], ask: `How much is shipping for the ${product.title.split('|')[0].trim()}, and how long does it take?` };
}

function summarizeCheckout(s) {
  const get = (type) => s.totals?.find((t) => t.type === type)?.amount ?? 0;
  return {
    status: s.status,
    continue_url: s.continue_url,
    expires_at: s.expires_at,
    totals: s.totals || [],
    discounts: s.discounts?.applied || [],
    subtotal: get('subtotal'),
    goods: get('subtotal') + get('discount'),
    tax: get('tax'),
    total: get('total'),
    currency: s.currency,
  };
}

// The single thing to lead with: a high-severity watch, then any watch, then a high unknown.
function rank(findings) {
  // Among silences, the buyer's own questions come before the store's routine ones.
  const score = (f) => (f.status === 'watch' ? 2 : f.status === 'unknown' ? 1 : 0) * 10 + (f.severity === 'high' ? 5 : 0) + (f.cost ? 1 : 0) + (f.status === 'unknown' && f.mine ? 1 : 0) - (f.id === 'shipping' && f.status === 'unknown' ? 1 : 0);
  const lead = [...findings].sort((a, b) => score(b) - score(a))[0];
  return findings.map((f) => ({ ...f, lead: f === lead && score(f) > 0 }));
}

export async function ask(sellerUrl, question, ids, home) {
  return askBusiness(sellerUrl, question, ids, contextFor(home));
}

// Same kind of item, from other Shopify merchants who deliver here, run
// through the same policy checks. Ranked by what being wrong would cost you.
// Same kind of thing in the same price band: a CA$1,300 sofa shouldn't be
// "replaced" by a CA$20 slipcover.
const KIND = /\b(sofa|loveseat|sectional|couch|futon|sleeper|armchair|accent chair|bed frame|dresser|desk|dining table|coffee table|bookshelf|wardrobe)\b/i;

export async function alternatives(productId, home, excludeShop, { title = '', price = 0 } = {}) {
  const kind = title.match(KIND)?.[1] || 'sofa';
  const seats = title.match(/\b(2|3)[- ]?seat(er)?\b/i)?.[0] || '';
  const res = await searchCatalog({
    query: `${seats} ${kind}`.trim(),
    filters: {
      ships_to: { country: 'CA', region: home.region || 'BC' },
      ...(price ? { price: { min: Math.round(price * 0.4), max: Math.round(price * 1.3) } } : {}),
    },
    context: contextFor(home),
    limit: 20,
  });
  const seen = new Set([excludeShop]);
  const picks = [];
  for (const p of res.products || []) {
    const v = p.variants?.[0];
    if (!v?.seller || seen.has(v.seller.id) || v.price.currency !== 'CAD') continue;
    seen.add(v.seller.id);
    picks.push({ p, v });
    if (picks.length >= 8) break;
  }
  const out = await Promise.all(
    picks.map(async ({ p, v }) => {
      p.descriptionText = htmlToText(p.description?.html || p.description?.plain || '');
      const policies = await sellerPolicies(v.seller);
      const findings = checkFurniture({ product: p, variant: v, policies, checkout: null, home });
      const wrong = findings.find((f) => f.id === 'if_wrong');
      const getIn = findings.find((f) => f.id === 'getting_in');
      const fit = findings.find((f) => f.id === 'fit');
      return {
        ...trimProduct(p, v),
        summary: { getting_in: getIn, fit, if_wrong: wrong },
        watch: findings.filter((f) => f.status === 'watch').length,
        unknown: findings.filter((f) => f.status === 'unknown').length,
        returnCost: wrong?.status === 'unknown' ? null : (wrong?.cost || 0) + (getIn?.cost || 0),
      };
    }),
  );
  return out
    .filter((a) => a.returnCost !== null)
    .sort((a, b) => a.unknown + a.watch - (b.unknown + b.watch) || a.returnCost - b.returnCost)
    .slice(0, 3);
}
