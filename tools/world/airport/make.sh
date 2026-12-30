#!/bin/bash
# All of the airport's data again, in the order it leans on each other, half a minute:  PY=python3 bash tools/world/airport/make.sh      (needs numpy, scipy, shapely 2.1, pillow; the ground's recording first: ground.mjs --roads)
cd "$(dirname "$0")/../../.." || exit 1; P=${PY:-python3}; T=tools/world/airport; L=$(mktemp -d); trap 'rm -r "$L"' EXIT; ok=0
$P $T/field.py > $L/field 2>&1 || { tail -5 $L/field; exit 1; }
$P $T/terminals.py t1 > $L/t1 2>&1 & a=$!; $P $T/terminals.py t2 > $L/t2 2>&1 & b=$!; $P $T/curbs.py > $L/curbs 2>&1 & c=$!
wait $a || ok=1; wait $b || ok=1; wait $c || ok=1; $P $T/shells.py > $L/shells 2>&1 || ok=1; $P $T/wear.py > $L/wear 2>&1 || ok=1
for f in field t1 t2 curbs shells wear; do tail -n 2 $L/$f | cut -c1-260; done; exit $ok
