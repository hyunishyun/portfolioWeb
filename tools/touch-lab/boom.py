# A ground explosion as a fluid: hot fuel bursts out, burns, rises and turns into smoke. Saves the fields that a picture needs.
import numpy as np, numba as nb, sys, time
from scipy.fft import dctn, idctn
from scipy.ndimage import gaussian_filter
N=int(sys.argv[1]); seed=int(sys.argv[2]); out=sys.argv[3]; frames=int(sys.argv[4]) if len(sys.argv)>4 else 64
rng=np.random.default_rng(seed); f4=np.float32; h=1/N; END=4.4
@nb.njit(parallel=True,fastmath=True,cache=True)
def advect(q,u,v,w,k):
    n=q.shape[0]; o=np.empty_like(q)
    for x in nb.prange(n):
        for y in range(n):
            for z in range(n):
                # midpoint
                a=min(max(x-.5*k*u[x,y,z],0.),n-1.001);b=min(max(y-.5*k*v[x,y,z],0.),n-1.001);c=min(max(z-.5*k*w[x,y,z],0.),n-1.001)
                i=int(a+.5);j=int(b+.5);l=int(c+.5)
                a=min(max(x-k*u[i,j,l],0.),n-1.001);b=min(max(y-k*v[i,j,l],0.),n-1.001);c=min(max(z-k*w[i,j,l],0.),n-1.001)
                i=int(a);j=int(b);l=int(c);a-=i;b-=j;c-=l
                o[x,y,z]=(1-a)*((1-b)*((1-c)*q[i,j,l]+c*q[i,j,l+1])+b*((1-c)*q[i,j+1,l]+c*q[i,j+1,l+1]))+a*((1-b)*((1-c)*q[i+1,j,l]+c*q[i+1,j,l+1])+b*((1-c)*q[i+1,j+1,l]+c*q[i+1,j+1,l+1]))
    return o
@nb.njit(parallel=True,fastmath=True,cache=True)
def sharpen(q,f,b):
    # MacCormack: half of the error of going there and back is taken out, held between the neighbours
    n=q.shape[0]; o=f.copy()
    for x in nb.prange(1,n-1):
        for y in range(1,n-1):
            for z in range(1,n-1):
                s=f[x,y,z]+.5*(q[x,y,z]-b[x,y,z]); lo=min(f[x,y,z],f[x-1,y,z],f[x+1,y,z],f[x,y-1,z],f[x,y+1,z],f[x,y,z-1],f[x,y,z+1]); hi=max(f[x,y,z],f[x-1,y,z],f[x+1,y,z],f[x,y-1,z],f[x,y+1,z],f[x,y,z-1],f[x,y,z+1]); o[x,y,z]=min(max(s,lo),hi)
    return o
def go(q,u,v,w,k):
    a=advect(q,u,v,w,k); return sharpen(q,a,advect(a,u,v,w,-k))
@nb.njit(parallel=True,fastmath=True,cache=True)
def forces(u,v,w,T,D,eps,buoy,dt):
    n=u.shape[0]; m=np.zeros_like(u); X=np.zeros_like(u);Y=np.zeros_like(u);Z=np.zeros_like(u)
    for x in nb.prange(1,n-1):
        for y in range(1,n-1):
            for z in range(1,n-1):
                a=w[x,y+1,z]-w[x,y-1,z]-v[x,y,z+1]+v[x,y,z-1];b=u[x,y,z+1]-u[x,y,z-1]-w[x+1,y,z]+w[x-1,y,z];c=v[x+1,y,z]-v[x-1,y,z]-u[x,y+1,z]+u[x,y-1,z]
                X[x,y,z]=a;Y[x,y,z]=b;Z[x,y,z]=c;m[x,y,z]=np.sqrt(a*a+b*b+c*c)
    for x in nb.prange(2,n-2):
        for y in range(1,n-2):
            for z in range(2,n-2):
                v[x,y,z]+=dt*(buoy*T[x,y,z]-.10*D[x,y,z])
                if m[x,y,z]>1e-3:
                    a=m[x+1,y,z]-m[x-1,y,z];b=m[x,y+1,z]-m[x,y-1,z];c=m[x,y,z+1]-m[x,y,z-1];l=1/(np.sqrt(a*a+b*b+c*c)+1e-5);a*=l;b*=l;c*=l
                    u[x,y,z]+=eps*dt*(b*Z[x,y,z]-c*Y[x,y,z]);v[x,y,z]+=eps*dt*(c*X[x,y,z]-a*Z[x,y,z]);w[x,y,z]+=eps*dt*(a*Y[x,y,z]-b*X[x,y,z])
@nb.njit(parallel=True,fastmath=True,cache=True)
def div(u,v,w):
    # faces between cells; walls are closed
    n=u.shape[0]; d=np.zeros_like(u)
    for x in nb.prange(n):
        for y in range(n):
            for z in range(n):
                s=0.
                if x<n-1: s+=.5*(u[x,y,z]+u[x+1,y,z])
                if x>0: s-=.5*(u[x,y,z]+u[x-1,y,z])
                if y<n-1: s+=.5*(v[x,y,z]+v[x,y+1,z])
                if y>0: s-=.5*(v[x,y,z]+v[x,y-1,z])
                if z<n-1: s+=.5*(w[x,y,z]+w[x,y,z+1])
                if z>0: s-=.5*(w[x,y,z]+w[x,y,z-1])
                d[x,y,z]=s
    return d
@nb.njit(parallel=True,fastmath=True,cache=True)
def grad(u,v,w,p):
    n=u.shape[0]
    for x in nb.prange(n):
        for y in range(n):
            for z in range(n):
                u[x,y,z]-=.5*(p[min(x+1,n-1),y,z]-p[max(x-1,0),y,z]);v[x,y,z]-=.5*(p[x,min(y+1,n-1),z]-p[x,max(y-1,0),z]);w[x,y,z]-=.5*(p[x,y,min(z+1,n-1)]-p[x,y,max(z-1,0)])
lam=2*np.cos(np.pi*np.arange(N)/N)-2; L=(lam[:,None,None]+lam[None,:,None]+lam[None,None,:]).astype(f4); L[0,0,0]=1
def project(u,v,w,src):
    d=(div(u,v,w)-src*h).astype(f4); d-=d.mean(); q=dctn(d,type=2,workers=-1,overwrite_x=True)/L; q[0,0,0]=0; grad(u,v,w,idctn(q,type=2,workers=-1,overwrite_x=True).astype(f4))
def noise(s): a=gaussian_filter(rng.standard_normal((N,N,N)).astype(f4),s*N,mode='wrap'); return a/a.std()
g=((np.arange(N)+.5)*h).astype(f4); X,Y,Z=np.meshgrid(g-.5,g,g-.5,indexing='ij')
R=np.sqrt(X*X+(Y-.015)**2+Z*Z)+1e-5
# lobes: some directions are thrown much further than others
dirs=rng.standard_normal((16,3)); dirs[:,1]=np.abs(dirs[:,1])*1.1+.15; dirs/=np.linalg.norm(dirs,axis=1)[:,None]; lob=np.zeros_like(R)
for d,k in zip(dirs,rng.uniform(.3,1.5,16)): lob=np.maximum(lob,k*np.exp(((X*d[0]+(Y-.015)*d[1]+Z*d[2])/R-1)*rng.uniform(9,30)))
n1,n2=noise(.035),noise(.012); r0=.047*(1+.55*lob+.26*n1+.17*n2); ball=np.clip((r0-R)/.012+.5,0,1).astype(f4)
n3=noise(.008); mix=np.clip(1+.55*n1+.45*n2+.35*n3,.05,2.2); F=(ball*mix).astype(f4); T=(ball*np.clip(.55+.35*mix,0,1.2)).astype(f4); D=ball*.25; S=2.5*(.25+lob)*(1+.25*n1); u=(ball*S*X/R).astype(f4); v=(ball*S*(Y+.02)/R*1.1).astype(f4); w=(ball*S*Z/R).astype(f4)
rr=np.sqrt(X*X+Z*Z); dust=(np.exp(-((rr-.055)/.04)**2)*np.exp(-Y/.012)*np.clip(1+.8*n1,0,3)*1.1).astype(f4); D+=dust; u+=(np.minimum(dust,1)*2.2*X/(rr+.01)).astype(f4); w+=(np.minimum(dust,1)*2.2*Z/(rr+.01)).astype(f4)
A1,A2,A3=[(noise(.026)+.8*noise(.010)).astype(f4)*1.3 for _ in range(3)]; del n2,lob,S,ball,R
t=0.; i=0; times=[END*(k/(frames-1))**1.55 for k in range(frames)]; t0=time.time(); steps=0
while i<frames:
    if t>=times[i]-1e-6: np.savez(f'{out}/{i:03d}.npz',T=T.astype(np.float16),D=D.astype(np.float16)); i+=1; print(i,steps,round(t,3),round(time.time()-t0),round(float(T.max()),2),flush=True); continue
    vm=max(np.abs(u).max(),np.abs(v).max(),np.abs(w).max(),.05); dt=min(2.6*h/vm,.035,times[i]-t); k=dt*N
    burn=F*(1-np.exp(-dt*5.5)); F-=burn; T+=burn*1.5; D+=burn*3.6; src=(burn/dt*4.2*np.exp(-t*1.2)).astype(f4)
    if steps%3==0 and t<2.2:
        m=np.clip(D*2,0,1)*(2.6*np.exp(-t*1.5)+.16)*dt*3; sh=rng.integers(0,N,3); u+=m*np.roll(A1,sh,(0,1,2)); v+=m*np.roll(A2,sh,(0,1,2)); w+=m*np.roll(A3,sh,(0,1,2))
    forces(u,v,w,T,D,.55*N/128*3.0,1.05,dt); project(u,v,w,src)
    T,D,F=go(T,u,v,w,k),go(D,u,v,w,k),go(F,u,v,w,k); u,v,w=advect(u,u,v,w,k),advect(v,u,v,w,k),advect(w,u,v,w,k)
    T=np.maximum(T/(1+dt*1.5*np.maximum(T,0)**2)-dt*.12,0).astype(f4); D*=np.exp(-dt*.13); q=np.float32(np.exp(-dt*.25)); u*=q;v*=q;w*=q; v[:,0,:]=np.maximum(v[:,0,:],0); t+=dt; steps+=1
