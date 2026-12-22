"""python face_points.py img.png out.json : 478 face points (pixels)"""
import sys, json, numpy as np, mediapipe as mp
from mediapipe.tasks import python as P; from mediapipe.tasks.python import vision as V
o = V.FaceLandmarkerOptions(base_options=P.BaseOptions(model_asset_path="/work/mpdl/face_landmarker.task"), num_faces=1, min_face_detection_confidence=.2, min_face_presence_confidence=.2)
with V.FaceLandmarker.create_from_options(o) as d:
    im = mp.Image.create_from_file(sys.argv[1]); r = d.detect(im); L = r.face_landmarks; print('faces', len(L))
    if L: json.dump([[p.x * im.width, p.y * im.height, p.z * im.width] for p in L[0]], open(sys.argv[2], 'w'))
