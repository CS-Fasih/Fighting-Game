#!/bin/bash
# copies the working scripts of the model, motion and arena pipelines into the repository
S=${1:?work folder}; T="$(cd "$(dirname "$0")" && pwd)"
put() { mkdir -p "$T/$2"; for f in $1; do [ -f "$f" ] && sed "s#$S#/work#g" "$f" > "$T/$2/$(basename "$f")"; done; }
put "$S/t2/*.py" fighters; put "$S/t2/*.sh" fighters; put "$S/kl/*.py" fighters/draw; put "$S/mh/*.py" fighters/face; put "$S/mo/*.py" motion; put "$S/ar/*.py" arenas; put "$S/ar/*.sh" arenas; put "$S/ar/arenas/*.py" arenas/places; put "$S/snap.mjs" check; put "$S/runq.py" check
