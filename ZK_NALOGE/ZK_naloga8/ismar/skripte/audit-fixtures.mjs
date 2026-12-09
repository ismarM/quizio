// Read-only capture of actual database rows referenced by both original and review evidence.
import {createRequire} from 'node:module';import {readFileSync,writeFileSync} from 'node:fs';import {parseEnv} from 'node:util';import {fileURLToPath} from 'node:url';import path from 'node:path';
const root=fileURLToPath(new URL('../../../../',import.meta.url)),home=path.join(root,'ZK_NALOGE/ZK_naloga8/ismar');
const {Client}=createRequire(path.join(root,'testing/functional_testing/package.json'))('pg');
const env=parseEnv(readFileSync(path.join(root,'backend/.env'),'utf8'));
if(env.DB_NAME!=='quizio_ismar_e2e'||env.DB_HOST!=='localhost'||env.DB_PORT!=='5432')throw Error('Unsafe database');
const qids=new Set();for(const prefix of ['', 'review/original/'])for(const name of ['FC-1','FC-2','TB-1','CA-1']){
 const d=JSON.parse(readFileSync(path.join(home,'dokazila',prefix,name+'.json'),'utf8'));
 for(const row of d.vectors??d.series??d.rounds??[])qids.add(row.quiz_id);
}
const db=new Client({host:'localhost',port:5432,database:env.DB_NAME,user:env.DB_USER,password:env.DB_PASSWORD,ssl:false});await db.connect();
try{
 await db.query('BEGIN READ ONLY');
 if((await db.query('SELECT current_database() name')).rows[0].name!==env.DB_NAME)throw Error('Wrong database');
 const ids=[...qids],data={at:new Date().toISOString(),database:env.DB_NAME,quiz_ids:ids};
 data.quizzes=(await db.query('SELECT * FROM quizio."Quiz" WHERE id_quiz=ANY($1::int[]) ORDER BY id_quiz',[ids])).rows;
 data.questions=(await db.query('SELECT * FROM quizio."Question" WHERE tk_quiz=ANY($1::int[]) ORDER BY id_question',[ids])).rows;
 data.answers=(await db.query('SELECT a.* FROM quizio."Answer" a JOIN quizio."Question" q ON q.id_question=a.tk_question WHERE q.tk_quiz=ANY($1::int[]) ORDER BY a.id_answer',[ids])).rows;
 data.attempts=(await db.query('SELECT id_attempt,start_time,extract(epoch FROM time_taken)::float8 AS time_taken_seconds,tk_quiz,tk_user FROM quizio."Attempt" WHERE tk_quiz=ANY($1::int[]) ORDER BY id_attempt',[ids])).rows;
 data.responses=(await db.query('SELECT aq.* FROM quizio."Attempt_Question" aq JOIN quizio."Attempt" a ON a.id_attempt=aq.tk_attempt WHERE a.tk_quiz=ANY($1::int[]) ORDER BY aq.tk_attempt,aq.tk_question',[ids])).rows;
 data.extra_observer_count=Number((await db.query("SELECT count(*) FROM pg_trigger WHERE tgname='n8_ismar_precommit_observer'")).rows[0].count);
 await db.query('COMMIT');writeFileSync(path.join(home,'dokazila/review/original/fixture-audit.json'),JSON.stringify(data,null,2)+'\n');
 console.log('Read-only fixture audit saved:',data.quizzes.length,'quizzes,',data.attempts.length,'attempts; extra observers:',data.extra_observer_count);
}finally{await db.end();}
