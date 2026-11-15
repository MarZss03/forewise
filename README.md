# Forewise

**Hindsight, before you buy.**

**Live:** https://forewise.onrender.com (free plan: the first visit after a quiet spell takes up to a minute to wake).

Forewise checks any product against how you live (your space, your habits, your must-haves) before you pay. It doesn't generate answers with AI: every answer comes from the store's own listing, policies and checkout, and you can trace each one to its source. It starts where discovery ends: you already found the sofa on Instagram or in an AI chat, and you already like it. Forewise reads that seller's real delivery and return terms and prices the item in a live checkout. Then it tells you the one thing worth knowing for *your* place: a third-floor walk-up, no elevator, no DIY assembly.

Made by **Sanshi Zhang** for the Shopify APM take-home (concept, product decisions, QA judgement and demo). Built with Claude Code as the engineering pair.

- Product decisions and what was cut: [`docs/product-decisions.md`](docs/product-decisions.md)
- QA on 60 live listings plus a human walkthrough: [`docs/qa.md`](docs/qa.md)
- 3-minute demo script: [`docs/demo-script.md`](docs/demo-script.md)

## What it uses

All data is live: no mocks, no stored product data, no LLM at runtime.

| Shopify / UCP | Used for |
|---|---|
| Global Catalog MCP, `lookup_catalog` · `search_catalog` | Resolve a pasted link to the exact product **and seller**; find similar items at other shops |
| Seller policy links in the Catalog record | The shipping and refund text that every claim quotes |
| Store UCP endpoint (`/.well-known/ucp`), `create_checkout` | Real price, tax, automatic discounts and exact variant; hand-off via `continue_url` |
| UCP Ask, `ask_business` | “Ask the store” when the seller's pages don't say |

## Run it

Node 20 or newer. No dependencies to install.

```bash
npm start
```

Then open http://localhost:5180 and pick a product from **Try a real product**: a sofa, a dresser, a washable rug, a cookware set and a sweater, all live from five different Shopify stores. Deep link: `/?url=<product link>`. Merchants have their own page at `/merchant.html`: what a listing leaves unanswered, and where the store's own terms conflict.

```bash
npm test
```

The test runs 18 regression cases, each taken from a real listing that once produced a wrong claim.

```bash
node scripts/qa.mjs 5 "loveseat,bookshelf"
```

The QA script runs the rules over live Catalog results and prints every claim next to its source sentence.

## How it works

```
server.mjs              static files + /api/resolve, /api/check, /api/ask, /api/alternatives
lib/catalog.mjs         Global Catalog over UCP (JSON-RPC)
lib/store.mjs           seller UCP discovery, create_checkout, ask_business
lib/policies.mjs        fetch + sentence-split the seller's policy pages (cached)
lib/rules/furniture.mjs getting it home · fit · returns · assembly · checkout price
lib/rules/laundry.mjs   wash and dry against your routine (clothes, rugs, bedding)
lib/rules/kitchen.mjs   stove type and dishwasher (cookware)
lib/rules/custom.mjs    the buyer's own must-haves, answered from the store's words
lib/forewise.mjs        orchestration and ranking: one lead, the rest folded
public/                 the sheet UI (vanilla JS, Polaris-inspired)
```

The contract every rule follows is **no sentence, no claim**. A finding is *works for you*, *heads-up* or *not stated*, and it carries the exact sentence (or checkout data) it rests on.

The UCP agent profiles default to Shopify's published example profiles, which are meant for testing. To use your own, set `UCP_AGENT_PROFILE` and `UCP_ASK_PROFILE`.

## Honest limits

- Rules read English policy text. QA measured an 18% wrong-claim rate before fixes and 3% on a fresh holdout set after (see `docs/qa.md`).
- Many listings don't state dimensions, and most don't say whether delivery goes upstairs, so “Not stated” is the most common answer.
- Star ratings come from Catalog when a product has them (for example ★ 4.9 from 10). There is no review text: Catalog doesn't provide it, and Forewise won't invent it.
- Product types it doesn't recognise get only the checks that apply to everything: returns and the checkout price.
- Checkout sessions are created without personal data. Delivery fees appear on the merchant's checkout.
