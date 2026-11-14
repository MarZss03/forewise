// The buyer's own checklist. Each item is answered from the store's own
// words: the listing first, then its policies. Known items have patterns for
// "yes" and "no"; anything else typed in is looked up word by word and, if
// the store never mentions it, left as "Not stated" with a question ready
// for the store (UCP Ask). Nothing is inferred.

const STOP = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'have', 'from', 'must', 'needs', 'need', 'should', 'want', 'into', 'your', 'free']);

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
    yes: [/free returns?/i, /return shipping is free/i, /prepaid return (label|shipping)/i, /we cover (the )?return shipping/i],
    no: [/restocking fee/i, /(customer|you)[^.]*(pay|responsible|bear)[^.]*return shipping/i, /return shipping is to be arranged by the customer/i, /final sale/i],
  },
  warranty: {
    label: 'Comes with a warranty',
    yes: [/\d+[- ]year[^.]{0,30}warranty/i, /warranty[^.]*\d+ (years?|months?|days)/i, /guarantee[d]?[^.]*\d+ years?/i],
    no: [/no warranty/i, /not covered by (any )?warranty/i],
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
  if (/free return|return.*free/.test(t)) return 'free_returns';
  if (/warrant|guarantee/.test(t)) return 'warranty';
  if (/made in canada|canadian/.test(t)) return 'made_in_canada';
  if (/(arriv|deliver|ship).*(week|day|fast|quick|soon)|within \d+ (days|weeks)/.test(t)) return 'ships_fast';
  return null;
}

// Longest stated delivery time, in days, from the shipping policy.
function leadTimeDays(sentences) {
  for (const s of sentences) {
    // "Scheduled 5 to 10 days in advance" is booking notice, not how long it takes.
    if (!/deliver|ship|dispatch|arrive/i.test(s.text) || /refund|return|in advance|scheduled|notice|damage|report/i.test(s.text)) continue;
    const m = s.text.match(/(\d+)\s*(?:to|-|–)\s*(\d+)\s*(business |working )?(days|weeks)/i) || s.text.match(/within (\d+)()\s*(business |working )?(days|weeks)/i);
    if (m) {
      const hi = Number(m[2] || m[1]);
      return { days: /week/i.test(m[4]) ? hi * 7 : m[3] ? Math.ceil(hi * 1.4) : hi, sentence: s };
    }
  }
  return null;
}

export function checkCustom({ product, variant, policies, items = [] }) {
  const url = variant.url?.split('?')[0];
  const listingLines = (product.descriptionText || '')
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s && !/[{}]/.test(s))
    .map((text) => ({ text, src: { kind: 'catalog', label: 'Shopify Catalog listing', url } }));
  const specLines = (product.metadata?.tech_specs || []).map((text) => ({ text, src: { kind: 'catalog_inferred', label: 'Shopify Catalog spec (AI-inferred by Shopify)', url } }));
  const policyLines = ['refund_policy', 'shipping_policy'].flatMap((k) =>
    (policies?.[k]?.sentences || []).map((s) => ({ text: s.text, src: { kind: 'seller_policy', label: k === 'shipping_policy' ? 'Seller shipping policy' : 'Seller refund policy', url: policies[k].url } })),
  );
  // Seller text first, inferred specs last.
  const all = [...listingLines, ...policyLines, ...specLines];
  const find = (patterns) => {
    for (const re of patterns) {
      const hit = all.find((l) => re.test(l.text));
      if (hit) return hit;
    }
    return null;
  };
  const ev = (hit) => [{ quote: hit.text, section: '', source: hit.src }];

  return items.slice(0, 6).map((raw) => {
    const item = raw.trim().slice(0, 60);
    const key = presetFor(item);
    const base = { id: `mine_${slug(item)}`, topic: 'Your checklist', mine: true, label: item, ask: `Is the ${product.title} ${item.toLowerCase()}?` };

    if (key === 'ships_fast') {
      const lt = leadTimeDays(policies?.shipping_policy?.sentences || []);
      if (!lt) return { ...base, status: 'unknown', title: `${item}: not stated`, detail: '', evidence: [], ask: `How long does delivery of the ${product.title} usually take?` };
      const ok = lt.days <= 14;
      return { ...base, status: ok ? 'ok' : 'watch', title: ok ? `${item}: yes, up to ${lt.days} days` : `${item}: no, up to ${lt.days} days`, detail: '', evidence: ev({ text: lt.sentence.text, src: { kind: 'seller_policy', label: 'Seller shipping policy', url: policies.shipping_policy.url } }), ask: null };
    }

    if (key) {
      const p = PRESETS[key];
      const no = find(p.no);
      const yes = !no && find(p.yes);
      if (no) {
        // Say why, in a few words, from the sentence that answered it.
        const why = /restocking/i.test(no.text) ? ', restocking fee' : /return shipping/i.test(no.text) ? ', you pay return shipping' : /final sale/i.test(no.text) ? ', final sale' : /assembl/i.test(no.text) ? ', assembly required' : '';
        return { ...base, status: 'watch', severity: 'high', title: `${item}: no${why}`, detail: '', evidence: ev(no), ask: null };
      }
      if (yes) return { ...base, status: 'ok', title: `${item}: yes`, detail: yes.src.kind === 'catalog_inferred' ? 'Only Shopify’s inferred spec says so.' : '', evidence: ev(yes), ask: null };
      return { ...base, status: 'unknown', title: `${item}: not stated`, detail: '', evidence: [] };
    }

    // Free text: find where the store mentions it, and show those words.
    // We don't judge yes or no from a keyword; the buyer reads it, or asks.
    const words = item.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w));
    const hit = words.length && all.find((l) => words.every((w) => l.text.toLowerCase().includes(w.replace(/s$/, ''))));
    if (hit) return { ...base, status: 'unknown', title: `${item}: mentioned, read it`, detail: '', evidence: ev(hit) };
    return { ...base, status: 'unknown', title: `${item}: not stated`, detail: '', evidence: [] };
  });
}
