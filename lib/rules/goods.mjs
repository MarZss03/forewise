// Toys and beauty: the questions buyers don't think to ask until it's too late.
// Toys: the age it's made for, whether it's a collector piece, batteries for
// anything that lights up or makes sound, and stands or small parts.
// Beauty: the exact shade, vegan or cruelty-free, the ingredient list, and
// fragrance for sensitive skin. Whether it can go back once opened is asked
// for both, in forewise.mjs, from the store's return terms.
// Listing first, then Shopify's inferred spec (labelled as such). No guesses.

export const TOYS = /\b(doll|barbie|hot wheels|toys?|lego|playset|action figure|plush|stuffed animal|puzzle|board game|die-?cast|figurine|squishmallow)\b/i;
export const BEAUTY = /\b(lip kit|lipstick|lip ?gloss|lip liner|lip (stain|tint|oil|balm|butter)|blush|bronzer|highlighter|foundation|concealer|mascara|eyeliner|eyeshadow|palette|primer|setting (spray|powder)|serum|moisturi[sz]er|cleanser|sunscreen|skincare|perfume|eau de (parfum|toilette)|cosmetics?)\b/i;

function lines(product, variant) {
  const url = variant.url?.split('?')[0];
  const listing = (product.descriptionText || '').split(/\n|(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)
    .map((text) => ({ text, src: { kind: 'catalog', label: 'Shopify Catalog listing', url } }));
  const spec = (product.metadata?.tech_specs || []).map((text) => ({ text, src: { kind: 'catalog_inferred', label: 'Shopify Catalog spec (AI-inferred by Shopify)', url } }));
  return [...listing, ...spec];
}
const ev = (l) => [{ quote: l.text, section: '', source: l.src }];
const by = (l) => (l.src.kind === 'catalog_inferred' ? 'inferred' : 'store');
const said = (l) => (l.src.kind === 'catalog_inferred' ? ', per Shopify’s spec' : '');

export function checkToys({ product, variant, home = {} }) {
  const all = lines(product, variant);
  const find = (re) => all.find((l) => re.test(l.text));
  const out = [];
  const forChild = home.forwho !== 'collector';

  // Age it's made for: "Recommended Age Group: 6 years or older", "Ages 3+".
  const ageL = find(/\b(ages?|recommended age( group)?)\b[^.]*?\d+\s*(\+|years?|yrs?)|\b\d+\s*\+?\s*years? (or|and) (older|up)\b/i);
  const age = ageL?.text.match(/(\d+)\s*(?:\+|years?|yrs?)/i)?.[1];
  out.push(ageL
    ? { id: 'age', topic: 'Age', status: 'ok', basis: by(ageL), title: `Ages ${age}+${said(ageL)}`, detail: '', evidence: ev(ageL), ask: null }
    : { id: 'age', topic: 'Age', status: 'unknown', basis: 'missing', title: 'Age range not stated', detail: '', evidence: [], ask: 'What age is it recommended for?' });

  // Made for collectors: a child may be disappointed, a collector cares about the box.
  const collL = find(/\b(collectible|collector|for adult collectors|not a toy|display piece)\b/i);
  if (collL) {
    out.push(forChild
      ? { id: 'collector', topic: 'Who it’s for', status: 'watch', basis: by(collL), title: `Made as a collectible${said(collL)}`, detail: 'Collector pieces are often built for display, not everyday play.', evidence: ev(collL), ask: 'Is it sturdy enough for a child to play with, or is it meant for display?' }
      : { id: 'collector', topic: 'Who it’s for', status: 'ok', basis: by(collL), title: `Made as a collectible${said(collL)}`, detail: '', evidence: ev(collL), ask: null });
  }

  // Lights up or makes sound: are batteries needed, and included?
  const powered = find(/\b(light[- ]?up|lights? up|sounds?|music|talks|electronic|motori[sz]ed|remote[- ]control|led)\b/i);
  const batt = find(/\bbatter(y|ies)\b/i);
  if (powered && !batt) out.push({ id: 'batteries', topic: 'Batteries', status: 'unknown', basis: 'missing', title: 'It lights up or makes sound; batteries not mentioned', detail: 'Worth knowing before it’s unwrapped as a gift.', evidence: ev(powered), ask: 'Does the light-up or sound feature need batteries, and are they included?' });
  else if (batt) {
    const incl = /\bincluded\b/i.test(batt.text) && !/not included/i.test(batt.text);
    out.push({ id: 'batteries', topic: 'Batteries', status: incl ? 'ok' : 'watch', basis: by(batt), title: incl ? 'Batteries included' : 'Batteries needed, not included', detail: '', evidence: ev(batt), ask: null });
  }

  // "Barbie doll cannot stand alone": a stand isn't assumed.
  const stand = find(/\b(cannot|can[’']?t|does not|doesn[’']?t) stand (alone|on (its|her|his) own)|stand (is )?sold separately\b/i);
  if (stand) out.push({ id: 'stand', topic: 'Display', status: 'watch', basis: by(stand), title: 'Can’t stand on its own', detail: 'Plan on a stand if it’s for display.', evidence: ev(stand), ask: null });

  const parts = find(/\b(small parts|choking hazard)\b/i);
  if (parts && forChild) out.push({ id: 'small_parts', topic: 'Small parts', status: 'watch', severity: 'high', basis: by(parts), title: 'Small parts: choking hazard', detail: '', evidence: ev(parts), ask: null });
  return out;
}

export function checkBeauty({ product, variant, home = {} }) {
  const all = lines(product, variant);
  const find = (re) => all.find((l) => re.test(l.text));
  const out = [];
  const sensitive = home.sensitive === 'yes';

  const shadeL = find(/^(lipstick |lip )?shade:|^colou?r:|^shade name:/i);
  if (shadeL) out.push({ id: 'shade', topic: 'Shade', status: 'ok', basis: by(shadeL), title: `${shadeL.text.split(':').slice(1).join(':').trim()}${said(shadeL)}`, detail: 'Check it matches the shade you saw; screens shift colour.', evidence: ev(shadeL), ask: null });

  const ethics = find(/\b(vegan|cruelty[- ]free)\b[^.]*?(:\s*yes|$|\.|,)/i);
  if (ethics && !/\bnot (vegan|cruelty)/i.test(ethics.text)) out.push({ id: 'ethics', topic: 'Vegan', status: 'ok', basis: by(ethics), title: `${/cruelty/i.test(ethics.text) ? 'Cruelty-free' : 'Vegan'}${said(ethics)}`, detail: '', evidence: ev(ethics), ask: null });

  const ingr = find(/\bingredients?\s*:/i);
  out.push(ingr
    ? { id: 'ingredients', topic: 'Ingredients', status: 'ok', basis: by(ingr), title: 'Full ingredient list on the listing', detail: '', evidence: ev(ingr), ask: null }
    : { id: 'ingredients', topic: 'Ingredients', status: 'unknown', severity: sensitive ? 'high' : 'normal', basis: 'missing', title: 'Ingredient list not on the listing', detail: sensitive ? 'With sensitive skin or allergies, read it before you buy.' : '', evidence: [], ask: 'Can you share the full ingredient list?' });

  if (sensitive) {
    const free = find(/\b(fragrance[- ]free|unscented|no (added )?fragrance)\b/i);
    const has = !free && find(/\b(fragrance|parfum|scented)\b/i);
    out.push(free
      ? { id: 'fragrance', topic: 'Fragrance', status: 'ok', basis: by(free), title: `Fragrance-free${said(free)}`, detail: '', evidence: ev(free), ask: null }
      : has
        ? { id: 'fragrance', topic: 'Fragrance', status: 'watch', basis: by(has), title: 'Contains fragrance', detail: '', evidence: ev(has), ask: null }
        : { id: 'fragrance', topic: 'Fragrance', status: 'unknown', basis: 'missing', title: 'Fragrance not stated', detail: '', evidence: [], ask: 'Does it contain fragrance?' });
  }
  return out;
}
