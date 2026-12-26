import { expect, type APIRequestContext } from "@playwright/test";
import { requireEnv } from "./env";

const HAMMER_NAME = "Claw Hammer with Shock Reduction Grip";

type Product = { id: string; name: string; price: number };

export type HammerCart = { hammer: Product; cartId: string };

// Tests should use the hammerCart fixture, which also deletes the cart afterward.
export async function createHammerCartViaApi(
  request: APIRequestContext,
): Promise<HammerCart> {
  const apiUrl = requireEnv("API_URL");

  // The search needs every word to match, and the full name returns nothing.
  const search = await request.get(`${apiUrl}/products/search`, {
    params: { q: "Shock Reduction" },
  });
  expect(search.status(), "search for the hammer").toBe(200);
  const { data } = (await search.json()) as { data: Product[] };
  const matches = data.filter((product) => product.name === HAMMER_NAME);
  expect(matches, `products named "${HAMMER_NAME}"`).toHaveLength(1);
  const hammer = matches[0];

  const creation = await request.post(`${apiUrl}/carts`);
  expect(creation.status(), "create a cart").toBe(201);
  const { id: cartId } = (await creation.json()) as { id: string };

  const addition = await request.post(`${apiUrl}/carts/${cartId}`, {
    data: { product_id: hammer.id, quantity: 1 },
  });
  expect(addition.status(), "add the hammer to the cart").toBe(200);

  return { hammer, cartId };
}
