import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createGzip} from 'node:zlib';
import {createReadStream,createWriteStream,unlinkSync} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {createInterface} from 'node:readline';
import path from 'node:path';
import {home,quiz,save,run,base,demand,db,evidence,profile} from './common.mjs';
export async function tb2(session){
 let seed;
 if(profile==='clean'){
  const rows=(await db.query('SELECT id_quiz AS id,title FROM quizio."Quiz" ORDER BY title')).rows;
  demand(rows.length===10&&rows.every((q,i)=>q.title===`LT Quiz ${String(i+1).padStart(2,'0')}`),'Clean profile requires exactly the Patrik seed');
  const shape=(await db.query('SELECT (SELECT count(*)::int FROM quizio."User") users,(SELECT count(*)::int FROM quizio."Attempt") attempts,(SELECT count(*)::int FROM quizio."Attempt_Question") responses')).rows[0];
  demand(shape.users===2&&shape.attempts===0&&shape.responses===0,'Clean profile requires only two seeded users and no attempts');
  for(const [index,q] of rows.entries()){
   const check=(await db.query('SELECT q.description,extract(epoch FROM q.time_limit)::int seconds,q.is_archived,q.publish_date<=clock_timestamp() published,u.email AS owner,u.is_admin,c.name category FROM quizio."Quiz" q JOIN quizio."User" u ON u.id_user=q.tk_user JOIN quizio."Category" c ON c.id_category=q.tk_category WHERE q.id_quiz=$1',[q.id])).rows[0];
   demand(check.seconds===600&&!check.is_archived&&check.published&&check.owner==='system_tests_owner@nipravimail.com'&&check.is_admin&&check.category==='General'&&check.description===`Seeded quiz ${index+1} for load tests`,'Clean quiz metadata differs from seed');
   const detail=(await db.query('SELECT p.title,p.value,a.title AS answer,a.is_correct FROM quizio."Question" p JOIN quizio."Answer" a ON a.tk_question=p.id_question WHERE p.tk_quiz=$1 ORDER BY p.id_question,a.id_answer',[q.id])).rows;
   demand(detail.length===12&&detail.every((r,i)=>r.title===`LT quiz ${index+1} question ${Math.floor(i/4)+1}`&&r.value===Math.floor(i/4)+1&&r.answer==='ABCD'[i%4]&&r.is_correct===(i%4===1)),'Clean question or answer content differs from seed');
  }
  seed=[];for(const q of rows){const questions=(await db.query('SELECT p.id_question AS id,p.value,count(a.id_answer)::int AS answers FROM quizio."Question" p JOIN quizio."Answer" a ON a.tk_question=p.id_question WHERE p.tk_quiz=$1 GROUP BY p.id_question ORDER BY p.id_question',[q.id])).rows;demand(questions.length===3&&questions.every((q,i)=>q.value===i+1&&q.answers===4),'Incorrect clean question/answer seed');seed.push({...q,questions:questions.map(q=>({...q,answers:Array(q.answers).fill(null)}))});}
 }else{seed=[];for(let i=0;i<10;i++)seed.push(await quiz(`TB2-seed-${i}`,[2,3],1800));}
 const titles=seed.map(q=>q.title);const rounds=[];
 const totals=(await db.query('SELECT count(*)::int AS all_quizzes,count(*) FILTER (WHERE publish_date<=clock_timestamp() AND NOT is_archived)::int AS published FROM quizio."Quiz"')).rows[0];
 save('TB2-dataset.json',{recordedAt:new Date().toISOString(),note:'Dataset recorded before measurement; historical quizzes are preserved.',totals,seed:seed.map(q=>({id_quiz:q.id,title:q.title,questions:q.questions.length,answers:q.questions.reduce((n,x)=>n+x.answers.length,0)}))});
 for(let round=1;round<=3;round++){
  const prefix=path.join(evidence,`TB2-${round}`);const summary=prefix+'-summary.json',raw=prefix+'-samples.json';
  console.log(`TB-2 round ${round}/3: 30s ramp + 120s stable + 15s down`);
  const child=spawn('k6',['run','--quiet','--out',`json=${raw}`,path.join(home,'skripte/load_test.js')],{env:{...process.env,BASE_URL:base,ISOLATED_DATABASE:profile==='clean'?'quizio_ismar_n8_clean':'quizio_ismar_e2e',QUIZIO_SESSION:session.cookie,EXPECTED_QUIZZES:JSON.stringify(titles),SUMMARY_PATH:summary},stdio:['ignore','pipe','pipe']});
  let output='';child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);const code=await new Promise(resolve=>child.on('close',resolve));
  // No HTTP debugging, cookies, headers or authentication payloads are exported.
  writeFileSync(prefix+'-console.txt',output);
  const data=JSON.parse(readFileSync(summary,'utf8'));const m=data.metrics;
  const started=m.iterations_started?.values.count??0,finished=m.iterations_finished?.values.count??0,dropped=m.dropped_iterations?.values.count??0;
  const stable=m['http_req_duration{phase:stable}']?.values;const error=m['request_errors{workload:yes}']?.values;
  const records={stableVU:[],stableElapsed:[]};let workloadDurations=[];
  for await (const line of createInterface({input:createReadStream(raw)})){
   const p=JSON.parse(line);if(p.type!=='Point')continue;
   if(p.metric==='active_vus'&&p.data.tags.phase==='stable')records.stableVU.push(p.data.value);
   if(p.metric==='elapsed_ms'&&p.data.tags.phase==='stable')records.stableElapsed.push(p.data.value);
   if(p.metric==='http_req_duration'&&p.data.tags.workload==='yes')workloadDurations.push(p.data.value);
  }
  workloadDurations.sort((a,b)=>a-b);const pos=(workloadDurations.length-1)*.95;
  const fullP95=workloadDurations.length?workloadDurations[Math.floor(pos)]+(workloadDurations[Math.ceil(pos)]-workloadDurations[Math.floor(pos)])*(pos-Math.floor(pos)):null;
  const loadValid=records.stableVU.length>0&&records.stableVU.every(n=>n===50)&&Math.min(...records.stableElapsed)<=31000&&Math.max(...records.stableElapsed)>=149000;
  const passed=stable&&stable['p(95)']<=500&&error&&error.rate<.01&&started===finished&&dropped===0;
  const result={round,exit_code:code,stable_p95_ms:stable?.['p(95)']??null,full_run_p95_ms:fullP95,stable_latency_pass:!!stable&&stable['p(95)']<=500,full_run_latency_pass:fullP95!==null&&fullP95<=500,error_rate:error?.rate??null,request_errors:error?.passes??null,requests:(error?.passes??0)+(error?.fails??0),started,finished,interrupted:started-finished,dropped,load_valid:loadValid,stable_vu_min:records.stableVU.length?Math.min(...records.stableVU):null,stable_vu_max:records.stableVU.length?Math.max(...records.stableVU):null,stable_first_ms:records.stableElapsed.length?Math.min(...records.stableElapsed):null,stable_last_ms:records.stableElapsed.length?Math.max(...records.stableElapsed):null,status:!stable||!error||!loadValid?'INVALID':!passed?'FAIL':code===0?'PASS':'INVALID'};
  rounds.push(result);save('TB-2.json',{run,status:'IN_PROGRESS',profile,seed_titles:titles,rounds});
  await pipeline(createReadStream(raw),createGzip(),createWriteStream(raw+'.gz'));unlinkSync(raw);
 }
 const result={run,status:rounds.some(r=>r.status==='FAIL')?'FAIL':rounds.every(r=>r.status==='PASS')?'PASS':'INVALID',profile,seed_titles:titles,rounds};save('TB-2.json',result);return result;
}
