# QA Automation Engineer – Take-Home Assignment

## Task 1 implementation status

This repository implements Task 1 (SauceDemo UI automation).

### Setup

```powershell
npm ci
npx playwright install chromium
```

### Commands

```powershell
npm run typecheck
npm run test:ui
npm run test:smoke
npm run test:regression
npm run test:task1
npm run report
```

The standard-user setup creates `.auth/standard.json` once and reuses it for inventory and checkout tests. Login tests deliberately run without storage state. Tests use Page Objects, reusable fixtures, reliable locators, and web-first assertions. The framework does not use fixed waits or shared cart state.

---

## 1. Applications under test

| Target | URL                                                                                                   |
| ------ | ----------------------------------------------------------------------------------------------------- |
| UI     | https://www.saucedemo.com                                                                             |
| API    | https://restful-booker.herokuapp.com ([docs](https://restful-booker.herokuapp.com/apidoc/index.html)) |

Both are public demo systems. The suite does **not** load-test them: workers are capped and no stress scenarios are included.

---

## 2. Setup

**Prerequisites:** Node.js 18+ and npm.

```bash
git clone <your-repo-url>
cd <repo-folder>
npm ci
npx playwright install --with-deps chromium
```

Optional environment variables (defaults are in `playwright.config.ts`):

```bash
cp .env.example .env
# BASE_URL=https://www.saucedemo.com
# API_URL=https://restful-booker.herokuapp.com
# ADMIN_USER=admin
# ADMIN_PASS=password123
```

---

## 3. Running the tests

| Purpose              | Command                                                         |
| -------------------- | --------------------------------------------------------------- |
| Everything           | `npx playwright test`                                           |
| Smoke subset         | `npx playwright test --grep @smoke`                             |
| Regression subset    | `npx playwright test --grep @regression`                        |
| UI only              | `npx playwright test --project=ui`                              |
| API only             | `npm run test:api` or `npm run test:task2`                      |
| API smoke            | `npm run test:api:smoke`                                        |
| API regression       | `npm run test:api:regression`                                   |
| Legacy (fixed) tests | `npx playwright test tests/legacy`                              |
| Flakiness check      | `npx playwright test tests/legacy --repeat-each=10 --workers=4` |
| Headed / debug       | `npx playwright test --headed` / `npx playwright test --debug`  |
| HTML report          | `npx playwright show-report`                                    |
| Lint                 | `npm run lint`                                                  |

---

## 4. Project structure

```
.
├── .github/workflows/playwright.yml   # CI (bonus)
├── playwright.config.ts
├── tests/
│   ├── auth.setup.ts                  # logs in once, saves storageState
│   ├── ui/                            # login, sorting, cart, checkout, validation, reload
│   ├── api/                           # booking CRUD, negative scenarios
│   ├── legacy/                        # the four corrected tests from the appendix
│   └── exploratory/                   # automated confirmed finding (test.fail)
├── pages/                             # Page Objects (LoginPage, InventoryPage, CartPage, CheckoutPage ...)
├── api/                               # BookingClient (small API client layer)
├── fixtures/                          # custom fixtures (page objects, authenticated pages, booking factory)
├── test-data/                         # users, products, booking payload builders
├── bug-reports/                       # written findings + screenshots
└── README.md
```

---

## 5. Design decisions

- **Page Object Model + fixtures.** Page objects expose intent-level methods (`inventory.addToCart('sauce-labs-backpack')`) and hold all locators. Fixtures inject ready-to-use page objects so tests contain no setup boilerplate.
- **Locators.** `getByTestId` (configured with `testIdAttribute: 'data-test'`), `getByRole` and `getByText` are preferred. No XPath or positional CSS selectors.
- **Web-first assertions only.** `expect(locator).toHaveText / toHaveCount / toBeVisible` auto-retry; there are no `waitForTimeout` calls anywhere.
- **Authentication.** `auth.setup.ts` logs in once with `standard_user` and writes `storageState` to `.auth/standard.json`. UI tests that don't test login itself reuse it. Login tests, and tests needing other users (`locked_out_user`, `problem_user`, `performance_glitch_user`), start unauthenticated.
- **Test independence.** Each test builds its own state (e.g. adds its own items) and shares nothing through module-level variables. Cart state lives in the browser context, which Playwright isolates per test. Tests pass in any order and in parallel.
- **API layer.** `BookingClient` wraps endpoints (`auth`, `create`, `get`, `update`, `patch`, `delete`). Each test creates its own booking via a fixture and **deletes it in teardown**, so data is isolated and cleaned up even when the test fails.
- **Checkout maths.** Item total is computed from the displayed item prices, tax and total are parsed from the summary page, and the assertions check `item total + tax = total` (with rounding to cents) rather than hardcoding expected values.
- **Tags.** `@smoke` marks a small, fast, critical-path set (login, add to cart, complete checkout, API create/get). `@regression` marks the broader set.
- **Parallelism.** `fullyParallel: true`; workers are limited in CI to be polite to the public demo systems. Retries: 0 locally, 1 in CI.

---

## 6. Task 3 – Debugging unreliable tests

The four original tests are preserved in `tests/legacy/legacy.original.spec.ts.txt` (not executed) for reference. Corrected versions are in `tests/legacy/legacy.spec.ts`.

### 6.1 Diagnosis

| Test                          | What is wrong                                                                                                                                                                                                                                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **login works**               | `page.fill(...)` calls are not awaited, so the click can run before the fields are filled (race, worse on slow connections). It then relies on a fixed `waitForTimeout(3000)` and a one-off `isVisible()` snapshot, which is either too slow or too short and never retries.                                     |
| **add item to cart**          | It depends on the module-level `cartCount`, which is mutated by tests and so breaks under a different order, parallel workers or retries (the badge is "1" for a fresh browser context but the expected value may be 2+). It also uses a brittle positional XPath and reads `textContent()` once, with no retry. |
| **cart has two items**        | It never opens the cart page, so `.cart_item` is always absent, and `toBeGreaterThanOrEqual(0)` is true for any count, so it can never fail. It also writes to the shared `cartCount`, which is never used here.                                                                                                 |
| **sort by price low to high** | It only asserts `prices.length > 0`, which passes whether or not sorting works. The test never checks order.                                                                                                                                                                                                     |

### 6.2 Corrected versions

```ts
import { test, expect, Page } from "@playwright/test";

async function login(page: Page, user: string) {
  await page.goto("/");
  await page.getByTestId("username").fill(user);
  await page.getByTestId("password").fill("secret_sauce");
  await page.getByTestId("login-button").click();
}

test.describe("legacy suite (fixed)", () => {
  test("login works", async ({ page }) => {
    await login(page, "standard_user");
    await expect(page).toHaveURL(/inventory\.html/);
    await expect(page.getByTestId("title")).toHaveText("Products");
  });

  test("add item to cart", async ({ page }) => {
    await login(page, "standard_user");
    await page.getByTestId("add-to-cart-sauce-labs-backpack").click();
    await expect(page.getByTestId("shopping-cart-badge")).toHaveText("1");
  });

  test("cart has two items", async ({ page }) => {
    await login(page, "performance_glitch_user"); // slow user: web-first assertions absorb the delay
    await expect(page).toHaveURL(/inventory\.html/);
    await page.getByTestId("add-to-cart-sauce-labs-backpack").click();
    await page.getByTestId("add-to-cart-sauce-labs-bike-light").click();
    await page.getByTestId("shopping-cart-link").click();

    await expect(page.getByTestId("inventory-item")).toHaveCount(2);
    await expect(page.getByTestId("inventory-item-name")).toHaveText([
      "Sauce Labs Backpack",
      "Sauce Labs Bike Light",
    ]);
  });

  test("sort by price low to high", async ({ page }) => {
    await login(page, "standard_user");
    await page.getByTestId("product-sort-container").selectOption("lohi");

    const prices = page.getByTestId("inventory-item-price");
    await expect(prices.first()).toHaveText("$7.99"); // lowest price on the demo catalogue

    const values = (await prices.allTextContents()).map((p) =>
      Number(p.replace("$", "")),
    );
    expect(values.length).toBeGreaterThan(1);
    expect(values).toEqual([...values].sort((a, b) => a - b));
  });
});
```

_(Adjust selectors/values to match your final page objects if you refactored these tests to use them.)_

### 6.3 Result of the repeat run

```bash
npx playwright test tests/legacy --repeat-each=10 --workers=4
```

```
TODO: paste the terminal output here, e.g.
  40 passed (XXs)
```

### 6.4 What changed (summary)

- Awaited every Playwright action.
- Removed `waitForTimeout`; replaced with auto-retrying web-first assertions.
- Replaced XPath and class selectors with `data-test` locators.
- Removed shared `cartCount`; each test starts from a clean browser context and asserts literal expected values.
- `cart has two items` now actually opens the cart and asserts exact count and item names.
- `sort` now asserts the real order of prices against a sorted copy.

### 6.5 Two practices to avoid these issues in future

1. **Use web-first assertions and never fixed waits.** Let Playwright auto-wait and retry (`await expect(locator).toHaveText(...)`) instead of `waitForTimeout` or one-shot reads like `isVisible()`/`textContent()`. Enable the `@typescript-eslint/no-floating-promises` lint rule (and `eslint-plugin-playwright`) so missing `await`s fail in CI.
2. **Keep every test independent and prove that it can fail.** No module-level mutable state, and each test sets up its own data. Run with `--repeat-each` and `--fully-parallel` and in shuffled order, and review each assertion by asking, "would this fail if the feature were broken?" (temporarily breaking the feature or using `test.fail()` is a quick check).

---

## 7. Task 4 – Exploratory testing

Full write-ups and screenshots are in `bug-reports/`. Only issues that I could reproduce more than once are listed.

> **TODO:** Verify each finding yourself and replace the draft below with what you actually observed. The hints are **candidates to check, not confirmed defects.** Do not submit anything you could not reproduce.

### Finding 1 – `problem_user`: TODO title (e.g. product sorting does not reorder items / checkout form overwrites a field)

- **Steps to reproduce:** 1. … 2. … 3. …
- **Expected:** …
- **Actual:** …
- **Severity:** TODO (High/Medium/Low) – justification: …
- **Evidence:** `bug-reports/screenshots/finding-1.png`

### Finding 2 – `performance_glitch_user`: TODO title

- **Steps to reproduce:** …
- **Expected:** …
- **Actual:** … (include measured timings, e.g. login took X s vs Y s for `standard_user`, over N runs)
- **Severity:** TODO – justification: …
- **Evidence:** TODO (screenshot, trace or timing log)

### Automated finding

The most important confirmed finding is automated in `tests/exploratory/` using `test.fail()`, so it will start reporting as "unexpectedly passed" (and the annotation can be removed) once the defect is fixed.

---

## 8. Task 2 – API testing notes

**Covered scenarios**

- `POST /auth` – valid and invalid credentials
- `POST /booking` – create, and validate response structure and fields
- `GET /booking/:id` – retrieve and compare with the created data
- `PUT /booking/:id` – full update (requires token)
- `PATCH /booking/:id` – partial update (requires token)
- `DELETE /booking/:id` – delete, then verify `GET` returns 404
- Negatives – malformed/missing-field payloads, non-existent ID, missing or invalid token

**Verified run**

```powershell
npm run test:task2
```

Result: **5 passed** on 2026-12-03.

**Observed behaviours worth examining (bonus)**

These observations come from live Playwright assertions. They are classified conservatively rather than presumed to be defects.

| Observation                                                            | Request / Response evidence                                                                  | Assessment                                                                                        |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Invalid authentication returns HTTP 200 instead of 401/403             | `POST /auth` with `admin` / wrong password returned `200` and `{"reason":"Bad credentials"}` | API contract/documentation ambiguity; likely by current API design, not an infrastructure defect. |
| Successful delete is accepted with 200 or 201                          | The suite verifies deletion, then verifies `GET` returns `404`                               | The API commonly returns 201 for delete, so tests allow 200/201 rather than assuming 200 only.    |
| Missing booking is reported as 404                                     | `GET /booking/2147483647` returned `404`                                                     | Normal REST behavior.                                                                             |
| Missing or invalid authentication was tested on PUT, PATCH, and DELETE | Requests with an empty token were checked for 401 or 403 responses                           | Authentication enforcement works for these operations.                                            |

---

## 9. CI and lint (bonus)

- **GitHub Actions** (`.github/workflows/playwright.yml`): installs dependencies and Chromium, runs lint, then runs the test suite and uploads the HTML report and traces as artifacts.
- **Lint:** `npm run lint` (ESLint with `@typescript-eslint` and `eslint-plugin-playwright`); `npm run lint:fix` to auto-fix.

---

## 10. Known gaps and assumptions

- Chromium only; no cross-browser or mobile projects.
- The public demo systems are shared and can be slow or reset at any time. The Restful-Booker data is shared with other users, so tests only touch bookings they create themselves.
- SauceDemo's checkout does not persist an order server-side, so "order complete" is verified from the UI confirmation only.
- API response schema checks are manual field and type assertions rather than a full JSON-schema validator.
- No visual regression, accessibility or performance testing.
- `performance_glitch_user` timeouts are increased only for tests that use this user.
- TODO: add anything left incomplete.

---

## 11. AI assistance disclosure

AI tools (Claude) were used to TODO (e.g. draft this README structure and scaffold some boilerplate). I reviewed all submitted code and can explain it, including the debugging rationale for each legacy test.

---

## 12. Git history

Commits are small and meaningful (e.g. `chore: scaffold playwright config`, `feat(ui): add checkout page object and totals test`, `fix(legacy): await actions and assert sort order`). The `.git` folder is included in the submission.
