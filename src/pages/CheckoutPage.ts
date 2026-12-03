import { expect, Locator, Page } from '@playwright/test';

export class CheckoutPage {
  readonly firstName: Locator;
  readonly lastName: Locator;
  readonly postalCode: Locator;
  readonly continueButton: Locator;
  readonly error: Locator;
  readonly itemTotal: Locator;
  readonly tax: Locator;
  readonly total: Locator;
  readonly finishButton: Locator;
  readonly completeHeader: Locator;

  constructor(private readonly page: Page) {
    this.firstName = page.getByPlaceholder('First Name');
    this.lastName = page.getByPlaceholder('Last Name');
    this.postalCode = page.getByPlaceholder('Zip/Postal Code');
    this.continueButton = page.getByRole('button', { name: 'Continue' });
    this.error = page.locator('[data-test="error"]');
    this.itemTotal = page.locator('[data-test="subtotal-label"]');
    this.tax = page.locator('[data-test="tax-label"]');
    this.total = page.locator('[data-test="total-label"]');
    this.finishButton = page.getByRole('button', { name: 'Finish' });
    this.completeHeader = page.getByText('Thank you for your order!', { exact: true });
  }

  async enterInformation(firstName: string, lastName: string, postalCode: string): Promise<void> {
    await this.firstName.fill(firstName);
    await this.lastName.fill(lastName);
    await this.postalCode.fill(postalCode);
  }

  async continue(): Promise<void> {
    await this.continueButton.click();
  }

  async expectValidationError(message: string): Promise<void> {
    await expect(this.error).toContainText(message);
  }

  async expectTotals(expectedItemTotal: number): Promise<void> {
    await expect(this.itemTotal).toHaveText(`Item total: $${expectedItemTotal.toFixed(2)}`);
    const tax = await this.tax.textContent();
    const taxAmount = Number(tax?.replace('Tax: $', '') ?? '0');
    const expectedTotal = Number((expectedItemTotal + taxAmount).toFixed(2));
    await expect(this.total).toHaveText(`Total: $${expectedTotal.toFixed(2)}`);
  }

  async finish(): Promise<void> {
    await this.finishButton.click();
    await expect(this.completeHeader).toBeVisible();
  }
}
