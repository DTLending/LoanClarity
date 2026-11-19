// Two steps on one page: (1) request a reset email, (2) set a new password after clicking the email link.
(function () {
  const { client, cfg, setStatus, friendlyError, busy } = window.LC;
  const requestForm = document.getElementById('requestForm');
  const updateForm = document.getElementById('updateForm');
  const status = document.getElementById('resetStatus');
  const title = document.getElementById('resetTitle');

  const invited = /type=invite/.test(location.hash);
  function showUpdate() {
    requestForm.hidden = true;
    updateForm.hidden = false;
    title.textContent = invited ? 'Welcome! Set your password' : 'Choose a new password';
    const intro = title.nextElementSibling;
    if (intro && invited) intro.textContent = 'You’ve been invited to Loan Clarity. Choose a password to finish setting up your account.';
  }

  client.auth.onAuthStateChange(event => { if (event === 'PASSWORD_RECOVERY') showUpdate(); });
  if (/type=(recovery|invite)/.test(location.hash)) showUpdate();
  if (/error_description=/.test(location.hash)) setStatus(status, 'That link has expired or was already used. Request a new one below.', 'error');

  requestForm.addEventListener('submit', async e => {
    e.preventDefault();
    const email = requestForm.email.value.trim();
    if (!email) return setStatus(status, 'Enter your email.', 'error');
    busy(requestForm, true);
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/reset-password' });
    busy(requestForm, false);
    // Same message either way so the page never reveals whether an email has an account.
    if (error && /rate|too many/i.test(error.message || '')) return setStatus(status, friendlyError(error), 'error');
    setStatus(status, 'If that email has an account, a reset link is on its way.', 'ok');
  });

  updateForm.addEventListener('submit', async e => {
    e.preventDefault();
    const password = updateForm.password.value;
    if (password.length < cfg.MIN_PASSWORD_LENGTH) return setStatus(status, 'Password must be at least ' + cfg.MIN_PASSWORD_LENGTH + ' characters.', 'error');
    if (password !== updateForm.confirm.value) return setStatus(status, 'Passwords don’t match.', 'error');
    busy(updateForm, true);
    const { error } = await client.auth.updateUser({ password });
    if (error) { busy(updateForm, false); return setStatus(status, friendlyError(error), 'error'); }
    if (invited) { location.replace('/account'); return; }
    await client.auth.signOut();
    location.replace('/login?reset=1');
  });
})();
