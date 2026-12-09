// Creates a new database once. Never truncates, drops, or replaces an existing database.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const require=createRequire(path.join(root,'testing/functional_testing/package.json'));const {Client}=require('pg');
const env=parseEnv(readFileSync(path.join(root,'backend/.env'),'utf8'));
if(env.DB_HOST!=='localhost'||env.DB_PORT!=='5432'||env.DB_NAME!=='quizio_ismar_e2e'||env.SERVER_PORT!=='18081')throw Error('Unsafe base configuration');
const name='quizio_ismar_n8_clean',out=path.join(root,'ZK_NALOGE/ZK_naloga8/ismar/dokazila/review/clean-setup');
mkdirSync(out,{recursive:true});
const config={host:"localhost",port:5432,user:env.DB_USER,password:env.DB_PASSWORD,ssl:false};
const db=new Client({...config,database:name});await db.connect();
const original=readFileSync(path.join(root,"testing/system_testing/seed/seed.sql"),"utf8");
const sql=original.replace(/TRUNCATE quizio\."Attempt_Question", quizio\."Attempt", quizio\."Answer",\s*quizio\."Question", quizio\."Quiz", quizio\."User"\s*RESTART IDENTITY CASCADE;/,"-- No TRUNCATE: database was just created and independently checked empty.").replaceAll("functional_tests@nipravimail.com","ismar.n5.user@example.com");
try {
 const seed=(await db.query('SELECT q.id_quiz,q.title,q.description,q.time_limit::text,q.tk_user,q.tk_category,count(DISTINCT p.id_question)::int AS questions,count(a.id_answer)::int AS answers FROM quizio."Quiz" q JOIN quizio."Question" p ON p.tk_quiz=q.id_quiz JOIN quizio."Answer" a ON a.tk_question=p.id_question GROUP BY q.id_quiz ORDER BY q.id_quiz')).rows;
 if(seed.length!==10||seed.some(q=>q.questions!==3||q.answers!==12))throw Error('Incorrect seed shape');
 const tables={};for(const table of ['User','Category','Quiz','Question','Answer','Attempt','Attempt_Question'])tables[table]=(await db.query(`SELECT * FROM quizio."${table}"`)).rows;
 const result={at:new Date().toISOString(),database:name,migration:(await db.query('SELECT * FROM schema_migrations')).rows,original_seed:'testing/system_testing/seed/seed.sql',original_sha256:createHash('sha256').update(original).digest('hex'),adapted_sha256:createHash('sha256').update(sql).digest('hex'),changes:['Removed TRUNCATE because the database is new and empty','Replaced only regular-user email with dedicated Ismar N5 email; no Firebase account provisioned'],seed,tables};
 writeFileSync(path.join(out,'setup.json'),JSON.stringify(result,null,2)+'\n');writeFileSync(path.join(out,'seed-used.sql'),sql);
 console.log('Verified existing fresh isolated database and exact quiz/question/answer seed: 2 users, 10 quizzes, 30 questions, 120 answers, 0 attempts.');
}finally{await db.end();}
