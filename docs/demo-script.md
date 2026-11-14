# 3-minute demo script

Target 2:50. Screen shows the prototype the whole time.

**Before recording:** run both examples once so they're cached (the first check takes about 2 seconds). Clear the remembered answers (`localStorage.clear()` in the console), so the three taps appear on camera.

---

### 0:00 – 0:35 · The problem
*Screen: Forewise start screen.*

> “Finding a sofa today takes ten seconds. You see it on Instagram, or an AI recommends it. What's hard, especially the first time you furnish a place, is knowing whether it works for *your* home. That answer is in the seller's fine print, and most people read it after they've paid.
>
> I picked one real sofa from a real Shopify store. Its terms say stairs cost extra, fitting it through your door is your problem, and sale items can't be returned. For a renter on a third-floor walk-up, any one of those is a few hundred dollars. For the merchant, it's a return or a chargeback. The store's own policy says it words things carefully ‘to reduce disputes and chargebacks.’”

### 0:35 – 2:05 · The solution
*Tap “a sofa from Instagram”.*

> “Forewise starts where discovery ends: with a link. Shopify Catalog's `lookup_catalog` resolves the exact product **and the exact seller**. That matters, because Catalog groups the same product across many stores.”

*Three taps: Vancouver · 3rd · No elevator · Rather not.*

> “Three taps about my place, no tape measure, and it remembers them.”

*Result appears.*

> “It doesn't give me a score or ten warnings. It gives me one thing to know. Forewise opened a real **UCP checkout session** with this store. Checkout automatically applies a ‘Black Friday20’ discount, and the store's refund policy says discounted items can't be returned. Here are both sources.” *(tap Source)*
>
> “I can ask the store directly. That's UCP's `ask_business`.” *(tap Ask)* “The store's own assistant can't confirm it either, so I know to ask a person before I pay.”
>
> “Two more things, ranked for me: two flights of stairs add $100, under the Greater Vancouver clause. And the seller makes fit my responsibility, but the listing has no dimensions.”
>
> “And I decide. If I'm fine with something, it's fine for this purchase only.” *(tap “I'm fine with this”)*
>
> “Continue goes to the merchant's own checkout through the same UCP session. The merchant stays merchant of record, and the buyer arrives knowing what they signed up for.”

*Quick cut: the sweater link, already answered.*

> “Same engine, different routine: I tumble dry, this sweater dries flat. Catalog didn't have my exact size. The store's UCP checkout confirmed Medium.”

### 2:05 – 2:50 · Reflection
*Screen: open “How this was checked”, then docs/qa.md table.*

> “The weakest part is reading policies with rules. I tested it on 60 live listings: 18% of claims were wrong on the first pass, and 3% on a fresh holdout set after fixes. Each error is now a regression test. When it's unsure, it says ‘not stated’. That's honest, but it's also the most common answer.
>
> With more time and tokens, I'd do three things. First, replace the rules with an extraction model that can only answer with a quote, measured on this same harness. Second, let merchants ask Sidekick which questions their product pages leave unanswered. If shoppers keep asking whether a sweater can go in the dryer, that tells the merchant exactly what to clarify. Third, ship it where discovery happens: as a UCP tool an AI shopping agent can call, and as a share target from Instagram. Then measure the real outcome, which is fewer returns and faster, more accurate decisions.”
