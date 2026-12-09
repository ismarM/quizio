"""Independent Python audit. Does not import JS helpers or application scoring code."""
import gzip,hashlib,json,math,subprocess,re
from datetime import datetime,timedelta
from pathlib import Path
H=Path(__file__).resolve().parents[1];ROOT=H.parents[2];D=H/'dokazila';R=D/'review/original';C=D/'review/clean'
def read(p):return json.loads(Path(p).read_text())
def quantile(a,p,linear=False):
 a=sorted(a)
 if not a:return None
 if not linear:return a[math.ceil(len(a)*p)-1]
 t=(len(a)-1)*p;return a[math.floor(t)]+(a[math.ceil(t)]-a[math.floor(t)])*(t-math.floor(t))
def close(a,b,t=1e-6):return a is not None and b is not None and abs(a-b)<=t
def overall(a):return 'FAIL' if 'FAIL' in a else 'INVALID' if 'INVALID' in a else 'PASS'
checks=[]
def check(ok,label):
 if not ok:raise AssertionError(label)
 checks.append(label)
archive=read(H/'arhiv_pred_revizijo/ARHIV.json');spec=(ROOT/'ZK_NALOGE/ZK_naloga7/ismar/POROCILO.md').read_bytes()
check(hashlib.sha256(spec).hexdigest()==archive['spec_sha256'],'Naloga 7 unchanged')
text=spec.decode();section=text.split('### TB-2 –')[1].split('### CA-1')[0];line=next(x for x in section.splitlines() if '**Primarni kriterij:**' in x)
check('v stabilni fazi' in line and '500 ms' in line,'Actual TB-2 primary criterion is stable-phase p95 <= 500 ms')
fixtures=read(R/'fixture-audit.json');qs={q['id_question']:q for q in fixtures['questions']};ans={a['id_answer']:a for a in fixtures['answers']};attempts={a['id_attempt']:a for a in fixtures['attempts']}
check(len(fixtures['quizzes'])==len(fixtures['quiz_ids']),'Historical and new referenced quizzes still exist')
check(fixtures['extra_observer_count']==0,'No extra measurement trigger remains')
http=[json.loads(l) for l in (R/'http.jsonl').read_text().splitlines()]
# Expected constants calculated in advance, not from either implementation.
expected={'no-answers':(0,5),'all-correct':(5,5),'all-wrong':(0,5),'mixed-2-of-5':(2,5),'different-values':(11,15),'binary-fractions':(2,2),'decimal-fractions':(.6,.6),'single-question':(7,7),'equal-points-time-order':(2,5),'different-points-order':(2,5),'foreign-question-answer':(0,5)}
def scoring(records,extended=False):
 check(len(records['vectors'])==11,'FC-1: eleven vectors')
 for v in records['vectors']:
  score,maxscore=expected[v['name']];tol=1e-9 if v['name']=='decimal-fractions' else 0
  rendered=list(map(float,v['rendered'].split('/')))
  check(close(v['go']['achieved_points'],score,tol) and close(v['go']['max_points'],maxscore,tol) and close(rendered[0],score,tol) and close(rendered[1],maxscore,tol),'FC-1: independent constants '+v['name'])
  if extended:
   entries=v['entries'];check(len(entries)==(2 if v.get('ranking') else 1),'FC-1: entry count '+v['name'])
   check(entries==sorted(entries,key=lambda e:(-e['achieved_points'],e['time_taken_seconds'])),'FC-1: leaderboard order '+v['name'])
   for e in entries:
    a=next(a for a in attempts.values() if a['tk_quiz']==v['quiz_id'] and a['tk_user']==e['user_id']);actual=0
    for response in fixtures['responses']:
     if response['tk_attempt']!=a['id_attempt']:continue
     option=ans[response['tk_answer']];question=qs[response['tk_question']]
     if option['tk_question']==question['id_question'] and option['is_correct']:actual+=question['value']
    check(close(actual,e['achieved_points'],tol),'FC-1: independent score from actual DB '+v['name'])
    check(e['time_taken_seconds']==math.floor(a['time_taken_seconds']),'FC-1: time field from actual DB')
  check(v['status']=='PASS','FC-1: recorded decision agrees')
scoring(read(D/'FC-1.json'));fc=read(R/'FC-1.json');scoring(fc,True)
def timing(data):
 check(len(data['rounds'])==3,'FC-2: three repeats')
 for r in data['rounds']:
  s={s['id']:s for s in r['scenarios']};check(set(s)=={'S1','S2','S3','S4','S5'},'FC-2: five distinct scenarios')
  check(s['S1']['status']==200 and len(s['S1']['stored'])==1 and 24<=s['S1']['elapsed_before']<30,'FC-2: before expiry accepted and stored')
  check(s['S2']['status']==409 and s['S2']['error']=='attempt_expired' and s['S2']['before']==s['S2']['after'],'FC-2: late answer rejected without changed answer')
  check(s['S3']['status']==200 and s['S3']['db_seconds']==s['S3']['api_seconds']==30,'FC-2: abandoned attempt clamps to limit')
  x=s['S4'];check(x['status']==200 and x['e_before']<=x['seconds']<=x['e_after'] and x['api_seconds']==math.floor(x['seconds']),'FC-2: server clock interval and integer truncation')
  check(s['S5']['status']==409 and s['S5']['error']=='attempt_exists','FC-2: duplicate start rejected')
  check(all(s['pass'] for s in s.values()),'FC-2: decisions agree')
timing(read(D/'FC-2.json'));fc2=read(R/'FC-2.json');timing(fc2)
# State preimages allow a separate SHA calculation and full row comparison.
def state(h):
 raw=gzip.decompress((R/'states'/f'{h}.json.gz').read_bytes());check(hashlib.sha256(raw).hexdigest()==h,'Security: SHA-256 recomputed from actual state bytes');return json.loads(raw)
au=read(R/'AU-1.json');check(len(au['tests'])==13,'AU-1: 10 negative and 3 controls')
for t in au['tests']:
 before,after=state(t['before_hash']),state(t['after_hash'])
 if t['negative']:check(t['http_status']==401 and before==after,'AU-1: negative code and actual unchanged state '+t['name'])
 else:
  row=next(x for x in after['User'] if x['id_user']==t['response_body']['user']['id'])
  check(200<=t['http_status']<300 and row['displayname']==t['request_body']['display_name'],'AU-1: positive control actual state '+t['name'])
  check(all(before[k]==after[k] for k in before if k!='User'),'AU-1: other tables unchanged by positive control')
 check(t['pass'],'AU-1: recorded decision agrees')
integ=read(R/'IN-1.json');ops={'create-quiz','update-quiz','delete-quiz','publish','archive','create-question','update-question','delete-question','update-role'}
expected_pairs={(o,k) for o in ops for k in ['K1','K2','K3','K4']}|{('bff-role','K1'),('bff-role','K2')}
check({(t['operation'],t['combination']) for t in integ['negatives']}==expected_pairs and len(integ['negatives'])==38,'IN-1: exact 38 combinations')
for t in integ['negatives']:
 check(t['status']==(401 if t['combination'] in ['K1','K4'] else 403) and state(t['before_hash'])==state(t['after_hash']),'IN-1: independent code and state '+t['operation']+'/'+t['combination'])
check(len(integ['controls'])==19 and {(t['operation'],t['interface']) for t in integ['controls']}=={(o,i) for o in ops for i in ['BFF','Go']}|{('bff-role','BFF')},'IN-1: exact 19 administrator controls')
check(all(200<=t['status']<300 for t in integ['controls']),'IN-1: all positive controls successful')
ca=read(R/'CA-1.json');oldca=read(D/'CA-1.json')
for dataset in [oldca,ca]:
 check(len(dataset['rounds'])==3,'CA-1: three repeats')
 for r in dataset['rounds']:
  ms=[x['ms'] for x in r['responses']];check(len(ms)==50 and all(x['status']==200 for x in r['responses']),'CA-1: 50 actual successful response records')
  check(close(quantile(ms,.95),r['latency']['p95']) and quantile(ms,.95)<=1000,'CA-1: nearest-rank p95 independently recalculated')
  check(r['dispatch_window_ms']<=1000 and r['data_violations']==0,'CA-1: dispatch and reported consistency')
  check(len(r['entries'])==len(r['database'])==len({x['user_id'] for x in r['entries']})==50,'CA-1: row cardinality and uniqueness')
  check(r['entries']==sorted(r['entries'],key=lambda x:(-x['achieved_points'],x['time_taken_seconds'])),'CA-1: leaderboard sorted by score and time')
  for e in r['entries']:
   check(e['max_points']==5 and e['time_taken_seconds']==math.floor(float(next(d for d in r['database'] if d['tk_user']==e['user_id'])['seconds'])),'CA-1: DB/SSE max points and seconds')
  if 'expected_actors' in r:
   expectedactors={x['id']:x['expected'] for x in r['expected_actors']};check(list(expectedactors.values()).count(2)==25 and list(expectedactors.values()).count(5)==25,'CA-1: independent planned score distribution')
   for e in r['entries']:
    actual=0;rows=[x for x in r['stored_answers'] if x['tk_user']==e['user_id']];check(len(rows)==2,'CA-1: stored answer count')
    for row in rows:
     a=ans[row['tk_answer']];q=qs[row['tk_question']]
     if a['is_correct'] and a['tk_question']==q['id_question']:actual+=q['value']
    check(actual==e['achieved_points']==expectedactors[e['user_id']],'CA-1: score recomputed from actual answer rows')
   records=[x for x in http if x['route']==f"/api/quizzes/{r['quiz_id']}/attempts/finish"]
   check(len(records)==50 and max(x['t'] for x in records)-min(x['t'] for x in records)<=1000,'CA-1: client dispatch independently checked from HTTP log')
   check(all(close(x['response']['ms'],next(z for z in r['responses'] if z['id']==x['actor'])['ms']) for x in records),'CA-1: individual timings agree with HTTP trace')
   check(r['final_sse_ms_after_last_response']<=2000,'CA-1: final SSE within deadline')
# First method decision is determined before consulting the refined run.
original=read(R/'TB-1.json');check([s['initial'] for s in original['series']]==[10,50,100],'TB-1 original: three planned sizes')
for s in original['series']:
 check(len(s['samples'])==50 and not s['disconnected'],'TB-1 original: full connected series')
 for field in ['upper','lower']:
  points=[x[field+'_ms'] for x in s['samples']]
  check(close(quantile(points,.5),s[field]['median']) and close(quantile(points,.95),s[field]['p95']) and close(max(points),s[field]['max']), 'TB-1 original: supplementary statistics from all raw points')
 events=s['raw_events'];check(len(events)==51 and len(events[0]['data']['entries'])==s['initial'],'TB-1 original: raw event count and initial state')
 for before,after in zip(events,events[1:]):
  oldids={e['user_id'] for e in before['data']['entries']};newids={e['user_id'] for e in after['data']['entries']};check(oldids<newids and len(newids-oldids)==1,'TB-1 original: no missing, duplicated or coalesced state')
 classifications=[]
 for x in s['samples']:
  check(x['response']['status']==200,'TB-1 original: actual successful finish')
  check(close(x['t_sse']-x['t_request'],x['upper_ms']) and close(x['t_sse']-x['t_notify'],x['lower_ms']),'TB-1 original: bounds from raw timestamps')
  row=next(e for e in x['sse_payload']['entries'] if e['user_id']==x['user_id']);check(row['achieved_points']==row['max_points']==5 and row['time_taken_seconds']==x['expected_seconds'],'TB-1 original: actual matching SSE row')
  decision='PASS' if x['upper_ms']<=200 else 'FAIL' if x['lower_ms']>200 else 'INVALID';classifications.append(decision);check(x['status']==decision,'TB-1 original: strict decision agrees')
 check(s['status']==overall(classifications),'TB-1 original: series decision')
check(original['status']==overall([s['status'] for s in original['series']]),'TB-1 original: metric decision')
refined=read(D/'TB-1.json')
for s in refined['series']:
 check(len(s['samples'])==50 and not s['disconnected'],'TB-1 refined: full connected series')
 for x in s['samples']:
  a,b=x['calibrationBefore'],x['calibrationAfter'];upper=x['t_sse']-x['marker']['precommit_epoch_ms']+max(a['offsetHigh'],b['offsetHigh'])
  check(close(upper,x['refined_upper_ms'],.001) and upper<=200 and max(a['offsetLow'],b['offsetLow'])<=min(a['offsetHigh'],b['offsetHigh']),'TB-1 refined: conservative bound and clock intervals')
  row=attempts[x['marker']['attempt']];check(row['tk_user']==x['user_id'] and row['tk_quiz']==s['quiz_id'] and math.floor(row['time_taken_seconds'])==x['expected_seconds'],'TB-1 refined: marker identity independently verified from retained DB')
 check(s['status']=='PASS','TB-1 refined: decision agrees')
tbsource='review/original/TB-1.json' if original['status']!='INVALID' else 'TB-1.json';tb=original if original['status']!='INVALID' else refined
# Recompute both latency definitions from every actual k6 point, including failures.
def audit_load(folder,label):
 data=read(folder/'TB-2.json');check(len(data['rounds'])==3,label+': three consecutive runs')
 for r in data['rounds']:
  stable=[];full=[];vu=[];elapsed=[];errors=[];started=finished=dropped=nativefailed=0
  with gzip.open(folder/f"TB2-{r['round']}-samples.json.gz",'rt') as f:
   for line in f:
    x=json.loads(line)
    if x.get('type')!='Point':continue
    y=x['data'];tags=y.get('tags',{});m=x['metric']
    if m=='http_req_duration' and tags.get('workload')=='yes':
     full.append(y['value'])
     if tags.get('phase')=='stable':stable.append(y['value'])
    if m=='active_vus' and tags.get('phase')=='stable':vu.append(y['value'])
    if m=='elapsed_ms' and tags.get('phase')=='stable':elapsed.append(y['value'])
    if m=='request_errors' and tags.get('workload')=='yes':errors.append(y['value'])
    if m=='iterations_started':started+=y['value']
    if m=='iterations_finished':finished+=y['value']
    if m=='dropped_iterations':dropped+=y['value']
    if m=='http_req_failed' and tags.get('workload')=='yes':nativefailed+=y['value']
  p95,all95=quantile(stable,.95,True),quantile(full,.95,True)
  check(close(p95,r['stable_p95_ms']) and close(all95,r['full_run_p95_ms']),label+': both p95 from raw samples')
  check(len(full)==len(errors)==r['requests'] and sum(errors)==r['request_errors'] and close(sum(errors)/len(errors),r['error_rate']),label+': all requests and error rate')
  check(nativefailed<=sum(errors),label+': native HTTP failures not excluded from custom errors')
  r['audited_http_failure_count']=nativefailed
  check(started==r['started'] and finished==r['finished'] and started-finished==r['interrupted'] and dropped==r['dropped'],label+': iteration counts independently checked')
  valid=bool(vu) and min(vu)==max(vu)==50 and min(elapsed)<=31000 and max(elapsed)>=149000
  primary='INVALID' if not valid else 'PASS' if p95<=500 and sum(errors)/len(errors)<.01 and started==finished and dropped==0 else 'FAIL'
  alternate='INVALID' if not valid else 'PASS' if all95<=500 and sum(errors)/len(errors)<.01 and started==finished and dropped==0 else 'FAIL'
  check(valid==r['load_valid'] and primary==r['status'],label+': validity and original primary decision')
  r['audited_full_run_decision']=alternate;r['audited_stable_samples']=len(stable)
 check(data['status']==overall([r['status'] for r in data['rounds']]),label+': aggregate decision')
 return data
oldload=audit_load(D,'TB-2 historical dataset');load=audit_load(C,'TB-2 fresh seed')
setup=read(D/'review/clean-setup/setup.json');tables=setup['tables'];check(hashlib.sha256((ROOT/setup['original_seed']).read_bytes()).hexdigest()==setup['original_sha256'],'Original Patrik seed hash unchanged');check({k:len(tables[k]) for k in ['User','Quiz','Question','Answer','Attempt','Attempt_Question']}=={'User':2,'Quiz':10,'Question':30,'Answer':120,'Attempt':0,'Attempt_Question':0},'Clean database cardinalities exactly match seed')
for i,q in enumerate(sorted(tables['Quiz'],key=lambda q:q['title']),1):
 check(q['title']==f'LT Quiz {i:02}' and (q['time_limit']=='00:10:00' or q['time_limit']=={'minutes':10}) and not q['is_archived'],'Clean seed quiz data')
 owner=next(u for u in tables['User'] if u['id_user']==q['tk_user']);category=next(c for c in tables['Category'] if c['id_category']==q['tk_category']);check(owner['email']=='system_tests_owner@nipravimail.com' and owner['is_admin'] and category['name']=='General' and q['description']==f'Seeded quiz {i} for load tests','Clean seed owner, category and description');check(datetime.fromisoformat(q['created_at'].replace('Z','+00:00'))-datetime.fromisoformat(q['publish_date'].replace('Z','+00:00'))==timedelta(days=1),'Clean seed publication date');
 questions=sorted([p for p in tables['Question'] if p['tk_quiz']==q['id_quiz']],key=lambda p:p['id_question']);check([p['value'] for p in questions]==[1,2,3],'Clean seed question values')
 for number,p in enumerate(questions,1):
  check(p['title']==f'LT quiz {i} question {number}','Clean seed exact question title')
  options=sorted([a for a in tables['Answer'] if a['tk_question']==p['id_question']],key=lambda a:a['id_answer']);check([(a['title'],a['is_correct']) for a in options]==[('A',False),('B',True),('C',False),('D',False)],'Clean seed answer content')
post=read(C/'dataset-after.json');check(post['tables']==tables,'Clean seed unchanged by three load runs')
appdiff=subprocess.check_output(['git','diff','--name-only','--','next','backend','testing','ZK_NALOGE/ZK_naloga7'],cwd=ROOT,text=True).strip();check(not appdiff,'Application and Naloga 7 unchanged in git')
metrics={'FC-1':{'status':'PASS','source':'review/original/FC-1.json'},'FC-2':{'status':'PASS','source':'review/original/FC-2.json'},'TB-1':{'status':tb['status'],'source':tbsource},'TB-2':{'status':load['status'],'source':'review/clean/TB-2.json'},'CA-1':{'status':'PASS','source':'review/original/CA-1.json'},'AU-1':{'status':'PASS','source':'review/original/AU-1.json'},'IN-1':{'status':'PASS','source':'review/original/IN-1.json'}}
result={'specification_sha256':archive['spec_sha256'],'TB2_specification_quote':line,'metrics':metrics,'characteristics':{n:overall([metrics[k]['status'] for k in ks]) for n,ks in {'Funkcionalna ustreznost':['FC-1','FC-2'],'Učinkovitost delovanja':['TB-1','TB-2','CA-1'],'Varnost':['AU-1','IN-1']}.items()},'overall':overall([m['status'] for m in metrics.values()]),'checks_count':len(checks),'checks':checks,'original_tb1_status':original['status'],'original_tb1_undecided':[{'initial':s['initial'],**x} for s in original['series'] for x in s['samples'] if x['status']!='PASS'],'load_old':oldload,'load_clean':load,'limitations':['Same AI assistant, separate Python algorithm; no independent human or external lab','Recorded client observations, not packet captures','AU-1/IN-1 signatures and cookies intentionally absent; secret-dependent signing cannot be independently replayed without private setup','Precise TB-1 upper bound assumes stable DB/host clock mapping and adds an observer cost','50 VU evidence is per-request sampling plus configured scenario, not continuous hardware telemetry']}
(D/'review/verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print('Independent audit passed:',len(checks),'checks; overall',result['overall'])
