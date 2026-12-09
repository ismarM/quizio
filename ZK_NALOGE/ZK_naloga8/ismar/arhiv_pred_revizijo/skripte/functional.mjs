import {db,user,quiz,start,answer,finish,api,sse,save,demand,delay,run} from './common.mjs';

// Expected values are constants, independent of application scoring code.
const vectors=[
 {name:'no-answers',values:[2,3],choices:[null,null],score:0,max:5},
 {name:'all-correct',values:[2,3],choices:[0,0],score:5,max:5},
 {name:'all-wrong',values:[2,3],choices:[1,1],score:0,max:5},
 {name:'mixed-2-of-5',values:[2,3],choices:[0,1],score:2,max:5},
 {name:'different-values',values:[1,4,10],choices:[0,1,0],score:11,max:15},
 {name:'binary-fractions',values:[.5,1.5],choices:[0,0],score:2,max:2},
 {name:'decimal-fractions',values:[.1,.2,.3],choices:[0,0,0],score:.6,max:.6,tolerance:1e-9},
 {name:'single-question',values:[7],choices:[0],score:7,max:7},
 {name:'equal-points-time-order',values:[2,3],choices:[0,1],score:2,max:5,ranking:'time'},
 {name:'different-points-order',values:[2,3],choices:[0,1],score:2,max:5,ranking:'points'},
 {name:'foreign-question-answer',values:[2,3],choices:[null,null],score:0,max:5,foreign:true},
];
export async function fc1(session) {
 const results=[];
 for(const v of vectors) {
  const q=await quiz(`FC1-${v.name}`,v.values);const attempt=await start(q,user);await answer(q,user,v.choices);
  if(v.foreign)await db.query('INSERT INTO quizio."Attempt_Question" (tk_attempt,tk_question,tk_answer) VALUES ($1,$2,$3)',[attempt.id,q.questions[0].id,q.questions[1].answers[0].id]);
  demand((await finish(q,user)).status===200,'FC1 finish');
  let other;
  if(v.ranking){
   const {newUser}=await import('./common.mjs');other=await newUser(v.name);
   await start(q,other);await answer(q,other,v.ranking==='time'?[0,1]:[0,0]);demand((await finish(q,other)).status===200,'Ranking finish');
   // Fixed completed-time fixtures eliminate integer-second ties; this is setup, not a latency measurement.
   await db.query('UPDATE quizio."Attempt" SET time_taken=make_interval(secs=>CASE WHEN tk_user=$1 THEN 20 ELSE 10 END)::time WHERE tk_quiz=$2',[user.id,q.id]);
  }
  const stream=await sse(q,session.cookie);const entries=stream.events[0].data.entries;await stream.close();
  const entry=entries.find(x=>x.user_id===user.id);const tol=v.tolerance??0;
  const eq=(x,y)=>Number.isFinite(x)&&Math.abs(x-y)<=tol;
  const goOK=!!entry&&eq(entry.achieved_points,v.score)&&eq(entry.max_points,v.max);
  let rankingOK=true;
  if(v.ranking)rankingOK=entries.length===2&&entries[0].user_id===other.id&&entries[1].user_id===user.id&&entries[0].achieved_points===(v.ranking==='time'?2:5);
  const response=await session.page.goto(`/attempts/${q.id}/result`);
  const card=session.page.getByText('Score',{exact:true}).locator('..');
  const rendered=await card.locator('p').last().innerText();const parts=rendered.split('/').map(Number);
  const uiOK=response.status()===200&&parts.length===2&&eq(parts[0],v.score)&&eq(parts[1],v.max);
  await session.page.screenshot({path:new URL(`../dokazila/FC1-${v.name}.png`,import.meta.url).pathname,fullPage:true});
  results.push({...v,quiz_id:q.id,go:entry,rendered,goOK,uiOK,rankingOK,status:goOK&&uiOK&&rankingOK?'PASS':'FAIL'});
  save('FC-1.json',{run,status:results.some(x=>x.status==='FAIL')?'FAIL':'IN_PROGRESS',vectors:results});
 }
 const result={run,status:results.every(x=>x.status==='PASS')?'PASS':'FAIL',passed:results.filter(x=>x.status==='PASS').length,total:results.length,goPassed:results.filter(x=>x.goOK&&x.rankingOK).length,uiPassed:results.filter(x=>x.uiOK).length,vectors:results};save('FC-1.json',result);return result;
}
async function timing(q,a){return (await db.query('SELECT id_attempt,extract(epoch FROM time_taken) AS seconds,extract(epoch FROM (clock_timestamp()-start_time)) AS elapsed FROM quizio."Attempt" WHERE tk_quiz=$1 AND tk_user=$2',[q.id,a.id])).rows[0];}
async function until(q,a,seconds){for(;;){const t=await timing(q,a);const left=seconds-Number(t.elapsed);if(left<=0)return t;await delay(Math.min(left*1000,500));}}
export async function fc2(){
 const {newUser}=await import('./common.mjs');const rounds=[];
 for(let round=1;round<=3;round++){
  const q=await quiz(`FC2-${round}`,[2,3],30);const a=await newUser(`timer-${round}`),b=await newUser(`abandon-${round}`),c=await newUser(`manual-${round}`);
  await start(q,a);await start(q,b);await start(q,c);
  const duplicate=await api(a,'POST',`/api/quizzes/${q.id}/attempts`);
  await until(q,c,10);const before=await timing(q,c);const manual=await finish(q,c);const after=await timing(q,c);
  await until(q,a,25);const pre=await timing(q,a);const accepted=await answer(q,a,[0,null]);
  const savedBefore=(await db.query('SELECT tk_question,tk_answer FROM quizio."Attempt_Question" WHERE tk_attempt=$1 ORDER BY tk_question',[pre.id_attempt])).rows;
  await until(q,a,32);const late=await api(a,'PATCH',`/api/quizzes/${q.id}/attempts`,{updates:[{question_id:q.questions[1].id,answer_id:q.questions[1].answers[0].id}]});
  const savedAfter=(await db.query('SELECT tk_question,tk_answer FROM quizio."Attempt_Question" WHERE tk_attempt=$1 ORDER BY tk_question',[pre.id_attempt])).rows;
  const abandoned=await api(b,'GET',`/api/quizzes/${q.id}/attempts`);const abandonedDB=await timing(q,b);
  const s=[
   {id:'S1',status:accepted.status,elapsed_before:Number(pre.elapsed),stored:savedBefore,pass:accepted.status===200&&savedBefore.length===1&&savedBefore[0].tk_answer===q.questions[0].answers[0].id&&Number(pre.elapsed)<30},
   {id:'S2',status:late.status,error:late.data.error,before:savedBefore,after:savedAfter,pass:late.status===409&&late.data.error==='attempt_expired'&&JSON.stringify(savedBefore)===JSON.stringify(savedAfter)},
   {id:'S3',status:abandoned.status,db_seconds:Number(abandonedDB.seconds),api_seconds:abandoned.data.attempt?.time_taken_seconds,pass:abandoned.status===200&&Number(abandonedDB.seconds)===30&&abandoned.data.attempt?.time_taken_seconds===30},
   {id:'S4',status:manual.status,e_before:Number(before.elapsed),e_after:Number(after.elapsed),seconds:Number(after.seconds),api_seconds:manual.data.attempt?.time_taken_seconds,pass:manual.status===200&&Number(after.seconds)>=Number(before.elapsed)&&Number(after.seconds)<=Number(after.elapsed)&&manual.data.attempt?.time_taken_seconds===Math.floor(Number(after.seconds))},
   {id:'S5',status:duplicate.status,error:duplicate.data.error,pass:duplicate.status===409&&duplicate.data.error==='attempt_exists'}];
  rounds.push({round,quiz_id:q.id,scenarios:s});save('FC-2.json',{run,status:'IN_PROGRESS',rounds});
 }
 const result={run,status:rounds.every(r=>r.scenarios.every(s=>s.pass))?'PASS':'FAIL',passed:rounds.flatMap(r=>r.scenarios).filter(s=>s.pass).length,total:15,rounds};save('FC-2.json',result);return result;
}
