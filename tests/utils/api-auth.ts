import { expect, type APIRequestContext } from "@playwright/test";
import { requireEnv } from "./env";

// Uses API_URL, not the project's baseURL, so it also works from UI projects.
export async function loginForToken(
  request: APIRequestContext,
  email: string,
  password: string,
): Promise<string> {
  const response = await request.post(`${requireEnv("API_URL")}/users/login`, {
    data: { email, password },
  });
  expect(response.status(), `login as ${email}`).toBe(200);
  const { access_token } = (await response.json()) as { access_token: string };
  return access_token;
}
