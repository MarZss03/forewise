# Forewise

[![Tests](https://github.com/MarZss03/forewise/actions/workflows/test.yml/badge.svg)](https://github.com/MarZss03/forewise/actions/workflows/test.yml) [![Demo health](https://github.com/MarZss03/forewise/actions/workflows/demo-health.yml/badge.svg)](https://github.com/MarZss03/forewise/actions/workflows/demo-health.yml)

**Hindsight, before you buy.**

**Live:** https://forewise.onrender.com (free plan: the first visit after a quiet spell can take up to a minute to wake).

You found something in a post, a chat or an AI answer, and you like it. Forewise checks it against how *you* live before you pay. It builds a checklist for this kind of product and your own must-haves, then answers each item from the store's own listing, policies, FAQ and live checkout. Every answer shows where it came from, and when the store doesn't say, Forewise says so instead of guessing.

Answers come out three ways:

- **Confirmed for you:** the store's own words or checkout say so.
- **Needs your decision:** a real trade-off (a return fee, a condition), or something only Shopify's inferred product spec says. It's your call, with the reason shown.
- **Not stated:** the store doesn't say. Forewise asks the store's own assistant, then helps you ask the store.

Merchants get the other side: for their own listing, which questions shoppers can't get answered, where their own terms conflict, and (counted anonymously) what shoppers actually check.

Made by **Sanshi Zhang**: concept, product decisions, QA and demo. Built with Claude Code as the engineering pair. It started as my take-home for Shopify's Apprentice Product Manager program and is now a portfolio project.

> Not affiliated with or endorsed by Shopify or any of the stores shown. Store names and policies appear only as live examples of public product pages.

- Product decisions and what was cut: [`docs/product-decisions.md`](docs/product-decisions.md)
- QA on 60 live listings, plus holdout runs: [`docs/qa.md`](docs/qa.md)
- Usability runs with simulated shoppers: [`docs/usability-openuser.md`](docs/usability-openuser.md)

## What it uses

All data is live: no mocks, no stored product data, no LLM writing the answers.

| Shopify Catalog / UCP | Used for |
|---|---|
| Global Catalog MCP, `lookup_catalog` · `search_catalog` | Resolve a pasted link to the exact product **and seller**; find similar items at other shops |
| Seller policy links in the Catalog record, plus the store's FAQ and contact pages | The shipping, return and FAQ text every claim quotes |
| Store UCP endpoint (`/.well-known/ucp`), `create_checkout` | Real price, tax, automatic discounts and exact variant; hand-off to the store's own checkout via `continue_url` |
| UCP Ask, `ask_business` | "Ask the store" when the seller's pages don't say |

## Run it

Node 20 or newer. No dependencies to install.

```bash
npm start
```

Then open http://localhost:5180 and pick one of 15 live products under **Try a real product** (home, kitchen, apparel, drinkware, beauty, toys), or paste any Shopify product link. Deep link: `/?url=<product link>`. The **For merchants** switch at the top shows the merchant view.

```bash
npm test
```

63 regression tests, covering the rules, the intent layer, links to a sold-out size or colour, and cases from real listings that once produced a wrong answer.

```bash
node scripts/qa.mjs 5 "loveseat,bookshelf"
```

Runs the rules over live Catalog results and prints every claim next to its source sentence.

```bash
node scripts/health.mjs
```

Runs all 15 demo products through the live site and flags any that sold out or left Catalog. GitHub Actions runs it every Monday, and runs the tests on every push.

## How it works

```
server.mjs               static files + /api/resolve, /api/check, /api/ask, /api/alternatives, /api/insights
lib/catalog.mjs          Global Catalog over UCP (JSON-RPC)
lib/store.mjs            seller UCP discovery, create_checkout, ask_business
lib/policies.mjs         fetch and sentence-split the seller's policy and FAQ pages, find its contact page (cached)
lib/rules/intent.mjs     turns a typed question ("can I return it once opened?") into what evidence to look for
lib/rules/furniture.mjs  getting it home, fit, returns, assembly, checkout price
lib/rules/laundry.mjs    wash and dry against your routine (clothes, rugs, bedding)
lib/rules/kitchen.mjs    stove type and dishwasher (cookware)
lib/rules/drinkware.mjs  dishwasher, lids, car cup holders
lib/rules/goods.mjs      toys (ages, batteries) and beauty (shade, ingredients, vegan)
lib/rules/custom.mjs     the shopper's own must-haves, answered from the store's words
lib/insights.mjs         anonymous counts of what shoppers check, for the merchant view
lib/forewise.mjs         orchestration and ranking
public/                  the shopper and merchant views (vanilla JS)
```

The contract every rule follows is **no sentence, no claim**: each finding carries the exact sentence (or checkout data) it rests on, labelled by source: the store's policy, FAQ or assistant, the live checkout, Shopify's inferred spec, or a Forewise interpretation.

The UCP agent profiles default to Shopify's published example profiles, which are meant for testing. To use your own, set `UCP_AGENT_PROFILE` and `UCP_ASK_PROFILE`.

## Honest limits

- Rules read English policy text. QA measured an 18% wrong-claim rate before fixes and 3% on a fresh holdout set after (see `docs/qa.md`).
- Forewise can only be as complete as the store's own information: when a store never states drying, shipping times or a warranty, "Not stated" is the honest answer.
- Star ratings come from Catalog when a product has them. There is no review text: Catalog doesn't provide it, and Forewise won't invent it.
- The usability evidence is small: three simulated-shopper runs and five people who tried it. All five said it made them more confident deciding; that's an early signal, not proof.
- Checkout sessions are created without personal data. Delivery fees appear on the merchant's checkout.

## License

MIT. See [LICENSE](LICENSE).
