#!/bin/bash
# Сборка + коммит + пуш (GitHub Pages раздаёт main:/)
set -e
cd "$(dirname "$0")/.."
N=$(( $(git rev-list --count HEAD 2>/dev/null || echo 0) + 1 ))
BUILD_N=$N node build/build.mjs
git add -A
git commit -q -m "v$N: ${1:-update}

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
git push -q origin main
echo "published v$N"
