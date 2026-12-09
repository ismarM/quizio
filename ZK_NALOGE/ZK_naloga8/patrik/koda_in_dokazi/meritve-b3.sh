#!/bin/sh
# B3: zažene integrity_b3_test.go v začasni kopiji modula backend (repozitorij ostane nespremenjen).
#   docker run --rm -v "$PWD":/src golang:1.26 sh /src/ZK_NALOGE/ZK_naloga8/patrik/meritve-b3.sh
set -e
cp -r /src/backend /tmp/backend
mkdir -p /tmp/backend/private/tests/naloga8
cp /src/ZK_NALOGE/ZK_naloga8/patrik/integrity_b3_test.go /tmp/backend/private/tests/naloga8/
cd /tmp/backend
GOFLAGS=-buildvcs=false go test ./private/tests/naloga8/ -count=1 -v 2>&1 | grep -v "^go: down" > /src/ZK_NALOGE/ZK_naloga8/patrik/dokazila/B3-go-test.txt || true
