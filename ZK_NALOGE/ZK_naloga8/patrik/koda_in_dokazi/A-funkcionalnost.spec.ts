// Naloga 8 – meritve A1–A3 (funkcionalna ustreznost): lastni E2E scenariji za funkcionalnosti iz docs/features.md.
// Vsak test izpiše vrstico "REZULTAT <ID> ..." in shrani zaslonsko sliko v dokazila/slike/.
import { expect, test, type Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { QuizForm } from "../../../../testing/functional_testing/support/quiz-form";
import {
    adminRow, createQuiz, DOKAZILA, EMAIL, loginAs, openQuiz, publishViaUi, readTimer, resetDatabase,
    searchQuiz, selectAnswer, shot, sql,
    type Quiz
} from "./support";

test.describe.configure({ mode: "serial" });

const log = (id: string, msg: string) => console.log(`REZULTAT ${id} | ${msg}`);
let shared: Quiz; // kviz za U2/U3/U5

test.beforeAll(async () => {
  await resetDatabase();
});

async function startFromDetail(page: Page, quiz: Quiz) {
  await openQuiz(page, quiz);
  await page.getByRole("link", { name: "Start quiz", exact: true }).click();
  await expect(page).toHaveURL(`/attempts/${quiz.id}`);
}

test("U1 / F01 F04 F05 F07 – admin ustvari in objavi kviz", async ({ browser }) => {
  const player = await loginAs(browser, "player");
  const admin = await loginAs(browser, "admin");
  try {
    shared = await createQuiz(admin.page, "U1");
    const [q] = await sql<{ title: string; secs: number; pub: string | null }>(
      'SELECT title, EXTRACT(EPOCH FROM time_limit)::int AS secs, publish_date AS pub FROM quizio."Quiz" WHERE id_quiz = $1', [shared.id]);
    const questions = await sql<{ title: string; value: number; correct: string }>(
      `SELECT q.title, q.value, a.title AS correct FROM quizio."Question" q
       JOIN quizio."Answer" a ON a.tk_question = q.id_question AND a.is_correct
       WHERE q.tk_quiz = $1 ORDER BY q.id_question`, [shared.id]);
    expect(q).toMatchObject({ title: shared.title, secs: 300, pub: null });
    expect(questions).toEqual([
      { title: "Koliko je 2 + 2?", value: 2, correct: "4" },
      { title: "Glavno mesto Slovenije?", value: 3, correct: "Ljubljana" },
    ]);
    log("F01/F05/F07", `kviz ${shared.id} v bazi: time_limit=300 s, vprasanji z vrednostma 2 in 3, pravilna odgovora shranjena`);

    await player.page.goto("/quizzes");
    await searchQuiz(player.page, shared.title, "/quizzes");
    await expect(player.page.getByRole("heading", { name: shared.title, exact: true })).toHaveCount(0);

    await publishViaUi(admin.page, shared);
    await openQuiz(player.page, shared);
    await expect(player.page.getByRole("link", { name: "Start quiz", exact: true })).toBeVisible();
    await shot(player.page, "U1-objavljen-kviz-igralec");
    log("U1/F04", "osnutek ni viden igralcu; po objavi (UI) igralec kviz vidi in ga lahko zacne");

    // Preklic objave (unpublish) na kvizu brez poskusov
    const temp = await createQuiz(admin.page, "unpublish");
    await publishViaUi(admin.page, temp);
    const row = adminRow(admin.page, temp.title);
    const unpublishButtons = await row.getByRole("button", { name: /Unpublish/ }).count();
    const locked = await row.getByRole("button", { name: "Locked", exact: true }).isDisabled();
    writeFileSync(resolve(DOKAZILA, "A-F04-vrstica-objavljen.yml"), await row.ariaSnapshot());
    // Preklic objave obstaja le v API (PublishQuizRequest.unpublish) – obvod mimo UI.
    const res = await admin.page.request.patch(`/api/proxy/quizzes/${temp.id}/publish`, { data: { unpublish: true } });
    const [t] = await sql<{ pub: string | null }>('SELECT publish_date AS pub FROM quizio."Quiz" WHERE id_quiz = $1', [temp.id]);
    await player.page.goto("/quizzes");
    await searchQuiz(player.page, temp.title, "/quizzes");
    const visible = await player.page.getByRole("heading", { name: temp.title, exact: true }).count();
    log("F04", `UI: gumbov Unpublish=${unpublishButtons}, Locked onemogocen=${locked}; API unpublish -> ${res.status()}, publish_date=${t.pub}, viden igralcu=${visible}`);
    expect(res.status()).toBe(200);
    expect(t.pub).toBeNull();
    expect(visible).toBe(0);
  } finally {
    await player.context.close();
    await admin.context.close();
  }
});

test("F02 – urejanje obstojecega kviza", async ({ browser }) => {
  const admin = await loginAs(browser, "admin");
  try {
    const quiz = await createQuiz(admin.page, "edit");
    const page = admin.page;
    await page.goto(`/admin/quizzes/${quiz.id}`);
    await expect(page.getByRole("heading", { name: "Edit quiz", exact: true })).toBeVisible();
    const newTitle = `${quiz.title}-urejen`;
    await page.locator("main").getByRole("textbox").first().fill(newTitle);
    await page.locator("main").getByRole("spinbutton").first().fill("7");
    await page.getByRole("textbox", { name: "Answer 2 text or image URL" }).first().fill("6");
    const saved = page.waitForResponse((r) => new URL(r.url()).pathname.startsWith("/api/proxy/") && ["PUT", "PATCH"].includes(r.request().method()));
    await page.getByRole("button", { name: "Save changes", exact: true }).click();
    expect((await saved).status()).toBeLessThan(300);
    await page.waitForLoadState("networkidle");
    await expect.poll(async () => (await sql<{ title: string; secs: number }>(
      'SELECT title, EXTRACT(EPOCH FROM time_limit)::int AS secs FROM quizio."Quiz" WHERE id_quiz = $1', [quiz.id]))[0])
      .toEqual({ title: newTitle, secs: 420 });
    const answers = await sql<{ title: string }>(
      'SELECT a.title FROM quizio."Answer" a JOIN quizio."Question" q ON q.id_question = a.tk_question WHERE q.tk_quiz = $1 ORDER BY a.id_answer', [quiz.id]);
    expect(answers.map((a) => a.title)).toContain("6");
    await shot(page, "F02-urejanje");
    log("F02", `naslov, casovna omejitev (420 s) in odgovor shranjeni za kviz ${quiz.id}`);
  } finally {
    await admin.context.close();
  }
});

test("F06 – slikovno primerjalno vprasanje", async ({ browser }) => {
  const admin = await loginAs(browser, "admin");
  const player = await loginAs(browser, "player");
  try {
    // Sliki z lokalnega strežnika (next/public), brez nalaganja v Supabase.
    const form = new QuizForm(admin.page);
    await form.open();
    const title = `N8-Patrik-slike-${Date.now()}`;
    await form.title.fill(title);
    await form.timeLimit.fill("5");
    await form.fillQuestion(0, {
      text: "Kateri logotip je Next.js?", points: "1",
      answers: ["http://localhost:3000/next.svg", "http://localhost:3000/vercel.svg"], correct: 0,
    });
    const response = await form.submit();
    expect(response.status()).toBe(201);
    const quiz = { id: (await response.json()).quiz.id as number, title };
    await publishViaUi(admin.page, quiz);
    await startFromDetail(player.page, quiz);
    const images = player.page.getByRole("img", { name: /image/i });
    await expect(images).toHaveCount(2);
    await shot(player.page, "F06-slikovno-vprasanje");
    log("F06", "vprasanje z dvema slikovnima odgovoroma se igralcu prikaze kot 2 sliki (role=img)");
  } finally {
    await admin.context.close();
    await player.context.close();
  }
});

test("F08 – AI generiranje vprasanj", async ({ browser }) => {
  const admin = await loginAs(browser, "admin");
  try {
    const res = await admin.page.request.post("/api/ai/generate-questions", {
      data: { prompt: "Osnovna aritmetika za osnovno solo", quizTitle: "Matematika", count: 2 }, timeout: 60_000,
    });
    const body = await res.json();
    console.log("AI odziv", res.status(), JSON.stringify(body).slice(0, 400));
    expect(res.status()).toBe(200);
    expect(body.questions).toHaveLength(2);
    for (const q of body.questions) {
      expect(q.answers).toHaveLength(4);
      expect(q.answers.filter((a: { isCorrect: boolean }) => a.isCorrect)).toHaveLength(1);
    }
    log("F08", "BFF vrne 2 generirani vprasanji, vsako s 4 odgovori in 1 pravilnim");
  } finally {
    await admin.context.close();
  }
});

test("U2 U3 / F13 F14 F15 F17 F19 – resevanje in rocna oddaja", async ({ browser }) => {
  const player = await loginAs(browser, "player");
  try {
    const page = player.page;
    await startFromDetail(page, shared);
    await expect(page.getByText("Question 1 / 2", { exact: true })).toBeVisible();
    const t1 = await readTimer(page);
    expect(t1).toBeGreaterThan(0);
    expect(t1).toBeLessThanOrEqual(300);
    const saved1 = await selectAnswer(page, shared.id, "4");
    expect(saved1.responses).toHaveLength(1);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    const saved2 = await selectAnswer(page, shared.id, "Maribor");
    expect(saved2.responses).toHaveLength(2);
    const finished = page.waitForResponse((r) => new URL(r.url()).pathname === `/api/proxy/quizzes/${shared.id}/attempts/finish` && r.request().method() === "POST");
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    expect((await finished).status()).toBe(200);
    await expect(page).toHaveURL(`/attempts/${shared.id}/result`);
    await expect(page.getByText("2/5", { exact: true })).toBeVisible();
    await expect(page.getByText("40%", { exact: true })).toBeVisible();
    await shot(page, "U3-rezultat");
    log("U2/F14/F15/F17/F19", `zacetek iz podrobnosti, casovnik ${t1} s, sprotno shranjevanje (1 -> 2 odgovora), rocna oddaja 200`);
    await page.goto(`/quizzes/${shared.id}/leaderboard`);
    const row = page.getByRole("row").filter({ hasText: "functional_tests" });
    await expect(row).toContainText("2/5 pts");
    await shot(page, "U3-lestvica");
    log("U3", "rezultat 2/5 (40 %) in vrstica na lestvici");
  } finally {
    await player.context.close();
  }
});

test("F16 – casovnik tece na strezniku po zaprtju zavihka", async ({ browser }) => {
  const admin = await loginAs(browser, "admin");
  const player = await loginAs(browser, "player");
  try {
    const quiz = await createQuiz(admin.page, "F16");
    await publishViaUi(admin.page, quiz);
    await startFromDetail(player.page, quiz);
    const before = await selectAnswer(player.page, quiz.id, "4");
    const r1 = await readTimer(player.page);
    const t1 = Date.now();
    await player.page.close();
    await new Promise((r) => setTimeout(r, 20_000));
    const page = await player.context.newPage();
    await page.goto(`/quizzes/${quiz.id}`);
    await page.getByRole("link", { name: "Continue quiz", exact: true }).click();
    await expect(page).toHaveURL(`/attempts/${quiz.id}`);
    const r2 = await readTimer(page);
    const elapsed = (Date.now() - t1) / 1000;
    const after = await (await page.request.get(`/api/proxy/quizzes/${quiz.id}/attempts`)).json();
    expect(after.attempt.id).toBe(before.attempt.id);
    expect(after.responses).toEqual(before.responses);
    expect(Math.abs(r2 - (r1 - elapsed))).toBeLessThanOrEqual(5);
    await shot(page, "F16-nadaljevanje");
    log("F16", `r1=${r1} s, po ${elapsed.toFixed(1)} s r2=${r2} s (odstopanje ${Math.abs(r2 - (r1 - elapsed)).toFixed(1)} s), odgovor ohranjen`);
  } finally {
    await admin.context.close();
    await player.context.close();
  }
});

test("F18 – samodejna oddaja ob izteku casa", async ({ browser }) => {
  const admin = await loginAs(browser, "admin");
  const player = await loginAs(browser, "player");
  try {
    const quiz = await createQuiz(admin.page, "F18", 1);
    await publishViaUi(admin.page, quiz);
    const page = player.page;
    await startFromDetail(page, quiz);
    const active = await selectAnswer(page, quiz.id, "4");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page).toHaveURL(`/attempts/${quiz.id}/result`, { timeout: 75_000 });
    await expect(page.getByText("2/5", { exact: true })).toBeVisible();
    const result = await (await page.request.get(`/api/proxy/quizzes/${quiz.id}/attempts`)).json();
    expect(result.attempt.time_taken_seconds).toBe(60);
    expect(result.responses).toHaveLength(1);
    const q2 = active.questions.find((q: { title: string }) => q.title === "Glavno mesto Slovenije?");
    const late = await page.request.patch(`/api/proxy/quizzes/${quiz.id}/attempts`, {
      data: { updates: [{ question_id: q2.id, answer_id: q2.answers.find((a: { title: string }) => a.title === "Ljubljana").id }] },
    });
    expect(late.status()).toBe(409);
    await shot(page, "F18-samodejna-oddaja");
    log("F18", "po 60 s samodejna oddaja, rezultat 2/5, time_taken=60 s, pozni odgovor zavrnjen (409)");
  } finally {
    await admin.context.close();
    await player.context.close();
  }
});

test("F10 F23 F24 F25 – lestvica v zivo prek SSE in vrstni red", async ({ browser }) => {
  const admin = await loginAs(browser, "admin");
  const player = await loginAs(browser, "player");
  try {
    const quiz = await createQuiz(admin.page, "SSE");
    await publishViaUi(admin.page, quiz);
    const observer = await admin.context.newPage();
    const stream = observer.waitForResponse((r) => new URL(r.url()).pathname === `/api/proxy/quizzes/${quiz.id}/leaderboard/stream`);
    await observer.goto(`/quizzes/${quiz.id}/leaderboard`);
    const s = await stream;
    expect(s.status()).toBe(200);
    expect(s.headers()["content-type"]).toContain("text/event-stream");
    await expect(observer.getByText("No one has completed this quiz yet.", { exact: true })).toBeVisible();
    let navigations = 0;
    observer.on("framenavigated", (f) => { if (f === observer.mainFrame()) navigations++; });

    const page = player.page;
    await startFromDetail(page, quiz);
    await selectAnswer(page, quiz.id, "4");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await selectAnswer(page, quiz.id, "Ljubljana");
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    const t0 = Date.now();
    await expect(page).toHaveURL(`/attempts/${quiz.id}/result`);
    const row = observer.getByRole("row").filter({ hasText: "functional_tests" });
    await expect(row).toContainText("5/5 pts", { timeout: 15_000 });
    const dt = Date.now() - t0;
    expect(navigations).toBe(0);
    await shot(observer, "F23-sse-lestvica");
    log("F23/F25", `vrstica 5/5 prikazana brez osvezitve (SSE, text/event-stream), ~${dt} ms po oddaji`);

    // F24: vrstni red – dodatna igralca neposredno v bazi (enaka tocke, krajsi cas; manj tock)
    const qs = await sql<{ id: number; title: string }>('SELECT id_question AS id, title FROM quizio."Question" WHERE tk_quiz = $1', [quiz.id]);
    const ans = await sql<{ id: number; q: number; title: string }>(
      'SELECT a.id_answer AS id, a.tk_question AS q, a.title FROM quizio."Answer" a JOIN quizio."Question" q ON q.id_question = a.tk_question WHERE q.tk_quiz = $1', [quiz.id]);
    const pick = (qt: string, at: string) => ans.find((a) => a.title === at && a.q === qs.find((q) => q.title === qt)!.id)!.id;
    for (const [name, time, a1, a2] of [["N8 Pocasni", "00:10:00", "4", "Ljubljana"], ["N8 Slabsi", "00:00:01", "4", "Maribor"]] as const) {
      const [u] = await sql<{ id: number }>('INSERT INTO quizio."User" (email, is_admin, displayname, language, theme) VALUES ($1, false, $2, 0, 0) RETURNING id_user AS id', [`${name.replace(" ", ".").toLowerCase()}@example.com`, name]);
      const [att] = await sql<{ id: number }>('INSERT INTO quizio."Attempt" (start_time, time_taken, tk_quiz, tk_user) VALUES (NOW() - INTERVAL \'1 minute\', $1, $2, $3) RETURNING id_attempt AS id', [time, quiz.id, u.id]);
      await sql('INSERT INTO quizio."Attempt_Question" (tk_attempt, tk_question, tk_answer) VALUES ($1, $2, $3), ($1, $4, $5)',
        [att.id, qs.find((q) => q.title === "Koliko je 2 + 2?")!.id, pick("Koliko je 2 + 2?", a1), qs.find((q) => q.title === "Glavno mesto Slovenije?")!.id, pick("Glavno mesto Slovenije?", a2)]);
    }
    await observer.reload();
    await expect(observer.getByRole("row").filter({ hasText: "N8 Slabsi" })).toBeVisible();
    const names = (await observer.getByRole("row").allInnerTexts())
      .map((t) => t.replace(/\s+/g, " ").trim())
      .filter((t) => /N8 |functional_tests/.test(t));
    console.log("vrstni red", JSON.stringify(names));
    expect(names[0]).toContain("functional_tests");
    expect(names[1]).toContain("N8 Pocasni");
    expect(names[2]).toContain("N8 Slabsi");
    await shot(observer, "F24-vrstni-red");
    log("F24", `vrstni red: ${names.join(" / ")} - tocke padajoce, cas kot drugi kljuc`);
  } finally {
    await admin.context.close();
    await player.context.close();
  }
});

test("U4 U6 / F20 F21 F22 – zgodovina, tema, jezik in uporabnisko ime", async ({ browser }) => {
  const player = await loginAs(browser, "player");
  try {
    const page = player.page;
    await page.goto("/dashboard");
    await expect(page.getByText(shared.title).first()).toBeVisible();
    await shot(page, "U4-zgodovina");
    log("U4/F20", "nadzorna plosca prikazuje oddani poskus kviza U1");

    const nick = `Igralec-N8`;
    await page.getByRole("textbox", { name: "Username" }).fill(nick);
    await page.getByRole("combobox", { name: "Theme" }).selectOption({ label: "Dark" });
    await page.getByRole("combobox", { name: "Language" }).selectOption({ label: "Slovenian" });
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect.poll(async () => (await sql<{ displayname: string; theme: number; language: number }>(
      'SELECT displayname, theme, language FROM quizio."User" WHERE email = $1', [EMAIL]))[0])
      .toEqual({ displayname: nick, theme: 1, language: 1 });
    await page.goto(`/quizzes/${shared.id}/leaderboard`);
    await expect(page.locator("html")).toHaveAttribute("lang", "sl");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.getByRole("row").filter({ hasText: nick })).toBeVisible();
    const body = await page.locator("main").innerText();
    expect(body).toContain(nick);
    expect(body).not.toContain(EMAIL);
    await shot(page, "U6-ime-tema-jezik");
    log("U6/F21/F22", "ime, temna tema in slovenscina shranjeni; lestvica kaze ime, ne e-poste");
  } finally {
    await player.context.close();
    await sql('UPDATE quizio."User" SET displayname = $1, theme = 0, language = 0 WHERE email = $2', ["functional_tests", EMAIL]);
  }
});
