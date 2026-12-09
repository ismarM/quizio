// B3 – nepristne zahteve na živ lokalni Go API (https://localhost:8080, docker compose).
// Zagon iz korena: node ZK_NALOGE/ZK_naloga8/patrik/meritev-b3-api.mjs
// Vse zahteve so bralne ali ciljajo neobstoječ kviz (id 999999), zato ne spremenijo podatkov.
import { createHmac } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { Agent, request } from "node:https";

const root = new URL("../../../", import.meta.url);
const secret = parseEnv(readFileSync(new URL("backend/.env", root), "utf8")).HMAC_SECRET.trim();
const agent = new Agent({ rejectUnauthorized: false }); // samopodpisano lokalno potrdilo
const API = "https://localhost:8080";
const ID = { id: "1", email: "functional_tests@nipravimail.com", admin: "true" };

const sign = (key, path, ts, h, body = "") =>
  createHmac("sha256", key).update(path + ts + h.id + h.email + h.admin + body).digest("hex");

function send({ method = "GET", path, headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const r = request(API + path, { method, agent, headers }, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve({ status: res.statusCode, body: data.slice(0, 160) }));
    });
    r.on("error", reject);
    if (body) r.write(body);
    r.end();
  });
}

function build({ method = "GET", path = "/api/quizzes/999999", sendPath, sendMethod, h = ID, sendH, key = secret,
  tsOffset = 0, body = "", sendBody, omitTs, omitSig, sig, extra = {} }) {
  const ts = String(Date.now() + tsOffset);
  const signature = sig ?? sign(key, path, ts, h, body);
  const s = sendH ?? h;
  const headers = { "X-User-Id": s.id, "X-User-Email": s.email, "X-User-IsAdmin": s.admin, ...extra };
  if (!omitTs) headers["X-Timestamp"] = ts;
  if (!omitSig) headers["X-Signature"] = signature;
  const b = sendBody ?? body;
  if (b) headers["Content-Type"] = "application/json";
  return { method: sendMethod ?? method, path: sendPath ?? path, headers, body: b || undefined };
}

const cases = [
  ["01 brez podpisa", { omitSig: true }],
  ["02 brez casovnega ziga", { omitTs: true }],
  ["03 napacen kljuc", { key: "napacen-kljuc" }],
  ["04 neveljaven podpis", { sig: "ab".repeat(32) }],
  ["05 casovni zig -11 s", { tsOffset: -11_000 }],
  ["06 casovni zig +11 s", { tsOffset: 11_000 }],
  ["07 spremenjena pot", { sendPath: "/api/quizzes/999998" }],
  ["08 spremenjeno telo", { method: "PUT", body: '{"title":"a"}', sendBody: '{"title":"b"}' }],
  ["09 spremenjena glava X-User-Id", { sendH: { ...ID, id: "2" } }],
  ["10 spremenjena glava X-User-Email", { sendH: { ...ID, email: "x@example.com" } }],
  ["11 spremenjena glava X-User-IsAdmin", { h: { ...ID, admin: "false" }, sendH: ID }],
  ["12 spremenjena HTTP metoda (GET -> DELETE)", { sendMethod: "DELETE" }],
];

const lines = [];
const log = (s) => { console.log(s); lines.push(s); };
log(`Zagon: ${new Date().toISOString()}  API: ${API}`);
const control = await send(build({}));
log(`kontrola: pristna GET /api/quizzes/999999 -> ${control.status} ${control.body}`);
let rejected = 0;
for (const [name, opt] of cases) {
  const res = await send(build(opt));
  const ok = res.status === 401;
  if (ok) rejected++;
  log(`B3 | ${name.padEnd(44)} | ${res.status} | zavrnjena=${ok} | ${res.body.replace(/\s+/g, " ")}`);
}
log(`B3 REZULTAT (zivi API): ${rejected}/${cases.length} = ${(100 * rejected / cases.length).toFixed(1)} %`);

// Dodatno (izven populacije B3): obvod z lažnim izvornim naslovom.
const spoofBase = { "X-User-Id": "1", "X-User-Email": "functional_tests@nipravimail.com", "X-User-IsAdmin": "true" };
const noSig = await send({ path: "/api/quizzes?scope=not_published", headers: spoofBase });
const spoofReal = await send({ path: "/api/quizzes?scope=not_published", headers: { ...spoofBase, "X-Real-IP": "127.0.0.1" } });
const spoofXff = await send({ path: "/api/quizzes?scope=not_published", headers: { ...spoofBase, "X-Forwarded-For": "127.0.0.1" } });
log(`DODATNO brez podpisa, brez X-Real-IP          -> ${noSig.status}`);
log(`DODATNO brez podpisa, X-Real-IP: 127.0.0.1     -> ${spoofReal.status} ${spoofReal.body.replace(/\s+/g, " ")}`);
log(`DODATNO brez podpisa, X-Forwarded-For: 127.0.0.1 -> ${spoofXff.status} ${spoofXff.body.replace(/\s+/g, " ")}`);
writeFileSync(new URL("ZK_NALOGE/ZK_naloga8/patrik/dokazila/B3-zivi-api.txt", root), lines.join("\n") + "\n");
