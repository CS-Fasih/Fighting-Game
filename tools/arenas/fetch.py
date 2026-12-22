import urllib.request, io, zipfile, os, concurrent.futures as cf, time
D="/work/ar/tex/"
A="Bricks097 Bricks060 Bricks089 Bricks051 Bricks074 Plaster001 Plaster007 PaintedPlaster017 PaintedPlaster016 PaintedPlaster015 Concrete034 Concrete036 Concrete031 Concrete047A Concrete024 Concrete042A Asphalt031 Asphalt033 Asphalt025C Road012A PavingStones150 PavingStones151 PavingStones046 PavingStones128 PavingStones142 PavingStones070 WoodFloor051 WoodFloor064 WoodFloor043 WoodFloor040 Planks037A Planks039 Planks021 Planks023A Tiles141 Tiles143 Tiles107 Tiles074 Tiles132A Tiles133A Tiles138 CorrugatedSteel007A CorrugatedSteel005 CorrugatedSteel009 CorrugatedSteel006A PaintedMetal004 PaintedMetal006 PaintedMetal016 PaintedMetal012 PaintedMetal009 Metal049A Metal046B Metal048A Metal032 DiamondPlate009 MetalPlates013 MetalWalkway014 Metal021 Rust009 Gravel022 Gravel023 Ground037 Ground054 Ground103 Grass004 Grass001 ScatteredLeaves009 Marble012 Marble016 Marble006 Carpet016 Carpet012 Fabric030 Fabric061 RoofingTiles013A RoofingTiles006 Facade021A Facade022A Facade023A Facade024A Facade025A SheetMetal001 Wood066 Wood049 Wood060 Cardboard004 Rubber004".split()
def get(a):
    if any(f.startswith(a+"_") for f in os.listdir(D)): return a,"have"
    for t in range(4):
        try:
            b=urllib.request.urlopen(urllib.request.Request(f"https://ambientcg.com/get?file={a}_1K-JPG.zip",headers={"User-Agent":"Mozilla/5.0"}),timeout=60).read(); z=zipfile.ZipFile(io.BytesIO(b)); n=0
            for f in z.namelist():
                l=f.lower()
                for k in ("color","normalgl","roughness","emission","opacity"):
                    if l.endswith(k+".jpg"): open(D+a+"_"+k+".jpg","wb").write(z.read(f)); n+=1
            return a,n
        except Exception as e: err=str(e)[:80]; time.sleep(2+3*t)
    return a,err
with cf.ThreadPoolExecutor(5) as ex:
    for r in ex.map(get,A): print(*r,flush=True)
print("done",flush=True)
