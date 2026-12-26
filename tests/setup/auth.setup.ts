import {
  test as setup,
  expect,
  type APIRequestContext,
} from "@playwright/test";
import fs from "fs";
import path from "path";
import { AUTH_FILES } from "../constants/auth-files";
import { SAVED_ADDRESS } from "../constants/saved-address";
import { loginForToken } from "../utils/api-auth";
import { requireEnv } from "../utils/env";

async function logInAndSaveSession(
  request: APIRequestContext,
  role: keyof typeof AUTH_FILES,
): Promise<string> {
  const upper = role.toUpperCase();
  const email = requireEnv(`EMAIL_${upper}`);
  const password = requireEnv(`PASSWORD_${upper}`);
  const baseUrl = requireEnv("UI_URL");

  const access_token = await loginForToken(request, email, password);

  const state = {
    cookies: [],
    origins: [
      {
        origin: new URL(baseUrl).origin,
        localStorage: [{ name: "auth-token", value: access_token }],
      },
    ],
  };
  fs.mkdirSync(path.dirname(AUTH_FILES[role]), { recursive: true });
  fs.writeFileSync(AUTH_FILES[role], JSON.stringify(state, null, 2));
  return access_token;
}

setup("log in as admin", async ({ request }) => {
  const access_token = await logInAndSaveSession(request, "admin");
  expect(access_token).toBeTruthy();
});

setup("log in as customer and save a full address", async ({ request }) => {
  const access_token = await logInAndSaveSession(request, "customer");
  expect(access_token).toBeTruthy();

  // Toolshop seeds this account without a state or postal code. Checkout requires
  // both, so its Proceed button would start out disabled.
  const apiUrl = requireEnv("API_URL");
  const headers = { Authorization: `Bearer ${access_token}` };
  const profile = await request.get(`${apiUrl}/users/me`, { headers });
  expect(profile.status(), "read the profile").toBe(200);
  const { id } = (await profile.json()) as { id: string };
  const update = await request.patch(`${apiUrl}/users/${id}`, {
    headers,
    data: { address: SAVED_ADDRESS },
  });
  expect(update.status(), "save the address").toBe(200);
});
