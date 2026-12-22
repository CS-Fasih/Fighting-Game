import json,re,os,time,urllib.request
rows=[json.loads(l) for l in open('/work/mh/cmu_meta.jsonl')]
D='/work/mo/skel/'
subs={'135','144','141','111','113','143','88','90','87','139','140','124','56','86','79','80','14','13','15','17','74','75','76','49','85','22','23','18','19','20','21','02','2','94','102','104','105','114','127','128','131','134','5','05','60','61','55','120','77','82','81','107','106','10','11','64'}
pat=re.compile(r'punch|kick|box|fight|spar|duck|fall|get.?up|getting|stumble|push|flip|cartwheel|laugh|flex|break|sword|bow|zombie|swing|throw|dance|wave|cheer|walk|run|jump|idle|stand|motorcycle|sweep|pull|violence|quarrel|drag|roll|hand|spin|lunge|block|reach|figure|bassai|empi|gedan|heian|mawashi|oiduki|syuto|yoko|clip|angry|shrug|mope|high-five|salut|charleston|vignettes',re.I)
sel=[r for r in rows if str(r['subject']) in subs and pat.search(r['title']) and float(r['seconds'])<200]
json.dump([r['id'] for r in sel],open(D+'../sel.json','w')); print(len(sel),flush=True)
for i,r in enumerate(sel):
    p=D+r['id']+'.glb'
    if os.path.exists(p): continue
    u='https://huggingface.co/datasets/codepawl/cmu-mocap-glb/resolve/main/'+r['files']['skeleton'].replace(' ','%20')
    for t in range(6):
        try:
            b=urllib.request.urlopen(u,timeout=40).read(); open(p,'wb').write(b); break
        except Exception as e: time.sleep(20 if '429' in str(e) else 3); err=e
    else: print('fail',r['id'],err,flush=True)
print('done',flush=True)
