import {createHmac} from 'node:crypto';
import {db,newUser,headers,env,go,save,run,snapshot} from './common.mjs';
export async function au1(){
 const actor=await newUser('hmac');const route='/api/users/me/display-name';const tests=[];
 const cases=['missing-signature','missing-timestamp','nonnumeric-timestamp','nonhex-signature','wrong-secret','changed-body','changed-query','changed-identity','past-12s','future-12s','valid','past-8s','future-8s'];
 for(const [i,name] of cases.entries()){
  let actualRoute=route,body=JSON.stringify({display_name:`HMAC-${run.slice(-16)}-${i}`});const h=headers(actor);h.set('Content-Type','application/json');
  let timestamp=String(Date.now()+(name==='past-12s'?-12000:name==='future-12s'?12000:name==='past-8s'?-8000:name==='future-8s'?8000:0));
  const signature=createHmac('sha256',name==='wrong-secret'?'deliberately-invalid-test-key':env.HMAC_SECRET).update(route+timestamp+h.get('X-User-Id')+h.get('X-User-Email')+h.get('X-User-IsAdmin')+body).digest('hex');
  h.set('X-Timestamp',timestamp);h.set('X-Signature',signature);
  if(name==='missing-signature')h.delete('X-Signature');if(name==='missing-timestamp')h.delete('X-Timestamp');
  if(name==='nonnumeric-timestamp')h.set('X-Timestamp','not-a-number');if(name==='nonhex-signature')h.set('X-Signature','xyz');
  if(name==='changed-body')body=JSON.stringify({display_name:`Changed-${run.slice(-16)}`});if(name==='changed-query')actualRoute+='?tampered=true';
  if(name==='changed-identity')h.set('X-User-IsAdmin','true');
  const before=await snapshot();const response=await fetch(go+actualRoute,{method:'PATCH',headers:h,body,signal:AbortSignal.timeout(10000)});const responseBody=await response.json();const after=await snapshot();
  const negative=i<10;const state=(await db.query('SELECT displayname FROM quizio."User" WHERE id_user=$1',[actor.id])).rows[0];
  tests.push({name,negative,http_status:response.status,response_body:responseBody,request_body:JSON.parse(body),unchanged:before===after,before_hash:before,after_hash:after,pass:negative?response.status===401&&before===after:response.status>=200&&response.status<300&&state.displayname===JSON.parse(body).display_name});
 }
 const controlsOK=tests.filter(x=>!x.negative).every(x=>x.pass);
 const result={run,source:'real non-loopback local interface; no forwarding headers',target:go,negativePassed:tests.filter(x=>x.negative&&x.pass).length,negativeTotal:10,positivePassed:tests.filter(x=>!x.negative&&x.pass).length,status:!controlsOK?'INVALID':tests.every(x=>x.pass)?'PASS':'FAIL',tests};save('AU-1.json',result);return result;
}
