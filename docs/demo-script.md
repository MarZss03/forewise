> **History:** written for an earlier version of Forewise (November 2026) and kept as a record. It may not match the current app; see the README.

# 3-minute demo script

Target about 2:50. The prototype is on screen the whole time. Spend the time on **why**, not on colours.

**Before recording**
- Open https://forewise.onrender.com once to wake it; the free plan sleeps.
- Run the sofa once so it's cached, and check it once on the merchant page too.
- In the browser console on forewise.onrender.com, run `localStorage.clear()` so the checklist starts empty.
- Check the sofa's checkout still shows the **Black Friday20** discount. It's a live promotion and will end. If it's gone, the verdict will lead with the CA$100 stairs fee instead; use the backup lines marked *(if no discount)*.

---

### 0:00 – 0:25 · The problem, and what I chose not to build
*Shopper page, **For shoppers** selected.*
> “People increasingly find products in posts, chats and AI answers. Finding something isn't the hard part. Feeling sure enough to pay is. So I deliberately didn't build another discovery experience. Forewise starts after discovery: you've already found the sofa, and the question is whether it works for *your* place. That answer lives in the seller's fine print, and first-time renters usually read it after they've paid.”

### 0:25 – 0:55 · Catalog and UCP, and why both
*Open **Try a real product → 2-seater sofa**.*
> “Shopify Catalog resolves a product found anywhere back to the exact Shopify product and merchant. That matters because Catalog groups the same product across many stores.
> UCP lets me test the purchase, not just read the listing. Forewise opens a real checkout session with the store, with no personal data: the live price, tax estimate and any automatic discounts.
> And none of this is AI guesswork. Forewise doesn't write answers. It picks out the store's own sentences and data, so every line traces back to the source.”

*Three taps: 3rd floor, no elevator, rather not assemble. Open **Add must-haves (optional)** and add **Free returns**.*
> “Three facts about my place, and one must-have of my own. All of it is optional, and it's saved for next time.”

*Check.*

### 0:55 – 1:55 · Reading the result: verdict, confirmed, decide
*Point at the verdict box.*
> “It doesn't open on a warning. It opens on a verdict: review three things before buying, one already confirmed. Confirmed first, then what's mine to decide.”

*Point at the lead card under **Needs your decision**.*
> “The big one: the live checkout applies a CA$259.99 Black Friday discount, but the store's own policy says discounted items can't be returned. You only see that by putting the checkout and the policy side by side. The store's own words sit right under the warning.”
>
> *(if no discount)* “The big one: two flights of stairs add CA$100, and that's not in the checkout total. That's the store's own sentence, right under it.”

*Point at the rows.*
> “‘Doesn't work for you’ and ‘the store doesn't say’ are different things. The stairs cost is quoted. The dimensions aren't stated at all, so Forewise says so instead of guessing, and I can ask the store directly through UCP. And my Free returns must-have is answered by the store's own refund terms: no, there's a restocking fee.”

*Tap **I'm fine with this** on one item. Point at the checkout button.*
> “The buyer decides. Accepting a trade-off counts for this purchase only and doesn't rewrite my preferences, and the checkout button says what I'm carrying into checkout.”

### 1:55 – 2:15 · The merchant side
*Click **For merchants** in the top switch. Pick the same sofa from **Try a real store**.*
> “Merchants get their own page, so it never sits in the buyer's way. It shows the questions their listing leaves unanswered, here dimensions and assembly, and where their own terms conflict, like this discount against their own refund policy. The goal isn't fewer sales. It's buyers who know what they're signing up for.”

### 2:15 – 2:50 · Reflection
> “The weakest part: Forewise can detect uncertainty, but it can't always resolve it. Policies are unstructured text, attributes are often missing, and ‘not stated’ is the most common answer. I tested the rules on 60 live listings and fixed every wrong claim I found. I also tested it with simulated shoppers, and to be honest, on a clear product page they found the same problem about as fast without Forewise. The same engine already runs on eleven real products, including SKIMS clothing.
>
> With more time I'd do three things. First, separate confirmed facts, calculated estimates and interpretations more explicitly. Second, let merchants ask Sidekick which questions their pages leave unanswered: if shoppers keep asking whether a sweater can go in the dryer, that tells the merchant exactly what to fix. Third, test with real people whether it changes the decision, not just the feeling.”

---

## What's on screen at each step (for a dry run)
| Time | Screen | Check it shows |
|---|---|---|
| 0:25 | Checklist | Floor / elevator / assembly chips; **Add must-haves (optional)** |
| 0:55 | Result top | “Review 3 things before buying”; ✓ 1 confirmed · ! 3 to decide · ? 2 not stated |
| 1:05 | Lead card | Black Friday20 warning plus the store's quote (or the stairs fee) |
| 1:30 | Rows | Delivery CA$100 · Returns “Yours” · Dimensions not stated |
| 1:50 | Checkout | “Continue anyway · CA$1,092.00” on the live site, with “3 still open above”. Tax is the store’s estimate until an address is entered, so the total can differ by location; don’t say the number out loud |
| 2:00 | Merchant page | Unanswered: Dimensions, Assembly · Conflict: the discount |

## Notes on what was kept from outside feedback (and why)
- **Kept:** “I deliberately didn't build discovery”, the precise Catalog-vs-UCP lines, the merchant framing (on a separate merchant page, not the buyer's), and “detect but not always resolve” as the weakness. They're accurate and specific.
- **Changed:** “preventing purchases likely to become returns”. Merchants hear “fewer sales”. The honest claim is better-informed buyers. Whether returns fall is untested.
- **Changed:** the CA$232.96 example. With the discount it may be final sale, and then no return is possible at all, which is the stronger point.
- **Not used:** the two-seat vs four-seat comparison example. “Compare other shops” is real but secondary, and it doesn't need demo time.
- **Not demoed:** a second category. SKIMS proves the engine extends, so it gets one line in the reflection rather than screen time.
- **Not claimed:** that Catalog resolves *every* link. It misses some (SKIMS links needed a search fallback), and stores outside Shopify Catalog aren't covered.
