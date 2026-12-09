const { mkdir, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const autocannon = require("../../ZK_naloga4/omar/node_modules/autocannon");

const target = "http://localhost:3000/api/proxy/categories";
const rates = [8, 9, 10, 11, 12];
const duration = 120;
const evidence = join(__dirname, "dokazila");

function validCategories(body) {
  try {
    const { categories } = JSON.parse(body);
    return Array.isArray(categories) && categories.length > 0 && categories.every(
      (category) => Number.isInteger(category?.id) && Boolean(category?.name?.trim()),
    );
  } catch {
    return false;
  }
}

async function runPhase(headers, rate) {
  const startedAt = new Date().toISOString();
  const statusCounts = {};
  const responseTimesMs = [];
  let invalidBodies = 0;
  const result = await new Promise((resolve, reject) => {
    const run = autocannon({
      url: target,
      method: "GET",
      connections: rate,
      pipelining: 1,
      overallRate: rate,
      timeout: 10,
      duration,
      headers,
      requests: [{
        onResponse(status, body) {
          if (status === 200 && !validCategories(body)) invalidBodies += 1;
        },
      }],
    }, (error, summary) => error ? reject(error) : resolve(summary));
    run.on("response", (_client, status, _bytes, time) => {
      statusCounts[status] = (statusCounts[status] ?? 0) + 1;
      responseTimesMs.push(time);
    });
  });

  const sortedTimes = responseTimesMs.toSorted((a, b) => a - b);
  const p95Ms = sortedTimes[Math.ceil(0.95 * sortedTimes.length) - 1] ?? null;
  const attempts = result.requests.sent;
  const failures = responseTimesMs.length - (statusCounts[200] ?? 0) + result.errors;
  const failureRate = attempts > 0 ? failures / attempts : null;
  return {
    rate, startedAt, durationSeconds: result.duration, attempts, failures,
    incompleteAtStop: Math.max(0, attempts - responseTimesMs.length - result.errors),
    observedRequestsPerSecond: attempts / result.duration,
    statusCounts, networkErrors: result.errors, timeouts: result.timeouts,
    invalidBodies, failureRate, p95Ms, responseTimesMs,
    passes: p95Ms !== null && p95Ms < 1500 && failureRate < 0.01 && invalidBodies === 0,
  };
}

async function measureCapacity(session) {
  const headers = { Cookie: `session=${session}`, Accept: "application/json" };
  const probe = await fetch(target, { headers, redirect: "manual", signal: AbortSignal.timeout(10_000) });
  if (probe.status !== 200 || !validCategories(await probe.text())) {
    throw new Error(`M07: kontrolna zahteva ni uspela (HTTP ${probe.status}).`);
  }

  await mkdir(evidence, { recursive: true });
  const report = { target, plannedRates: rates, plannedDurationSeconds: duration, phases: [], rMax: null };
  let previousStagesPassed = true;
  for (const rate of rates) {
    const phase = await runPhase(headers, rate);
    report.phases.push(phase);
    previousStagesPassed &&= phase.passes;
    if (previousStagesPassed) report.rMax = rate;
    const { responseTimesMs, ...summary } = phase;
    console.log(JSON.stringify(summary));
    await writeFile(join(evidence, "M07-autocannon.json"), `${JSON.stringify(report)}\n`);
  }
  console.log(`M07 Rmax: ${report.rMax ?? "<8"} zahtev/s`);
}

module.exports = { measureCapacity };
