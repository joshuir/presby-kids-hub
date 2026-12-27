"""One .glb per animal (standing, no fur strands): a source model for games, AR or other 3D tools."""
import sys,json,struct,io,numpy as np,cv2
import zoo;from kit import paint;from poses import POSES
MAT=dict(skin=(.65,0),smooth=(.45,0),scales=(.45,0),feather=(.55,0),cloth=(.85,0),shoe=(.45,0),eye=(.25,0),glint=(.4,0),gloss=(.22,0),beak=(.4,0),wing=(.3,1))
def normals(v,f):
    n=np.zeros_like(v);fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for i in range(3): np.add.at(n,f[:,i],fn)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)
def split(v,f,A,ch):
    """cut triangles exactly where A[:,ch] changes sign, so a colour edge is a clean line"""
    s=A[f,ch]>=0;k=s.sum(1);same=(k==0)|(k==3);keep=f[same];g=f[~same];sg=s[~same]
    if not len(g): return v,f,A
    lone=np.where(sg.sum(1)==1,sg.argmax(1),(~sg).argmax(1));i=np.arange(len(g));a,b,c=g[i,lone],g[i,(lone+1)%3],g[i,(lone+2)%3]
    def cutp(p,q): t=(A[p,ch]/(A[p,ch]-A[q,ch]))[:,None];return v[p]+(v[q]-v[p])*t,A[p]+(A[q]-A[p])*t
    (p1,a1),(p2,a2)=cutp(a,b),cutp(a,c);n=len(v);m=len(g);i1=n+i;i2=n+m+i
    return np.concatenate([v,p1,p2]).astype(np.float32),np.concatenate([keep,np.stack([a,i1,i2],1),np.stack([i1,b,c],1),np.stack([i1,c,i2],1)]),np.concatenate([A,a1,a2]).astype(np.float32)
def colour(v,f,c,D,cols):
    """D: signed distances (n,k); first channel below zero wins"""
    A=np.concatenate([D,c],1);k=D.shape[1]
    for ch in range(k): v,f,A=split(v,f,A,ch)
    m=A[f,:k].mean(1)<0;cl=np.where(m.any(1),m.argmax(1)+1,0);key=f*(k+1)+cl[:,None];u,inv=np.unique(key,return_inverse=True);vi,ci=u//(k+1),u%(k+1);C=A[vi,k:].copy()
    for j,col in enumerate(cols): C[ci==j+1]=col
    return v[vi],inv.reshape(-1,3),C,vi,(v,f)
def write(n,path):
    a=zoo.ALL[n]();a.tag='front';a.fur=False;out,_=a.build(POSES['front']['pose'],'smile',quality=1.55)
    B=bytearray();acc=[];bv=[];prim=[];mats=[];mi={}
    def add(x,target,ct,ty,mm=False,norm=False):
        while len(B)%4: B.append(0)
        o=len(B);B.extend(x.tobytes());bv.append(dict(buffer=0,byteOffset=o,byteLength=x.nbytes,target=target));d=dict(bufferView=len(bv)-1,componentType=ct,count=len(x),type=ty)
        if mm: d['min']=x.min(0).tolist();d['max']=x.max(0).tolist()
        if norm: d['normalized']=True
        acc.append(d);return len(acc)-1
    Y=lambda v:np.stack([v[:,0],v[:,2],-v[:,1]],1).astype(np.float32)
    G={}
    from kit import YEL,RED,BLUE
    for o in out:
        v,f,c=o['v'].astype(np.float32),o['f'],o['col'].astype(np.float32);nv=normals(v,f)
        if ((np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])*(v[f].mean(1)-v.mean(0))).sum()<0): f=f[:,::-1];nv=-nv
        o['f']=f
        D=(o['g'][:,[0,2,1]],(BLUE,RED,YEL)) if 'g' in o else (o['k'][:,:2],(np.float32([.011,.0045,.0025]),np.float32([.068,.003,.006]))) if 'k' in o else None
        if D is not None:
            v,f,c,vi,(v0,f0)=colour(v,f,c,D[0].astype(np.float32),D[1]);nv=normals(v0,f0)[vi]
        G.setdefault(o['mat'],[]).append((v,f,c,nv))
    for m,L in G.items():
        off=0;V,Fc,Cc,N=[],[],[],[]
        for v,f,c,q in L: V.append(v);N.append(q);Fc.append(f+off);Cc.append(c);off+=len(v)
        v,f,c,nn=map(np.concatenate,(V,Fc,Cc,N));r,bl=MAT[m];mats.append(dict(name=m,pbrMetallicRoughness=dict(baseColorFactor=[1,1,1,.6 if bl else 1],metallicFactor=0,roughnessFactor=r),**(dict(alphaMode='BLEND',doubleSided=True) if bl else {})))
        col=np.concatenate([np.clip(c,0,1),np.ones((len(c),1))],1);prim.append(dict(attributes=dict(POSITION=add(Y(v),34962,5126,'VEC3',True),NORMAL=add(Y(nn),34962,5126,'VEC3'),COLOR_0=add((col*65535).astype(np.uint16),34962,5123,'VEC4',norm=True)),indices=add(f.astype(np.uint32).ravel(),34963,5125,'SCALAR'),material=len(mats)-1))
    s=[o for o in out if o['name']=='shirt'][0];uv=s['uv'];f=s['f'];k=((uv[f]>-.05)&(uv[f]<1.05)).all((1,2));f=f[k];u,inv=np.unique(f,return_inverse=True);nn=normals(s['v'],s['f'])[u];v=s['v'][u]+nn*.0025;t=np.stack([uv[u,0],1-uv[u,1]],1).astype(np.float32)
    L=cv2.imread('ref/logo.png',-1);L=cv2.resize(L,(512,int(512*L.shape[0]/L.shape[1])),interpolation=cv2.INTER_AREA);png=cv2.imencode('.png',L)[1]
    while len(B)%4:B.append(0)
    bv.append(dict(buffer=0,byteOffset=len(B),byteLength=len(png)));ib=len(bv)-1;B.extend(png.tobytes())
    mats.append(dict(name='crest',alphaMode='BLEND',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.85)))
    prim.append(dict(attributes=dict(POSITION=add(Y(v),34962,5126,'VEC3',True),NORMAL=add(Y(nn),34962,5126,'VEC3'),TEXCOORD_0=add(t,34962,5126,'VEC2')),indices=add(inv.reshape(-1).astype(np.uint32),34963,5125,'SCALAR'),material=len(mats)-1))
    while len(B)%4:B.append(0)
    J=dict(asset=dict(version='2.0',generator='presby-mascots'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name=n)],meshes=[dict(name=n,primitives=prim)],materials=mats,textures=[dict(source=0,sampler=0)],samplers=[dict(wrapS=33071,wrapT=33071,magFilter=9729,minFilter=9987)],images=[dict(bufferView=ib,mimeType='image/png')],accessors=acc,bufferViews=bv,buffers=[dict(byteLength=len(B))])
    j=json.dumps(J,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(B))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(B),0x004E4942)+bytes(B));print(n,sum(len(o['f']) for o in out),round((28+len(j)+len(B))/1e6,1),'MB',flush=True)
if __name__=='__main__':
    import os;os.makedirs('glb',exist_ok=True)
    for n in (sys.argv[1].split(',') if len(sys.argv)>1 else zoo.ALL): write(n,f'glb/{n}.glb')
