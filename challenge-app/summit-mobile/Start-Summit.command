#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null; then
  echo 'Install Node.js 24 LTS from https://nodejs.org/ and run this launcher again.'
else
  node scripts/preview.mjs
fi
read -rp "Press return to close."
