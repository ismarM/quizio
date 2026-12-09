#!/bin/sh
# Statične meritve in testi Go (E1, E2, E5, B3, B4). Zagon iz korena repozitorija:
#   docker run --rm -v "$PWD":/src -w /src/backend golang:1.26 sh /src/ZK_NALOGE/ZK_naloga8/patrik/meritve-go.sh
OUT=/src/ZK_NALOGE/ZK_naloga8/patrik/dokazila
export GOFLAGS=-buildvcs=false
go version > $OUT/go-okolje.txt
go install honnef.co/go/tools/cmd/staticcheck@latest
go install golang.org/x/vuln/cmd/govulncheck@latest
echo "== E1 uvozi httpapi" > $OUT/E1-go-list.txt
go list -f '{{.ImportPath}} {{.Imports}}' ./internal/httpapi/... >> $OUT/E1-go-list.txt 2>&1
{ echo "== go vet"; go vet ./... 2>&1; echo "exit=$?"; echo "== staticcheck"; staticcheck ./... 2>&1; echo "exit=$?"; } > $OUT/E2-go.txt
{ govulncheck ./... 2>&1; echo "exit=$?"; } > $OUT/B4-govulncheck.txt
{ go test ./private/tests/... -skip Faulty -count=1 -v -coverpkg=./internal/httpapi/... -coverprofile=/tmp/c.out 2>&1; echo "exit=$?"; } > $OUT/E5-go-test.txt
go tool cover -func=/tmp/c.out > $OUT/E5-coverage-func.txt 2>&1
# brez *-faulty.go
grep -v -- '-faulty.go' /tmp/c.out > /tmp/c2.out
go tool cover -func=/tmp/c2.out > $OUT/E5-coverage-func-brez-faulty.txt 2>&1
cp /tmp/c.out $OUT/E5-coverage.out
