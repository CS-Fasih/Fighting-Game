import sys; from PIL import Image
B="/work/kl/o/"; ims=[Image.open(B+n+".png").convert("RGB") for n in sys.argv[2:]]; h=640; ims=[i.resize((i.width*h//i.height,h)) for i in ims]; o=Image.new("RGB",(sum(i.width for i in ims),h)); x=0
for i in ims: o.paste(i,(x,0)); x+=i.width
o.save(sys.argv[1],quality=90)
