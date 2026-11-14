// The seller's own UCP endpoint: checkout sessions and UCP Ask.
// Discovery follows the spec: read https://{shop}/.well-known/ucp and take
// the MCP endpoint of the dev.ucp.shopping service.
// Docs: https://ucp.dev/2026-08-25/specification/overview/ · https://shopify.dev/docs/agents/ask

const CHECKOUT_PROFILE =
  process.env.UCP_AGENT_PROFILE ||
  'https://shopify.dev/ucp/agent-profiles/examples/2026-08-25/valid-with-capabilities.json';
// Ask needs a profile that declares dev.ucp.common.ask. Shopify publishes one for testing.
const ASK_PROFILE = process.env.UCP_ASK_PROFILE || 'https://shopify.dev/ucp/agent-profiles/examples/draft/ask.json';

const discovery = new Map();

export async function discover(shopUrl) {
  const origin = new URL(shopUrl).origin;
  if (!discovery.has(origin)) {
    discovery.set(
      origin,
      (async () => {
        const res = await fetch(`${origin}/.well-known/ucp`, { signal: AbortSignal.timeout(12_000) });
        if (!res.ok) throw new Error(`No UCP profile at ${origin} (HTTP ${res.status})`);
        const { ucp } = await res.json();
        const svc = (ucp.services?.['dev.ucp.shopping'] || []).find((s) => s.transport === 'mcp');
        return {
          origin,
          version: ucp.version,
          endpoint: svc?.endpoint || `${origin}/api/ucp/mcp`,
          capabilities: Object.keys(ucp.capabilities || {}),
        };
      })().catch((e) => {
        discovery.delete(origin);
        throw e;
      }),
    );
  }
  return discovery.get(origin);
}

let rpcId = 0;
async function call(endpoint, profile, name, args) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: ++rpcId,
      method: 'tools/call',
      params: { name, arguments: { meta: { 'ucp-agent': { profile } }, ...args } },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  const json = await res.json().catch(() => ({}));
  if (json.error) throw new Error(`${name}: ${json.error.data || json.error.message}`);
  const out = json.result?.structuredContent;
  if (!out) throw new Error(`${name}: HTTP ${res.status}, no structured content`);
  return out;
}

// A checkout session with no buyer details. The store prices it (subtotal,
// automatic discounts, tax) and, because we never collect personal data,
// returns requires_escalation + continue_url: the buyer finishes on the
// merchant's own checkout. That hand-off is the UCP design, not a workaround.
export async function createCheckout(shopUrl, variantId, context) {
  const store = await discover(shopUrl);
  const session = await call(store.endpoint, CHECKOUT_PROFILE, 'create_checkout', {
    checkout: { line_items: [{ item: { id: variantId }, quantity: 1 }], context },
  });
  return { store, session };
}

export async function askBusiness(shopUrl, query, ids = [], context) {
  const store = await discover(shopUrl);
  if (!store.capabilities.includes('dev.ucp.common.ask')) {
    return { supported: false, store };
  }
  const out = await call(store.endpoint, ASK_PROFILE, 'ask_business', { ask: { query, ids, context } });
  return { supported: true, store, answer: out.answer?.plain || out.answer?.markdown || '' };
}
