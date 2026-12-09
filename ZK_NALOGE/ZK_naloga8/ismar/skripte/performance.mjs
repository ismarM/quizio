import {Client,env,db,user,newUser,quiz,start,answer,finish,sse,save,demand,delay,run,now,stats} from './common.mjs';
async function seedFinished(q,n){
 for(let i=0;i<n;i++){
  const a=await newUser(`seed-${q.id}-${i}`);
  const att=(await db.query('INSERT INTO quizio."Attempt" (tk_quiz,tk_user,start_time,time_taken) VALUES ($1,$2,clock_timestamp()-interval \'20 seconds\',time \'00:00:20\') RETURNING id_attempt',[q.id,a.id])).rows[0];
  for(const question of q.questions)await db.query('INSERT INTO quizio."Attempt_Question" (tk_attempt,tk_question,tk_answer) VALUES ($1,$2,$3)',[att.id_attempt,question.id,question.answers[0].id]);
 }
}
export async function tb1(session,refined=false){
 const observers=Number((await db.query("SELECT count(*) FROM pg_trigger WHERE tgname='n8_ismar_precommit_observer'")).rows[0].count);
 if(!refined)demand(observers===0,'Original method requires absence of the extra measurement trigger');
 save('TB1-instrumentation.json',{run,refined,extra_observer_triggers:observers});
 const series=[];
 for(const initial of [10,50,100]){
  const q=await quiz(`TB1-${initial}`,[2,3],1800);await seedFinished(q,initial);
  const actors=[];for(let i=0;i<50;i++){const a=await newUser(`latency-${initial}-${i}`);await start(q,a);await answer(q,a,[0,0]);actors.push(a);}
  await delay(400);
  const listener=new Client({host:env.DB_HOST,port:Number(env.DB_PORT),database:env.DB_NAME,user:env.DB_USER,password:env.DB_PASSWORD,ssl:false});await listener.connect();
  const notifications=[],precommits=[];listener.on('notification',n=>{
   if(n.channel==='leaderboard_update'&&n.payload===String(q.id))notifications.push(now());
   if(n.channel==='n8_ismar_measurement'){const data=JSON.parse(n.payload);if(data.quiz===q.id)precommits.push(data);}
  });await listener.query('LISTEN leaderboard_update');if(refined)await listener.query('LISTEN n8_ismar_measurement');
  async function calibration(){const before=now();const dbms=Number((await db.query('SELECT extract(epoch FROM clock_timestamp())*1000 AS ms')).rows[0].ms);const after=now();return {before,after,dbms,offsetLow:dbms-after-1,offsetHigh:dbms-before+1};}
  const stream=await sse(q,session.cookie);const samples=[];let disconnected=false;
  try{
   demand(stream.events[0].data.entries.length===initial,'Wrong initial leaderboard size');
   for(let i=0;i<50;i++){
    const calibrationBefore=refined?await calibration():null;
    const a=actors[i],sent=now();const response=await finish(q,a);demand(response.status===200,'TB1 finish failed');
    const expectedSeconds=response.data.attempt.time_taken_seconds;
    const event=await stream.wait(data=>data.entries.some(e=>e.user_id===a.id&&e.achieved_points===5&&e.max_points===5&&e.time_taken_seconds===expectedSeconds),Math.max(1,2000-(now()-sent)),sent);
    const notify=notifications.find(t=>t>=sent);const upper=event?event.t-sent:null,lower=event&&notify!==undefined?event.t-notify:null;
    const calibrationAfter=refined?await calibration():null;
    const marker=precommits.find(p=>p.attempt===response.data.attempt.id);
    const clockStable=!refined||Math.max(calibrationBefore.offsetLow,calibrationAfter.offsetLow)<=Math.min(calibrationBefore.offsetHigh,calibrationAfter.offsetHigh);
    const refinedUpper=refined&&marker&&event?event.t-Number(marker.precommit_epoch_ms)+Math.max(calibrationBefore.offsetHigh,calibrationAfter.offsetHigh):null;
    const decisiveUpper=refined?refinedUpper:upper;
    const status=notify===undefined?'INVALID':!clockStable?'INVALID':!event?'FAIL':decisiveUpper!==null&&decisiveUpper<=200?'PASS':lower!==null&&lower>200?'FAIL':'INVALID';
    samples.push({index:i+1,user_id:a.id,expected_seconds:expectedSeconds,leaderboard_size:initial+i+1,t_request:sent,t_notify:notify??null,t_sse:event?.t??null,upper_ms:upper,lower_ms:lower,status,missing:!event,response,sse_payload:event?.data??null,...refined?{refined_upper_ms:refinedUpper,marker:marker??null,calibrationBefore,calibrationAfter,clockStable}: {}});
    await delay(Math.max(0,1000-(now()-sent)));
    if(stream.closed){disconnected=true;break;}
    save('TB-1.json',{run,status:'IN_PROGRESS',series:[...series,{initial,quiz_id:q.id,samples}]});
   }
  }catch(e){if(stream.closed)disconnected=true;else throw e;}finally{await stream.close();await listener.end();}
  const eventCounts=new Map();for(const e of stream.events.slice(1)){const key=JSON.stringify(e.data);eventCounts.set(key,(eventCounts.get(key)??0)+1);}
  series.push({initial,quiz_id:q.id,samples,disconnected,initial_event_excluded:true,update_events:stream.events.length-1,duplicate_events:[...eventCounts.values()].reduce((s,n)=>s+Math.max(0,n-1),0),coalesced_events:stream.events.slice(1).filter((e,i)=>e.data.entries.filter(x=>!stream.events[i].data.entries.some(y=>y.user_id===x.user_id)).length>1).length,raw_events:stream.events,upper:stats(samples.filter(s=>s.upper_ms!==null).map(s=>s.upper_ms)),lower:stats(samples.filter(s=>s.lower_ms!==null).map(s=>s.lower_ms)),status:disconnected||samples.length!==50?'INVALID':samples.some(s=>s.status==='FAIL')?'FAIL':samples.some(s=>s.status==='INVALID')?'INVALID':'PASS'});
 }
 const result={run,method:refined?'precommit observer with bounded clock calibration (+/-1ms safety margin)':'original request/notification bounds',status:series.some(s=>s.status==='FAIL')?'FAIL':series.every(s=>s.status==='PASS')?'PASS':'INVALID',series};save('TB-1.json',result);return result;
}
export async function ca1(session){
 const rounds=[];
 for(let round=1;round<=3;round++){
  const q=await quiz(`CA1-${round}`,[2,3],1800);const actors=[];
  for(let i=0;i<50;i++){const a=await newUser(`capacity-${round}-${i}`);await start(q,a);await answer(q,a,i%2?[0,0]:[0,1]);actors.push({...a,expected:i%2?5:2});}
  const stream=await sse(q,session.cookie);await delay(200);
  const sent=[];
  const responses=await Promise.all(actors.map(async a=>{sent.push(now());try{return {id:a.id,...await finish(q,a)};}catch(e){return {id:a.id,status:0,ms:10000,error:e.name};}}));
  const lastResponse=now();
  const event=await stream.wait(data=>data.entries.length===50,2000);const disconnected=stream.closed;await stream.close();
  const rows=(await db.query('SELECT tk_user,extract(epoch FROM time_taken) AS seconds FROM quizio."Attempt" WHERE tk_quiz=$1',[q.id])).rows;
  const answers=(await db.query('SELECT a.tk_user,aq.tk_question,aq.tk_answer FROM quizio."Attempt" a JOIN quizio."Attempt_Question" aq ON aq.tk_attempt=a.id_attempt WHERE a.tk_quiz=$1',[q.id])).rows;
  const entries=event?.data.entries??[];
  let violations=0;
  if(rows.length!==50||rows.some(r=>r.seconds===null)||new Set(rows.map(r=>r.tk_user)).size!==50)violations++;
  if(entries.length!==50||new Set(entries.map(e=>e.user_id)).size!==50)violations++;
  for(const a of actors){
   const e=entries.find(x=>x.user_id===a.id),d=rows.find(x=>x.tk_user===a.id),stored=answers.filter(x=>x.tk_user===a.id);
   if(!e||e.achieved_points!==a.expected||e.max_points!==5||e.time_taken_seconds!==Math.floor(Number(d?.seconds)))violations++;
   if(stored.length!==2||stored.some(x=>x.tk_answer!==(x.tk_question===q.questions[0].id?q.questions[0].answers[0].id:q.questions[1].answers[a.expected===5?0:1].id)))violations++;
  }
  for(let i=1;i<entries.length;i++){const a=entries[i-1],b=entries[i];if(a.achieved_points<b.achieved_points||(a.achieved_points===b.achieved_points&&a.time_taken_seconds>b.time_taken_seconds))violations++;}
  const distribution=stats(responses.map(r=>r.ms));const successful=responses.filter(r=>r.status===200).length;const spread=Math.max(...sent)-Math.min(...sent);
  const status=disconnected?'INVALID':successful===50&&violations===0&&distribution.p95<=1000&&spread<=1000?'PASS':'FAIL';
  rounds.push({round,quiz_id:q.id,users:50,dispatch_window_ms:spread,successful,data_violations:violations,latency:distribution,final_sse_ms_after_last_response:event?event.t-lastResponse:null,status,responses:responses.map(({id,status,ms,error})=>({id,status,ms,...error?{error}: {}})),entries,database:rows,stored_answers:answers,expected_actors:actors.map(a=>({id:a.id,expected:a.expected}))});
  save('CA-1.json',{run,status:'IN_PROGRESS',rounds});
 }
 const result={run,status:rounds.some(r=>r.status==='FAIL')?'FAIL':rounds.every(r=>r.status==='PASS')?'PASS':'INVALID',rounds};save('CA-1.json',result);return result;
}

export async function tb1refined(session){
 const {readFileSync}=await import('node:fs');
 await db.query(readFileSync(new URL('./observer.sql',import.meta.url),'utf8'));
 try{return await tb1(session,true);}finally{
  await db.query('DROP TRIGGER n8_ismar_precommit_observer ON quizio."Attempt"; DROP FUNCTION quizio.n8_ismar_precommit_observer()');
  save('TB1-observer-cleanup.json',{run,at:new Date().toISOString(),removed:true});
 }
}
