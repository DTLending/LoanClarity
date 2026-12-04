(function () {
  const { client, cfg, setStatus, friendlyError, busy } = window.LC;
  const form = document.getElementById('profileForm');
  const pStatus = document.getElementById('profileStatus');
  const pwForm = document.getElementById('passwordForm');
  const pwStatus = document.getElementById('passwordStatus');
  const preview = document.getElementById('logoPreview');
  const fileInput = document.getElementById('logoFile');
  const removeBtn = document.getElementById('logoRemove');
  const FIELDS = ['full_name', 'title', 'nmls_id', 'company_name', 'company_nmls', 'phone', 'contact_email', 'website', 'tagline', 'disclosures'];
  const COLOR_DEFAULTS = { brand_color: '#122c44', brand_accent: '#aa7d36' };
  const hsPreview = document.getElementById('headshotPreview');
  const hsInput = document.getElementById('headshotFile');
  const hsRemove = document.getElementById('headshotRemove');
  let user = null, logoPath = null, headshotPath = null;
  const setupMode = new URLSearchParams(location.search).has('setup');
  const REQUIRED = { full_name: 'your full name', company_name: 'your company / brand name', nmls_id: 'your NMLS ID', company_nmls: 'your company NMLS ID', phone: 'a phone number', contact_email: 'an email for borrowers' };

  function formatPhone(value) {
    const match = value.trim().match(/^(?:\+?1[\s.-]*)?\(?([0-9]{3})\)?[\s.-]*([0-9]{3})[\s.-]*([0-9]{4})(\s*(?:ext\.?|x|#)\s*[0-9]+)?$/i);
    return match ? match[1] + '-' + match[2] + '-' + match[3] + (match[4] || '') : value;
  }
  function formatPhoneField() {
    const input = form.phone;
    const previous = input.value;
    const formatted = formatPhone(previous);
    if (formatted === previous) return;
    const start = input.selectionStart, end = input.selectionEnd;
    input.value = formatted;
    // Keep the caret beside the same digit when editing an existing number.
    const position = offset => {
      if (offset === previous.length) return formatted.length;
      let digits = (previous.slice(0, offset).match(/[0-9]/g) || []).length;
      if (/^\+?1/.test(previous) && (previous.match(/[0-9]/g) || []).length > 10) digits = Math.max(0, digits - 1);
      let i = 0;
      while (i < formatted.length && digits > 0) if (/[0-9]/.test(formatted[i++])) digits--;
      return i;
    };
    if (start !== null && end !== null) input.setSelectionRange(position(start), position(end));
  }
  form.phone.addEventListener('input', formatPhoneField);
  form.phone.addEventListener('blur', formatPhoneField);

  function showHeadshot(path) {
    hsPreview.replaceChildren();
    hsRemove.hidden = !path;
    if (!path) { hsPreview.textContent = 'No headshot yet'; return; }
    const img = document.createElement('img');
    img.alt = 'Your headshot';
    img.src = client.storage.from('logos').getPublicUrl(path).data.publicUrl + '?t=' + Date.now();
    hsPreview.append(img);
  }
  function setColors(c) { form.brand_color.value = c.brand_color; form.brand_accent.value = c.brand_accent; }
  document.getElementById('colorsBW').addEventListener('click', () => setColors({ brand_color: '#111111', brand_accent: '#555555' }));
  document.getElementById('colorsReset').addEventListener('click', () => setColors(COLOR_DEFAULTS));

  function showLogo(path) {
    preview.replaceChildren();
    removeBtn.hidden = !path;
    if (!path) { preview.textContent = 'No logo yet'; return; }
    const img = document.createElement('img');
    img.alt = 'Your logo';
    img.src = client.storage.from('logos').getPublicUrl(path).data.publicUrl + '?t=' + Date.now();
    preview.append(img);
  }

  document.getElementById('signOut').addEventListener('click', async () => {
    try { ['dtl-closing-cost-templates-v1', 'loan-clarity-hidden-builtins-v1', 'lc-template-owner'].forEach(k => localStorage.removeItem(k)); Object.keys(localStorage).filter(k => k.startsWith('lc-draft-v1:')).forEach(k => localStorage.removeItem(k)); } catch {}
    await client.auth.signOut();
    location.replace('/login?signedout=1');
  });

  client.auth.getSession().then(async ({ data }) => {
    if (!data || !data.session) return location.replace('/login?next=%2Faccount');
    user = data.session.user;
    document.documentElement.classList.remove('lc-locked');
    document.getElementById('accountEmail').textContent = user.email || '';
    const { data: p, error } = await client.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (error) return setStatus(pStatus, 'Couldn’t load your profile. Refresh to try again.', 'error');
    form.view_alerts.checked = !p || p.view_alerts !== false;
    if (p) { FIELDS.forEach(f => { form[f].value = p[f] || ''; }); logoPath = p.logo_path || null; headshotPath = p.headshot_path || null; }
    formatPhoneField();
    if (!form.contact_email.value) form.contact_email.value = user.email || '';
    if (setupMode || (p && !p.setup_completed_at)) {
      document.getElementById('setupWelcome').hidden = false;
      document.getElementById('profileIntro').hidden = true;
      document.getElementById('profileSave').textContent = 'Finish setup and open LoanClarity';
      document.body.classList.add('lc-setup');
    }
    setColors({ brand_color: (p && p.brand_color) || COLOR_DEFAULTS.brand_color, brand_accent: (p && p.brand_accent) || COLOR_DEFAULTS.brand_accent });
    showLogo(logoPath);
    showHeadshot(headshotPath);
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    formatPhoneField();
    const row = {};
    FIELDS.forEach(f => { row[f] = form[f].value.trim(); });
    const missing = Object.keys(REQUIRED).filter(f => !row[f]);
    if (missing.length) { form[missing[0]].focus(); return setStatus(pStatus, 'Please add ' + missing.map(f => REQUIRED[f]).join(', ') + '.', 'error'); }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.contact_email)) return setStatus(pStatus, 'Please enter a valid email for borrowers.', 'error');
    for (const f of ['nmls_id', 'company_nmls']) {
      if (row[f] && !/^\d{1,12}$/.test(row[f])) return setStatus(pStatus, 'NMLS IDs should be numbers only.', 'error');
      if (!row[f]) row[f] = null;
    }
    if (row.website && !/^https?:\/\//i.test(row.website)) row.website = 'https://' + row.website;
    for (const f of ['brand_color', 'brand_accent']) {
      const v = (form[f].value || '').toLowerCase();
      row[f] = /^#[0-9a-f]{6}$/.test(v) && v !== COLOR_DEFAULTS[f] ? v : null;
    }
    row.view_alerts = form.view_alerts.checked;
    busy(form, true);
    const finishing = document.body.classList.contains('lc-setup');
    if (finishing) row.setup_completed_at = new Date().toISOString();
    const { error } = await client.from('profiles').update(row).eq('id', user.id);
    busy(form, false);
    if (error) return setStatus(pStatus, 'Couldn’t save your profile. Please try again.', 'error');
    if (finishing) { setStatus(pStatus, 'All set! Opening LoanClarity…', 'ok'); return setTimeout(() => location.replace('/app'), 600); }
    setStatus(pStatus, 'Profile saved. New comparisons and share links will use it.', 'ok');
  });

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { fileInput.value = ''; return setStatus(pStatus, 'Choose a PNG, JPG or WebP image.', 'error'); }
    if (file.size > 1048576) { fileInput.value = ''; return setStatus(pStatus, 'That image is over 1 MB. Please choose a smaller file.', 'error'); }
    setStatus(pStatus, 'Uploading logo…');
    const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type];
    const path = user.id + '/logo-' + Date.now() + '.' + ext;
    const up = await client.storage.from('logos').upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) return setStatus(pStatus, 'Logo upload failed. Please try again.', 'error');
    const { error } = await client.from('profiles').update({ logo_path: path }).eq('id', user.id);
    if (error) return setStatus(pStatus, 'Logo uploaded but couldn’t be saved to your profile. Please try again.', 'error');
    const old = logoPath; logoPath = path; showLogo(path); fileInput.value = '';
    if (old) client.storage.from('logos').remove([old]);
    setStatus(pStatus, 'Logo saved.', 'ok');
  });

  removeBtn.addEventListener('click', async () => {
    if (!logoPath) return;
    const { error } = await client.from('profiles').update({ logo_path: null }).eq('id', user.id);
    if (error) return setStatus(pStatus, 'Couldn’t remove the logo. Please try again.', 'error');
    client.storage.from('logos').remove([logoPath]);
    logoPath = null; showLogo(null);
    setStatus(pStatus, 'Logo removed.', 'ok');
  });

  hsInput.addEventListener('change', async () => {
    const file = hsInput.files[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { hsInput.value = ''; return setStatus(pStatus, 'Choose a PNG, JPG or WebP image.', 'error'); }
    if (file.size > 1048576) { hsInput.value = ''; return setStatus(pStatus, 'That image is over 1 MB. Please choose a smaller file.', 'error'); }
    setStatus(pStatus, 'Uploading headshot…');
    const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type];
    const path = user.id + '/headshot-' + Date.now() + '.' + ext;
    const up = await client.storage.from('logos').upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) return setStatus(pStatus, 'Headshot upload failed. Please try again.', 'error');
    const { error } = await client.from('profiles').update({ headshot_path: path }).eq('id', user.id);
    if (error) return setStatus(pStatus, 'Headshot uploaded but couldn’t be saved to your profile. Please try again.', 'error');
    const old = headshotPath; headshotPath = path; showHeadshot(path); hsInput.value = '';
    if (old) client.storage.from('logos').remove([old]);
    setStatus(pStatus, 'Headshot saved.', 'ok');
  });

  hsRemove.addEventListener('click', async () => {
    if (!headshotPath) return;
    const { error } = await client.from('profiles').update({ headshot_path: null }).eq('id', user.id);
    if (error) return setStatus(pStatus, 'Couldn’t remove the headshot. Please try again.', 'error');
    client.storage.from('logos').remove([headshotPath]);
    headshotPath = null; showHeadshot(null);
    setStatus(pStatus, 'Headshot removed.', 'ok');
  });

  pwForm.addEventListener('submit', async e => {
    e.preventDefault();
    const password = pwForm.password.value;
    if (password.length < cfg.MIN_PASSWORD_LENGTH) return setStatus(pwStatus, 'Password must be at least ' + cfg.MIN_PASSWORD_LENGTH + ' characters.', 'error');
    if (password !== pwForm.confirm.value) return setStatus(pwStatus, 'Passwords don’t match.', 'error');
    busy(pwForm, true);
    const { error } = await client.auth.updateUser({ password });
    busy(pwForm, false);
    if (error) return setStatus(pwStatus, friendlyError(error), 'error');
    pwForm.reset();
    setStatus(pwStatus, 'Password updated.', 'ok');
  });
})();
