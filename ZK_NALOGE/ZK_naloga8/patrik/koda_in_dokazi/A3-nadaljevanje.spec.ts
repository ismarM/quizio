// Naloga 8 – nadaljevanje A-funkcionalnost.spec.ts (U5, F03, F11/F12). Brez ponastavitve baze:
// uporabi kviz "N8-Patrik-U1-*" in poskus igralca, ki ju je ustvaril A-funkcionalnost.spec.ts.
import { expect, test } from "@playwright/test";
import { adminRow, createQuiz, EMAIL, loginAs, searchQuiz, shot, sql, userId, type Quiz } from "./support";

test.describe.configure({ mode: "serial" });
const log = (id: string, msg: string) => console.log(`REZULTAT ${id} | ${msg}`);
let shared: Quiz;
test.beforeAll(async () => {
  const [q] = await sql<{ id: number; title: string }>(`SELECT id_quiz AS id, title FROM quizio."Quiz" WHERE title LIKE 'N8-Patrik-U1-%' ORDER BY id_quiz DESC LIMIT 1`);
  shared = q;
});

test("U5 / F09 – admin pregleda rezultate igralca", async ({ browser }) => {
  const admin = await loginAs(browser, "admin");
  try {
    const page = admin.page;
    await page.goto("/admin");
    await searchQuiz(page, shared.title, "/admin");
    await adminRow(page, shared.title).getByRole("link", { name: "Results", exact: true }).click();
    await expect(page).toHaveURL(`/admin/quizzes/${shared.id}/results`);
    await expect(page.getByRole("heading", { name: "Quiz attempts", exact: true })).toBeVisible();
    await shot(page, "U5-rezultati");
    await page.getByRole("link", { name: "Review" }).first().click();
    await expect(page).toHaveURL(`/admin/quizzes/${shared.id}/attempts/${await userId()}`);
    await expect(page.getByText("Koliko je 2 + 2?").first()).toBeVisible();
    await expect(page.getByText("Maribor").first()).toBeVisible();
    await shot(page, "U5-poskus-igralca");
    log("U5/F09", "Results -> Review prikaze poskus igralca z izbranimi odgovori (brez obvoda)");
  } finally {
    await admin.context.close();
  }
});

test("F03 – arhiviranje in brisanje kviza", async ({ browser }) => {
  const admin = await loginAs(browser, "admin");
  try {
    const page = admin.page;
    const quiz = await createQuiz(page, "arhiv");
    await page.goto("/admin");
    await searchQuiz(page, quiz.title, "/admin");
    const archived = page.waitForResponse((r) => new URL(r.url()).pathname === `/api/proxy/quizzes/${quiz.id}/archive`);
    await adminRow(page, quiz.title).getByRole("button", { name: "Archive", exact: true }).click();
    const dialog = page.getByRole("dialog");
    if (await dialog.isVisible().catch(() => false)) await dialog.getByRole("button", { name: "Archive", exact: true }).click();
    expect((await archived).status()).toBe(200);
    await page.goto("/admin/quizzes/archived");
    await expect(page.getByText(quiz.title).first()).toBeVisible();
    await shot(page, "F03-arhiv");
    const del = await createQuiz(page, "brisanje");
    const res = await page.request.delete(`/api/proxy/quizzes/${del.id}`);
    const left = await sql('SELECT 1 FROM quizio."Quiz" WHERE id_quiz = $1', [del.id]);
    log("F03", `arhiviranje prek UI (kviz ${quiz.id} na /admin/quizzes/archived); DELETE prek BFF -> ${res.status()}, zapisov v bazi: ${left.length}`);
    expect(res.status()).toBeLessThan(300);
    expect(left).toHaveLength(0);
  } finally {
    await admin.context.close();
  }
});

test("F11 F12 – prijava in varna seja", async ({ browser }) => {
  const player = await loginAs(browser, "player");
  try {
    const cookie = (await player.context.cookies()).find((c) => c.name === "session");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("Lax");
    const js = await player.page.evaluate(() => document.cookie.includes("session="));
    expect(js).toBe(false);
    const me = await (await player.page.request.get("/api/proxy/users/me")).json();
    expect(me.user.email).toBe(EMAIL);
    await player.page.goto("/login");
    const register = player.page.getByRole("button", { name: /register|create account|sign up/i }).first();
    log("F11/F12", `prijava prek Firebase uspe; piskotek session HttpOnly=${cookie?.httpOnly}, SameSite=${cookie?.sameSite}, ni berljiv iz JS; gumb za registracijo viden=${await register.isVisible().catch(() => false)}`);
  } finally {
    await player.context.close();
  }
});
