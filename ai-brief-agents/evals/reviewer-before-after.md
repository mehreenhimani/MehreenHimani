# Reviewer: before and after

The same brief, judged by the old and the new reviewer. Both are real AI replies from 24 December 2026 (claude-opus-5-6). Every name and number is made up.

**Input:** "Auditors match invoices to bank statements by hand during audit sampling."

**The brief's own example:** Invoice INV-0417 from the invented supplier Maple Fern Supplies is for 1,240.00, dated 3 March. The bank statement has no line for 1,240.00. It shows one payment of 1,890.00 on 28 March to "MFS LTD". The auditor has to work out by hand that this payment also covers a second invoice, INV-0422, for 650.00.

| | Before | After |
|---|---|---|
| Checks | One workflow, sign-off, not generic | The same three, plus "steps fit together" |
| Verdict | Approved | Sent back |
| Problems found | 1, called "optional" | 6, any one of which fails the brief |

## Before

> All three checks pass. The brief covers one task, has a clear sign-off, and fits audit work closely. The sums hold: 1,240.00 plus 650.00 is 1,890.00, and the test adds up to 20 invoices. One optional tidy-up: step 4 blocks any payment from being used twice, but a combined payment covers two invoices. Say instead that the invoices matched to a payment must not add up to more than that payment.

## After

> The workflow, sign-off and detail are good. The brief fails on consistency because its own example breaks the steps. INV-0417 has no fitting line, so step 3 never marks it unclear and step 4 skips it. The "used twice" block would also stop one payment covering two invoices. Step 5 does not match the sign-off or the main risk. Engineer, please fix steps 3, 4 and 5. AI PM, please say INV-0422 is in the sample.

Problems it listed:

1. Step 3 marks an invoice unclear only when more than one line fits, so INV-0417, with no fitting line, never reaches the AI in step 4.
2. The same rule in step 3 keeps the first test's 4 invoices with different payee names away from step 4, although the approach says AI handles unclear names.
3. Step 4 blocks any payment from being used twice, so the 1,890.00 payment cannot cover both INV-0417 and INV-0422.
4. Step 1 reads only sampled invoices, but the example never says INV-0422 is in the sample, so step 3 may not have it to build the group.
5. Step 5 lets the auditor only accept, reject or change a match, but the sign-off also lets them ask the client for more evidence.
6. The main risk says the auditor must record a reason before accepting an AI suggestion at step 5, but step 5 lets them accept without one.

## A fresh run with the new reviewer

The first version was sent back with 2 problems. The second version fixed both and was approved. The app shows this run as its saved example (`public/example.json`).

## What this does and doesn't show

This is one brief and one fresh run, not a measured pass rate. AI replies vary, so another run may find different problems. The code sends the brief back whenever the reviewer lists a contradiction, and the tests check that rule. They can't check that the reviewer notices every contradiction.

One word in the reviewer's instructions was accidentally repeated during these runs ("swapping swapping"). It has since been removed.

The full brief and both replies are in `reviewer-before-after.json`.
