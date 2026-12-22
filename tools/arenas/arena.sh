#!/bin/bash
cd /work/ar
for n in "$@"; do ../ai/bin/python compile.py $n && ../bl/bin/python light.py $n ${SPP:-64} 2048 2>&1 | grep -E "baking|lit in|Error" && ../ai/bin/python finish.py $n; done
