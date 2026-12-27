"""Shared character kit: skeleton, body, hands, Children's Service outfit, trainers, eyes, brows, mouth, fur."""
from sdf import *
from scipy.spatial import cKDTree
C=hexc
BLUE,NAVY,YEL,RED,WHITE=C('#1E50C8'),C('#173A92'),C('#FFC020'),C('#E0252B'),C('#F3F4F8')
def world(P,o,R): return P@R.T+V(*o)
def local(P,o,R): return (P-V(*o))@R
BASE=dict(hipw=.15,leg=(.2,.2),legr=(.15,.13,.115),hipz=.05,torso=.5,tr=(.25,.262,.205),flat=.9,shw=.235,shz=.45,arm=(.21,.2),armr=(.1,.1,.095),hand=1.12,
  neck=(.52,.13),headup=.42,headf=-.02,shoe=1.,shorts=True,sleeve=.72,shirt_hem=.03,shirt_pad=.03,smooth=False,logo=(.36,-.02,.27),foot=True)
# arms: (out, forward, up) from the shoulder; legs: (out, forward, up) from the hip
REL=dict(u=(.52,.02,-.85),f=(.22,.3,-.93),h='relax',t=(-.3,.9,0))
STAND=dict(L=REL,R=REL,l=dict(u=(.1,0,-1),f=(.03,-.02,-1),yaw=14,p=0),r=dict(u=(.1,0,-1),f=(.03,-.02,-1),yaw=14,p=0),lean=(0,0,0),pel=(0,0,0),head=(0,0,0))
def skeleton(D,p):
    """joint positions; the lowest shoe stands on the ground"""
    J={};Rp=rot(*p['pel']);Rt=Rp@rot(*p['lean']);J['Rp'],J['Rt']=Rp,Rt;o=V(0,0,0);J['pelvis']=o
    for s,a,l in((1,'L','l'),(-1,'R','r')):
        A=p[a];sh=o+Rt@V(s*D['shw'],0,D['shz']);d=lambda v:nrm(Rt@V(s*v[0],-v[1],v[2]))
        el=sh+d(A['u'])*D['arm'][0];wr=el+d(A['f'])*D['arm'][1];Hz=d(A.get('hz',A['f']));Hx=d(A['t']);Hx=nrm(Hx-Hz*(Hx@Hz));Hy=-s*np.cross(Hz,Hx)
        J[a]=dict(sh=sh,el=el,wr=wr,H=np.stack([Hx,Hy,Hz],1).astype(F),h=A['h'],s=s)
        G=p[l];e=lambda v:nrm(Rp@V(s*v[0],-v[1],v[2]));hp=o+Rp@V(s*D['hipw'],0,-D['hipz']);kn=hp+e(G['u'])*D['leg'][0];an=kn+e(G['f'])*D['leg'][1]
        J[l]=dict(hp=hp,kn=kn,an=an,s=s,Rf=Rp@rot(0,0,s*G['yaw'])@rot(G['p'],0,0)@rot(0,s*G.get('roll',0),0))
    nk=o+Rt@V(0,0,D['neck'][0]);J['nk']=nk;J['Rh']=Rt@rot(*p['head']);J['hd']=nk+Rt@V(0,D['headf'],0)*1+J['Rh']@V(0,0,D['headup'])
    return J
def hand(P,h):
    X=[-.066,-.022,.022,.066]
    if h=='fist' or h=='thumb':
        d=ell(P,(0,0,.072),(.104,.09,.098))
        for x in X: e=1-(x/.066)**2;d=smin(d,chain(P,[(x*.94,.035,.112+.03*e),(x*.96,-.055,.118+.028*e),(x*.94,-.078-.006*e,.055)],[.036,.038,.035]),.02)
        t=[(.075,-.02,.04),(.055,-.105,.085),(-.02,-.118,.095)] if h=='fist' else [(.06,-.02,.06),(.15,-.03,.085),(.215,-.02,.08)]
        return smin(d,chain(P,t,[.04,.04,.036] if h=='fist' else [.045,.045,.042]),.016)
    if h=='open':
        d=ell(P,(0,0,.07),(.088,.048,.09))
        for x,z in zip(X,(.215,.25,.25,.22)): d=smin(d,cone(P,(x*.95,0,.11),(x*1.95,-.012,z),.034,.032),.022)
        return smin(d,cone(P,(.055,0,.045),(.15,-.012,.115),.037,.034),.03)
    d=ell(P,(0,0,.07),(.086,.055,.09))
    for x in X: d=smin(d,chain(P,[(x,.005,.12),(x*1.05,-.025,.19),(x*1.02,-.08,.205)],[.036,.035,.031]),.014)
    return smin(d,chain(P,[(.06,-.01,.04),(.098,-.05,.1),(.075,-.085,.145)],[.037,.035,.031]),.02)
def torso_l(D,q):
    q=q*V(1,1/D['flat'],1);a,b,c=D['tr'];T=D['torso']
    return chain(q,[(0,0,.06),(0,-.02*b/.26,T*.36),(0,0,T*.84)],[a,b,c],.05)*.95
def body(D,J):
    def f(P):
        d=torso_l(D,local(P,J['pelvis'],J['Rt']));d=smin(d,cone(P,J['pelvis']+J['Rt']@V(0,0,D['shz']),J['nk']+J['Rt']@V(0,0,.05),D['neck'][1]*1.05,D['neck'][1]),.05)
        a,b,c=D['armr'];hs=D['hand']
        for k in 'LR':
            A=J[k];e=chain(P,[A['sh'],A['el'],A['wr']],[a,b,c],.03);e=smin(e,hand(local(P,A['wr']-A['H']@V(0,0,.01),A['H'])/hs,A['h'])*hs,.03);d=smin(d,e,.03)
        a,b,c=D['legr']
        for k in 'lr':
            A=J[k];d=smin(d,chain(P,[A['hp'],A['kn'],A['an']],[a,b,c],.03),.04)
        return d
    return f
def shirt(D,J):
    pad=D['shirt_pad'];hem=D['shirt_hem']
    def f(P,parts=False):
        q=local(P,J['pelvis'],J['Rt']);fl=1+.10*step(.3,.0,q[...,2]);d=torso_l(D,q/V(1,1,1))-pad-.03*step(.32,.0,q[...,2])
        tb=d*1.;sl=[]
        for k in 'LR':
            A=J[k];u=nrm(A['el']-A['sh']);L=D['arm'][0]*D['sleeve'];e=cone(P,A['sh']-u*.03,A['sh']+u*(L+.05),D['armr'][0]+pad+.012,D['armr'][0]+pad+.03)
            t=(P-A['sh'])@u;e=smax(e,t-L,.012);sl.append((L-t,e-tb));d=smin(d,e,.055)
        # soft folds under the arms and across the belly
        w=.006*noise(q*V(1,1,1.6),11,3)*step(.05,.16,np.abs(q[...,0]))+.0035*noise(q*V(1,1,2.4),17,5)
        d=d+w
        d=smax(d,hem-q[...,2]-.012*np.sin(np.arctan2(q[...,0],-q[...,1])*3),.014)
        nb=J['pelvis']+J['Rt']@V(0,-.02,D['shz']);nt=J['nk']+J['Rt']@V(0,-.03,.3);col=cone(P,nb+J['Rt']@V(0,0,.04),nt,D['neck'][1]+.018,D['neck'][1]+.09)
        d=smax(d,-col,.012)
        return (d,q,sl,col) if parts else d
    return f
def trims(sl,col):
    """signed distances of the coloured edges; the shader cuts them sharp"""
    a=np.minimum(*[np.maximum(t-.034,x*2) for t,x in sl]);b=np.minimum(*[np.maximum(t-.056,x*2) for t,x in sl]);return np.stack([np.minimum(a,col-.029),np.minimum(b,col-.0435),np.full(len(col),1,F)],1).astype(F)
def paint(c,g): c=mix(c,YEL,1-step(-.003,.003,g[:,1]));c=mix(c,RED,1-step(-.003,.003,g[:,2]));return mix(c,BLUE,1-step(-.003,.003,g[:,0]))
def shirtcol(D,S):
    def f(P):
        d,q,sl,col=S(P,True);c=np.tile(WHITE,(len(P),1))
        g=trims(sl,col)
        hz=q[...,2]-D['shirt_hem']-.012*np.sin(np.arctan2(q[...,0],-q[...,1])*3);return c*(1-.22*np.exp(-((hz-.034)/.004)**2))[:,None],g
    return f
def shorts(D,J):
    L=D.get('shortL',.95)
    def f(P,parts=False):
        q=local(P,J['pelvis'],J['Rp']);d=ell(q*V(1,1/D['flat'],1),(0,0,.05),(D['tr'][0]+.03,D['tr'][0]+.03,D['tr'][0]+.012));o=[]
        for k in 'lr':
            A=J[k];u=nrm(A['kn']-A['hp']);l=D['leg'][0]*L;e=cone(P,A['hp']-u*.02,A['hp']+u*(l+.05),D['legr'][0]+.034,D['legr'][0]+.05);t=(P-A['hp'])@u;e=smax(e,.004-q[...,0]*A['s']-9*step(.05,-.12,q[...,1]*0+1),.012) if 0 else e
            e=smax(e,t-l,.012);o.append((t,l,A,u));d=smin(d,e,.028)
        # the gap between the legs
        if all(((J[k]['kn']-J[k]['hp'])@J['Rp'])[2]<-.68*D['leg'][0] for k in'lr'):
            m=(J['l']['kn']+J['r']['kn'])/2;n0=J['pelvis']-J['Rp']@V(0,0,D['tr'][0]*.78);ax=nrm(J['l']['kn']-J['r']['kn']);w=P-n0;dn=nrm(m-n0+V(0,0,-.05));h=w@dn;d=smax(d,-(np.abs(w@ax)-.012-.10*np.maximum(h,0)+3*np.maximum(-h,0)),.02)
        d=d+.005*noise(P,14,9)
        return (d,q,o) if parts else d
    return f
def shortscol(D,J,S):
    def f(P):
        d,q,o=S(P,True);c=np.tile(BLUE,(len(P),1));G=np.full((len(P),3),1,F)
        for t,l,A,u in o:
            x=nrm(J['Rp']@V(A['s'],0,0));x=nrm(x-u*(x@u));y=np.cross(u,x);r=P-A['hp'];sx=r@x;sy=r@y;m=step(.01,.04,sx)*step(.01,.04,q[...,0]*A['s'])
            a=np.abs(sy+.02);k=np.maximum(.025-sx,.025-q[...,0]*A['s']);G[:,1]=np.minimum(G[:,1],np.maximum(a-.045,k));G[:,2]=np.minimum(G[:,2],np.maximum(a-.018,k))
            c=c*(1-.25*np.exp(-((l-t-.035)/.004)**2)*(q[...,0]*A['s']>0))[:,None]
        return c,G
    return f
# ---- trainers (local: toe towards -Y, ankle above the origin, sole at z=0)
def shoe(P,parts=False):
    x,y,z=P[...,0],P[...,1],P[...,2]
    p2=cone(np.stack([x,y,0*x],-1),(0,.105,0),(-.012,-.165,0),.098,.128)
    sole=smax(p2-.008*step(.0,.05,z),np.abs(z-.034)-.034,.022)
    up=smin(ell(P,(-.008,-.15,.075),(.118,.135,.088)),cone(P,(0,.01,.09),(0,.085,.155),.108,.098),.07)
    up=smin(up,ell(P,(0,.12,.1),(.092,.085,.12)),.03)
    ank=cone(P,(0,.07,.16),(0,.075,.4),.076,.086);up=smax(up,z-(.235+.2*step(.0,.16,y)*0+.03*step(-.02,.1,-y)),.02);up=smax(up,-ank,.012)
    ton=box(P,(0,-.045,.225),(.05,.016,.075),.014,rot(-28));lac=9.
    for i in range(3):
        c=V(0,-.105+.042*i,.165+.024*i);lac=np.minimum(lac,chain(P,[c+V(-.068,.018,-.022),c+V(-.02,-.012,.012),c+V(.02,-.012,.012),c+V(.068,.018,-.022)],[.011]*4,.004))
    col=torus(P,(0,.072,.232),.085,.02);up=smax(up,.03-z,.01)
    d=np.minimum.reduce([sole,up,ton,lac,col]);d=smin(np.minimum.reduce([sole,ton,lac,col]),up,.006)
    return (d,sole,up,ton,lac,col,p2) if parts else d
def shoecol(P):
    d,sole,up,ton,lac,col,p2=shoe(P,True);x,y,z=P[...,0],P[...,1],P[...,2];n=len(P);c=np.tile(YEL,(n,1));t=y+.35*z;w=.0028
    c=mix(c,WHITE,1-step(-.155-w,-.155+w,t));c=mix(c,BLUE,band(t,-.155,-.09));c=mix(c,RED,band(t,.0,.075));c=mix(c,BLUE,step(.13-w,.13+w,t))
    m=np.argmin(np.stack([sole,up,ton,lac,col]),0)
    c=np.where((m==0)[:,None],mix(np.tile(NAVY,(n,1)),WHITE,step(.022,.030,z)),c);c=np.where((m==2)[:,None],BLUE,c);c=np.where(((m==2)&(z>.245)&(np.abs(x)<.03)&(y<-.02))[:,None],RED,c)
    c=np.where((m==3)[:,None],WHITE,c);c=np.where((m==4)[:,None],YEL,c);return c
_sh=None
def handmask(P,A,D,o=.014): hs=D['hand'];return 1-step(o*.6,o,hand(local(P,A['wr']-A['H']@V(0,0,.01),A['H'])/hs,A['h'])*hs)
def shoes(D,J,out):
    global _sh
    if _sh is None:
        v,t=mesh(shoe,(-.17,-.32,-.02),(.17,.24,.33),.0040);_sh=(v,t,shoecol(v))
    v,t,c=_sh
    for k in 'lr':
        A=J[k];s=A['s'];w=v*V(s,1,1);tt=t if s>0 else t[:,::-1];k_=D['shoe'];o=A['an']-A['Rf']@V(0,.07*k_,.2*k_)
        out.append(dict(name='shoe',v=world(w*k_,o,A['Rf']),f=tt,col=c,mat='shoe'))
        if D['legr'][2]<.1:
            q=D['legr'][2]+.014;r=.082*k_;sk=lambda P:smax(chain(P,[(0,.07*k_,.13*k_),(0,.073*k_,.235*k_),(0,.075*k_,.30*k_)],[r,r,q],.02)+.003*np.sin(np.arctan2(P[:,0],P[:,1]-.073*k_)*22),P[:,2]-.325*k_,.012)
            a,b=mesh(sk,(-.12,-.06,.08),(.12,.2,.36),.0065);out.append(dict(name='sock',v=world(a,o,A['Rf']),f=b,col=np.tile(WHITE,(len(a),1)),g=np.stack([np.ones(len(a)),np.abs(a[:,2]/k_-.293)-.008,np.ones(len(a))],1).astype(F),mat='cloth',uv=np.full((len(a),2),-1,F)))
# ---- face
def eye(out,Rh,hd,c,r,yaw,g,opn,low,skin,iris,big=1.,tilt=0,lash=C('#1A0D08'),ir=.62,white=C('#FFFFFF')):
    """c = centre in head space, r = radii, g = gaze (-1..1), opn/low = lids"""
    Re=rot(0,0,yaw);n=96;th=np.linspace(0,np.pi,n+1);ph=np.linspace(0,2*np.pi,2*n+1)[:-1]
    T,H=np.meshgrid(th,ph,indexing='ij');q=np.stack([np.sin(T)*np.cos(H),-np.cos(T),np.sin(T)*np.sin(H)],-1).reshape(-1,3).astype(F)
    m=2*n;i,j=np.meshgrid(np.arange(n),np.arange(m),indexing='ij');a=i*m+j;b=i*m+(j+1)%m;f=np.concatenate([np.stack([a,b,b+m],-1),np.stack([a,b+m,a+m],-1)]).reshape(-1,3)
    # the iris is a disc on the ball, centred on the gaze: turn the ball so its pole looks there
    G=nrm(V(g[0]*.42,-1,g[1]*.42));pole=V(0,-1,0);ax=np.cross(pole,G);sn=np.linalg.norm(ax);
    if sn>1e-4:
        ax=ax/sn;cs=float(pole@G);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]],F);RR=np.eye(3,dtype=F)+K*sn+K@K*(1-cs);q=(q@RR.T).astype(F)
    rad=np.repeat(np.sin(th),m)*np.where(np.repeat(th,m)<np.pi/2,1,9);rad=rad/(ir*big)
    col=np.tile(white,(len(q),1))*1.;ang=q[:,2]
    ib=mix(iris*.55,iris*1.5,step(.3,-.6,ang)*1.);col=np.where((rad<1)[:,None],iris*.18,col);col=np.where((rad<.92)[:,None],ib,col);col=np.where((rad<.66)[:,None],C('#050303'),col)
    r=V(*r);cc=V(*c);out.append(dict(name='eye',v=world(q*r@Re.T+cc,hd,Rh),f=f[:,::-1],col=col.astype(F),mat='eye'))
    for (dx,dz,s) in((-.2,.3,.17),(.2,-.24,.075)):
        p=nrm(G+V(dx*ir*1.5,0,dz*ir*1.4));bv,bf=ico();out.append(dict(name='glint',v=world(((p*r*.985)+bv*V(1,.35,1)*r[0]*s*big)@Re.T+cc,hd,Rh),f=bf,col=np.ones_like(bv),mat='glint'))
    rz=r[2]
    def lid(P,sgn,lim,k):
        q=(P-cc)@Re;e=ell(q,(0,0,0),r+.013);h=(q[:,2]*sgn-lim*rz)+(.30 if sgn>0 else -.35)*(q[:,0]**2)/r[0]
        return smax(smax(e,-ell(q,(0,0,0),r+.001),.004),-h,.006),h
    for sgn,lim in((1,opn),(-1,low)):
        if lim>.97: continue
        fn=lambda P:lid(P,sgn,lim,0)[0]
        v,f=mesh(fn,cc-r-.03,cc+r+.03,.0045)
        if len(v)<9: continue
        h=lid(v,sgn,lim,0)[1];sk=skin(v);cl=np.where((h<(.013 if sgn>0 else .006))[:,None],lash if sgn>0 else sk*.5,sk*.9)
        out.append(dict(name='lid',v=world(v,hd,Rh),f=f,col=cl.astype(F),mat='skin'))
_ico=None
def ico():
    global _ico
    if _ico is None: _ico=mesh(lambda P:sph(P,(0,0,0),1.),(-1.2,)*3,(1.2,)*3,.16)
    return _ico
def brow(out,f,Rh,hd,x,z,w,arch,tilt,s,col,th=.018,off=.004):
    pts=[]
    T=np.linspace(-1,1,9);Y=np.array([front(f,s*(x+t*w),z+arch*(1-t*t)+tilt*t) for t in T]);fy=np.polyval(np.polyfit(T,Y[:,1],2),T);fy=np.minimum(fy,np.polyval(np.polyfit(T,Y[:,1],1),T)+.01)
    pts=[V(p[0],q-off,p[2]) for p,q in zip(Y,fy)];rr=[th*max(.35,(1-.35*t*t-.25*max(t,0)**2)) for t in T]
    fn=lambda P:chain(P,pts,rr,.01);p=np.array(pts);v,t=mesh(fn,p.min(0)-.04,p.max(0)+.04,.006)
    out.append(dict(name='brow',v=world(v,hd,Rh),f=t,col=np.tile(col,(len(v),1)),mat='skin',fur=.018))
def mouth2d(P,m):
    x=P[...,0]/m['w'];x2=np.minimum(x*x,1.6);up=m['z']+m['smile']*x2+m.get('cu',0)*(1-x2);lo=up-m['open']*np.sqrt(np.maximum(1-x2,0))-.006
    z=P[...,2];return np.maximum(np.maximum(z-up,lo-z)*.8,(np.abs(x)-1)*m['w']),up,lo
def carve(d,P,m,depth=.10,yb=0.):
    """open mouth cut into the shape; returns new distance and an 'inside' mask"""
    e,up,lo=mouth2d(P,m);c=np.maximum(np.maximum(e,-d-depth),P[...,1]-yb);return smax(d,-c,.012),c
def closed(out,base,Rh,hd,m,col=C('#3A170E'),th=.0075):
    pts=[front(base,t*m['w'],m['z']+m['smile']*t*t)+V(0,-.001,0) for t in np.linspace(-1,1,11)];pts=[pts[0]+V(-.012,0,.01)]+pts+[pts[-1]+V(.012,0,.01)]
    p=np.array(pts);v,f=mesh(lambda P:chain(P,pts,[th*.7]+[th]*(len(pts)-2)+[th*.7],.004),p.min(0)-.03,p.max(0)+.03,.0045);out.append(dict(name='lips',v=world(v,hd,Rh),f=f,col=np.tile(col,(len(v),1)),mat='skin'))
def mouthparts(out,base,Rh,hd,m,teeth=True,tongue=C('#E2434B'),yb=0,bounds=None,tw=.62,buck=False):
    if m['open']<.03: return
    lo=(-m['w']*1.1,-.75,m['z']-m['open']-.08);hi=(m['w']*1.1,yb+.02,m['z']+abs(m['smile'])+.08)
    if teeth:
        def t(P):
            e,up,_=mouth2d(P,m);d=base(P);k=.008+.02*min(1.2,m['w']/.13) if not buck else .06
            s=np.maximum(np.maximum(-d-.034,d+.013),np.maximum(up-k-P[...,2],P[...,2]-up-.02));s=np.maximum(s,np.abs(P[...,0])-m['w']*(tw if not buck else .24))
            if buck: s=np.maximum(s,.004-np.abs(P[...,0]))
            return smax(s,np.maximum(e-.015,P[...,1]-yb),.006)
        v,f=mesh(t,lo,hi,.007)
        if len(v)>9: out.append(dict(name='teeth',v=world(v,hd,Rh),f=f,col=np.tile(C('#FFFDF6'),(len(v),1)),mat='gloss'))
    p=front(base,0,m['z']-m['open']*.72);w=m['w'];tz=m['z']-m['open']*.98
    fn=lambda P:smax(np.maximum(ell(P,(0,p[1]+.085,tz+.012),(w*.62,.085,m['open']*.46+.012)),-ell(P,(0,p[1]+.05,tz+m['open']*.52+.03),(.006,.08,.03))),mouth2d(P,m)[0]-.01,.01)
    v,f=mesh(fn,lo,hi,.007)
    if len(v)>9: out.append(dict(name='tongue',v=world(v,hd,Rh),f=f,col=np.tile(tongue,(len(v),1)),mat='gloss'))
MOUTH=C('#4A0A12')
def bead(out,Rh,hd,fn,lo,hi,col,mat='gloss',h=.007,name='nose',fur=0):
    v,f=mesh(fn,lo,hi,h);c=col(v) if callable(col) else np.tile(col,(len(v),1));out.append(dict(name=name,v=world(v,hd,Rh),f=f,col=c.astype(F),mat=mat,fur=fur))
# ---- fur
def fur(rng,v,f,n_,col,length,flow,dens,lift=.42,clump=.16,rad=.0025,keep=None,K=4,curl=0.,jit=.09):
    a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]];ar=np.linalg.norm(np.cross(b-a,c-a),axis=1)/2;N=int(ar.sum()*dens)
    i=rng.choice(len(f),N,p=ar/ar.sum());u=rng.random((N,2));m=u.sum(1)>1;u[m]=1-u[m];w=np.stack([1-u.sum(1),u[:,0],u[:,1]],1).astype(F)
    tri=f[i];P=(v[tri]*w[...,None]).sum(1);N_=nrm((n_[tri]*w[...,None]).sum(1));L=length(P) if callable(length) else np.full(N,length,F)
    ok=L>.0085
    if keep is not None: ok&=keep(P)
    P,N_,L,tri,w=P[ok],N_[ok],L[ok],tri[ok],w[ok];cc=(col[tri]*w[...,None]).sum(1);fl=flow(P,N_);fl=nrm(fl-N_*(fl*N_).sum(1)[:,None]);M=len(P)
    if M<8: return None
    d=nrm(N_*lift+fl*(1-lift*.4)+rng.normal(0,.13,(M,3)));L=L*rng.uniform(.65,1.1,M);t=np.linspace(0,1,K,dtype=F)[None,:,None]
    X=P[:,None]-N_[:,None]*.004+(N_*lift*.9)[:,None]*L[:,None,None]*t+fl[:,None]*L[:,None,None]*t**1.5+rng.normal(0,.1,(M,1,3))*L[:,None,None]*t
    if curl: ph=rng.uniform(0,6.3,(M,1,1));s=np.cross(N_,fl)[:,None];X=X+curl*L[:,None,None]*(s*np.sin(t*7+ph)+fl[:,None]*np.cos(t*7+ph))*t
    if clump:
        g=rng.choice(M,max(4,M//22),replace=False);_,k=cKDTree(P[g]).query(P);X=X+(X[g][k]-X)*(clump*t**1.4)
    cc=cc*np.exp(rng.normal(0,jit,(M,1)));return dict(P=X.astype(F),col=np.clip(cc,0,1).astype(F),rad=rad)
