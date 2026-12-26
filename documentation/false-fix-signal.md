# A test that would have reported a fix that never happened

December 2026. Checkout, billing address step.

## Summary

I planned a test to track a known Toolshop bug. Before any code existed, a walk-through showed that the test would pass for the wrong reason, and Playwright would have reported the bug as fixed. The suite now checks what that test relies on before it runs.

## The bug being tracked

When a shopper types a postal code in the wrong format for the selected country, the address step shows "The postal code format is not valid for the selected country." Proceed stays enabled anyway. The shopper can go on to payment and see "Payment was successful," and then the order fails with no message: `POST /invoices` returns 422, and the page shows nothing.

I can't fix Toolshop, so I track the bug with two tests in [billing-address-errors.spec.ts](../tests/ui/featureSpecs/checkout/billing-address-errors.spec.ts):

- A passing test that the error appears.
- A test that expects Proceed to be disabled, marked `test.fail`. Playwright expects it to fail. If it ever passes, Playwright reports "Expected to fail, but passed" and the run turns red, which tells me Toolshop fixed the bug.

## How I found the problem

My AI prompts start with a look-first step: walk the flow in a real browser before writing code. Claude Code walked the address step with Playwright MCP as the seeded customer. After the bad postal code, Proceed was already disabled.

## Impact

If the tests had shipped as planned, the marked test would have passed on its first run. The run would have turned red with a message that reads as "the bug is fixed." Acting on it, I'd have removed the `test.fail` mark and kept a test that passes only because of the seed data, while the real bug stayed in place. Nothing reached the repo.

## Root cause

Two things combined:

- Toolshop seeds the customer account with no state and no postal code. Checkout requires all six address fields, so the empty state disabled Proceed before the postal code mattered.
- A passing `test.fail` test reports that its check passed. It can't report why. Nothing checked what the test relies on: that every other field is valid, so the postal code is the only thing wrong.

## Fix

- The setup project now saves a full address on the seeded customer at the start of every run, through the API. Changing Toolshop's seeder wouldn't help, because CI runs a pinned copy of upstream Toolshop.
- Before typing the bad postal code, `beforeEach` checks that Proceed is enabled. That proves the rest of the address is complete. The check sits outside the marked test, so its failure counts as a real failure.

## How a test catches it now

The failure proof skipped the address save and reset the customer to its seeded address. Both postal code tests failed in `beforeEach` with "Proceed expected enabled, received disabled," a real failure with a message that names the cause.

## Follow-ups

- Every expected-to-fail test needs a check on what it relies on. The bank name test already has one: a passing test checks that the payment error appears.
- Setup now writes to the seeded customer on every run, so every test depends on that update. The test data milestone moves tests onto accounts the suite creates.
- The look-first walk-through stays in every UI prompt.

## Lesson

An expected-to-fail test can pass for a reason unrelated to the bug. State what it relies on, and check that outside the marked test.
