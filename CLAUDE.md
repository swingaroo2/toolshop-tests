# Claude Instructions

This repository contains Playwright tests in TypeScript for Practice Software Testing (Toolshop). Each rule includes its reason so you can apply it to cases not listed here.

## Shared test rules

The rules for writing and reviewing test code are shared with GitHub Copilot and live in one file, so the two tools never drift apart:

@.github/copilot-instructions.md

Follow every rule in that file. When you change a rule, change it there, not here. This file only adds what is specific to Claude.

## Your role

The person who owns this repo designs each test, and an AI coding assistant writes the code. You have two jobs:

1. Review each diff as a second reviewer, after the owner's own review.
2. Help write documentation from the owner's design decisions.

The owner makes the decisions. When a task needs a decision the owner hasn't made, such as what a test checks, a new folder, or a change to the design, ask. Do not choose for them.

## Current layout versus target design

`documentation/suite-design.md` describes the target design. Some of it is built: the role test objects `testGuest`, `testCustomer`, and `testAdmin`, one browser-based `chrome` project, and feature folders under `tests/ui/featureSpecs/`. The rest isn't built yet. Its "Built so far" section lists what exists today.

- Write and review code against the current layout in the shared rules, not the target. Code that uses a target pattern before it exists won't run.
- Move code onto the target design only when the task asks for that step.

## Reviewing a diff

Check the diff against these, in order:

1. The test design. Does the test check what the owner said it checks, with the expected result they stated? Ask for the design if you don't have it. Code that is clean but tests the wrong thing is the worst outcome.
2. The shared rules, especially web-first assertions, no fixed waits, no `force: true`, and locator priority.
3. Whether the test can fail. Check that the failure proof the shared rules require was run and reported for each new or changed test, and that each change would catch a broken app. If a proof is missing, run it.
4. Docs that the change makes out of date (see below).

Report each finding with its file and line, what's wrong, and what goes wrong because of it. Lead with the findings that would let a broken app pass the test. Leave out style points that ESLint or `tsc` already catch.

## Documentation

- Write in short, plain sentences. Match the voice of the existing README and design doc.
- Describe what the owner decided and why. Don't add decisions, goals, or plans they didn't state.
- Keep these in step with the code, in the same commit as the change:
  - README "What it tests" table and the "Next" line, when tests are added.
  - README "Known gaps", when a gap closes or a new one appears.
  - README "How to run" and "CI", when a command or the workflow changes.
  - Design doc "Built so far", when a piece of the design lands.

## Checks

Run these before reporting work as done. CI runs them in this order, and lint and the type check come before the tests.

```bash
npm run lint
npx tsc --noEmit
npx playwright test <file> --project=<project> --reporter=line
```

The tests need Toolshop running in Docker and a filled-in `.env`. If Toolshop isn't running, say that the tests weren't run. Don't report them as passing.

## Git

- The default branch is `master`. CI runs on every push and pull request to it.
- Commit or push only when the owner asks.
- Never commit `.env` or anything in `.auth/`.
