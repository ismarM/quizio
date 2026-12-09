// Pomožne funkcije za meritve naloge 8 (Patrik). En testni Firebase račun iz testing/.env;
// vlogo (admin / igralec) preklapljamo v lokalni bazi pred prijavo. BFF ob prijavi prepiše
// is_admin iz baze v Firebase custom claims, zato ima vsaka seja svojo vlogo.
import { expect, type Browser, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";
import { QuizForm } from "../../../../testing/functional_testing/support/quiz-form.js";

export const EMAIL = process.env.TEST_EMAIL ?? "functional_tests@nipravimail.com";
export const DOKAZILA = resolve(__dirname, "dokazila");

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
}

export async function resetDatabase() {
  const root = resolve(__dirname, "../../..");
  await sql(await readFile(resolve(root, "testing/purge.sql"), "utf8"));
  await sql(await readFile(resolve(root, "testing/functional_testing/seed/seed.sql"), "utf8"));
}

export async function userId() {
  const [row] = await sql<{ id_user: number }>('SELECT id_user FROM quizio."User" WHERE email = $1', [EMAIL]);
  return row.id_user;
}

/** Odpre nov kontekst in se prijavi z vlogo role. */
export async function loginAs(browser: Browser, role: "admin" | "player") {
  await sql('UPDATE quizio."User" SET is_admin = $1, language = 0 WHERE email = $2', [role === "admin", EMAIL]);
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.locator("#email").fill(EMAIL);
  await page.locator("#password").fill(process.env.TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in with email", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
  const notice = page.getByRole("region", { name: "Cookie notice" });
  if (await notice.isVisible().catch(() => false)) {
    await notice.getByRole("button", { name: "Accept", exact: true }).click();
  }
  // Vloga seje (claim v piškotku) preverjena prek BFF pravila za scope=not_published.
  const probe = await page.request.get("/api/proxy/quizzes?scope=not_published");
  expect(probe.status(), `seja ${role}`).toBe(role === "admin" ? 200 : 403);
  return { context, page };
}

export type Quiz = { id: number; title: string };

export async function createQuiz(page: Page, label: string, minutes = 5): Promise<Quiz> {
  const title = `N8-Patrik-${label}-${randomUUID().slice(0, 8)}`;
  const form = new QuizForm(page);
  await form.open();
  await form.title.fill(title);
  await form.description.fill("Naloga 8 - meritev.");
  await form.category.selectOption({ label: "General" });
  await form.timeLimit.fill(String(minutes));
  await form.fillQuestion(0, { text: "Koliko je 2 + 2?", points: "2", answers: ["4", "5"], correct: 0 });
  await form.addQuestion();
  await form.fillQuestion(1, { text: "Glavno mesto Slovenije?", points: "3", answers: ["Ljubljana", "Maribor"], correct: 0 });
  const response = await form.submit();
  expect(response.status()).toBe(201);
  const { quiz } = await response.json();
  await expect(page).toHaveURL(/\/admin$/);
  return { id: quiz.id, title };
}

export async function searchQuiz(page: Page, title: string, pathname: string) {
  await expect(async () => {
    await page.getByRole("searchbox").fill(title);
    await expect(page).toHaveURL((url) => url.pathname === pathname && url.searchParams.get("query") === title, { timeout: 3000 });
  }).toPass({ timeout: 15_000 });
}

export function adminRow(page: Page, title: string) {
  return page.locator('article[role="link"]').filter({ hasText: title });
}

export async function publishViaUi(page: Page, quiz: Quiz) {
  await page.goto("/admin");
  await searchQuiz(page, quiz.title, "/admin");
  const row = adminRow(page, quiz.title);
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: "Publish", exact: true }).click();
  const saved = page.waitForResponse((r) => new URL(r.url()).pathname === `/api/proxy/quizzes/${quiz.id}/publish` && r.request().method() === "PATCH");
  await page.getByRole("dialog").getByRole("button", { name: "Publish now", exact: true }).click();
  expect((await saved).status()).toBe(200);
  await expect(row).toContainText("Published");
}

export async function openQuiz(page: Page, quiz: Quiz) {
  await page.goto("/quizzes");
  await searchQuiz(page, quiz.title, "/quizzes");
  await page.getByRole("heading", { name: quiz.title, exact: true }).click();
  await expect(page).toHaveURL(`/quizzes/${quiz.id}`);
}

export async function selectAnswer(page: Page, quizId: number, answer: string) {
  const saved = page.waitForResponse((r) => new URL(r.url()).pathname === `/api/proxy/quizzes/${quizId}/attempts` && r.request().method() === "PATCH");
  const option = page.getByRole("button", { name: answer, exact: true });
  await option.click();
  const response = await saved;
  expect(response.status()).toBe(200);
  await expect(option.locator("svg.lucide-check")).toBeVisible();
  return response.json();
}

export async function readTimer(page: Page) {
  const text = (await page.locator("div:has(> svg.lucide-clock-3)").filter({ hasText: /^\d+:\d{2}$/ }).innerText()).trim();
  const [m, s] = text.split(":").map(Number);
  return m * 60 + s;
}

export async function shot(page: Page, name: string) {
  await page.screenshot({ path: resolve(DOKAZILA, "slike", `${name}.png`), fullPage: true });
}
