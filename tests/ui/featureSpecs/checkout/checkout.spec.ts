import { testCustomer, expect } from "../../../../fixtures";
import { CHECKOUT_ADDRESS } from "../../../constants/checkout-address";
import { loginForToken } from "../../../utils/api-auth";
import { requireEnv } from "../../../utils/env";

testCustomer(
  "a customer's cash on delivery order is saved as they placed it",
  { tag: "@functional" },
  async ({ request, checkoutPage, hammerCart }) => {
    const apiUrl = requireEnv("API_URL");
    const { hammer, cartId } = hammerCart;

    await testCustomer.step("go through the cart and sign-in", async () => {
      await checkoutPage.gotoWithCart(cartId, 1);
      await checkoutPage.proceed();
      await expect(checkoutPage.alreadyLoggedIn).toBeVisible();
      await checkoutPage.proceed();
    });

    await testCustomer.step("fill in the billing address", async () => {
      // The saved profile address loads late and would overwrite typed values.
      await expect(checkoutPage.street).not.toHaveValue("");
      const lookup = await checkoutPage.fillAddress(CHECKOUT_ADDRESS);

      // The API rejects the order, with no message in the UI, if these differ.
      await expect(checkoutPage.city).toHaveValue(lookup.city);
      await expect(checkoutPage.state).toHaveValue(lookup.state);
      await checkoutPage.proceed();
    });

    await testCustomer.step("pay with cash on delivery", async () => {
      await checkoutPage.choosePaymentMethod("Cash on Delivery");

      // The first click checks the payment, and the second places the order.
      await checkoutPage.confirm();
      await expect(checkoutPage.paymentSuccess).toBeVisible();
      await checkoutPage.confirm();
    });

    const invoiceNumber = await testCustomer.step(
      "read the invoice number from the confirmation",
      async () => {
        await expect(checkoutPage.invoiceNumber).toBeVisible();
        return checkoutPage.invoiceNumber.innerText();
      },
    );

    await testCustomer.step("check the saved invoice", async () => {
      const customerToken = await loginForToken(
        request,
        requireEnv("EMAIL_CUSTOMER"),
        requireEnv("PASSWORD_CUSTOMER"),
      );
      const response = await request.get(`${apiUrl}/invoices/search`, {
        params: { q: invoiceNumber },
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      expect(response.status()).toBe(200);
      const { data: invoices } = (await response.json()) as { data: unknown[] };

      // toMatchObject ignores extra fields, but arrays must match in length, so
      // this also checks for exactly one invoice with exactly one line.
      expect(invoices).toMatchObject([
        {
          invoice_number: invoiceNumber,
          billing_postal_code: CHECKOUT_ADDRESS.postal_code,
          payment: { payment_method: "cash-on-delivery" },
          invoicelines: [
            { product_id: hammer.id, quantity: 1, unit_price: hammer.price },
          ],
        },
      ]);
    });

    await testCustomer.step("check that the cart is gone", async () => {
      // The UI deletes the cart just after it shows the confirmation.
      await expect
        .poll(async () =>
          (await request.get(`${apiUrl}/carts/${cartId}`)).status(),
        )
        .toBe(404);
    });
  },
);
