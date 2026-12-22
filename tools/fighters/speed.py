import torch, time, sys
torch.set_num_threads(int(sys.argv[1]) if len(sys.argv)>1 else 4)
import torch.nn.functional as F
for dt in (torch.bfloat16, torch.float32, torch.float16):
    W=torch.randn(8192,1536).to(dt); x=torch.randn(4096,1536).to(dt)
    with torch.no_grad():
        F.linear(x,W); t=time.time(); n=0
        while time.time()-t<2: F.linear(x,W); n+=1
        dtm=(time.time()-t)/n
    print('linear',dt,round(2*4096*8192*1536/dtm/1e9),'GFLOPS',flush=True)
for dt in (torch.bfloat16, torch.float32):
    q=torch.randn(1,12,4096,128).to(dt)
    with torch.no_grad():
        F.scaled_dot_product_attention(q,q,q); t=time.time(); n=0
        while time.time()-t<2: F.scaled_dot_product_attention(q,q,q); n+=1
    print('attn4096',dt,round((time.time()-t)/n,3),'s',flush=True)
