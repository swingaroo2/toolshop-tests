import { test as base, expect } from "@playwright/test";
import { AdminDashboardPage } from "../page-objects/admin-dashboard.page";
import { MyAccountPage } from "../page-objects/my-account.page";
import { AUTH_FILES } from "../tests/constants/auth-files";

type Fixtures = {
  adminDashboardPage: AdminDashboardPage;
  myAccountPage: MyAccountPage;
};

const baseFixtures = base.extend<Fixtures>({
  adminDashboardPage: async ({ page }, use) => {
    await use(new AdminDashboardPage(page));
  },
  myAccountPage: async ({ page }, use) => {
    await use(new MyAccountPage(page));
  },
});

export const testGuest = baseFixtures.extend({
  storageState: { cookies: [], origins: [] },
});
export const testAdmin = baseFixtures.extend({
  storageState: AUTH_FILES.admin,
});
export const testCustomer = baseFixtures.extend({
  storageState: AUTH_FILES.customer,
});

export { expect };
