# Loan Clarity accounts (Phase 1)

## Site map
| URL | File | Who can see it |
|---|---|---|
| `/` | `dist/index.html` | Everyone: public landing page |
| `/signup` | `dist/signup.html` | Everyone, but **closed** until launch |
| `/login` | `dist/login.html` | Everyone |
| `/reset-password` | `dist/reset-password.html` | Everyone |
| `/app` | `dist/app.html` | Signed-in loan officers only (this is the original tool, formerly `dist/index.html`) |
| `/account` | `dist/account.html` | Signed-in: profile, branding, logo, password |
| `/view#<token>` | rewrite to `/app` (`dist/_redirects`) | Anyone with the link: read-only borrower view |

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
- The tool's code is public static files (hidden behind sign-in in the browser). The data is protected:
  every table uses row-level security, so a loan officer can only read or change their own rows.

## Phase 2 (built)
- `dist/auth/cloud.js` adds to the tool: **Save to account**, **My comparisons** (open, delete, backup file),
  **Share with borrower**, LO branding from the profile, and closing-cost templates synced to the account.
- Share links are read-only snapshots, expire after 90 days, can be turned off in My comparisons, and count views.
  Borrowers load them only through the `get_shared_comparison(token)` database function.
- Database: `supabase/migrations/` (applied to the Supabase project).
