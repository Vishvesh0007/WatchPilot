#!/usr/bin/env sh
# Fails the build if prohibited piracy, unauthorized distribution, DRM-bypass,
# streaming-proxy patterns, or configured blocked domains appear in source,
# schema, or Prisma files.
# Usage: sh scripts/legal-scan.sh [paths...]
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

if ! command -v node >/dev/null 2>&1; then
  echo "LEGAL SCAN FAILED: Node.js is required to execute $SCRIPT_DIR/legal-scan.js" >&2
  exit 1
fi

exec node "$SCRIPT_DIR/legal-scan.js" "$@"
