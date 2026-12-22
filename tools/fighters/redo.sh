#!/bin/bash
# paint, rig and pack again without sculpting: redo.sh ID HEIGHT
cd /work; i=$1; d=t2/out/${i}_r; h=t2/out/${i}_h; P=ai/bin/python; set -e
$P t2/body.py $d $2; $P t2/rig.py $d; if [ -f $h/hi.npz ]; then $P t2/head.py $h $d t2/in/${i}_h.png; $P t2/pack.py $i $d $h; else $P t2/pack.py $i $d; fi; echo "$i done again"
