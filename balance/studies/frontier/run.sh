#!/bin/sh
# Rebuild this study in a private scratch directory, publishing only layouts.json.
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d "$PWD/.search-XXXXXXXX")
clear_frontier_scratch() {
  cd "$tmp" || return
  for file in search refine layouts.json work/*; do
    if test -f "$file"; then unlink "$file"; fi
  done
  if test -d work; then rmdir work; fi
  cd ..
  rmdir "$tmp"
}
trap clear_frontier_scratch EXIT
cd "$tmp"
mkdir work
"${CXX:-c++}" -std=c++17 -O3 ../search.cpp -o search
"${CXX:-c++}" -std=c++17 -O3 ../refine.cpp -o refine

for t in 30 40 44 48 52 56 60 64; do
  ./search "$t" 9 130000 "$((61341+t))" >"work/$t.out"
done
for t in 30 40 44 45 46 47 48 49 50 51 52 56 60 64; do
  ./search "$t" 20 250000 "$((61341+t))" >"work/$t.b"
  initial="work/$t.b"
  if test -s "work/$t.out" && awk '
    NR == 1 { candidate=$2 }
    FNR == 1 && NR > 1 { exit($2 > candidate ? 0 : 1) }' \
    "work/$t.b" "work/$t.out"
  then initial="work/$t.out"
  fi
  ./refine 21 850000 "$((16417+t))" <"$initial" >"work/$t.polish"
done
./search 0 70 450000 39475
for t in 44 45 46 47 48 49 50 51 52; do
  if test -s "work/$t.mix"
  then ./refine 18 700000 "$((18347+t))" <"work/$t.mix" >"work/$t.plus"
  fi
done
# The 64-tower control has a particularly tight fit. Give it a separate search.
for seed in 452 791 965; do
  ./search 64 12 150000 "$seed" >"work/$seed.init"
  ./refine 27 1200000 "$((3420+seed))" <"work/$seed.init" >"work/$seed.dense"
  head -1 "work/$seed.dense"
done
node ../export.mjs
mv layouts.json ../layouts.json
