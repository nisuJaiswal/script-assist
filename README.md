# QA Automation Engineer – Take-Home Assignment

A Playwright and TypeScript automation framework for SauceDemo UI testing, Restful-Booker API testing, and correction of unreliable legacy tests.

## Applications under test

| Application | URL                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------ |
| UI          | https://www.saucedemo.com                                                                                          |
| API         | https://restful-booker.herokuapp.com ([API documentation](https://restful-booker.herokuapp.com/apidoc/index.html)) |

The public systems are shared demo environments, so tests create isolated data and avoid load testing.

## Setup

**Prerequisite:** Node.js 18 or newer.

```powershell
npm ci
npx playwright install chromium
```

## Running the tests

```powershell
npm run typecheck
npm run test:task1
npm run test:task2
npm run test:task3
npm run test:smoke
npm run test:regression
npm run report
```

| Purpose                  | Command                   |
| ------------------------ | ------------------------- |
| Task 1 UI suite          | `npm run test:task1`      |
| Task 2 API suite         | `npm run test:task2`      |
| Task 3 legacy repeat run | `npm run test:task3`      |
| All UI smoke tests       | `npm run test:smoke`      |
| All UI regression tests  | `npm run test:regression` |
| TypeScript validation    | `npm run typecheck`       |
| HTML report              | `npm run report`          |

## Project structure

```
.
├── playwright.config.ts
├── package.json
├── tests/
│   ├── auth.setup.ts
│   ├── ui/
│   │   ├── login.spec.ts
│   │   ├── inventory.spec.ts
│   │   └── checkout.spec.ts
│   ├── api/
│   │   └── booking.spec.ts
│   └── legacy/
│       ├── legacy.original.spec.ts.txt
│       └── legacy.spec.ts
└── src/
    ├── fixtures.ts
    ├── pages/
    │   ├── LoginPage.ts
    │   ├── InventoryPage.ts
    │   ├── CartPage.ts
    │   └── CheckoutPage.ts
    └── api/
        └── BookingClient.ts
```

## Task 1 – UI automation

Covered scenarios:

- Successful login for `standard_user` and unsuccessful login for `locked_out_user` and invalid credentials
- Name sorting A-Z and Z-A
- Price sorting low-to-high and high-to-low
- Adding and removing a cart item
- Exact cart count and contents
- Cart contents after page reload
- Checkout form validation
- Item total, tax, and order total verification
  - The cart item prices are summed independently, tax is verified as 8% of the subtotal rounded to cents, and the order total is verified as subtotal plus tax

The UI suite uses the Page Object Model and Playwright fixtures. `auth.setup.ts` logs in once as `standard_user` and stores browser state in `.auth/standard.json`. Inventory and checkout tests reuse this state; login tests run in a clean browser context.

Verified UI run: `npm run test:task1` passed 9 UI tests (plus the authentication setup project).

## Design decisions

- Page Objects hold locators and reusable browser actions.
- Custom fixtures expose ready-to-use Page Objects to tests.
- Tests use role, placeholder, text, and `data-test` locators instead of XPath.
- Web-first assertions provide automatic waiting.
- Tests create their own UI state and do not share cart variables.
- `@smoke` and `@regression` tags allow focused command-line runs.
- The API suite uses a `BookingClient` request-layer abstraction rather than a UI-style Page Object Model.

---

## Task 2 – API testing

**Covered scenarios**

- `POST /auth` – valid and invalid credentials
- `POST /booking` – create and validate the response structure and fields
- `GET /booking/:id` – retrieve and compare the created data
- `PUT /booking/:id` – full update with authentication, followed by `GET` verification
- `PATCH /booking/:id` – partial update with authentication, followed by `GET` verification
- `DELETE /booking/:id` – delete and verify a subsequent `GET` returns 404
- Negative scenarios – invalid credentials, missing authentication, malformed payloads, and missing IDs

**Verified run**

```powershell
npm run test:task2
```

Result: **5 passed** on 2026-12-03.

**Observed behaviours worth examining**

| Observation                                   | Request / response evidence                                                             | Assessment                                                                         |
| --------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Invalid authentication returns HTTP 200       | `POST /auth` with an invalid password returned `200` and `{"reason":"Bad credentials"}` | API contract ambiguity, rather than evidence of an infrastructure defect.          |
| Successful delete status varies               | The suite accepted 200 or 201, then verified `GET` returned 404                         | The API behavior is allowed by the test; 201 does not prevent successful deletion. |
| Missing booking returns 404                   | `GET /booking/2147483647` returned 404                                                  | Normal REST behavior for a missing resource.                                       |
| Unauthorized updates and deletes are rejected | PUT, PATCH, and DELETE were checked with missing authentication                         | Authentication enforcement is working.                                             |

The reusable `BookingClient` in `src/api/BookingClient.ts` owns endpoint calls and authentication. Tests create unique booking data and clean up created bookings with a delete call in success or `finally` paths.

---

## Task 3 – Debugging unreliable tests

The four original tests are preserved in `tests/legacy/legacy.original.spec.ts.txt` (not executed) for reference. Corrected versions are in `tests/legacy/legacy.spec.ts`.

### 3.1 Diagnosis

| Test                          | What was wrong                                                                                                                                               | Change made                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **login works**               | Username/password `fill` calls were not awaited. The test used `waitForTimeout(3000)` and a one-shot `isVisible()` check, making timing the deciding factor. | Added a shared login helper that awaits navigation, both fills, the click, and `toHaveURL(/inventory\.html/)`.                           |
| **add item to cart**          | Module-level `cartCount` leaked state between tests. The XPath was positional and `textContent()` was a one-shot read.                                       | Removed shared state, selected the Backpack by visible name and data-test inventory item, and asserted the badge with `toHaveText('1')`. |
| **cart has two items**        | The test never opened the cart, used weak `>= 0`, and added an arbitrary second item by positional button order.                                             | Opened the cart, selected the Backpack and Bike Light by name, asserted exact item count and exact item names.                           |
| **sort by price low to high** | It only checked that price text existed, so broken sorting could pass.                                                                                       | Selected `lohi`, converted prices to numbers, and asserted the array equals a numerically sorted copy.                                   |

### 3.2 Highlighted code changes

**Login:**

```ts
// Before: fill calls were not awaited and timing used a fixed sleep.
page.fill("#user-name", "standard_user");
page.fill("#password", "secret_sauce");
await page.waitForTimeout(3000);

// After: every action is awaited and navigation is asserted.
await page.getByPlaceholder("Username").fill(username);
await page.getByPlaceholder("Password").fill("secret_sauce");
await page.getByRole("button", { name: "Login" }).click();
await expect(page).toHaveURL(/inventory\.html/);
```

**Add item:**

```ts
// Before: shared cartCount and a positional XPath.
cartCount++;
await page.click("//div[@class='inventory_list']/div[1]/div[3]/button");

// After: isolated state and a product-name/data-test locator.
const inventoryItem = page
  .locator('[data-test="inventory-item"]')
  .filter({ has: page.getByText("Sauce Labs Backpack", { exact: true }) });
await inventoryItem.getByRole("button", { name: "Add to cart" }).click();
await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText("1");
```

**Two-item cart:**

```ts
// Before: count was never checked on the cart and the assertion could not fail.
const items = await page.locator(".cart_item").count();
expect(items).toBeGreaterThanOrEqual(0);

// After: exact cart count and exact item names.
await page.locator('[data-test="shopping-cart-link"]').click();
await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(2);
await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText([
  "Sauce Labs Backpack",
  "Sauce Labs Bike Light",
]);
```

**Price sorting:**

```ts
// Before: the test only proved that price text existed.
expect(prices.length).toBeGreaterThan(0);

// After: price values are parsed and the complete order is checked.
await page.getByRole("combobox", { name: "Sort" }).selectOption("lohi");
const prices = (await priceLocators.allTextContents()).map((price) =>
  Number(price.replace("$", "")),
);
expect(prices).toEqual([...prices].sort((a, b) => a - b));
```

### 3.3 Repeat-run result

```bash
npx playwright test tests/legacy --repeat-each=10 --workers=4
```

```text
Running 40 tests using 4 workers
40 passed (1.5m)
```

The first repeated run exposed an instability in the cart test where positional button selection could choose a different product under `performance_glitch_user`. The correction now selects named inventory items before opening the cart.

### 3.4 Two practices used to prevent these issues

1. **Use web-first assertions and never fixed waits.** Playwright locators and assertions retry while the UI settles instead of relying on `waitForTimeout()` or one-shot reads.
2. **Keep tests independent and assert behavior that can fail.** No module-level mutable state is used, and assertions check exact cart count, exact item names, URL state, and actual sort order.

---

## Known gaps and assumptions

- The framework currently runs in Chromium only.
- SauceDemo and Restful-Booker are public demo systems that may change or become unavailable.
- Restful-Booker is shared; tests use unique booking payloads and delete records they create.
- Checkout completion is verified from the UI confirmation page because the demo does not expose a server-side order record.
- API assertions validate status and important fields/types rather than using a full JSON schema validator.

## AI assistance disclosure

AI tools were used to help scaffold and implement the Playwright framework, tests, and documentation. I reviewed the implementation and verified the applicable test suites before submission.

## Git history

The repository includes a `.git` history with implementation commits. The submitter should review the final commit log and add or refine commit messages if needed before delivery.
