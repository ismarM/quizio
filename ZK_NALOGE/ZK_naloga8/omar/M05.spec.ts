import { performance } from "node:perf_hooks";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { test, expect } from "../../../testing/functional_testing/node_modules/@playwright/test";
import { archiveQuiz, createQuiz, publishQuiz, selectAnswer, startQuiz } from
  "../../../testing/functional_testing/omar/support";
import { prijava } from "./prijava";

test("M05 – obnovitev shranjenega odgovora po zaprtju zavihka", async ({ browser }, testInfo) => {
  test.setTimeout(300_000);
  const admin = await browser.newContext();
  const user = await browser.newContext();
  const adminPage = await admin.newPage();
  const samples = [];
  const evidence = resolve(__dirname, "dokazila");
  await mkdir(evidence, { recursive: true });

  try {
    await prijava(adminPage, "admin");
    const signIn = await user.newPage();
    await prijava(signIn, "userA");
    await signIn.close();

    for (let repetition = 1; repetition <= 10; repetition += 1) {
      await test.step(`Ponovitev ${repetition}`, async () => {
        const quiz = await createQuiz(adminPage, `M05-${repetition}`, 5);
        const original = await user.newPage();
        try {
          await publishQuiz(adminPage, quiz);
          await startQuiz(original, quiz);
          const before = await selectAnswer(original, quiz.id, "4");
          expect(before.responses).toHaveLength(1);
          await original.close();

          const reopened = await user.newPage();
          const path = `/attempts/${quiz.id}`;
          const started = performance.now();
          let restoredInMs: number | null = null;
          let sameAttempt = false;
          let savedAnswer = false;
          let step = "ponovno odprtje";
          try {
            await reopened.goto(path, { waitUntil: "domcontentloaded", timeout: 15_000 });
            step = "prikaz naslednjega vprašanja";
            await expect(reopened.getByRole("heading", { name: "Glavno mesto Slovenije?", exact: true }))
              .toBeVisible({ timeout: 15_000 });
            restoredInMs = performance.now() - started;

            step = "potrditev istega poskusa in odgovora";
            const response = await reopened.request.get(`/api/proxy/quizzes/${quiz.id}/attempts`, {
              timeout: 10_000,
            });
            expect(response.status()).toBe(200);
            const after = await response.json();
            sameAttempt = after.attempt.id === before.attempt.id;
            savedAnswer = after.responses.length === 1 && after.responses.some(
              (answer: { question_id: number; answer_id: number }) =>
                answer.question_id === before.responses[0].question_id
                && answer.answer_id === before.responses[0].answer_id,
            );
            await reopened.getByRole("button", { name: "Previous", exact: true }).click({ timeout: 5_000 });
            await expect(reopened.getByRole("button", { name: "4", exact: true }).locator("svg.lucide-check"))
              .toBeVisible({ timeout: 5_000 });
            step = "končano";
          } catch {
            // Meritev ima določen imenovalec. Neuspešna obnovitev ostane v vzorcu.
          } finally {
            await reopened.close();
            const sample = {
              repetition,
              quizId: quiz.id,
              attemptId: before.attempt.id,
              restoredInMs: restoredInMs === null ? null : Math.round(restoredInMs * 1000) / 1000,
              sameAttempt,
              savedAnswer,
              lastStep: step,
              passes: restoredInMs !== null && restoredInMs <= 10_000 && sameAttempt && savedAnswer
                && step === "končano",
            };
            samples.push(sample);
            console.log(JSON.stringify(sample));
            await writeFile(resolve(evidence, "M05-playwright.json"), `${JSON.stringify(samples, null, 2)}\n`);
          }
        } finally {
          await original.close();
          await archiveQuiz(adminPage, quiz.id);
        }
      });
    }

    const successes = samples.filter((sample) => sample.passes).length;
    console.log(`M05: ${successes}/10 uspešnih obnovitev`);
    await testInfo.attach("M05 – deset obnovitev", {
      body: JSON.stringify(samples, null, 2),
      contentType: "application/json",
    });
  } finally {
    await Promise.all([admin.close(), user.close()]);
  }
});
