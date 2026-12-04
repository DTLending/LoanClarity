# Temporary buydowns

Each scenario can hold `buydown: {plan, payer, cost}`. Absent/null preserves legacy comparisons. Plans: 1-0, 1-1, 2-1, 3-2-1. Payers: Lender, Seller, Borrower. Full copies and saved/shared state preserve this object; closing-cost-only templates do not include it.

The unchanged note rate, total loan amount (including financed fees) and original amortization term determine the full payment. Each temporary payment uses that same loan and term with the plan's percentage-point reduction. Rounded monthly payment differences times 12 produce the estimated subsidy. The editable cost is the quoted deposit; an editor-only mismatch warning asks the LO to verify funding. This internal check is omitted from client, shared and printed comparison schedules. Negative payment-basis rates and terms ending within the buydown period are not supported.

One derived itemized fee, never a persisted template fee, records the cost and payer. Only Borrower adds cost to borrower fees and cash to close. Do not enter the same amount as another fee or a seller/lender credit. Selected-period borrower cost subtracts the scheduled subsidies received, while retaining any borrower-paid upfront cost. Full note amortization, principal and balance remain unchanged.

The main comparison continues to show the full note-rate payment. A separate schedule in the comparison/print view shows reduced borrower P&I, estimated housing totals and the return to full payment. Taxes/insurance/HOA and subordinate payments are estimates held at current amounts; MI is shown based on the entered duration at each period's start.

APR assumes seller/lender subsidy agreements do not modify the note obligation. Borrower-funded buydowns include their upfront deposit as a prepaid finance charge and use reduced borrower payments in the APR stream. This is an illustration, not lender disclosure or eligibility approval. Program/lender restrictions and seller contribution limits require LO verification.

References checked December 4, 2026:
- Fannie Mae temporary interest rate buydowns: https://selling-guide.fanniemae.com/sel/b2-1.4-04/temporary-interest-rate-buydowns
- Fannie Mae payment example: https://singlefamily.fanniemae.com/job-aid/loan-delivery/topic/overview_of_temp_buydown.htm
- CFPB Regulation Z 1026.17(c)(1), interpretations 3–5: https://www.consumerfinance.gov/rules-policy/regulations/1026/17/

Validation: all root tests and JavaScript syntax checks; browser QA of enabling, selecting 2-1, estimating cost, changing payer and cost, borrower cash/APR updates and client-view schedule, using local synthetic data with no backend. Live account persistence and PDF pagination were not end-to-end tested.

## Comparison horizons
The editable comparison horizon accepts 1–40 whole years and is saved with the comparison. All scenarios show cumulative principal-and-interest payments, housing payments and total loan cost for that same horizon. Each distinct temporary buydown duration also gets a comparison across all scenarios (including those without a buydown), with borrower-paid buydown cost shown separately. Monthly payment totals use cents, include the applicable subsidy periods, and return to the note payment afterward. First-mortgage payments and MI stop at their terms; amortizing second-mortgage payments stop at their term. Property expenses continue and are held constant. Total loan cost uses the existing interest/MI/fees less credits and subsidy calculation, distinct from total payments.
