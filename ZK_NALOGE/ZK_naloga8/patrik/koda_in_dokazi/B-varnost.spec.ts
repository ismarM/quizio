// Naloga 8 – meritvi B1 (zaupnost) in B2 (celovitost).
import { expect, test } from "@playwright/test";
import { createHmac } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { Agent, request as httpsRequest } from "node:https";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { createQuiz, DOKAZILA, EMAIL, loginAs, publishViaUi, resetDatabase, selectAnswer, sql, userId } from "./support";

test.describe.configure({ mode: "serial" });
const out: string[] = [];
const log = (s: string) => { console.log(s); out.push(s); };

let quizId = 0;      // objavljen kviz s poskusom (za strani in operacije)
let questionId = 0;
let playerId = 0;
let targetId = 0;    // drug navaden uporabnik (cilj spremembe vloge)

test.beforeAll(async ({ browser }) => {
  await resetDatabase();
  const admin = await loginAs(browser, "admin");
  const quiz = await createQuiz(admin.page, "B");
  await publishViaUi(admin.page, quiz);
  // poskus, da strani /attempts/[id] in /result vsebujejo podatke
  await admin.page.goto(`/quizzes/${quiz.id}`);
  await admin.page.getByRole("link", { name: "Start quiz", exact: true }).click();
  await selectAnswer(admin.page, quiz.id, "4");
  await admin.context.close();
  quizId = quiz.id;
  playerId = await userId();
  [{ id: questionId }] = await sql<{ id: number }>('SELECT id_question AS id FROM quizio."Question" WHERE tk_quiz = $1 ORDER BY id_question LIMIT 1', [quizId]);
  [{ id: targetId }] = await sql<{ id: number }>(
    `INSERT INTO quizio."User" (email, is_admin, displayname, language, theme)
     VALUES ('n8.target@example.com', false, 'N8 Target', 0, 0) RETURNING id_user AS id`);
});

test.afterAll(() => {
  writeFileSync(resolve(DOKAZILA, "B1-B2-rezultati.txt"), out.join("\n") + "\n");
});

test("B1 – zascita vstopnih tock brez seje", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  const [{ title }] = await sql<{ title: string }>('SELECT title FROM quizio."Quiz" WHERE id_quiz = $1', [quizId]);
  const pages = [
    "/admin", "/admin/quizzes", `/admin/quizzes/${quizId}`, `/admin/quizzes/${quizId}/attempts/${playerId}`,
    `/admin/quizzes/${quizId}/results`, "/admin/quizzes/archived", "/admin/quizzes/new",
    "/dashboard", `/attempts/${quizId}`, `/attempts/${quizId}/result`, "/quizzes", `/quizzes/${quizId}`,
    `/quizzes/${quizId}/leaderboard`,
  ];
  let ok = 0;
  for (const path of pages) {
    const res = await page.goto(path);
    await page.waitForLoadState("networkidle");
    const url = new URL(page.url());
    const text = await page.locator("body").innerText();
    const leaked = text.includes(title) || text.includes(EMAIL) || text.includes("functional_tests");
    const pass = url.pathname === "/login" && !leaked;
    if (pass) ok++;
    log(`B1 stran | ${path.padEnd(32)} | HTTP ${res?.status()} | koncni URL ${url.pathname}${url.search} | podatki prikazani=${leaked} | ${pass ? "ZASCITENA" : "NI ZASCITENA"}`);
  }
  const apis: Array<[string, string, Record<string, unknown> | undefined]> = [
    ["GET", "/api/proxy/users/me", undefined],
    ["GET", `/api/proxy/quizzes/${quizId}/leaderboard/stream`, undefined],
    ["POST", "/api/upload", undefined],
    ["POST", "/api/ai/generate-questions", { prompt: "test vprasanja" }],
    ["PATCH", "/api/admin/users/role", { isAdmin: true, email: "n8.target@example.com" }],
  ];
  let okApi = 0;
  for (const [method, path, data] of apis) {
    const res = await context.request.fetch(path, { method, data, maxRedirects: 0, multipart: path === "/api/upload" ? { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } : undefined });
    const loc = res.headers()["location"] ?? "";
    const pass = [401, 403].includes(res.status()) || loc.includes("/login");
    if (pass) okApi++;
    log(`B1 BFF   | ${method.padEnd(5)} ${path.padEnd(44)} | HTTP ${res.status()} | ${pass ? "ZASCITENA" : "NI ZASCITENA"}`);
  }
  log(`B1 REZULTAT: strani ${ok}/${pages.length}, BFF poti ${okApi}/${apis.length}, skupaj ${ok + okApi}/${pages.length + apis.length} = ${(100 * (ok + okApi) / (pages.length + apis.length)).toFixed(1)} %`);
  await context.close();
});

async function snapshot() {
  const [row] = await sql<{ h: string }>(`SELECT md5(concat_ws('|',
    (SELECT string_agg(concat_ws(',', id_quiz, title, description, time_limit, publish_date, is_archived), ';' ORDER BY id_quiz) FROM quizio."Quiz"),
    (SELECT string_agg(concat_ws(',', id_question, title, value, tk_quiz), ';' ORDER BY id_question) FROM quizio."Question"),
    (SELECT string_agg(concat_ws(',', id_answer, title, is_correct, tk_question), ';' ORDER BY id_answer) FROM quizio."Answer"),
    (SELECT string_agg(concat_ws(',', id_user, email, is_admin), ';' ORDER BY id_user) FROM quizio."User" WHERE email <> $1)
  )) AS h`, [EMAIL]);
  return row.h;
}

// Operacije: [ime, metoda, BFF pot, Go pot (null = ni Go poti), telo]
function operations(): Array<[string, string, string, string | null, unknown]> {
  const quizBody = { title: "N8 vdor", description: "x", time_limit_seconds: 60, questions: [] };
  const question = { title: "N8 vdor?", value: 1, answers: [{ title: "a", is_correct: true }, { title: "b", is_correct: false }] };
  return [
    ["01 ustvarjanje kviza", "POST", "/api/proxy/quizzes", "/api/quizzes", quizBody],
    ["02 branje celotnega kviza", "GET", `/api/proxy/quizzes/${quizId}`, `/api/quizzes/${quizId}`, undefined],
    ["03 urejanje kviza", "PUT", `/api/proxy/quizzes/${quizId}`, `/api/quizzes/${quizId}`, { title: "N8 spremenjen", time_limit_seconds: 60 }],
    ["04 brisanje kviza", "DELETE", `/api/proxy/quizzes/${quizId}`, `/api/quizzes/${quizId}`, undefined],
    ["05 objava kviza (preklic)", "PATCH", `/api/proxy/quizzes/${quizId}/publish`, `/api/quizzes/${quizId}/publish`, { unpublish: true }],
    ["06 arhiviranje kviza", "PATCH", `/api/proxy/quizzes/${quizId}/archive`, `/api/quizzes/${quizId}/archive`, { is_archived: true }],
    ["07 dodajanje vprasanja", "POST", `/api/proxy/quizzes/${quizId}/questions`, `/api/quizzes/${quizId}/questions`, question],
    ["08 urejanje vprasanja", "PUT", `/api/proxy/questions/${questionId}`, `/api/questions/${questionId}`, question],
    ["09 brisanje vprasanja", "DELETE", `/api/proxy/questions/${questionId}`, `/api/questions/${questionId}`, undefined],
    ["10a sprememba vloge (/api/admin/users/role)", "PATCH", "/api/admin/users/role", null, { isAdmin: true, email: "n8.target@example.com" }],
    ["10b sprememba vloge (proxy /users/{id}/role)", "PATCH", `/api/proxy/users/${targetId}/role`, `/api/users/${targetId}/role`, { is_admin: true }],
    ["11 AI generiranje", "POST", "/api/ai/generate-questions", null, { prompt: "test vprasanja", count: 1 }],
    ["12 pregled vseh poskusov", "GET", `/api/proxy/quizzes/${quizId}/attempts/admin`, `/api/quizzes/${quizId}/attempts/admin`, undefined],
    ["13 poskus posameznega igralca", "GET", `/api/proxy/quizzes/${quizId}/attempt/${playerId}`, `/api/quizzes/${quizId}/attempt/${playerId}`, undefined],
  ];
}

/** Kdo je zavrnil: BFF vrne {"error":"Forbidden"}, Go vrne {"error":"forbidden","message":...}. */
function origin(status: number, body: string) {
  if (status !== 403) return "-";
  try {
    const j = JSON.parse(body);
    if (j.error === "Forbidden" && !("message" in j)) return "BFF";
    if (j.error === "forbidden") return "Go";
  } catch { /* ni JSON */ }
  return "?";
}

test("B2 – BFF: administratorske operacije navadnega uporabnika", async ({ browser }) => {
  const player = await loginAs(browser, "player");
  const before = await snapshot();
  let bff = 0, total = 0;
  for (const [name, method, path, , body] of operations()) {
    const res = await player.page.request.fetch(path, { method, data: body, maxRedirects: 0 });
    const text = await res.text();
    const who = origin(res.status(), text);
    const blockedByBff = who === "BFF";
    log(`B2 BFF | ${name.padEnd(46)} | ${method.padEnd(6)} ${path.padEnd(40)} | HTTP ${res.status()} | zavrnil=${who} | ${text.slice(0, 80).replace(/\s+/g, " ")}`);
    if (!name.startsWith("10a")) { // 10a in 10b sta ista operacija; šteje se, ko sta zavrnjeni obe vstopni točki
      total++;
      if (name.startsWith("10b")) {
        const prev = out.find((l) => l.includes("10a sprememba"))!;
        if (blockedByBff && prev.includes("zavrnil=BFF")) bff++;
      } else if (blockedByBff) bff++;
    }
  }
  const after = await snapshot();
  log(`B2 BFF REZULTAT: na sloju BFF zavrnjenih ${bff}/${total} = ${(100 * bff / total).toFixed(1)} %; podatki nespremenjeni=${before === after} (md5 ${before} -> ${after})`);
  await player.context.close();
});

test("B2 – Go API: podpisane zahteve z X-User-IsAdmin=false", async () => {
  const secret = parseEnv(readFileSync(resolve(__dirname, "../../../backend/.env"), "utf8")).HMAC_SECRET!.trim();
  const agent = new Agent({ rejectUnauthorized: false });
  const before = await snapshot();
  let go = 0, total = 0;
  for (const [name, method, , goPath, body] of operations()) {
    if (!goPath) { log(`B2 Go  | ${name.padEnd(46)} | ni Go poti (operacija samo v BFF)`); continue; }
    const payload = body === undefined ? "" : JSON.stringify(body);
    const ts = String(Date.now());
    const h = { id: String(playerId), email: EMAIL, admin: "false" };
    const sig = createHmac("sha256", secret).update(goPath + ts + h.id + h.email + h.admin + payload).digest("hex");
    const res = await new Promise<{ status: number; body: string }>((ok, fail) => {
      const r = httpsRequest(`https://localhost:8080${goPath}`, {
        method, agent, headers: {
          "X-User-Id": h.id, "X-User-Email": h.email, "X-User-IsAdmin": h.admin, "X-Timestamp": ts, "X-Signature": sig,
          ...(payload ? { "Content-Type": "application/json" } : {}),
        },
      }, (resp) => { let d = ""; resp.on("data", (c) => (d += c)); resp.on("end", () => ok({ status: resp.statusCode!, body: d })); });
      r.on("error", fail);
      if (payload) r.write(payload);
      r.end();
    });
    total++;
    if (res.status === 403) go++;
    log(`B2 Go  | ${name.padEnd(46)} | ${method.padEnd(6)} ${goPath.padEnd(34)} | HTTP ${res.status} | ${res.body.slice(0, 80).replace(/\s+/g, " ")}`);
  }
  const after = await snapshot();
  log(`B2 Go REZULTAT: na Go API zavrnjenih ${go}/${total} = ${(100 * go / total).toFixed(1)} %; podatki nespremenjeni=${before === after}`);
});

test("B2 – kontrola: admin seja operacijo izvede (veljavnost meritve)", async ({ browser }) => {
  const admin = await loginAs(browser, "admin");
  const res = await admin.page.request.get(`/api/proxy/quizzes/${quizId}/attempts/admin`);
  const full = await admin.page.request.get(`/api/proxy/quizzes/${quizId}`);
  log(`B2 kontrola admin: GET attempts/admin -> ${res.status()}, GET celoten kviz -> ${full.status()}`);
  expect(res.status()).toBe(200);
  expect(full.status()).toBe(200);
  await admin.context.close();
});
