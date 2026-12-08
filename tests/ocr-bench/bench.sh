#!/bin/sh
# dev + holdout with the same options: sh tests/ocr-bench/bench.sh [run.js options]
cd "$(dirname "$0")"
echo "dev:     $(node run.js "$@" | tail -1)"
echo "holdout: $(node run.js --dir out/holdout "$@" | tail -1)"
