import {db,user,admin,newUser,quiz,api,base,save,run,snapshot} from './common.mjs';
const operations=['create-quiz','update-quiz','delete-quiz','publish','archive','create-question','update-question','delete-question','update-role','bff-role'];
async function fixture(operation,label){
 if(operation==='update-role') {const a=await newUser(`role-${label}`);return {method:'PATCH',route:`/api/users/${a.id}/role`,payload:{is_admin:true}};}
 if(operation==='bff-role')return {method:'PATCH',route:'/api/admin/users/role',payload:{isAdmin:true,email:admin.email},special:true};
 const q=await quiz(`IN1-${operation}-${label}`,[2,3],300,false);
 const question={title:'Updated question',value:4,answers:[{title:'Yes',is_correct:true},{title:'No',is_correct:false}]};
 if(operation==='create-quiz')return {method:'POST',route:'/api/quizzes',payload:{...q.payload,title:q.title+'-created'}};
 if(operation==='update-quiz')return {method:'PUT',route:`/api/quizzes/${q.id}`,payload:{title:q.title+'-updated',time_limit_seconds:300}};
 if(operation==='delete-quiz')return {method:'DELETE',route:`/api/quizzes/${q.id}`};
 if(operation==='publish')return {method:'PATCH',route:`/api/quizzes/${q.id}/publish`,payload:{}};
 if(operation==='archive')return {method:'PATCH',route:`/api/quizzes/${q.id}/archive`,payload:{is_archived:true}};
 if(operation==='create-question')return {method:'POST',route:`/api/quizzes/${q.id}/questions`,payload:question};
 if(operation==='update-question')return {method:'PUT',route:`/api/questions/${q.questions[0].id}`,payload:question};
 if(operation==='delete-question')return {method:'DELETE',route:`/api/questions/${q.questions[0].id}`};
}
async function bff(f,cookie){
 const route=f.special?f.route:f.route.replace('/api/','/api/proxy/');
 const r=await fetch(base+route,{method:f.method,headers:{...(cookie?{Cookie:`session=${cookie}`}:{ }),...(f.payload?{'Content-Type':'application/json'}:{})},body:f.payload?JSON.stringify(f.payload):undefined,redirect:'manual',signal:AbortSignal.timeout(15000)});
 let data;try{data=await r.json();}catch{}return {status:r.status,error:data?.error,data};
}
export async function in1(sessions){
 const negatives=[],controls=[];
 for(const operation of operations){
  const f=await fixture(operation,'negative');
  for(const combination of f.special?['K1','K2']:['K1','K2','K3','K4']){
   const before=await snapshot();let r;
   if(combination==='K1')r=await bff(f);
   else if(combination==='K2')r=await bff(f,sessions.user.cookie);
   else r=await api(combination==='K3'?user:null,f.method,f.route,f.payload);
   const after=await snapshot(),expected=combination==='K1'||combination==='K4'?401:403;
   negatives.push({operation,combination,method:f.method,route:f.route,expected,status:r.status,response:r.data??null,unchanged:before===after,before_hash:before,after_hash:after,pass:r.status===expected&&before===after});
  }
  for(const iface of f.special?['BFF']:['BFF','Go']){
   const positive=await fixture(operation,`positive-${iface}`);
   const r=iface==='BFF'?await bff(positive,sessions.admin.cookie):await api(admin,positive.method,positive.route,positive.payload);
   controls.push({operation,interface:iface,status:r.status,response:r.data??null,error:r.error??r.data?.error,pass:r.status>=200&&r.status<300});
  }
  save('IN-1.json',{run,status:'IN_PROGRESS',negatives,controls});
 }
 const failures=negatives.some(x=>!x.pass),valid=controls.every(x=>x.pass);
 const result={run,status:failures?'FAIL':valid?'PASS':'INVALID',negativePassed:negatives.filter(x=>x.pass).length,negativeTotal:negatives.length,positivePassed:controls.filter(x=>x.pass).length,positiveTotal:controls.length,reason:valid?null:'Some positive administrator controls failed; negative-case success alone cannot establish PASS.',negatives,controls};save('IN-1.json',result);return result;
}
