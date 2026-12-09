#!/bin/sh
# E3 – vzorčna potrditev: sproži 5xx v Go (ustavljen PostgreSQL) in v BFF (ustavljen Go) ter prebere dnevnike.
# Zagon iz korena repozitorija (Git Bash), sklad docker compose -p quizio-n8p mora teči.
P="docker compose -p quizio-n8p"
OUT=ZK_NALOGE/ZK_naloga8/patrik/dokazila/E3-vzorec.txt
COOKIE=$(node -e "const s=require('./testing/functional_testing/.auth/user.json');console.log(s.cookies.find(c=>c.name==='session').value)")
{
echo "== 1) Go: ustavljen postgres, podpisan GET /api/quizzes/1"
$P stop postgres >/dev/null 2>&1
SINCE=$(date -u +%Y-%m-%dT%H:%M:%SZ)
node -e "
const {createHmac}=require('crypto');const fs=require('fs');const {parseEnv}=require('util');
const s=parseEnv(fs.readFileSync('backend/.env','utf8')).HMAC_SECRET.trim();
const p='/api/quizzes/1',ts=String(Date.now()),id='1',em='functional_tests@nipravimail.com',ad='true';
const sig=createHmac('sha256',s).update(p+ts+id+em+ad).digest('hex');
require('https').get('https://localhost:8080'+p,{rejectUnauthorized:false,headers:{'X-User-Id':id,'X-User-Email':em,'X-User-IsAdmin':ad,'X-Timestamp':ts,'X-Signature':sig}},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>console.log('HTTP',r.statusCode,'X-Request-Id:',r.headers['x-request-id']||'(ni)',d))});"
sleep 2
echo "-- docker compose logs backend od $SINCE:"
$P logs backend --since "$SINCE" --no-log-prefix 2>&1 || true
echo "-- (konec dnevnika)"
$P start postgres >/dev/null 2>&1
echo "== 2) BFF: ustavljen backend, GET /api/proxy/categories s sejo"
$P stop backend >/dev/null 2>&1
SINCE=$(date -u +%Y-%m-%dT%H:%M:%SZ)
curl -s -w "\nHTTP %{http_code}\n" -H "Cookie: session=$COOKIE" http://localhost:3000/api/proxy/categories
sleep 2
echo "-- docker compose logs next od $SINCE:"
$P logs next --since "$SINCE" --no-log-prefix 2>&1 || true
echo "-- (konec dnevnika)"
$P start backend >/dev/null 2>&1
} > $OUT 2>&1
cat $OUT
