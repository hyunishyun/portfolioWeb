# Films the fields from one side: fire (light that leaves the cloud), shape (how open the smoke is to the light round it), cover.
import numpy as np, sys
from scipy.ndimage import gaussian_filter, zoom, rotate
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
src,out,ang,size,frames=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]); crop=float(sys.argv[6]); thick=float(sys.argv[7])
def one(i):
    f=np.load(f'{src}/{i:03d}.npz'); T=f['T'].astype(np.float32); D=np.maximum(f['D'].astype(np.float32),0); n=T.shape[0]
    if ang: T,D=[rotate(a,ang,axes=(0,2),reshape=False,order=1) for a in (T,D)]
    k=128/n; sig=D*k*thick; j=np.clip((T-.10)/1.05,0,None)**3.1*2.6   # what glows
    j*=np.clip(D*3+.2,0,1); glow=gaussian_filter(j,2.2/k)*.35+gaussian_filter(j,6/k)*.8+gaussian_filter(j,15/k)*1.5
    # how much of the sky reaches each place: from above, the four sides and a little from below
    def thru(a,ax,rev):
        b=np.flip(a,ax) if rev else a; c=np.cumsum(b,ax)-b*.5; c=np.exp(-c*.30); return np.flip(c,ax) if rev else c
    s=gaussian_filter(sig,.6); L=.34*thru(s,1,True)+.17*thru(s,0,False)+.10*thru(s,0,True)+.17*thru(s,2,True)+.10*thru(s,2,False)+.12*thru(s,1,False)
    front=np.cumsum(sig[:,:,::-1],2)-sig[:,:,::-1]*.5; tr=np.exp(-front); a=sig[:,:,::-1]; w=tr*(1-np.exp(-a))
    fire=(w*(j[:,:,::-1]*2.2/(a+.12)*.5+glow[:,:,::-1]*.55)).sum(2); shape=(w*L[:,:,::-1]).sum(2); al=1-np.exp(-sig.sum(2)); shape=shape/np.maximum(al,1e-3)
    r=[]
    m=int(n*(1-crop)/2); H=int(n*crop)
    for q in (fire,shape,al): q=q[m:m+H,:H].T[::-1]; r.append(np.clip(zoom(q,size/q.shape[0],order=3)[:size,:size],0,None))
    e=np.ones((size,size),np.float32); x=np.linspace(-1,1,size); e*=np.clip((1-np.abs(x))/.12,0,1)[None,:]; e*=np.clip(np.linspace(0,1,size)/.1,0,1)[:,None]; r[0]*=e; r[2]=np.clip(r[2],0,1)*e
    return r
with ThreadPoolExecutor(4) as p: R=list(p.map(one,range(frames)))
c=8; rows=(frames+c-1)//c; A=np.zeros((3,rows*size,c*size),np.float32)
for i,r in enumerate(R):
    for q in range(3): A[q,i//c*size:(i//c+1)*size,i%c*size:(i%c+1)*size]=r[q]
np.save(out+'.npy',A.astype(np.float16)); print('fire max',A[0].max(),'p99',np.percentile(A[0][A[0]>.01],99))
