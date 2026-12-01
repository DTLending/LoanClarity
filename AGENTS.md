# LoanClarity development and synchronization

Production: https://loanclarity.biz
GitHub: https://github.com/DTLending/LoanClarity (main)
Sites project: appgprj_6acd8745b97c819191b8fbe5ef089113

Mitch has authorized keeping GitHub main and the production Sites source synchronized as he or Nick changes the application. Complete both sides before reporting a code change as finished.

Before editing, read current GitHub main and current Sites source. Use `.openai/sync-baseline.json` file hashes as the last common snapshot. Reconcile nonoverlapping changes; never overwrite concurrent work. For overlapping changes that cannot be resolved confidently, preserve both versions and report the conflict. Do not force-push. Use the current GitHub main SHA as the expected SHA when updating its ref.

Sync application code, tests and project documentation. Preserve GitHub workflows, backups and all development branches. Never automatically merge phase1-accounts or other feature branches into main. Only merged main changes are production-ready. Do not synchronize customer comparison files, browser storage, credentials or secrets.

Run every root `test-*.cjs` with Node, JavaScript syntax checks and `git diff --check`. The app is buildless; dist is the deployed directory. Follow the Sites helper workflow to publish with the existing project identity and audience. GitHub main and Sites use different commit histories; verify matching file hashes, not matching commit SHAs.

Update the common file-hash baseline only after reconciling and validating. Publish the same files to both repositories, verify the GitHub tree and successful Sites deployment. If either side fails, report the partial sync and retry safely from the recorded baseline; do not claim both are synchronized.

An hourly ChatGPT automation checks for drift; it is not an instantaneous GitHub push integration. Changes must be committed to GitHub or saved to Sites to be visible. Local unsaved edits and browser-stored loan data are outside this workflow.

## Accounts (merged Dec 1, 2026, approved by Nick)
phase1-accounts is now part of main: `/` is the public landing page, the tool lives at `/app` (dist/app.html) behind Supabase sign-in, `/account` is the LO profile and first-login setup. Cloudflare Pages (project `loanclarity`) deploys main automatically and uses `dist/_headers` and `dist/_redirects`. Database migrations are in `supabase/migrations/`. See ACCOUNTS.md.

## Branding
Always spell the product name exactly `LoanClarity`, as one word with capital L and C, in all user-facing text, page titles, logos, and exports. Color styling may divide the letters into elements, but must not insert a space or line break.
