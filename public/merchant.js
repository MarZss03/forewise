// Forewise for merchants: the questions a listing leaves unanswered.
// It runs the same live check a shopper would (Catalog, the store's policies,
// its UCP checkout) and turns every "not stated" into something to add.
const $ = (s) => document.querySelector(s);
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The same real products as the shopper page's "Try a real product" menu.
const STORES = [
  ["Accents@Home · 2-seater sofa", "https://accentsathome.ca/products/velmora-upholstered-2-seater-sofa"],
  ["Megsu · 6-drawer dresser", "https://www.megsu.ca/products/acacia-elara-dresser-6-drawers"],
  ["MotionGrey · standing desk", "https://motiongrey.com/products/motion-ergo2-series-single-motor-standing-desk-with-tabletop"],
  ["Cloud Comfort · mattress in a box", "https://cloudcomfort.ca/products/memory-foam-gel-mattress-bed-in-a-box-certipur-us-certified"],
  ["Bouclair · floor lamp", "https://www.bouclair.com/products/gold-floor-lamp-pleated-shade-9408986m"],
  ["Bouclair · blackout curtain", "https://www.bouclair.com/products/bryce-blackout-curtain-9406367m"],
  ["The Rug Market · washable rug", "https://therugmarket.ca/products/velvet-crescent-washable-rug"],
  ["Meyer Canada · cookware set", "https://meyercanada.ca/products/11-piece-meyer-confederation-cookware-set"],
  ["Eight Ounce Coffee · electric kettle", "https://eightouncecoffee.ca/products/fellow-stagg-ekg-pro-electric-pour-over-kettle-120v"],
  ["CHANGE · knit sweater", "https://www.changeapparel.ca/products/tentree-rambler-sweater?variant=67672687935740"],
  ["Stanley 1913 · insulated tumbler", "https://ca.stanley1913.com/products/quencher-protour-flip-straw-tumbler-40-oz-1-18-l?variant=45613105545268"],
  ["SKIMS · fitted t-shirt", "https://skims.com/products/fits-everybody-t-shirt-cocoa"],
];

// A neutral shopper: a walk-up, everyday habits, and the questions shoppers commonly add.
const PROBE = {
  city: 'Toronto', region: 'ON', floor: 3, elevator: '0', assemble: 'no',
  wash: 'cold', dry: 'tumble_low', stove: 'induction', dishwasher: 'yes',
};
const COMMON = ['Free returns', 'Comes with a warranty', 'Arrives within 2 weeks'];

// What to add, in the merchant's terms, for each gap.
const FIX = {
  getting_in: 'Whether delivery comes inside and up stairs, and what that costs.',
  fit: 'Width, depth and height, and whether it ships assembled or in a box.',
  assembly: 'Whether it needs assembly, roughly how long, and what tools.',
  if_wrong: 'Your return window, the condition items must be in, and any fees.',
  wash: 'Washing instructions from the care label.',
  dry: 'Drying instructions: tumble, low heat, line or flat.',
  stove: 'Which cooktops it works on (induction, gas, electric, glass).',
  cleaning: 'Whether it is dishwasher-safe.',
  dishwasher: 'Whether it is dishwasher-safe, lid and straw included.',
  leaks: 'Whether it is leakproof when closed.',
  cupholder: 'Whether it fits a standard car cup holder.',
  temp: 'How long it keeps drinks cold and hot.',
  parts: 'Whether replacement lids and straws are sold.',
  shipping: 'What shipping costs and how long it takes.',
  warranty: 'Whether there is a warranty, how long, and what it covers.',
};
const FIX_MINE = {
  'free returns': 'Who pays for return shipping, and any return or restocking fees.',
  'comes with a warranty': 'Whether there is a warranty, how long, and what it covers.',
  'arrives within 2 weeks': 'How long delivery usually takes to the shopper’s area.',
};
const fixFor = (f) => (f.mine ? FIX_MINE[f.label.toLowerCase()] || `Whether it is “${f.label}”.` : FIX[f.id] || 'State it on the product page.');

// Where the store's own terms cut against each other or against the shopper.
const CONFLICT = {
  discount: 'Your automatic discount may make this item final sale under your own refund policy. Shoppers see that before paying, so say which applies.',
};

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const menu = $('#mMenu');
menu.innerHTML = STORES.map(([n, u]) => `<li role="none"><button role="menuitem" data-url="${esc(u)}"><span class="tn">${esc(n)}</span></button></li>`).join('');
$('#mTry').onclick = () => {
  const open = $('#mTry').getAttribute('aria-expanded') !== 'true';
  $('#mTry').setAttribute('aria-expanded', open);
  menu.classList.toggle('open', open);
};
document.addEventListener('click', (e) => { if (!e.target.closest('.try')) { menu.classList.remove('open'); $('#mTry').setAttribute('aria-expanded', 'false'); } });
menu.onclick = (e) => { const b = e.target.closest('[data-url]'); if (b) { menu.classList.remove('open'); $('#mLink').value = b.dataset.url; run(b.dataset.url); } };
$('#mForm').onsubmit = (e) => { e.preventDefault(); run($('#mLink').value.trim()); };

async function run(url) {
  const out = $('#mOut');
  $('#mError').hidden = true;
  out.innerHTML = '<p class="status"><span class="spin" aria-hidden="true"></span>Reading your listing, policies and checkout…</p>';
  const q = new URLSearchParams({ url, ...PROBE });
  for (const c of COMMON) q.append('c', c);
  try {
    const res = await fetch('/api/check?' + q);
    const r = await res.json();
    if (!res.ok) throw new Error(r.error || 'Could not check this link.');
    render(r);
  } catch (e) {
    out.innerHTML = '';
    $('#mError').textContent = e.message;
    $('#mError').hidden = false;
  }
}

function render(r) {
  const p = r.product;
  // 'Shipping' already covers delivery time, so the probe's 'Arrives within 2 weeks' doesn't repeat it.
  const shipGap = r.findings.some((f) => f.id === 'shipping' && f.status === 'unknown');
  const gaps = r.findings.filter((f) => f.status === 'unknown' && !(shipGap && f.mine && /arrives within/i.test(f.label)));
  const conflicts = r.findings.filter((f) => CONFLICT[f.id] && f.status === 'watch');
  const clear = r.findings.filter((f) => f.status !== 'unknown' && !conflicts.includes(f));
  const label = (f) => (f.mine ? f.label : f.topic);
  $('#mOut').innerHTML = `
    <div class="item m-item">${p.image ? `<img src="${esc(p.image)}" alt="" width="52" height="52" />` : '<div class="ph"></div>'}
      <div><div class="t">${esc(p.title)}</div><div class="m">${esc(p.seller.name)}</div></div></div>
    <h3 class="m-h">${gaps.length ? `${gaps.length} question${gaps.length > 1 ? 's' : ''} shoppers can't answer from your page` : 'Shoppers can answer the common questions from your page'}</h3>
    ${gaps.length ? `<ul class="m-list gaps">${gaps.map((f) => `<li><span class="ic unknown" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M6 6.1a2 2 0 1 1 2.7 1.9c-.5.2-.7.6-.7 1.1v.4"/><path d="M8 12v.1"/></svg></span><div><strong>${esc(label(f))}</strong><span>${esc(fixFor(f))}</span></div></li>`).join('')}</ul>` : ''}
    ${conflicts.length ? `<p class="m-sub">Where your own terms conflict</p><ul class="m-list conflict">${conflicts.map((f) => `<li><span class="ic watch" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M8 3.6v5.2"/><path d="M8 11.9v.2"/></svg></span><div><strong>${esc(f.title)}</strong><span>${esc(CONFLICT[f.id])}</span></div></li>`).join('')}</ul>` : ''}
    ${clear.length ? `<p class="m-sub">Already clear to shoppers</p><ul class="m-list clear">${clear.map((f) => `<li><span class="ic ok" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.4 6.6 11.3 12.5 4.8"/></svg></span><div><strong>${esc(label(f))}</strong><span>${esc(cap(f.title.replace(/^[^:]+: /, '')))}</span></div></li>`).join('')}</ul>` : ''}
    <p class="m-note">Checked against a typical shopper for this kind of product${r.category === 'furniture' ? ' (a third floor, no elevator)' : ''}, with three common must-haves: ${COMMON.join(', ').toLowerCase()}.</p>`;
}
