import { test, expect } from "../../src/fixtures";

test.describe("Checkout", () => {
  test("validates required checkout fields @smoke", async ({
    page,
    inventoryPage,
    cartPage,
    checkoutPage,
  }) => {
    await page.goto("/inventory.html");
    await inventoryPage.addItemByName("Sauce Labs Backpack");
    await inventoryPage.openCart();
    await cartPage.checkout();

    await checkoutPage.continue();
    await checkoutPage.expectValidationError("First Name is required");

    await checkoutPage.enterInformation("Test", "", "");
    await checkoutPage.continue();
    await checkoutPage.expectValidationError("Last Name is required");

    await checkoutPage.enterInformation("Test", "User", "");
    await checkoutPage.continue();
    await checkoutPage.expectValidationError("Postal Code is required");
  });

  test("completes checkout and verifies item, tax and order totals @smoke", async ({
    page,
    inventoryPage,
    cartPage,
    checkoutPage,
  }) => {
    await page.goto("/inventory.html");
    await inventoryPage.addItemByName("Sauce Labs Backpack");
    await inventoryPage.addItemByName("Sauce Labs Bike Light");
    await inventoryPage.openCart();

    await cartPage.expectItemCount(2);
    expect(await cartPage.names()).toEqual([
      "Sauce Labs Backpack",
      "Sauce Labs Bike Light",
    ]);

    const itemPrices = await cartPage.numericPrices();
    const expectedItemTotal = itemPrices.reduce((sum, price) => sum + price, 0);

    await cartPage.checkout();
    await checkoutPage.enterInformation("Test", "User", "12345");
    await checkoutPage.continue();
    await checkoutPage.expectValidTotals(expectedItemTotal);
    await checkoutPage.finish();
  });
});
