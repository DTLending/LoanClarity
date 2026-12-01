(function () {
  const { client, nextFromUrl, setStatus, friendlyError, busy } = window.LC;
  const form = document.getElementById('loginForm');
  const status = document.getElementById('loginStatus');
  const params = new URLSearchParams(location.search);

  if (params.has('signedout')) setStatus(status, 'You’re signed out.', 'ok');
  if (params.has('confirmed')) setStatus(status, 'Email confirmed. You can sign in now.', 'ok');
  if (params.has('reset')) setStatus(status, 'Password updated. Sign in with your new password.', 'ok');
  if (/error_description=/.test(location.hash)) setStatus(status, 'That link has expired or was already used. Please sign in or request a new link.', 'error');

  // Already signed in? Go straight to the tool.
  client.auth.getSession().then(({ data }) => { if (data && data.session) location.replace(nextFromUrl()); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = form.email.value.trim();
    const password = form.password.value;
    if (!email || !password) return setStatus(status, 'Enter your email and password.', 'error');
    busy(form, true);
    setStatus(status, 'Signing in…');
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) { busy(form, false); return setStatus(status, friendlyError(error), 'error'); }
    location.replace(nextFromUrl());
  });
})();
