#!/bin/bash
# portrait -> detailed head with a moving face, put on the finished body.  makehead.sh ID
cd /work; i=$1; h=t2/out/${i}_h; b=t2/out/${i}_r; P=ai/bin/python; mkdir -p $h
set -e
[ -f t2/in/${i}_h.png ] || $P t2/cutsam.py head kl/o/${i}_h.png t2/in/${i}_h.png
[ -f $h/raw.npz ] || $P t2/sculpt.py $h 1 t2/in/${i}_h.png --res 512 > $h.log 2>&1
[ -f $h/hi.npz ] || $P t2/skin.py $h 3 26 7
[ -f $h/face3d.npy ] || $P t2/facefind.py $h
[ -f $b/face3d_b.npy ] || $P t2/facefind.py $b .2 _b
$P t2/head.py $h $b t2/in/${i}_h.png ${2:-20000}; $P t2/pack.py $i $b $h; rm -f $h/plan.pt; echo "$i has a face"
