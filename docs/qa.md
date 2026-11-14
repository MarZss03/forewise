# QA on real data

Forewise makes claims about real products from real stores, so a wrong claim does more harm than no claim. QA had two parts:

1. **Machine pass.** Run the rules over live Shopify Catalog listings and their sellers' real policies, then mark every claim right or wrong by hand.
2. **Human pass.** Use the app the way a buyer would, and the way a reviewer watching a 3-minute demo would.

Raw output is in [`qa-runs/`](qa-runs/). Regression tests for every error found are in [`../tests/rules.test.mjs`](../tests/rules.test.mjs) (`npm test`, 14 passing).

## 1. Machine pass: 60 live listings, 240 claims

Setup: `node scripts/qa.mjs 5 "<queries>"`. The script runs `search_catalog` with ships-to Ontario, takes up to 5 listings per query, keeps one listing per seller, fetches each seller's shipping and refund policy from the links in the Catalog record, and runs the furniture rules for a third-floor walk-up with no DIY assembly. Each listing produces 4 claims: getting it home, fit, returns, assembly.

| Run | Listings | Claims | Wrong claims (hand-checked) | Rate |
|---|---|---|---|---|
| 1. First rules, training queries (sofa, sofa bed, bed frame, dresser, dining table, accent chair) | 30 | 120 | 22 | 18% |
| 3. Fixed rules, same queries | 30 | 120 | 0 found | 0% (but these queries were used to fix the rules) |
| 4. Fixed rules, **new holdout queries** (loveseat, bookshelf, nightstand, TV stand, office chair, sectional) | 30 | 120 | 4 | 3% |
| 5. After fixing those 4 | 30 | 120 | 0 found | (no longer a holdout) |

What the 22 errors in run 1 looked like:

| Type | Count | Real example |
|---|---|---|
| Wrong size read as the piece's size | 7 | A drawer's inner size (“25.5" x 20" x 5"”) was reported as the bed frame's size. “168cm×208cm×90cm” was read as inches. |
| Wrong delivery claim | 6 | “Free shipping on orders over a set threshold” was matched as threshold delivery. A hot-tub delivery clause was applied to a bed frame. |
| Wrong return window or fee | 9 | “Refund processed within 10 business days” was read as 10-day returns. A 10% fee “on orders over $1,000” was applied to a $210 order. A 20% fee that “may apply” was stated as certain. |

The 4 holdout errors: theme CSS leaking into a description was parsed as a size; “We do not offer in-home delivery” was read as an in-home option; a 50% fee for *refused deliveries* was shown as a return cost; a 48-hour damage-report deadline was read as 48-hour returns.

What this says: **pattern rules get the hero cases right and stay honest on most of the long tail (“Not stated”), but they need a regression suite for every new phrasing.** That is the main argument for the “what's next” item below: an extraction model with a quote-only contract, measured against this same harness.

Coverage in the same 60 listings: about half state no full dimensions, 2 sellers had no policies at all in Catalog, and almost none say whether delivery goes upstairs. “Not stated” is the most common answer, and that is the merchant-side finding.

## 2. Human pass

I walked through as three people. I fixed every item below unless it is marked *open*.

### As the buyer, a first-time renter on a phone
- **Too much at once.** The first build showed 5 full cards, each with its sources. It read like a report you have to finish. Now one thing leads, at most 2 short rows show, and the rest fold under “2 more checked”. Sources sit behind a single “Source” link.
- **Felt like a form.** The home questions are now 3 taps of chips with no typing and no tape measure, and they are remembered on the device. A returning buyer goes straight to the answer.
- **The worst gap was hidden.** “Fit is on you, but the listing gives no size” first sorted below the returns row. Rows are now ordered by stakes, then in the order a buyer thinks: get it home, fit it, live with it.
- **Breaking your own rule once shouldn't change it.** “I'm fine with this” and “I'm okay drying this one flat” apply to this purchase only, and the app says so.
- **The store's answer was a wall of text.** Answers from UCP Ask are now clamped to 4 lines with “Read all”. When the store's assistant can't settle the question either, Forewise says so and points to a person, instead of implying it's resolved.
- **Wrong size in the cart.** Catalog returned a different size of the sweater than the link. Checkout now uses the exact variant from the link, and the store's own UCP checkout confirms it (“Blue Horizon Fleck / Medium”).
- *Open:* city is a short list of Canadian cities. Postal-code entry would scope delivery clauses better.

### As the merchant
- The product never tells the buyer “don't buy”. The main button is always “Continue to checkout”, and it hands off to the merchant's own checkout (UCP `continue_url`), so the merchant stays merchant of record.
- “Compare other shops” is secondary and only appears on request. It runs the same checks on other Shopify merchants, so a merchant with clearer terms wins a buyer they would not have reached.
- The “Not stated” gaps become a note for the seller, under “How this was checked”: what to add to the listing.
- Accents@Home's own policy says it uses identical wording “to reduce disputes and chargebacks”. Merchants already want buyers to read these terms before paying.

### As a reviewer watching 3 minutes
- The first screen says what it is in one line. Two real examples are one tap away, so the demo never waits on typing.
- Every claim can be opened to show the seller's own sentence. “How this was checked” lists the real calls with timings (`lookup_catalog`, policy fetch, `create_checkout`), so Catalog and UCP are visibly doing the work.
- *Open:* a check takes about 2 seconds on first load (the checkout session is the slow part). It's cached for 10 minutes, so run each demo example once before recording.

## Known limits (said in the video)
- The rules read English policy text. One French listing came through with its dimensions parsed correctly, but its policies were not checked.
- The stairs fee depends on recognising the policy section it sits under. That works for Accents@Home, but a policy without headings would lose that scope.
- No review data. Shopify Catalog returns star ratings for some products, not review text, so Forewise doesn't invent “other buyers say”.

## 3. Ten-product pass with a buyer checklist (Nov 14)
`node scripts/qa-demo.mjs` runs every product in the **Try** menu live: Catalog, policies and checkout. It uses a third-floor walk-up and four must-haves: *Made in USA*, *Free returns*, *Comes with a warranty*, *Under 60 lbs*. Each line was read by hand. Output: [`qa-runs/qa-demo.txt`](qa-runs/qa-demo.txt).

Wrong or useless answers found, all fixed, each now a test (29 total):

| What the buyer saw | Why it was wrong | Fix |
|---|---|---|
| *Made in USA: mentioned* → “Made in cotton blend” | Only the word “made” survived the filter | Origin is a country check (“No, made in Portugal”). Free text needs every meaningful word, as whole words |
| *Free returns: yes* (lamp, curtain) | “hassle-free return process” contains “free return”; the same store charges a $9.99 return fee | Word boundary, and return fees or deductions count as *no* (“No, $9.99 return fee”) |
| *Warranty: no, restocking fee* (kettle) | “if not covered by warranty” read as “no warranty”; the reason was from another item | Strict *no warranty* patterns; reasons only for returns |
| *30-day returns* quoting a restocking sentence (kettle) | The real window is “within 12 months” for unopened items | Restocking sentences can't be the window; months understood |
| A 10% fee on a $239 kettle | The fee is for items “priced $800 CAD or more” | Thresholds in any phrasing |
| No final-sale warning on the standing desk | “we cannot accept returns on sale items” + an automatic MGBF discount | Sale exclusions in any word order. It now leads with the warning |
| *Arrives within 2 weeks: yes* (sofa) | “Scheduled 5 to 10 days in advance” is booking notice | Notice and scheduling sentences ignored |
| Assembly question on a mattress | Nothing to assemble | Skipped for mattresses |

Still honest gaps, by design: most stores don't state origin, weight or care. Those stay *not stated*, with **Ask** one tap away.
