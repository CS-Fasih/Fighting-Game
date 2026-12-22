import sys, subprocess
from PIL import Image
B="/work/"
for i in sys.argv[1:]:
    subprocess.run([B+"ai/bin/python",B+"t2/cut.py",f"/home/user/Fighting-Game/art/sheets/{i}.jpg",i],cwd=B,check=True)
    for s in "fb":
        im=Image.open(f"{B}t2/in/{i}_{s}.png"); w,h=im.size; k=min(960/h,744/w); im=im.resize((round(w*k),round(h*k)),Image.LANCZOS); bg=Image.new("RGB",(768,1024),(205,207,208)); bg.paste(im,((768-im.width)//2,(1024-im.height)//2),im); bg.save(f"{B}t2/in/{i}_{s}_flat.png")
