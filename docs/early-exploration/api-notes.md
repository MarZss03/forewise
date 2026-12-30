> **History:** written for an earlier version of Forewise (November 2026) and kept as a record. It may not match the current app; see the README.

# Shopify Catalog + UCP: verified notes (2026-11-13)

## Which surface to use
- **Global Catalog MCP** (current, searches every Shopify merchant): `POST https://catalog.shopify.com/api/ucp/mcp` (JSON-RPC 2.0, `tools/call`)
  - Auth: Dev Dashboard client_id/secret -> `POST https://api.shopify.com/auth/access_token` (`grant_type: client_credentials`) -> Bearer token, valid for 60 min
  - Every call must include `meta["ucp-agent"].profile` (an agent profile URL)
  - Tools: `search_catalog`, `lookup_catalog`, `get_product`
- **Shop MCP** `https://shop.app/mcp`: no key needed, only a `search` tool (max 30 results, no variants or checkout_url). Use it as a fallback.
- The REST Catalog API (`/global/v2/search`) is **deprecated**. Do not use it.

## search_catalog filters worth using for this scenario
| Filter | Use |
|---|---|
| `like` (image / item) | Search by photo or a reference product to find similar items (style consistency) |
| `filters.ships_to {country, region, postal_code}` | Only show items that can be delivered to the new address |
| `filters.ships_from [{country:"CA"}]` | Ship domestically, no duties |
| `filters.condition ["secondhand"]` | Second-hand items |
| `filters.price {min,max}` (minor units) / `price_tier` | Budget |
| `filters.rating {variant:{min, min_count}}` | Confidence threshold |
| `filters.media [{type:"model_3d"}]` | Only items with a 3D model (AR placement) |
| `filters.categories` | Shopify taxonomy |
| `filters.attributes` | Only supports Color / Size / Target gender |

## Response fields worth using
- `variants[].checkout_url` (cart link straight to the merchant), `eligible.native_checkout`
- `variants[].availability.status / running_low`
- `variants[].seller.links[type=refund_policy]`: a link to the return policy (a link only, not structured)
- `rating {value, count}`, `price_range`, `list_price`
- `metadata.tech_specs / top_features` are **AI-inferred**, so accuracy is not guaranteed
- **No structured dimensions or weight fields** (this is a real risk)

## UCP Checkout (`dev.ucp.shopping.checkout`)
- create (line_items) -> update (full replacement) -> complete (payment)
- status: `incomplete` / `requires_escalation` (needs `continue_url` to hand the buyer to the merchant) / `ready_for_complete` / `complete_in_progress` / `completed` / `canceled`
- messages: `out_of_stock`, `address_undeliverable`, `field_required`... severity: `recoverable` / `requires_buyer_input` / `requires_buyer_review`
- The merchant stays Merchant of Record
- Fulfillment (delivery estimates) is an extension: https://ucp.dev/draft/specification/extensions/fulfillment/ (not read yet)

## Not read yet (read before building)
- https://shopify.dev/docs/agents/catalog/global-catalog-extension
- https://shopify.dev/docs/agents/get-started/profile
- https://ucp.dev/draft/specification/shopping/checkout/rest/
- https://ucp.dev/draft/specification/extensions/fulfillment/
