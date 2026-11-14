// Kitchen: does this cookware work with the stove and sink you actually have?
// Seller's own words outrank Shopify's AI-inferred specs. On the Meyer set the
// seller says "Oven Safe to 400F" while the inferred spec says 500°F.

const listing = (url) => ({ kind: 'catalog', label: 'Shopify Catalog listing', url });
const inferred = (url) => ({ kind: 'catalog_inferred', label: 'Shopify Catalog spec (AI-inferred by Shopify)', url });

const STOVE = {
  induction: { label: 'induction', yes: [/induction (compatible|ready|safe|friendly|capable)/i, /all (stovetops|cooktops|hobs|heat sources)/i, /including induction/i, /stovetop compatibility:[^.]*induction/i], no: [/not (suitable|compatible|recommended) (for|with) induction/i, /non-induction/i, /except induction/i] },
  gas: { label: 'gas', yes: [/\bgas\b/i, /all (stovetops|cooktops|hobs|heat sources)/i], no: [/not (suitable|compatible) (for|with) gas/i] },
  electric: { label: 'electric or glass-top', yes: [/electric|ceramic|glass[- ]top|halogen|radiant/i, /all (stovetops|cooktops|hobs|heat sources)/i], no: [/not (suitable|compatible) (for|with) (glass|ceramic|electric)/i] },
};

export function checkKitchen({ product, variant, home }) {
  const url = variant.url?.split('?')[0];
  const lines = (product.descriptionText || '').split('\n').map((s) => s.trim()).filter((s) => s && !/[{}]/.test(s));
  const specs = product.metadata?.tech_specs || [];
  // First matching line, seller text before inferred specs.
  const find = (patterns) => {
    for (const re of patterns) {
      const l = lines.find((x) => re.test(x));
      if (l) return { quote: l, section: '', source: listing(url) };
    }
    for (const re of patterns) {
      const l = specs.find((x) => re.test(x));
      if (l) return { quote: l, section: '', source: inferred(url) };
    }
    return null;
  };
  const findings = [];

  // Stove
  {
    const s = STOVE[home.stove] || STOVE.electric;
    const no = find(s.no);
    const yes = !no && find(s.yes);
    findings.push({
      id: 'stove',
      topic: 'Cooktop',
      status: no ? 'watch' : yes ? 'ok' : 'unknown',
      severity: no ? 'high' : 'normal',
      title: no ? `Won’t work on your ${s.label} stove` : yes ? `Works on your ${s.label} stove` : `Not stated whether it works on ${s.label}`,
      detail: '',
      evidence: [no || yes].filter(Boolean),
      ask: no || yes ? null : `Does the ${product.title} work on an ${s.label} cooktop?`,
    });
  }

  // Cleaning
  {
    const handOnly = find([/not dishwasher[- ]safe/i, /hand[- ]wash only/i, /(recommend|suggest)[^.]*hand[- ]wash/i, /do not (put|place)[^.]*dishwasher/i]);
    const dw = !handOnly && find([/dishwasher[- ]safe/i, /cleaning: dishwasher/i]);
    const wantsDw = home.dishwasher === 'yes';
    let status = 'unknown', title = 'Not stated whether it’s dishwasher-safe';
    if (handOnly) { status = wantsDw ? 'watch' : 'ok'; title = wantsDw ? 'Hand wash only, so no dishwasher' : 'Hand wash, which is how you clean anyway'; }
    else if (dw) { status = 'ok'; title = wantsDw ? 'Dishwasher-safe' : 'Dishwasher-safe, if you ever get one'; }
    findings.push({
      id: 'cleaning',
      topic: 'Cleaning',
      status,
      title,
      detail: dw?.source.kind === 'catalog_inferred' ? 'Only Shopify’s inferred spec says this. The seller’s own text doesn’t.' : '',
      evidence: [handOnly || dw].filter(Boolean),
      exception: handOnly && wantsDw ? 'I’m okay hand-washing these' : null,
      ask: status === 'unknown' ? `Can the ${product.title} go in the dishwasher?` : null,
    });
  }

  return findings;
}
