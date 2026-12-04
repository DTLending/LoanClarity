// LoanClarity site settings.
// The URL and publishable key below are public by design (Supabase "publishable" key).
// Never put a secret/service-role key in this file.
window.LC_CONFIG = Object.freeze({
  SUPABASE_URL: 'https://qkejzlomzxnwlrdcugbm.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_cbgOuMZINMiiaE_0Rogahw_hc0Fg3NF',

  // MASTER SWITCH for new accounts.
  // false = the sign-up page is visible but closed; nobody can create an account from the site.
  // Also turn off "Allow new users to sign up" in Supabase (Authentication > Sign In / Providers)
  // so the switch can't be bypassed. Flip both when you are ready to launch.
  SIGNUPS_OPEN: false,

  // BILLING SWITCH. false = no plan needed to use the app (current). true = LOs need a trial or paid plan
  // (or a comped account) to open the app; the Account page shows the Billing section.
  BILLING_ENABLED: false,

  MIN_PASSWORD_LENGTH: 10,
  APP_PATH: '/app'
});
