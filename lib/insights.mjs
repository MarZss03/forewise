// What shoppers check, per product, for the merchant.
// Each shopper check records the checklist it used and what came back:
// the habits picked, the must-haves typed or tapped, which answers the store
// left "not stated", and which questions went on to the store's assistant.
// Nothing about the person: no IP, no account, no address, only the date.
// Stored as one JSON line per event in data/insights.jsonl. On a host with an
// ephemeral disk (Render's free plan) it resets on each deploy, and the page
// says since when it counts.

import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(fileURLToPath(new URL('..', import.meta.url)), 'data');
const FILE = join(DIR, 'insights.jsonl');
const events = [];
let since = new Date().toISOString();
const ready = (async () => {
  try {
    const text = await readFile(FILE, 'utf8');
    for (const line of text.split('\n')) if (line.trim()) try { events.push(JSON.parse(line)); } catch {}
    if (events.length) since = events[0].at;
  } catch {}
})();

// One key per product page: store host + product handle, whatever link or variant was used.
export function productKey(link) {
  try {
    const u = new URL(link);
    const handle = decodeURIComponent(u.pathname).match(/\/products\/([^/?#]+)/)?.[1];
    return handle ? `${u.host.replace(/^www\./, '')}/${handle.toLowerCase()}` : null;
  } catch {
    return null;
  }
}

const HABITS = {
  laundry: ['wash', 'dry'],
  kitchen: ['stove', 'dishwasher'],
  drinkware: ['dishwasher', 'cupholder'],
  toys: ['forwho'],
  beauty: ['sensitive'],
  furniture: ['floor', 'elevator', 'assemble'],
};
const clean = (s) => String(s).trim().replace(/\s+/g, ' ').slice(0, 60);

async function write(e) {
  await ready;
  events.push(e);
  if (events.length > 20_000) events.splice(0, events.length - 20_000);
  try { await mkdir(DIR, { recursive: true }); await appendFile(FILE, JSON.stringify(e) + '\n'); } catch {}
}

export function recordCheck(report, home, link) {
  const key = productKey(report.product?.variant?.url) || productKey(link);
  if (!key) return;
  const habits = Object.fromEntries((HABITS[report.category] || []).map((k) => [k, home[k] === true ? 'yes' : home[k] === false ? 'no' : String(home[k] ?? '')]));
  return write({
    at: new Date().toISOString().slice(0, 10),
    type: 'check',
    key,
    title: report.product.title,
    category: report.category,
    habits,
    mine: report.findings.filter((f) => f.mine).map((f) => ({ label: clean(f.label), status: f.status, basis: f.basis })),
    notStated: report.findings.filter((f) => f.status === 'unknown' && !f.mine).map((f) => f.topic),
  });
}

export function recordAsk(link, topic) {
  const key = productKey(link);
  if (!key || !topic) return;
  return write({ at: new Date().toISOString().slice(0, 10), type: 'ask', key, topic: clean(topic) });
}

const tally = (list) => Object.entries(list.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count }));

export async function insightsFor(link) {
  await ready;
  const key = productKey(link);
  const mine = events.filter((e) => e.key === key);
  const checks = mine.filter((e) => e.type === 'check');
  const habits = {};
  for (const c of checks) for (const [k, v] of Object.entries(c.habits || {})) if (v) (habits[k] ||= []).push(v);
  // A typed must-have counts once per wording, case-insensitive.
  const musts = checks.flatMap((c) => c.mine.map((m) => m.label.toLowerCase()));
  const unanswered = checks.flatMap((c) => c.mine.filter((m) => m.status === 'unknown').map((m) => m.label.toLowerCase()));
  return {
    key,
    since,
    checks: checks.length,
    withMustHaves: checks.filter((c) => c.mine.length).length,
    habits: Object.fromEntries(Object.entries(habits).map(([k, v]) => [k, tally(v)])),
    mustHaves: tally(musts).slice(0, 8),
    unanswered: tally(unanswered).slice(0, 6),
    notStated: tally(checks.flatMap((c) => c.notStated)).slice(0, 6),
    asked: tally(mine.filter((e) => e.type === 'ask').map((e) => e.topic)).slice(0, 6),
  };
}
