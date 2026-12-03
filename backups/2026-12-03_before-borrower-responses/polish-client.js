// Borrower-facing polish for the client view and borrower share links.
// Runs on top of the comparison tool without changing its calculations:
//   - "Lowest payment / Least cash to close / Lowest N-year cost" badges on the option cards
//   - hides all-$0 rows in the client tables (e.g. flood insurance $0.00)
//   - shows "Prepared for … · date" as text instead of form boxes in the client view
//   - shows the advisor's notes as a note from the loan officer (hidden when empty)
//   - a "Questions? Call …" bar pinned to the bottom of borrower links on phones
(function () {
  const byId = id => document.getElementById(id);
  const money = n => (n < 0 ? '-$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-US');
  const isClient = () => document.body.classList.contains('lc-shared') || !!(byId('editor') && byId('editor').hidden);

  function syncMode() { document.body.classList.toggle('lc-client', isClient()); }

  // ---------- Winner badges ----------
  function badges() {
    document.querySelectorAll('#cards .lc-badges').forEach(n => n.remove());
    document.querySelectorAll('#cards .card.lc-has-badge').forEach(n => n.classList.remove('lc-has-badge'));
    if (typeof state === 'undefined' || !state || !Array.isArray(state.scenarios) || state.scenarios.length < 2) return;
    let all;
    try { all = state.scenarios.map(s => loanModel.calculate(s, state.years)); } catch { return; }
    const cards = [...document.querySelectorAll('#cards .card')];
    if (cards.length !== all.length) return;
    const years = state.years || 5;
    const refi = all.some(r => r.refinance);
    const tests = [
      { label: 'Lowest monthly payment', value: r => r.total, why: 'Smallest total monthly housing payment of these options.' },
      { label: refi ? 'Most cash in hand at closing' : 'Least cash to close', value: r => r.cash, why: 'Smallest estimated amount due at closing.' },
      { label: 'Lowest ' + years + '-year cost', value: r => r.cost, why: 'Least spent on interest, mortgage insurance and upfront costs over the first ' + years + ' years.' }
    ];
    const found = all.map(() => []);
    tests.forEach(t => {
      const vals = all.map(t.value);
      if (vals.some(v => !Number.isFinite(v))) return;
      const min = Math.min(...vals), max = Math.max(...vals);
      if (max - min < 1) return; // all the same: nothing to highlight
      vals.forEach((v, i) => { if (v - min < 0.5) found[i].push(t); });
    });
    found.forEach((list, i) => {
      if (!list.length) return;
      const wrap = document.createElement('div');
      wrap.className = 'lc-badges';
      list.forEach(t => {
        const b = document.createElement('span');
        b.className = 'lc-badge';
        b.title = t.why;
        b.textContent = t.label;
        wrap.append(b);
      });
      const top = cards[i].querySelector('.cardtop');
      (top || cards[i]).prepend(wrap);
      cards[i].classList.add('lc-has-badge');
    });
    // Keep card contents lined up: every card gets a badge row of the same height.
    cards.forEach(c => { if (!c.querySelector('.lc-badges')) { const e = document.createElement('div'); e.className = 'lc-badges lc-badges-empty'; e.setAttribute('aria-hidden', 'true'); (c.querySelector('.cardtop') || c).prepend(e); } });
    const rows = cards.map(c => c.querySelector('.lc-badges'));
    rows.forEach(r => { r.style.minHeight = ''; });
    const tallest = Math.max(...rows.map(r => r.getBoundingClientRect().height));
    if (tallest > 0 && cards.length > 1 && getComputedStyle(document.getElementById('cards')).gridTemplateColumns.split(' ').length > 1) rows.forEach(r => { r.style.minHeight = tallest + 'px'; });
    const head = document.querySelector('#cards')?.previousElementSibling;
    if (head && head.classList.contains('sectionhead')) {
      let k = head.querySelector('.lc-cost-key');
      if (!k) { k = document.createElement('p'); k.className = 'lc-cost-key'; head.querySelector('div')?.append(k); }
      k.textContent = years + '-year cost = interest, mortgage insurance and upfront costs over the first ' + years + ' years, less credits.';
    }
  }

  function swipeHint() {
    const wrap = byId('comparison');
    if (!wrap) return;
    let h = byId('lcSwipeHint');
    if (!h) { h = document.createElement('p'); h.id = 'lcSwipeHint'; h.className = 'lc-swipe-hint'; h.textContent = 'Swipe the table sideways to see every option →'; wrap.before(h); }
    h.hidden = !(typeof state !== 'undefined' && state && state.scenarios && state.scenarios.length > 1);
  }

  // ---------- Hide rows that are $0 in every option ----------
  const ZERO = /^\s*(-?\$?\s*0(\.0+)?|—|-|\$?0\.00)\s*$/;
  function markZeroRows() {
    document.querySelectorAll('#comparison tbody tr, #feeTables tbody tr, #printFees tbody tr').forEach(tr => {
      const cells = [...tr.children].slice(1);
      const zero = cells.length > 0 && !tr.classList.contains('emphasis') && cells.every(td => ZERO.test(td.textContent));
      tr.classList.toggle('lc-zero', zero);
    });
  }

  // ---------- "Prepared for" line ----------
  function fmtDate(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return '';
    const [y, m, d] = v.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }
  function prepared() {
    const intro = document.querySelector('main .intro > div') || document.querySelector('main .intro');
    if (!intro) return;
    let p = byId('lcPrepared');
    if (!p) { p = document.createElement('p'); p.id = 'lcPrepared'; p.className = 'lc-prepared'; intro.append(p); }
    const name = ((byId('client') && byId('client').value) || '').trim();
    const date = fmtDate(byId('date') && byId('date').value);
    const sample = typeof state !== 'undefined' && state && state.sample;
    p.replaceChildren();
    if (name && !sample) { p.append('Prepared for '); const b = document.createElement('strong'); b.textContent = name; p.append(b); }
    if (date) p.append((p.childNodes.length ? ' · ' : '') + date);
    p.hidden = !p.childNodes.length;
  }

  // ---------- Advisor notes as a note from the LO ----------
  function notes() {
    const ta = byId('notes'), sec = ta && ta.closest('.notes');
    if (!sec) return;
    let card = byId('lcNoteCard');
    if (!card) {
      card = document.createElement('div'); card.id = 'lcNoteCard'; card.className = 'lc-note-card';
      card.innerHTML = '<div class="lc-note-who"><span class="lc-note-avatar" aria-hidden="true"></span><span class="lc-note-from"></span></div><blockquote class="lc-note-text"></blockquote>';
      sec.append(card);
    }
    const text = (ta.value || '').trim();
    const b = (window.LC && window.LC.branding) || {};
    const first = (b.full_name || '').split(/\s+/)[0];
    card.querySelector('.lc-note-from').textContent = first ? 'A note from ' + first : 'A note from your loan officer';
    const av = card.querySelector('.lc-note-avatar');
    av.replaceChildren();
    if (b.headshot_url) { const img = document.createElement('img'); img.src = b.headshot_url; img.alt = ''; av.append(img); }
    else av.textContent = (b.full_name || 'LO').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    card.querySelector('.lc-note-text').textContent = text;
    sec.classList.toggle('lc-notes-empty', !text);
  }

  // ---------- Phone: "Questions? Call …" bar on borrower links ----------
  function callBar() {
    if (!document.body.classList.contains('lc-shared')) return;
    const b = (window.LC && window.LC.branding) || {};
    const tel = (b.phone || '').replace(/[^0-9+]/g, '');
    let bar = byId('lcCallBar');
    if (!tel) { if (bar) bar.remove(); document.body.classList.remove('lc-has-callbar'); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'lcCallBar'; bar.className = 'lc-callbar'; document.body.append(bar); }
    const first = (b.full_name || '').split(/\s+/)[0] || 'your loan officer';
    bar.innerHTML = '';
    const label = document.createElement('span'); label.textContent = 'Questions? Call ' + first;
    const call = document.createElement('a'); call.className = 'lc-callbar-btn lc-callbar-primary'; call.href = 'tel:' + tel; call.textContent = 'Call';
    const text = document.createElement('a'); text.className = 'lc-callbar-btn'; text.href = 'sms:' + tel; text.textContent = 'Text';
    bar.append(label, call, text);
    document.body.classList.add('lc-has-callbar');
  }

  function enhance() {
    syncMode();
    try { badges(); } catch {}
    try { markZeroRows(); } catch {}
    try { swipeHint(); } catch {}
    try { prepared(); } catch {}
    try { notes(); } catch {}
  }

  // Re-run after every recalculation of the comparison.
  if (typeof renderResults === 'function') {
    const original = renderResults;
    // eslint-disable-next-line no-global-assign
    renderResults = function () { const out = original.apply(this, arguments); enhance(); return out; };
  }
  const editor = byId('editor');
  if (editor) new MutationObserver(enhance).observe(editor, { attributes: true, attributeFilter: ['hidden'] });
  ['client', 'date', 'notes'].forEach(id => { const f = byId(id); if (f) f.addEventListener('input', () => { prepared(); notes(); }); });
  document.addEventListener('lc:branding', () => { notes(); callBar(); });
  // Borrower links add .lc-shared after this file loads.
  new MutationObserver(() => { const want = isClient(); if (document.body.classList.contains('lc-client') !== want) document.body.classList.toggle('lc-client', want); })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  enhance();
})();
