// Shopify Global Catalog, spoken over UCP (MCP binding, JSON-RPC 2.0).
// Docs: https://shopify.dev/docs/agents/catalog/global-catalog
//
// Every call carries a UCP agent profile URL. Locally we use Shopify's
// published example profile; when deployed, UCP_AGENT_PROFILE points at
// the profile this app serves itself (/.well-known/ucp).

const ENDPOINT = process.env.CATALOG_ENDPOINT || 'https://catalog.shopify.com/api/ucp/mcp';
const EXAMPLE_PROFILE =
  'https://shopify.dev/ucp/agent-profiles/examples/2026-08-25/valid-with-capabilities.json';

export const agentProfile = () => process.env.UCP_AGENT_PROFILE || EXAMPLE_PROFILE;

let rpcId = 0;

async function callTool(name, catalog) {
  const body = {
    jsonrpc: '2.0',
    id: ++rpcId,
    method: 'tools/call',
    params: { name, arguments: { meta: { 'ucp-agent': { profile: agentProfile() } }, catalog } },
  };
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`Catalog ${name} failed: HTTP ${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(`Catalog ${name} error: ${json.error.message || JSON.stringify(json.error)}`);
  const out = json.result?.structuredContent;
  if (!out) throw new Error(`Catalog ${name} returned no structured content`);
  return out;
}

const CA_CONTEXT = { address_country: 'CA', currency: 'CAD', language: 'en' };

export async function searchCatalog({ query, like, filters = {}, limit = 10, context = CA_CONTEXT }) {
  const catalog = { context, filters: { available: true, ...filters }, pagination: { limit } };
  if (query) catalog.query = query;
  if (like) catalog.like = like;
  return callTool('search_catalog', catalog);
}

// ids may be product GIDs, variant GIDs, or plain product page URLs.
export async function lookupCatalog(ids, context = CA_CONTEXT) {
  return callTool('lookup_catalog', { ids, context });
}

export async function getProduct(id, context = CA_CONTEXT) {
  return callTool('get_product', { id, context });
}
