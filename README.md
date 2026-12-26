# toolshop-tests

[![Playwright Tests](https://github.com/swingaroo2/toolshop-tests/actions/workflows/playwright.yml/badge.svg)](https://github.com/swingaroo2/toolshop-tests/actions/workflows/playwright.yml)

Playwright and TypeScript tests for Practice Software Testing (Toolshop), a practice web store for tools, run against a local copy of the app in Docker.

## What it tests

Login, saved sessions, and checkout today, growing by feature in order of risk (see [Risk Scoring](#risk-scoring)).

| Feature domain (risk)                  | UI tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | API tests                                                                                                                                                                                                                                                                      |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Authentication (9)                     | Customer and admin log in through the login form; saved sessions open the account page and the admin dashboard                                                                                                                                                                                                                                                                                                                                                             | Customer login succeeds with valid credentials; a newly registered account is refused with a wrong password; `/users/me` returns the customer's own account and refuses a request without a token; an admin can list users; a customer can't list users or delete another user |
| Checkout (9)                           | A customer's cash on delivery order is saved as they placed it<br>A rejected bank transfer places no order and keeps the cart, even after a second Confirm click<br>A bank transfer with a blank bank name says which field to fix (expected to fail, see [Known gaps](#known-gaps))<br>A postal code in the wrong format shows an error<br>A postal code in the wrong format stops the shopper from going on to payment (expected to fail, see [Known gaps](#known-gaps)) | Not yet                                                                                                                                                                                                                                                                        |
| Catalog, Orders, Customer messages (9) | Not yet                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Not yet                                                                                                                                                                                                                                                                        |
| User accounts, Reporting (6)           | Not yet                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Not yet                                                                                                                                                                                                                                                                        |

Next: SQL database checks.

## How to run

You need Docker, Node.js (LTS), and Git.

1. Start Toolshop. The first start can take up to 5 minutes.

   ```bash
   git clone https://github.com/testsmith-io/practice-software-testing.git
   cd practice-software-testing
   docker compose up -d
   docker compose exec laravel-api php artisan migrate:fresh --seed
   ```

   If seeding fails, wait a minute and run the last command again. The UI runs at http://localhost:4200 and the API at http://localhost:8091.

   If API data requests return 500 errors, give the web server's user ownership of Laravel's storage:

   ```bash
   docker compose exec -u root laravel-api chown -R www-data:www-data storage bootstrap/cache
   ```

2. Set up this repo.

   ```bash
   git clone https://github.com/swingaroo2/toolshop-tests.git
   cd toolshop-tests
   npm ci
   npx playwright install chromium
   cp .env.example .env
   ```

   Fill in `.env` with Toolshop's URLs and its seeded demo accounts:

   ```
   UI_URL=http://localhost:4200
   API_URL=http://localhost:8091
   EMAIL_CUSTOMER=customer@practicesoftwaretesting.com
   PASSWORD_CUSTOMER=welcome01
   EMAIL_ADMIN=admin@practicesoftwaretesting.com
   PASSWORD_ADMIN=welcome01
   ```

3. Lint, type-check, run the tests, and open the report.

   ```bash
   npm run lint
   npx tsc --noEmit
   npx playwright test
   npx playwright show-report
   ```

### CI

GitHub Actions runs the suite on every push and pull request to `master`. The workflow runs lint and the type check first, so a broken push fails in about a minute. Then it starts Toolshop in Docker Compose at a pinned commit, so a failure comes from a test change and not from an upstream app change. It seeds the database, waits for the UI and API, and runs Playwright. Each run uploads its HTML report as the `playwright-report` artifact, kept for 30 days.

## Design decisions

- Projects split by browser, not by role. Each spec states its role by importing `testGuest`, `testCustomer`, or `testAdmin`, so a test can't run as the wrong role without saying so.
- A setup project logs in through the API and saves each role's session. The login form gets its own UI tests.
- Data a test changes, such as an order, is created by that test through the API and deleted afterward. Read-only data, such as catalog products, comes from the seed.
- Toolshop tokens expire after 5 minutes, so the design logs in again before a token expires instead of refreshing it. A refresh kills the old token, which breaks every later test that saved it.
- Page objects only where a page is complex or a flow repeats.
- Lint and a type check run before the tests.

The suite is moving onto this design in steps. The full design and a note on what's built so far are in [documentation/suite-design.md](documentation/suite-design.md).

## Problems worked through

- [A test that would have reported a fix that never happened](documentation/false-fix-signal.md): a seeded account with no state made an expected-to-fail test pass for the wrong reason.

## How AI is used

I use AI assistants, currently GitHub Copilot and Claude Code, to write and review code and to draft docs. I make the design decisions. Every assistant follows the same written rules, kept in one place:

- [.github/copilot-instructions.md](.github/copilot-instructions.md) holds the test rules: layout, locators, assertions, waits, fixtures, and test data. Copilot reads it directly.
- [CLAUDE.md](CLAUDE.md) imports those rules and adds the reviewer and documentation duties.

Each new test goes through the same loop:

1. I design the test: what it checks and the result I expect.
2. AI writes the code, following the shared rules. It proves each test can fail and reports how.
3. I review the code against the design. AI then reviews the diff as a second reviewer.
4. I review each failure proof the AI reports and check that the change it made would catch a broken app.

I also use AI to help write documentation from my design decisions.

## Known gaps

- Chromium only. Firefox and WebKit runs come later.
- All parallel workers share one account per role, so tests that change account data could collide.
- Runs longer than 5 minutes hit Toolshop's token expiry. The re-login fixture isn't built yet.
- Most feature domains have no tests yet (see [What it tests](#what-it-tests)).
- Toolshop bug: deleting a user that doesn't exist returns 500 with a "No query results" error, not 404. When `registerUser` teardown hits a user that's already gone, the failure looks like a server crash. No test covers this yet.
- Orders that tests place stay until a reseed. The API can't delete an order, and a user with an order can't be deleted. Each order also lowers the hammer's stock, which can go below zero without an error.
- Toolshop bug: a blank bank name shows "Unknown error" instead of naming the field. Its test is marked `test.fail`, so the suite stays green while the bug exists, and Playwright flags the test once the bug is fixed.
- Toolshop bug: a postal code in the wrong format shows an error, but Proceed stays enabled. The shopper can go on to payment and see "Payment was successful", and the order then fails with no message. Its test is marked `test.fail` too.

## Feature Domains

1. **Authentication** (User, TOTP): login, logout, token refresh, forgot password, change password, TOTP setup and verify.
2. **User accounts** (User, Favorite): register, `/users/me`, user CRUD and search (admin), favorites.
3. **Catalog** (Product, Product Spec, Brand, Category, Image): browsing, filtering, search, related products, specs. Reads are public and used by everyone. Creates, updates, and deletes are admin work.
4. **Checkout** (Cart, Payment, Postcode, Invoice create): cart operations, payment check, address lookup, `POST /invoices` and `/invoices/guest`.
5. **Orders** (Invoice): invoice list, detail, search, status changes, PDF download and PDF status.
6. **Customer messages** (Contact): send message, attach file, reply, status changes.
7. **Reporting** (Report, Stream): admin sales reports and the live sales stream.

## Risk Scoring

Based on [risk rubric](documentation/risk-rubric.md). Sorted by risk score. Ties are broken by dependency order, since each area needs the ones above it for test setup.

| Feature Domain    | Likelihood | Impact | Risk |
| ----------------- | ---------- | ------ | ---- |
| Authentication    | 3          | 3      | 9    |
| Catalog           | 3          | 3      | 9    |
| Checkout          | 3          | 3      | 9    |
| Orders            | 3          | 3      | 9    |
| Customer messages | 3          | 3      | 9    |
| User accounts     | 2          | 3      | 6    |
| Reporting         | 3          | 2      | 6    |

### Justification

- **Authentication (9):** L3 for token lifecycle, TOTP two-step setup, and lockout state. I3 because it blocks every authenticated feature and handles credentials.
- **Catalog (9):** L3 for combined filters, sorting, and a parsed price range string. I3 because every user depends on it, checkout depends on it, and its prices feed invoice totals.
- **Checkout (9):** L3 for a multi-step flow, total calculations, and five payment methods. I3 for money and card data.
- **Orders (9):** L3 for async PDF generation on the queue worker, role-scoped results, and status transition rules. I3 because invoices display full card numbers (which should be masked).
- **Customer messages (9):** L3 for input validation, file uploads, status rules, and email depending on the queue worker. I3 because uploads are attack surface (no auth in `/messages/{messageId}/attach-file`) and role-scoped visibility protects user privacy.
- **User accounts (6):** L2 for full CRUD with moderate validation on registration. I3 because it holds personal data that an authorization failure would expose.
- **Reporting (6):** L3 for aggregation logic and a streaming endpoint. I2 because failures affect internal business data, not customer data or transactions.
