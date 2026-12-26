import { test as base, expect } from "@playwright/test";
import { AdminDashboardPage } from "../page-objects/admin-dashboard.page";
import { CheckoutPage } from "../page-objects/checkout.page";
import { MyAccountPage } from "../page-objects/my-account.page";
import { AUTH_FILES } from "../tests/constants/auth-files";
import { loginForToken } from "../tests/utils/api-auth";
import {
  createHammerCartViaApi,
  type HammerCart,
} from "../tests/utils/api-carts";
import {
  registerUserViaApi,
  type NewUser,
  type RegisteredUser,
} from "../tests/utils/api-users";
import { requireEnv } from "../tests/utils/env";

type Fixtures = {
  adminDashboardPage: AdminDashboardPage;
  checkoutPage: CheckoutPage;
  myAccountPage: MyAccountPage;
  hammerCart: HammerCart;
  registerUser: (overrides?: Partial<NewUser>) => Promise<RegisteredUser>;
};

const baseFixtures = base.extend<Fixtures>({
  adminDashboardPage: async ({ page }, use) => {
    await use(new AdminDashboardPage(page));
  },
  checkoutPage: async ({ page }, use) => {
    await use(new CheckoutPage(page));
  },
  myAccountPage: async ({ page }, use) => {
    await use(new MyAccountPage(page));
  },
  // Finds the hammer, creates a cart holding one, and deletes the cart when the test ends.
  hammerCart: async ({ request }, use) => {
    const hammerCart = await createHammerCartViaApi(request);
    await use(hammerCart);
    const deletion = await request.delete(
      `${requireEnv("API_URL")}/carts/${hammerCart.cartId}`,
    );
    // Placing an order already deletes the cart, so it may be gone.
    expect([204, 404], "delete the cart").toContain(deletion.status());
  },
  // Registers new users through the API and deletes them as admin when the test ends.
  registerUser: async ({ request }, use) => {
    const userIds: string[] = [];
    await use(async (overrides) => {
      const user = await registerUserViaApi(request, overrides);
      userIds.push(user.id);
      return user;
    });
    if (userIds.length === 0) return;

    const adminToken = await loginForToken(
      request,
      requireEnv("EMAIL_ADMIN"),
      requireEnv("PASSWORD_ADMIN"),
    );
    // Try every deletion before asserting, so one failure doesn't leave the rest behind.
    const failedDeletions: string[] = [];
    for (const userId of userIds) {
      const deletion = await request.delete(
        `${requireEnv("API_URL")}/users/${userId}`,
        { headers: { Authorization: `Bearer ${adminToken}` } },
      );
      if (deletion.status() !== 204) {
        failedDeletions.push(`${userId}: ${deletion.status()}`);
      }
    }
    expect(failedDeletions, "users not deleted").toEqual([]);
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
