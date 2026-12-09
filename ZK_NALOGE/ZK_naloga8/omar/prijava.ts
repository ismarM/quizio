import { expect, type Page } from "../../../testing/functional_testing/node_modules/@playwright/test";
import { account } from "../../../testing/functional_testing/omar/support";

export async function prijava(page: Page, role: "admin" | "userA") {
  const credentials = account(role);
  // Pred vnosom počakamo, da se naloži tudi JavaScript prijavnega obrazca.
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.locator("#email").fill(credentials.email);
  await page.locator("#password").fill(credentials.password);
  await page.getByRole("button", { name: "Sign in with email", exact: true }).click();
  await expect(page).toHaveURL(/\/quizzes$/, { timeout: 25_000 });

  const notice = page.getByRole("region", { name: "Cookie notice" });
  if (await notice.isVisible()) {
    await notice.getByRole("button", { name: "Accept", exact: true }).click();
  }
  const profile = await page.request.get("/api/proxy/users/me");
  expect(profile.status()).toBe(200);
  const { user } = await profile.json();
  expect(user.is_admin).toBe(credentials.isAdmin);
}
