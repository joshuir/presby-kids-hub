from kit import *
import copy
EX=dict(
 smile=dict(open=.75,smile=1.,cu=0,eye=.90,low=.99,g=(0,0),br=0,bt=(0,0),w=1.,big=1.),
 happy=dict(open=1.,smile=1.25,cu=0,eye=.93,low=.60,g=(0,.12),br=.028,bt=(0,0),w=1.08,big=1.),
 excited=dict(open=1.45,smile=1.1,cu=0,eye=.99,low=.99,g=(0,.1),br=.05,bt=(0,0),w=1.12,big=1.1),
 thinking=dict(open=0,smile=.35,cu=0,eye=.72,low=.95,g=(-.75,.75),br=.01,bt=(.05,-.012),w=.62,big=.96),
 surprised=dict(open=1.25,smile=-.12,cu=.02,eye=.99,low=.99,g=(0,.03),br=.075,bt=(0,0),w=.52,big=.8))
class Animal:
    swim=False;name='';D={};fur=True;dens=100000;skinmat='skin'
    mouth=dict(w=.145,z=-.165,open=.12,smile=.055);yb=-.12
    eyes=dict(x=.122,z=.085,r=(.08,.062,.106),yaw=14,iris='#4A2310',sink=.034)
    brows=dict(x=.13,z=.215,w=.062,arch=.018,tilt=-.012,col='#2A150C',th=.017)
    def __init__(s): s.d={**BASE,**s.D}
    def m(s,e): 
        x=EX[e];q=s.mouth;return dict(w=q['w']*x['w'],z=q['z']+(.012 if e=='surprised' else 0),open=q['open']*x['open'],smile=q['smile']*x['smile'],cu=x['cu'])
    dep=.10
    def cut(s,d,P,m): return carve(d,P,m,depth=s.dep,yb=s.yb) if m['open']>.01 else (d,np.full(len(P),9,F))
    def lip(s,v,m): return (mouth2d(v,m)[0]<.007)&(v[:,1]<s.yb) if m['open']>.01 else np.zeros(len(v),bool)
    mp={}
    def bits(s,out,base,Rh,hd,m): mouthparts(out,base,Rh,hd,m,yb=s.yb,**s.mp) if m['open']>.01 else closed(out,base,Rh,hd,m)
    # overridden per animal
    def head(s,P,m): raise NotImplementedError
    def headcol(s,P): raise NotImplementedError
    def headlen(s,P): return np.full(len(P),.017,F)
    def bodycol(s,P,J): return np.tile(C(s.base),(len(P),1))
    def bodylen(s,P,J): return np.full(len(P),.019,F)
    def headflow(s,P,N): return P-V(0,-.5,-.02)+V(0,.0,-.12)
    def extras(s,out,J,e,hair): pass
    def face(s,out,J,e,base): pass
    hb=((-.5,-.62,-.42),(.5,.45,.55));hh=.0085
    def build(s,pose,e='smile',seed=1,quality=1.):
        D=s.d;J=skeleton(D,pose);out=[];hair=[];rng=np.random.default_rng(seed);s.rng=rng;s.J=J
        S=shirt(D,J);T=shorts(D,J) if D['shorts'] else None
        # head
        m=s.m(e);base=lambda P:s.head(P,m);s.hbase=base;x=EX[e];hd=J['hd'];hs=D.get('hscale',1.);J['Rh']=J['Rh']*hs;Rh=J['Rh'];s.hl=lambda P:local(P,hd,Rh)/hs**2
        E=s.eyes;ec=[]
        for sd in(1,-1): p=front(base,sd*E['x'],E['z']);ec.append(p+rot(0,0,sd*E['yaw'])@V(0,E['sink'],0))
        r=V(*E['r'])
        full=lambda P:s.cut(base(P),P,m)[0]
        v,f=mesh(full,*s.hb,s.hh*quality)
        ey=np.minimum(*[ell(v,c,r,rot(0,0,sd*E['yaw'])) for c,sd in zip(ec,(1,-1))]);dep=-base(v);ins=(dep>.011)&(s.cut(base(v),v,m)[1]<.013)
        c=s.headcol(v).astype(F);op_=m['open']>.01;e2=mouth2d(v,m)[0] if op_ else np.full(len(v),1.);cc=c*(1-.62*(1-step(.0,.010,e2))*(v[:,1]<s.yb)*(s.lip(v,m).any()))[:,None];cv=s.cut(base(v),v,m)[1];k_=np.stack([ey-.0095,np.maximum(.0085-dep,cv-.014),np.ones(len(v))],1).astype(F);c=cc
        cc=c;out.append(dict(name='head',v=world(v,hd,Rh),f=f,col=cc.astype(F),k=k_,mat=s.skinmat))
        nh=grad(full,v,.004)
        for sd,c0 in zip((1,-1),ec):
            gx=x['g'][0]*1.;eye(out,Rh,hd,c0,E['r'],sd*E['yaw'],(gx-sd*(E.get('in',.16)),x['g'][1]),x['eye'],x['low'],s.headcol,C(E['iris']),x['big'],ir=E.get('ir',.66))
            b=s.brows
            if b: brow(out,base,Rh,hd,b['x'],b['z']+.012+b.get('k',1.)*(x['br']+(x['bt'][0] if sd>0 else x['bt'][1])),b['w'],b['arch']+x['br']*.12,b['tilt'],sd,C(b['col']),b['th'],off=b.get('off',.013))
        s.bits(out,base,Rh,hd,m)
        s.ec=ec
        s.face(out,J,e,base)
        s.nh,s.ec,s.full=nh,ec,full
        if s.swim: return s.swimbody(pose,J,out,hair,x)
        # body
        B=body(D,J);pts=np.array([J['pelvis'],J['nk']]+[J[k][q] for k in'LR' for q in('sh','el','wr')]+[J[k]['wr']+J[k]['H']@V(0,0,.25) for k in'LR']+[J[k][q] for k in'lr' for q in('hp','kn','an')]);lo,hi=pts.min(0)-.32,pts.max(0)+.32;hi[2]=max(hi[2],J['nk'][2]+.1)
        vb,fb=mesh(B,lo,hi,.0105*quality);cb=s.bodycol(vb,J).astype(F);out.append(dict(name='body',v=vb,f=fb,col=cb,mat=s.skinmat));nb=grad(B,vb,.004)
        v,t=mesh(S,lo-.1,hi+.1,.0085*quality);q=local(v,J['pelvis'],J['Rt']);lw,lx,lz=D['logo'];lh=lw*1.057;uv=np.stack([(q[:,0]-lx)/lw+.5,(q[:,2]-lz)/lh+.5],1);uv[:,0]+=np.where(q[:,1]>-.02,np.sign(q[:,0]+1e-6)*6,0);uv[:,1]+=np.where((q[:,1]>-.02)&(np.abs(q[:,0])<lw*.7),9,0)
        out.append(dict(name='shirt',v=v,f=t,**colg(shirtcol(D,S)(v)),mat='cloth',uv=uv))
        if T is not None: v,t=mesh(T,lo,hi,.009*quality);out.append(dict(name='shorts',v=v,f=t,**colg(shortscol(D,J,T)(v)),mat='cloth',uv=np.full((len(v),2),-1,F)))
        if D['foot']: shoes(D,J,out)
        s.extras(out,J,e,hair)
        if s.fur:
            keep=lambda P:(np.minimum(*[ell(P,c,r,rot(0,0,sd*E['yaw'])) for c,sd in zip(ec,(1,-1))])>.022)&(s.cut(base(P),P,m)[1]>.012)
            h=fur(rng,s.hl(out[0]['v']).astype(F),f_of(out,'head'),nh,s.headcol(s.hl(out[0]['v']).astype(F)).astype(F),s.headlen,s.headflow,s.dens,keep=keep)
            if h: h['P']=world(h['P'].reshape(-1,3),hd,Rh).reshape(h['P'].shape).astype(F);hair.append(h)
            sf=[]
            for k in'lr': A=J[k];sf.append((A['an']-A['Rf']@V(0,.07*D['shoe'],.2*D['shoe']),A['Rf'],A['s']))
            def kb(P):
                o=S(P)>.004
                if T is not None:o&=T(P)>.004
                if D['foot']:
                    for a,R,sg in sf:o&=shoe(local(P,a,R)/D['shoe']*V(sg,1,1))>.004
                o&=(base(s.hl(P))>.0);return o
            bones=[(J[k][a],J[k][b]) for k in'LR' for a,b in(('sh','el'),('el','wr'))]+[(J[k]['wr'],J[k]['wr']+J[k]['H'][:,2]*.2) for k in'LR']+[(J[k][a],J[k][b]) for k in'lr' for a,b in(('hp','kn'),('kn','an'))]+[(J['nk'],J['pelvis'])]
            def fl(P,N):
                d=np.stack([cone(P,a,b,.0,.0) for a,b in bones],1);k=d.argmin(1);return np.array([nrm(b-a) for a,b in bones])[k]+V(0,0,-.25)
            h=fur(rng,vb,fb,nb,cb,lambda P:s.bodylen(P,J),fl,s.dens*.8,keep=kb);hair.append(h) if h else 0
        for o in out:
            if o.get('fur'): pass
        # stand on the ground
        z=min(o['v'][:,2].min() for o in out if o['name'] in('shoe','ground')) if any(o['name'] in('shoe','ground') for o in out) else min(o['v'][:,2].min() for o in out)
        for o in out:o['v']=(o['v']-V(0,0,z)).astype(F)
        for h in hair:h['P']=h['P']-V(0,0,z)
        return out,hair
def colg(x): return dict(col=x[0].astype(F),g=x[1].astype(F))
def s_local(v,o,R): return local(v,o,R).astype(F)
def f_of(out,n): return [o for o in out if o['name']==n][0]['f']
def ears(P,x,y,z,r,yaw=20,dish=.03,off=.3,flat=.45,tilt=0):
    d=None
    for s in(1,-1):
        q=(P-V(s*x,y,z))@rot(0,s*tilt,s*yaw);e=np.maximum(ell(q,(0,0,0),(r,r*flat,r)),0*q[:,0]-9);e=smax(e,-ell(q,(0,-r*.42,-.0),(r*.7,r*.36,r*.7)),.02);d=e if d is None else np.minimum(d,e)
    return d
def earin(P,x,y,z,r,yaw=20,tilt=0,k=.68):
    m=np.zeros(len(P),bool)
    for s in(1,-1):q=(P-V(s*x,y,z))@rot(0,s*tilt,s*yaw);m|=(np.hypot(q[:,0],q[:,2])<r*k)&(q[:,1]<-.0)&(q[:,1]>-r)
    return m
class Bear(Animal):
    name='bear';base='#B4622A';dark='#94491C';cream='#F0C78E'
    def head(s,P,m):
        d=ell(P,(0,0,.02),(.35,.315,.33));x=np.abs(P[:,0]);Q=np.stack([x,P[:,1],P[:,2]],-1)
        d=smin(d,ell(Q,(.17,-.05,-.13),(.2,.2,.17)),.12);d=smin(d,ell(P,(0,-.255,-.105),(.185,.17,.12)),.07);d=smin(d,ell(P,(0,-.2,-.2-m['open']*.35),(.165,.15,.085)),.06)
        d=smin(d,ears(P,.275,.03,.3,.125),.04)
        for a,b in(((0,-.03,.32),(-.05,-.07,.42)),((.03,-.02,.32),(.045,-.05,.41)),((-.03,-.02,.32),(0,-.06,.44))): d=smin(d,cone(P,a,b,.035,.006),.03)
        return d
    def headcol(s,P):
        c=np.tile(C(s.base),(len(P),1));x=P[:,0]
        mz=np.minimum(ell(P,(0,-.31,-.1),(.198,.17,.118)),ell(P,(0,-.25,-.21),(.185,.17,.12)));c=mix(c,C(s.cream),step(.012,-.012,mz)*(P[:,1]<-.12))
        c=mix(c,C('#D98A72'),1.*earin(P,.275,.03,.3,.125));c=mix(c,C(s.dark),.5*step(.12,.4,P[:,1])+0.);l=(np.abs(x)<.0045)&(P[:,1]<-.3)&(P[:,2]<-.05)&(P[:,2]>-.17);c=np.where(l[:,None],C('#5A3018'),c);return c
    def headlen(s,P):
        L=np.full(len(P),.019,F);L=L+.03*step(.18,.33,np.abs(P[:,0]))*step(.02,-.12,P[:,2]);mz=ell(P,(0,-.3,-.13),(.2,.19,.16));L=np.where(mz<0,.009,L);L=np.where(earin(P,.275,.03,.3,.125),.008,L);return L.astype(F)
    def bodycol(s,P,J): return np.tile(C(s.base),(len(P),1))*(.92)
    def face(s,out,J,e,base):
        p=front(base,0,-.035);bead(out,J['Rh'],J['hd'],lambda P:smin(ell(P,p+V(0,.012,.004),(.078,.05,.045)),ell(P,p+V(0,.012,-.022),(.045,.045,.04)),.03),p-.13,p+.13,C('#22120D'))
    def extras(s,out,J,e,hair):
        import zoo;zoo.part(out,hair,s,lambda P:sph(P,(0,0,0),.07),(-.1,)*3,(.1,)*3,.01,C(s.base),name='tail',length=.03,flow=lambda P,N:np.tile(V(0,.5,-1),(len(P),1)),o=J['pelvis']+J['Rp']@V(0,.27,.02),R=J['Rp'],lift=.8)

