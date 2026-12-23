import { test as base, expect } from "@playwright/test";
import { AdminDashboardPage } from "../page-objects/admin-dashboard.page";
import { MyAccountPage } from "../page-objects/my-account.page";
import { AUTH_FILES } from "../tests/constants/auth-files";
import { requireEnv } from "../tests/utils/env";

type Fixtures = {
  adminDashboardPage: AdminDashboardPage;
  myAccountPage: MyAccountPage;
  usersToDelete: string[];
};

const baseFixtures = base.extend<Fixtures>({
  adminDashboardPage: async ({ page }, use) => {
    await use(new AdminDashboardPage(page));
  },
  myAccountPage: async ({ page }, use) => {
    await use(new MyAccountPage(page));
  },
  // Temporary: deletes users a test registered, through the API as admin.
  usersToDelete: async ({ request }, use) => {
    const userIds: string[] = [];
    await use(userIds);
    if (userIds.length === 0) return;

    const apiUrl = requireEnv("API_URL");
    const adminLogin = await request.post(`${apiUrl}/users/login`, {
      data: {
        email: requireEnv("EMAIL_ADMIN"),
        password: requireEnv("PASSWORD_ADMIN"),
      },
    });
    expect(adminLogin.status()).toBe(200);
    const { access_token } = (await adminLogin.json()) as {
      access_token: string;
    };

    for (const userId of userIds) {
      const deletion = await request.delete(`${apiUrl}/users/${userId}`, {
        headers: { Authorization: `Bearer ${access_token}` },
      });
      expect(deletion.status()).toBe(204);
    }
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
