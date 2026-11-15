// Turning merchant HTML into sentences we can quote word for word.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', prime: '′', Prime: '″', deg: '°', times: '×', hellip: '…' };

export function htmlToText(html = '') {
  return html
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(meta|link)\b[^>]*>/gi, ' ')
    .replace(/<span[^>]*visually-hidden[^>]*>[\s\S]*?<\/span>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|h[1-6][^>]*|\/tr|\/td|\/th|\/ul|\/ol)[^>]*>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (m, e) => {
      if (e[0] === '#') {
        const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : ' ';
      }
      return ENTITIES[e] ?? m;
    })
    .replace(/[ \t ]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

// A short line with no closing punctuation reads as a heading
// ("For Greater Vancouver Area Deliveries"). We keep it as the section
// for the sentences under it, so a quote never loses its scope.
const isHeading = (line) => line.length <= 80 && !/[.!?:;,]$/.test(line) && /^[A-Z“"(]/.test(line) && line.split(' ').length <= 10;

export function sentences(text = '') {
  const out = [];
  let section = '';
  // Non-breaking and thin spaces read as spaces, so "all sales are final" matches however it was typed.
  text = text.replace(/[    ]/g, ' ');
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (isHeading(line)) section = line;
    const parts = line.split(/(?<=[.!?])\s+(?=[A-Z0-9“"($])/);
    for (const p of parts) {
      const s = p.trim();
      if (s.length >= 4 && s.length <= 500) out.push({ text: s, section });
    }
  }
  return out;
}

// A bare list item ("Discounted or sale items") means nothing without the
// line that introduced the list ("We cannot accept cancellations or returns for:").
export function withLeadIn(list, s) {
  if (!s || /[.!?]$/.test(s.text)) return s?.text;
  const i = list.indexOf(s);
  for (let j = i - 1; j >= 0 && j >= i - 8; j--) {
    if (/:$/.test(list[j].text)) return `${list[j].text} … ${s.text}`;
  }
  return s.text;
}

// A Forewise buyer always orders online, so terms written for in-store
// purchases don't apply to them ("Return policy for in-store (in-person) orders").
const IN_STORE = /\b(in[- ]store|in[- ]person|retail (store|location)s?|showroom|store purchases?)\b/i;
export const forOnlineBuyer = (s) => !(IN_STORE.test(s.section || '') && !/\bonline\b/i.test(s.section || '')) && !/^for in[- ]store purchases\b/i.test(s.text);

// Only geographic sections change what a sentence means for this buyer.
export const isAreaSection = (section = '') => /deliver|area|region|zone|outside|local|province|pickup/i.test(section);

const PREFIX = { CAD: 'CA$', USD: 'US$', EUR: '€', GBP: '£' };
export const money = (minor, currency = 'CAD') =>
  (minor < 0 ? '−' : '') +
  (PREFIX[currency] || `${currency} `) +
  (Math.abs(minor) / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
