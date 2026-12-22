import { testAdmin, expect } from "../../../../fixtures";

testAdmin(
  "saved admin session opens the dashboard",
  { tag: "@functional" },
  async ({ adminDashboardPage }) => {
    await adminDashboardPage.goto();
    await expect(adminDashboardPage.salesHeading).toBeVisible();
  },
);
