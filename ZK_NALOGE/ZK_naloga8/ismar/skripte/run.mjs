import {guard,db,chromium,sessions,save,run,root,home,profile,evidence} from './common.mjs';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import {readFileSync,readdirSync,mkdirSync,copyFileSync} from 'node:fs';
import path from 'node:path';
const wanted=process.argv.slice(2);if(!wanted.length)throw Error('Choose metrics: FC-1 FC-2 TB-1 TB-2 CA-1 AU-1 IN-1');
if(wanted.some(m=>!['FC-1','FC-2','TB-1','TB-1-refined','TB-2','CA-1','AU-1','IN-1'].includes(m)))throw Error('Unknown metric');
if(profile==='clean'&&wanted.some(m=>m!=='TB-2'))throw Error('The clean profile is reserved for TB-2');
if(readdirSync(evidence).length)throw Error('Evidence directory is not empty; choose a fresh N8_OUTPUT to preserve all previous results');
mkdirSync(path.join(evidence,'source'));
for(const name of readdirSync(path.join(home,'skripte')).filter(n=>/\.(mjs|js|sql|py)$/.test(n)))copyFileSync(path.join(home,'skripte',name),path.join(evidence,'source',name));
copyFileSync(path.join(root,'next/src/lib/api/request-integrity.ts'),path.join(evidence,'source/request-integrity.ts'));
console.log(`Evidence: ${evidence}`);
let browser,session;
try {
 await guard();
 save('okolje.json',{at:new Date().toISOString(),commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),os:os.version(),kernel:os.release(),playwright:JSON.parse(readFileSync(path.join(root,'testing/functional_testing/node_modules/@playwright/test/package.json'),'utf8')).version,chromium:JSON.parse(readFileSync(path.join(root,'testing/functional_testing/node_modules/playwright-core/browsers.json'),'utf8')).browsers.find(b=>b.name==='chromium-headless-shell').browserVersion,cpu:os.cpus()[0].model,logicalCPUs:os.cpus().length,ramBytes:os.totalmem(),loadAverage:os.loadavg(),freeMemory:os.freemem(),node:process.version,go:execFileSync('go',['version'],{encoding:'utf8'}).trim(),k6:execFileSync('k6',['version'],{encoding:'utf8'}).trim(),docker:execFileSync('docker',['--version'],{encoding:'utf8'}).trim(),postgres:(await db.query('SELECT version()')).rows[0].version,frontend:`Next.js 16.2.6 production build/start; ${profile==='clean'?'http://localhost:3002':'http://localhost:3001'}`,profile,notes:'Other pre-existing Supabase services remain running; no claim of idle host.'});
 for(const metric of wanted){
  console.log(`${new Date().toISOString()} ${metric} starting`);
  try{
   if(['FC-1','TB-1','TB-1-refined','TB-2','CA-1','IN-1'].includes(metric)&&!session){browser=await chromium.launch();session=await sessions(browser);}
   let result;
   if(metric==='FC-1')result=await (await import('./functional.mjs')).fc1(session.user);
   else if(metric==='FC-2')result=await (await import('./functional.mjs')).fc2();
   else if(metric==='AU-1')result=await (await import('./authenticity.mjs')).au1();
   else if(metric==='TB-1')result=await (await import('./performance.mjs')).tb1(session.user);
   else if(metric==='TB-1-refined')result=await (await import('./performance.mjs')).tb1refined(session.user);
   else if(metric==='CA-1')result=await (await import('./performance.mjs')).ca1(session.user);
   else if(metric==='TB-2')result=await (await import('./load.mjs')).tb2(session.user);
   else if(metric==='IN-1')result=await (await import('./integrity.mjs')).in1(session);
   else throw Error('Unknown metric');
   console.log(`${new Date().toISOString()} ${metric}: ${result.status}`);
  }catch(e){const result={run,status:'INVALID',reason:e.message};save(`${metric}-error.json`,result);process.exitCode=2;console.log(`${metric}: INVALID (${e.message})`);}
 }
} finally {if(browser)await browser.close();await db.end();}
