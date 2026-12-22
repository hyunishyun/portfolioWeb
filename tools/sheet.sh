#!/bin/bash
# Packs one version of an effect into a sprite sheet for the devlog viewer (cells left to right, top to bottom).
#   tools/sheet.sh OUT.webp COLSxROWS WIDTH INPUT [FILTER] [INPUT OPTIONS...]
#   from frames:         tools/sheet.sh media/breakable/sheets/kill-v5.webp 6x4 320 'frames/kill_%04d.png' "select='not(mod(n,10))'" -start_number 60
#   from another sheet:  tools/sheet.sh media/breakable/sheets/kill-v5.webp 8x3 320 sheet.png "untile=8x3"
# FILTER runs before the scaling, so it can pick frames and crop. WIDTH is the width of one cell.
# Then add the version to js/logic/sheets.js. Needs ffmpeg with libwebp.
set -euo pipefail
out=$1 grid=$2 width=$3 input=$4 filter=${5:-null}
shift $(( $# < 5 ? $# : 5 ))
ffmpeg -v error -y "$@" -i "$input" -vf "$filter,scale=$width:-2:flags=lanczos,setsar=1,tile=$grid" -frames:v 1 -fps_mode vfr -c:v libwebp -quality 80 "$out"
