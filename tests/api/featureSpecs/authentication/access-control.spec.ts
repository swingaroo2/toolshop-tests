import { randomUUID } from "crypto";
import { testGuest, expect } from "../../../../fixtures";
import { requireEnv } from "../../../utils/env";

const PASSWORD = "Corr3ct@Horse";

testGuest.describe("GET /users/me", () => {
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
    "a customer cannot list all users",
    { tag: ["@functional", "@security"] },
    async ({ request, usersToDelete }) => {
      const email = `access-list-users-${randomUUID()}@example.test`;

      await testGuest.step("register a new customer", async () => {
        const registration = await request.post("/users/register", {
          data: {
            first_name: "List",
            last_name: "Users",
            email,
            password: PASSWORD,
          },
        });
        expect(registration.status()).toBe(201);
        const { id } = (await registration.json()) as { id: string };
        usersToDelete.push(id);
      });

      const customerToken = await testGuest.step(
        "log in as the new customer",
        async () => {
          const login = await request.post("/users/login", {
            data: { email, password: PASSWORD },
          });
          // Without a valid token the request gets 401, not 403, so the test needs this login to work.
          expect(login.status()).toBe(200);
          const { access_token } = (await login.json()) as {
            access_token: string;
          };
          return access_token;
        },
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
    async ({ request, usersToDelete }) => {
      const customerEmail = `access-delete-customer-${randomUUID()}@example.test`;
      const targetEmail = `access-delete-target-${randomUUID()}@example.test`;

      await testGuest.step("register a new customer", async () => {
        const registration = await request.post("/users/register", {
          data: {
            first_name: "Delete",
            last_name: "Customer",
            email: customerEmail,
            password: PASSWORD,
          },
        });
        expect(registration.status()).toBe(201);
        const { id } = (await registration.json()) as { id: string };
        usersToDelete.push(id);
      });

      const targetId = await testGuest.step(
        "register a user to delete",
        async () => {
          const registration = await request.post("/users/register", {
            data: {
              first_name: "Delete",
              last_name: "Target",
              email: targetEmail,
              password: PASSWORD,
            },
          });
          expect(registration.status()).toBe(201);
          const { id } = (await registration.json()) as { id: string };
          usersToDelete.push(id);
          return id;
        },
      );

      const customerToken = await testGuest.step(
        "log in as the new customer",
        async () => {
          const login = await request.post("/users/login", {
            data: { email: customerEmail, password: PASSWORD },
          });
          // Without a valid token the request gets 401, not 403, so the test needs this login to work.
          expect(login.status()).toBe(200);
          const { access_token } = (await login.json()) as {
            access_token: string;
          };
          return access_token;
        },
      );

      const response = await testGuest.step(
        "delete the other user with the customer token",
        async () =>
          request.delete(`/users/${targetId}`, {
            headers: { Authorization: `Bearer ${customerToken}` },
          }),
      );

      expect(response.status()).toBe(403);
      expect(response.headers()["content-type"]).toContain("application/json");
      expect(await response.json()).toEqual({ message: "Forbidden" });

      await testGuest.step("confirm the other user still exists", async () => {
        const adminLogin = await request.post("/users/login", {
          data: {
            email: requireEnv("EMAIL_ADMIN"),
            password: requireEnv("PASSWORD_ADMIN"),
          },
        });
        expect(adminLogin.status()).toBe(200);
        const { access_token } = (await adminLogin.json()) as {
          access_token: string;
        };

        const lookup = await request.get(`/users/${targetId}`, {
          headers: { Authorization: `Bearer ${access_token}` },
        });
        expect(lookup.status()).toBe(200);
      });
    },
  );
});
