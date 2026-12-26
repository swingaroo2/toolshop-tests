import { type Locator, type Page } from "@playwright/test";

type BillingAddress = {
  country: string;
  postal_code: string;
  house_number: string;
};

type BankAccount = {
  bankName: string;
  accountName: string;
  accountNumber: string;
};

type PostcodeLookup = { street: string; city: string; state: string };

export class CheckoutPage {
  // Every step has its own button with this name, but only one step shows at a time.
  readonly proceedButton: Locator;

  readonly signInTab: Locator;
  readonly email: Locator;
  readonly password: Locator;
  readonly loginButton: Locator;
  readonly alreadyLoggedIn: Locator;

  readonly country: Locator;
  readonly postalCode: Locator;
  readonly houseNumber: Locator;
  readonly street: Locator;
  readonly city: Locator;
  readonly state: Locator;
  readonly addressError: Locator;

  readonly paymentMethod: Locator;
  readonly bankName: Locator;
  readonly accountName: Locator;
  readonly accountNumber: Locator;
  readonly confirmButton: Locator;
  readonly paymentSuccess: Locator;
  readonly paymentError: Locator;
  readonly invoiceNumber: Locator;

  constructor(private readonly page: Page) {
    this.proceedButton = page.getByRole("button", {
      name: "Proceed to checkout",
    });

    this.signInTab = page.getByRole("tab", { name: "Sign in" });
    this.email = page.getByRole("textbox", { name: "Email address" });
    this.password = page.getByRole("textbox", { name: "Password" });
    this.loginButton = page.getByRole("button", { name: "Login" });
    this.alreadyLoggedIn = page.getByText("you are already logged in");

    this.country = page.getByRole("combobox", { name: "Country" });
    this.postalCode = page.getByRole("textbox", { name: "Postal code" });
    this.houseNumber = page.getByRole("textbox", { name: "House number" });
    this.street = page.getByRole("textbox", { name: "Street" });
    this.city = page.getByRole("textbox", { name: "City" });
    this.state = page.getByRole("textbox", { name: "State" });
    this.addressError = page.getByRole("alert");

    this.paymentMethod = page.getByRole("combobox", { name: "Payment method" });
    this.bankName = page.getByRole("textbox", { name: "Bank name" });
    this.accountName = page.getByRole("textbox", { name: "Account name" });
    this.accountNumber = page.getByRole("textbox", { name: "Account number" });
    this.confirmButton = page.getByRole("button", { name: "Confirm" });
    this.paymentSuccess = page.getByText("Payment was successful");
    // The alert has no role or label, and its text is what the tests check.
    this.paymentError = page.locator('[data-test="payment-error-message"]');
    this.invoiceNumber = page
      .getByText("Thanks for your order!")
      .getByText(/^INV-\d+$/);
  }

  // Opens checkout with a cart made through the API. The UI looks for the cart in
  // sessionStorage, which storageState doesn't carry.
  async gotoWithCart(cartId: string, quantity: number): Promise<void> {
    await this.page.addInitScript(
      (cart) => {
        sessionStorage.setItem("cart_id", cart.id);
        sessionStorage.setItem("cart_quantity", String(cart.quantity));
      },
      { id: cartId, quantity },
    );
    await this.page.goto("/checkout");
  }

  async proceed(): Promise<void> {
    await this.proceedButton.click();
  }

  async signIn(email: string, password: string): Promise<void> {
    await this.signInTab.click();
    await this.email.fill(email);
    await this.password.fill(password);
    await this.loginButton.click();
  }

  // Returns the lookup's reply, which the form uses to fill street, city, and state.
  // For a signed-in user, wait for the saved address to load before calling this, or
  // it can overwrite the typed values.
  async fillAddress(address: BillingAddress): Promise<PostcodeLookup> {
    await this.country.selectOption(address.country);
    await this.postalCode.fill(address.postal_code);
    // The saved address and the country change send lookups too, so match this one.
    const lookupResponse = this.page.waitForResponse((response) => {
      const { pathname, searchParams } = new URL(response.url());
      return (
        pathname.endsWith("/postcode-lookup") &&
        searchParams.get("postcode") === address.postal_code &&
        searchParams.get("house_number") === address.house_number
      );
    });
    await this.houseNumber.fill(address.house_number);
    return (await (await lookupResponse).json()) as PostcodeLookup;
  }

  async choosePaymentMethod(method: string): Promise<void> {
    await this.paymentMethod.selectOption(method);
  }

  async fillBankAccount(account: BankAccount): Promise<void> {
    await this.bankName.fill(account.bankName);
    await this.accountName.fill(account.accountName);
    await this.accountNumber.fill(account.accountNumber);
  }

  // The first click checks the payment. Once that succeeds, a second places the order.
  async confirm(): Promise<void> {
    await this.confirmButton.click();
  }
}
