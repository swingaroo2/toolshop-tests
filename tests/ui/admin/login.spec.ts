import { testGuest, expect } from "../../../fixtures";
import { requireEnv } from "../../utils/env";

testGuest(
  "admin logs in and lands on the dashboard",
  { tag: "@functional" },
  async ({ page, adminDashboardPage }) => {
    const email = requireEnv("EMAIL_ADMIN");
    const password = requireEnv("PASSWORD_ADMIN");

    await page.goto("/auth/login");
    await page.getByRole("textbox", { name: "Email address" }).fill(email);
    await page.getByRole("textbox", { name: "Password" }).fill(password);
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(adminDashboardPage.salesHeading).toBeVisible();
    await expect(adminDashboardPage.latestOrdersHeading).toBeVisible();
  },
);
