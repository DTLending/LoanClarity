# Loan Clarity: legal and compliance to-do

Started November 27, 2026. Not legal advice. Get the drafts below reviewed by an attorney before launch.

## Done (branch `legal-language`)
- [x] `dist/terms.html`: draft Terms of Service (software-only role, LO responsibility, auto-renew and cancellation, liability cap, indemnity)
- [x] `dist/privacy.html`: draft Privacy Policy (borrower notice, no selling data, service providers, state privacy rights)
- [x] Borrower disclaimer on the comparison screen and the printed PDF (not a Loan Estimate or lock, rates may change, APR not shown, Equal Housing Opportunity)
- [x] Software disclaimer and © Kruger Capital Group, LLC in the footer, with Terms and Privacy links
- [x] "Loan officer NMLS #" field (saved with comparisons, shown on the printout; older saved files still open)
- [x] Backup of the pre-change `dist` in `backups/2026-11-27-before-legal-language/`

## Fill in now
- [ ] Replace `[STATE]`, `[COUNTY]`, and `[MAILING ADDRESS]` in terms.html and privacy.html (the state where Kruger Capital Group, LLC is registered)
- [ ] Make sure team@loanclarity.com actually receives mail. Both pages and the cancellation process depend on it
- [ ] Flat-fee attorney review of the Terms and Privacy Policy, then remove the "DRAFT" lines

## When LO sign-up is turned on
- [ ] Sign-up form: required checkbox "I agree to the Terms of Service and Privacy Policy" (linked), and store the date/time and Terms version accepted
- [ ] Terms and Privacy links on the sign-in and sign-up pages
- [ ] Supabase Row Level Security on every table before any real data goes in
- [ ] Multi-factor login on GitHub, Cloudflare, Supabase, Stripe, GoDaddy, and Google for both owners
- [ ] Account fields for LO name, company name, LO NMLS ID, and company NMLS ID, pre-filled on every comparison

## When Stripe billing is turned on
- [ ] Next to the Subscribe button: price, monthly or annual, "renews automatically until you cancel," and how to cancel, plus a link to the Terms
- [ ] Stripe customer portal so LOs can cancel online themselves
- [ ] Confirmation email after purchase restating price, renewal terms, and how to cancel
- [ ] Annual plans: send a reminder email before renewal. Check current state auto-renewal laws for timing (California's are the strictest)
- [ ] Turn on Stripe Tax and have the CPA confirm which states tax SaaS
- [ ] Keep NEXA pricing off the public site (use private coupon codes or a private page)

## When borrower share links are built
- [ ] Share page shows the full borrower disclaimer (same text as the app footer), LO name, company, LO NMLS #, and company NMLS #
- [ ] `<meta name="robots" content="noindex,nofollow">` on share pages, and block `/share/` in robots.txt
- [ ] Long random link IDs (not guessable or sequential), plus an LO button to turn a link off
- [ ] View tracking stays limited to what the Privacy Policy says (date/time opened)

## When the public cover page or pricing page is built
- [ ] Footer: © 2026 Kruger Capital Group, LLC · Terms · Privacy
- [ ] Use "Loan Clarity™" until the trademark registers, then ®
- [ ] Don't use Mortgage Coach's product names, screens, or wording. A factual comparison is OK
- [ ] No cookie banner needed while only essential cookies are used. Revisit if analytics or ad pixels are added

## When APR is added
- [ ] Show APR beside every rate, then remove "APR is not shown" from the disclaimer
- [ ] Re-check Reg Z advertising "trigger terms" for anything LOs might post publicly

## Branding
- [ ] Header still says "Distinction Team Lending / Powered by NEXA" and "Prepared by" defaults to "Distinction Team Lending". Replace with Loan Clarity branding plus each LO's own branding

## Business setup (not code)
- [ ] Amend the Kruger Capital Group operating agreement: assign Loan Clarity code, brand, and domain to the LLC; add a 50/50 tie-breaker and buyout terms
- [ ] Read the NEXA agreement for outside-business and IP clauses
- [ ] File the "Loan Clarity" trademark at USPTO, Class 42 ($350 base fee per class)
- [ ] Separate LLC bank account; Stripe under the LLC
- [ ] Tech E&O and cyber liability insurance quotes
- [ ] One-page security summary for LO companies (they must vet vendors under the GLBA Safeguards Rule)
- [ ] Never give Loan Clarity free or discounted to realtors or other referral sources (RESPA Section 8)
