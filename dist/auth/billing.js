// Billing section on the Account page: shows the plan / trial status and opens Stripe Checkout or the billing portal.
// Only active when LC_CONFIG.BILLING_ENABLED is true.
(function () {
  const { client, cfg } = window.LC;
  const box = document.getElementById('billingPanel');
  if (!box || !cfg.BILLING_ENABLED) return;
  const $ = s => box.querySelector(s);
  const params = new URLSearchParams(location.search);
  const fmt = d => d ? new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';

  async function call(body) {
    const { data: s } = await client.auth.getSession();
    const token = s && s.session ? s.session.access_token : '';
    const r = await fetch(cfg.SUPABASE_URL + '/functions/v1/billing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + token },
      body: JSON.stringify(body)
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.url) throw new Error(data.error || 'failed');
    return data.url;
  }
  function msg(text, kind) { const m = $('#billingMsg'); m.textContent = text || ''; m.className = 'lc-status' + (kind ? ' lc-status-' + kind : ''); m.hidden = !text; }

  async function render(retry) {
    const { data: b, error } = await client.rpc('billing_status');
    if (error || !b) { $('#billingState').textContent = 'Couldn’t load billing. Refresh to try again.'; return; }
    box.hidden = false;
    const st = b.status;
    const plans = $('#billingPlans'), manage = $('#billingManage');
    plans.hidden = true; manage.hidden = true;
    let line = '';
    if (st === 'comped') line = 'Complimentary account. No billing needed.';
    else if (st === 'trialing') line = 'Free trial: ends ' + fmt(b.trial_end) + '. Your card is charged then unless you cancel.' + (b.cancel_at_period_end ? ' (Set to cancel: you won’t be charged.)' : '');
    else if (st === 'active') line = (b.plan === 'yearly' ? 'Annual plan' : b.plan === 'founding' ? 'Founding member plan' : 'Monthly plan') + (b.cancel_at_period_end ? ' · ends ' : ' · renews ') + fmt(b.current_period_end) + '.';
    else if (st === 'past_due' || st === 'unpaid') line = 'Your last payment didn’t go through. Update your card to keep access.';
    else line = b.had_subscription ? 'Your subscription has ended. Choose a plan to continue.' : 'Start your 14-day free trial. Cancel anytime before it ends and you won’t be charged.';
    $('#billingState').textContent = line;
    if (['trialing', 'active', 'past_due', 'unpaid'].includes(st) && b.has_customer) manage.hidden = false;
    if (!b.access && st !== 'comped') {
      plans.hidden = false;
      const founding = b.founding_left > 0;
      $('#planMonthlyPrice').textContent = founding ? '$49' : '$79';
      $('#planMonthlyNote').textContent = founding ? 'Founding-member price, locked in for life (' + b.founding_left + ' spots left). Regular price $79/month.' : 'Billed monthly.';
      const trial = !b.had_subscription;
      box.querySelectorAll('[data-plan]').forEach(btn => { btn.textContent = trial ? 'Start 14-day free trial' : 'Choose this plan'; });
    }
    if (params.get('billing') === 'success' && !b.access && retry < 6) { $('#billingState').textContent = 'Finishing up with Stripe…'; setTimeout(() => render(retry + 1), 2000); return; }
    if (params.get('billing') === 'success' && b.access) msg('You’re all set. Welcome to LoanClarity!', 'ok');
    if (params.get('billing') === 'required' && !b.access) msg('Choose a plan to start using LoanClarity.', 'error');
    if (params.get('billing') === 'cancel') msg('Checkout was cancelled. No charge was made.', '');
    const go = $('#billingGo'); if (go) go.hidden = !b.access;
  }

  box.addEventListener('click', async e => {
    const btn = e.target.closest('button[data-plan], #billingPortal');
    if (!btn) return;
    btn.disabled = true; msg('Opening secure checkout…');
    try { location.href = await call(btn.id === 'billingPortal' ? { action: 'portal' } : { action: 'checkout', plan: btn.dataset.plan }); }
    catch (x) { btn.disabled = false; msg(x.message === 'already' ? 'You already have an active plan.' : 'Couldn’t open Stripe. Please try again.', 'error'); }
  });

  client.auth.getSession().then(({ data }) => { if (data && data.session) render(0); });
})();
