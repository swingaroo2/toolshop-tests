import { testGuest, expect } from "../../../../fixtures";
import { loginForToken } from "../../../utils/api-auth";
import { requireEnv } from "../../../utils/env";

testGuest.describe("GET /users/me", () => {
  testGuest(
    "a customer token returns the customer's own account",
    { tag: ["@functional", "@security"] },
    async ({ request, registerUser }) => {
      // StoreCustomer accepts a dob between 18 and 75 years before today.
      const dob = new Date();
      dob.setUTCFullYear(dob.getUTCFullYear() - 40);

      const customer = await testGuest.step(
        "register a new customer with every field",
        () =>
          registerUser({
            first_name: "Pat",
            last_name: "Profile",
            phone: "0612345678",
            dob: dob.toISOString().slice(0, 10),
            address: {
              street: "Main Street",
              house_number: "12",
              city: "Utrecht",
              state: "Utrecht",
              country: "The Netherlands",
              postal_code: "1234AB",
            },
          }),
      );

      const customerToken = await testGuest.step(
        "log in as the new customer",
        () => loginForToken(request, customer.email, customer.password),
      );

      const response = await testGuest.step(
        "read the current user with the customer token",
        async () =>
          request.get("/users/me", {
            headers: { Authorization: `Bearer ${customerToken}` },
          }),
      );

      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain("application/json");
      const body: unknown = await response.json();
      // provider and totp_enabled are the same for every new user; created_at is not.
      expect(body).toEqual({
        id: customer.id,
        first_name: customer.first_name,
        last_name: customer.last_name,
        email: customer.email,
        phone: customer.phone,
        dob: customer.dob,
        address: customer.address,
        provider: null,
        totp_enabled: false,
        created_at: expect.any(String),
      });
      expect(body).not.toHaveProperty("password");
    },
  );

  testGuest(
    "a request without a token cannot read the current user",
    { tag: ["@functional", "@security"] },
    async ({ request }) => {
      const response = await request.get("/users/me");

      expect(response.status()).toBe(401);
      expect(response.headers()["content-type"]).toContain("application/json");
      expect(await response.json()).toEqual({ message: "Unauthorized" });
    },
  );
});

testGuest.describe("GET /users", () => {
  testGuest(
    "an admin can list users",
    { tag: ["@functional", "@security"] },
    async ({ request }) => {
      const adminToken = await testGuest.step(
        "log in as the seeded admin",
        () =>
          loginForToken(
            request,
            requireEnv("EMAIL_ADMIN"),
            requireEnv("PASSWORD_ADMIN"),
          ),
      );

      const response = await testGuest.step(
        "list users with the admin token",
        async () =>
          request.get("/users", {
            headers: { Authorization: `Bearer ${adminToken}` },
          }),
      );

      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain("application/json");
      const body = (await response.json()) as { data: unknown[] };
      expect(body).toEqual({
        current_page: expect.any(Number),
        data: expect.any(Array),
        from: expect.any(Number),
        last_page: expect.any(Number),
        per_page: expect.any(Number),
        to: expect.any(Number),
        total: expect.any(Number),
      });
      expect(body.data.length).toBeGreaterThan(0);
    },
  );

  testGuest(
    "a customer cannot list all users",
    { tag: ["@functional", "@security"] },
    async ({ request, registerUser }) => {
      const customer = await testGuest.step("register a new customer", () =>
        registerUser({ first_name: "List", last_name: "Users" }),
      );

      const customerToken = await testGuest.step(
        "log in as the new customer",
        () => loginForToken(request, customer.email, customer.password),
      );

      const response = await testGuest.step(
        "list users with the customer token",
        async () =>
          request.get("/users", {
            headers: { Authorization: `Bearer ${customerToken}` },
          }),
      );

      expect(response.status()).toBe(403);
      expect(response.headers()["content-type"]).toContain("application/json");
      expect(await response.json()).toEqual({ message: "Forbidden" });
    },
  );
});

testGuest.describe("DELETE /users/{userId}", () => {
  testGuest(
    "a customer cannot delete another user",
    { tag: ["@functional", "@security"] },
    async ({ request, registerUser }) => {
      const customer = await testGuest.step("register a new customer", () =>
        registerUser({ first_name: "Delete", last_name: "Customer" }),
      );

      const target = await testGuest.step("register a user to delete", () =>
        registerUser({ first_name: "Delete", last_name: "Target" }),
      );

      const customerToken = await testGuest.step(
        "log in as the new customer",
        () => loginForToken(request, customer.email, customer.password),
      );

      const response = await testGuest.step(
        "delete the other user with the customer token",
        async () =>
          request.delete(`/users/${target.id}`, {
            headers: { Authorization: `Bearer ${customerToken}` },
          }),
      );

      expect(response.status()).toBe(403);
      expect(response.headers()["content-type"]).toContain("application/json");
      expect(await response.json()).toEqual({ message: "Forbidden" });

      await testGuest.step("confirm the other user still exists", async () => {
        const adminToken = await loginForToken(
          request,
          requireEnv("EMAIL_ADMIN"),
          requireEnv("PASSWORD_ADMIN"),
        );

        const lookup = await request.get(`/users/${target.id}`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        expect(lookup.status()).toBe(200);
      });
    },
  );
});
