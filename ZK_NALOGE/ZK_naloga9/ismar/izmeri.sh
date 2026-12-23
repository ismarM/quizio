#!/bin/sh
set -eu
cd "$(dirname "$0")"
export GOTOOLCHAIN=go1.26.12
root=$(cd ../../.. && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
(cd ../patrik/ckgo && go build -o "$tmp/ckgo" .)
"$tmp/ckgo" -dir "$root/backend" -prefix github.com/ismarM/quizio -exclude '(internal/db/sqlc/|^docs/|-faulty\.go$|_test\.go$)' ./internal/... ./cmd/... > "$tmp/data.json"
python3 analiza.py "$tmp/data.json"
