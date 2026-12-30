> **History:** written for an earlier version of Forewise (November 2026) and kept as a record. It may not match the current app; see the README.

# Topic pool v2: built around the core problem (furnishing is only an example)

## The core problem, broken down from the original brief
1. **Discovery happens outside the store**: AI assistants, conversations, social content
2. **The gap**: "finding a product is not the same as feeling confident enough to buy it"
3. **Two-sided value**: easier for the buyer + helps merchants reach relevant buyers
4. **Hard constraint**: the Catalog API and UCP must be load-bearing, not decoration

Test: **where was it discovered -> what is the buyer unsure about -> which API removes that doubt -> what does the merchant gain**

---

## 1. Second Opinion (where should I buy it from)
- Scenario: you saw a product in an AI chat or on social media and you have a link or a name
- Doubt: "Is this seller trustworthy? Is it cheaper somewhere else? Can I return it?"
- API: `lookup_catalog` by URL -> the Catalog **clusters offers of the same product by UPID (Universal Product ID)** -> compare every seller of that product on price, rating count, stock, refund_policy and shipping -> UCP checkout with the one you pick
- Merchant: small sellers with good service but low visibility get matched to buyers
- Strength: UPID clustering is the most distinctive thing the Catalog API does, and an ordinary store can't do it

## 2. AI Answer -> Real Cart (make an AI recommendation real)
- Scenario: ChatGPT/Claude recommends "the 5 best X". Some don't exist, some are out of stock, some prices are wrong
- Doubt: "Are these recommendations even real?"
- API: parse the AI's answer -> `search_catalog` matches each one to a real product -> mark it ✅ exists / ⚠️ out of stock / ❌ couldn't find it, with a similar alternative -> UCP checkout
- Strength: hits the brief's first sentence ("discovering products through AI assistants") head-on
- Risk: matching accuracy

## 3. Screenshot -> Shop (social content to purchase)
- Scenario: you saw it in a TikTok or Xiaohongshu video and only have a screenshot
- Doubt: "What is this, and is this one the genuine article or a cheap copy?"
- API: `like` image search -> the original item + cheaper alternatives of similar quality (`price_tier`) + ratings -> UCP checkout
- Merchant: the creator didn't tag the product, but the merchant still gets the sale

## 4. Group Chat Decide (deciding in a group chat)
- Scenario: friends or family recommend things in a group chat, and the decision gets made together
- Doubt: "Is everyone OK with this one?"
- API: a link in the chat opens a card (Catalog data) -> group vote -> the person paying checks out through UCP
- Risk: social features are complex to build

## 5. Size Translator (which size do I pick at an unfamiliar brand)
- Scenario: you found a small brand you like but have never bought from it
- Doubt: "My M at brand A is what at brand B?" (sizing is the #1 reason clothing gets returned)
- API: `filters.attributes` **supports Size** + rating + refund_policy -> recommend a size with a confidence level, and show the return policy
- Risk: no structured size-chart data; it would need inference

## 6. Need it by Friday
- Scenario: a wedding, interview or trip with a hard deadline
- Doubt: "Will it arrive in time?"
- API: `ships_to.postal_code` + `ships_from` + the UCP fulfillment extension's delivery estimates -> only show what can arrive in time
- Risk: depends on merchants implementing fulfillment estimates

## 7. First-Time Starter (the generalized version of the furnishing example)
- Scenario: getting into something for the first time: climbing, coffee, a newborn, a first pet, a first apartment
- Doubt: "What do I actually need, and what can wait?"
- API: an essentials tree for the domain -> `search_catalog` for each item -> one cross-merchant cart -> UCP checkout
- Strength: the furnishing example becomes one demo case, and the same framework covers other domains

## 8. Gift With Confidence
- Doubt: "I don't know their size or taste, what if I pick wrong?"
- API: the Catalog generates a few candidates -> the recipient gets a link and picks one of them -> UCP checkout, shipped to the recipient's address
- Risk: a gift registry is not a novel idea

---

## Recommendations
| | Why |
|---|---|
| **#1 Second Opinion** | Uses the most distinctive Catalog capability (UPID cross-seller clustering), helps buyers and merchants at the same time, small enough to build in 2–3 hours |
| **#2 AI Answer -> Real Cart** | Closest fit to the brief's framing (the AI assistant scenario), good story |
| **#7 First-Time Starter** | Safest: "I generalized the example you gave" also answers "is this off-topic" |
