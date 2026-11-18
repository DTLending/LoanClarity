// Keeps the Loan Clarity tool behind sign-in and adds the account bar (email + Sign out).
(function () {
  const { client } = window.LC;
  const toLogin = () => location.replace('/login?next=' + encodeURIComponent(location.pathname + location.search));

  function addAccountBar(email) {
    const actions = document.querySelector('header .actions');
    if (!actions || document.getElementById('lcAccount')) return;
    const wrap = document.createElement('div');
    wrap.id = 'lcAccount';
    wrap.className = 'lc-account';
    const who = document.createElement('span');
    who.textContent = email || 'Signed in';
    const out = document.createElement('button');
    out.type = 'button';
    out.id = 'lcSignOut';
    out.textContent = 'Sign out';
    out.addEventListener('click', async () => {
      out.disabled = true;
      await client.auth.signOut();
      location.replace('/login?signedout=1');
    });
    wrap.append(who, out);
    actions.append(wrap);
  }

  client.auth.getSession().then(({ data }) => {
    const session = data && data.session;
    if (!session) return toLogin();
    document.documentElement.classList.remove('lc-locked');
    const ready = () => addAccountBar(session.user && session.user.email);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
  }).catch(toLogin);

  client.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') toLogin(); });
})();
