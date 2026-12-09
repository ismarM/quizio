import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync, appendFileSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { networkInterfaces } from 'node:os';
import { gzipSync } from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { applyHmacHeaders } from '../../../../next/src/lib/api/request-integrity.ts';
export const root = fileURLToPath(new URL('../../../../', import.meta.url));
export const home = path.join(root, 'ZK_NALOGE/ZK_naloga8/ismar');
const require = createRequire(path.join(root, 'testing/functional_testing/package.json'));
export const { Client } = require('pg');
export const { chromium } = require('@playwright/test');
const fileEnv = parseEnv(readFileSync(path.join(root, 'backend/.env'), 'utf8'));
export const front = parseEnv(readFileSync(path.join(root, 'next/.env.local'), 'utf8'));
export const accounts = parseEnv(readFileSync(path.join(root, 'testing/functional_testing/ismar/.env'), 'utf8'));
export const profile=process.env.N8_PROFILE??'original';
demand(['original','clean'].includes(profile),'Unknown measurement profile');
export const env={...fileEnv,...profile==='clean'?{DB_NAME:'quizio_ismar_n8_clean',SERVER_PORT:'18082'}:{}};
export const base=profile==='clean'?'http://localhost:3002':'http://localhost:3001';
// A real local interface, never a forged forwarding header or a remote host.
const interfaces = networkInterfaces();
const localIP = interfaces.docker0?.find(x => x.family === 'IPv4')?.address ?? Object.values(interfaces).flat().find(x => x && x.family === 'IPv4' && !x.internal)?.address;
if (!localIP) throw Error('A non-loopback local interface is required for AU-1.');
export const go = `http://${localIP}:${env.SERVER_PORT}`;
export const db = new Client({ host: env.DB_HOST, port: Number(env.DB_PORT), database: env.DB_NAME,
  user: env.DB_USER, password: env.DB_PASSWORD, ssl: false });
export const run = `N7-Ismar-${new Date().toISOString().replaceAll(/[:.]/g, '-')}`;
const output=process.env.N8_OUTPUT??`runs/${run}`;
demand(/^(review|runs)\/[a-zA-Z0-9_-]+$/.test(output),'Output must be a named subdirectory of review/ or runs/');
export const evidence=path.join(home,'dokazila',output);mkdirSync(evidence,{recursive:true});
export const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
export const now = () => performance.now();
export function save(name, value) { const target=path.join(evidence,name); writeFileSync(target+'.tmp',JSON.stringify(value,null,2)+'\n');renameSync(target+'.tmp',target); }
export function demand(ok, message) { if (!ok) throw Error(message); }
export function stats(values) {
  const a = [...values].sort((a,b) => a-b);
  return { n:a.length, median:a[Math.ceil(a.length*.5)-1], p95:a[Math.ceil(a.length*.95)-1], max:a.at(-1), min:a[0] };
}
export function headers(actor) {
  return new Headers(actor ? { 'X-User-Id':String(actor.id), 'X-User-Email':actor.email, 'X-User-IsAdmin':String(actor.is_admin) } : {});
}
export async function api(actor, method, route, payload, options={}) {
  const body = payload === undefined ? undefined : JSON.stringify(payload);
  const h = headers(actor); if (body !== undefined) h.set('Content-Type','application/json');
  applyHmacHeaders(h,route,body,env.HMAC_SECRET);
  const start = now();
  const r = await fetch(go+route,{method,headers:h,body,signal:AbortSignal.timeout(10000),...options});
  const text = await r.text();
  let data; try {data=JSON.parse(text);} catch {data={};}
  const result={status:r.status,data,ms:now()-start};
  if(process.env.N8_CAPTURE_RAW==='1')appendFileSync(path.join(evidence,'http.jsonl'),JSON.stringify({t:start,actor:actor?.id??null,method,route,request:payload??null,response:result})+'\n');
  return result;
}
export let admin, user;
export async function guard() {
  demand(fileEnv.DB_HOST==='localhost' && fileEnv.DB_PORT==='5432' && fileEnv.DB_NAME==='quizio_ismar_e2e' && fileEnv.SERVER_PORT==='18081','Unsafe backend environment');
  demand(front.GO_BACKEND_URL==='http://localhost:18081' && front.HMAC_SECRET===env.HMAC_SECRET && !!env.HMAC_SECRET,'Unsafe frontend configuration');
  demand(front.FIREBASE_PROJECT_ID==='quizio-4d0c9' && front.NEXT_PUBLIC_FIREBASE_PROJECT_ID==='quizio-4d0c9','Wrong Firebase project');
  await db.connect();
  demand((await db.query('SELECT current_database() name')).rows[0].name===env.DB_NAME,'Wrong connected database');
  const migration=(await db.query('SELECT version, dirty FROM schema_migrations')).rows[0];
  demand(String(migration.version)==='4' && !migration.dirty,'Unexpected migrations');
  for(const role of profile==='clean'?['user']:['admin','user']) {
    demand(accounts[`${role.toUpperCase()}_EMAIL`]===`ismar.n5.${role}@example.com` && accounts[`${role.toUpperCase()}_PASSWORD`],'Missing dedicated credentials');
    const rows=(await db.query('SELECT id_user AS id,email,is_admin,language FROM quizio."User" WHERE email=$1',[accounts[`${role.toUpperCase()}_EMAIL`]])).rows;
    demand(rows.length===1 && rows[0].is_admin===(role==='admin') && rows[0].language===0,'Wrong dedicated account role');
    const a=rows[0]; if(role==='admin')admin=a;else user=a;
    const r=await api(a,'GET','/api/users/lookup');
    demand(r.status===200 && r.data.user.id===a.id && r.data.user.is_admin===a.is_admin,'Live backend/database mismatch');
  }
  save('predpogoji.json',{at:new Date().toISOString(),database:env.DB_NAME,migration,backend:go,frontend:base,accounts:'existing dedicated Ismar N5 accounts; no credentials recorded',run});
}
export async function newUser(label) {
  return (await db.query('INSERT INTO quizio."User" (email,displayname) VALUES ($1,$2) RETURNING id_user AS id,email,is_admin',
    [`${run}-${label}@example.com`,`${run.slice(-24)}-${label}`.slice(0,45)])).rows[0];
}
export async function quiz(label, values=[2,3], limit=300, published=true) {
  const payload={title:`${run}-${label}`,time_limit_seconds:limit,questions:values.map((value,i)=>({title:`Question ${i+1}`,value,answers:[{title:`Correct ${i+1}`,is_correct:true},{title:`Wrong ${i+1}`,is_correct:false}]}))};
  const r=await api(admin,'POST','/api/quizzes',payload); demand(r.status===201,`Create quiz: HTTP ${r.status}`);
  const q={...r.data.quiz,questions:r.data.questions,payload};
  if(published) demand((await api(admin,'PATCH',`/api/quizzes/${q.id}/publish`,{})).status===200,'Publish quiz');
  return q;
}
export async function start(q,a) { const r=await api(a,'POST',`/api/quizzes/${q.id}/attempts`);demand(r.status===201,`Start attempt: ${r.status}`);return r.data.attempt; }
export async function answer(q,a,choices) {
  const updates=choices.flatMap((choice,i)=>choice===null?[]:[{question_id:q.questions[i].id,answer_id:q.questions[i].answers[choice].id}]);
  const r=await api(a,'PATCH',`/api/quizzes/${q.id}/attempts`,{updates});demand(r.status===200,`Answer: ${r.status}`);return r;
}
export const finish=(q,a)=>api(a,'POST',`/api/quizzes/${q.id}/attempts/finish`);
export async function snapshot() {
  // Whole isolated application schema: catches changes outside the selected object as well.
  const out={};
  for(const table of ['User','Quiz','Question','Answer','Attempt','Attempt_Question']) {
    const r=await db.query(`SELECT coalesce(jsonb_agg(x ORDER BY x::text),'[]'::jsonb) rows FROM (SELECT to_jsonb(t) x FROM quizio."${table}" t) s`);
    out[table]=r.rows[0].rows;
  }
  const {createHash}=await import('node:crypto');const canonical=JSON.stringify(out);const hash=createHash('sha256').update(canonical).digest('hex');
  if(process.env.N8_CAPTURE_RAW==='1'){const dir=path.join(evidence,'states');mkdirSync(dir,{recursive:true});const target=path.join(dir,hash+'.json.gz');if(!existsSync(target))writeFileSync(target,gzipSync(canonical));}
  return hash;
}
export async function sse(q, cookie, actor=user) {
  const controller=new AbortController(); const h=cookie?new Headers({Cookie:`session=${cookie}`}):headers(actor);
  const route=`/api/quizzes/${q.id}/leaderboard/stream`;
  if(!cookie)applyHmacHeaders(h,route,undefined,env.HMAC_SECRET);
  const response=await fetch(cookie?`${base}/api/proxy/quizzes/${q.id}/leaderboard/stream`:go+route,{headers:h,signal:controller.signal});
  demand(response.status===200 && response.headers.get('content-type')?.includes('text/event-stream'),`SSE connection: ${response.status}`);
  const events=[]; let closed=false,error=null;
  const pump=(async()=>{
    const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
    try {while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});
      let i;while((i=buffer.indexOf('\n\n'))>=0){const frame=buffer.slice(0,i);buffer=buffer.slice(i+2);const data=frame.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()).join('\n');
        if(data)events.push({t:now(),data:JSON.parse(data)});
      }
    }}catch(e){if(!controller.signal.aborted)error=e.name;}finally{closed=true;}
  })();
  async function wait(predicate,timeout=2000,after=-Infinity) {
    const end=now()+timeout;while(now()<end){const found=events.find(e=>e.t>=after&&e.t<=end&&predicate(e.data));if(found)return found;if(closed)throw Error(`SSE closed: ${error}`);await delay(2);}return null;
  }
  demand(await wait(()=>true,10000),'SSE initial state absent');
  return {events,wait,get closed(){return closed;},get error(){return error;},async close(){controller.abort();await pump;}};
}
export async function sessions(browser) {
  const result={};
  for(const role of profile==='clean'?['user']:['admin','user']) {
    const context=await browser.newContext({baseURL:base});const page=await context.newPage();
    await page.goto('/login');await page.locator('#email').fill(accounts[`${role.toUpperCase()}_EMAIL`]);
    await page.locator('#password').fill(accounts[`${role.toUpperCase()}_PASSWORD`]);
    await page.getByRole('button',{name:'Sign in with email',exact:true}).click();
    try {await page.waitForURL('**/quizzes',{timeout:45000});}catch {await context.close();throw Error(`Dedicated ${role} sign-in failed; no credentials or login DOM exported`);}
    const me=await page.request.get('/api/proxy/users/me');const data=await me.json();
    demand(me.status()===200&&data.user.is_admin===(role==='admin')&&data.user.id===(role==='admin'?admin.id:user.id)&&data.user.email===accounts[`${role.toUpperCase()}_EMAIL`],'Session role mismatch');
    const cookie=(await context.cookies()).find(c=>c.name==='session')?.value;demand(cookie,'No session cookie');
    result[role]={context,page,cookie};
  }
  return result;
}
