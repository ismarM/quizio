// Adapted copy of Ismar's Naloga 4 k6 script. Executed only by load.mjs after live isolation checks.
import http from 'k6/http';
import exec from 'k6/execution';
import {sleep} from 'k6';
import {Rate,Counter,Gauge,Trend} from 'k6/metrics';
const BASE=__ENV.BASE_URL;
if(!((BASE==='http://localhost:3001'&&__ENV.ISOLATED_DATABASE==='quizio_ismar_e2e')||(BASE==='http://localhost:3002'&&__ENV.ISOLATED_DATABASE==='quizio_ismar_n8_clean'))||!__ENV.QUIZIO_SESSION)throw Error('Use load.mjs with the verified isolated local environment.');
const titles=JSON.parse(__ENV.EXPECTED_QUIZZES||'[]');if(titles.length!==10)throw Error('Ten expected quizzes required.');
const errors=new Rate('request_errors'),started=new Counter('iterations_started'),finished=new Counter('iterations_finished'),active=new Trend('active_vus'),time=new Gauge('elapsed_ms');
export const options={scenarios:{quizzes:{executor:'ramping-vus',startVUs:0,stages:[{duration:'30s',target:50},{duration:'120s',target:50},{duration:'15s',target:0}],gracefulRampDown:'15s',gracefulStop:'15s'}},
 thresholds:{'http_req_duration{phase:stable}':['p(95)<=500'],'request_errors{workload:yes}':['rate<0.01'],'active_vus{phase:stable}':['min>=50','max<=50'],'http_reqs{phase:stable}':['count>0']},summaryTrendStats:['avg','min','med','max','p(95)'],systemTags:['status','method','name','scenario','expected_response','error_code']};
http.setResponseCallback(http.expectedStatuses(200));
function request(phase){return http.get(BASE+'/quizzes',{cookies:{session:__ENV.QUIZIO_SESSION},redirects:0,timeout:'10s',tags:{name:'GET /quizzes',phase,workload:phase==='preparation'?'no':'yes'}});}
function valid(r){return r.status===200&&titles.every(title=>r.body.includes(title));}
export function setup(){const r=request('preparation');if(!valid(r))exec.test.abort(`Preparation invalid (HTTP ${r.status}; expected quiz titles absent or invalid session)`);}
export default function(){
 const elapsed=Date.now()-exec.scenario.startTime,phase=elapsed<30000?'ramp':elapsed<150000?'stable':'down';
 started.add(1);active.add(exec.instance.vusActive,{phase});time.add(elapsed,{phase});
 const r=request(phase);errors.add(!valid(r),{workload:'yes',phase});sleep(1);finished.add(1);
}
export function handleSummary(data){return {[__ENV.SUMMARY_PATH]:JSON.stringify(data,null,2)};}
