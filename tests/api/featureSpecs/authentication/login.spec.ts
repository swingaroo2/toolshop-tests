import { randomUUID } from "crypto";
import { testGuest, expect } from "../../../../fixtures";
import { requireEnv } from "../../../utils/env";

testGuest.describe("POST /users/login", () => {
  testGuest(
    "customer logs in with valid credentials",
    { tag: "@functional" },
    async ({ request }) => {
      const email = requireEnv("EMAIL_CUSTOMER");
      const password = requireEnv("PASSWORD_CUSTOMER");

      const response = await request.post("/users/login", {
        data: { email, password },
      });

      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain("application/json");
      expect(await response.json()).toEqual({
        access_token: expect.stringMatching(/.+/),
        token_type: "bearer",
        expires_in: 300,
      });
    },
  );

  testGuest(
    "login is refused when the password is wrong",
    { tag: "@functional" },
    async ({ request, usersToDelete }) => {
      const email = `login-wrong-password-${randomUUID()}@example.test`;

      await testGuest.step("register a new account", async () => {
        const registration = await request.post("/users/register", {
          data: {
            first_name: "Wrong",
            last_name: "Password",
            email,
            password: "Corr3ct@Horse",
          },
        });
        // An unregistered email also gets 401, so the test is only valid if registration worked.
        expect(registration.status()).toBe(201);
        const { id } = (await registration.json()) as { id: string };
        usersToDelete.push(id);
      });

      const response = await testGuest.step(
        "log in with a wrong password",
        async () =>
          request.post("/users/login", {
            data: { email, password: "Wr0ng@Horse" },
          }),
      );

      expect(response.status()).toBe(401);
      expect(response.headers()["content-type"]).toContain("application/json");
      expect(await response.json()).toEqual({ error: "Unauthorized" });
    },
  );
});
