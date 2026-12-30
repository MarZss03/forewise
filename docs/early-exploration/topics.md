> **History:** written for an earlier version of Forewise (November 2026) and kept as a record. It may not match the current app; see the README.

# Topic pool: first-time renters / home buyers furnishing a place

The test for every topic: **what is the buyer anxious about -> which Catalog/UCP capability removes that anxiety -> why do merchants also benefit**.
A topic that could be built without these APIs is not a good topic.

---

## A. Time anxiety

### 1. Move-in Countdown (planning backwards from move-in day)
- Anxiety: "On move-in night, do I have a bed? Did the microwave arrive?"
- Mechanism: enter the move-in date + postal code -> `ships_to.postal_code` drops anything that can't be delivered -> sort by "has to arrive by move-in night" vs "can wait" -> delivery estimates from the UCP fulfillment extension go on a timeline
- Demo moment: a timeline where items land on "move-in day", "week 1", "month 1"; anything late turns red and gets swapped automatically
- Risk: fulfillment estimates depend on the merchant implementing that extension

### 2. First Night Kit
- Anxiety: first-timers **never think of** a plunger, a shower curtain, light bulbs, a power strip, toilet paper, or a can opener
- Mechanism: an "essentials you forgot" list + a cheap pick for each item from the cross-merchant Catalog search -> one bundle -> UCP checkout
- Demo moment: "You remembered a sofa, but forgot a plunger." Relatable, gets a laugh, sticks in memory
- Merchant value: long-tail small merchants (homewares, cleaning supplies) reach high-intent buyers
- Weakness: the order value is low, and you could argue it is "just a list"

---

## B. Decision anxiety

### 3. Photo -> Shoppable Room
- Anxiety: "I know what I like (a Pinterest or Xiaohongshu image), but I don't know what it's called or where to buy it"
- Mechanism: upload an inspiration photo -> `search_catalog.like` image search -> match each item in the photo to similar products from different merchants, at different price tiers (`price_tier`)
- Demo moment: drop in a photo of a living room and get back three versions of the same look: a $400 budget version, a $1,200 version and a $3,000 version
- Strength: uses the most distinctive multimodal capability of the Catalog API
- Risk: you have to split the photo into individual items yourself (needs a vision model)

### 4. Anchor Piece (pick one item you love, then complete the room around it)
- Anxiety: things bought from different shops don't go together, and the room ends up looking like a pile of random stuff
- Mechanism: the user picks one "anchor" (say, a rug) -> `like: [anchor]` + category filters find a coffee table, lamp and curtains in a matching style -> a cross-merchant cart that "looks like one set"
- Demo moment: swap the anchor and the whole room re-matches itself
- Difference from #3: no photo needed, simpler to implement, more stable

### 5. Budget Allocator (spending the budget well)
- Anxiety: "I have $2,000. I spent $1,500 on the sofa and now I can't afford a bed"
- Mechanism: enter a total budget + rooms -> allocate by priority (sleeping > cooking > working > sitting) -> each slot searches with `price.max` -> drag the allocation and the products update in real time
- Demo moment: drag a slider to shift $300 from the sofa to the mattress, and the product picks swap on the spot
- Weakness: "budget tool" is a common idea

---

## C. Confidence anxiety

### 6. Regret-proof Cart
- Anxiety: "What if it doesn't fit, or I don't like it, can I return it?"
- Mechanism: every item gets a confidence card: ratings (`rating.count`, not just the score), in stock (`running_low`), return policy (`refund_policy` link + an LLM summary of it), delivers to your address
- Demo moment: two similar sofas, one with a green card and one with a red one ("non-returnable, 6 reviews")
- Risk: the return policy is only a link, so you have to fetch it and summarize it yourself (an honest point for the reflection)

### 7. See it before you buy it (3D only)
- Anxiety: can't picture how big it is
- Mechanism: `filters.media: [{type:"model_3d"}]` only shows items with a 3D model -> `<model-viewer>` places it in AR
- Demo moment: put a 3D sofa into the room on a phone
- Risk: few products may have 3D models; the demo depends on whether you can find enough of them

---

## D. Renter-specific situations (more differentiated)

### 8. Lease-length Furnishing (furniture that moves with you)
- Insight: renters usually move again in 12–24 months. Buying heavy, expensive, non-modular furniture is a hidden cost
- Mechanism: enter how long the lease is -> a short lease favors flat-pack, modular, `condition: secondhand`, and things that resell easily -> show a "move cost" per item
- Demo moment: switch from "12-month lease" to "buying a home, staying 10 years" and the whole recommendation logic flips
- Strength: very original, shows real understanding of renters
- Risk: "is it modular or easy to move" relies on AI-inferred `tech_specs`

### 9. Roommate Split
- Insight: the shared kitchen and living room in a shared rental: who buys what, and who takes it when everyone moves out?
- Mechanism: a shared cart where each item is assigned to a person or split -> each person checks out their share through their own UCP checkout session
- Demo moment: two people's phones each pay their own share of the same cart
- Risk: UCP is single-buyer per session, so splitting means building "multiple checkouts" yourself; complex

### 10. Housewarming Registry for parents and friends
- Insight: the first time you rent, **parents often want to pay**, but they don't know what to buy and worry about buying the wrong thing
- Mechanism: the renter picks items from the Catalog -> a registry link -> a relative clicks it and checks out a specific item through UCP, shipped to the new address
- Merchant value: brings in a whole second group of payers
- Risk: very similar to a wedding registry, so it is less novel

### 11. Buy Canadian / Ship Local
- Insight: buying furniture in Canada, cross-border shipping and duties are a hidden trap
- Mechanism: `ships_from: [{country:"CA"}]` + `ships_to` -> only show domestic merchants -> "no surprise fees at checkout"
- Best as a filter inside another topic, not a topic on its own

---

## Combinations (recommended)

| Combination | Story | API depth | Build difficulty |
|---|---|---|---|
| **#1 + #2** move-in countdown + first-night kit | "Make sure you can sleep, shower and cook on move-in night" | ships_to + fulfillment + UCP checkout | Medium |
| **#4 + #6** anchor piece + regret-proof cart | "Pick one thing you love; we make sure the rest matches it and is returnable" | like search + rating/refund + UCP | Medium |
| **#8 alone** lease-length furnishing | "Renting and buying a home need completely different furnishing logic" | condition/secondhand + price_tier + tech_specs | Medium-low |
| **#3 alone** photo -> room | "Turn the inspiration photo you saved into something you can buy" | like (image) + price_tier | Medium-high |
