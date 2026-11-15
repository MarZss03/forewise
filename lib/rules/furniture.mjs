// Furniture: does this piece work for the home it is going into?
// Every finding is built from a sentence we can show word for word.
// No sentence, no claim: the finding says "Not stated" instead.
//
// These patterns were tightened against 30 live Catalog listings
// (docs/qa.md): every false positive found there has a test in tests/.

import { withLeadIn, isAreaSection, forOnlineBuyer, money } from '../text.mjs';

const src = {
  // A store's own returns page stands in for a policy that only links to it.
  policy: (doc, label) => ({ kind: doc.kind || 'seller_policy', label: doc.label || label, url: doc.url }),
  listing: (url) => ({ kind: 'catalog', label: 'Shopify Catalog listing', url }),
  inferred: (url) => ({ kind: 'catalog_inferred', label: 'Shopify Catalog spec (AI-inferred by Shopify)', url }),
  checkout: () => ({ kind: 'ucp_checkout', label: 'Live UCP checkout session' }),
};

// list = the sentence list the quote came from, so list items keep their lead-in.
const ev = (s, source, list) => ({
  quote: list ? withLeadIn(list, s) : s.text,
  section: isAreaSection(s.section) ? s.section : '',
  source,
});

// Policies often cover products this listing isn't (hot tubs, mattresses).
const OTHER_GOODS = /hot tub|swim spa|sauna|mattress|appliance|piano|rug/i;
const relevantTo = (title) => (s) => {
  const m = s.section?.match(OTHER_GOODS);
  return !m || new RegExp(m[0], 'i').test(title);
};

// First sentence matching a pattern, in priority order, skipping excluded ones.
function find(list, patterns, exclude) {
  for (const re of patterns) {
    const hit = list.find((s) => re.test(s.text) && !(exclude && exclude.test(s.text)));
    if (hit) return hit;
  }
  return null;
}

// Does a policy section (e.g. "For Greater Vancouver Area Deliveries") cover this buyer?
function scope(section, home) {
  if (!section || !isAreaSection(section)) return { applies: true };
  const city = (home.city || '').toLowerCase();
  const named = city && section.toLowerCase().includes(city);
  if (/outside/i.test(section)) return { applies: !named, note: section };
  if (named) return { applies: true, note: section };
  return { applies: null, note: section }; // scoped to somewhere we can't place
}

// ---------- dimensions ----------
const DIM_LINE = /\b(overall |product |assembled |sofa |item )?(dimensions?|size)\b|\bmeasures\b/i;
const NOT_THE_PIECE = /drawer|seat|cushion|armrest|arm height|mattress|inner|interior|\bleg|box|package|packag|carton|shelf|backrest|thickness|sheet|bed size|fits? \d/i;

export function parseDimensions(lines) {
  for (const line of lines) {
    if (!DIM_LINE.test(line) || NOT_THE_PIECE.test(line)) continue;
    const body = line.includes(':') ? line.slice(line.indexOf(':') + 1) : line;
    const groups = { in: [], cm: [] };
    // number, optional decimal comma, then a unit within a few characters
    for (const m of body.matchAll(/(\d+(?:[.,]\d+)?)\s*(″|"|''|in\b|inch(?:es)?|cm\b)?/gi)) {
      const v = parseFloat(m[1].replace(',', '.'));
      const u = m[2] ? (/cm/i.test(m[2]) ? 'cm' : 'in') : null;
      if (u) groups[u].push(v);
      else groups.pending = [...(groups.pending || []), v];
    }
    // "153 x 222 x 105 cm": a trailing unit covers the bare numbers before it
    for (const u of ['cm', 'in']) {
      if (groups[u].length === 1 && groups.pending?.length >= 2 && new RegExp(`\\d\\s*(${u === 'cm' ? 'cm' : 'in|"|″'})\\s*(\\(|$)`, 'i').test(body)) {
        groups[u] = [...groups.pending, ...groups[u]];
      }
    }
    if (!groups.in.length && !groups.cm.length && groups.pending?.length >= 3 && /\bin(ches)?\b|"/i.test(line)) groups.in = groups.pending;
    const unit = groups.in.length >= 2 ? 'in' : groups.cm.length >= 2 ? 'cm' : null;
    if (!unit) continue;
    const nums = groups[unit].filter((v) => (unit === 'in' ? v >= 4 && v <= 200 : v >= 10 && v <= 500)).slice(0, 3);
    if (nums.length >= 2) return { line, unit, nums };
  }
  return null;
}

// ---------- assembly ----------
const NEEDS_ASSEMBLY = /assembly (is )?required|requires? assembly|assembly: (?!no|none|not)|easy (to )?assembl|assembly made easy|simple assembly|hardware (is )?included|assembly instructions|takes [^.]* to (assemble|put together)|hassle-free installation|dowel|cam lock|some assembly/i;
const NO_ASSEMBLY = /no assembly|assembly not required|fully assembled|arrives assembled|ready to use out of the box|comes assembled/i;

export function checkFurniture({ product, variant, policies, checkout, home, bulky = true }) {
  const title = product.title || '';
  const ship = policies.shipping_policy;
  const refund = policies.refund_policy;
  const shipS = (ship.sentences || []).filter(relevantTo(title)).filter(forOnlineBuyer);
  const refS = (refund.sentences || []).filter(relevantTo(title)).filter(forOnlineBuyer);
  const all = [...shipS, ...refS];
  const listingUrl = variant.url?.split('?')[0];
  const flights = home.elevator ? 0 : Math.max(0, (home.floor || 1) - 1);
  const findings = [];
  const currency = variant.price.currency;
  const price = checkout?.goods ?? variant.price.amount;
  // Some listings leak theme CSS into the description; it is not product text.
  const descLines = (product.descriptionText || '')
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s && !/[{}]|;\s*[a-z-]+\s*:/.test(s));
  const specs = product.metadata?.tech_specs || [];

  // Assembly is read first because it changes what "fit" means.
  const assemblyLine =
    descLines.find((l) => NO_ASSEMBLY.test(l) || NEEDS_ASSEMBLY.test(l)) ||
    specs.find((l) => /assembl/i.test(l) && (NO_ASSEMBLY.test(l) || NEEDS_ASSEMBLY.test(l) || /assembly required: yes/i.test(l)));
  const arrivesAssembled = assemblyLine && NO_ASSEMBLY.test(assemblyLine);
  const needsAssembly = assemblyLine && !arrivesAssembled && (NEEDS_ASSEMBLY.test(assemblyLine) || /: yes/i.test(assemblyLine));

  // ---------- Getting it into your home ----------
  {
    const NOISE = /threshold for free|orders? over|removal|if you are not (at )?home|safe to do so|damage|claim|condition of the package|refuse/i;
    // "Contact us if you'd prefer upstairs delivery" is an option, not the standard.
    const OPTIONAL = /prefer|if you would|on request|contact|upgrade|additional|available|select (delivery )?areas|must be confirmed|for a fee/i;
    const indoorStandard = find(shipS, [/(standard|our|free) delivery[^.]*(room of choice|inside|indoors?)/i, /delivery charge covers[^.]*room of choice/i, /we (will )?(carry|bring)[^.]*(inside|upstairs|room of choice)/i], new RegExp(`${NOISE.source}|${OPTIONAL.source}`, 'i'));
    const noStairs = find(shipS, [/stair carry[^.]*not included/i, /(does not|doesn[’']t|do not|not) include[^.]*(carry|stairs|upstairs)/i], NOISE);
    const curbside = find(shipS, [
      /(standard|our|free)[^.]*(shipping|delivery)[^.]*(curbside|curb side|front door of your building|(to|at) the threshold|ground floor|lobby)/i,
      /(delivered|delivery) (is )?(made )?(to|at) (the )?(curb|front door|threshold|ground floor|lobby|entrance)/i,
      /curbside (delivery|shipping)/i,
      /threshold delivery/i,
    ], NOISE);
    const indoorOption = find(shipS.filter((s) => s.text.length > 30), [/(indoor|in-home|room of choice|white glove) delivery/i,/(white glove|room of choice|indoor|in-home)[^.]*(delivery|service)[^.]*(available|option|additional|extra|fee|upgrade|\$)/i, /(upgrade|add)[^.]*(white glove|room of choice|indoor delivery)/i], new RegExp(`${NOISE.source}|do not offer|don[’']t offer|not offer|not available|\\bno (in-home|indoor)`, 'i'));
    const stairFee = find(shipS, [/\$\s?\d+[^.]*per (flight|floor|level)/i, /per (flight|floor) of stairs[^.]*\$\s?\d+/i]);
    const policyEv = (s) => ev(s, src.policy(ship, 'Seller shipping policy'), shipS);

    let f = {
      status: 'unknown',
      title: flights ? `Not stated whether they carry it up ${flights} flight${flights > 1 ? 's' : ''}` : 'Not stated where delivery stops',
      detail: shipS.length ? '' : 'No shipping policy in Shopify Catalog.',
      evidence: [],
      cost: 0,
      ask: flights
        ? `Will your delivery team carry the ${title} up ${flights} flight${flights > 1 ? 's' : ''} of stairs (no elevator), and what does that cost?`
        : `Does delivery of the ${title} come inside to the room, or stop at the door?`,
    };
    const stopsOutside = noStairs || curbside;
    if (indoorStandard && !noStairs) {
      f = { ...f, status: 'ok', title: 'They bring it into the room you choose', detail: '', evidence: [policyEv(indoorStandard)], ask: null };
    } else if (stopsOutside) {
      const hasUpgrade = indoorOption && indoorOption !== stopsOutside;
      f = {
        ...f,
        status: flights ? 'watch' : 'ok',
        title: flights
          ? hasUpgrade ? 'Pick in-home delivery, or plan to carry it up' : `Delivery stops before your ${ordinal(home.floor)}-floor door`
          : 'Delivery comes to your door',
        detail: flights
          ? hasUpgrade ? 'In-home delivery is offered, possibly for a fee.' : 'Plan for help getting it up the stairs.'
          : '',
        evidence: [policyEv(stopsOutside), ...(hasUpgrade ? [policyEv(indoorOption)] : [])],
        ask: flights && !hasUpgrade ? f.ask : null,
      };
    }
    if (stairFee && flights) {
      const perFlight = Math.round(parseFloat(stairFee.text.match(/\$\s?(\d+(?:\.\d+)?)/)[1]) * 100);
      const sc = scope(stairFee.section, home);
      if (sc.applies !== false) {
        f.cost = perFlight * flights;
        f.status = 'watch';
        f.title = `${flights} flight${flights > 1 ? 's' : ''} of stairs adds ${money(f.cost, currency)}`;
        f.detail = `${money(perFlight, currency)} per flight, not in the checkout total.${sc.applies === null ? ` The policy lists this under “${sc.note}”.` : ''}`;
        f.evidence = [policyEv(stairFee), ...f.evidence]; // the quote shown inline must back the headline
        f.ask = null;
      }
    }
    findings.push({ id: 'getting_in', topic: 'Delivery', ...f });
  }

  // ---------- Will it fit through the door ----------
  {
    const dimsFromListing = parseDimensions(descLines);
    const dims = dimsFromListing || parseDimensions(specs);
    const onYou = find(shipS, [/customers? must[^.]*measur/i, /(ensure|make sure)[^.]*(will )?fit[^.]*(door|stair|hall|entr)/i, /measur(e|ing)[^.]*(doorways?|stairwells?|hallways?|entrances?|access points?)/i]);
    const liability = find(shipS, [/failure to do so[^.]*(bear|responsib)[^.]*(return|damage)/i, /customer[^.]*bear[^.]*cost/i]);
    const boxed = [title, ...descLines].find((l) => /vacuum[- ]sealed|compressed|sofa[- ]in[- ]a[- ]box|arrives in (a|one) box|boxed (delivery|shipping)/i.test(l));
    const evidence = [];
    if (onYou) evidence.push(ev(onYou, src.policy(ship, 'Seller shipping policy')));
    if (liability && onYou) evidence.push(ev(liability, src.policy(ship, 'Seller shipping policy')));
    const dimEv = dims && { quote: dims.line, section: '', source: dimsFromListing ? src.listing(listingUrl) : src.inferred(listingUrl) };

    if (boxed) {
      findings.push({ id: 'fit', topic: 'Dimensions', status: 'ok', title: 'Ships compressed in a box', detail: 'Much easier up stairs and through doors.', evidence: [{ quote: boxed, section: '', source: src.listing(listingUrl) }, ...evidence], ask: null });
    } else if (dims && dims.nums.length >= 3) {
      const smallest = Math.min(...dims.nums);
      findings.push({
        id: 'fit',
        topic: 'Dimensions',
        status: 'watch',
        title: `Its smallest side is ${smallest} ${dims.unit}`,
        detail: needsAssembly
          ? 'It ships in pieces, so the boxes are smaller.'
          : 'Your doors and stair turns need to clear this.',
        evidence: [dimEv, ...evidence],
        ask: null,
      });
    } else {
      findings.push({
        id: 'fit',
        topic: 'Dimensions',
        status: 'unknown',
        severity: onYou ? 'high' : 'normal',
        title: onYou ? 'Fit is on you, but the listing gives no full size' : dims ? 'The listing gives only part of its size' : 'The listing gives no size',
        detail: onYou
          ? 'The store says measuring is your job, but gives no dimensions.'
          : dims ? 'Not enough to know if it clears a doorway.' : '',
        evidence: [...(dimEv ? [dimEv] : []), ...evidence],
        ask: `What are the width, depth and height of the ${title}, and does it arrive in one piece?`,
      });
    }
  }

  // ---------- If it doesn't work out ----------
  {
    const NOT_WINDOW = /restocking|European Union|\bEU\b|if you are an? [A-Z][a-z]+ customer|goodwill|business days|damage|defect|incorrect item|notify us|refund(ed|s)? (will be |is )?(processed|issued)|(credited|refunded) to your|to your (card|account) within/i;
    const windowS = find(refS, [
      /(return|returned|exchange|send it back)[^.]*within (\d+) (calendar )?days/i,
      /within (\d+) (calendar )?days (of|from|after) (the date of )?(delivery|receipt|pickup|purchase)/i,
      /(\d+)[- ]day returns?/i,
      /(return|returned|exchange)[^.]*within (\d+) months?/i,
      /within (\d+) hours of delivery/i,
      /you have (a full |up to )?(\d+) (calendar )?days/i,
      /(\d+) days (from|of|after) (the date of )?(delivery|receipt|purchase)[^.]*(return|bring back|exchange|refund)/i,
    ], NOT_WINDOW);
    const conditionS = find(refS, [/unused[^.]*original packaging/i, /unopened/i, /original packaging/i, /unassembled/i]);
    // A fee for refused deliveries isn't what a change-of-mind return costs.
    const restockS = find(refS, [/restocking fee of \d+%/i, /\d+%\s*(to \d+%\s*)?restocking/i, /restocking[^.]*\d+%/i], /failed|refused|refuse|\b0% restocking|no restocking/i);
    const cardS = find(refS, [/\d+% administrative fee/i]);
    const flatFeeS = find(refS, [/\$\s?\d+(?:\.\d{2})?\s*(return|restocking|processing)( shipping)? fee/i, /(return|restocking) fee of \$\s?\d+/i]);
    const flatFee = flatFeeS?.text.match(/\$\s?(\d+(?:\.\d{2})?)/)?.[1];
    // Clothing returns are about wear, not boxes: "unworn, unwashed … tags attached".
    const wornS = find(refS, [/unworn|unwashed|tags? attached|with (all )?tags/i]);
    const returnShipS = find(refS, [/(cost of return(ing)?|return (shipping|postage|costs?))[^.]*(at the expense of|paid by|borne by|responsibility of) the (customer|buyer|purchaser)/i, /at the (customer|buyer)[’']?s? (own )?expense/i, /return shipping is to be arranged by the customer/i, /customers? (is|are) responsible for (all )?return shipping/i, /return shipping (costs? )?(is|are) (the )?(customer|your|buyer)/i, /customer bears the return shipping/i]);
    const noRefundShip = find(refS, [/(original )?(shipping|delivery)[^.]*(cannot|not|non)[- ]?refund/i, /will not refund any shipping/i]);

    const pct = (s) => (s ? parseFloat(s.text.match(/(\d+(?:\.\d+)?)\s*%/)?.[1] || 'NaN') : NaN);
    let restockPct = pct(restockS);
    // "Orders over $1,000" / "items priced $800 CAD or more": the fee only applies above it.
    const threshold = restockS?.text.match(/(?:over|above|exceeding|more than) \$\s?([\d,]+)/i) || restockS?.text.match(/\$\s?([\d,]+)(?:\s*[A-Z]{3})? (?:or more|and (?:up|above|over))/i);
    if (threshold && price < Number(threshold[1].replace(/,/g, '')) * 100) restockPct = NaN; // condition not met
    const conditional = restockS && /\bmay\b|in some cases|\bif\b|only apply|subject to|up to|depending|\bto \d+%/i.test(restockS.text);
    const cardPct = pct(cardS);
    const restock = Number.isFinite(restockPct) ? Math.round((price * restockPct) / 100) : 0;
    const cardFee = Number.isFinite(cardPct) ? Math.round(((price - restock) * cardPct) / 100) : 0;
    const winMatch = windowS?.text.match(/(\d+)\s*(?:calendar )?(days?|hours?|months?)/i) || windowS?.text.match(/(\d+)[- ]day/i);
    const unitOf = (u = '') => (/hour/i.test(u) ? 'hours' : /month/i.test(u) ? 'months' : 'days');
    const windowText = winMatch ? `${winMatch[1]} ${unitOf(winMatch[2])}` : null;

    const evidence = [windowS, wornS || conditionS, restockS, cardS, returnShipS, flatFeeS, noRefundShip]
      .filter((s, i, a) => s && a.indexOf(s) === i)
      .map((s) => ev(s, src.policy(refund, 'Seller refund policy'), refS));

    const lines = [];
    const condWords = wornS && !bulky ? ', unworn and unwashed, tags on' : conditionS ? (bulky ? ', unused and boxed' : ', unused, in its original packaging') : '';
    if (windowText) lines.push(`${windowText} to return it${condWords}.`);
    else if (conditionS) lines.push('Only unused items in their original packaging.');
    // "Returns of domestic orders within 30 days": say whose orders, don't assume.
    const scopeWord = windowS?.text.match(/\b(domestic|international)\b/i)?.[1];
    if (scopeWord) lines.push(`The store states this for ${scopeWord.toLowerCase()} orders.`);
    if (conditionS && bulky) lines.push('You’d have to unbox it to know if it fits.');
    if (returnShipS) lines.push('Return shipping is on you.');
    if (flatFee) lines.push(`A $${flatFee} return fee comes off your refund${/store credit[^.]*waived|waived[^.]*store credit/i.test(refS.map((x) => x.text).join(' ')) ? ', unless you take store credit' : ''}.`);
    // "Contact us… and have confirmation of return prior to shipping": a step buyers miss.
    const approvalS = find(refS, [/(confirmation|approval|authori[sz]ation) of (the )?return[^.]*(prior to|before)/i, /(contact us|request a return)[^.]*(prior to|before) (shipping|sending|returning)/i, /sent back[^.]*without (first )?(requesting|approval)/i, /must be approved[^.]*before/i]);
    if (approvalS) {
      lines.push('Ask the store before sending it back.');
      evidence.push(ev(approvalS, src.policy(refund, 'Seller refund policy'), refS));
    }

    // "All sales are final… we do not accept returns of products": no returns at all.
    // Final-sale lines about sale, custom or marked items are about other products.
    const noReturnsS = !windowText && find(refS, [/\ball sales are final\b/i, /\bwe do not accept returns\b/i, /\bno returns\b/i, /\bwe don[’']t accept returns\b/i], /\b(sale items?|clearance|discounted|customi[sz]ed|personali[sz]ed|gift cards?|marked|promotional|international|intimates|underwear)\b/i);
    if (noReturnsS) {
      const damaged = find(refS, [/refund[^.]*(arrives|arrived|received)? ?damaged|damaged[^.]*refund/i]);
      lines.unshift(damaged ? 'Only an item that arrives damaged can be refunded.' : 'Once you buy it, it’s yours.');
      evidence.unshift(ev(noReturnsS, src.policy(refund, 'Seller refund policy'), refS));
      if (damaged) evidence.push(ev(damaged, src.policy(refund, 'Seller refund policy'), refS));
    }

    let status = 'unknown';
    let titleText = refS.length ? 'Return window not stated' : 'No return policy in Shopify Catalog';
    const fees = restock + cardFee;
    if (noReturnsS) {
      status = 'watch';
      titleText = 'No returns: all sales are final';
    } else if (fees) {
      status = 'watch';
      titleText = conditional ? `Sending it back may cost ${money(fees, currency)} or more` : `Sending it back costs at least ${money(fees, currency)}`;
    } else if (windowText) {
      // "Unused and boxed" only bites when you can't judge it without unboxing.
      const boxedOnly = conditionS && bulky;
      status = boxedOnly || returnShipS || flatFee ? 'watch' : 'ok';
      titleText = `${windowText.replace(' days', '-day').replace(' hours', '-hour').replace(' months', '-month')} returns${boxedOnly ? ', if still boxed' : flatFee ? `, $${flatFee} return fee` : ''}`;
    } else if (conditionS) {
      status = 'watch';
      titleText = 'Returns only if unused and boxed';
    } else if (refS.length) {
      // Some "refund policies" are only a defect warranty.
      const warrantyS = find(refS, [/guarantee[d]?[^.]*\d+ years?/i, /\d+[- ]year (limited )?warranty/i, /warrant(y|ed)[^.]*\d+ years?/i]);
      if (warrantyS) {
        const years = warrantyS.text.match(/(\d+)[- ]?years?/i)?.[1];
        titleText = 'No change-of-mind returns stated';
        lines.push(`Only a ${years}-year warranty against defects.`);
        evidence.push(ev(warrantyS, src.policy(refund, 'Seller refund policy'), refS));
      }
    }
    // The first quote is the one shown inline, so it must back the headline:
    // the fee when the headline is a cost, the warranty when it's warranty-only.
    const backing = noReturnsS ? null : fees ? restockS || cardS : !windowText && !conditionS ? null : windowS;
    const at = backing ? evidence.findIndex((e) => e.quote.includes(backing.text)) : -1;
    if (at > 0) evidence.unshift(...evidence.splice(at, 1));
    if (/warranty/.test(lines.join(' ')) && evidence.length > 1) evidence.unshift(evidence.pop());
    findings.push({
      id: 'if_wrong',
      topic: 'Returns',
      status,
      ...(noReturnsS ? { severity: 'high', noReturns: true } : {}),
      title: titleText,
      detail: lines.join(' '),
      evidence,
      cost: fees,
      breakdown: [
        restock && { label: `${restockPct}% restocking fee${conditional ? ' (conditions apply)' : ''}`, amount: restock },
        cardFee && { label: `${cardPct}% refund fee if you paid by card`, amount: cardFee },
        returnShipS && { label: 'Return shipping', amount: null },
        flatFee && { label: `$${flatFee} return fee (as stated by the store)`, amount: null },
        noRefundShip && { label: 'Original delivery, not refunded', amount: null },
      ].filter(Boolean),
      ask: status === 'unknown' ? `How many days do I have to return the ${title} if it doesn't fit, and are there any fees?` : null,
    });
  }

  // ---------- Assembly ---------- (a mattress has nothing to assemble)
  if (!/\bmattress\b/i.test(title)) {
    const paid = find(shipS, [/add assembly services? at an additional cost/i, /assembly[^.]*(additional|extra) (cost|charge|fee)/i]);
    const selfRisk = find(all, [/not (replace|repair|cover)[^.]*self-assembly/i, /damage[^.]*self-assembly/i]);
    const evidence = [];
    if (assemblyLine) evidence.push({ quote: assemblyLine, section: '', source: descLines.includes(assemblyLine) ? src.listing(listingUrl) : src.inferred(listingUrl) });
    if (paid) evidence.push(ev(paid, src.policy(ship, 'Seller shipping policy')));
    if (selfRisk) evidence.push(ev(selfRisk, src.policy(refund, 'Seller policy')));

    let status, t, detail = '';
    if (arrivesAssembled) { status = 'ok'; t = 'Arrives assembled'; }
    else if (needsAssembly && home.assemble === 'no') { status = 'watch'; t = 'You’d need to assemble it'; detail = paid ? 'The store sells assembly as an add-on.' : ''; }
    else if (needsAssembly) { status = 'ok'; t = 'Some assembly, which you’re fine with'; }
    else {
      status = 'unknown';
      t = 'Not stated whether it needs assembly';
      detail = [paid && 'Assembly is sold as an add-on.', selfRisk && 'Damage during self-assembly is not covered.'].filter(Boolean).join(' ');
    }
    findings.push({
      id: 'assembly',
      topic: 'Assembly',
      status,
      title: t,
      detail,
      evidence,
      ask: status === 'unknown' ? `Does the ${title} arrive assembled? If not, roughly how long does assembly take?` : null,
    });
  }

  // ---------- Price at checkout (live UCP session) ----------
  if (checkout) {
    const auto = (checkout.discounts || []).filter((d) => d.automatic);
    // Stores say this many ways: "discounted or sale items", "sale items are final",
    // "we cannot accept returns on sale items".
    const excludes = find(refS, [
      /discounted or sale items/i,
      /(promotional|discounted|sale|clearance) (items|sales|purchases)[^.]*(final|cannot|not|non-returnable)/i,
      /(cannot|can[’']t|do not|don[’']t|unable to|not) (accept|offer|process|be)[^.]*(returns?|refunds?|exchanges?)[^.]*\b(sale|discounted|clearance|promotional)\b/i,
      /\b(sale|clearance|discounted) items?[^.]*(final|non-returnable|not (be )?returnable|no returns)/i,
    ]);
    const evidence = [
      {
        quote: checkout.totals.map((t) => `${t.display_text || t.type}: ${money(t.amount, currency)}`).join(' · '),
        section: '',
        data: true, // structured checkout data, shown as-is rather than as a quotation
        source: src.checkout(),
      },
    ];
    if (auto.length && excludes) {
      evidence.push(ev(excludes, src.policy(refund, 'Seller refund policy'), refS));
      const finalSaleS = find(refS, [/(promotional|clearance|discounted) sales are final/i]);
      if (finalSaleS && finalSaleS !== excludes) evidence.push(ev(finalSaleS, src.policy(refund, 'Seller refund policy'), refS));
      findings.push({
        id: 'discount',
        topic: 'Price',
        status: 'watch',
        severity: 'high',
        title: `The ${auto[0].title} discount may make this final sale`,
        detail: `Checkout takes ${money(auto.reduce((a, d) => a + d.amount, 0), currency)} off automatically. The seller’s refund policy excludes discounted or sale items from returns.`,
        evidence,
        ask: `If I buy the ${title} with the automatic ${auto[0].title} discount, can I still return it within the return window if it doesn't fit?`,
      });
    } else {
      findings.push({
        id: 'discount',
        topic: 'Price',
        status: 'ok',
        title: `${money(checkout.total, currency)} at checkout, estimated tax included`,
        detail: '',
        evidence,
        ask: null,
      });
    }
  }

  return findings;
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
