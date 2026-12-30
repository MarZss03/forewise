// Forewise front end. Plain modules, no framework.
// Design rule: lead with one thing, show at most two more, fold the rest.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const PREFIX = { CAD: 'CA$', USD: 'US$', EUR: '€', GBP: '£' };
const money = (m, c = 'CAD') => (m < 0 ? '−' : '') + (PREFIX[c] || c + ' ') + (Math.abs(m) / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const imgUrl = (u, w) => u + (u.includes('?') ? '&' : '?') + 'width=' + w;
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');

const CITIES = [['Vancouver', 'BC'], ['Toronto', 'ON'], ['Montréal', 'QC'], ['Calgary', 'AB'], ['Ottawa', 'ON'], ['Edmonton', 'AB'], ['Winnipeg', 'MB'], ['Halifax', 'NS']];
const VISIBLE_ROWS = 2;

const STORE_KEY = 'forewise.home.v1';
const loadHome = () => { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; } };
const saveHome = (h) => { try { localStorage.setItem(STORE_KEY, JSON.stringify(h)); } catch {} };

const state = { url: '', from: '', found: null, report: null, home: loadHome(), accepted: new Set(), open: new Set(), showAll: false, answers: {} };

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
// Step changes morph the sheet (View Transitions); without support they just swap.
function transition(fn) {
  if (!document.startViewTransition || reduceMotion.matches) return fn();
  const vt = document.startViewTransition(fn);
  // A newer step can interrupt this one; that's expected, not an error.
  for (const p of [vt.ready, vt.finished, vt.updateCallbackDone]) p.catch(() => {});
}

function show(id) {
  document.body.dataset.view = id;
  const swap = () => { for (const s of ['start', 'home', 'reading', 'result']) $('#' + s).hidden = s !== id; };
  const current = ['start', 'home', 'reading', 'result'].find((s) => !$('#' + s).hidden);
  current === id ? swap() : transition(swap);
}

// Drawn icons, one stroke weight.
const SVG = {
  ok: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4 6.6 11.3 12.5 4.8"/></svg>',
  watch: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.6v5.2"/><path d="M8 11.9v.2"/></svg>',
  unknown: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 6.1a2 2 0 1 1 2.7 1.9c-.5.2-.7.6-.7 1.1v.4"/><path d="M8 12v.1"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3.5 4.5 4.5L6 12.5"/></svg>',
  small: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m4.5 2.5 3.5 3.5-3.5 3.5"/></svg>',
};
const icon = (st, extra = '') => `<span class="ic ${st} ${extra}" aria-hidden="true">${SVG[st === 'accepted' ? 'ok' : st]}</span>`;

function homeQuery() {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(state.home)) {
    if (v == null || k === 'custom' || k === 'seenChecklist') continue;
    q.set(k, v === true ? '1' : v === false ? '0' : v);
  }
  if (!state.skipMine) for (const c of state.home.custom || []) q.append('c', c);
  return q.toString();
}

async function api(path, opts) {
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

// ---------- start ----------
$('#linkForm').addEventListener('submit', (e) => { e.preventDefault(); start($('#link').value.trim(), ''); });
$('#backStart').addEventListener('click', () => { history.replaceState(null, '', '/'); show('start'); $('#link').focus({ preventScroll: true }); });

// "Try a real product" menu: click or keyboard, closes on outside click / Escape.
const tryBtn = $('#tryBtn');
const tryMenu = $('#tryMenu');
const setMenu = (open) => {
  tryBtn.setAttribute('aria-expanded', open);
  tryMenu.classList.toggle('open', open);
  if (open) tryMenu.querySelector('button').focus({ preventScroll: true });
};
tryBtn.addEventListener('click', () => setMenu(tryBtn.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', (e) => { if (!e.target.closest('.try')) setMenu(false); });
tryMenu.addEventListener('keydown', (e) => {
  const items = [...tryMenu.querySelectorAll('button')];
  const i = items.indexOf(document.activeElement);
  if (e.key === 'Escape') { setMenu(false); tryBtn.focus(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
});
for (const b of tryMenu.querySelectorAll('[data-url]')) {
  b.addEventListener('click', () => { setMenu(false); $('#link').value = b.dataset.url; start(b.dataset.url, b.dataset.from); });
}

async function start(url, from) {
  const err = $('#linkError');
  err.hidden = true;
  if (!/^https?:\/\//.test(url)) { err.textContent = 'Paste the product page link, starting with https://'; err.hidden = false; return; }
  Object.assign(state, { url, from, accepted: new Set(), open: new Set(), showAll: false, answers: {}, skipMine: false, mineOpen: false });
  const btn = $('#linkForm button');
  btn.disabled = true;
  try {
    state.found = await api('/api/resolve?' + new URLSearchParams({ url }));
    history.replaceState(null, '', '?' + new URLSearchParams(from ? { url, from } : { url }));
    askHome();
  } catch (e) {
    err.textContent = e.message;
    err.hidden = false;
    show('start');
  } finally {
    btn.disabled = false;
  }
}

// Whether we already know this buyer's answers for this kind of product.
// The checklist always opens (pre-filled) so must-haves can be edited on any product.
const knowsHome = (cat) => {
  const h = state.home;
  if (!h.seenChecklist) return false;
  if (cat === 'laundry') return !!(h.wash && h.dry);
  if (cat === 'kitchen') return !!(h.stove && h.dishwasher);
  if (cat === 'drinkware') return !!(h.dishwasher && h.cupholder);
  if (cat === 'toys') return !!h.forwho;
  if (cat === 'beauty') return !!h.sensitive;
  if (cat === 'furniture') return !!(h.city && h.floor && h.assemble);
  return !!h.seenChecklist;
};

const STAR = '<svg class="star" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.2l1.45 3 3.3.42-2.42 2.27.62 3.27L6 8.58 3.05 10.16l.62-3.27L1.25 4.62l3.3-.42z"/></svg>';

function itemRow(p) {
  const v = p.variant;
  const meta = [v.confirmed && v.title, money(v.price.amount, v.price.currency), p.seller.name].filter(Boolean).map(esc).join(' · ');
  // Catalog gives a star rating for some products; it never gives review text, so we don't invent any.
  const r = p.rating && p.rating.count ? `<span class="rating" title="Rating from Shopify Catalog">${STAR}${p.rating.value.toFixed(1)} <span>(${p.rating.count.toLocaleString('en-CA')})</span></span>` : '';
  return `${p.image ? `<img src="${esc(imgUrl(p.image, 160))}" alt="" width="52" height="52" />` : '<div class="ph"></div>'}
    <div><div class="t">${esc(p.title)}</div><div class="m">${meta}${r ? ' · ' + r : ''}</div></div>`;
}

// ---------- your place: a few taps, asked once ----------
const chips = (name, label, options, value) => `
  <fieldset class="q"><legend>${label}</legend><div class="chips">
    ${options.map(([v, l]) => `<label><input type="radio" name="${name}" value="${esc(v)}" ${String(value) === String(v) ? 'checked' : ''} required /><span>${l}</span></label>`).join('')}
  </div></fieldset>`;

// Must-haves the buyer can add in one tap; anything else they can type.
const SUGGEST = {
  furniture: ['Pet-friendly', 'Free returns', 'Arrives within 2 weeks', 'Comes with a warranty', 'Made in Canada'],
  laundry: ['Free returns', 'Returnable once worn', 'Made in Canada'],
  kitchen: ['Free returns', 'Returnable once opened', 'Made in Canada'],
  drinkware: ['Free returns', 'Returnable once opened', 'Made in Canada'],
  toys: ['Free returns', 'Arrives within 2 weeks', 'Made in Canada'],
  beauty: ['Free returns', 'Fragrance-free', 'Cruelty-free'],
  general: ['Free returns', 'Returnable once opened', 'Arrives within 2 weeks'],
};
const MAX_MINE = 6;

function mineHtml(category) {
  const mine = state.home.custom || [];
  const ideas = (SUGGEST[category] || SUGGEST.general).filter((s) => !mine.some((m) => m.toLowerCase() === s.toLowerCase()));
  // Optional by design: closed until asked for, unless the buyer already has must-haves.
  if (!mine.length && !state.mineOpen) {
    return `<button type="button" class="pill idea addmine" id="mineOpen"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2.5v7M2.5 6h7"/></svg>Add must-haves <span class="opt">optional</span></button>`;
  }
  return `
    <fieldset class="q mine">
      <legend>Your must-haves <span class="count">${mine.length}/${MAX_MINE}</span></legend>
      <div class="pills" id="minePills">
        ${mine.map((m) => `<span class="pill on">${esc(m)}<button type="button" data-remove="${esc(m)}" aria-label="Remove ${esc(m)}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3.5 3.5 5 5m0-5-5 5"/></svg></button></span>`).join('')}
        ${mine.length < MAX_MINE ? ideas.map((s) => `<button type="button" class="pill idea" data-add="${esc(s)}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2.5v7M2.5 6h7"/></svg>${esc(s)}</button>`).join('') : ''}
      </div>
      ${mine.length < MAX_MINE ? `<div class="addown"><input id="mineInput" type="text" maxlength="60" placeholder="Add your own, e.g. solid wood" aria-label="Add your own must-have" /><button type="button" class="btn secondary" id="mineAdd">Add</button></div>` : ''}
    </fieldset>`;
}

function askHome() {
  const { category, product } = state.found;
  const h = state.home;
  $('#item1').innerHTML = itemRow(product);
  $('#homeTitle').textContent = 'Your checklist';
  const form = $('#homeForm');
  let place = '';
  if (category === 'laundry') {
    place =
      chips('wash', 'You wash', [['cold', 'Cold'], ['warm', 'Warm']], h.wash) +
      chips('dry', 'You dry', [['tumble_low', 'Dryer, low'], ['hang', 'Hang or flat']], h.dry);
  } else if (category === 'kitchen') {
    place =
      chips('stove', 'Stove', [['induction', 'Induction'], ['gas', 'Gas'], ['electric', 'Electric or glass']], h.stove) +
      chips('dishwasher', 'Dishwasher', [['yes', 'Yes'], ['no', 'No']], h.dishwasher);
  } else if (category === 'drinkware') {
    place =
      chips('dishwasher', 'You’d put it in a dishwasher', [['yes', 'Yes'], ['no', 'No']], h.dishwasher) +
      chips('cupholder', 'It goes in a car cup holder', [['yes', 'Yes'], ['no', 'No']], h.cupholder);
  } else if (category === 'toys') {
    place = chips('forwho', 'It’s for', [['child', 'A child'], ['collector', 'A collector']], h.forwho);
  } else if (category === 'beauty') {
    place = chips('sensitive', 'Sensitive skin or allergies', [['yes', 'Yes'], ['no', 'No']], h.sensitive);
  } else if (category === 'furniture') {
    place = `
      <fieldset class="q"><legend>City</legend>
        <select name="city">${CITIES.map(([c]) => `<option ${c === (h.city || 'Vancouver') ? 'selected' : ''}>${c}</option>`).join('')}</select>
      </fieldset>
      ${chips('floor', 'Floor', [[1, 'Ground'], [2, '2nd'], [3, '3rd'], [4, '4th+']], h.floor)}
      <div id="elev">${chips('elevator', 'Elevator', [['0', 'No'], ['1', 'Yes']], h.elevator === undefined ? '' : h.elevator ? '1' : '0')}</div>
      ${chips('assemble', 'Assemble it yourself?', [['yes', 'Sure'], ['no', 'Rather not']], h.assemble)}`;
  }
  form.innerHTML = `${place}<div id="mineWrap">${mineHtml(category)}</div>
    <button class="btn primary block" type="submit">${knowsHome(category) ? 'Check with my checklist' : 'Check'}</button>
    <button type="button" class="btn secondary block skipbtn" id="mineSkip" ${(h.custom || []).length ? '' : 'hidden'}>Continue without must-haves →</button>
    <p class="note-sm">Saved on this device.</p>`;

  const sync = () => {
    if (!form.floor) return;
    const ground = form.floor.value === '1';
    $('#elev').hidden = ground;
    for (const i of $('#elev').querySelectorAll('input')) i.required = !ground;
  };
  form.onchange = sync;
  sync();

  // Must-haves: add from ideas, add your own, remove. Re-render only that block.
  const redraw = () => {
    $('#mineWrap').innerHTML = mineHtml(category);
    $('#mineSkip').hidden = !(state.home.custom || []).length;
  };
  const add = (text) => {
    const t = text.trim().replace(/\s+/g, ' ');
    const mine = state.home.custom || [];
    if (!t || mine.length >= MAX_MINE || mine.some((m) => m.toLowerCase() === t.toLowerCase())) return;
    state.home.custom = [...mine, t];
    redraw();
    $('#mineInput')?.focus();
  };
  form.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.add) add(b.dataset.add);
    if (b.dataset.remove) { state.home.custom = (state.home.custom || []).filter((m) => m !== b.dataset.remove); redraw(); }
    if (b.id === 'mineAdd') add($('#mineInput').value);
    if (b.id === 'mineOpen') { state.mineOpen = true; redraw(); $('#mineInput')?.focus(); }
    // Skip: check without must-haves this time; the saved list stays for next time.
    if (b.id === 'mineSkip') { state.skipNext = true; form.requestSubmit(); }
  };
  form.onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.id === 'mineInput') { e.preventDefault(); add(e.target.value); }
  };

  form.onsubmit = (e) => {
    e.preventDefault();
    // Skip applies to this one check only.
    state.skipMine = !!state.skipNext;
    state.skipNext = false;
    const pending = $('#mineInput')?.value;
    if (pending) add(pending);
    const d = Object.fromEntries(new FormData(form));
    if (category === 'laundry') Object.assign(state.home, { wash: d.wash, dry: d.dry });
    else if (category === 'kitchen') Object.assign(state.home, { stove: d.stove, dishwasher: d.dishwasher });
    else if (category === 'drinkware') Object.assign(state.home, { dishwasher: d.dishwasher, cupholder: d.cupholder });
    else if (category === 'toys') Object.assign(state.home, { forwho: d.forwho });
    else if (category === 'beauty') Object.assign(state.home, { sensitive: d.sensitive });
    else if (category === 'furniture') Object.assign(state.home, { city: d.city, region: CITIES.find(([c]) => c === d.city)?.[1] || 'BC', floor: Number(d.floor), elevator: d.floor !== '1' && d.elevator === '1', assemble: d.assemble });
    state.home.seenChecklist = true;
    saveHome(state.home);
    runCheck();
  };
  show('home');
}

// ---------- reading ----------
async function runCheck() {
  const { category, product } = state.found;
  const seller = product.seller.name;
  $('#item2').innerHTML = itemRow(product);
  const middle = { laundry: 'Reading the care label…', kitchen: 'Reading what it works with…', furniture: `Reading ${seller}’s delivery terms…`, drinkware: `Reading the listing and ${seller}’s FAQ…`, toys: `Reading the box details and ${seller}’s return terms…`, beauty: `Reading the shade, ingredients and ${seller}’s return terms…`, general: `Reading ${seller}’s return terms…` }[category];
  const lines = ['Finding it in Shopify Catalog…', middle, `Pricing it at ${seller}’s checkout…`];
  const reading = $('#reading');
  const status = $('#statusText');
  let i = 0;
  status.textContent = lines[0];
  reading.dataset.step = 0;
  const tick = setInterval(() => {
    if (i >= lines.length - 1) return;
    i++;
    reading.dataset.step = i;
    status.style.opacity = 0;
    setTimeout(() => { status.textContent = lines[i]; status.style.opacity = 1; }, 160);
  }, 850);
  show('reading');
  document.body.classList.add('working');
  try {
    state.report = await api('/api/check?' + new URLSearchParams({ url: state.url }) + '&' + homeQuery());
    reading.dataset.step = lines.length;
    await new Promise((r) => setTimeout(r, reduceMotion.matches ? 0 : 280));
    render({ enter: true });
  } catch (e) {
    $('#result').innerHTML = `<p class="error">${esc(e.message)}</p><div class="acts"><button class="btn secondary" id="again">Try again</button></div>`;
    $('#again').onclick = runCheck;
    show('result');
  } finally {
    clearInterval(tick);
    document.body.classList.remove('working');
  }
}

// ---------- result ----------
function contextLine() {
  const h = state.home;
  const cat = state.report.category;
  if (cat === 'laundry') return `For your laundry: ${h.wash} wash, ${h.dry === 'tumble_low' ? 'dryer on low' : 'hang or lay flat'}.`;
  if (cat === 'kitchen') return `For your ${h.stove} stove${h.dishwasher === 'yes' ? ' and dishwasher' : ', no dishwasher'}.`;
  if (cat === 'drinkware') return `${h.dishwasher === 'yes' ? 'Dishwasher' : 'Hand-washing'}${h.cupholder === 'yes' ? ', car cup holder' : ''}.`;
  if (cat === 'toys') return h.forwho === 'collector' ? 'For a collector.' : 'For a child.';
  if (cat === 'beauty') return h.sensitive === 'yes' ? 'Sensitive skin or allergies.' : '';
  if (cat === 'general') return '';
  const where = h.floor === 1 ? 'ground-floor place' : `${ordinal(h.floor)}-floor ${h.elevator ? 'place with an elevator' : 'walk-up'}`;
  return `For your ${where} in ${h.city}.`;
}

// How much each kind of source can be trusted, most first.
const TIER = { ucp_checkout: [1, 'Live checkout'], ucp_ask: [2, 'Store assistant'], catalog: [2, 'Store listing'], merchant_faq: [2, 'Store FAQ'], merchant_page: [2, 'Store returns page'], seller_policy: [3, 'Store policy, hosted by Shopify'], catalog_inferred: [4, 'Shopify’s inferred spec'] };
const tierOf = (e) => TIER[e.source.kind] || [5, 'Source'];
function sources(f) {
  if (!f.evidence?.length) return '';
  const list = [...f.evidence].sort((a, b) => tierOf(a)[0] - tierOf(b)[0]);
  const interp = f.basis === 'interpreted' ? `<li class="interp-src"><span class="tier">Forewise interpretation</span><span class="from">Read from the lines above. Not the store’s words.</span></li>` : '';
  return `<details class="src"><summary>${SVG.small}${f.evidence.length > 1 ? `All sources (${f.evidence.length})` : 'Open the source'}</summary><ul>${list
    .map((e) => `<li>${e.data ? `<div class="data">${esc(e.quote)}</div>` : `<q>${esc(e.quote)}</q>`}<span class="from"><span class="tier">${esc(tierOf(e)[1])}</span>${e.section ? `, under “${esc(e.section)}”` : ''}${e.source.url ? ` · <a href="${esc(e.source.url)}" target="_blank" rel="noopener">open</a>` : ''}</span></li>`)
    .join('')}${interp}</ul></details>`;
}

const SAID_BY = { seller_policy: 'Store policy', merchant_faq: 'Store FAQ', merchant_page: 'Store returns page', catalog: 'Store’s listing', catalog_inferred: 'Shopify’s inferred spec', ucp_checkout: 'Store checkout', ucp_ask: 'Store assistant' };
// The first thing the store actually wrote, shown where the claim is, not behind a toggle.
function saidHtml(f) {
  const e = f.evidence?.find((x) => !x.data) || f.evidence?.[0];
  if (!e) return '';
  const text = e.quote.length > 170 ? e.quote.slice(0, 167).replace(/\s+\S*$/, '') + '…' : e.quote;
  return `<p class="said"><span class="by">${esc(SAID_BY[e.source.kind] || 'Store')}</span>${e.data ? esc(text) : `<q>${esc(text)}</q>`}</p>`;
}

// How the answer was reached. An interpretation is labelled as Forewise's, never styled as a quote.
const BASIS = {
  store: ['b-store', 'Confirmed by the store'],
  interpreted: ['b-interp', 'Interpreted from the store’s terms'],
  inferred: ['b-inferred', 'Only Shopify’s inferred spec'],
  missing: ['b-missing', 'Not stated · ask the store'],
};
function basisHtml(f) {
  const b = BASIS[f.basis];
  return b ? `<p class="basis ${b[0]}">${b[1]}</p>` : '';
}
function detailHtml(f) {
  if (!f.detail) return '';
  return f.basis === 'interpreted' ? `<p class="d interp"><span class="by">Forewise’s reading</span>${esc(f.detail)}</p>` : `<p class="d">${esc(f.detail)}</p>`;
}

function breakdown(f, currency) {
  if (!f.breakdown?.length) return '';
  return `<table class="bd"><tbody>${f.breakdown.map((b) => `<tr><td>${esc(b.label)}</td><td>${b.amount === null ? '<span class="na">you pay</span>' : money(b.amount, currency)}</td></tr>`).join('')}</tbody></table>`;
}

function answerBox(f) {
  const a = state.answers[f.id];
  if (!a) return '';
  const seller = state.report.product.seller;
  if (a.error) return `<div class="answer"><p class="error">${esc(a.error)}</p>${contactHtml(f)}</div>`;
  if (!a.supported) return `<div class="answer"><p>${esc(seller.name)} doesn’t answer questions this way yet.</p>${contactHtml(f)}</div>`;
  const unsettled = /(doesn[’']t|does not) (specify|confirm|say|establish|state|have)|isn[’']t (specified|stated)|not (specified|provided|stated|available)|aren[’']t provided|no (specific )?information|contact (us|customer)/i.test(a.answer);
  const long = a.answer.length > 220;
  return `<div class="answer"><span class="who">${esc(seller.name)}’s store assistant</span><p class="${long && !a.expanded ? 'clamp' : ''}">${esc(a.answer)}</p>${long && !a.expanded ? `<button class="textbtn" data-expand="${esc(f.id)}">Read all</button>` : ''}${unsettled ? `<p class="still">Still unclear. The store itself can settle it.</p>${contactHtml(f)}` : ''}</div>`;
}

// Last rung: the store's own contact page, with the question copied so it needn't be retyped.
function contactHtml(f) {
  const r = state.report;
  const where = r.support ? 'contact page' : 'store';
  return `<div class="acts"><button class="btn secondary" data-contact="${esc(f.id)}">Copy question &amp; open ${esc(r.product.seller.name)}’s ${where}</button></div>${state.copied === f.id ? '<p class="copied" role="status">Question copied. Paste it into their form.</p>' : ''}`;
}

function actions(f) {
  if (state.accepted.has(f.id)) return `<div class="acts"><button class="textbtn" data-undo="${esc(f.id)}">Undo</button></div>`;
  const seller = state.report.product.seller.name;
  const asked = !!state.answers[f.id];
  return `<div class="acts">
    ${f.ask && !asked ? `<button class="btn secondary" data-ask="${esc(f.id)}">Ask ${esc(seller)}’s store assistant</button>` : ''}
    ${f.status === 'watch' ? `<button class="btn secondary" data-accept="${esc(f.id)}">${esc(f.exception || 'I’m fine with this')}</button>` : ''}
  </div>`;
}

const statusOf = (f) => (state.accepted.has(f.id) ? 'accepted' : f.status);

const drawnClass = (f) => (state.justAccepted === f.id ? 'drawn' : '');

function leadHtml(f) {
  const st = statusOf(f);
  const currency = state.report.product.variant.price.currency;
  return `<section class="lead ${st}" data-id="${esc(f.id)}">
    <header>${icon(st, drawnClass(f))}<h3>${st === 'accepted' ? 'You’re okay with this, for this purchase' : esc(f.title)}</h3></header>
    ${st === 'accepted' ? `<p class="d was">${esc(f.title)} Your usual answers stay the same.</p>` : basisHtml(f) + detailHtml(f)}
    ${saidHtml(f)}
    <div class="rest">
      ${st === 'accepted' ? '' : breakdown(f, currency)}
      ${sources(f)}
      ${answerBox(f)}
      ${actions(f)}
    </div>
  </section>`;
}

function rowHtml(f) {
  const st = statusOf(f);
  const open = state.open.has(f.id);
  const currency = state.report.product.variant.price.currency;
  // Spec-sheet rows: what is checked, then the finding. Must-haves carry the buyer's own words.
  const value = f.mine ? f.title.slice(f.title.indexOf(': ') + 2) : f.title;
  const label = f.mine ? f.label : f.topic;
  return `<div class="row ${st} ${open ? 'open' : ''} ${f.mine ? 'mine' : ''}" data-id="${esc(f.id)}" style="view-transition-name: row-${esc(f.id)}">
    <button class="head" data-toggle="${esc(f.id)}" aria-expanded="${open}">
      ${icon(st, drawnClass(f))}
      <span class="rt"><span class="rl">${esc(label)}${f.mine || f.yours ? '<i>Yours</i>' : ''}</span><span class="rv">${esc(value.charAt(0).toUpperCase() + value.slice(1))}</span>${st === 'accepted' ? '<span class="fine-with">Fine for this purchase</span>' : ''}</span>
      ${SVG.chev}
    </button>
    <div class="fold"><div><div class="body">${st !== 'accepted' ? basisHtml(f) + detailHtml(f) : ''}${saidHtml(f)}${st === 'accepted' ? '' : breakdown(f, currency)}${sources(f)}${answerBox(f)}${actions(f)}</div></div></div>
  </div>`;
}

function render({ enter = false } = {}) {
  const r = state.report;
  const p = r.product;
  const store = Object.fromEntries(r.findings.filter((f) => !f.mine).map((f) => [f.id, f]));
  const SAME_AS = { 'free returns': 'if_wrong', 'comes with a warranty': 'warranty' };
  const merged = new Set();
  for (const f of r.findings) {
    const twin = f.mine && store[SAME_AS[f.label.toLowerCase()]];
    if (twin && twin.status === f.status && twin.evidence?.some((e) => e.quote === f.evidence?.[0]?.quote)) { twin.yours = f.label; merged.add(f); }
  }
  r.findings = r.findings.filter((f) => !merged.has(f));
  // Pick the lead after merging, so a merged must-have hands its place to the store row it duplicated.
  for (const m of merged) if (m.lead) { const twin = store[SAME_AS[m.label.toLowerCase()]]; if (twin) twin.lead = true; }
  const lead = r.findings.find((f) => f.lead);
  const TOPIC = ['getting_in', 'fit', 'wash', 'dry', 'stove', 'cleaning', 'dishwasher', 'leaks', 'cupholder', 'temp', 'parts', 'age', 'collector', 'batteries', 'stand', 'small_parts', 'shade', 'ethics', 'ingredients', 'fragrance', 'if_wrong', 'opened', 'shipping', 'assembly', 'discount', 'warranty'];
  const byTopic = (a, b) => Number(!!b.mine) - Number(!!a.mine) || TOPIC.indexOf(a.id) - TOPIC.indexOf(b.id);

  // Sort every finding into what the buyer can rely on and what is theirs to decide.
  const st = (f) => statusOf(f);
  const confirmed = r.findings.filter((f) => st(f) === 'ok').sort(byTopic);
  const accepted = r.findings.filter((f) => st(f) === 'accepted');
  const toDecide = r.findings.filter((f) => st(f) === 'watch');
  const notStated = r.findings.filter((f) => st(f) === 'unknown');
  // Trade-offs the buyer accepted stay visible, filed with what they can rely on.
  const acceptedRows = accepted.filter((f) => f !== lead);
  // The lead (most serious) opens the decision list, expanded; other heads-ups follow,
  // then the buyer's own unanswered must-haves, then the store's other silences (folded after two).
  const decideRows = toDecide.filter((f) => f !== lead).sort(byTopic);
  const quietMine = notStated.filter((f) => f !== lead && f.mine);
  const quietStore = notStated.filter((f) => f !== lead && !f.mine).sort((a, b) => Number(b.severity === 'high') - Number(a.severity === 'high') || byTopic(a, b));
  const shownQuiet = state.showAll ? quietStore : quietStore.slice(0, VISIBLE_ROWS);
  const hiddenQuiet = quietStore.length - shownQuiet.length;
  const leadOpen = lead && (st(lead) === 'watch' || st(lead) === 'unknown' || st(lead) === 'accepted');

  // A balanced verdict first, so the page doesn't open on a warning.
  const open = toDecide.length;
  const verdict = !open && !notStated.length
    ? { cls: 'fit', title: 'Works for you', sub: `Nothing in ${p.seller.name}’s terms gets in the way.` }
    : !open
      ? { cls: 'fit', title: 'Looks like a fit', sub: `${notStated.length} detail${notStated.length > 1 ? 's' : ''} the store doesn’t state.` }
      // A serious issue (no returns, a final-sale risk) never reads as "mostly a fit".
      : confirmed.length > open && !toDecide.some((f) => f.severity === 'high')
        ? { cls: 'mostly', title: `Mostly a fit · review ${open}`, sub: `${confirmed.length} confirmed for you, ${open} for you to decide.` }
        : { cls: 'review', title: `Review ${open} thing${open > 1 ? 's' : ''} before buying`, sub: confirmed.length ? `${confirmed.length} already confirmed for you.` : 'The store’s terms raise these for your home.' };
  const tally = [
    confirmed.length && `<span class="t ok">${SVG.ok}${confirmed.length} confirmed</span>`,
    open && `<span class="t watch">${SVG.watch}${open} to decide</span>`,
    accepted.length && `<span class="t ok">${SVG.ok}${accepted.length} accepted</span>`,
    notStated.length && `<span class="t unknown">${SVG.unknown}${notStated.length} not stated</span>`,
  ].filter(Boolean).join('');

  const co = r.checkout;
  const stairs = r.findings.find((f) => f.id === 'getting_in')?.cost || 0;
  const total = co ? money(co.total, co.currency) : money(p.variant.price.amount, p.variant.price.currency);
  // Checkout says what the buyer is carrying into it.
  const ctaText = open
    ? `Continue anyway · ${total}`
    : accepted.length
      ? `Continue with ${accepted.length} accepted trade-off${accepted.length > 1 ? 's' : ''} · ${total}`
      : `Continue to checkout · ${total}`;

  $('#result').innerHTML = `
    <div class="item">${itemRow(p)}</div>
    ${(p.variant.confirmed && p.variant.title) || p.variant.linkedUnavailable ? `<p class="variant">${p.variant.linkedUnavailable ? `The size or colour in your link isn’t available now. Checked as <strong>${esc(p.variant.title)}</strong>, an option in stock · <a href="${esc(p.variant.url)}" target="_blank" rel="noopener">pick yours on ${esc(p.seller.name)}’s page</a>` : p.variant.fromLink ? `Size and colour from the link: <strong>${esc(p.variant.title)}</strong> · <a href="${esc(p.variant.url)}" target="_blank" rel="noopener">change on ${esc(p.seller.name)}’s page</a>` : `Checked as <strong>${esc(p.variant.title)}</strong>, an option the store has in stock · <a href="${esc(p.variant.url)}" target="_blank" rel="noopener">pick your size on ${esc(p.seller.name)}’s page</a>`}</p>` : ''}
    <p class="context">${esc([contextLine(), (state.home.custom || []).length && !state.skipMine ? `${state.home.custom.length} must-have${state.home.custom.length > 1 ? 's' : ''}.` : state.skipMine && (state.home.custom || []).length ? 'Must-haves skipped.' : ''].filter(Boolean).join(' '))} <button class="textbtn" id="edit">Edit checklist</button></p>

    <section class="verdict ${verdict.cls}">
      <h3>${esc(verdict.title)}</h3>
      <p>${esc(verdict.sub)}</p>
      <div class="tally">${tally}</div>
    </section>

    ${confirmed.length || acceptedRows.length ? `<h4 class="grp">Confirmed for you</h4><div class="rows compact">${[...confirmed, ...acceptedRows].map(rowHtml).join('')}</div>` : ''}

    ${leadOpen || decideRows.length || quietMine.length || shownQuiet.length ? `<h4 class="grp">${open ? 'Needs your decision' : 'Worth knowing'}</h4>` : ''}
    ${leadOpen ? leadHtml(lead) : ''}
    ${decideRows.length || quietMine.length || shownQuiet.length ? `<div class="rows">${[...decideRows, ...quietMine, ...shownQuiet].map(rowHtml).join('')}${hiddenQuiet ? `<button class="more" id="more">${hiddenQuiet} more not stated</button>` : ''}</div>` : ''}

    <div class="decide">
      <a class="btn primary block" href="${esc(co?.continue_url || p.variant.checkout_url)}" target="_blank" rel="noopener" aria-label="${esc(ctaText)}, opens ${esc(p.seller.name)}’s checkout in a new tab">${esc(ctaText)} <svg class="ext" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5h5v5M9.5 2.5 3 9"/></svg></a>
      <p class="fine">${[open && `${open} still open above`, `Opens ${esc(p.seller.name)}’s checkout in a new tab`, co && 'tax estimated until you add an address', co?.discounts.length && `${esc(co.discounts.map((d) => d.title).join(', '))} applied`, 'delivery at checkout', stairs && `stairs +${money(stairs, co?.currency)}`].filter(Boolean).join(' · ')}</p>
    </div>
    <div class="links">
      ${r.category === 'furniture' ? '<button class="textbtn" id="compare">Compare other shops</button>' : '<span></span>'}
      <button class="textbtn" id="newLink">Check something else</button>
    </div>
    <div class="alts" id="alts"></div>
    <details class="how">
      <summary>How this was checked</summary>
      <ol>${r.trace.map((t) => `<li><code>${esc(t.label)}</code> ${esc(t.detail)} · ${t.ms} ms</li>`).join('')}</ol>
    </details>`;
  const result = $('#result');
  if (enter) {
    // The authored moment: the verdict lands, then the evidence settles in.
    result.classList.add('enter');
    setTimeout(() => result.classList.remove('enter'), 1000);
  }
  state.justAccepted = null;
  show('result');
}

// One delegated handler for everything inside the result.
$('#result').addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  const r = state.report;
  if (t.id === 'edit') return askHome();
  if (t.id === 'newLink') { history.replaceState(null, '', '/'); $('#link').value = ''; return show('start'); }
  if (t.id === 'more') { state.showAll = true; return morph(); }
  if (t.id === 'compare') return compare(t);
  if (t.dataset.toggle) {
    // In place, so the 0fr -> 1fr fold can animate.
    const id = t.dataset.toggle;
    const row = t.closest('.row');
    const open = !state.open.has(id);
    open ? state.open.add(id) : state.open.delete(id);
    row.classList.toggle('open', open);
    t.setAttribute('aria-expanded', open);
    return;
  }
  // Instant, no transition: the first tap must visibly land.
  if (t.dataset.accept) { state.accepted.add(t.dataset.accept); state.justAccepted = t.dataset.accept; return keepScroll(render); }
  if (t.dataset.undo) { state.accepted.delete(t.dataset.undo); return morph(); }
  if (t.dataset.expand) { state.answers[t.dataset.expand].expanded = true; return morph(); }
  if (t.dataset.ask) {
    const f = r.findings.find((x) => x.id === t.dataset.ask);
    t.disabled = true;
    t.textContent = `Asking ${r.product.seller.name}`;
    t.classList.add("busy");
    try {
      state.answers[f.id] = await api('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sellerUrl: r.product.seller.url, question: f.ask, ids: [r.product.variant.id], home: state.home, product: r.product.variant.url, topic: f.mine ? f.label : f.topic }),
      });
    } catch (err) {
      state.answers[f.id] = { error: err.message };
    }
    morph();
  }
  if (t.dataset.contact) {
    const f = r.findings.find((x) => x.id === t.dataset.contact);
    const q = (f.ask || f.label || f.topic).replace(/\s*\(about the [^)]*\)$/, '') + ` (${r.product.title.split('|')[0].trim()}, ${r.product.variant.url || ''})`;
    try { await navigator.clipboard.writeText(q); state.copied = f.id; } catch { state.copied = null; }
    window.open(r.support || r.product.seller.url, '_blank', 'noopener');
    return keepScroll(render);
  }
  if (t.dataset.run) { $('#link').value = t.dataset.run; start(t.dataset.run, ''); }
});

function keepScroll(fn) { const y = window.scrollY; fn(); window.scrollTo(0, y); }

// Re-render the result in place; cards morph between states instead of jumping.
function morph() {
  const y = window.scrollY;
  const apply = () => { render(); window.scrollTo(0, y); };
  transition(apply);
}

async function compare(btn) {
  const p = state.report.product;
  btn.disabled = true;
  btn.textContent = 'Checking other shops…';
  try {
    const q = new URLSearchParams({ id: p.id, exclude: p.seller.id, title: p.title, price: p.variant.price.amount });
    const { items } = await api('/api/alternatives?' + q + '&' + homeQuery());
    btn.remove();
    const line = (f) => (f ? `<li>${icon(f.status)}${esc(f.title)}</li>` : '');
    $('#alts').innerHTML = items.length
      ? `<p class="cap">Other Shopify shops, same checks</p>${items.map((a) => `
        <div class="alt">${a.image ? `<img src="${esc(imgUrl(a.image, 120))}" alt="" width="44" height="44" />` : '<div class="ph"></div>'}
          <div><div class="t">${esc(a.title)}</div><div class="m">${money(a.variant.price.amount, a.variant.price.currency)} · ${esc(a.seller.name)}</div>
          <ul>${line(a.summary.getting_in)}${line(a.summary.if_wrong)}</ul>
          <button class="textbtn" data-run="${esc(a.variant.url)}">Check this one</button></div></div>`).join('')}`
      : '<p class="cap">No similar pieces shipping here had clear enough terms to compare.</p>';
  } catch (e) {
    btn.disabled = false;
    btn.textContent = 'Compare other shops';
    $('#alts').innerHTML = `<p class="error">${esc(e.message)}</p>`;
  }
}

// Deep link: /?url=… is how a share sheet or an AI assistant would hand a product over.
const qs = new URLSearchParams(location.search);
if (qs.get('url')) { $('#link').value = qs.get('url'); start(qs.get('url'), qs.get('from') || ''); }
