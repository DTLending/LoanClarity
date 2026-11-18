# Loan Clarity accounts (Phase 1)

## Site map
| URL | File | Who can see it |
|---|---|---|
| `/` | `dist/index.html` | Everyone: public landing page |
| `/signup` | `dist/signup.html` | Everyone, but **closed** until launch |
| `/login` | `dist/login.html` | Everyone |
| `/reset-password` | `dist/reset-password.html` | Everyone |
| `/app` | `dist/app.html` | Signed-in loan officers only (this is the original tool, formerly `dist/index.html`) |

Accounts run on Supabase Auth (project "Loan Clarity", `qkejzlomzxnwlrdcugbm`).
Settings live in `dist/auth/config.js`. The Supabase library is bundled in `dist/vendor/` (no outside CDN).

## Sign-ups are OFF
Two switches, both must be on to accept new accounts:
1. `SIGNUPS_OPEN` in `dist/auth/config.js` (controls the sign-up page).
2. Supabase dashboard > Authentication > Sign In / Providers > **Allow new users to sign up** (blocks the API itself).

Turn on #2 last, on launch day. While both are off, accounts can still be created by an admin
from the Supabase dashboard (Authentication > Users > Add user / Invite) for testing.

## Before launch (not done yet)
- Supabase Auth URL settings: set Site URL and Redirect URLs to the live domain (needed for confirm/reset emails).
- Custom email sender (SMTP) so confirmation emails come from loanclarity.com and aren't rate-limited.
- Real Terms of Service and Privacy Policy pages (the sign-up checkbox refers to them).
- Phase 2: save comparisons/templates per account in Supabase with row-level security.
  Until then the `/app` page is hidden behind sign-in in the browser, but the tool's code itself is public static files.
