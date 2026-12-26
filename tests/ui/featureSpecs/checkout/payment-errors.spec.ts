import type { Request } from "@playwright/test";
import { testGuest, expect } from "../../../../fixtures";
import { CHECKOUT_ADDRESS } from "../../../constants/checkout-address";
import { loginForToken } from "../../../utils/api-auth";
import type { RegisteredUser } from "../../../utils/api-users";
import { requireEnv } from "../../../utils/env";

const HAMMER_NAME = "Claw Hammer with Shock Reduction Grip";

// Must differ from CHECKOUT_ADDRESS. The form looks up an address only when a value
// changes, so typing the saved values again would send no lookup.
const SAVED_ADDRESS = {
  street: "Saved Street",
  house_number: "1",
  city: "Vienna",
  state: "Vienna",
  country: "AT",
  postal_code: "1010",
};

// The form accepts a single space as a name, but the API trims it and rejects it.
const BLANK_NAMES_ACCOUNT = {
  bankName: " ",
  accountName: " ",
  accountNumber: "0123456789",
};

type Product = { id: string; name: string };

function isPostTo(request: Request, path: string): boolean {
  return (
    request.method() === "POST" && new URL(request.url()).pathname.endsWith(path)
  );
}

testGuest.describe("bank transfer with blank names", () => {
  let shopper: RegisteredUser;
  let hammerId: string;
  let cartId: string;

  // Kept out of the test bodies so that test.fail doesn't cover a failure here.
  testGuest.beforeEach(async ({ request, registerUser, checkoutPage }) => {
    const apiUrl = requireEnv("API_URL");

    await testGuest.step("register a user with a saved address", async () => {
      shopper = await registerUser({ address: SAVED_ADDRESS });
    });

    await testGuest.step("create a cart with one hammer", async () => {
      // The search needs every word to match, and the full name returns nothing.
      const search = await request.get(`${apiUrl}/products/search`, {
        params: { q: "Shock Reduction" },
      });
      expect(search.status()).toBe(200);
      const { data } = (await search.json()) as { data: Product[] };
      const matches = data.filter((product) => product.name === HAMMER_NAME);
      expect(matches, `products named "${HAMMER_NAME}"`).toHaveLength(1);
      hammerId = matches[0].id;

      const creation = await request.post(`${apiUrl}/carts`);
      expect(creation.status()).toBe(201);
      cartId = ((await creation.json()) as { id: string }).id;

      const addition = await request.post(`${apiUrl}/carts/${cartId}`, {
        data: { product_id: hammerId, quantity: 1 },
      });
      expect(addition.status()).toBe(200);
    });

    await testGuest.step("go through the cart and sign in", async () => {
      await checkoutPage.gotoWithCart(cartId, 1);
      await checkoutPage.proceed();
      await checkoutPage.signIn(shopper.email, shopper.password);
      await expect(checkoutPage.alreadyLoggedIn).toBeVisible();
      await checkoutPage.proceed();
    });

    await testGuest.step("fill in the billing address", async () => {
      // The saved profile address loads late and would overwrite typed values.
      await expect(checkoutPage.street).not.toHaveValue("");
      const lookup = await checkoutPage.fillAddress(CHECKOUT_ADDRESS);
      await expect(checkoutPage.city).toHaveValue(lookup.city);
      await expect(checkoutPage.state).toHaveValue(lookup.state);
      await checkoutPage.proceed();
    });
  });

  // A failed payment leaves the cart behind, and deleting the user doesn't remove it.
  testGuest.afterEach(async ({ request }) => {
    const deletion = await request.delete(
      `${requireEnv("API_URL")}/carts/${cartId}`,
    );
    expect(deletion.status(), "delete the cart").toBe(204);
  });

  testGuest(
    "a rejected bank transfer places no order and keeps the cart",
    { tag: "@functional" },
    async ({ page, request, checkoutPage }) => {
      const apiUrl = requireEnv("API_URL");

      const orderRequests: string[] = [];
      page.on("request", (sent) => {
        if (isPostTo(sent, "/invoices")) orderRequests.push(sent.url());
      });

      await testGuest.step("pay by bank transfer", async () => {
        await checkoutPage.choosePaymentMethod("Bank Transfer");
        await checkoutPage.fillBankAccount(BLANK_NAMES_ACCOUNT);
        await checkoutPage.confirm();
      });

      await testGuest.step("check that the payment was rejected", async () => {
        await expect(checkoutPage.paymentError).toBeVisible();
        await expect(checkoutPage.paymentSuccess).toBeHidden();
      });

      // Toolshop never places an order on the first click, so only a second click
      // can show that a rejected payment doesn't lead to one.
      await testGuest.step("confirm again", async () => {
        const secondCheck = page.waitForResponse((response) =>
          isPostTo(response.request(), "/payment/check"),
        );
        await checkoutPage.confirm();
        await secondCheck;
      });

      await testGuest.step("check that there are no invoices", async () => {
        const token = await loginForToken(
          request,
          shopper.email,
          shopper.password,
        );
        const response = await request.get(`${apiUrl}/invoices`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        expect(response.status()).toBe(200);
        expect(await response.json()).toMatchObject({ total: 0, data: [] });
      });

      await testGuest.step("check that the cart is unchanged", async () => {
        const response = await request.get(`${apiUrl}/carts/${cartId}`);
        expect(response.status()).toBe(200);

        // Arrays must match in length, so this also checks for exactly one line.
        expect(await response.json()).toMatchObject({
          cart_items: [{ product_id: hammerId, quantity: 1 }],
        });
      });

      // Last, so that it also catches an order sent during the checks above.
      await testGuest.step("check that no order was sent", () => {
        expect(orderRequests, "POST /invoices requests").toEqual([]);
      });
    },
  );

  testGuest(
    "a bank transfer with a blank bank name says which field to fix",
    { tag: "@functional" },
    async ({ checkoutPage }) => {
      testGuest.fail(
        true,
        'Bug: a blank bank name shows "Unknown error" instead of naming the field, because the page ignores the "message" and "errors" in the API\'s 422 reply.',
      );

      await checkoutPage.choosePaymentMethod("Bank Transfer");
      await checkoutPage.fillBankAccount(BLANK_NAMES_ACCOUNT);
      await checkoutPage.confirm();

      await expect(checkoutPage.paymentError).toHaveText(/bank name/i);
    },
  );
});
