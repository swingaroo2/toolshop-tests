import { randomUUID } from "crypto";
import { expect, type APIRequestContext } from "@playwright/test";
import { requireEnv } from "./env";

export type NewUser = {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  phone?: string;
  dob?: string;
  address?: {
    street: string;
    house_number: string;
    city: string;
    state: string;
    country: string;
    postal_code: string;
  };
};

export type RegisteredUser = NewUser & { id: string };

// Tests should call the registerUser fixture, which also deletes the user afterward.
export async function registerUserViaApi(
  request: APIRequestContext,
  overrides: Partial<NewUser> = {},
): Promise<RegisteredUser> {
  const user: NewUser = {
    first_name: "Test",
    last_name: "User",
    email: `user-${randomUUID()}@example.test`,
    password: "Corr3ct@Horse",
    ...overrides,
  };
  const response = await request.post(
    `${requireEnv("API_URL")}/users/register`,
    { data: user },
  );
  expect(response.status(), `register ${user.email}`).toBe(201);
  const { id } = (await response.json()) as { id: string };
  return { ...user, id };
}
