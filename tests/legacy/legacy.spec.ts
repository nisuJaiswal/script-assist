import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, username: string): Promise<void> {
  await page.goto("/");
  await page.getByPlaceholder("Username").fill(username);
  await page.getByPlaceholder("Password").fill("secret_sauce");
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page).toHaveURL(/inventory\.html/);
}

test.describe("legacy suite (fixed)", () => {
  test("login works", async ({ page }) => {
    await login(page, "standard_user");
    await expect(page.getByText("Products", { exact: true })).toBeVisible();
  });

  test("add item to cart", async ({ page }) => {
    await login(page, "standard_user");

    const inventoryItem = page
      .locator('[data-test="inventory-item"]')
      .filter({ has: page.getByText("Sauce Labs Backpack", { exact: true }) });
    await inventoryItem.getByRole("button", { name: "Add to cart" }).click();

    await expect(page.locator('[data-test="shopping-cart-badge"]')).toHaveText(
      "1",
    );
  });

  test("cart has two items", async ({ page }) => {
    await login(page, "performance_glitch_user");

    await page
      .locator('[data-test="inventory-item"]')
      .filter({ has: page.getByText("Sauce Labs Backpack", { exact: true }) })
      .getByRole("button", { name: "Add to cart" })
      .click();
    await page
      .locator('[data-test="inventory-item"]')
      .filter({ has: page.getByText("Sauce Labs Bike Light", { exact: true }) })
      .getByRole("button", { name: "Add to cart" })
      .click();
    await page.locator('[data-test="shopping-cart-link"]').click();

    await expect(page.locator('[data-test="inventory-item"]')).toHaveCount(2);
    await expect(page.locator('[data-test="inventory-item-name"]')).toHaveText([
      "Sauce Labs Backpack",
      "Sauce Labs Bike Light",
    ]);
  });

  test("sort by price low to high", async ({ page }) => {
    await login(page, "standard_user");
    await page.getByRole("combobox", { name: "Sort" }).selectOption("lohi");

    const priceLocators = page.locator('[data-test="inventory-item-price"]');
    await expect(priceLocators).not.toHaveCount(0);

    const prices = (await priceLocators.allTextContents()).map((price) =>
      Number(price.replace("$", "")),
    );
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });
});
