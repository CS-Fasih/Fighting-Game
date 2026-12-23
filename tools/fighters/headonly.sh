#!/bin/bash
# head and packing once more: headonly.sh ID
cd /work; i=$1; nice ai/bin/python t2/head.py t2/out/${i}_h t2/out/${i}_r t2/in/${i}_h.png > t2/ho_$i.log 2>&1 && nice ai/bin/python t2/pack.py $i t2/out/${i}_r t2/out/${i}_h >> t2/ho_$i.log 2>&1; echo "finished $?" >> t2/ho_$i.log
