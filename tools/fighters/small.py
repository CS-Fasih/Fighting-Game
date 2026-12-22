import sys
from PIL import Image
im = Image.open(sys.argv[1]); k = float(sys.argv[3]) if len(sys.argv) > 3 else .75; im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS).convert('RGB').save(sys.argv[2], quality=88)
