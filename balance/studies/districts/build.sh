#!/bin/sh
# Regenerate tile shapes and deterministic screens in private scratch space.
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d "$PWD/.tiles-XXXXXX")
cleanup() {
  for file in tiles shapes14.txt shapes22.txt shapes23.txt screen.json; do
    if [ -f "$tmp/$file" ]; then rm "$tmp/$file"; fi
  done
  rmdir "$tmp"
}
trap cleanup EXIT
"${CXX:-c++}" -std=c++17 -O3 tiles.cpp -o "$tmp/tiles"
"$tmp/tiles" 14 14 8 3 3 32 >"$tmp/shapes14.txt"
"$tmp/tiles" 22 22 18 9 7 50000 >"$tmp/shapes22.txt"
"$tmp/tiles" 22 22 19 7 8 50000 >"$tmp/shapes23.txt"
node designs.mjs "$tmp"
node compare.mjs 2048 "$tmp"
