// Connects the LoanClarity tool to the loan officer's account:
//   - LO branding from their profile (replaces the old hard-coded branding)
//   - Save / open / delete comparisons in the account
//   - Read-only borrower share links (/view#<token>)
//   - Closing-cost templates synced to the account
// Uses globals from the tool scripts: $, state, active, valid, addPrepaidRows, populate,
// finishComparisonSetup, comparisonStarted, setClientPreview (optional), prepareOutput, outputNotice,
// userTemplates, hiddenBuiltinTemplates, validTemplate, TEMPLATE_KEY, HIDDEN_TEMPLATE_KEY.
(function () {
  const { client } = window.LC;
  const FORMAT = 'dtl-comparison-v1';
  let profile = null, branding = null, currentId = null, currentTitle = '';

  // ---------- helpers ----------
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
    }
    kids.flat().forEach(k => n.append(k));
    return n;
  };
  const notice = msg => { try { outputNotice(msg); } catch { const s = $('status'); if (s) s.textContent = msg; } };
  const fmtDate = iso => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const initials = s => (s || 'LC').split(/\s+/).filter(Boolean).slice(0, 3).map(w => w[0].toUpperCase()).join('') || 'LC';

  function logoUrl(path) {
    if (!path) return '';
    return client.storage.from('logos').getPublicUrl(path).data.publicUrl;
  }

  function brandingFromProfile(p) {
    return {
      full_name: p.full_name || '', nmls_id: p.nmls_id || '', title: p.title || '',
      company_name: p.company_name || '', company_nmls: p.company_nmls || '',
      phone: p.phone || '', contact_email: p.contact_email || '', website: p.website || '',
      tagline: p.tagline || '', logo_url: logoUrl(p.logo_path), disclosures: p.disclosures || '',
      headshot_url: logoUrl(p.headshot_path), brand_color: p.brand_color || '', brand_accent: p.brand_accent || ''
    };
  }

  const HEX = /^#[0-9a-fA-F]{6}$/;
  function applyColors(b) {
    const root = document.documentElement.style;
    if (b && HEX.test(b.brand_color || '')) root.setProperty('--navy', b.brand_color);
    else root.removeProperty('--navy');
    if (b && HEX.test(b.brand_accent || '')) root.setProperty('--gold', b.brand_accent); else root.removeProperty('--gold');
  }

  // "Your loan officer" card: shown in the LO's client view, the PDF and borrower share links.
  function renderAdvisorCard(b) {
    const old = document.getElementById('lcAdvisorCard');
    if (old) old.remove();
    if (!b || !(b.full_name || b.company_name)) return;
    const card = el('section', { id: 'lcAdvisorCard', class: 'lc-advisor-card', 'aria-label': 'Your loan officer' });
    if (b.headshot_url) card.append(el('img', { class: 'lc-advisor-photo', src: b.headshot_url, alt: b.full_name || 'Loan officer' }));
    else if (b.full_name) card.append(el('div', { class: 'lc-advisor-photo lc-advisor-initials', 'aria-hidden': 'true', text: initials(b.full_name).slice(0, 2) }));
    const info = el('div', { class: 'lc-advisor-info' });
    info.append(el('div', { class: 'lc-advisor-eyebrow', text: 'Your loan officer' }));
    if (b.full_name) info.append(el('strong', { class: 'lc-advisor-name', text: b.full_name + (b.title ? ', ' + b.title : '') }));
    const id = [];
    if (b.nmls_id) id.push('NMLS #' + b.nmls_id);
    if (b.company_name) id.push(b.company_name + (b.company_nmls ? ' · NMLS #' + b.company_nmls : ''));
    if (id.length) info.append(el('div', { class: 'lc-advisor-line', text: id.join(' · ') }));
    const links = [];
    if (b.phone) links.push(el('a', { href: 'tel:' + b.phone.replace(/[^0-9+]/g, ''), text: b.phone }));
    if (b.contact_email) links.push(el('a', { href: 'mailto:' + b.contact_email, text: b.contact_email }));
    if (b.website) links.push(el('a', { href: b.website, target: '_blank', rel: 'noopener', text: b.website.replace(/^https?:\/\//i, '').replace(/\/$/, '') }));
    if (links.length) { const line = el('div', { class: 'lc-advisor-line' }); links.forEach((x, i) => { if (i) line.append(' · '); line.append(x); }); info.append(line); }
    if (b.tagline) info.append(el('div', { class: 'lc-advisor-tagline', text: b.tagline }));
    // One-tap contact buttons (screen only; the printed copy keeps the text line above).
    const acts = el('div', { class: 'lc-advisor-actions' });
    const tel = b.phone ? b.phone.replace(/[^0-9+]/g, '') : '';
    if (tel) acts.append(el('a', { class: 'lc-act lc-act-primary', href: 'tel:' + tel, text: 'Call' }), el('a', { class: 'lc-act', href: 'sms:' + tel, text: 'Text' }));
    if (b.contact_email) acts.append(el('a', { class: 'lc-act', href: 'mailto:' + b.contact_email, text: 'Email' }));
    if (b.website) acts.append(el('a', { class: 'lc-act', href: b.website, target: '_blank', rel: 'noopener', text: 'Website' }));
    if (acts.children.length) info.append(acts);
    card.append(info);
    window.LC.branding = b;
    document.dispatchEvent(new CustomEvent('lc:branding', { detail: b }));
    const intro = document.querySelector('main .intro');
    if (intro) intro.after(card); else { const m = document.querySelector('main'); if (m) m.prepend(card); }
    const eyebrow = intro && intro.querySelector('.eyebrow');
    if (eyebrow && b.company_name) eyebrow.textContent = b.company_name.toUpperCase();
  }

  // Licensing line (LO + company NMLS, NMLS Consumer Access) and the LO's own required disclosures.
  function renderCompliance(b) {
    const lic = $('lcLicensing'), extra = $('lcDisclosures');
    if (lic) {
      lic.replaceChildren();
      const parts = [];
      if (b.full_name) parts.push(b.full_name + (b.nmls_id ? ', NMLS #' + b.nmls_id : ''));
      if (b.company_name) parts.push(b.company_name + (b.company_nmls ? ', NMLS #' + b.company_nmls : ''));
      if (parts.length) lic.append(parts.join(' · ') + '. ');
      lic.append('For licensing information, go to: ', el('a', { href: 'https://www.nmlsconsumeraccess.org', target: '_blank', rel: 'noopener', text: 'www.nmlsconsumeraccess.org' }));
    }
    if (extra) { extra.textContent = (b.disclosures || '').trim(); extra.hidden = !extra.textContent; }
  }


  // Trim empty margins (transparent or near-white) around a logo so it fills its space.
  // Returns a PNG/JPEG blob URL, or null if nothing to trim or the image can't be read.
  async function trimmedImage(src) {
    try {
      const img = new Image(); img.crossOrigin = 'anonymous'; img.src = src;
      await img.decode();
      const max = 1200, scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h).data;
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, a = d[i + 3];
        if (a > 16 && !(d[i] > 242 && d[i + 1] > 242 && d[i + 2] > 242)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < 0) return null;
      const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03);
      x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
      const tw = x1 - x0 + 1, th = y1 - y0 + 1;
      if (tw > w * 0.92 && th > h * 0.92) return null;
      const out = document.createElement('canvas'); out.width = tw; out.height = th;
      out.getContext('2d').drawImage(c, x0, y0, tw, th, 0, 0, tw, th);
      const blob = await new Promise(r => out.toBlob(r, 'image/png'));
      return blob ? URL.createObjectURL(blob) : null;
    } catch { return null; }
  }

  function applyBranding(b) {
    if (!b) return;
    applyColors(b);
    renderAdvisorCard(b);
    renderCompliance(b);
    const mark = $('lcMark'), company = $('lcCompany'), sub = $('lcSubline');
    if (mark) {
      mark.textContent = '';
      if (b.logo_url) {
        mark.classList.add('lc-logo-mark');
        document.body.classList.add('lc-branded');
        const logo = el('img', { src: b.logo_url, alt: (b.company_name || b.full_name || 'Logo') });
        mark.append(logo);
        trimmedImage(b.logo_url).then(u => { if (u) logo.src = u; });
      }
      else { mark.classList.remove('lc-logo-mark'); mark.textContent = initials(b.company_name || b.full_name); }
    }
    if (company) company.textContent = (b.company_name || b.full_name || '').toUpperCase();
    if (sub) {
      const bits = [];
      if (b.company_name && b.full_name) bits.push(b.full_name);
      if (b.nmls_id) bits.push('NMLS #' + b.nmls_id);
      if (b.company_nmls) bits.push('Company NMLS #' + b.company_nmls);
      sub.textContent = bits.join(' · ') || b.tagline || '';
    }
  }

  function advisorLine(b) {
    if (!b || !b.full_name) return '';
    return b.full_name + (b.nmls_id ? ' · NMLS #' + b.nmls_id : '');
  }

  // Same checks the tool uses when opening a saved comparison file.
  function readComparison(x) {
    if (x && x.format === FORMAT && Array.isArray(x.state && x.state.scenarios)) {
      x.state.scenarios.forEach(s => {
        if (s.points === undefined) s.points = 0;
        if (s.taxMode === undefined) s.taxMode = 'dollars';
        if (s.taxPercent === undefined) s.taxPercent = s.price > 0 ? s.tax / s.price * 100 : 0;
      });
    }
    if (!x || x.format !== FORMAT || !valid(x.state)) throw Error('Invalid comparison');
    return x.state;
  }

  function openState(st) {
    state = st;
    state.transaction = state.transaction || 'purchase';
    state.scenarios.forEach(addPrepaidRows);
    active = 0;
    populate();
    if (typeof finishComparisonSetup === 'function') finishComparisonSetup();
  }

  function currentPayload() {
    if (!prepareOutput()) return null;
    if (state.sample) { notice('Start a new comparison first. The sample can’t be saved.'); return null; }
    if (!valid(state)) { notice('This comparison has an entry that needs correcting before it can be saved.'); return null; }
    return { format: FORMAT, state: structuredClone(state) };
  }

  function defaultTitle() {
    const who = (state.client || '').trim() || 'Borrower';
    return (who + ' · ' + (state.transaction === 'refinance' ? 'Refinance' : 'Purchase')).slice(0, 160);
  }

  // ======================= Borrower (public) view =======================
  async function sharedView() {
    document.body.classList.add('lc-shared');
    const token = decodeURIComponent(location.hash.slice(1));
    const fail = msg => {
      const main = document.querySelector('main');
      if (main) main.replaceChildren(el('section', { class: 'lc-share-missing' },
        el('h1', { text: 'This comparison isn’t available' }),
        el('p', { text: msg })));
      document.documentElement.classList.remove('lc-locked');
    };
    if (!/^[0-9a-f]{48}$/.test(token)) return fail('The link looks incomplete. Please use the full link your loan officer sent you.');
    const { data, error } = await client.rpc('get_shared_comparison', { share_token: token });
    if (error) return fail('We couldn’t load this comparison right now. Please try again in a moment.');
    if (!data) return fail('This link was turned off. Please contact your loan officer for a new one.');
    if (!renderShared(data, false)) return fail('This comparison couldn’t be displayed. Please contact your loan officer.');
    document.documentElement.classList.remove('lc-locked');
    startLiveUpdates(token, data.version);
    alertLoanOfficer(token);
  }

  // Tell the loan officer their borrower opened the link: once per open (a refresh in the same tab doesn't count),
  // and never when the person viewing is signed in to LoanClarity (e.g. the LO checking their own link).
  async function alertLoanOfficer(token) {
    try {
      const k = 'lc-opened:' + token;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
      const { data: s } = await client.auth.getSession();
      if (s && s.session) return;
      await client.functions.invoke('notify-view', { body: { token } });
    } catch {}
  }

  function renderShared(data, isUpdate) {
    try {
      const st = readComparison(data.comparison);
      const y = window.scrollY;
      try { comparisonStarted = true; $('comparisonSetup').close(); } catch {}
      openState(st);
      if (typeof setClientPreview === 'function') setClientPreview(true);
      else { const ed = $('editor'); if (ed) ed.hidden = true; try { renderResults(); } catch {} }
      const b = data.branding || {};
      branding = { ...b, logo_url: logoUrl(b.logo_path), headshot_url: logoUrl(b.headshot_path) };
      applyBranding(branding);
      addBorrowerBar(branding);
      setUpdatedStamp(data.updated_at, isUpdate);
      document.title = 'Your loan options' + (branding.company_name ? ' | ' + branding.company_name : '');
      if (isUpdate) window.scrollTo(0, y);
      return true;
    } catch { return false; }
  }

  function setUpdatedStamp(iso, justChanged) {
    let stamp = $('lcUpdated');
    if (!stamp) {
      stamp = el('div', { id: 'lcUpdated', class: 'lc-updated', role: 'status', 'aria-live': 'polite' });
      const anchor = document.querySelector('main');
      if (anchor) anchor.prepend(stamp);
    }
    const when = new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    stamp.textContent = (justChanged ? 'Updated just now by your loan officer · ' : 'Last updated ') + when;
    stamp.classList.toggle('lc-updated-new', !!justChanged);
  }

  // Check for changes every 45 seconds while the borrower has the page open.
  function startLiveUpdates(token, version) {
    let current = version, busyCheck = false;
    const check = async () => {
      if (busyCheck || document.hidden) return;
      busyCheck = true;
      try {
        const { data: v, error } = await client.rpc('get_shared_version', { share_token: token });
        if (!error && v === null) {
          const main = document.querySelector('main');
          if (main) main.replaceChildren(el('section', { class: 'lc-share-missing' }, el('h1', { text: 'This comparison isn’t available' }), el('p', { text: 'Your loan officer turned off this link. Please contact them for an updated comparison.' })));
          clearInterval(timer); return;
        }
        if (!error && v && v !== current) {
          const { data } = await client.rpc('get_shared_comparison', { share_token: token });
          if (data && renderShared(data, true)) current = data.version;
        }
      } finally { busyCheck = false; }
    };
    const timer = setInterval(check, 5000); // borrower page checks for changes every 5 seconds while visible
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }

  function addBorrowerBar(b) {
    const header = document.querySelector('header');
    if (!header) return;
    const old = header.querySelector('.lc-borrower-bar');
    if (old) old.remove();
    const contact = el('div', { class: 'lc-contact' });
    const photo = b && b.headshot_url ? el('img', { class: 'lc-headshot', src: b.headshot_url, alt: b.full_name || 'Loan officer' }) : null;
    if (b && b.full_name) contact.append(el('strong', { text: b.full_name + (b.title ? ', ' + b.title : '') }));
    const bits = [];
    if (b && b.phone) bits.push(el('a', { href: 'tel:' + b.phone.replace(/[^0-9+]/g, ''), text: b.phone }));
    if (b && b.contact_email) bits.push(el('a', { href: 'mailto:' + b.contact_email, text: b.contact_email }));
    if (bits.length) { const line = el('span'); bits.forEach((x, i) => { if (i) line.append(' · '); line.append(x); }); contact.append(line); }
    const print = el('button', { type: 'button', class: 'primary', text: 'Print / Save PDF', onclick: () => window.print() });
    header.append(el('div', { class: 'lc-borrower-bar' }, ...(photo ? [photo] : []), contact, print));
  }

  // ======================= Loan officer (signed in) =======================
  async function loadProfile(userId) {
    const { data } = await client.from('profiles').select('*').eq('id', userId).maybeSingle();
    profile = data || null;
    if (!profile) return;
    // First login: send the loan officer to the setup page until it has been completed once.
    if (!profile.setup_completed_at) { location.replace('/account?setup=1'); return; }
    // Billing: without a trial, paid plan or comped account, send the LO to choose a plan. Fails open on errors.
    if (window.LC_CONFIG && window.LC_CONFIG.BILLING_ENABLED) {
      try { const { data: bill, error: be } = await client.rpc('billing_status'); if (!be && bill && bill.access === false) { location.replace('/account?billing=required'); return; } } catch {}
    }
    branding = brandingFromProfile(profile);
    applyBranding(branding);
    const line = advisorLine(branding);
    if (line && (!state.advisor || state.sample)) { state.advisor = line; const a = $('advisor'); if (a) a.value = line; }
  }

  // ---------- Templates synced to the account ----------
  let syncTimer = null, applyingCloud = false, templateUserId = null;
  function scheduleTemplateSync() {
    if (applyingCloud || !templateUserId) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
      const { error } = await client.from('template_sets').upsert({
        owner_id: templateUserId,
        templates: userTemplates,
        hidden_builtins: hiddenBuiltinTemplates
      });
      if (error) notice('Templates are saved in this browser but could not be saved to your account. They will retry on your next change.');
    }, 600);
  }

  function watchTemplateStorage() {
    // The template code writes to browser storage in several places; mirror every write to the account.
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      original.call(this, key, value);
      if (this === localStorage && (key === TEMPLATE_KEY || key === HIDDEN_TEMPLATE_KEY)) scheduleTemplateSync();
    };
  }

  async function syncTemplates(userId) {
    templateUserId = userId;
    let owner = null;
    try { owner = localStorage.getItem('lc-template-owner'); } catch {}
    const { data, error } = await client.from('template_sets').select('templates, hidden_builtins').eq('owner_id', userId).maybeSingle();
    if (error) return;
    if (data) {
      applyingCloud = true;
      userTemplates = (Array.isArray(data.templates) ? data.templates : []).filter(validTemplate);
      hiddenBuiltinTemplates = (Array.isArray(data.hidden_builtins) ? data.hidden_builtins : []).filter(id => typeof id === 'string' && id.startsWith('builtin-'));
      try {
        localStorage.setItem(TEMPLATE_KEY, JSON.stringify(userTemplates));
        localStorage.setItem(HIDDEN_TEMPLATE_KEY, JSON.stringify(hiddenBuiltinTemplates));
        localStorage.setItem('lc-template-owner', userId);
      } catch {}
      applyingCloud = false;
      try { refresh(); if (typeof refreshSetupTemplates === 'function') refreshSetupTemplates(); } catch {}
    } else {
      // First sign-in on this browser: keep templates made before accounts existed,
      // but never copy another loan officer's templates from a shared computer.
      if (owner && owner !== userId) {
        applyingCloud = true; userTemplates = []; hiddenBuiltinTemplates = [];
        try { localStorage.setItem(TEMPLATE_KEY, '[]'); localStorage.setItem(HIDDEN_TEMPLATE_KEY, '[]'); } catch {}
        applyingCloud = false;
        try { refresh(); if (typeof refreshSetupTemplates === 'function') refreshSetupTemplates(); } catch {}
      }
      try { localStorage.setItem('lc-template-owner', userId); } catch {}
      scheduleTemplateSync();
    }
  }

  // ---------- Save / open / share ----------
  // Title follows the borrower name until the LO names the comparison themselves.
  let titleAuto = true, saveChain = Promise.resolve();
  function silentPayload() {
    try { ['client', 'property', 'advisor', 'date', 'notes'].forEach(k => { const f = $(k); if (f) state[k] = f.value; }); } catch {}
    if (state.sample || !valid(state)) return null;
    return { format: FORMAT, state: structuredClone(state) };
  }
  // All saves run one at a time, so a new comparison is created once, never twice.
  function saveToAccount({ asNew = false, silent = false } = {}) {
    const run = async () => {
      const payload = silent ? silentPayload() : currentPayload();
      if (!payload) return null;
      if (titleAuto || !currentTitle) currentTitle = defaultTitle();
      const row = { title: currentTitle, client_name: (state.client || '').slice(0, 160), data: payload };
      setSaveState('saving');
      let res;
      if (currentId && !asNew) res = await client.from('comparisons').update(row).eq('id', currentId).select('id, title, updated_at').single();
      else res = await client.from('comparisons').insert(row).select('id, title, updated_at').single();
      if (res.error) {
        setSaveState('error');
        if (!silent) notice('Couldn’t save to your account. Check your connection and try again. Your entries are still here.');
        return null;
      }
      currentId = res.data.id; currentTitle = res.data.title;
      setSaveState('saved');
      saveDraftNow();
      if (!silent) notice('Saved to your account: ' + currentTitle + '.');
      return currentId;
    };
    const p = saveChain.then(run, run);
    saveChain = p.catch(() => null);
    return p;
  }

  // ---------- Automatic save to the account (any device) ----------
  let cloudTimer = null, cloudDirty = false;
  function scheduleCloudSave() {
    if (typeof comparisonStarted === 'undefined' || !comparisonStarted || state.sample) return;
    cloudDirty = true; setSaveState('pending');
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(async () => { cloudDirty = false; const ok = await saveToAccount({ silent: true }); if (!ok) { cloudDirty = true; setSaveState('error'); } }, 2500);
  }
  window.addEventListener('online', () => { if (cloudDirty) scheduleCloudSave(); });
  function setSaveState(kind) {
    const b = $('lcSaveState');
    if (!b) return;
    const t = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const text = { saving: 'Saving…', pending: 'Saving…', saved: 'Saved to your account · ' + t, error: 'Not saved yet. Will retry; your work is safe on this computer.' }[kind] || '';
    b.textContent = text; b.className = 'lc-save-state lc-save-' + kind;
  }

  const shareUrl = token => location.origin + '/view#' + token;

  // Reuse the comparison's existing link so the borrower only ever needs one.
  async function getShareLink(comparisonId) {
    const existing = await client.from('share_links').select('token').eq('comparison_id', comparisonId).is('revoked_at', null).maybeSingle();
    if (!existing.error && existing.data) return { url: shareUrl(existing.data.token), isNew: false };
    const { data, error } = await client.from('share_links').insert({ comparison_id: comparisonId }).select('token').single();
    if (error) { notice('Couldn’t create a share link. Please try again.'); return null; }
    return { url: shareUrl(data.token), isNew: true };
  }

  // ---------- "My comparisons" dialog ----------
  let dialog;
  function buildDialog() {
    dialog = el('dialog', { id: 'lcLibrary', class: 'lc-dialog', 'aria-labelledby': 'lcLibTitle' });
    document.body.append(dialog);
    dialog.addEventListener('click', e => { if (e.target === dialog && comparisonStarted) dialog.close(); });
    // Esc always closes it; with nothing open yet, the sample comparison stays on screen behind it.
  }

  function showShareResult(link) {
    const input = el('input', { type: 'text', readonly: '', value: link.url, 'aria-label': 'Share link' });
    const copy = el('button', { type: 'button', class: 'primary', text: 'Copy link', onclick: async () => {
      try { await navigator.clipboard.writeText(link.url); copy.textContent = 'Copied'; } catch { input.select(); copy.textContent = 'Press Ctrl+C to copy'; }
    } });
    dialog.replaceChildren(
      el('h2', { id: 'lcLibTitle', text: 'Share with your borrower' }),
      el('p', { text: link.isNew
        ? 'Send this link by text or email. It’s a live, read-only view with your name and contact info.'
        : 'This comparison already has a live link. Your borrower’s page now shows what you just saved.' }),
      el('div', { class: 'lc-share-row' }, input, copy),
      el('p', { class: 'lc-small', text: 'This same link stays up to date for your borrower as your changes save, even if they already have it open. You can turn the link off any time in My comparisons.' }),
      el('div', { class: 'lc-dialog-actions' }, el('button', { type: 'button', text: 'Done', onclick: () => dialog.close() }))
    );
    if (!dialog.open) dialog.showModal();
    input.select();
  }

  async function shareCurrent() {
    const id = await saveToAccount();
    if (!id) return;
    const link = await getShareLink(id);
    if (link) showShareResult(link);
  }

  async function openLibrary(opts = {}) {
    const home = !!opts.home || (typeof comparisonStarted !== 'undefined' && !comparisonStarted);
    dialog.classList.toggle('lc-home', home);
    if (!dialog.open) dialog.showModal();
    dialog.replaceChildren(el('h2', { id: 'lcLibTitle', text: 'My comparisons' }), el('p', { text: 'Loading…' }));
    const [{ data: rows, error }, { data: links }] = await Promise.all([
      client.from('comparisons').select('id, title, client_name, updated_at').order('updated_at', { ascending: false }).limit(200),
      client.from('share_links').select('id, token, comparison_id, view_count, last_viewed_at').is('revoked_at', null).limit(500)
    ]);
    if (error) { dialog.replaceChildren(el('h2', { text: 'My comparisons' }), el('p', { text: 'Couldn’t load your comparisons. Check your connection and try again.' }), el('div', { class: 'lc-dialog-actions' }, el('button', { type: 'button', text: 'Close', onclick: () => dialog.close() }))); return; }

    const activeLinks = links || [];
    const list = el('div', { class: 'lc-lib-list' });
    if (!rows.length) list.append(el('p', { class: 'lc-small', text: home ? 'No comparisons yet. Click “New comparison” to build your first one. It saves to your account automatically.' : 'No saved comparisons yet. Your comparisons save to your account automatically as you work.' }));
    rows.forEach(r => {
      const myLink = activeLinks.find(l => l.comparison_id === r.id);
      const del = el('button', { type: 'button', text: 'Delete' });
      del.addEventListener('click', async () => {
        if (del.dataset.armed !== '1') { del.dataset.armed = '1'; del.textContent = 'Confirm delete'; del.classList.add('lc-danger'); return; }
        del.disabled = true;
        const { error: e } = await client.from('comparisons').delete().eq('id', r.id);
        if (e) { del.textContent = 'Couldn’t delete'; return; }
        if (r.id === currentId) { currentId = null; currentTitle = ''; }
        openLibrary();
      });
      const open = el('button', { type: 'button', class: 'primary', text: 'Open', onclick: async () => {
        const d = readDraft();
        if (d && d.currentId === r.id && d.savedAt && new Date(d.savedAt) > new Date(r.updated_at)) {
          // This computer has newer, not-yet-uploaded changes to this comparison: use them.
          if (restoreDraft()) { dialog.close(); scheduleCloudSave(); return; }
        }
        const { data: full, error: e } = await client.from('comparisons').select('id, title, data').eq('id', r.id).single();
        if (e) return notice('Couldn’t open that comparison. Please try again.');
        try { const st = readComparison(full.data); try { $('comparisonSetup').close(); } catch {} openState(st); currentId = full.id; currentTitle = full.title; titleAuto = full.title === defaultTitle(); saveDraftNow(); setSaveState('saved'); dialog.close(); notice('Opened: ' + full.title + '.'); }
        catch { notice('That comparison couldn’t be opened. It may be from an older version.'); }
      } });
      const linkInfo = el('div', { class: 'lc-small' });
      if (myLink) {
        linkInfo.append('Live link · ' + myLink.view_count + (myLink.view_count === 1 ? ' view' : ' views') + (myLink.last_viewed_at ? ' · last viewed ' + fmtDate(myLink.last_viewed_at) : '') + ' ');
        linkInfo.append(el('button', { type: 'button', class: 'lc-link-btn', text: 'Copy link', onclick: async ev => {
          try { await navigator.clipboard.writeText(shareUrl(myLink.token)); ev.target.textContent = 'Copied'; } catch { ev.target.textContent = shareUrl(myLink.token); }
        } }));
        linkInfo.append(el('button', { type: 'button', class: 'lc-link-btn', text: 'Turn off link', onclick: async ev => {
          if (ev.target.dataset.armed !== '1') { ev.target.dataset.armed = '1'; ev.target.textContent = 'Confirm: turn off link'; return; }
          ev.target.disabled = true;
          await client.from('share_links').update({ revoked_at: new Date().toISOString() }).eq('id', myLink.id);
          openLibrary();
        } }));
      }
      list.append(el('div', { class: 'lc-lib-row' + (r.id === currentId ? ' lc-current' : '') },
        el('div', {}, el('strong', { text: r.title }), el('div', { class: 'lc-small', text: (r.client_name ? r.client_name + ' · ' : '') + 'Updated ' + fmtDate(r.updated_at) }), linkInfo),
        el('div', { class: 'lc-lib-actions' }, open, del)));
    });

    const named = () => { const v = titleInput.value.trim(); titleAuto = !v || v === defaultTitle(); currentTitle = v || defaultTitle(); };
    const titleInput = el('input', { type: 'text', maxlength: '160', value: currentTitle || defaultTitle(), 'aria-label': 'Comparison name' });
    const saveBtn = el('button', { type: 'button', class: 'primary', text: currentId ? 'Save name' : 'Save current comparison', onclick: async () => { named(); if (await saveToAccount()) openLibrary(); } });
    const saveNew = el('button', { type: 'button', text: 'Save a copy', onclick: async () => { named(); if (await saveToAccount({ asNew: true })) openLibrary(); } });
    const share = el('button', { type: 'button', text: 'Share current with borrower', onclick: shareCurrent });

    if (home) {
      const first = (profile && profile.full_name ? profile.full_name.split(/\s+/)[0] : '');
      const newBtn = el('button', { type: 'button', class: 'primary lc-big', text: '+ New comparison', onclick: () => { dialog.close(); openComparisonSetup(); } });
      const d = readDraft();
      const resume = d && !d.currentId && d.state && !d.state.sample
        ? el('button', { type: 'button', text: 'Continue unsaved comparison' + (d.state.client ? ' for ' + d.state.client : ''), onclick: () => { if (restoreDraft()) dialog.close(); } }) : '';
      dialog.replaceChildren(
        el('button', { type: 'button', class: 'lc-dialog-x', 'aria-label': 'Close', title: 'Close', text: '×', onclick: () => dialog.close() }),
        el('h2', { id: 'lcLibTitle', text: first ? 'Welcome back, ' + first : 'My comparisons' }),
        el('p', { text: 'Start a new comparison or open one you’re working on. Everything saves to your account automatically, so you can pick up on any computer.' }),
        el('div', { class: 'lc-home-actions' }, newBtn, resume),
        el('h3', { text: 'Your comparisons' }),
        list,
        el('div', { class: 'lc-dialog-actions' },
          el('div', { class: 'lc-file-actions' }, 'Have a backup file?',
            el('button', { type: 'button', text: 'Open file', onclick: () => { $('load').click(); } })),
          el('button', { type: 'button', text: comparisonStarted ? 'Back to current comparison' : 'Close', onclick: () => dialog.close() })));
      return;
    }
    dialog.replaceChildren(
      el('h2', { id: 'lcLibTitle', text: 'My comparisons' }),
      el('p', { text: 'Your comparisons save to your account automatically as you work, and are available on any computer you sign in from.' }),
      el('div', { class: 'lc-save-row' }, el('label', {}, 'Name this comparison', titleInput), saveBtn, currentId ? saveNew : '', share),
      el('div', { class: 'lc-home-actions' }, el('button', { type: 'button', text: '+ New comparison', onclick: () => { dialog.close(); openComparisonSetup(); } })),
      el('h3', { text: 'Your comparisons' }),
      list,
      el('div', { class: 'lc-dialog-actions' },
        el('div', { class: 'lc-file-actions' }, 'Backup file:',
          el('button', { type: 'button', text: 'Download', onclick: () => { dialog.close(); $('save').click(); } }),
          el('button', { type: 'button', text: 'Open', onclick: () => { dialog.close(); $('load').click(); } })),
        el('button', { type: 'button', text: 'Close', onclick: () => dialog.close() }))
    );
  }

  function addToolbarButtons() {
    const save = $('save'), load = $('load');
    if (!save || !load) return;
    // File download/open still work, but live in "My comparisons" to keep the toolbar short.
    save.hidden = true;
    load.hidden = true;
    const quickSave = el('button', { type: 'button', id: 'lcSave', text: 'Save now', onclick: () => saveToAccount() });
    const lib = el('button', { type: 'button', id: 'lcLibraryBtn', text: 'My comparisons', onclick: openLibrary });
    const share = el('button', { type: 'button', id: 'lcShare', text: 'Share with borrower', onclick: shareCurrent });
    save.before(quickSave, lib, share);
    quickSave.after(el('span', { id: 'lcSaveState', class: 'lc-save-state', role: 'status', 'aria-live': 'polite' }));
    // Starting a new comparison means the next save is a new record.
    const form = $('setupForm');
    if (form) form.addEventListener('submit', () => { currentId = null; currentTitle = ''; titleAuto = true; setTimeout(scheduleCloudSave, 0); }, true);
  }

  // Let the setup dialog open a saved comparison from the account too.
  function addSetupOpenFromAccount() {
    const fileBtn = $('setupOpen');
    if (!fileBtn) return;
    fileBtn.textContent = 'Open file';
    fileBtn.before(el('button', { type: 'button', text: 'Open from my account', onclick: () => { openLibrary(); } }));
  }

  // ---------- Keep work in progress through refresh / closing the tab ----------
  // The open comparison is saved in this browser (per loan officer) on every change and restored
  // on the next load, so a refresh never sends the LO back to an empty setup screen.
  const DRAFT_PREFIX = 'lc-draft-v1:';
  let draftKey = null, draftTimer = null;
  function saveDraftNow() {
    if (!draftKey || typeof comparisonStarted === 'undefined' || !comparisonStarted) return;
    try {
      const editor = $('editor');
      localStorage.setItem(draftKey, JSON.stringify({ state, active, currentId, currentTitle, titleAuto,
        editorHidden: editor ? editor.hidden : true, savedAt: new Date().toISOString() }));
    } catch {}
  }
  function scheduleDraft(e) {
    clearTimeout(draftTimer); draftTimer = setTimeout(saveDraftNow, 400);
    // Ignore clicks inside our own dialogs and the toolbar; they don't change the comparison.
    if (e && e.target && e.target.closest && e.target.closest('#lcLibrary, #lcAccount, header .actions')) return;
    if (e && e.type === 'click' && !(e.target.closest && e.target.closest('main, #editor, .floating-navigation'))) return;
    scheduleCloudSave();
  }
  function flushDraft() {
    // A field still being typed in only updates the comparison when it loses focus.
    try { const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); } catch {}
    clearTimeout(draftTimer); saveDraftNow();
  }
  function readDraft() { try { return JSON.parse(localStorage.getItem(draftKey) || 'null'); } catch { return null; } }
  function restoreDraft() {
    const d = readDraft();
    if (!d || !d.state || !valid(d.state)) return false;
    try { $('comparisonSetup').close(); } catch {}
    openState(d.state);
    currentId = d.currentId || null; currentTitle = d.currentTitle || ''; titleAuto = d.titleAuto !== false;
    if (Number.isInteger(d.active) && d.active >= 0 && d.active < state.scenarios.length) { active = d.active; refresh(); }
    if (d.editorHidden) { const ed = $('editor'), t = $('editToggle'); if (ed) ed.hidden = true; if (t) t.textContent = 'Edit scenarios'; try { renderResults(); } catch {} }
    window.scrollTo(0, 0);
    notice('Restored the comparison you were working on.');
    if (!currentId) scheduleCloudSave();
    return true;
  }
  function watchDraft(userId) {
    draftKey = DRAFT_PREFIX + userId;
    ['input', 'change', 'click', 'drop'].forEach(ev => document.addEventListener(ev, scheduleDraft, true));
    window.addEventListener('beforeunload', flushDraft);
    window.addEventListener('pagehide', flushDraft);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flushDraft(); });
  }

  async function signedIn() {
    const session = await window.LC.sessionReady;
    if (!session) return;
    watchDraft(session.user.id);
    // Refreshing this tab picks up right where you were; a new sign-in or new tab starts on My comparisons.
    let sameTab = false;
    try { sameTab = sessionStorage.getItem('lc-tab') === '1'; sessionStorage.setItem('lc-tab', '1'); } catch {}
    const restored = sameTab && restoreDraft();
    watchTemplateStorage();
    buildDialog();
    addToolbarButtons();
    addSetupOpenFromAccount();
    await Promise.all([loadProfile(session.user.id), syncTemplates(session.user.id)]);
    if (!restored) { try { $('comparisonSetup').close(); } catch {} openLibrary({ home: true }); }
  }

  if (window.LC.shared) sharedView(); else signedIn();
})();
