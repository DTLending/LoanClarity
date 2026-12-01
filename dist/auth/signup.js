(function () {
  const { client, cfg, setStatus, friendlyError, busy } = window.LC;
  const form = document.getElementById('signupForm');
  const status = document.getElementById('signupStatus');
  const closed = document.getElementById('signupClosed');

  if (!cfg.SIGNUPS_OPEN) {
    closed.hidden = false;
    form.classList.add('lc-closed');
    form.querySelectorAll('input, button').forEach(el => { el.disabled = true; });
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!cfg.SIGNUPS_OPEN) return setStatus(status, 'New accounts aren’t open yet.', 'error');

    const name = form.fullName.value.trim();
    const nmls = form.nmls.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    const confirm = form.confirm.value;

    if (!name || !email || !password) return setStatus(status, 'Please fill in your name, email and password.', 'error');
    if (nmls && !/^\d{1,12}$/.test(nmls)) return setStatus(status, 'NMLS ID should be numbers only.', 'error');
    if (password.length < cfg.MIN_PASSWORD_LENGTH) return setStatus(status, 'Password must be at least ' + cfg.MIN_PASSWORD_LENGTH + ' characters.', 'error');
    if (password !== confirm) return setStatus(status, 'Passwords don’t match.', 'error');
    if (!form.terms.checked) return setStatus(status, 'Please accept the terms to continue.', 'error');

    busy(form, true);
    setStatus(status, 'Creating your account…');
    const { error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name.slice(0, 120), nmls_id: nmls || null },
        emailRedirectTo: location.origin + '/login?confirmed=1'
      }
    });
    busy(form, false);
    if (error) return setStatus(status, friendlyError(error), 'error');
    form.reset();
    setStatus(status, 'Check your email to confirm your account, then sign in.', 'ok');
  });
})();
