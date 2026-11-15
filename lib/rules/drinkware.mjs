// Drinkware: tumblers, bottles, mugs. The questions that change whether one
// works for you: the dishwasher, leaks in a bag, the car's cup holder, how long
// it keeps a drink cold or hot, and whether a lost lid or straw can be replaced.
// Answered from the listing first, then the store's FAQ, then Shopify's
// inferred spec. A store-wide FAQ line counts only when it isn't about a
// different kind of product, and a hedged line ("if", "any items that") is
// shown as a pointer, never as a yes or no.

export const DRINKWARE = /\b(tumbler|water bottle|bottle|mug|travel mug|tumbler cup|flask|thermos|quencher|iceflow|canteen|sippy)\b/i;

const OTHER_PRODUCT = /\b(food jars?|coolers?|coffee makers?|french press|percolators?|cook ?sets?|lunch ?box(es)?|growlers?|jambalaya|camp)\b/i;
const HEDGED = /\b(if|whether|any items?|some|most of our|will show)\b/i;

const CHECKS = {
  dishwasher: {
    topic: 'Dishwasher',
    needs: (home) => home.dishwasher !== 'no',
    yes: /\bdishwasher[- ]safe\b|\bsafe (for|in) (the )?dishwasher\b/i,
    no: /\b(hand[- ]wash only|not dishwasher[- ]safe|isn[’']t dishwasher[- ]safe|do not (put|place|wash)[^.]{0,20}dishwasher)\b/i,
    yesTitle: 'Dishwasher-safe, the store says',
    noTitle: 'Hand-wash only',
    ask: 'Is it dishwasher-safe, including the lid and straw?',
  },
  leaks: {
    topic: 'Leaks',
    needs: () => true,
    yes: /\bleak[- ]?proof\b/i,
    no: /\b(not leak[- ]?proof|isn[’']t leak[- ]?proof|leak[- ]resistant|spill[- ]resistant|may leak|will leak)\b/i,
    yesTitle: 'Leakproof, the store says',
    noTitle: 'Leak-resistant, not leakproof',
    ask: 'Is it leakproof when closed, for example tipped over in a bag?',
  },
  cupholder: {
    topic: 'Cup holder',
    needs: (home) => home.cupholder !== 'no',
    yes: /\bfits?[^.]{0,30}\bcup ?holders?\b|\bcup ?holder[- ](friendly|compatible)\b/i,
    no: /\b(doesn[’']t|does not|won[’']t|will not) fit[^.]{0,30}\bcup ?holders?\b/i,
    yesTitle: 'Fits a car cup holder, the store says',
    noTitle: 'Doesn’t fit a standard cup holder',
    ask: 'Does it fit a standard car cup holder?',
  },
  parts: {
    topic: 'Replacement parts',
    needs: () => true,
    yes: /\breplacement (parts|lids?|straws?)\b[^.]{0,40}\b(available|sold|buy)|\b(lids?|straws?)[^.]{0,20}sold separately\b/i,
    no: /\bno replacement (parts|lids?|straws?)\b/i,
    yesTitle: 'Replacement lids and straws are sold',
    noTitle: 'No replacement parts',
    ask: 'Can I buy a replacement lid or straw for it?',
  },
};

// "keeps drinks cold for 11 hours, iced for 2 days"
function temperature(text) {
  const out = [];
  const re = /\b(cold|iced?|hot)\b[^.]{0,25}?\b(?:for|up to)\s*(?:up to\s*)?(\d{1,3})\s*(hours?|hrs?|days?)/gi;
  let m;
  while ((m = re.exec(text))) out.push(`${m[1].toLowerCase()} ${m[2]} ${/^d/i.test(m[3]) ? (m[2] === '1' ? 'day' : 'days') : 'h'}`);
  return out;
}

export function checkDrinkware({ product, variant, policies, faq, home = {} }) {
  const url = variant.url?.split('?')[0];
  const listing = (product.descriptionText || '').split(/\n|(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)
    .map((text) => ({ text, src: { kind: 'catalog', label: 'Shopify Catalog listing', url } }));
  const faqLines = (faq?.sentences || []).filter((s) => !OTHER_PRODUCT.test(s.text) && !OTHER_PRODUCT.test(s.section || ''))
    .map((s) => ({ text: s.text, section: s.section, src: { kind: 'merchant_faq', label: 'Store FAQ', url: faq.url } }));
  const spec = (product.metadata?.tech_specs || []).map((text) => ({ text, src: { kind: 'catalog_inferred', label: 'Shopify Catalog spec (AI-inferred by Shopify)', url } }));
  const firm = [...listing, ...faqLines.filter((l) => !HEDGED.test(l.text)), ...spec];
  const ev = (l) => [{ quote: l.text, section: l.section && l.src.kind === 'merchant_faq' ? l.section : '', source: l.src }];

  const findings = [];
  for (const [id, c] of Object.entries(CHECKS)) {
    if (!c.needs(home)) continue;
    const no = firm.find((l) => c.no.test(l.text));
    const yes = !no && firm.find((l) => c.yes.test(l.text) && !c.no.test(l.text));
    if (no) { findings.push({ id, topic: c.topic, status: 'watch', basis: 'store', title: c.noTitle, detail: '', evidence: ev(no), ask: null }); continue; }
    if (yes) {
      const inferred = yes.src.kind === 'catalog_inferred';
      findings.push({ id, topic: c.topic, status: 'ok', basis: 'store', title: inferred ? c.yesTitle.replace(', the store says', ', per Shopify’s spec') : c.yesTitle, detail: inferred ? 'Only Shopify’s inferred spec says so.' : '', evidence: ev(yes), ask: null });
      continue;
    }
    // Not stated for this product. A hedged FAQ line can still point the way.
    const hint = faqLines.find((l) => HEDGED.test(l.text) && (c.yes.test(l.text) || c.no.test(l.text)));
    findings.push({
      id, topic: c.topic, status: 'unknown', basis: 'missing', title: 'Not stated for this product',
      detail: hint ? 'The store’s FAQ only speaks generally. Here’s what it says:' : '',
      evidence: hint ? ev(hint) : [], ask: c.ask,
    });
  }

  const temp = firm.map((l) => ({ l, t: temperature(l.text) })).find((x) => x.t.length);
  findings.push(temp
    ? { id: 'temp', topic: 'Hot and cold', status: 'ok', basis: 'store', title: temp.t.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(', '), detail: '', evidence: ev(temp.l), ask: null }
    : { id: 'temp', topic: 'Hot and cold', status: 'unknown', basis: 'missing', title: 'Not stated', detail: '', evidence: [], ask: 'How long does it keep drinks cold, and hot?' });
  return findings;
}
