#!/bin/bash
# drawing -> sculpt -> closed skin -> skeleton -> game model.  make.sh ID HEIGHT
cd /work; i=$1; h=$2; d=t2/out/${i}_r; P=ai/bin/python; mkdir -p $d
set -e
[ -f t2/in/${i}_r.png ] || $P t2/cutsam.py kl/o/${i}_f.png t2/in/${i}_r.png
[ -f $d/raw.npz ] || $P t2/sculpt.py $d 1 t2/in/${i}_r.png --res 1024 > $d.log 2>&1
$P t2/skin.py $d 10; $P t2/joints.py $d; $P t2/body.py $d $h; $P t2/rig.py $d; $P t2/pack.py $i $d; $P t2/show.py $d 620; rm -f $d/plan.pt $d/raw_ref.npz
echo "$i in the game"
