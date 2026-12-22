import { testGuest, expect } from "../../../../fixtures";
import { requireEnv } from "../../../utils/env";

testGuest.describe("login form", () => {
  testGuest.beforeEach(async ({ page }) => {
    await page.goto("/auth/login");
  });

  testGuest(
    "customer logs in and reaches account page",
    { tag: "@functional" },
    async ({ page, myAccountPage }) => {
      const email = requireEnv("EMAIL_CUSTOMER");
      const password = requireEnv("PASSWORD_CUSTOMER");

      await page.getByRole("textbox", { name: "Email address" }).fill(email);
      await page.getByRole("textbox", { name: "Password" }).fill(password);
      await page.getByRole("button", { name: "Login" }).click();

      await expect(page).toHaveURL("/account");
      await expect(myAccountPage.title).toBeVisible();
    },
  );

  testGuest(
    "admin logs in and lands on the dashboard",
    { tag: "@functional" },
    async ({ page, adminDashboardPage }) => {
      const email = requireEnv("EMAIL_ADMIN");
      const password = requireEnv("PASSWORD_ADMIN");

      await page.getByRole("textbox", { name: "Email address" }).fill(email);
      await page.getByRole("textbox", { name: "Password" }).fill(password);
      await page.getByRole("button", { name: "Login" }).click();

      await expect(page).toHaveURL(/\/admin\/dashboard$/);
      await expect(adminDashboardPage.salesHeading).toBeVisible();
      await expect(adminDashboardPage.latestOrdersHeading).toBeVisible();
    },
  );
});
