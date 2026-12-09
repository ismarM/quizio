#!/bin/sh
# E5 popravljena meritev: vključi tudi pakete internal/httpapi brez testov, da so v imenovalcu.
OUT=/src/ZK_NALOGE/ZK_naloga8/patrik/dokazila
export GOFLAGS=-buildvcs=false
{ go test ./internal/httpapi/... ./private/tests/... -skip Faulty -count=1 -coverpkg=./internal/httpapi/... -coverprofile=/tmp/c.out 2>&1; echo "exit=$?"; } > $OUT/E5-go-test-vsi-paketi.txt
cp /tmp/c.out $OUT/E5-coverage-vsi-paketi.out
go tool cover -func=/tmp/c.out > $OUT/E5-coverage-func-vsi-paketi.txt
