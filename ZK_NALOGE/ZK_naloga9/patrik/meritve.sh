#!/usr/bin/env bash
# Naloga 9 – ponovitev meritev (SonarQube + ckgo) nad Go zaledjem Quizio.
# Zaženi iz korena repozitorija:  bash ZK_NALOGE/ZK_naloga9/patrik/meritve.sh
# Potrebuje samo Docker. SONAR_PASS je geslo uporabnika admin (po prvi prijavi).
set -euo pipefail
D=ZK_NALOGE/ZK_naloga9/patrik
SONAR_PASS=${SONAR_PASS:-N9-Sonar-Quizio-2026}
A=(-s -u "admin:$SONAR_PASS")

# 1) SonarQube Community Build
if ! docker ps --format '{{.Names}}' | grep -q '^n9-sonarqube$'; then
  docker run -d --name n9-sonarqube -p 9000:9000 \
    -e SONAR_ES_BOOTSTRAP_CHECKS_DISABLE=true sonarqube:community
fi
until curl -s localhost:9000/api/system/status | grep -q '"status":"UP"'; do sleep 5; done
curl -s -u admin:admin -X POST \
  "localhost:9000/api/users/change_password?login=admin&previousPassword=admin&password=$SONAR_PASS" || true
TOKEN=$(curl "${A[@]}" -X POST "localhost:9000/api/user_tokens/generate?name=n9-$(date +%s)" |
  python3 -c 'import json,sys;print(json.load(sys.stdin)["token"])')

# 2) Analiza s sonar-scanner
docker run --rm --network host -e SONAR_HOST_URL=http://localhost:9000 -e SONAR_TOKEN="$TOKEN" \
  -v "$PWD":/usr/src sonarsource/sonar-scanner-cli \
  -Dproject.settings=$D/sonar-project.properties > $D/dokazila/sonar-scanner.log 2>&1
sleep 10 # obdelava poročila na strežniku (Compute Engine)

# 3) Izvoz meritev (projekt, paketi, datoteke)
K=quizio-backend-n9
curl "${A[@]}" "localhost:9000/api/measures/component?component=$K&metricKeys=ncloc,lines,files,functions,classes,statements,complexity,cognitive_complexity,duplicated_lines_density,comment_lines_density" > $D/dokazila/sonar-projekt.json
curl "${A[@]}" "localhost:9000/api/measures/component_tree?component=$K&qualifiers=DIR&metricKeys=ncloc,functions,complexity,classes&ps=500" > $D/dokazila/sonar-paketi.json
curl "${A[@]}" "localhost:9000/api/measures/component_tree?component=$K&qualifiers=FIL&metricKeys=ncloc,functions,complexity,cognitive_complexity&ps=500" > $D/dokazila/sonar-datoteke.json

# 4) ckgo – CC po funkcijah ter WMC, CBO, LCOM4 po tipih
docker run --rm -e GOFLAGS=-buildvcs=false -v "$PWD":/src -v n9-gomod:/go/pkg/mod \
  -w /src/$D/ckgo golang:1.26 sh -c \
  'go build -o /tmp/ckgo . && cd /src/backend && /tmp/ckgo -dir /src/backend -prefix github.com/ismarM/quizio -exclude "(internal/db/sqlc/|^docs/|-faulty\.go$|_test\.go$)" ./internal/... ./cmd/...' \
  > $D/dokazila/ckgo.json

# 5) Navzkrižna preverba CC (SonarQube vs. ckgo po datotekah) in razvrstitev
python3 $D/analiza.py $D/dokazila | tee $D/dokazila/analiza.txt
