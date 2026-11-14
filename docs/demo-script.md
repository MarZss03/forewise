# 3-minute demo script

Target about 2:50. The prototype is on screen the whole time. Spend the time on **why**, not on colours.

**Before recording**
- Open https://forewise.onrender.com once to wake it; the free plan sleeps.
- Run the sofa once so it's cached.
- In the console, run `localStorage.clear()` so the checklist starts empty.
- Check the sofa's checkout still shows the **Black Friday20** discount. It's a live promotion and will end; if it's gone, lead with the stairs fee instead.

---

### 0:00 – 0:30 · The problem, and what I chose not to build
> “People increasingly find products in posts, chats and AI answers. Finding something isn't the hard part. Feeling sure enough to pay is. So I deliberately didn't build another discovery experience. Forewise starts after discovery: you've already found the sofa, and the question is whether it works for *your* place. That answer lives in the seller's fine print, and first-time renters usually read it after they've paid.”

### 0:30 – 1:05 · Catalog and UCP, and why both
*Open the sofa from **Try a real product**.*
> “Shopify Catalog resolves a product found anywhere back to the exact Shopify product and merchant. That matters because Catalog groups the same product across many stores.
> UCP lets me test the purchase, not just read the listing. Forewise opens a real checkout session with the store, with no personal data: the live price, tax estimate and any automatic discounts.”

*Three taps (3rd floor, no elevator, rather not assemble), then add one must-have, **Free returns**. Check.*

### 1:05 – 2:00 · Three judgement calls
> “First: the live checkout applies a CA$259.99 Black Friday discount, but the store's own policy says discounted items can't be returned. You only see that by putting the checkout and the policy side by side. The store's own words are right under the warning.” *(point at the inline quote)*
>
> “Second: ‘doesn't fit’ and ‘the store doesn't say’ are different things. Two flights of stairs cost CA$100, quoted. The dimensions aren't stated at all, so Forewise says so instead of guessing, and I can ask the store directly through UCP.”
>
> “Third: the buyer decides. If I'm fine with a trade-off, it's fine for this purchase only. It doesn't rewrite my preferences.” *(tap “I'm fine with this”)*

*Click **For merchants** on the left, then check the same sofa.*
> “The merchant side lives on its own page, not in the buyer's way. Every ‘not stated’ is a gap in the listing, and here the store's own discount conflicts with its own refund policy. The goal isn't fewer sales. It's that the buyers who do pay know what they're signing up for, and that's what keeps them from becoming returns.”

### 2:00 – 2:50 · Reflection
> “The weakest part: Forewise can detect uncertainty, but it can't always resolve it. Policies are unstructured text, attributes are often missing, and ‘not stated’ is the most common answer. I tested the rules on 60 live listings and fixed every wrong claim I found. I also tested with simulated shoppers, and to be honest, on a clear product page they found the same problem about as fast without Forewise.
>
> With more time I'd do three things. First, separate confirmed facts, calculated estimates and interpretations more explicitly. Second, let merchants ask Sidekick which questions their pages leave unanswered: if shoppers keep asking whether a sweater can go in the dryer, that tells the merchant exactly what to fix. Third, test with real people whether it changes the decision, not just the feeling.”

---

## Notes on what was kept from outside feedback (and why)
- **Kept:** “I deliberately didn't build discovery”, the precise Catalog-vs-UCP lines, the merchant framing (on a separate merchant page, not the buyer's), and “detect but not always resolve” as the weakness. They're accurate and specific.
- **Changed:** “preventing purchases likely to become returns”. Merchants hear “fewer sales”. The honest claim is better-informed buyers. Whether returns fall is untested.
- **Changed:** the CA$232.96 example. With the discount it may be final sale, and then no return is possible at all, which is the stronger point.
- **Not used:** the two-seat vs four-seat comparison example. “Compare other shops” is real but secondary, and it doesn't need demo time.
- **Not claimed:** that Catalog resolves *every* link. It misses some (SKIMS links needed a search fallback), and stores outside Shopify Catalog aren't covered.
