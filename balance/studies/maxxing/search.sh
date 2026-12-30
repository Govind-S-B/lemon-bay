#!/bin/sh
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"${CXX:-c++}" -Wall -O3 -std=c++20 search.cpp -o "$tmp/search"
for n in 0 1 2 3 4; do
  "$tmp/search" "$n" 375 "$((7070+n))" >"$tmp/candidate-$n.ndjson"
done
node export.mjs "$tmp/candidate"
