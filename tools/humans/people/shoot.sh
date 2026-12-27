#!/bin/bash
# Photographs a built person in the fixed studio: shoot.sh OUT SHOTS LIGHT SIZE SAMPLES [NAME]   e.g. shoot.sh ~/pw-characters/rounds/r3 threeq,front,full sun 960x1180 14 marco_r3
# Then: python3 develop.py OUT --half   (shoot twice as large as wanted: the noise cleaner then can't wipe out hair). Shots and lights: stage.py.
# $BLENDER: the program (default blender); $HEAVY: a wrapper to queue behind, if any; $THREADS (default 7); $EXTRA: more for scene.py, such as "--crop .3,.7,.4,.7". A person's folder must not change while it renders: copy it first (cp -r people/NAME people/NAME_r3).
H=$(cd "$(dirname "$0")" && pwd); P=${PEOPLE_HOME:-$HOME/pw-characters}; cd "$P" && mkdir -p "$1" || exit 1; L="$1/$3_$(echo "$2" | tr , _).log"
$HEAVY "${BLENDER:-blender}" -b --factory-startup --python "$H/scene.py" -- "people/${6:-marco}" "$(ls sources/hdri/*camdeboo* | head -1)" "$1" --shots "$2" --light "$3" --size "$4" --samples "$5" --threads "${THREADS:-7}" --floor -0.030 $EXTRA > "$L" 2>&1; grep -E "SHOT|Error|error|line [0-9]" "$L" | head
