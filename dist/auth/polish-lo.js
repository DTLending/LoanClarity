// Loan officer workspace polish: a cleaner, grouped left menu and a phone layout.
// Only moves the existing buttons into labeled groups; every button keeps its id and behavior.
(function () {
  const nav = document.querySelector('.floating-navigation');
  if (!nav || (window.LC && window.LC.shared)) return;
  const byId = id => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

  nav.classList.add('lc-nav');
  let built = false;

  function arrange() {
    const share = byId('lcShare'), lib = byId('lcLibraryBtn'), save = byId('lcSave');
    if (!share || !lib || !save) return false; // account buttons not added yet
    if (built) return true;
    built = true;
    const groups = nav.querySelectorAll(':scope > .menu-group');
    const top = groups[0], bottom = groups[groups.length - 1];
    const newBtn = byId('newComparison'), add = byId('add'), view = byId('floatingClientView');
    const hint = byId('scenarioReorderHint'), list = nav.querySelector('.floating-scenarios');
    const props = [...(top ? top.querySelectorAll('button') : [])].find(b => /Property/.test(b.textContent));

    // 1) Comparison
    const g1 = el('div', 'lc-nav-group');
    g1.append(el('div', 'lc-nav-label', 'Comparison'));
    if (newBtn) { newBtn.classList.add('lc-nav-primary'); g1.append(newBtn); }
    lib.classList.add('lc-nav-secondary'); g1.append(lib);
    if (props) { props.classList.add('lc-nav-quiet'); g1.append(props); }

    // 2) Scenarios
    const g2 = el('div', 'lc-nav-group lc-nav-scenarios');
    g2.append(el('div', 'lc-nav-label', 'Scenarios'));
    if (hint) g2.append(hint);
    if (list) g2.append(list);
    if (add) { add.classList.add('lc-nav-add'); if (!/^\+/.test(add.textContent.trim())) add.textContent = '+ Add scenario'; g2.append(add); }

    // 3) Present
    const g3 = el('div', 'lc-nav-group');
    g3.append(el('div', 'lc-nav-label', 'Present'));
    if (view) { view.classList.add('lc-nav-secondary'); g3.append(view); }
    share.classList.add('lc-nav-cta'); g3.append(share);

    // 4) Footer: save status + small links
    const g4 = el('div', 'lc-nav-foot');
    const state = byId('lcSaveState');
    if (state) g4.append(state);
    const links = el('div', 'lc-nav-links');
    save.classList.add('lc-nav-link'); links.append(save);
    const print = byId('print'); if (print) { print.classList.add('lc-nav-link'); print.classList.remove('primary'); links.append(print); }
    const tmpl = byId('manageTemplates'); if (tmpl) { tmpl.classList.add('lc-nav-link'); links.append(tmpl); }
    g4.append(links);

    const keep = [...nav.querySelectorAll(':scope > .reorder-announcement')];
    const hidden = [...nav.querySelectorAll('button[hidden], #load, #save')];
    nav.replaceChildren(g1, g2, g3, g4, ...keep);
    // Hidden file buttons stay in the page so "Open file" / "Download" in My comparisons still work.
    const stash = el('div'); stash.hidden = true; hidden.forEach(b => stash.append(b)); nav.append(stash);
    if (top && top !== g1) top.remove();
    if (bottom && bottom !== top) bottom.remove();
    phoneBar();
    return true;
  }

  // ---------- Phone: bottom bar + slide-up menu ----------
  function phoneBar() {
    if (byId('lcMobileBar')) return;
    const bar = el('div', 'lc-mobilebar'); bar.id = 'lcMobileBar';
    const menu = el('button', 'lc-mb-btn', 'Menu'); menu.type = 'button'; menu.setAttribute('aria-expanded', 'false');
    const view = el('button', 'lc-mb-btn', 'Client view'); view.type = 'button';
    const share = el('button', 'lc-mb-btn lc-mb-cta', 'Share'); share.type = 'button';
    const shade = el('div', 'lc-nav-shade'); shade.id = 'lcNavShade';
    const close = () => { document.body.classList.remove('lc-menu-open'); menu.setAttribute('aria-expanded', 'false'); };
    menu.onclick = () => { const open = !document.body.classList.contains('lc-menu-open'); document.body.classList.toggle('lc-menu-open', open); menu.setAttribute('aria-expanded', String(open)); };
    shade.onclick = close;
    view.onclick = () => { const v = byId('floatingClientView'); if (v) v.click(); syncView(); };
    share.onclick = () => { const s = byId('lcShare'); if (s) s.click(); };
    // Any menu action closes the sheet on phones.
    nav.addEventListener('click', e => { if (e.target.closest('button')) setTimeout(close, 0); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    bar.append(menu, view, share);
    document.body.append(shade, bar);
    function syncView() { const ed = byId('editor'); view.textContent = ed && ed.hidden ? 'Edit' : 'Client view'; }
    const ed = byId('editor'); if (ed) new MutationObserver(syncView).observe(ed, { attributes: true, attributeFilter: ['hidden'] });
    syncView();
  }

  // Status toast: show each new message for a few seconds, then fade it out.
  let toastTimer = null;
  function watchNotice(n) {
    const show = () => { n.classList.remove('lc-toast-hide'); clearTimeout(toastTimer); toastTimer = setTimeout(() => n.classList.add('lc-toast-hide'), 5000); };
    new MutationObserver(show).observe(n, { childList: true, characterData: true, subtree: true });
    show();
  }
  const existing = byId('outputNotice');
  if (existing) watchNotice(existing);
  else {
    const mo2 = new MutationObserver(() => { const n = byId('outputNotice'); if (n) { mo2.disconnect(); watchNotice(n); } });
    mo2.observe(document.body, { childList: true });
  }

  // ---------- "Copy from another option" at the top of each scenario ----------
  // Fills the scenario you're editing with every input and fee from another option (keeps its name).
  // Lives at the top of the scenario, away from Add Scenario in the left menu, with an Undo.
  let lastCopy = null; // { index, before, from }
  function copyBar() {
    const form = byId('form');
    if (!form || typeof state === 'undefined' || !state || !Array.isArray(state.scenarios)) return;
    form.querySelector('.lc-copy-from')?.remove();
    if (state.scenarios.length < 2) return;
    const current = state.scenarios[active];
    const bar = el('div', 'lc-copy-from');
    const label = el('label', 'lc-copy-label');
    label.append(el('span', 'lc-copy-title', 'Fill this option from another one'));
    const sel = el('select'); sel.setAttribute('aria-label', 'Option to copy from');
    sel.append(new Option('Choose an option…', ''));
    state.scenarios.forEach((x, i) => { if (i !== active) sel.append(new Option(x.name || 'Option ' + (i + 1), String(i))); });
    label.append(sel);
    const go = el('button', 'lc-copy-go', 'Copy into “' + (current.name || 'this option') + '”'); go.type = 'button'; go.disabled = true;
    sel.onchange = () => { go.disabled = sel.value === ''; };
    go.onclick = () => {
      const from = Number(sel.value);
      if (!Number.isInteger(from) || from === active || !state.scenarios[from]) return;
      if (typeof capturePendingScenarioInputs === 'function' && !capturePendingScenarioInputs()) return;
      const before = structuredClone(state.scenarios[active]);
      const copy = structuredClone(state.scenarios[from]);
      copy.name = before.name;
      state.scenarios[active] = copy;
      state.sample = false;
      try { templateUndo = null; } catch {}
      lastCopy = { index: active, before, from: state.scenarios[from].name };
      refresh();
    };
    bar.append(label, go);
    const hint = el('p', 'lc-copy-hint', 'Copies every input and fee, then you change only what’s different. This option keeps its name.');
    bar.append(hint);
    if (lastCopy && lastCopy.index === active) {
      const done = el('div', 'lc-copy-done');
      done.append(el('span', '', '✓ Copied everything from “' + lastCopy.from + '”.'));
      const undo = el('button', 'lc-copy-undo', 'Undo'); undo.type = 'button';
      undo.onclick = () => { if (lastCopy) { state.scenarios[lastCopy.index] = lastCopy.before; lastCopy = null; refresh(); } };
      done.append(undo);
      bar.append(done);
    } else if (lastCopy && lastCopy.index !== active) lastCopy = null;
    form.prepend(bar);
  }
  if (typeof renderEditor === 'function') {
    const originalEditor = renderEditor;
    // eslint-disable-next-line no-global-assign
    renderEditor = function () { const out = originalEditor.apply(this, arguments); try { copyBar(); } catch {} return out; };
    try { copyBar(); } catch {}
  }

  if (!arrange()) {
    const mo = new MutationObserver(() => { if (arrange()) mo.disconnect(); });
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();
