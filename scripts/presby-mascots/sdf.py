"""Shapes as distance fields: soft unions give seamless joints in every pose, then one smooth mesh."""
import numpy as np
from skimage.measure import marching_cubes
F=np.float32
def V(*a): return np.array(a,F)
def rot(ax=0,ay=0,az=0):
    x,y,z=np.radians([ax,ay,az]);cx,sx,cy,sy,cz,sz=np.cos(x),np.sin(x),np.cos(y),np.sin(y),np.cos(z),np.sin(z)
    return (np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])).astype(F)
def nrm(v): v=np.asarray(v,F);return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
def ell(P,c,r,R=None):
    q=P-V(*c);q=q@R if R is not None else q
    r=V(*r);k0=np.linalg.norm(q/r,axis=-1);k1=np.linalg.norm(q/(r*r),axis=-1)
    return np.where(k0<1e-3,-r.min(),k0*(k0-1)/(k1+1e-9)).astype(F)
def sph(P,c,r): return np.linalg.norm(P-V(*c),axis=-1)-r
def cone(P,a,b,ra,rb):
    a=V(*a);b=V(*b);ba=b-a;pa=P-a;h=np.clip((pa@ba)/(ba@ba+1e-9),0,1)
    return np.linalg.norm(pa-h[...,None]*ba,axis=-1)-(ra+(rb-ra)*h)
def chain(P,pts,rs,k=.01):
    d=None
    for i in range(len(pts)-1):
        e=cone(P,pts[i],pts[i+1],rs[i],rs[i+1]);d=e if d is None else smin(d,e,k)
    return d
def spline(pts,rs,n=5):
    A=np.array(pts,float);B=np.concatenate([[2*A[0]-A[1]],A,[2*A[-1]-A[-2]]]);o=[];r=[]
    for i in range(len(A)-1):
        for k in range(n):
            t=k/n;a,b,c,d=B[i:i+4];o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3));r.append(rs[i]+(rs[i+1]-rs[i])*t)
    return [V(*p) for p in o]+[V(*A[-1])],r+[rs[-1]]
def box(P,c,b,r=0,R=None):
    q=P-V(*c);q=q@R if R is not None else q
    q=np.abs(q)-(V(*b)-r);return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def torus(P,c,R0,r,R=None):
    q=P-V(*c);q=q@R if R is not None else q
    return np.hypot(np.hypot(q[...,0],q[...,1])-R0,q[...,2])-r
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def step(e0,e1,x): t=np.clip((x-e0)/(e1-e0+1e-9),0,1);return t*t*(3-2*t)
def mix(a,b,t): return a+(b-a)*t[...,None]
def noise(P,f,seed=0):
    r=np.random.default_rng(seed);o=0
    for i in range(5):
        d=nrm(r.normal(size=3));o=o+np.sin(P@(d*f*(1+.35*i)).astype(F)+r.uniform(0,6.3)+1.3*np.sin(P@(nrm(r.normal(size=3))*f*.7).astype(F)+i))
    return o/5
def mesh(f,lo,hi,h):
    """marching cubes; only cells near the surface are evaluated finely"""
    lo=V(*lo);hi=V(*hi);B=4;n=np.ceil((hi-lo)/(h*B)).astype(int)
    ax=[lo[i]+np.arange(n[i]+1,dtype=F)*h*B for i in range(3)]
    C=f(np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3)).reshape(n+1)
    out=np.repeat(np.repeat(np.repeat(C,B,0),B,1),B,2)[:n[0]*B+1,:n[1]*B+1,:n[2]*B+1].astype(F)
    m=np.stack([np.abs(C[i:n[0]+i,j:n[1]+j,k:n[2]+k]) for i in(0,1) for j in(0,1) for k in(0,1)]).min(0)<h*B*1.9
    s=np.stack([C[i:n[0]+i,j:n[1]+j,k:n[2]+k]>0 for i in(0,1) for j in(0,1) for k in(0,1)]);m|=s.any(0)&~s.all(0)
    M=np.zeros(out.shape,bool);b=np.argwhere(m)*B
    g=np.stack(np.meshgrid(*[np.arange(B+1)]*3,indexing='ij'),-1).reshape(-1,3)
    I=(b[:,None]+g).reshape(-1,3);M[I[:,0],I[:,1],I[:,2]]=True
    I=np.argwhere(M);D=np.empty(len(I),F)
    for a in range(0,len(I),400000): D[a:a+400000]=f(lo+I[a:a+400000].astype(F)*h)
    out[M]=D
    v,t,_,_=marching_cubes(out,0,mask=None);v=v.astype(F)*h+lo
    # pull vertices exactly onto the surface
    d=f(v);n_=grad(f,v,h*.5);v=v-n_*np.clip(d,-h*.5,h*.5)[:,None]
    return v,t[:,::-1].astype(np.int32)
def grad(f,P,e=.002):
    g=np.stack([f(P+V(*(e*(i==j) for j in range(3))))-f(P-V(*(e*(i==j) for j in range(3)))) for i in range(3)],-1);return nrm(g)
def hexc(h):
    h=h.lstrip('#');c=np.array([int(h[i:i+2],16)/255 for i in(0,2,4)]);return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4).astype(F)
def front(f,x,z,y0=-1.6):
    """where a ray from the front meets the shape"""
    p=V(x,y0,z)[None].copy();best=(9.,p[0].copy())
    for _ in range(140):
        q=float(f(p)[0])
        if q<best[0]: best=(q,p[0].copy())
        if abs(q)<4e-4: return p[0]
        p[0,1]+=q*.75
        if p[0,1]>.6: break
    p=best[1][None];g=grad(f,p,.004);return (p-g*best[0])[0]
def band(t,a,b,w=.0045): return step(a-w,a+w,t)*(1-step(b-w,b+w,t))
