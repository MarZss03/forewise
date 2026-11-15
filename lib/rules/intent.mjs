// From a shopper's own question to the store's evidence.
// A typed question ("Can I return it after opening it?") is read into an
// intent: a topic, a condition and the outcome the shopper wants. The intent is
// then judged against sentences Forewise already fetched. Every answer says how
// it was reached:
//   basis 'store'        the store says it directly
//   basis 'interpreted'  Forewise reads it from the store's stated terms
//   basis 'missing'      the store doesn't say; ask it
// Rules only: no model writes or guesses an answer.

const RETURN_Q = /\b(return|refund|send (it )?back|exchange)/i;
const OPENED_Q = /\b(open(ed|ing)?|used|use it|worn|wear|wash(ed)?|tried|try it|unbox(ed)?|without (the )?(box|packaging|tags)|tags? (off|removed)|after using)\b/i;
const WINDOW_Q = /\b(\d{1,3})\s*days?\b|\bhow long\b|\bhow many days\b/i;
const SALE_Q = /\b(on sale|sale items?|discounted|clearance)\b/i;

export function intentOf(text) {
  const t = text.trim();
  if (RETURN_Q.test(t)) {
    if (OPENED_Q.test(t)) return { topic: 'returns', condition: 'opened', want: 'eligible' };
    if (SALE_Q.test(t)) return { topic: 'returns', condition: 'sale', want: 'eligible' };
    const w = t.match(WINDOW_Q);
    if (w) return { topic: 'returns', condition: 'window', days: w[1] ? Number(w[1]) : null, want: 'eligible' };
  }
  return null;
}

// Only sentences about returns count as evidence for a return question.
const isReturnLine = (l) => RETURN_Q.test(l.text) || RETURN_Q.test(l.section || '') || /\b(unused|unworn|original packaging)\b/i.test(l.text);

const ALLOW_OPENED = /\b(even (if|when) (it[’']?s |they[’']?re )?(opened|used|worn)|(opened|used|worn) (items?|products?)[^.]{0,40}\b(can|may|are (still )?(eligible|accepted|welcome)))/i;
const DENY_OPENED = /\b((opened|used|worn) (items?|products?)[^.]{0,40}\b(cannot|can[’']?t|can not|are not|aren[’']?t|not eligible|non-returnable|will not)|(cannot|can[’']?t|do not|don[’']?t|won[’']?t|will not) (accept|take|refund)[^.]{0,30}\b(opened|used|worn))/i;
// Strong conditions rule out an opened item; weak ones ("original condition") only ask that it be like new.
const CONDITIONS = /\b(unused|unopened|unworn|unwashed|undamaged|new condition|original (packaging|condition|box)|in (its|their) original (packaging|box|condition)|in the condition received|complete original box|tags? (still )?attached|with (all )?(the )?tags|sealed|resell?able)\b/gi;
const STRONG = /\b(unused|unopened|unworn|unwashed|original (packaging|box)|complete original box|sealed|tags? (still )?attached|with (all )?(the )?tags)\b/i;

const WINDOW = /\b(?:within|in)\s*\(?(\d{1,3})\)?\s*days\b|\b(\d{1,3})[- ]day (?:return|refund)/i;

// What a condition phrase means for the shopper, in plain words.
const plain = (c) => c.toLowerCase().replace(/^in (its|their) original (packaging|box|condition)$/, 'in the original $2').replace(/^original (packaging|box|condition)$/, 'in the original $1').replace(/^complete original box$/, 'in the complete original box').replace(/^with (all )?(the )?tags$/, 'with tags on');

export function answerIntent(intent, lines) {
  const rl = lines.filter(isReturnLine);
  const ev = (...hits) => hits.filter(Boolean).map((h) => ({ quote: h.text, section: '', source: h.src }));

  if (intent.condition === 'opened') {
    const allow = rl.find((l) => ALLOW_OPENED.test(l.text));
    if (allow) {
      // 'may still be returnable, but a restocking fee may apply': a yes with a cost.
      const fee = allow.text.match(/restocking fee|return fee|fee[^.]*deducted|\d+\s?%/i);
      if (fee) return { status: 'watch', severity: 'normal', basis: 'store', answer: /restocking/i.test(fee[0]) ? 'Yes, but a restocking fee may apply' : 'Yes, with a fee', detail: '', evidence: ev(allow) };
      return { status: 'ok', basis: 'store', answer: 'Yes', detail: 'The store accepts opened or used items.', evidence: ev(allow) };
    }
    const deny = rl.find((l) => DENY_OPENED.test(l.text));
    if (deny) return { status: 'watch', severity: 'high', basis: 'store', answer: 'No', detail: 'The store says opened or used items can’t be returned.', evidence: ev(deny) };
    // test() on a global regex keeps its place between calls: use a fresh one per line.
    // A store that takes no returns at all answers this too.
    const none = rl.find((l) => /\b(all|every) (sales?|purchases?) (are|is) final\b|\bwe do not accept returns\b|\bwe don[’']t accept returns\b/i.test(l.text) && !/\b(sale items?|clearance|discounted|customi[sz]ed|personali[sz]ed|marked)\b/i.test(l.text));
    if (none) return { status: 'watch', severity: 'high', basis: 'store', answer: 'No, all sales are final', detail: '', evidence: ev(none) };
    const cond = rl.find((l) => new RegExp(CONDITIONS.source, 'i').test(l.text));
    if (cond) {
      const found = [...new Set((cond.text.match(CONDITIONS) || []).map(plain))];
      CONDITIONS.lastIndex = 0;
      if (!STRONG.test(cond.text)) return { status: 'watch', severity: 'normal', basis: 'interpreted', answer: 'Only if it’s still like new', detail: `The store takes returns only if they’re ${found.join(', ')}. Trying it is likely fine; using it may not be.`, evidence: ev(cond) };
      return {
        status: 'watch',
        severity: 'high',
        basis: 'interpreted',
        answer: 'Likely no',
        detail: `The store takes returns only if they’re ${found.join(', ')}. An opened or used item likely doesn’t qualify.`,
        evidence: ev(cond),
      };
    }
    return null;
  }

  if (intent.condition === 'window') {
    const w = rl.map((l) => ({ l, m: l.text.match(WINDOW) })).find((x) => x.m);
    if (!w) return null;
    const days = Number(w.m[1] || w.m[2]);
    if (intent.days == null) return { status: 'ok', basis: 'store', answer: `${days} days`, detail: '', evidence: ev(w.l) };
    const ok = intent.days <= days;
    return { status: ok ? 'ok' : 'watch', severity: ok ? 'normal' : 'high', basis: 'store', answer: ok ? `Yes, within ${days} days` : `No, the window is ${days} days`, detail: '', evidence: ev(w.l) };
  }

  if (intent.condition === 'sale') {
    const deny = rl.find((l) => /\b(sale|discounted|clearance)[^.]{0,40}\b(final|cannot|can[’']?t|not (be )?(returnable|eligible|accepted))|(cannot|can[’']?t|do not|don[’']?t) (accept|take)[^.]{0,30}\b(sale|discounted|clearance)/i.test(l.text));
    if (deny) return { status: 'watch', severity: 'high', basis: 'store', answer: 'No', detail: 'Sale or discounted items can’t be returned.', evidence: ev(deny) };
    return null;
  }
  return null;
}

// A question the shopper typed goes to the store as they wrote it.
const PRESET_Q = {
  free_returns: 'Are returns free, including return shipping, if I change my mind?',
  warranty: 'Does it come with a warranty, and what does it cover?',
  pets: 'Is it suitable for a home with pets (scratches, hair)?',
  no_assembly: 'Does it arrive assembled, or does it need assembly?',
  made_in_canada: 'Where is it made?',
  ships_fast: 'How long does delivery usually take?',
};
export function askFor(item, title, preset) {
  const short = title.split('|')[0].replace(/\s+/g, ' ').trim().replace(/^the\s+/i, '');
  if (preset && PRESET_Q[preset]) return `${PRESET_Q[preset]} (about the ${short})`;
  const t = item.trim();
  if (/\?$/.test(t) || /^(can|could|does|do|is|are|will|would|how|what|when|where|which|why)\b/i.test(t)) {
    return `${t.replace(/\?*$/, '')}? (about the ${short})`;
  }
  return `Is the ${short} ${t.toLowerCase()}?`;
}
