// Starts only one explicitly allowlisted measurement service with validated private configuration.
import {readFileSync,existsSync} from 'node:fs';import {parseEnv} from 'node:util';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';import path from 'node:path';import {createRequire} from 'node:module';
const root=fileURLToPath(new URL('../../../../',import.meta.url));const [profile,target]=process.argv.slice(2);
if(!['original','clean'].includes(profile)||!['go','next'].includes(target))throw Error('Usage: serve.mjs original|clean go|next');
const b=parseEnv(readFileSync(path.join(root,'backend/.env'),'utf8')),f=parseEnv(readFileSync(path.join(root,'next/.env.local'),'utf8'));
if(b.DB_HOST!=='localhost'||b.DB_PORT!=='5432'||b.DB_NAME!=='quizio_ismar_e2e'||b.SERVER_PORT!=='18081'||f.GO_BACKEND_URL!=='http://localhost:18081'||!b.HMAC_SECRET||b.HMAC_SECRET!==f.HMAC_SECRET||f.FIREBASE_PROJECT_ID!=='quizio-4d0c9'||f.NEXT_PUBLIC_FIREBASE_PROJECT_ID!=='quizio-4d0c9')throw Error('Unsafe or mismatched private base configuration');
const database=profile==='clean'?'quizio_ismar_n8_clean':'quizio_ismar_e2e',goPort=profile==='clean'?'18082':'18081',port=profile==='clean'?'3002':'3001';
let child;
if(target==='go'){
 const {Client}=createRequire(path.join(root,'testing/functional_testing/package.json'))('pg');const db=new Client({host:'localhost',port:5432,database,user:b.DB_USER,password:b.DB_PASSWORD,ssl:false});await db.connect();
 try{const actual=(await db.query('SELECT current_database() name')).rows[0].name,m=(await db.query('SELECT * FROM schema_migrations')).rows[0];if(actual!==database||String(m.version)!=='4'||m.dirty)throw Error('Database/migration guard failed');}finally{await db.end();}
 child=spawn('go',['run','./cmd/server'],{cwd:path.join(root,'backend'),env:{...process.env,...b,DB_NAME:database,SERVER_PORT:goPort,TZ:'UTC'},stdio:'inherit'});
}else{
 if(!existsSync(path.join(root,'next/.next/BUILD_ID')))throw Error('Run the production build first');
 child=spawn('npm',['run','start','--','--port',port],{cwd:path.join(root,'next'),env:{...process.env,...f,GO_BACKEND_URL:`http://localhost:${goPort}`,NODE_ENV:'production'},stdio:'inherit'});
}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));child.on('close',code=>process.exitCode=code??0);
