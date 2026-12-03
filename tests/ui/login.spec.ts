import { test, expect, TEST_PASSWORD } from '../../src/fixtures';

test.describe('Login', () => {
  test('logs in successfully with a standard user @smoke', async ({ page, loginPage, inventoryPage }) => {
    await loginPage.open();
    await loginPage.login('standard_user', TEST_PASSWORD);
    await inventoryPage.expectLoaded();
    await expect(page).toHaveURL(/inventory\.html/);
  });

  test('shows an error for a locked out user @regression', async ({ loginPage }) => {
    await loginPage.open();
    await loginPage.login('locked_out_user', TEST_PASSWORD);
    await loginPage.expectLoginError('Sorry, this user has been locked out');
  });

  test('shows an error for invalid credentials @regression', async ({ loginPage }) => {
    await loginPage.open();
    await loginPage.login('invalid_user', 'invalid_password');
    await loginPage.expectLoginError('Username and password do not match');
  });
});
