import { test, expect, loginAs } from '../../src/fixtures';

test.describe('Inventory and cart', () => {
  test('sorts products by name A-Z and Z-A @smoke', async ({ page, loginPage, inventoryPage }) => {
    await loginAs(page, loginPage, 'standard_user');
    await inventoryPage.expectLoaded();

    await inventoryPage.sortBy('az');
    const ascending = await inventoryPage.names();
    expect(ascending).toEqual([...ascending].sort((a, b) => a.localeCompare(b)));

    await inventoryPage.sortBy('za');
    const descending = await inventoryPage.names();
    expect(descending).toEqual([...descending].sort((a, b) => b.localeCompare(a)));
  });

  test('sorts products by price low-to-high and high-to-low @regression', async ({ page, loginPage, inventoryPage }) => {
    await loginAs(page, loginPage, 'standard_user');

    await inventoryPage.sortBy('lohi');
    const lowToHigh = await inventoryPage.numericPrices();
    expect(lowToHigh).toEqual([...lowToHigh].sort((a, b) => a - b));

    await inventoryPage.sortBy('hilo');
    const highToLow = await inventoryPage.numericPrices();
    expect(highToLow).toEqual([...highToLow].sort((a, b) => b - a));
  });

  test('adds and removes an item while keeping the cart count accurate @smoke', async ({ page, loginPage, inventoryPage, cartPage }) => {
    await loginAs(page, loginPage, 'standard_user');

    await inventoryPage.addItemByName('Sauce Labs Backpack');
    await inventoryPage.expectCartCount(1);
    await inventoryPage.openCart();
    await cartPage.expectLoaded();
    await cartPage.expectItemCount(1);
    expect(await cartPage.names()).toContain('Sauce Labs Backpack');

    await cartPage.removeItem('Sauce Labs Backpack');
    await cartPage.expectItemCount(0);
  });

  test('preserves cart item count and contents after reload @regression', async ({ page, loginPage, inventoryPage, cartPage }) => {
    await loginAs(page, loginPage, 'standard_user');
    await inventoryPage.addItemByName('Sauce Labs Bike Light');
    await inventoryPage.openCart();

    await page.reload();
    await cartPage.expectLoaded();
    await cartPage.expectItemCount(1);
    expect(await cartPage.names()).toEqual(['Sauce Labs Bike Light']);
  });
});
