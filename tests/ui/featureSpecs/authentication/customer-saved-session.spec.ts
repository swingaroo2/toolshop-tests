import { testCustomer, expect } from "../../../../fixtures";

testCustomer(
  "saved customer session opens the account page",
  { tag: "@functional" },
  async ({ myAccountPage }) => {
    await myAccountPage.goto();
    await expect(myAccountPage.title).toBeVisible();
  },
);
