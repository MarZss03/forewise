// Apparel: does this piece fit the way you already do laundry?
// The same contract as furniture: a claim needs a sentence from the listing.

const src = (url) => ({ kind: 'catalog', label: 'Shopify Catalog listing (seller’s care text)', url });

export function checkLaundry({ product, variant, home }) {
  const lines = (product.descriptionText || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const url = variant.url?.split('?')[0];
  const find = (...res) => {
    for (const re of res) {
      const l = lines.find((x) => re.test(x));
      if (l) return l;
    }
    return null;
  };
  const evidence = (l) => (l ? [{ quote: l, section: 'Care', source: src(url) }] : []);
  const findings = [];

  // Washing
  {
    const handWash = find(/hand wash only/i, /dry clean only/i);
    const cold = find(/machine wash cold/i, /wash cold/i, /wash in cold/i, /cold (or [a-z]+ )?water/i);
    const warm = find(/machine wash (warm|hot)/i, /wash (warm|at 40)/i, /(warm|lukewarm|hot) water/i);
    const delicate = find(/delicate|gentle/i);
    let status = 'unknown', title = 'Washing isn’t specified';
    let quote = null;
    if (handWash) { status = 'watch'; title = 'It can’t go in your machine'; quote = handWash; }
    else if (home.wash === 'cold' && cold) { status = 'ok'; title = 'Cold machine wash works'; quote = cold; }
    else if (home.wash === 'warm' && cold && !warm) { status = 'watch'; title = 'Wash this one cold, not warm'; quote = cold; }
    else if (warm || cold) { status = 'ok'; title = 'Machine washable'; quote = warm || cold; }
    findings.push({
      id: 'wash',
      topic: 'Washing',
      status,
      title,
      detail: quote && delicate && /delicate|gentle/i.test(quote) ? 'Use the delicate cycle.' : '',
      evidence: evidence(quote),
      ask: status === 'unknown' ? `Can the ${product.title} be machine washed, and at what temperature?` : null,
    });
  }

  // Drying
  {
    const flat = find(/lay flat to dry/i, /dry flat/i, /do not tumble dry/i, /line dry|hang to dry|hang dry/i);
    const tumbleOk = find(/tumble dry (low|on low)/i, /tumble dry/i);
    let status = 'unknown', title = `Drying isn’t specified`;
    let quote = null;
    let exception = null;
    if (home.dry === 'tumble_low') {
      if (flat) {
        status = 'watch';
        title = /lay flat|dry flat/i.test(flat) ? 'You tumble dry. This one dries flat.' : 'You tumble dry. This one can’t.';
        quote = flat;
        exception = 'I’m okay drying this one flat';
      } else if (tumbleOk) { status = 'ok'; title = 'Low tumble dry works'; quote = tumbleOk; }
    } else if (home.dry === 'hang') {
      if (flat || tumbleOk) { status = 'ok'; title = 'Air drying works'; quote = flat || tumbleOk; }
    }
    findings.push({
      id: 'dry',
      topic: 'Drying',
      status,
      severity: status === 'watch' ? 'high' : 'normal',
      title,
      detail: status === 'unknown' ? 'Machine-washable doesn’t tell you whether it can go in the dryer.' : '',
      evidence: evidence(quote),
      exception,
      ask: status === 'unknown' ? `Can the ${product.title} go in a dryer on low heat?` : null,
    });
  }

  return findings;
}

