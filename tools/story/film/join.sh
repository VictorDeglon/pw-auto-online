#!/bin/bash
# Joins the film's frames and lays its sound under them.  bash tools/story/film/join.sh OUT.mp4 SOUND.wav FPS DIR ...   the folders of frames in order (coast.mjs and film.mjs number them from the film's start, so parts never overlap: the first folder with a frame has it)
set -e; out=$1 snd=$2 fps=$3; shift 3; d=$(mktemp -d); trap 'rm -f "$d"/*.jpg; rmdir "$d"' EXIT; for p in "$@"; do for f in "$p"/*.jpg; do n=$(basename "$f"); [ -e "$d/$n" ] || ln -s "$(realpath "$f")" "$d/$n"; done; done
first=$(ls "$d" | head -1); n=$(ls "$d" | wc -l); last=$(ls "$d" | tail -1); [ $((10#${last%.jpg} - 10#${first%.jpg} + 1)) = "$n" ] || { echo "frames are missing between ${first%.jpg} and ${last%.jpg}: $n there"; [ -n "$GAPS" ] || exit 1; }
ffmpeg -v error -y -framerate "$fps" -start_number $((10#${first%.jpg})) -i "$d/%05d.jpg" -ss "$(awk -v n=$((10#${first%.jpg})) -v r="$fps" 'BEGIN { print n / r }')" -i "$snd" -map 0:v -map 1:a -c:v libx264 -preset "${PRESET:-medium}" -crf "${CRF:-20}" -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart ${SIZE:+-vf scale=$SIZE} "$out"
ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$out"
