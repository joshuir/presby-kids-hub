import sys,time;sys.argv,A=sys.argv[:1],sys.argv[1:]
from stage import *;import zoo as animals
from poses import POSES
import cv2
def go(st,an,tag,path,q=1.):
    p=POSES[tag];an.tag=tag;t=time.time();a=an.build(p['pose'],p['e'],quality=q);s=a
    DRY or (st.clear(),[st.mesh(o) for o in a[0]],[st.hair(h) for h in a[1]]);t1=time.time()-t
    lo=np.min([o['v'].min(0) for o in a[0]],0);hi=np.max([o['v'].max(0) for o in a[0]],0)
    U=np.concatenate([o['v'][::5] for o in a[0]]+[h['P'].reshape(-1,3)[::17] for h in a[1]]);w,h=st.sc.render.resolution_x,st.sc.render.resolution_y
    c,H,px=fit(U,p['yaw'],p.get('pitch',3),w,h);J=an.J;zo=float(np.mean([0]))
    hd=[o for o in a[0] if o['name']=='head'][0]['v'];q=px(hd);META[f'{an.name}-{tag}']=[float(x) for x in(*q.min(0),*q.max(0))]
    t2=0 if DRY else st.shot(path,yaw=p['yaw'],pitch=p.get('pitch',3),centre=c,height=H);print(an.name,tag,'build %.1f render %.1f'%(t1,t2),flush=True)
META={};DRY=False
def fit(U,yaw,pitch,w,h,lens=110,m=.035):
    """camera centre and height so the whole figure sits inside the picture with an even margin (true perspective)"""
    y,p=np.radians(yaw),np.radians(pitch);dv=np.array([np.sin(y)*np.cos(p),-np.cos(y)*np.cos(p),np.sin(p)]);rt=np.array([np.cos(y),np.sin(y),0]);up=np.cross(dv,rt)*1.;up=up if up[2]>0 else -up
    c=(U.min(0)+U.max(0))/2;H=float(U[:,2].max()-U[:,2].min())*1.2
    def pr(V):
        d=H/2/(18/lens);z=d-(V-c)@dv;k=(d/z)/(H/2);return np.stack([(V-c)@rt*k*h/w,(V-c)@up*k],1)
    for _ in range(12):
        q=pr(U);a,b=q.min(0),q.max(0);mid=(a+b)/2;c=c+rt*mid[0]*H/2*w/h+up*mid[1]*H/2;H*=max((b-a)[0],(b-a)[1])/2/(1-2*m)
    def px(V): q=pr(V);return np.stack([(q[:,0]+1)/2,(1-q[:,1])/2],1)
    return tuple(float(x) for x in c),float(H),px
if __name__=='__main__':
    name,tags,w,h,spp=A[0],A[1].split(','),int(A[2]),int(A[3]),int(A[4]);out=A[5] if len(A)>5 else '/tmp/r';os.makedirs(out,exist_ok=True)
    st=Stage(w,h,spp);DRY=spp==0
    for n in name.split(','):
        an=animals.ALL[n]()
        for t in tags:
            try: go(st,an,t,f'{out}/{n}-{t}.png')
            except Exception as x:
                import traceback;print('ERR',n,t,traceback.format_exc()[-700:],flush=True)
    import json;f=f'{out}/meta.json';m=json.load(open(f)) if os.path.exists(f) else {};m.update(META);json.dump(m,open(f,'w'));os._exit(0)
