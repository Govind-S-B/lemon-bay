#!/bin/sh
set -eu
cd "$(dirname "$0")"
scratch=$(mktemp -d ./adaptive.XXXXXX)
clean_adaptive_work() {
  for f in "$scratch"/*.txt "$scratch/search"; do
    if [ -f "$f" ]; then rm "$f"; fi
  done
  rmdir "$scratch"
}
trap clean_adaptive_work EXIT
c++ -std=c++17 -O3 search.cpp -o "$scratch/search"
if [ "${1:-}" = '--alternate' ]; then
  for n in 48 50 51 52 53 54 55 56 57 58 64; do
    "$scratch/search" "$n" 21 100000 "$((199279+n))" .65 1.38 > "$scratch/65-$n.txt"
  done
  for n in 44 46 48 50 52 54 64; do
    "$scratch/search" "$n" 21 100000 "$((277533+n))" 1 1.31 > "$scratch/100-$n.txt"
  done
  node export.mjs "$scratch" --alternate
  exit
fi
for n in 64 58 60 56 61 59 57 62 63 54 52; do
  "$scratch/search" "$n" 23 95000 "$((212595+n))" > "$scratch/40-$n.txt"
done
for n in 64 58 60 56 59 57; do
  "$scratch/search" "$n" 39 160000 "$((482191+n))" > "$scratch/extra.txt"
  if awk 'FNR==1 && NR==1 {val=$2} FNR==1 && NR>1 {exit !($2>val)}' "$scratch/40-$n.txt" "$scratch/extra.txt"; then
    mv "$scratch/extra.txt" "$scratch/40-$n.txt"
  fi
done
node export.mjs "$scratch"
