> **History:** written for an earlier version of Forewise (November 2026) and kept as a record. It may not match the current app; see the README.

# Forewise usability check with OpenUser AI shoppers

Date: 2026-11-14. Tool: [OpenUser](https://github.com/manalkaff/openuser) 0.1.1, local daemon. OpenUser project `prj_UpaYm_Q1xyr3`.

**What this is:** simulated shoppers run by an AI tester. Each one got a buying goal and was never told what to look for. The aim is to find flow problems. This is not evidence that real buyers would trust the product. The tester reads the page through an accessibility snapshot, so it "sees" text below the fold far more easily than a person skimming on a phone. Keep that in mind for the Run 1 vs Run 2 comparison.

## Personas

Both personas run on mobile (390×844), with average tech skill, medium patience and the "skims" reading style. Neither has an account. Both were told to type no personal details and to stop before paying.

- **Persona A, "First-time Renter (Phone)"** (`per_kJ4oy4sX-_2x`): "Just moved into her first rented apartment. Shops on her phone in spare moments, usually after tapping a link in social media. Skims a page first, then slows down and reads the parts that look important to her decision. Not technical." Product knowledge: "Has never used this site or tool before. Knows only what she saw in the post that sent her here."
- **Persona B, "First-time Renter, Flexible (Phone)"** (`per_wMmWZrV5gRtz`): the same as A, plus "If she really loves a sweater, she would happily dry it flat instead of using the dryer."

Neither persona mentions care labels, drying instructions or anything the page says.

## Goal text (identical in all three runs, apart from the bracketed words)

> You found this sweater in a creator's post and like how it looks. You live in an apartment, wash your clothes in cold water, and usually tumble dry everything on low. [Open the prototype | Open the product page] and decide whether you would buy this sweater. Use only what you can see on the page. Stop before checkout. Tell me what you decided, what evidence you used, and what you still don't know.

Each goal started with one line: "Before anything else, open this link with browser_navigate. It is the link from the creator's post: <start URL>". OpenUser always opens the project's base URL first and drops the deep link, so without that line the tester never reaches the start URL. Some runs also added a line:
- Run 2: "This is a real store: do not add anything to a cart, do not go to checkout, and do not type anything into any field."
- Run 3: "If you decide you want it, carry on toward buying as far as you can, but stop before paying and do not type anything into any field."

Start URLs:
- Runs 1 and 3: `https://forewise.onrender.com/?url=https%3A%2F%2Fwww.changeapparel.ca%2Fproducts%2Ftentree-rambler-sweater%3Fvariant%3D67672687935740&from=a%20creator%27s%20post`
- Run 2: `https://www.changeapparel.ca/products/tentree-rambler-sweater?variant=67672687935740`

Each run had its own fresh tester subagent, and they ran one after another.

## Results per run

### Run 1: Forewise, Persona A (`run_0gaj_6fKoh0X`)

**Verdict:** `goal_achieved` / passed. **Decision:** *probably not buying*.

In the tester's words:
> "The page told me clearly, right at the top: 'You tumble dry. This one dries flat.' Cold machine wash works (delicate cycle), returns are 21 days if it's unused and boxed, and the price is CA$102.90 with estimated tax. My decision: I'd probably NOT buy it right now. I tumble dry everything, and a $98 sweater that has to dry flat would likely get wrecked in my dryer by accident."

**Still unknown, per the tester:** "whether Medium is my size (it was picked for me and I couldn't see how to change it), what actually happens if it goes in the dryer on low (shrink? pilling?), where the 'dries flat' info came from (I couldn't read the Source parts), and delivery cost/time."

**Steps (10, about 57 s from begin to complete):**
1. Open the link.
2. Tap Cold.
3. Tap Dryer, low.
4. Tap Check.
5. Wait 5 s.
6. Tap "1 more checked".
7. Scroll down.
8. Open the Washing row ("Where does it say cold wash works? I want to see.").
9. Tap "I'm okay drying this one flat", out of curiosity ("Would I actually dry a sweater flat? Maybe.").
10. Wait 2 s.

**Where the answer was found:** the lead card at the top of the result ("You tumble dry. This one dries flat."), which was visible without scrolling right after Check.

### Run 2: plain store page, Persona A (`run_R0vvncLyrvFX`)

**Verdict:** `goal_achieved` / passed. **Decision:** *not buying right now (maybe later, if willing to air-dry)*.

In the tester's words:
> "I like the look, and $98 CAD for 100% organic cotton seems fair. But the Product care list says 'Machine wash cold on delicate setting' and 'Lay flat to Dry', and I tumble dry everything on low. Cold washing works for me, but the dryer is a dealbreaker unless I change my habits… That care info sits way down the page, below the description, features, fit and materials, with nothing near the buy button. Returns (footer Refunds link): 14 days for online orders, unworn with tags and original packaging, email approval first, and I pay return shipping."

**Still unknown, per the tester:** "how much it shrinks on low heat, my size (no size chart, only a 6'2" male model in a Medium), what shipping costs, whether the colour matches the photos… and what other buyers think (0 reviews)."

**Steps (3, about 37 s from begin to complete):**
1. Open the link.
2. Scroll down 1200 px ("Scrolling to the washing info").
3. Tap the Refunds link in the footer.

The tester put nothing in the cart and typed nothing.

**Where the answer was found:** the "Product care" list well below the Add to cart button, plus the store's refund policy page (linked only from the footer).

### Run 3: Forewise, Persona B (`run_ScStsOZzOfLU`)

**Verdict:** `goal_achieved` / passed. **Decision:** *yes, would buy*.

In the tester's words:
> "The page said: 'You tumble dry. This one dries flat.' … I like it enough to dry it flat, so I tapped 'I'm okay drying this one flat'. It took two taps before it showed 'Fine for this purchase.' My decision is yes, I'd buy it. I tapped 'Continue to checkout · CA$102.90', but I stayed on the Forewise page as far as I could tell (it may have opened in another tab). I stopped there, didn't type anything and didn't pay."

**Still unknown, per the tester:** the size and colour "were chosen for me and I couldn't see how to change them"; "the 'Source' sections looked empty, so I can't confirm what the store actually wrote"; "'unused and boxed' is unclear for a sweater"; delivery cost and timing.

**Steps (11, about 103 s):**
1. Open the link.
2. Tap Cold.
3. Tap Dryer, low.
4. Tap Check.
5. Wait 5 s.
6. Tap "1 more checked".
7. Open the Washing row ("Where does it say that?").
8. Scroll down.
9. Tap "I'm okay drying this one flat".
10. Tap it again, which hit the 10 s click timeout.
11. Tap "Continue to checkout".

The checkout link opens in a new tab (`target="_blank"`), so the tester's view stayed on Forewise and it never saw the store's checkout page.

**Where the answer was found:** the same lead card and the exception button inside it.

## The three behaviours we were looking for

| Question | Run 1 (Forewise, A) | Run 2 (store page, A) | Run 3 (Forewise, B) |
|---|---|---|---|
| Found the care conflict on its own, or bought on "machine washable"? | **Found it.** It was the first thing it reported. It did not buy. | **Found it**, after scrolling to Product care. It did not buy. | **Found it**, then accepted it on purpose. |
| Cited the merchant's care text, or went by the green checks? | **Forewise's wording only.** It quoted "You tumble dry. This one dries flat." and "Cold machine wash works". It never opened a **Source** disclosure and said it "couldn't read the Source parts". | **Yes, the merchant's exact words:** "Machine wash cold on delicate setting", "Lay flat to Dry". | **Forewise's wording only.** Same as Run 1: it opened the Washing row but not the "Source" toggle inside it, and reported Source as empty. |
| Could Persona B accept the exception and carry on? | n/a | n/a | **Yes.** "I'm okay drying this one flat" led to "Fine for this purchase. Your usual answers stay the same." and then "Continue to checkout". It needed a second tap, and the heading still reads "This one dries flat" after accepting. |

**Note on "Source looks empty":** I checked the step screenshots. "Source" is a collapsed `<details>` toggle (a small chevron and the word "Source") nested inside a row that also expands. Neither Forewise tester opened it, so the merchant quote was there but two taps deep and not recognised as tappable. The claim was available. It just wasn't found.

## Run 1 vs Run 2

| | Run 1, Forewise | Run 2, plain store page |
|---|---|---|
| Actions | 10 (6 taps, 1 scroll, 2 waits, 1 open) | 3 (1 open, 1 scroll, 1 tap) |
| Time, begin to complete | about 57 s, including about 7 s of waiting for results | about 37 s |
| Found the dryer conflict | Yes, at the top, without scrolling | Yes, after a 1200 px scroll |
| Care evidence quoted | Forewise's paraphrase | The merchant's own words |
| Return window reported | **21 days, "unused and boxed": wrong for an online buyer** | **14 days for online orders: correct** |
| Decision | Not buying | Not buying |

**Plainly: for this AI shopper, the plain store page was just as clear about the care conflict, faster, and more accurate on returns.** Both runs reached the same decision. Forewise's advantage was placement: the conflict sits at the top, already tied to the shopper's own habit ("You tumble dry"), while on the store page it is in a small list well below the buy button. The tester itself called that out as a risk ("If I were skimming like I usually do on my phone, I'd have bought it and probably shrunk a $98 cotton sweater"). Because the tester reads the full page snapshot, this run cannot show whether a human skimmer would miss the store's care list. That needs real people.

**Returns accuracy:** Forewise read the seller policy at `checkout.shopify.com/51837239492/policies/24401674436.html`. That page has a general section ("We have a 21-day return policy") followed by "Return/refund policy for online orders: We have a 14-day return policy…". Forewise took the first one. The main session has committed a fix for this in 86953d2. When this report was written, the live `/api/check` still returned "21-day returns" (possibly the 10-minute cache, or the fix not yet deployed), so the fix is **not verified live**.

## All OpenUser findings

Statuses are as recorded in OpenUser after triage.

### From the valid runs

| ID | Run | Type | Severity | Finding | Triage |
|---|---|---|---|---|---|
| fnd__TsUHzUmg4jg | 1 | ux_confusion | medium | Size and colour already picked (Medium, Blue Horizon Fleck) and no visible way to change them | open: real |
| fnd_EyOLa4Jg-43h | 3 | ux_confusion | medium | Same as above, found independently by Persona B | open: real (duplicate) |
| fnd_nf1OQHxF-0U_ | 3 | ux_confusion | medium | "Source" sections and "How this was checked" look empty, so claims can't be traced to the store | open: discoverability. The content exists but sits behind collapsed toggles |
| fnd_k3kZtVNVUbRZ | 1 | ux_confusion | low | "Source" sections don't show anything readable | open: same issue as above |
| fnd_xjgM6CUZes91 | 1 | ux_confusion | low | Check and "I'm okay drying this one flat" take a couple of seconds with no sign of progress | open: real. Run 3 did see "Finding it in Shopify Catalog…", so the gap is mainly the exception button |
| fnd_N9m1ZDEpzrsA | 3 | ux_confusion | low | "I'm okay drying this one flat" was slow to respond, needed a second tap, and the heading still says "dries flat" afterwards | open: real |
| fnd_7VP6myBJg2MC | 3 | ux_confusion | low | "Unused and boxed" is a strange return rule for a sweater | open: real wording issue |
| fnd_VDd3NWdQFitK | 2 | ux_confusion | medium | Store page: "Lay flat to dry" hidden far below the buy button | open: merchant page, out of Forewise scope |
| fnd_N8C1zFkVr8KB | 2 | ux_confusion | medium | Store page: return terms only in the footer, and they're strict | open: merchant page |
| fnd_a8tGJS9FTpcZ | 2 | ux_confusion | low | Store page: no reviews, no size chart, only a male model | open: merchant page |

**Console and network:** the Forewise runs captured no console or network errors. On the store page (Run 2), every finding carried the same third-party errors: `GET https://shop.app/pay/hop?...` returned **403**, and a CSP error said framing `shop.app` "violates … frame-ancestors". This is the Shop Pay sign-in iframe being refused in an automated browser. It is not Forewise's problem and had no visible effect.

**Not filed but observed:** the accuracy problem above, where Forewise said 21-day returns but online orders get 14 days. No tester could catch it, because each one saw only one of the two sources. I found it by comparing Run 1 with Run 2. Severity: **high** (a wrong fact on a "this is fine" green check). The fix is committed in 86953d2 but not yet verified live.

### Fixed during this session

| ID | Run | Type | Severity | Finding | Triage |
|---|---|---|---|---|---|
| fnd_GIyF-7ydesc_ | run_mV7DNnFM7Xmf | functional | critical | Can't pick "Cold" or "Dryer, low", and Check does nothing | **resolved in 7c8b4e9.** The chip radios were `opacity:0` underneath their `<span>` labels, so a click on the actual radio control (by screen readers or test tools) was intercepted. Real finger taps on the chip worked. This is an accessibility issue: the radios now sit on top of their labels. Also unverified: whether Check with nothing selected gives any feedback |

### From invalid runs (kept for the record)

| ID | Run | Severity | Finding | Triage |
|---|---|---|---|---|
| fnd_tGm0OIEDP1bF | run_mV7DNnFM7Xmf | high | The creator's link opens an empty "paste a link" page | **dismissed.** Harness artifact: OpenUser opened the base URL, not the deep link. Once the tester opened the real link (Runs 1 and 3), the deep link worked first time |
| fnd_AoAksJgNF9n9 | run_cM-hGalNc804 | high | The post's link opened a blank page | dismissed: same cause, plus a shared browser |
| fnd_I2sc0vTNl95G | run_cM-hGalNc804 | low | First open showed the empty start page | dismissed: same cause |
| fnd_inF-x5jZ6c1b | run_cM-hGalNc804 | medium | Tapping "Refunds" on the store page sent the tester to Forewise | dismissed: a parallel tester was driving the same browser |
| fnd_fm87RYPPJYCg | run_cM-hGalNc804 | medium | Store page: care says lay flat to dry, buried far down | open: anecdotal, duplicates fnd_VDd3NWdQFitK |
| fnd_db3Vl_UqB1zD | run_cM-hGalNc804 | medium | Store page: no size chart, only a male model | open: anecdotal, duplicates fnd_a8tGJS9FTpcZ |
| fnd_5AuykhN3KN39 | run_cM-hGalNc804 | medium | Store page: strict online returns, not shown on the product page | open: anecdotal, duplicates fnd_N8C1zFkVr8KB |

**Invalid runs and why:**
- `run_RlBJUx8dNSjT`, `run_Ur9aTJ8xCm1R`, `run_WwG04ugz0_jh`: never started. `begin_run` returned HTTP 500 because Playwright's bundled Chromium was blocked on this Windows build. OpenUser was then pointed at Edge.
- `run_cnKU6vpNaWt1`, `run_cM-hGalNc804`, `run_yQAMWqJ2PXk8`: run in parallel. All tester subagents share one tester MCP process, so they drove the same browser and clicked on each other's pages.
  - `run_cM-hGalNc804` (plain page) is invalid for that reason. Anecdotally, it too found "Lay flat to Dry" in the store page's care section and did not buy.
- `run_mV7DNnFM7Xmf`: blocked by the deep-link harness problem and the chip-click problem described above.
- `run_kkRFsJsTh2qS`: cut off part-way through by an API usage limit. Its last recorded thought was that the care label's "Lay flat to dry" conflicts with tumble drying.

## Suggested fixes (not implemented)

1. **Check that the returns fix is live.** Re-run the check for this sweater after the cache expires and confirm it reports 14 days for online orders. Consider showing both windows when a policy has separate in-store and online sections.
2. **Make Source discoverable.** On the lead card, show the merchant's quote inline under the headline (for example "Store's care label: 'Lay flat to Dry'") instead of behind a "Source" toggle. On rows, open Source automatically when the row is expanded. Two separate testers concluded "Source is empty".
3. **Let the buyer see and change size and colour** before "Continue to checkout", or at least label it "Size from the link: Medium · change". Two separate testers flagged buying "whatever size the creator had".
4. **Make the exception feel settled.** After "I'm okay drying this one flat", react on the first tap (pressed or pending state), and turn the heading into a resolved state such as "Drying flat: you said OK for this one" instead of leaving the warning text.
5. **Translate return conditions per category.** For clothing, "unused and boxed" should read like "unworn, tags on, original packaging".
6. **Show progress** while Check and the exception are processing (for example disable the button and show a spinner or "Checking…" text).
7. **Tell the buyer checkout opens in a new tab**, or open it in the same tab on mobile, so it's clear the hand-off happened.
8. **Show a visible message when Check is tapped with nothing selected.** Unverified whether the native "required" bubble shows on phones.
9. **Tooling, not Forewise:** OpenUser should open the run's actual start URL (deep link included), refuse or isolate parallel runs sharing one tester MCP, and fix `browser_screenshot`, which returned "Artifact not found" (404) in every run.

## Fixed after this report (Nov 14)
| Finding | Fix |
|---|---|
| Returns said 21 days; online orders get 14 | Terms written for in-store purchases are ignored for an online buyer. Verified live: "14-day returns", quoting the online section (86953d2) |
| "Source" looked empty; testers quoted Forewise, not the store | The store's own words now sit inline under every finding (“Store's listing: ‘Lay flat to Dry’”). The toggle only holds the full list and links |
| Size and colour picked with no way to change | “Size and colour from the link: Blue Horizon Fleck / Medium · change on CHANGE's page” |
| Exception needed two taps; heading still warned | Accepting is instant (no transition) and the card reads “You're okay with this, for this purchase” |
| “Unused and boxed” for a sweater | Non-furniture items say “unused, in its original packaging” |
| Checkout opened a new tab silently | The button has an ↗ icon and an accessible label, and the line under it says it opens the store's checkout in a new tab |
| (Buyer feedback) Checklist only appeared the first time per product type, with no way back | The checklist opens for every product, pre-filled (“Check with my checklist”), with “← Pick another product” |

Not re-run with OpenUser yet; checked by hand in the browser.

## Re-run after fixes (7a93ebd)

Date: 2026-11-14, about 17:33–17:36 UTC, on the live site at 7a93ebd. I woke the site with one request first (200 after 12.2 s). Everything else matches the first round: the same two personas and the same goal text, including the "open this link first" line. There were no hints. Each run had a fresh tester, one at a time.

| Run | ID | Verdict | Decision |
|---|---|---|---|
| 1. Forewise, Persona A | `run_nIA9zNb_qaA2` | goal_achieved / passed | Not buying right now |
| 2. Plain store page, Persona A | `run_LdRZuHU2oQuL` | goal_achieved / passed | Not buying online right now |
| 3. Forewise, Persona B | `run_5uaG8Y4oa901` | goal_achieved / passed | Would buy; tapped Continue to checkout, stopped there |

**Run 1, in the tester's words:** "The first thing it told me was 'You tumble dry. This one dries flat.' It quotes the store's own label, 'Lay flat to Dry'. I tumble dry everything on low, and I don't have a good place to lay a sweater flat in my apartment. For $98 I don't want to shrink it the first time I wash it." It also used: "Washing: 'Cold machine wash works', but use the delicate cycle (store says 'Machine wash cold on delicate setting'). Returns: 14 days after I get it, unused and in the original packaging." Still unknown: "whether returns are free. It says 'Not stated', and tapping it showed nothing more, only an 'Ask the store' button… the shipping cost, whether Medium is my size, or how it fits."

**Steps (9, 51 s):**
1. Open the link.
2. Tap Cold.
3. Tap Dryer, low.
4. Add the must-have "Free returns" (its own choice: "If it doesn't fit, I'd want to send it back easily").
5. Tap Check.
6. Wait 5 s.
7. Open the Free returns row.
8. Tap "1 more checked".
9. Scroll down.

**Run 2, in the tester's words:** "Cold washing is fine ('Machine wash cold on delicate setting'), but the care list says 'Lay flat to Dry'… That line is far down the page, below the Add to cart button… The Refunds page says online orders get 14 days, must be unworn with tags, need the store's email approval before sending back, and I pay return shipping. In-store orders get 21 days."

**Steps (2, 27 s):**
1. Open the link.
2. Tap Refunds in the footer.

The care list was read from the page snapshot without scrolling. Nothing went in the cart and nothing was typed.

**Run 3, in the tester's words:** "The store says to lay it flat to dry, which doesn't match my dryer habit… It also showed the size and colour the link picked, Blue Horizon Fleck / Medium. I love the sweater, so I tapped 'I'm okay drying this one flat' and the page accepted that. I decided to buy and tapped 'Continue to checkout · CA$102.90'. The page said it would open the store's checkout in a new tab. I stopped there and typed nothing." Still unknown: "whether returns are free or I pay to ship it back (the page says 'Not stated' and only offers to ask the store), how much delivery costs, my final tax, and whether Medium fits me."

**Steps (10, 50 s):**
1. Open the link.
2. Tap Cold.
3. Tap Dryer, low.
4. Add the must-have "Free returns".
5. Tap Check.
6. Wait 5 s.
7. Open the Free returns row.
8. Tap "1 more checked".
9. Tap "I'm okay drying this one flat", once.
10. Tap "Continue to checkout".

### The three behaviours, after the fixes

| Question | Run 1 (Forewise, A) | Run 2 (store page, A) | Run 3 (Forewise, B) |
|---|---|---|---|
| Found the care conflict on its own, or bought on "machine washable"? | **Found it**, from the lead card. It did not buy. | **Found it**, from the Product care list. It did not buy. | **Found it**, and accepted it on purpose. |
| Cited the merchant's care text, or went by the green checks? | **Store's words:** "Lay flat to Dry", "Machine wash cold on delicate setting". *Before: Forewise's wording only.* | **Store's words**, same as before. | **Store's words:** "Lay flat to Dry", "Machine wash cold on delicate setting". *Before: Forewise's wording only.* |
| Could Persona B accept the exception and carry on? | n/a | n/a | **Yes, in one tap.** The card turned to accepted ("Your usual answers stay the same", with Undo). It then tapped Continue to checkout, which said it opens in a new tab. *Before: two taps, and the heading still warned.* |

### Run 1 vs Run 2, after the fixes

| | Run 1, Forewise | Run 2, plain store page |
|---|---|---|
| Actions | 9 (5 taps for the checklist and Check, 1 wait, 2 taps to explore, 1 scroll) | 2 (open, Refunds) |
| Time, begin to complete | 51 s (was 57 s) | 27 s (was 37 s) |
| Found the dryer conflict | Yes, at the top | Yes, below Add to cart |
| Care evidence quoted | The store's words | The store's words |
| Return window | **14 days: correct** (was 21, wrong) | 14 days: correct |
| Who pays return shipping | **"Not stated": wrong.** The policy says "The cost of returning an item will be at the expense of the customer" | **"I pay return shipping": correct** |
| Must email for approval first | Not shown | Shown |
| Size and colour | Shown, with a "change on the store's page" link | The store's own picker |
| Total with estimated tax | CA$102.90 | Not shown ("calculated at checkout") |
| Decision | Not buying | Not buying |

**Plainly:** the plain page still matched Forewise on the decision and on the care conflict, and it was still faster for this AI shopper (27 s and 2 actions, against 51 s and 9). On accuracy, the two now agree on care and on the 14-day window. **But the plain page was more complete on returns:** it gave who pays return shipping and the approve-by-email step, and Forewise did not. Forewise's real gains are that the shopper now quotes the store's words, the size is visible, the exception takes one tap, and the total shows tax. Its remaining edge is still placement, putting the conflict at the top. This tester reads the full page snapshot, so these runs still can't show whether a human skimming on a phone would miss the store's care list. The tester itself flagged that risk again in Run 2.

### Earlier findings: before and after

| Earlier finding (severity) | Before | After (7a93ebd) | Status |
|---|---|---|---|
| Chip radios unclickable by role (critical, fnd_GIyF-7ydesc_) | Testers couldn't pick Cold or Dryer, low | All chip taps registered first time in Runs 1 and 3 | Fixed (7c8b4e9) |
| Returns said 21 days; online orders get 14 (high, my triage) | "21-day returns, unused and boxed" | "14-day returns", quoting the online section | Fixed (86953d2) |
| "Source" looked empty; testers quoted Forewise (medium, fnd_nf1OQHxF-0U_ / low, fnd_k3kZtVNVUbRZ) | No merchant quote reached the tester | Both Forewise testers quoted "Lay flat to Dry" and "Machine wash cold on delicate setting" | Fixed |
| Size and colour picked, no way to change (medium, fnd__TsUHzUmg4jg / fnd_EyOLa4Jg-43h) | "I couldn't see how to change it" | "Size and colour from the link: Blue Horizon Fleck / Medium · change on CHANGE Lifestyle & Apparel's page". No tester complained about it. "Does Medium fit?" is still open, because the product has no fit info anywhere | Fixed, with a caveat: the change link leaves Forewise for the store |
| Exception slow; heading still warned (low, fnd_N9m1ZDEpzrsA) | Two taps, heading unchanged | One tap; the card turned green with "Your usual answers stay the same" and Undo | Fixed |
| "Unused and boxed" for a sweater (low, fnd_7VP6myBJg2MC) | "unused and boxed" | "unused, in the original packaging" | Fixed |
| Checkout opened a new tab silently (unfiled) | The tester wasn't sure what happened | The tester read "Opens CHANGE Lifestyle & Apparel's checkout in a new tab" | Fixed |
| No sign of progress after Check (low, fnd_xjgM6CUZes91) | The page looked unchanged for a few seconds | **Still reported** (low, fnd_NGtB7sOw08lm). Run 3 saw it too but didn't file it. This may be partly snapshot timing | Still open, unclear |
| Check with nothing selected gives no feedback (part of fnd_GIyF-7ydesc_) | Unverified | Not exercised: every tester picked both chips | Unverified |
| Store page findings (care buried, no size chart, returns only in the footer) | Medium/low | Re-filed in Run 2 as fnd_4Ioe6apbwJy6, fnd_dq_t0Ih72xEz, fnd_xk1P1Mjwdb3m, all medium | Unchanged: the merchant's page, outside Forewise's control |

The "checklist opens on every product, pre-filled, with ← Pick another product" change was seen only in the Run 3 step 0 screenshot, which shows the "← Pick another product" link. No tester used it. Pre-filling couldn't be tested, because each run starts with a clean browser.

### New findings in the re-run

| ID | Run | Type | Severity | Finding | Triage |
|---|---|---|---|---|---|
| fnd_cFTh6NN6nfTJ | 1 | ux_confusion | medium | Tapping "Free returns – Not stated" opens nothing new except an Ask button; the label "Free returns Yours Not stated" is hard to read | open: real |
| fnd_pCpfKcKiTPxN | 3 | ux_confusion | medium | "Free returns: Not stated" opens to only an "Ask the store" button, and doesn't connect to the "14-day returns" row below it | open: real (same issue, found independently) |
| (unfiled; I found it by comparing Run 1 with Run 2) | 1, 3 | accuracy | **high** | **"Free returns: Not stated" is wrong.** The seller policy Forewise reads says "The cost of returning an item will be at the expense of the customer, unless other terms have been agreed upon…". The must-have should come back as *No: you pay return shipping*, quoting that line. The "email us for approval first" condition is also missing from the Returns row | open |
| fnd_NGtB7sOw08lm | 1 | ux_confusion | low | After tapping Check, the page looked the same for a few seconds | open: carried over, see above |
| fnd_4Ioe6apbwJy6, fnd_dq_t0Ih72xEz, fnd_xk1P1Mjwdb3m | 2 | ux_confusion | medium | Store page: care buried below the buy button; no size chart or unisex label; strict online returns not shown near Add to cart | open: merchant page |

**Console and network:** none of the three re-runs recorded any. The shop.app 403 / CSP errors from the first round's store-page run did not show up this time.

**Tooling, unchanged:** `browser_screenshot` still returned "Artifact not found" (404) on demand. The screenshots attached to findings and the per-step screenshots saved fine.

### Suggested fixes from the re-run (not implemented)

1. **Answer "Free returns" from the policy's return-cost sentence.** Treat "at the expense of the customer" or "customer pays return shipping" as a clear *No*, quoting the store's words. Only say "Not stated" when the policy truly says nothing.
2. **Merge the "Free returns" must-have with the Returns row**, or link them ("14-day returns · you pay shipping back · email first for approval"), so two rows about returns don't seem to disagree.
3. **Show progress on Check** with an immediate pressed/"Checking…" state, so the result screen doesn't look stuck for the first few seconds.
4. **Consider letting the buyer change size and colour inside Forewise** (the variants are in Catalog) instead of sending them to the store's page and back.

### Fixed after the re-run
- **Who pays return shipping:** “The cost of returning an item will be at the expense of the customer” now reads as *Return shipping is on you*. The must-have shows *Free returns: no, you pay return shipping* instead of *Not stated*.
- **Approval first:** “have confirmation of return prior to shipping” now adds *Ask the store before sending it back.*
- Checked across all 10 demo products. Only the sweater's two return lines changed. 32 tests pass.

## Fixed after the manual test round (Nov 14)
| Finding | Fix |
|---|---|
| **P0:** merchant headline rendered as fragments at 1280px | Entrance animations now settle to their final state even if the browser pauses them (`html.settled`). Content never depends on an animation finishing |
| Result page opened on a warning ("finding reasons to talk me out of it") | Verdict first (“Works for you” / “Mostly a fit · review 1” / “Review 3 things before buying”) with confirmed / to decide / not stated counts. Then **Confirmed for you**, then **Needs your decision** with the main item open. The checkout button says what you carry into it (“Continue anyway” / “Continue with 1 accepted trade-off”) |
| The same issue counted twice (Returns + “Free returns”) | A must-have that restates a store finding merges into it and tags it “Yours” |
| Skip was a faint link that also started the check unannounced | A labelled secondary button, “Continue without must-haves →”, under the main button, shown only when there are must-haves |
| The merchant entry looked like a footer link | Top-level switch on both pages: **For shoppers / For merchants** |
| Only furniture-style checks | SKIMS added under **Other categories**, with real clothing checks: fit from the store's own words, wear and tag conditions, flat return fee (“30-day returns, $6 return fee”), and inferred care labelled as inferred |
| “Size from the link” when the link named no size | “Checked as COCOA / XXS, the store's first option · pick your size” |
