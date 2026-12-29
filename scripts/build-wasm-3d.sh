#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

mkdir -p web
OPT="${BLOOD_WASM_OPT:-z}"
OUT="web/lab3d.wasm"

echo "Building lab_3d freestanding wasm32-unknown-unknown (opt=${OPT})..."
blood build lab_3d --target wasm32-unknown-unknown --emit cdylib --opt "${OPT}" -o "$OUT"

RAW_BYTES=$(wc -c < "$OUT" | tr -d ' ')
GZIP_BYTES=$(gzip -9 -c "$OUT" | wc -c | tr -d ' ')
RAW_KB=$(awk "BEGIN { printf \"%.1f\", ${RAW_BYTES}/1024 }")
GZIP_KB=$(awk "BEGIN { printf \"%.1f\", ${GZIP_BYTES}/1024 }")
BLOOD_VER=$(blood --version)

echo "Built: $OUT"
echo "Blood: $BLOOD_VER"
echo "Size raw:  ${RAW_BYTES} bytes (${RAW_KB} KiB)"
echo "Size gzip: ${GZIP_BYTES} bytes (${GZIP_KB} KiB)"

cat > web/lab3d-build-info.json <<EOF
{
  "bloodVersion": "${BLOOD_VER}",
  "game": "lab_3d",
  "target": "wasm32-unknown-unknown",
  "opt": "${OPT}",
  "rawBytes": ${RAW_BYTES},
  "gzipBytes": ${GZIP_BYTES}
}
EOF
