#!/bin/bash
# body, weights, head and packing once more, then the close look: again.sh ID HEIGHT
cd /work; nice bash t2/redo.sh $1 $2 2>&1 | grep -E "mend|dent|fits|loses|done|rror|Trace" ; nice node snap.mjs "http://127.0.0.1:5173/dev/face.html?id=$1&s=620&m=,open&d=1.05&dy=-.09&yaw=0,50" t2/neck_$1.jpg 1240 1240
