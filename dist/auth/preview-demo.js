// PREVIEW ONLY - never merge to main. Lets anyone look at this test copy without signing in:
//   ?demo=returning  -> a demo loan officer who already has a saved comparison
//   ?demo=new        -> a demo loan officer with no comparisons yet
// Nothing is sent to the real database; everything lives in this browser tab.
(function () {
  var q = location.search.match(/[?&]demo=(returning|new)/);
  if (q) {
    // Every visit to a demo link starts clean: no leftover comparisons or drafts from earlier clicks.
    sessionStorage.setItem('lcDemo', q[1]);
    sessionStorage.removeItem('lcDemoDb:' + q[1]); sessionStorage.removeItem('lc-tab');
    Object.keys(localStorage).filter(function (k) { return k.indexOf('lc-draft-v1:') === 0; }).forEach(function (k) { localStorage.removeItem(k); });
    history.replaceState(null, '', location.pathname);
  }
  var mode = sessionStorage.getItem('lcDemo');
  if (!mode) return;
  var HOST = 'qkejzlomzxnwlrdcugbm.supabase.co', UID = mode === 'new' ? 'dddddddd-0000-4000-8000-000000000002' : 'dddddddd-0000-4000-8000-000000000001';
  var user = { id: UID, email: 'demo@loanclarity.com', aud: 'authenticated', role: 'authenticated' };
  localStorage.setItem('sb-qkejzlomzxnwlrdcugbm-auth-token', JSON.stringify({ access_token: 'demo', token_type: 'bearer', expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, refresh_token: 'demo', user: user }));
  var profile = { id: UID, full_name: 'Demo Loan Officer', title: 'Loan Officer', company_name: 'Demo Mortgage Co.', nmls_id: '000000', company_nmls: '000000', phone: '555-555-5555', contact_email: 'demo@loanclarity.com', setup_completed_at: '2026-12-01T00:00:00Z', brand_color: '', brand_accent: '' };
  var SAMPLE = {"format": "dtl-comparison-v1", "state": {"years": 5, "client": "Jane Borrower", "property": "Purchase Price", "advisor": "Nick Kruger \u00b7 NMLS #1323748", "date": "2026-12-02", "notes": "", "baseline": 0, "sample": false, "scenarios": [{"name": "30-yr fixed", "program": "Conventional", "price": 400000, "down": 20, "rate": 6.5, "points": 0, "term": 30, "tax": 0, "taxMode": "percent", "taxPercent": 1.1, "insurance": 1800, "flood": 0, "mi": 0, "miMode": "factor", "miFactor": 0, "miMonths": 360, "hoa": 0, "credit": 0, "sellerCredit": 0, "earnest": 0, "fees": [{"name": "Origination fee", "amount": 0, "category": "Loan / third-party", "mode": "dollars", "payer": "Borrower", "timing": "At closing"}, {"name": "Processing Fee", "amount": 0, "category": "Loan / third-party", "mode": "dollars", "payer": "Borrower", "timing": "At closing", "leSection": "B"}, {"name": "Underwriting", "amount": 0, "category": "Loan / third-party", "mode": "dollars", "payer": "Borrower", "timing": "At closing"}, {"name": "Appraisal", "amount": 0, "category": "Loan / third-party", "mode": "dollars", "payer": "Borrower", "timing": "At closing"}, {"name": "Credit report", "amount": 0, "category": "Loan / third-party", "mode": "dollars", "payer": "Borrower", "timing": "At closing"}, {"name": "Settlement/Closing Fee", "amount": 375, "category": "Loan / third-party", "mode": "dollars", "payer": "Borrower", "timing": "At closing", "leSection": "C"}, {"name": "Lenders Title Ins.", "amount": 0, "category": "Loan / third-party", "mode": "mn_title", "payer": "Borrower", "timing": "At closing", "leSection": "C"}, {"name": "Title Services", "amount": 775, "category": "Loan / third-party", "mode": "dollars", "payer": "Borrower", "timing": "At closing", "leSection": "C"}, {"name": "Title - Owner\u2019s Title Insurance", "amount": 0, "category": "Loan / third-party", "mode": "dollars", "payer": "Borrower", "timing": "At closing"}, {"name": "Deed recording", "amount": 0, "category": "Government fees", "mode": "dollars", "payer": "Borrower", "timing": "At closing"}, {"name": "Mortgage recording", "amount": 0, "category": "Government fees", "mode": "dollars", "payer": "Borrower", "timing": "At closing"}, {"name": "MN Mortgage Registration Tax (estimate)", "amount": 2.3, "category": "Government fees", "mode": "loan_per_thousand", "payer": "Borrower", "timing": "At closing", "code": "mn_mrt"}, {"name": "Conservation Fee (estimate)", "amount": 5, "category": "Government fees", "mode": "dollars", "payer": "Borrower", "timing": "At closing", "code": "mn_conservation"}, {"name": "Realtor admin fee", "amount": 0, "category": "Realtor fees", "mode": "dollars", "payer": "Borrower", "timing": "At closing"}, {"name": "Borrower-paid Realtor commission", "amount": 0, "category": "Realtor fees", "mode": "dollars", "payer": "Borrower", "timing": "At closing"}, {"name": "Prepaid interest", "amount": 5, "category": "Prepaid interest", "mode": "days", "payer": "Borrower", "timing": "At closing"}, {"name": "Homeowners Ins", "amount": 12, "category": "Prepaids", "mode": "insurance_year", "payer": "Borrower", "timing": "At closing", "leSection": "F"}, {"name": "Real Estate Taxes", "amount": 3, "category": "Prepaids", "mode": "tax_months", "payer": "Borrower", "timing": "At closing", "leSection": "F"}, {"name": "Homeowners Ins", "amount": 2, "category": "Escrows", "mode": "escrow_insurance", "payer": "Borrower", "timing": "At closing", "leSection": "G"}, {"name": "Real Estate Taxes", "amount": 3, "category": "Escrows", "mode": "escrow_tax", "payer": "Borrower", "timing": "At closing", "leSection": "G"}], "propertyOverrides": {}, "transaction": "purchase", "refiLoan": 0, "payoffs": 0}], "propertyExpenses": {"taxMode": "percent", "taxPercent": 1.1, "tax": 0, "insurance": 1800, "hoa": 0}, "transaction": "purchase"}};
  var key = 'lcDemoDb:' + mode, db;
  try { db = JSON.parse(sessionStorage.getItem(key)); } catch (e) {}
  if (!db) db = { rows: mode === 'returning' ? [{ id: 'eeeeeeee-0000-4000-8000-000000000001', title: 'Jane Borrower · Purchase', client_name: 'Jane Borrower', updated_at: new Date(Date.now() - 86400000).toISOString(), data: SAMPLE }] : [] };
  var keep = function () { sessionStorage.setItem(key, JSON.stringify(db)); };
  var res = function (body, status) { return Promise.resolve(new Response(JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': 'application/json' } })); };
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url;
    if (url.indexOf(HOST) < 0) return realFetch(input, init);
    var m = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    var body = init && init.body ? JSON.parse(init.body) : null;
    var idm = url.match(/id=eq\.([0-9a-f-]+)/), single = /vnd\.pgrst\.object/.test(new Headers((init && init.headers) || (typeof input !== 'string' && input.headers) || {}).get('Accept') || '');
    if (url.indexOf('/auth/v1/') >= 0) return res(url.indexOf('/user') >= 0 ? user : {});
    if (url.indexOf('/rest/v1/profiles') >= 0) return res(single ? profile : [profile]);
    if (url.indexOf('/rest/v1/comparisons') >= 0) {
      var now = new Date().toISOString(), row;
      if (m === 'POST') { row = { id: 'eeeeeeee-0000-4000-8000-' + String(Date.now()).slice(-12), title: body.title, client_name: body.client_name, updated_at: now, data: body.data }; db.rows.unshift(row); keep(); return res(single ? row : [row], 201); }
      if (m === 'PATCH' && idm) { row = db.rows.find(function (r) { return r.id === idm[1]; }); Object.assign(row, body, { updated_at: now }); keep(); return res(single ? row : [row]); }
      if (m === 'DELETE' && idm) { db.rows = db.rows.filter(function (r) { return r.id !== idm[1]; }); keep(); return res([]); }
      if (idm) { row = db.rows.find(function (r) { return r.id === idm[1]; }); return res(single ? row : [row]); }
      var list = db.rows.slice().sort(function (a, b) { return a.updated_at < b.updated_at ? 1 : -1; }).map(function (r) { return { id: r.id, title: r.title, client_name: r.client_name, updated_at: r.updated_at }; });
      if (/limit=1(&|$)/.test(url)) list = list.slice(0, 1);
      return res(list);
    }
    return res(single ? null : []);
  };
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('div');
    b.textContent = 'DEMO PREVIEW (' + (mode === 'new' ? 'brand-new user' : 'returning user') + '). Nothing here is saved to a real account.';
    b.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:99999;background:#b00020;color:#fff;text-align:center;font:600 13px system-ui;padding:6px';
    document.body.appendChild(b);
  });
})();
