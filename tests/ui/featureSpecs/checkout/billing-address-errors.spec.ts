import { testCustomer, expect } from "../../../../fixtures";

// Albania expects exactly 4 digits. Most countries, Mexico included, have no format
// rule and accept anything.
const BAD_POSTAL_CODE_ADDRESS = {
  country: "Albania",
  postal_code: "10`1",
  house_number: "25",
};

testCustomer.describe("postal code in the wrong format", () => {
  // Kept out of the test bodies so that test.fail doesn't cover a failure here.
  testCustomer.beforeEach(async ({ checkoutPage, hammerCart }) => {
    await testCustomer.step("go through the cart and sign-in", async () => {
      await checkoutPage.gotoWithCart(hammerCart.cartId, 1);
      await checkoutPage.proceed();
      await expect(checkoutPage.alreadyLoggedIn).toBeVisible();
      await checkoutPage.proceed();
    });

    await testCustomer.step("fill in the billing address", async () => {
      // The saved profile address loads late and would overwrite typed values.
      await expect(checkoutPage.street).not.toHaveValue("");
      // Proves that the bad postal code is the only thing wrong with the address.
      await expect(checkoutPage.proceedButton).toBeEnabled();
      await checkoutPage.fillAddress(BAD_POSTAL_CODE_ADDRESS);
    });
  });

  testCustomer(
    "a postal code in the wrong format shows an error",
    { tag: "@functional" },
    async ({ checkoutPage }) => {
      await expect(checkoutPage.addressError).toHaveText(
        "The postal code format is not valid for the selected country.",
      );
    },
  );

  testCustomer(
    "a postal code in the wrong format stops the shopper from going on to payment",
    { tag: "@functional" },
    async ({ checkoutPage }) => {
      testCustomer.fail(
        true,
        "Proceed stays enabled after the postal code error, so the shopper can continue, and the order later fails with no message.",
      );

      await expect(checkoutPage.proceedButton).toBeDisabled();
    },
  );
});
