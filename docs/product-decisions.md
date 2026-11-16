# Product decisions

Concept and product judgement: **Sanshi Zhang**. Claude (Anthropic) was used as the engineering pair, for code, API research and QA runs, as the brief allows. The decisions below are the ones that shaped the prototype, including what was cut.

## 1. The problem, read from the brief
The brief has two halves. *Discovery has moved* (AI assistants, conversations, social content), and *“finding a product is not the same as feeling confident enough to buy it.”* The furnishing example adds who struggles most: people doing this for the first time.

So Forewise starts **after discovery**. The buyer already has a link and already likes the product. What a first-time renter can't do is read a furniture store's delivery and return terms and know what they mean for their own home. That's where the confidence gap is, and most of it lives in text the buyer only finds after paying:

- “An additional $50 charge per flight of stairs … must be disclosed when booking your delivery”
- “Customers must take all necessary measurements … Failure to do so will result in the customer bearing the cost”
- “We cannot accept cancellations or returns for: … Discounted or sale items”

All three are from one real store (Accents@Home), selling one real sofa that has an automatic Black Friday discount at checkout.

**On topic?** Yes. The main demo is the brief's own example: a first-time renter furnishing a home. The sweater appears for a few seconds to show the same engine works anywhere a buyer has a routine the product has to fit.

## 2. Core principle: the buyer's situation first, the store's words as evidence
- **No score.** A “92% match” would make up a certainty that doesn't exist. Each check is either *works for you*, *heads-up*, or *not stated*, and every one can be opened to show the store's own sentence.
- **“Not stated” is a real answer.** If the store doesn't say, Forewise doesn't guess. This was the most important rule in QA (see `qa.md`).
- **Lead with one thing.** Confidence drops when you give someone ten worries. One item leads, two short rows follow, and the rest fold away.
- **The buyer decides.** “I'm fine with this” is always available, and it applies to this purchase only. The goal isn't to stop a purchase. It's that the buyer can say “I know what I'm signing up for.”
- **Not homework.** Three taps about your place, asked once and remembered. No tape measure, no forms.

## 3. Why Catalog and UCP are load-bearing, not decoration
| Step | Shopify API | Why it's needed |
|---|---|---|
| Which exact product and seller is this link? | Global Catalog `lookup_catalog` (UCP catalog capability) | Catalog groups the same product across many sellers. `get_product` sometimes returned a *different* seller's offer of the same sweater, so Forewise resolves the link itself to stay with the seller the buyer was looking at. |
| What does this seller promise? | Seller policy links in the Catalog record (`seller.links`) | Shipping and refund policies are per seller, and Catalog points to the right ones. |
| What will I actually pay, and is it the right size? | The store's own UCP `create_checkout` (found via `/.well-known/ucp`) | The live session showed an automatic **Black Friday20** discount, which collides with the refund policy. It also confirmed the exact sweater size when Catalog didn't have that variant. No personal data is sent. |
| The store didn't say | UCP Ask `ask_business` | The buyer's question goes to the store's assistant. In the demo it honestly says it can't confirm, which tells the buyer to ask a person before paying. |
| Buy | UCP `continue_url` (`requires_escalation`) | The buyer finishes on the merchant's own checkout, and the merchant stays merchant of record. |

## 4. What was cut, and why
- **Reviews and “other buyers ask”.** This was part of the original idea. Catalog returns ratings for some products but no review text, and the obvious source (a reviews app) is already a competitor's feature. A made-up “buyers say” would break the main principle, so it waits for a real data source.
- **An LLM at runtime.** Version 1 uses rules and exact quotes: no API key, no made-up text. The QA numbers show what that costs on the long tail, which makes the case for an extraction model as the next step.
- **Finding products.** The brief's buyer has already found the product, so search only appears as “Compare other shops”, on request.
- **A full room planner or budget tool.** Those are a different product.

## 5. Your checklist: presets plus your own words
The first check opens **Your checklist**: a few taps about your home (floor, stove, laundry), plus up to six must-haves. One-tap ideas include *Pet-friendly*, *Free returns*, *Arrives within 2 weeks*, *Comes with a warranty* and *Made in Canada*, or you can type your own.
- Known must-haves have yes/no patterns, and each answer quotes the store. For example, *Free returns: no, restocking fee*.
- Typed items (*Stain resistant fabric*) are looked up in the store's own text. If the store mentions it, Forewise shows that sentence rather than judging it. If it doesn't, it says *not stated*, and **Ask** sends the question to the store over UCP.
- The checklist is saved on the device, and the buyer can **Edit checklist** at any time and re-check. The workflow is: set what matters, check, ask, adjust, buy.
- Your must-haves always stay visible. The store's other findings fold after two.

## 6. Same check, different homes
The engine is the same everywhere: the buyer's situation, checked against the store's own words. Only the questions change.

| Product (real, live) | What it asks | What it found |
|---|---|---|
| Sofa, Accents@Home | floor, elevator, assembly | Discount may make it final sale; stairs +CA$100; no dimensions |
| Dresser, Megsu | same | 25% restocking fee; needs assembly; no dimensions |
| Washable rug, The Rug Market | wash and dry habits | Works for you: cold wash, low tumble dry, 30-day returns |
| Cookware, Meyer Canada | stove, dishwasher | Works on induction; only a 25-year defect warranty, no change-of-mind returns |
| Sweater, CHANGE | wash and dry habits | You tumble dry, it dries flat |

Two things only showed up on real data. Meyer's “refund policy” is a warranty, not a return policy. And the seller writes “Oven Safe to 400F” where Shopify's AI-inferred spec says 500°F, which is why seller text always outranks inferred specs.

## 7. Embedding in Shopify (next step)
- **Product page app block** (theme app extension). The merchant installs it and a “Check it for your home” button sits next to Add to cart. The same engine runs on that store's own data.
- **AI shopping agents.** Expose the check as a tool next to UCP Ask, so an assistant that recommends a product can also say what the buyer is signing up for.
- **Shop app share target.** Handles the “I saw it on Instagram” entry directly.
- **Shopify admin, through Sidekick (next step, not built).** Sidekick is the merchant’s assistant in the Shopify admin. Apps can extend it so it can query their data, but it never talks to shoppers. So the buyer side stays as it is: the merchant’s own text first, then UCP Ask when the store supports it.
  With the right authorization, Forewise would collect the questions buyers keep checking that a listing leaves “not stated”, and the merchant could ask Sidekick: *“What are shoppers trying to confirm that my product pages don’t answer?”*
  For example, several buyers check whether a sweater can go in the dryer, and the page only says “machine wash cold”. The merchant checks the care label, adds drying instructions, and the next buyer’s checklist answers it with evidence. (Idea: Sanshi Zhang.)

## 8. Name
**Forewise**: being wise beforehand, the opposite of hindsight. Line: *Hindsight, before you buy.* Before choosing it, I ran a quick web search for apps with this name and found none. There has been no trademark or domain check.

## Stanley audit fixes (2026-11-15)

An outside audit of the Stanley 1913 tumbler flow found that Forewise had the right evidence but couldn't connect a typed question to it. "Can I return it after opening it?" showed *Not stated* even though the refund policy said items must be "unused, undamaged, and returned in its original packaging", and the store's own UCP assistant answered it correctly.

What changed:

- **Question → intent → evidence.** Typed return questions are read as an intent: an opened item, a return window, or sale items (`lib/rules/intent.mjs`). Each intent is judged against sentences already fetched. Still rules only, with no model writing answers.
- **Three answer states**, shown on every row:
  - *Confirmed by the store*: the store says it directly.
  - *Interpreted from the store's terms*: Forewise's reading, styled and labelled as Forewise's, never as a quote, with the store's words underneath.
  - *Not stated · ask the store*.
- **Merchant FAQ as a source.** It's probed at the usual Shopify paths, with lines kept once and their FAQ section shown. Stanley's FAQ says "a refund minus any shipping fees", so *Free returns* is now "not fully". When the FAQ also says the store "will shoulder the cost of all return shipping fees", both lines are shown and the shopper is told to ask which applies.
- **Universal + category checklist.** Every purchase gets returns, live price, shipping and (for durable goods) warranty. Drinkware gets dishwasher, leaks, cup holder, hot/cold and replacement parts (`lib/rules/drinkware.mjs`). A store-wide FAQ line about other products (food jars, coolers) isn't used. A hedged line ("the bottom of your product will show if it's dishwasher safe") is shown as a pointer, never as a yes.
- **Escalation ladder.** First the evidence. Then *Ask the store's assistant* (UCP Ask). If that can't settle it, *Copy question & open the store's contact page*: the real support page found at the store (Stanley's `/pages/contact/help`), with the question on the clipboard.
- **Source tiers** in every source list, in this order: live checkout → store listing / FAQ / assistant → store policy hosted by Shopify → Shopify's inferred spec → Forewise interpretation, labelled "Not the store's words".
- **Wide screens.** The page is now `min(88vw, 1500px)` and the result panel 480–600 px. Quotes keep a 62ch reading width, and the result starts higher.
- **Mode switch.** Each page prerenders the other, and a cross-document View Transition keeps the brand and switch fixed. Entrance animations don't replay when switching. The merchant copy is no longer furniture-only ("against what matters to them").

Found by the same QA run and fixed:
- A refused checkout (that sweater variant is now sold out) showed as a CA$0.00 price. It now shows as *Sold out in this size and colour*, from the store's UCP checkout.
- Dispatch times ("ship orders within 1–2 business days", "leave our warehouse within 2–3 days") and an appointment call "1–2 days before your delivery" were read as delivery times.
- "Opened items may still be returnable, but a restocking fee may apply" is now "Yes, but a restocking fee may apply", not a plain yes.

Not done: one shared single-page shell for both modes. The prerender plus View Transition removes the reset without rewriting the app.

**Research signal, as it may be stated.** In an early concept test, five frequent online shoppers all said Forewise increased their confidence in deciding whether to buy. That's a small sample and says nothing yet about conversion. The next test is task-based: decision confidence before and after, time to a confident decision, whether people can restate the key trade-off, uncertainty resolved, checkout progression, and return and support-contact intent.

## Merchant insights, toys and beauty (2026-11-15)

- **What shoppers check, for the merchant.** Every shopper check is recorded per product, anonymously, in `data/insights.jsonl`. It keeps the category habits picked, the must-haves (typed or tapped), what came back "not stated", and which questions went on to the store's assistant. It keeps no IP, account or address, only the date. The merchant page shows it as "What shoppers check", and the merchant page's own probe checks aren't counted. On Render's free plan the disk is ephemeral, so the counts reset on each deploy and the panel says since when it counts.
- **Toys and beauty** each got their own checks, because their decisive questions are ones shoppers rarely think to ask:
  - Toys: age range, made as a collectible, batteries for anything that lights up, "cannot stand alone".
  - Beauty: exact shade, vegan or cruelty-free, ingredient list, fragrance for sensitive skin.
  - Both: "can it go back once opened?"
- **No-returns stores.** "All sales are final… we do not accept returns of products" (Kylie Cosmetics) is a high-severity finding, and it keeps the verdict from reading "mostly a fit".
- **Returns pages.** A refund policy that only links to the store's own returns page is followed and quoted as "Store returns page" (Mattel Creations).

**If this became a product** (not built):
- An *"others are asking"* section: the questions this product's shoppers ask most, answered by the merchant itself or by people who bought it (never by other stores), to surface what a shopper wouldn't think to ask.
- The best checklist for any Shopify product link: an analysis API learns from the must-haves shoppers type themselves. Answers still come with their sources.
- Sign-in: province, preferences and personal situation remembered, so the checklist starts filled in.
