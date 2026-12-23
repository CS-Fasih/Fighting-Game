#!/bin/bash
# one spectator: small model, small picture.  makefan.sh ID HEIGHT
cd /work; i=$1; d=t2/out/${i}_r; P=ai/bin/python; mkdir -p $d; set -e
[ -f t2/in/${i}_r.png ] || $P t2/cutsam.py kl/o/${i}_f.png t2/in/${i}_r.png
[ -f $d/raw.npz ] || $P t2/sculpt.py $d 1 t2/in/${i}_r.png --res 512 > $d.log 2>&1
$P t2/skin.py $d 3 0 7; $P t2/joints.py $d; $P t2/body.py $d $2 3400 512; $P t2/rig.py $d; $P t2/pack.py $i $d; rm -f $d/plan.pt $d/raw.npz; echo "$i in the audience"
