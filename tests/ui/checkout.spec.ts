import { test, expect, loginAs } from '../../src/fixtures';

test.describe('Checkout', () => {
  test('validates required checkout fields @smoke', async ({ page, loginPage, inventoryPage, cartPage, checkoutPage }) => {
    await loginAs(page, loginPage, 'standard_user');
    await inventoryPage.addItemByName('Sauce Labs Backpack');
    await inventoryPage.openCart();
    await cartPage.checkout();

    await checkoutPage.continue();
    await checkoutPage.expectValidationError('First Name is required');

    await checkoutPage.enterInformation('Test', '', '');
    await checkoutPage.continue();
    await checkoutPage.expectValidationError('Last Name is required');

    await checkoutPage.enterInformation('Test', 'User', '');
    await checkoutPage.continue();
    await checkoutPage.expectValidationError('Postal Code is required');
  });

  test('completes checkout and verifies item, tax and order totals @smoke', async ({ page, loginPage, inventoryPage, cartPage, checkoutPage }) => {
    await loginAs(page, loginPage, 'standard_user');
    await inventoryPage.addItemByName('Sauce Labs Backpack');
    await inventoryPage.addItemByName('Sauce Labs Bike Light');
    await inventoryPage.openCart();

    await cartPage.expectItemCount(2);
    expect(await cartPage.names()).toEqual([
      'Sauce Labs Backpack',
      'Sauce Labs Bike Light',
    ]);

    await cartPage.checkout();
    await checkoutPage.enterInformation('Test', 'User', '12345');
    await checkoutPage.continue();
    await checkoutPage.expectTotals(39.98);
    await checkoutPage.finish();
  });
});
