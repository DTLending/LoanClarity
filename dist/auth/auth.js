// Shared account helpers for Loan Clarity pages. Requires vendor/supabase-*.js and auth/config.js.
(function () {
  const cfg = window.LC_CONFIG;
  const client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  // Only allow redirects back into this site (blocks "open redirect" links).
  function safeNext(value) {
    if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return cfg.APP_PATH;
    return value;
  }

  function nextFromUrl() {
    return safeNext(new URLSearchParams(location.search).get('next') || cfg.APP_PATH);
  }

  function setStatus(el, message, kind) {
    if (!el) return;
    el.textContent = message || '';
    el.className = 'lc-status' + (kind ? ' lc-status-' + kind : '');
  }

  // Plain-English messages; never reveal whether an email has an account.
  function friendlyError(error) {
    const msg = String((error && error.message) || '').toLowerCase();
    if (msg.includes('invalid login')) return 'That email and password combination didn’t work.';
    if (msg.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for the link.';
    if (msg.includes('signups not allowed') || msg.includes('signup is disabled')) return 'New accounts aren’t open yet.';
    if (msg.includes('rate limit') || msg.includes('too many')) return 'Too many attempts. Please wait a few minutes and try again.';
    if (msg.includes('password')) return 'Please choose a stronger password (at least ' + cfg.MIN_PASSWORD_LENGTH + ' characters).';
    if (msg.includes('failed to fetch') || msg.includes('network')) return 'We couldn’t reach the server. Check your connection and try again.';
    return 'Something went wrong. Please try again.';
  }

  function busy(form, on) {
    form.querySelectorAll('button, input').forEach(el => { el.disabled = on; });
  }

  window.LC = { client, cfg, safeNext, nextFromUrl, setStatus, friendlyError, busy };
})();
