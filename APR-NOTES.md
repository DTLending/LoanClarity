# APR illustration - November 11, 2026

Sources: CFPB Regulation Z 1026.4 (finance charges), 1026.18(b) (amount financed), and Appendix J (monthly actuarial method).
- https://www.consumerfinance.gov/rules-policy/regulations/1026/4/
- https://www.consumerfinance.gov/rules-policy/regulations/1026/18/
- https://www.consumerfinance.gov/rules-policy/regulations/1026/j/

Scope: single-advance, fixed-rate, fully amortizing monthly loans. Not an LE/CD disclosure engine. UI always labels this Estimated APR. Do not remove the qualification without lender/compliance validation and actual premium/payment schedules.

Deduct borrower-paid prepaid finance charges from total note principal, including financed finance charges. Keep note P&I based on full note amount. Include entered monthly MI for entered duration in the entire term payment stream. Solve amount-financed present value with bisection; nominal APR = monthly root * 12, not effective annual yield. First-period fraction is discounted using (1 + fraction * rate), with full periods using (1 + rate)^months. Default first period is one month; reviewer can enter full months and residual days / 30 per Appendix J.

Default includes: discount points; origination, underwriting, processing, mortgage-broker, tax-service, MERS registration, ongoing flood monitoring, prepaid interest, upfront mortgage insurance/guarantee/funding fees. Default excludes qualifying real-estate appraisal, credit-report, title, survey/notary, initial flood certification and closing charges when bona fide and reasonable; qualifying recording/security-interest charges; property taxes, insurance escrows, property insurance subject to disclosure/choice conditions; realtor fees. Defaults are provisional classifications based on known names/categories, not legal conclusions. Unknown nonzero borrower fees block the numeric APR until reviewed. Per-fee include/exclude overrides are saved with comparison JSON and copied with scenarios.

Seller/lender-paid rows excluded on assumption borrower is not obligated. Do not assume a general credit offsets finance charges; reviewer specifies verified eligible allocation capped by credits and included charges. Do not exclude the same charge and allocate a credit twice. Borrower-paid lender broker compensation is not added a second time.

Known limitations: existing FHA/USDA models supply level MI/annual fees, not declining servicer schedules. Conventional MI cancellation uses entered duration, not an automated cancellation determination. No ARM, balloon, multiple-advance or irregular recurring payment support. Payment amounts use existing model precision. Final lender APR can differ due to these assumptions, actual dates, rounding and fee treatment. Regression checks: node test-apr.cjs and existing model tests. Client/table/editor/print show estimated label and limitation.
