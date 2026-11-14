// Clothing and home textiles: does it fit the way you already do laundry,
// and, for clothing, what does the store say about fit?
// Same contract as furniture: a claim needs a sentence the store published.
// Seller text comes first; Shopify's AI-inferred specs only when the seller
// says nothing, and they're labelled as inferred.

const listing = (url) => ({ kind: 'catalog', label: 'Shopify Catalog listing (seller’s care text)', url });
const inferred = (url) => ({ kind: 'catalog_inferred', label: 'Shopify Catalog spec (AI-inferred by Shopify)', url });

const CLOTHING = /\b(sweater|cardigan|hoodie|shirt|tee|t-shirt|jacket|coat|pants|jeans|knit|pullover|crew|bra|bralette|bodysuit|leggings|underwear|briefs?|thong|boxers?|shorts|socks|dress|skirt|loungewear|pajamas?|robe)\b/i;

export function checkLaundry({ product, variant, home }) {
  const url = variant.url?.split('?')[0];
  const lines = (product.descriptionText || '').split('\n').map((s) => s.trim()).filter((s) => s && !/[{}]/.test(s));
  // Descriptions are often one paragraph; look sentence by sentence so quotes stay short.
  const sentences = lines.flatMap((l) => l.split(/(?<=[.!?])\s+(?=[A-Z0-9“"])/)).map((s) => s.trim()).filter(Boolean);
  const specs = product.metadata?.tech_specs || [];
  const find = (...res) => {
    for (const re of res) {
      const l = sentences.find((x) => re.test(x));
      if (l) return { quote: l, section: 'Care', source: listing(url) };
    }
    for (const re of res) {
      const l = specs.find((x) => re.test(x));
      if (l) return { quote: l, section: '', source: inferred(url) };
    }
    return null;
  };
  const inferredNote = (hit) => (hit?.source.kind === 'catalog_inferred' ? 'Only Shopify’s inferred spec says this; the seller’s own text doesn’t.' : '');
  const findings = [];

  // Washing
  {
    const handWash = find(/hand wash only/i, /dry clean only/i);
    const cold = find(/machine wash cold/i, /wash cold/i, /wash in cold/i, /cold (or [a-z]+ )?water/i);
    const warm = find(/machine wash (warm|hot)/i, /wash (warm|at 40)/i, /(warm|lukewarm|hot) water/i);
    const anyMachine = find(/machine[- ]washable/i, /machine wash/i);
    const delicate = find(/delicate|gentle/i);
    let status = 'unknown', title = 'Washing isn’t specified', hit = null, detail = '';
    if (handWash) { status = 'watch'; title = 'It can’t go in your machine'; hit = handWash; }
    else if (home.wash === 'cold' && cold) { status = 'ok'; title = 'Cold machine wash works'; hit = cold; }
    else if (home.wash === 'warm' && cold && !warm) { status = 'watch'; title = 'Wash this one cold, not warm'; hit = cold; }
    else if (warm || cold) { status = 'ok'; title = 'Machine washable'; hit = warm || cold; }
    else if (anyMachine) { status = 'ok'; title = 'Machine washable, temperature not stated'; hit = anyMachine; }
    if (hit && delicate && /delicate|gentle/i.test(hit.quote)) detail = 'Use the delicate cycle.';
    detail = [detail, inferredNote(hit)].filter(Boolean).join(' ');
    findings.push({
      id: 'wash',
      topic: 'Washing',
      status,
      title,
      detail,
      evidence: hit ? [hit] : [],
      ask: status === 'unknown' || /not stated/.test(title) ? `Can the ${product.title} be machine washed, and at what temperature?` : null,
    });
  }

  // Drying
  {
    const flat = find(/lay flat to dry/i, /dry flat/i, /do not tumble dry/i, /line dry|hang to dry|hang dry/i);
    const tumbleOk = find(/tumble dry (low|on low)/i, /tumble dry/i);
    let status = 'unknown', title = 'Drying isn’t specified', hit = null, exception = null;
    if (home.dry === 'tumble_low') {
      if (flat) {
        status = 'watch';
        title = /lay flat|dry flat/i.test(flat.quote) ? 'You tumble dry. This one dries flat.' : 'You tumble dry. This one can’t.';
        hit = flat;
        exception = 'I’m okay drying this one flat';
      } else if (tumbleOk) { status = 'ok'; title = 'Low tumble dry works'; hit = tumbleOk; }
    } else if (home.dry === 'hang') {
      if (flat || tumbleOk) { status = 'ok'; title = 'Air drying works'; hit = flat || tumbleOk; }
    }
    findings.push({
      id: 'dry',
      topic: 'Drying',
      status,
      severity: status === 'watch' ? 'high' : 'normal',
      title,
      detail: status === 'unknown' ? 'Machine-washable doesn’t tell you whether it can go in the dryer.' : inferredNote(hit),
      evidence: hit ? [hit] : [],
      exception,
      ask: status === 'unknown' ? `Can the ${product.title} go in a dryer on low heat?` : null,
    });
  }

  // Fit (clothing only): what the store itself says about sizing.
  if (CLOTHING.test(product.title || '')) {
    const runs = find(/runs? (small|large|big|narrow|short|long)/i, /size (up|down)\b/i, /(we )?recommend (sizing|going) (up|down)/i, /order (a|one) size (up|down|larger|smaller)/i);
    const designed = find(/(specifically )?designed for (smaller|larger|petite|tall|plus)[^.]*/i);
    const range = find(/available in [0-9A-Z]{1,5}\s*[–-]\s*[0-9A-Z]{1,5}/i);
    const trueTo = find(/(fits )?true to (your )?([a-z]+ )*size/i);
    let status = 'unknown', title = 'Fit isn’t described', hit = null, evidence = [];
    if (runs) {
      const dir = runs.quote.match(/small|large|big|narrow|short|long|up|down/i)[0].toLowerCase();
      status = 'watch';
      title = /up|small|narrow|short/.test(dir) ? 'Runs small: the store suggests sizing up' : 'Runs large: the store suggests sizing down';
      hit = runs;
    } else if (designed || range) {
      const r = range?.quote.match(/available in ([0-9A-Z]{1,5}\s*[–-]\s*[0-9A-Z]{1,5})/i)?.[1];
      status = 'watch';
      title = designed ? `Made for ${designed.quote.match(/designed for ([a-z ]+?)(?:\.|$)/i)?.[1] || 'a specific fit'}${r ? `: ${r} only` : ''}` : `Sizes ${r} only`;
      hit = designed || range;
      if (range && range !== hit) evidence.push(range);
    } else if (trueTo) { status = 'ok'; title = 'Fits true to size, the store says'; hit = trueTo; }
    if (trueTo && hit !== trueTo) evidence.push(trueTo);
    findings.push({
      id: 'fit',
      topic: 'Fit',
      status,
      title,
      detail: status === 'watch' && trueTo ? 'Check the size before you order.' : inferredNote(hit),
      evidence: hit ? [hit, ...evidence] : [],
      ask: status === 'unknown' ? `How does the ${product.title} fit: true to size, small or large?` : null,
    });
  }

  return findings;
}
