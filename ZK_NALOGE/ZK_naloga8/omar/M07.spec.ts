import { test, expect } from "../../../testing/functional_testing/node_modules/@playwright/test";
import { prijava } from "./prijava";
import { measureCapacity } from "./meritev-m07.cjs";

test("M07 – zmogljivost seznama kategorij", async ({ page, context }) => {
  test.setTimeout(720_000);
  await prijava(page, "userA");
  const session = (await context.cookies("http://localhost:3000"))
    .find((cookie) => cookie.name === "session");
  expect(Boolean(session), "Lokalna seja je na voljo").toBe(true);
  await measureCapacity(session!.value);
});
