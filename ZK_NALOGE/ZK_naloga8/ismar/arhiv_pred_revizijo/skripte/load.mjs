import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createGzip} from 'node:zlib';
import {createReadStream,createWriteStream,unlinkSync} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {createInterface} from 'node:readline';
import path from 'node:path';
import {home,quiz,save,run,base,demand,db} from './common.mjs';
export async function tb2(session){
 const seed=[];for(let i=0;i<10;i++)seed.push(await quiz(`TB2-seed-${i}`,[2,3],1800));
 const titles=seed.map(q=>q.title);const rounds=[];
 const totals=(await db.query('SELECT count(*)::int AS all_quizzes,count(*) FILTER (WHERE publish_date<=clock_timestamp() AND NOT is_archived)::int AS published FROM quizio."Quiz"')).rows[0];
 save('TB2-dataset.json',{recordedAt:new Date().toISOString(),note:'Dataset recorded before measurement; historical quizzes are preserved.',totals,seed:seed.map(q=>({id_quiz:q.id,title:q.title,questions:q.questions.length,answers:q.questions.reduce((n,x)=>n+x.answers.length,0)}))});
 for(let round=1;round<=3;round++){
  const prefix=path.join(home,'dokazila',`TB2-${round}`);const summary=prefix+'-summary.json',raw=prefix+'-samples.json';
  console.log(`TB-2 round ${round}/3: 30s ramp + 120s stable + 15s down`);
  const child=spawn('k6',['run','--quiet','--out',`json=${raw}`,path.join(home,'skripte/load_test.js')],{env:{...process.env,BASE_URL:base,ISOLATED_DATABASE:'quizio_ismar_e2e',QUIZIO_SESSION:session.cookie,EXPECTED_QUIZZES:JSON.stringify(titles),SUMMARY_PATH:summary},stdio:['ignore','pipe','pipe']});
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
  const result={round,exit_code:code,stable_p95_ms:stable?.['p(95)']??null,full_run_p95_ms:fullP95,error_rate:error?.rate??null,request_errors:error?.passes??null,requests:(error?.passes??0)+(error?.fails??0),started,finished,interrupted:started-finished,dropped,load_valid:loadValid,stable_vu_min:records.stableVU.length?Math.min(...records.stableVU):null,stable_vu_max:records.stableVU.length?Math.max(...records.stableVU):null,stable_first_ms:records.stableElapsed.length?Math.min(...records.stableElapsed):null,stable_last_ms:records.stableElapsed.length?Math.max(...records.stableElapsed):null,status:!stable||!error||!loadValid?'INVALID':!passed?'FAIL':code===0?'PASS':'INVALID'};
  rounds.push(result);save('TB-2.json',{run,status:'IN_PROGRESS',seed_titles:titles,rounds});
  await pipeline(createReadStream(raw),createGzip(),createWriteStream(raw+'.gz'));unlinkSync(raw);
 }
 const result={run,status:rounds.some(r=>r.status==='FAIL')?'FAIL':rounds.every(r=>r.status==='PASS')?'PASS':'INVALID',seed_titles:titles,rounds};save('TB-2.json',result);return result;
}
