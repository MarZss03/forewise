// The buyer's own checklist. Each item is answered from the store's own
// words: the listing first, then its policies. Known items have patterns for
// "yes" and "no"; anything else typed in is looked up word by word and, if
// the store never mentions it, left as "Not stated" with a question ready
// for the store (UCP Ask). Nothing is inferred.

import { forOnlineBuyer } from '../text.mjs';
import { intentOf, answerIntent, askFor } from './intent.mjs';

// Words that say nothing on their own: "made", "quality", "good".
const STOP = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'have', 'from', 'must', 'needs', 'need', 'should', 'want', 'into', 'your', 'free', 'made', 'item', 'product', 'quality', 'good', 'great', 'nice', 'very', 'really', 'not', 'any', 'all', 'has', 'are', 'is', 'can', 'will', 'its', 'one']);

// Countries and regions people say "made in" about, with the words stores use.
const ORIGINS = [
  ['usa', 'the USA', /\b(usa|u\.s\.a\.?|u\.s\.|united states|america)\b/i],
  ['canada', 'Canada', /\b(canada|canadian|ontario|qu[ée]bec|british columbia|alberta|manitoba|saskatchewan|nova scotia|new brunswick|prince edward island|newfoundland)\b/i],
  ['china', 'China', /\bchina\b/i], ['vietnam', 'Vietnam', /\bviet ?nam\b/i], ['india', 'India', /\bindia\b/i],
  ['mexico', 'Mexico', /\bmexico\b/i], ['portugal', 'Portugal', /\bportugal\b/i], ['italy', 'Italy', /\bital(y|ian)\b/i],
  ['turkey', 'Türkiye', /\b(turkey|t[uü]rkiye|turkish)\b/i], ['japan', 'Japan', /\bjapan\b/i], ['germany', 'Germany', /\bgermany\b/i],
  ['uk', 'the UK', /\b(uk|united kingdom|england|britain)\b/i], ['france', 'France', /\bfrance\b/i], ['spain', 'Spain', /\bspain\b/i],
  ['poland', 'Poland', /\bpoland\b/i], ['malaysia', 'Malaysia', /\bmalaysia\b/i], ['indonesia', 'Indonesia', /\bindonesia\b/i],
  ['taiwan', 'Taiwan', /\btaiwan\b/i], ['brazil', 'Brazil', /\bbrazil\b/i], ['bangladesh', 'Bangladesh', /\bbangladesh\b/i],
];
// "Made in X" / "X-made" / "Crafted in X". Returns the country only when X is one.
function originOf(text) {
  // Try every way stores phrase it; the first that names a real place wins.
  const tries = [text.match(/\b(?:made|manufactured|crafted|built|produced|assembled)\s+in\s+([^.,;:()\n]{2,40})/i), text.match(/\b([a-z.]+)[- ]made\b/i)];
  for (const m of tries) {
    const hit = m && ORIGINS.find(([, , re]) => re.test(m[1]));
    if (hit) return { key: hit[0], name: hit[1] };
  }
  return null;
}

// "Under 30 lbs", "max 80 in", "at least 60 cm". Units are compared as stated.
const UNITS = { lb: /lbs?|pounds?/, kg: /kgs?|kilograms?/, in: /in(ch(es)?)?\b|"|″/, cm: /cm\b|centimet(er|re)s?/ };
function limitOf(item) {
  const m = item.match(/\b(under|below|less than|at most|max(?:imum)?|up to|over|above|more than|at least|min(?:imum)?)\s*(\d+(?:\.\d+)?)\s*([a-z"″]+)/i);
  if (!m) return null;
  const unit = Object.keys(UNITS).find((u) => UNITS[u].test(m[3].toLowerCase()));
  if (!unit) return null;
  return { max: /under|below|less|most|max|up to/i.test(m[1]), n: Number(m[2]), unit };
}
// The first number stated with that unit, in a line that names the right thing.
function valueIn(text, limit) {
  if (limit.unit === 'lb' || limit.unit === 'kg') {
    if (!/weigh/i.test(text)) return null;
  } else if (!/dimension|width|wide|height|tall|depth|deep|length|size|measure/i.test(text)) return null;
  const re = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:${UNITS[limit.unit].source})`, 'i');
  const m = text.match(re);
  return m ? Number(m[1]) : null;
}

// Known checklist items: id, label, and how the store would say yes or no.
export const PRESETS = {
  pets: {
    label: 'Pet-friendly',
    yes: [/pet[- ]friendly/i, /scratch[- ]resistant/i, /claw[- ]resistant/i, /performance fabric/i, /perfect for (kids and )?pets/i, /safe for pets/i],
    no: [/not (recommended|suitable) for pets/i],
  },
  no_assembly: {
    label: 'No assembly needed',
    yes: [/no assembly/i, /assembly not required/i, /fully assembled/i, /arrives assembled/i, /ready to use out of the box/i],
    no: [/assembly (is )?required/i, /requires? assembly/i, /easy (to )?assembl/i, /assembly: (?!no|none|not)/i, /hardware (is )?included/i],
  },
  free_returns: {
    label: 'Free returns',
    yes: [/(?<![-\w])free returns?\b/i, /returns? (are|is) (always )?free/i, /return shipping is free/i, /prepaid return (label|shipping)/i, /we (will )?(cover|shoulder|pay)( for)? (the cost of )?(all )?return shipping/i],
    // 'Products marked Final Sale cannot be returned' is about other products, so it isn't a no here.
    no: [/restocking fee/i, /return (shipping )?fee/i, /\b(all|every) (sales?|items?|purchases?) (are|is) final\b/i, /(cost of return(ing)?|return (shipping|postage|costs?))[^.]*(at the expense of|paid by|borne by|responsibility of) the (customer|buyer|purchaser)/i, /at the (customer|buyer)[’']?s? (own )?expense/i, /(fee|cost)[^.]*deducted from (the |your )?refund/i, /(customer|you)[^.]*(pay|responsible|bear)[^.]*return shipping/i, /return shipping is to be arranged by the customer/i, /refund,? minus (any |the )?(return |original )?shipping/i, /minus (any )?shipping (fees?|costs?)/i, /refund[^.]*\(?minus shipping/i, /final sale/i],
  },
  warranty: {
    label: 'Comes with a warranty',
    yes: [/warrant[^.]*life of the product/i, /lifetime warranty (covers|on|for)/i, /\d+[- ]year[^.]{0,30}warranty/i, /warranty[^.]*\d+ (years?|months?|days)/i, /guarantee[d]?[^.]*\d+ years?/i],
    no: [/\bno warranty\b/i, /(?:is|are) not covered by (?:any|a) warranty/i, /without (?:a |any )?warranty/i, /sold without warranty/i],
  },
  made_in_canada: {
    label: 'Made in Canada',
    yes: [/made in canada/i, /canadian[- ]made/i, /made in [a-z ]*(ontario|quebec|british columbia|alberta|nova scotia|manitoba|prince edward island)/i],
    no: [],
  },
  ships_fast: {
    label: 'Arrives within 2 weeks',
    yes: [],
    no: [],
    // judged from a stated delivery time, see below
  },
};

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);

export function presetFor(text) {
  const t = text.toLowerCase();
  if (/pet|cat|dog|scratch/.test(t)) return 'pets';
  if (/assembl/.test(t)) return 'no_assembly';
  if (/free return|return.*free|return.*(cost|fee|pay)|(cost|fee|pay).*return/.test(t)) return 'free_returns';
  if (/warrant|guarantee/.test(t)) return 'warranty';
  if (/(arriv|deliver|ship).*(week|day|fast|quick|soon)|within \d+ (days|weeks)/.test(t)) return 'ships_fast';
  return null;
}

// Longest stated delivery time, in days, from the shipping policy.
export function leadTimeDays(sentences) {
  for (const s of sentences) {
    // "Scheduled 5 to 10 days in advance" is booking notice, not how long it takes.
    // Dispatch ('ship orders within 1-2 days', 'leave our warehouse') isn't delivery: the line must speak of arriving.
    if (!/deliver|arriv|in transit|transit time|receive your/i.test(s.text) || /\b(leave|leaves|left) our warehouse|\bship (your )?orders? within|\bstrive to ship|\bdispatch(ed)? within/i.test(s.text) || /refund|return|in advance|scheduled|notice|damage|report|processing|to process|handling time|prepare|appointment|before your delivery/i.test(s.text)) continue;
    const m = s.text.match(/(\d+)\s*(?:to|-|–)\s*(\d+)\s*(business |working )?(days|weeks)/i) || s.text.match(/within (\d+)()\s*(business |working )?(days|weeks)/i);
    if (m) {
      const hi = Number(m[2] || m[1]);
      return { days: /week/i.test(m[4]) ? hi * 7 : m[3] ? Math.ceil(hi * 1.4) : hi, sentence: s };
    }
  }
  return null;
}

export function checkCustom({ product, variant, policies, faq, items = [] }) {
  const url = variant.url?.split('?')[0];
  const listingLines = (product.descriptionText || '')
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s && !/[{}]/.test(s))
    .map((text) => ({ text, src: { kind: 'catalog', label: 'Shopify Catalog listing', url } }));
  const specLines = (product.metadata?.tech_specs || []).map((text) => ({ text, src: { kind: 'catalog_inferred', label: 'Shopify Catalog spec (AI-inferred by Shopify)', url } }));
  const policyLines = ['refund_policy', 'shipping_policy'].flatMap((k) =>
    (policies?.[k]?.sentences || []).filter(forOnlineBuyer).map((s) => ({ text: s.text, section: s.section, src: { kind: policies[k].kind || 'seller_policy', label: policies[k].label || (k === 'shipping_policy' ? 'Seller shipping policy' : 'Seller refund policy'), url: policies[k].url } })),
  );
  // The merchant's own FAQ, beyond the Shopify-hosted policies.
  const faqLines = (faq?.sentences || []).map((s) => ({ text: s.text, section: s.section, src: { kind: 'merchant_faq', label: 'Store FAQ', url: faq.url } }));
  // Seller text first, inferred specs last.
  const all = [...listingLines, ...policyLines, ...faqLines, ...specLines];
  const find = (patterns, skip) => {
    for (const re of patterns) {
      const hit = all.find((l) => re.test(l.text) && !(skip && skip.some((s) => s.test(l.text))));
      if (hit) return hit;
    }
    return null;
  };
  const ev = (hit) => [{ quote: hit.text, section: hit.src.kind === 'merchant_faq' ? hit.section || '' : '', source: hit.src }];

  return items.slice(0, 6).map((raw) => {
    const item = raw.trim().slice(0, 60);
    const key = presetFor(item);
    const base = { id: `mine_${slug(item)}`, topic: 'Your checklist', mine: true, label: item, basis: 'missing', ask: askFor(item, product.title, key) };
    // A question about returns is read for what it means, then judged against what the store already said.
    const intent = intentOf(item);
    if (intent) {
      const a = answerIntent(intent, all);
      if (a) return { ...base, status: a.status, severity: a.severity, basis: a.basis, title: `${item}: ${a.answer}`, detail: a.detail, evidence: a.evidence, ask: a.basis === 'interpreted' ? base.ask : null };
      return { ...base, status: 'unknown', title: `${item}: not stated`, detail: '', evidence: [] };
    }

    if (key === 'ships_fast') {
      // The shipping policy first, then the store's FAQ answers about shipping.
      const shipLines = [
        ...(policies?.shipping_policy?.sentences || []).map((s) => ({ ...s, src: { kind: 'seller_policy', label: 'Seller shipping policy', url: policies.shipping_policy.url } })),
        ...faqLines.filter((l) => /ship|deliver/i.test(l.text + ' ' + (l.section || ''))),
      ];
      const lt = leadTimeDays(shipLines);
      if (!lt) return { ...base, status: 'unknown', title: `${item}: not stated`, detail: '', evidence: [] };
      const ok = lt.days <= 14;
      return { ...base, status: ok ? 'ok' : 'watch', basis: 'store', title: ok ? `${item}: yes, up to ${lt.days} days` : `${item}: no, up to ${lt.days} days`, detail: '', evidence: ev(lt.sentence), ask: null };
    }

    if (key) {
      const p = PRESETS[key];
      // "We will shoulder the cost of all return shipping fees" mentions a fee but says yes.
      const no = find(p.no, key === 'free_returns' ? [/we (will )?(cover|shoulder|pay)( for)? (the cost of )?(all )?return shipping/i] : null);
      const yes = !no && find(p.yes);
      if (no) {
        // The store says both: keep both, and let the shopper ask which applies.
        const alsoYes = key === 'free_returns' && find([/we (will )?(cover|shoulder|pay)( for)? (the cost of )?(all )?return shipping/i, /return shipping is free/i, /returns? (are|is) (always )?free/i]);
        // Say why, in a few words, from the sentence that answered it.
        const may = /\bmay\b/i.test(no.text) ? ' may apply' : '';
        const why = key === 'free_returns'
          ? (/return (shipping )?fee/i.test(no.text) ? `, ${no.text.match(/\$\s?\d+(?:\.\d{2})?/)?.[0] || 'a'} return fee` : /restocking/i.test(no.text) ? `, restocking fee${may}` : /return shipping|expense of the (customer|buyer)|cost of returning/i.test(no.text) ? ', you pay return shipping' : /final sale/i.test(no.text) ? ', final sale' : /deducted/i.test(no.text) ? `, shipping cost${may ? ' may be' : ' is'} deducted` : /minus/i.test(no.text) ? ', refund minus shipping fees' : /\b(all|every) (sales?|items?|purchases?) (are|is) final|do not accept returns/i.test(no.text) ? ', all sales are final' : '')
          : key === 'no_assembly' ? ', assembly required' : '';
        if (alsoYes) return { ...base, status: 'watch', severity: 'high', basis: 'store', title: `${item}: not fully${why}`, detail: 'The store also says it covers return shipping in some cases. Ask which applies to a change of mind.', evidence: [...ev(no), ...ev(alsoYes)] };
        return { ...base, status: 'watch', severity: 'high', basis: 'store', title: `${item}: no${why}`, detail: '', evidence: ev(no), ask: null };
      }
      if (yes) return { ...base, status: 'ok', basis: 'store', title: `${item}: yes`, detail: yes.src.kind === 'catalog_inferred' ? 'Only Shopify’s inferred spec says so.' : '', evidence: ev(yes), ask: null };
      return { ...base, status: 'unknown', title: `${item}: not stated`, detail: '', evidence: [] };
    }

    // "Made in <country>": a real origin check, not a keyword hunt.
    const origin = originOf(item);
    if (origin) {
      const said = all.map((l) => ({ l, c: originOf(l.text) })).filter((x) => x.c);
      const same = said.find((x) => x.c.key === origin.key);
      const other = !same && said[0];
      if (same) return { ...base, status: 'ok', basis: 'store', title: `${item}: yes`, detail: '', evidence: ev(same.l), ask: null };
      if (other) return { ...base, status: 'watch', severity: 'high', basis: 'store', title: `${item}: no, made in ${other.c.name}`, detail: '', evidence: ev(other.l), ask: null };
      return { ...base, status: 'unknown', title: `${item}: not stated`, detail: '', evidence: [], ask: `Where is the ${product.title} made?` };
    }

    // A limit with a number: "Under 30 lbs", "Less than 80 inches wide".
    const limit = limitOf(item);
    if (limit) {
      const stated = all.map((l) => ({ l, v: valueIn(l.text, limit) })).find((x) => x.v != null);
      if (!stated) return { ...base, status: 'unknown', title: `${item}: not stated`, detail: '', evidence: [] };
      const ok = limit.max ? stated.v <= limit.n : stated.v >= limit.n;
      return { ...base, status: ok ? 'ok' : 'watch', severity: ok ? 'normal' : 'high', basis: 'store', title: `${item}: ${ok ? 'yes' : 'no'}, ${stated.v} ${limit.unit}`, detail: '', evidence: ev(stated.l), ask: null };
    }

    // Free text: show where the store says it, never judge from a keyword.
    // Every meaningful word must appear as a whole word in the same sentence,
    // so "Made in USA" can't match "Made in cotton".
    const words = item.toLowerCase().split(/[^a-z0-9-]+/).filter((w) => w.length >= 3 && !STOP.has(w));
    const re = words.map((w) => new RegExp(`\\b${w.replace(/s$/, '').replace(/[-]/g, '[- ]?')}s?\\b`, 'i'));
    const hit = words.length && all.find((l) => re.every((r) => r.test(l.text)));
    if (hit) return { ...base, status: 'unknown', title: `${item}: mentioned, read it`, detail: '', evidence: ev(hit) };
    return { ...base, status: 'unknown', title: `${item}: not stated`, detail: '', evidence: [] };
  });
}
