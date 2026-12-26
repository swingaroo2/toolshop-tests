# Suite design

## Built so far

Updated December 2026. This doc is the target design. The suite in this repo has some of it built, and moves onto the rest in steps. Today it has:

- A `setup` project that logs in once per run through the API, as a customer and as an admin, and saves each session to a file. It also saves a full address on the customer account, because Toolshop seeds it without a state or postal code, and checkout keeps Proceed disabled until both are filled.
- One `chrome` project for every UI test. It sets no `storageState`.
- Role test objects in `fixtures/index.ts`: `testGuest`, `testCustomer`, and `testAdmin`. `testCustomer` and `testAdmin` load their role's saved session from the setup project. `testGuest` sets an empty `storageState`. Each UI spec imports one of them.
- Page objects for the customer account page, the admin dashboard, and checkout, built by fixtures in `fixtures/index.ts`.
- Nine UI tests. Four cover authentication: a login through the form for each role, and a saved session opening each role's landing page. Five cover checkout: a cash on delivery order saved as the customer placed it, a rejected bank transfer that places no order and keeps the cart, a blank bank name that should say which field to fix, a postal code in the wrong format that shows an error, and the same postal code, which should stop the shopper from going on to payment. The blank bank name test and the last one are marked `test.fail` because of Toolshop bugs.
- UI specs in folders by feature domain, not by role, under `tests/ui/featureSpecs/`. The authentication tests live in `tests/ui/featureSpecs/authentication/`, and the checkout tests in `tests/ui/featureSpecs/checkout/`.
- Two API tests in the `api` project, in `tests/api/featureSpecs/authentication/`: a customer login with valid credentials returns 200 and a bearer token, and a wrong password on a newly registered account returns 401 and an `Unauthorized` error. The second test registers that account itself, with a new email each run. Both check the status, the JSON content type, and the body.
- Five access-control API tests in the same folder. `GET /users/me` with a new customer's token returns 200 and that customer's account. The test registers the customer with every field `POST /users/register` accepts, and checks that each one except the password comes back with the value it sent, that the id matches the registration, and that there's no password field. Without a token it returns 401 and `Unauthorized`. `GET /users` with the seeded admin's token returns 200 and a page with the seven page keys and at least one user. It doesn't check which users are on the page, since `getAllUsers` sets no sort order. A customer token gets 403 and `Forbidden` from `GET /users` and from `DELETE /users/{userId}`. The `/users/me` test and the two 403 tests register their own customer, and the delete test also registers the user it tries to delete. The delete test then confirms as admin that the user still exists. Each checks the status, the JSON content type, and the body.
- A `registerUser` fixture that registers a new user through the API with a unique email, returns every value sent plus the id, and deletes every user it registered as admin when the test ends. It tries every deletion before failing, so one failure doesn't leave the rest behind. It calls the `registerUserViaApi` helper in `tests/utils/api-users.ts`. A `loginForToken` helper in `tests/utils/api-auth.ts` logs in through the API and returns the token; the setup project, the `registerUser` fixture, the access-control tests, and the checkout tests use it.
- A `hammerCart` fixture that finds the hammer, creates a cart holding one, gives the test the product and the cart id, and deletes the cart when the test ends. It accepts a 404 from the delete, since placing an order already deletes the cart. It calls the `createHammerCartViaApi` helper in `tests/utils/api-carts.ts`. All the checkout tests use it.
- ESLint with type-aware typescript-eslint rules, which catch a missing `await`, and eslint-plugin-playwright.
- TypeScript as a direct dev dependency and a strict `tsconfig.json`, checked with `npx tsc --noEmit`.
- GitHub Actions running lint and the type check, then the suite against Toolshop in Docker Compose.

Everything below this section is the target. Update this section as each piece lands, and update the doc in the same pull request as any change to the design.

## Goals

- Every spec states its role, so a forgotten role can't pass silently.
- Parallel tests never share data that a test changes.

## Projects

- `setup`: once-per-run steps (reseed the database, confirm the API is up). No login. Every other project depends on it. Playwright's docs recommend a setup project over `globalSetup`, because its steps show in the HTML report, record traces, and can use fixtures.
- `api`: `tests/api`, no browser.
- `chrome`: `tests/ui`, every UI test.
- `firefox` and `webkit`: `tests/ui`, smoke only (`grep: /@smoke/`).
- Mobile browser projects come later, if needed.

Projects split by browser, not by role. The browser sits above the role when tracing a failure, since reports show the project name. A logged-out user has no role. Roles change more often than browsers.

## Roles and login state

- Each spec imports one named test object: `testGuest`, `testCustomer`, or `testAdmin`.
- `testCustomer` and `testAdmin` override `storageState` (test-scoped) with the file from their role's worker fixture. That fixture logs in through the API the first time a test in the worker needs the role.
- `testGuest` overrides `storageState` with an empty state, `{ cookies: [], origins: [] }`, so it starts logged out whatever the project sets. Guests need no login fixture.
- Login state lives in each test's browser context. Workers aren't split by role.
- Run one role alone by tag: `npx playwright test --grep @admin`.

## Tokens

Toolshop tokens last 5 minutes (`JWT_TTL`). A refresh blacklists the old token at once, and it works only within 60 minutes of the original login. A refreshed token never reaches the worker's state file, so the first refresh breaks every later test in that worker.

- A test-scoped automatic fixture on `testCustomer` and `testAdmin` checks the role's token before every test. When the token is near expiry or expired, the fixture logs in again through the API and rewrites the state file.
- Log in again; don't refresh. A refresh fails on a token that's already dead, and it never extends the 60-minute window.
- The per-role API client gets its token through the same check.
- A clock check can't see a token killed early, so a logout test logs in on its own.

## Fixtures

- Worker-scoped: one login per role, and one customer and one admin account per worker.
- Test-scoped: the `storageState` override, the token check, page objects, the multi-user fixture, the per-role API client, and data fixtures.
- Specs compose what they need with `mergeTests`, for example `testAdmin` merged with the products feature fixtures. Feature fixtures extend the base test and stay role-free; the role comes in through the merge.
- Data fixtures call data helpers. Helpers aren't test objects.

## Test data and accounts

- The deciding question: does any test change this data? Read-only data, such as catalog products, comes from the seed. Data a test changes or needs for itself, such as an order, comes from a test-scoped fixture that creates it by API and deletes it in teardown. Fixture teardown runs even when the test fails.
- Customers: `POST /users/register`. Admins: register, then the seeded admin sends `PUT /users/{id}` with the full user plus `"role": "admin"`. `PATCH` returns success but drops `role`.
- Account emails combine `workerIndex` with a run ID. `parallelIndex` repeats after a worker restarts, which gives a 409.
- The setup project reseeds at the start of each run, which covers teardown that never ran.

## Cross-role tests

- One test has one default page, so each extra role gets its own context from the multi-user fixture.
- Each role context passes its state file. The guest context passes `{ cookies: [], origins: [] }`, because `browser.newContext()` inside a test inherits every `use` option it doesn't pass, `storageState` included.
- Example: an admin changes a product's price and a guest sees it. It lives in `tests/ui/featureSpecs/products/`, tagged `@admin` and `@guest`, in regression on one browser. A shallow guest-sees-price check can carry pricing in smoke.

## Page objects and components

- Page objects only where a page is complex or a flow repeats: product (with a search component), cart and checkout (with a checkout tracker), customer account, admin, and login once the login specs move.
- Component objects for UI on several pages: the header nav and pagination.
- Test-scoped fixtures build them. They read the UI and never take values a test checks.

## Folders

```
tests/
├── setup/
├── (worker fixtures and data helpers)
├── api/featureSpecs/
│   ├── <feature>/        grouped the way the API docs group endpoints
│   └── e2e/
└── ui/
    ├── featureSpecs/
    │   ├── <feature>/    specs plus that feature's testFixtures
    │   ├── pageObjects/
    │   └── e2e/
    └── components/
```

Rule: code lives in the lowest folder that holds everything using it. Folders follow features; roles live in tags.

## Tags and smoke

- Role tags (`@guest`, `@customer`, `@admin`) match the imported test object. Tags only label and filter, so a wrong tag never fails a test. Lint can compare a role tag to the import; only review can judge `@smoke`.
- Smoke holds critical, shallow checks worth a run in every browser: behavior a browser can change. Critical flows that behave the same everywhere go in regression on one browser.
- Trade-off: a browser-only break outside smoke passes every run, so spot-check changed areas in the other browsers.

## Imports and lint

- ESLint `no-restricted-imports` bars spec files from importing `test` from `@playwright/test`. Scope the rule by spec file pattern, since setup files import `test as setup` legitimately.
- Fixture files, setup files, `playwright.config.ts`, and page objects still import from the package. Specs may import `expect`, which carries no role.
- CI runs `npm run lint` and `npx tsc --noEmit` before the tests. Playwright doesn't check types, and its docs recommend running the TypeScript compiler alongside it.
- If the suite adds custom matchers with `expect.extend`, specs import `expect` from the fixtures file.
