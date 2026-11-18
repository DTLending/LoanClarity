(function () {
  const { client, cfg, setStatus, friendlyError, busy } = window.LC;
  const form = document.getElementById('profileForm');
  const pStatus = document.getElementById('profileStatus');
  const pwForm = document.getElementById('passwordForm');
  const pwStatus = document.getElementById('passwordStatus');
  const preview = document.getElementById('logoPreview');
  const fileInput = document.getElementById('logoFile');
  const removeBtn = document.getElementById('logoRemove');
  const FIELDS = ['full_name', 'title', 'nmls_id', 'company_name', 'company_nmls', 'phone', 'contact_email', 'website', 'tagline'];
  let user = null, logoPath = null;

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
    try { ['dtl-closing-cost-templates-v1', 'loan-clarity-hidden-builtins-v1', 'lc-template-owner'].forEach(k => localStorage.removeItem(k)); } catch {}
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
    if (p) { FIELDS.forEach(f => { form[f].value = p[f] || ''; }); logoPath = p.logo_path || null; }
    showLogo(logoPath);
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const row = {};
    FIELDS.forEach(f => { row[f] = form[f].value.trim(); });
    for (const f of ['nmls_id', 'company_nmls']) {
      if (row[f] && !/^\d{1,12}$/.test(row[f])) return setStatus(pStatus, 'NMLS IDs should be numbers only.', 'error');
      if (!row[f]) row[f] = null;
    }
    if (row.website && !/^https?:\/\//i.test(row.website)) row.website = 'https://' + row.website;
    busy(form, true);
    const { error } = await client.from('profiles').update(row).eq('id', user.id);
    busy(form, false);
    if (error) return setStatus(pStatus, 'Couldn’t save your profile. Please try again.', 'error');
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
