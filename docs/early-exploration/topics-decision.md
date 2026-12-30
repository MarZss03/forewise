> **History:** written for an earlier version of Forewise (November 2026) and kept as a record. It may not match the current app; see the README.

# Topic pool v3: starting from pain points in the purchase decision

Core: **optimize the process of deciding to buy and build purchase confidence.**
Discovery channels and API features are only means. The starting point is: **what keeps a buyer from pressing "buy" at each step?**

Running example: furnishing a home for the first time (from the brief). Every pain point below applies to other categories too.

---

## The purchase decision journey and its confidence breakpoints

| Stage | What the buyer is thinking | Pain point (the confidence breakpoint) |
|---|---|---|
| 1. Figuring out the need | "What do I actually need?" | **Vocabulary gap**: doesn't know the terms or dimensions that matter (memory foam vs. hybrid? what does sofa seat depth mean?) |
| 2. Narrowing options | "There are 2,000 sofas" | **Choice overload**: too many options, ends up postponing the decision |
| 3. Evaluating | "Which one suits me?" | **Can't compare**: every shop describes things differently; specs don't connect to "what this means for me" |
| 4. Validating | "Is it really OK?" | **Trust gap**: unknown seller, unknown brand, only 6 reviews |
| 5. Pre-commit | "How much does it actually cost?" | **Hidden costs**: shipping, tax, duties only appear at the last step of checkout |
| 6. After buying | "What if I regret it?" | **Fear of regret**: can I return it, how long is the window, who pays return shipping |

---

## Topics (one or two breakpoints each)

### A. Doubt Resolver ★ recommended
- Breakpoints: 3 + 4 + 5 + 6 together
- Insight: people don't hesitate in general. **They hesitate about one or two specific things.** Find exactly which ones and resolve them one at a time
- Flow: pick a product -> the app asks "what are you unsure about?" (fit / quality / seller / total price / delivery time / returns) -> each doubt gets a piece of evidence, and the light turns from red to green -> when every light is green: "you're ready to buy"
- APIs:
  - Quality: `rating.count` + `rating.value`, and other sellers of the same product (UPID)
  - Seller: `seller` + `refund_policy` link (an LLM summarizes it into three sentences)
  - **Total price / delivery: create a UCP checkout session as a "dry run"**. It returns the real tax, shipping and total without paying, and tells you up front if the address can't be delivered to (`address_undeliverable`)
  - Stock: `availability.running_low`
  - Final step: `complete` the same session, or hand off to the merchant via `continue_url`
- Why it's distinctive: it uses UCP checkout as a **pre-purchase confidence tool**, not just as a payment tool

### B. Plain-language Specs
- Breakpoints: 1 + 3
- Flow: turn specs into consequences: "seat depth 60cm -> your feet won't reach the floor if you're 160cm"; "hybrid mattress -> better if you sleep hot". You enter a few facts about yourself and the specs are translated into what they mean for you
- APIs: `metadata.tech_specs` / `top_features` (AI-inferred, accuracy has to be stated) + `search_catalog`
- Risk: depends on inferred field quality

### C. Three, Not 2,000
- Breakpoint: 2
- Flow: answer three questions -> show only 3 candidates, each with "why it's this one" + **"why not the other 1,997"** (what it filtered out and why)
- APIs: `filters` (price / rating / ships_to / condition) are exactly the explainable filtering rules
- Why it's distinctive: explainable filtering builds more trust than a black-box recommendation

### D. True Total
- Breakpoint: 5
- Flow: you're buying 5 items from 4 shops -> before deciding, see the real landed total per item (tax + shipping + duties) and a delivery-date timeline
- APIs: one UCP checkout session per merchant (dry run) + the fulfillment extension
- Risk: on its own it's on the thin side; better as one of A's lights

### E. Regret Budget
- Breakpoint: 6
- Flow: every item in the cart gets a "regret cost": how much you lose if you return it (return shipping, restocking fee, window) -> high-regret items get a reminder: "this one is final sale, decide carefully"
- APIs: `refund_policy` + checkout messages
- Risk: return policies are links, not structured data

### F. Ask Someone I Trust
- Breakpoint: 4 (social validation)
- Flow: one tap sends a decision card to your partner, parents or a friend (product + the evidence lights), they approve with one tap, then you check out
- APIs: Catalog data makes the card + UCP checkout
- Risk: the social loop is hard to show in a demo

---

## Recommendation: A, Doubt Resolver
- Fits the brief best: it is about the shift from "finding it" to "feeling confident enough to buy" itself
- Uses both APIs as load-bearing parts: Catalog provides the evidence, UCP checkout provides verification (dry run) + the purchase
- Easy to make focused: show one product, one doubt list, lights going from red to green, then buy. That works in 3 minutes
- B / D / E can be added later as new lights, which also fills in "what I'd build next" for the reflection
