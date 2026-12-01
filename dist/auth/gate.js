// Keeps the Loan Clarity tool behind sign-in and adds the account bar.
// Exception: /view is the public, read-only borrower page (handled by cloud.js).
(function () {
  const { client } = window.LC;
  const TEMPLATE_KEYS = ['dtl-closing-cost-templates-v1', 'loan-clarity-hidden-builtins-v1', 'lc-template-owner'];
  window.LC.shared = /^\/view(\.html)?\/?$/.test(location.pathname);
  if (window.LC.shared) return;

  const toLogin = () => location.replace('/login?next=' + encodeURIComponent(location.pathname + location.search));

  window.LC.signOut = async () => {
    try { TEMPLATE_KEYS.forEach(k => localStorage.removeItem(k)); Object.keys(localStorage).filter(k => k.startsWith('lc-draft-v1:')).forEach(k => localStorage.removeItem(k)); } catch {}
    await client.auth.signOut();
    location.replace('/login?signedout=1');
  };

  function addAccountBar(email) {
    const actions = document.querySelector('header .actions');
    if (!actions || document.getElementById('lcAccount')) return;
    const wrap = document.createElement('div');
    wrap.id = 'lcAccount';
    wrap.className = 'lc-account';
    const who = document.createElement('a');
    who.href = '/account';
    who.title = 'Account and branding';
    who.textContent = email || 'Account';
    const out = document.createElement('button');
    out.type = 'button';
    out.id = 'lcSignOut';
    out.textContent = 'Sign out';
    out.addEventListener('click', () => { out.disabled = true; window.LC.signOut(); });
    wrap.append(who, out);
    actions.append(wrap);
  }

  window.LC.sessionReady = client.auth.getSession().then(({ data }) => {
    const session = data && data.session;
    if (!session) { toLogin(); return null; }
    document.documentElement.classList.remove('lc-locked');
    const ready = () => addAccountBar(session.user && session.user.email);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
    return session;
  }).catch(() => { toLogin(); return null; });

  client.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') toLogin(); });
})();
