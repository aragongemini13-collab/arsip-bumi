#!/bin/bash
# commit episodes/ state back to the repo (retries on concurrent pushes; index.json digabung per episode kalau bentrok)
set -e
git config user.name "arsip-bumi-bot"; git config user.email "actions@users.noreply.github.com"
git add episodes/ || true
git diff --cached --quiet && { echo "tidak ada perubahan"; exit 0; }
git commit -q -m "$1"
for i in 1 2 3 4 5; do
  git fetch -q origin main || { sleep $((i*5)); continue; }
  if git rebase -q origin/main 2>/dev/null; then :; else
    git rebase --abort 2>/dev/null || true
    python3 pipeline/merge_index.py
  fi
  git push -q origin HEAD:main && exit 0
  sleep $((i*5))
done
echo "push gagal"; exit 1
