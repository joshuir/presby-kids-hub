from animals import *
from animals import Animal,s_local
def part(out,hair,s,fn,lo,hi,h,col,mat='skin',name='part',length=0,flow=None,dens=60000,o=None,R=None,**k):
    """extra piece, furred if a length is given; fn in local space of (o,R)"""
    v,f=mesh(fn,lo,hi,h);c=(col(v) if callable(col) else np.tile(col,(len(v),1))).astype(F);W=(lambda p:world(p,o,R)) if o is not None else (lambda p:p)
    out.append(dict(name=name,v=W(v).astype(F),f=f,col=c,mat=mat))
    if length is not 0 and s.fur:
        q=fur(s.rng,v,f,grad(fn,v,.004),c,length if callable(length) else (lambda P:np.full(len(P),length,F)),flow,dens,**k)
        if q: q['P']=W(q['P'].reshape(-1,3)).reshape(q['P'].shape).astype(F);hair.append(q)
def absx(P): return np.stack([np.abs(P[:,0]),P[:,1],P[:,2]],-1)
def lashes(out,s,J,col=C('#1A0D08'),n=2):
    E=s.eyes;r=V(*E['r'])
    for sd,c in zip((1,-1),s.ec):
        Re=rot(0,0,sd*E['yaw']);pts=[]
        for i in range(n):
            a=np.radians(26+i*22);p=V(sd*np.cos(a)*r[0]*1.02,-.016,np.sin(a)*r[2]*1.0);q=p+V(sd*np.cos(a)*.03,-.016,np.sin(a)*.018+.008);pts.append((Re@p+c,Re@q+c))
        A=np.array(pts).reshape(-1,3);v,f=mesh(lambda P:np.minimum.reduce([cone(P,a,b,.0055,.0012) for a,b in pts]),A.min(0)-.02,A.max(0)+.02,.0032)
        if len(v): out.append(dict(name='lash',v=world(v,J['hd'],J['Rh']),f=f,col=np.tile(col,(len(v),1)),mat='skin'))
def wedge(P,m,y0,z0,slope,k): # opening between two jaws: a wedge starting at y0
    t=y0-P[:,1];zc=z0-slope*t;h=m['open']*k*np.maximum(t,0)+.004;return np.maximum(np.abs(P[:,2]-(zc-h*.5))-h*.5-.002,-t)
# ------------------------------------------------------------------ LION
class Lion(Animal):
    name='lion';base='#F2A93A';cream='#F8DDA8';mane='#8E4318'
    D=dict(headup=.41,tr=(.225,.232,.215),shw=.25,armr=(.1,.1,.1),logo=(.33,0,.24))
    mouth=dict(w=.135,z=-.165,open=.125,smile=.055);eyes=dict(x=.105,z=.075,r=(.07,.058,.09),yaw=12,iris='#5A2E12',sink=.034);brows=dict(x=.112,z=.2,w=.056,arch=.016,tilt=-.012,col='#3A1D10',th=.016)
    def head(s,P,m):
        Q=absx(P);d=ell(P,(0,0,.02),(.275,.27,.285));d=smin(d,ell(Q,(.13,-.07,-.11),(.15,.17,.14)),.1);d=smin(d,ell(P,(0,-.24,-.1),(.155,.18,.105)),.07);d=smin(d,cone(P,(0,-.12,.1),(0,-.32,-.02),.09,.075),.06)
        d=smin(d,ell(P,(0,-.19,-.2-m['open']*.35),(.14,.14,.08)),.05);return smin(d,ears(P,.225,-.04,.27,.092,28),.03)
    def headcol(s,P):
        c=np.tile(C(s.base),(len(P),1));mz=np.minimum(ell(P,(0,-.32,-.125),(.17,.17,.085)),ell(P,(0,-.24,-.21),(.15,.16,.1)));c=mix(c,C(s.cream),step(.014,-.014,mz)*(P[:,1]<-.1));c=mix(c,C('#D98A72'),1.*earin(P,.225,-.04,.27,.092,28))
        l=(np.abs(P[:,0])<.0045)&(P[:,1]<-.28)&(P[:,2]<-.05)&(P[:,2]>-.168);return np.where(l[:,None],C('#5A3018'),c)
    def headlen(s,P): return np.where(ell(P,(0,-.3,-.13),(.19,.2,.15))<0,.008,np.where(earin(P,.225,-.04,.27,.092,28),.004,.015)).astype(F)
    def face(s,out,J,e,base):
        p=front(base,0,-.045);bead(out,J['Rh'],J['hd'],lambda P:smin(ell(P,p+V(0,.014,.006),(.07,.05,.036)),ell(P,p+V(0,.012,-.024),(.034,.042,.034)),.03),p-.13,p+.13,C('#3A1D14'))
        for sd in(1,-1):
            for i in range(3):
                a=front(base,sd*(.105+.008*i),-.09-.03*i);b=a+V(sd*.13,-.03,.025-.028*i);v,f=mesh(lambda P:cone(P,a,b,.0032,.001),np.minimum(a,b)-.01,np.maximum(a,b)+.01,.0035)
                if len(v):out.append(dict(name='whisker',v=world(v,J['hd'],J['Rh']),f=f,col=np.tile(C('#6A4A2A'),(len(v),1)),mat='skin'))
    def extras(s,out,J,e,hair):
        T=[];r=np.random.default_rng(4)
        for ring,(y,rad,L,n) in enumerate(((.0,.27,.2,17),(.1,.28,.235,16),(.2,.24,.22,13),(.27,.14,.17,8))):
            for i in range(n):
                a=2*np.pi*(i+.5*(ring%2)+r.uniform(-.12,.12))/n;dn=max(0,-np.cos(a));up=max(0,np.cos(a));dx,dz=np.sin(a),np.cos(a);l=L*(1+.34*dn*(ring<2)+.12*up)*r.uniform(.88,1.12)
                if ring==0 and dn>.8: l*=1.05
                p=V(dx*rad*.98,y+.05*dn,dz*rad*1.02+.0);q=p+nrm(V(dx,.25+.15*ring-.35*dn*(ring==0),dz*.95+.05))*l*.55;t=q+nrm(V(dx*.8,.45+.12*ring-.35*dn*(ring==0),dz*.7-.35))*l*.55;T.append((p,q,t))
        for x in(-.07,0,.06): T.append((V(x,-.1,.27),V(x*1.3,-.15,.37),V(x*1.8+.02,-.1,.45)))
        def fn(P):
            d=ell(P,(0,.12,.0),(.31,.25,.33))
            for a,b,c in T: d=smin(d,chain(P,[a,b,c],[.075,.06,.008],.02),.018)
            return smax(d,-ell(P,(0,-.30,-.02),(.262,.27,.275)),.03)
        def col(P): return mix(np.tile(C(s.mane),(len(P),1)),C('#B8622A'),step(.25,.5,np.linalg.norm(P*V(1,.3,1),axis=1))*.75)
        part(out,hair,s,fn,(-.66,-.32,-.78),(.66,.68,.66),.0125,col,name='mane',length=.05,flow=lambda P,N:nrm(P*V(1,.6,1)-V(0,.05,0))+V(0,.25,-.45),dens=62000,o=J['hd'],R=J['Rh'],clump=.5,lift=.3,rad=.003)
        o=J['pelvis'];pts=[(0,.2,-.02),(-.12,.4,-.12),(-.32,.5,-.1),(-.43,.5,.1)]
        part(out,hair,s,lambda P,q=spline(pts,[.045,.04,.036,.034]):chain(P,*q,.02),(-.55,.1,-.25),(.1,.62,.2),.009,C(s.base),name='tail',length=.014,flow=lambda P,N:np.tile(V(-1,.3,0),(len(P),1)),o=o,R=J['Rp'])
        part(out,hair,s,lambda P:chain(P,[(-.43,.5,.09),(-.44,.5,.2),(-.40,.49,.36)],[.045,.085,.008],.02),(-.58,.36,0),(-.28,.64,.42),.01,C(s.mane),name='tuft',length=.055,flow=lambda P,N:np.tile(V(.1,0,1),(len(P),1)),o=o,R=J['Rp'],clump=.5)
# ------------------------------------------------------------------ CROCODILE
class Croc(Animal):
    name='crocodile';fur=False;skinmat='scales';base='#5BA62E';belly='#D3D46C';dark='#3C7A1E'
    D=dict(headup=.30,headf=.02,neck=(.56,.135),tr=(.225,.232,.21),shw=.25,armr=(.095,.095,.09),logo=(.33,0,.22),legr=(.14,.12,.11))
    mouth=dict(w=.1,z=-.1,open=.2,smile=.0);eyes=dict(x=.105,z=.225,r=(.076,.062,.092),yaw=8,iris='#3A2A10',sink=.03,**{'in':.1});brows=dict(k=.35,x=.108,z=.272,w=.046,arch=.012,tilt=-.012,col='#28480F',th=.014,off=.012)
    hb=((-.42,-.95,-.55),(.42,.42,.46));hh=.0088
    def m(s,e): return dict(open=dict(smile=.55,happy=.85,excited=1.2,thinking=0,surprised=1.05)[e],w=.1,z=-.1,smile=0,cu=0)
    def head(s,P,m):
        Q=absx(P);z=P*V(1,1,1.45);d=ell(P,(0,.05,.02),(.225,.25,.2));sn=smin(cone(z,(0,-.08,.02),(0,-.5,-.01),.185,.15),ell(P,(0,-.62,.0),(.155,.13,.085)),.06);d=smin(d,sn,.07)
        d=smin(d,ell(Q,(.105,.03,.2),(.098,.1,.115)),.05);d=smin(d,ell(Q,(.062,-.66,.075),(.045,.05,.035)),.04);d=smax(d,-ell(Q,(.066,-.70,.088),(.016,.022,.014)),.012)
        a=m['open']*17;R=rot(a,0,0);j=(P-V(0,.02,-.1))@R;d2=smin(ell(j,(0,.0,-.03),(.2,.2,.11)),smin(cone(j*V(1,1,1.6),(0,-.1,-.07),(0,-.5,-.07),.17,.135),ell(j,(0,-.55,-.045),(.135,.1,.055)),.06),.06)
        s.up=d;return np.minimum(d,d2) if m['open']<.01 else smin(d,d2,.012)
    def cut(s,d,P,m): return d,np.full(len(P),9,F)
    def lip(s,v,m): return np.zeros(len(v),bool)
    def headcol(s,P):
        c=np.tile(C(s.base),(len(P),1));c=mix(c,C(s.belly),step(-.09,-.15,P[:,2])*step(.12,-.02,P[:,1]));c=mix(c,C(s.belly),step(-.12,-.2,P[:,2]));sp=noise(P,24,5);c=mix(c,C(s.dark),.35*step(.25,.6,sp)*(P[:,2]>-.05));return mix(c,C(s.dark),.55*(1-spots(P,.05,2,.1))*(P[:,1]>-.15)*(P[:,2]>-.07))
    def bits(s,out,base,Rh,hd,m):
        op=m['open'];a=op*17;R=rot(a,0,0);wc=lambda v:world(v,hd,Rh);o=V(0,.02,-.1)
        if op>.01:
            # mouth lining, tongue
            for fn,lo,hi,c in((lambda P:smin(cone(P*V(1,1,2.6),(0,-.06,-.215),(0,-.55,-.2),.142,.115),ell(P,(0,-.55,-.077),(.11,.1,.028)),.03),(-.2,-.72,-.18),(.2,.12,.0),C('#8E1A22')),):
                v,f=mesh(fn,lo,hi,.008);out.append(dict(name='palate',v=wc(v),f=f,col=np.tile(c,(len(v),1)),mat='gloss'))
            fn=lambda P:cone(P*V(1,1,1.9),(0,-.08,.05),(0,-.46,.045),.115,.09);v,f=mesh(fn,(-.2,-.65,-.08),(.2,.1,.12),.008);out.append(dict(name='tongue',v=wc(world(v,o,R)),f=f,col=np.tile(C('#DB3B45'),(len(v),1)),mat='gloss'))
        T=[]
        for i in range(5):
            y=-.2-.105*i;w=.158-.007*i
            for sd in(1,-1): T.append((V(sd*w*.93,y,-.05),V(sd*w*1.0,y-.004,-.05-(.068 if i%2 else .052)),None))
        for x in(-.06,.06): T.append((V(x,-.725,-.03),V(x,-.735,-.095),None))
        J2=[]
        for i in range(4):
            for sd in(1,-1): J2.append((V(sd*(.142-.007*i),-.25-.105*i,-.03),V(sd*(.146-.007*i),-.25-.105*i,.03 if i%2 else .042)))
        def uppers(P): return np.minimum.reduce([cone(P,a,b,.027,.003) for a,b,_ in T])
        v,f=mesh(uppers,(-.2,-.78,-.14),(.2,-.12,.02),.0065);out.append(dict(name='teeth',v=wc(v),f=f,col=np.tile(C('#FFFBEA'),(len(v),1)),mat='gloss'))
        if op>.01: v,f=mesh(lambda P:np.minimum.reduce([cone(P,a,b,.025,.003) for a,b in J2]),(-.2,-.62,-.08),(.2,-.12,.08),.0065);out.append(dict(name='teeth',v=wc(world(v,o,R)),f=f,col=np.tile(C('#FFFBEA'),(len(v),1)),mat='gloss'))
    def bodycol(s,P,J): return mix(np.tile(C(s.base),(len(P),1)),C(s.dark),.45*(1-spots(P,.055,2,.1)))
    def extras(s,out,J,e,hair):
        def ridge(P,pts,n,r0,r1):
            pts=np.array(pts,F);L=np.linspace(0,len(pts)-1,n);o=[]
            for i,t in enumerate(L):
                k=min(int(t),len(pts)-2);p=pts[k]+(pts[k+1]-pts[k])*(t-k);d=nrm(pts[k+1]-pts[k]);up=nrm(np.cross(V(1,0,0),d));r=r0+(r1-r0)*i/n
                for sx in(-.35,.35): o.append((p+V(sx*r*1.3,0,0),p+up*r*1.25+V(sx*r*1.6,0,0)+d*r*.4,r*.62))
            return np.minimum.reduce([cone(P,a,b,q,.006) for a,b,q in o])
        sp=[(0,-.02,.3-.1),(0,.12,.225),(0,.24,.13),(0,.29,.0),(0,.27,-.14)]
        part(out,hair,s,lambda P:ridge(P,sp,8,.05,.055),(-.2,-.15,-.3),(.2,.45,.4),.009,C(s.dark),mat='scales',name='ridge',o=J['hd'],R=J['Rh'])
        pts=[(0,.1,-.02),(-.06,.34,-.14),(-.2,.6,-.26),(-.42,.8,-.27),(-.62,.9,-.18)];rr=[.2,.165,.125,.08,.02];sp_,sr_=spline(pts,rr)
        fn=lambda P:chain(P,sp_,sr_,.06);top=[(p[0],p[1]+q*.55,p[2]+q*.8) for p,q in zip(pts,rr)]
        part(out,hair,s,fn,(-.72,-.15,-.5),(.25,1.,.25),.011,lambda P:mix(np.tile(C(s.base),(len(P),1)),C(s.belly),step(.3,-.6,grad(fn,P,.01)[:,2])),mat='scales',name='tail',o=J['pelvis'],R=J['Rp'])
        part(out,hair,s,lambda P:ridge(P,top[:4]+[(-.56,.88,-.14)],11,.06,.03),(-.75,-.1,-.4),(.25,1.05,.4),.0095,C(s.dark),mat='scales',name='ridge',o=J['pelvis'],R=J['Rp'])
# ------------------------------------------------------------------ LAMB
class Lamb(Animal):
    name='lamb';base='#FFF1E6';wool='#FFFBF2';dens=60000
    D=dict(headup=.40,tr=(.205,.215,.18),shw=.205,armr=(.075,.075,.07),legr=(.115,.095,.085),hand=.95,logo=(.31,0,.24),neck=(.52,.1))
    mouth=dict(w=.105,z=-.17,open=.105,smile=.045);yb=-.08;eyes=dict(x=.115,z=.03,r=(.078,.06,.1),yaw=16,iris='#4A2412',sink=.034);brows=dict(k=.5,x=.125,z=.14,w=.045,arch=.012,tilt=-.008,col='#8A5A3A',th=.0095)
    def head(s,P,m):
        d=ell(P,(0,0,0),(.285,.265,.3));d=smin(d,ell(absx(P),(.11,-.08,-.12),(.15,.15,.13)),.08);d=smin(d,ell(P,(0,-.19,-.115),(.13,.14,.095)),.08);return smin(d,ell(P,(0,-.15,-.2-m['open']*.35),(.11,.12,.075)),.05)
    def headcol(s,P):
        c=np.tile(C(s.base),(len(P),1));q=absx(P);c=mix(c,C('#FFC9BC'),.55*np.exp(-(((q[:,0]-.175)/.055)**2+((q[:,2]+.095)/.045)**2))*(P[:,1]<0));l=(np.abs(P[:,0])<.004)&(P[:,1]<-.2)&(P[:,2]<-.1)&(P[:,2]>-.172);return np.where(l[:,None],C('#C06A62'),c)
    def headlen(s,P): return np.zeros(len(P),F)
    def bodycol(s,P,J):
        c=np.tile(C(s.base),(len(P),1))
        for k in'LR': A=J[k];c=mix(c,C('#5A372A'),handmask(P,A,s.d))
        return c
    def bodylen(s,P,J): return np.full(len(P),.012,F)
    def face(s,out,J,e,base):
        p=front(base,0,-.085);bead(out,J['Rh'],J['hd'],lambda P:smin(ell(absx(P-V(p[0],0,0)),(.018,p[1]+.012,p[2]+.004),(.026,.024,.02)),ell(P,p+V(0,.012,-.014),(.017,.022,.02)),.02),p-.08,p+.08,C('#EE8F8C'),h=.005);lashes(out,s,J)
        def ear(P):
            d=9.
            for sd in(1,-1): q=(P-V(sd*.4,.03,.055))@rot(0,sd*24,sd*14);e_=ell(q,(0,0,0),(.175,.042,.088));e_=smax(e_,-ell(q,(0,-.05,0),(.135,.04,.058)),.015);d=np.minimum(d,e_)
            return d
        def ec(P):
            c=np.tile(C(s.base),(len(P),1))
            for sd in(1,-1): q=(P-V(sd*.4,.03,.055))@rot(0,sd*24,sd*14);c=mix(c,C('#F7A79F'),step(1.05,.9,np.hypot(q[:,0]/.14,q[:,2]/.062))*(q[:,1]<-.006))
            return c
        bead(out,J['Rh'],J['hd'],ear,(-.66,-.12,-.2),(.66,.18,.25),ec,'smooth',.008,'ear')
    def extras(s,out,J,e,hair):
        r=np.random.default_rng(2);n=120;i=np.arange(n)+.5;ph=np.arccos(1-2*i/n);th=np.pi*(1+5**.5)*i;S=np.stack([np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)],1).astype(F)
        S=S[(S[:,2]>.52-.95*np.maximum(S[:,1],-.15)-.0)|(S[:,1]>.42)];c=S*V(.285,.275,.31)+V(0,.02,.02);rr=r.uniform(.062,.084,len(c))
        def fn(P):
            d=ell(P,(0,.05,.03),(.28,.26,.29))+.03
            for a,b in zip(c,rr): d=smin(d,sph(P,a,b),.014)
            return d
        part(out,hair,s,fn,(-.42,-.42,-.38),(.42,.44,.48),.0088,C(s.wool),name='wool',mat='smooth',o=J['hd'],R=J['Rh'])
        def cuff(P):
            d=9.
            for k in'LR':
                A=J[k]
                for a in range(7): t=a*2*np.pi/7;d=np.minimum(d,sph(P,A['wr']+A['H']@V(np.cos(t)*.07,np.sin(t)*.07,-.012),.036))
            return d
        W=np.array([J['L']['wr'],J['R']['wr']]);part(out,hair,s,cuff,W.min(0)-.15,W.max(0)+.15,.009,C(s.wool),name='cuff',mat='smooth')
        part(out,hair,s,lambda P:np.minimum.reduce([sph(P,V(*q),.06) for q in((0,0,0),(.045,.03,.03),(-.045,.03,.03),(0,.06,0),(0,.02,.06),(0,.03,-.05))]),(-.13,-.1,-.13),(.13,.15,.15),.01,C(s.wool),name='tail',mat='smooth',o=J['pelvis']+J['Rp']@V(0,.25,.0),R=J['Rp'])
# ------------------------------------------------------------------ insects
def flat2d(out,name,o,R,sd2,lo,hi,colfn,mat,th=.008,h=.009,bow=.0,Rh=None):
    """thin wing/fin from a 2D outline (local x,z), gently bowed"""
    def fn(P): 
        q=np.stack([P[:,0],P[:,2]],-1);d=sd2(q);y=P[:,1]-bow*(q**2).sum(1);return smax(d,np.abs(y)-th*np.clip(-d/.05+.45,.45,1),.006)
    v,f=mesh(fn,(lo[0],-.05-abs(bow)*2,lo[1]),(hi[0],.05+abs(bow)*2,hi[1]),h);out.append(dict(name=name,v=world(v,o,R).astype(F),f=f,col=colfn(np.stack([v[:,0],v[:,2]],-1),sd2).astype(F),mat=mat))
def c2(q,a,b,ra,rb): p=np.stack([q[:,0],0*q[:,0],q[:,1]],-1);return cone(p,(a[0],0,a[1]),(b[0],0,b[1]),ra,rb)
class Bee(Animal):
    name='bee';fur=True;dens=70000;base='#FBC41F';black='#2B1A12'
    D=dict(headup=.37,tr=(.165,.18,.155),torso=.44,shz=.37,neck=(.43,.075),shw=.18,hscale=1.08,arm=(.17,.17),armr=(.05,.048,.05),hand=1.0,hipw=.085,hipz=.27,leg=(.17,.17),legr=(.045,.04,.04),shorts=False,shirt_hem=.06,logo=(.255,0,.215),sleeve=.7)
    mouth=dict(w=.105,z=-.135,open=.105,smile=.045);yb=-.08;eyes=dict(x=.11,z=.045,r=(.08,.062,.102),yaw=15,iris='#4A2412',sink=.036);brows=dict(k=.5,x=.115,z=.163,w=.046,arch=.014,tilt=-.008,col='#3A2010',th=.0115)
    def head(s,P,m):
        d=ell(P,(0,0,0),(.27,.25,.265));d=smin(d,ell(absx(P),(.11,-.08,-.09),(.14,.14,.12)),.08);d=smin(d,ell(P,(0,-.25,-.055),(.032,.032,.028)),.03);return smin(d,ell(P,(0,-.12,-.17-m['open']*.35),(.11,.12,.075)),.06)
    def headcol(s,P): 
        c=np.tile(C(s.base),(len(P),1));t=P[:,1]*.9+P[:,2]*.95-.035-.05*np.abs(P[:,0])/.25;c=mix(c,C(s.black),step(.03,.055,t));q=absx(P);return mix(c,C('#FF9A3C'),.5*np.exp(-(((q[:,0]-.165)/.05)**2+((q[:,2]+.08)/.04)**2))*(P[:,1]<0))
    def headlen(s,P): return np.full(len(P),.0,F)
    def bodycol(s,P,J):
        c=np.tile(C(s.black),(len(P),1))
        for k in'LR': A=J[k];t=(P-A['el'])@nrm(A['wr']-A['el']);c=mix(c,C(s.base),np.maximum(handmask(P,A,s.d),step(.09,.10,t)*(cone(P,A['el'],A['wr'],.0,.0)<.062)))
        return c
    def bodylen(s,P,J): return np.zeros(len(P),F)
    def antennae(s,out,J,col):
        T=[]
        for sd in(1,-1): T.append([V(sd*.07,-.02,.22),V(sd*.09,-.05,.36),V(sd*.15,-.06,.46),V(sd*.22,-.07,.47)])
        bead(out,J['Rh'],J['hd'],lambda P:np.minimum.reduce([np.minimum(chain(P,t,[.013]*4,.02),sph(P,t[-1],.034)) for t in T]),(-.32,-.2,.15),(.32,.1,.56),col,'gloss',.006,'antenna')
    def face(s,out,J,e,base): lashes(out,s,J);s.antennae(out,J,C(s.black))
    def extras(s,out,J,e,hair):
        fn=lambda P:smin(ell(P,(0,.035,-.12),(.2,.19,.215)),cone(P,(0,.08,-.26),(0,.12,-.37),.05,.006),.05)
        def col(P): t=(P[:,2]-.02*np.cos(P[:,0]*8)+.4)%.155;return mix(np.tile(C(s.base),(len(P),1)),C(s.black),band(t,.045,.12,.004))
        part(out,hair,s,fn,(-.26,-.24,-.42),(.26,.3,.14),.0085,col,name='abdomen',mat='smooth',length=.016,flow=lambda P,N:np.tile(V(0,.1,-1),(len(P),1)),o=J['pelvis'],R=J['Rt'],dens=80000)
        up=lambda q:np.minimum(c2(q,(0,0),(.32,.2),.03,.13),9);lw=lambda q:c2(q,(0,-.02),(.25,-.09),.03,.095)
        def wc(q,sd):
            d=sd(q);a=np.arctan2(q[:,1],q[:,0]);c=np.tile(C('#EAF4FF'),(len(q),1));vn=np.minimum.reduce([np.abs(a-k)*np.linalg.norm(q,axis=1) for k in(.2,.5,.8,-.15,-.45)]);return mix(c,C('#C9A24A'),np.maximum(step(-.018,-.010,d),step(.006,.003,vn)))
        for sd in(1,-1):
            o=J['pelvis']+J['Rt']@V(sd*.05,.17,.33);R=J['Rt']@rot(0,0,sd*-24)
            for w,b in((up,(-.05,-.05)),(lw,(-.05,-.25))): flat2d(out,'wing',o,R@np.diag(V(1,1,1)) if sd>0 else R,(lambda q,w=w:w(q*V(sd,1))),(-.52 if sd<0 else -.06,-.24),(.06 if sd<0 else .52,.40),lambda q,d,sd=sd,w=w:wc(q*V(sd,1),w),'wing',.005,.007)
class Butterfly(Bee):
    name='butterfly';brown='#4A2D1C'
    D=dict(headup=.345,tr=(.125,.13,.125),torso=.40,shz=.335,neck=(.39,.06),shw=.145,arm=(.17,.17),armr=(.038,.034,.036),hand=.78,hipw=.07,hipz=.03,leg=(.24,.23),legr=(.055,.042,.038),shorts=True,shortL=.62,shirt_hem=.05,shirt_pad=.026,logo=(.2,0,.2),sleeve=.68,shoe=.82)
    mouth=dict(w=.092,z=-.125,open=.092,smile=.04);eyes=dict(x=.098,z=.04,r=(.07,.055,.09),yaw=15,iris='#4A2412',sink=.032);brows=dict(k=.5,x=.1,z=.143,w=.04,arch=.013,tilt=-.008,col='#3A2010',th=.0105);black='#4A2D1C'
    def head(s,P,m): return Bee.head(s,P/.88,dict(m,open=m['open']/.88))*.88
    def headcol(s,P): return Bee.headcol(s,P/.88)
    def bodycol(s,P,J): return np.tile(C(s.black),(len(P),1))
    def antennae(s,out,J,col): Bee.antennae(s,out,dict(J,hd=J['hd']+J['Rh']@V(0,0,-.03)),col)
    def extras(s,out,J,e,hair):
        K,Wt,R_,Y,O,G=C('#17110F'),C('#FFFFFF'),C('#E5261F'),C('#FFC423'),C('#F57A1B'),C('#1E8B3C')
        up=lambda q:smin(c2(q,(.02,.02),(.36,.46),.05,.17),c2(q,(.02,.02),(.42,.2),.04,.12),.12);lw=lambda q:smin(c2(q,(.02,-.02),(.27,-.27),.05,.155),c2(q,(.02,0),(.34,-.12),.04,.1),.08)
        def wc(q,sd,cols,a0,a1,seed):
            d=sd(q);L=np.linalg.norm(q,axis=1);a=np.arctan2(q[:,1],q[:,0]);n=len(cols);t=(a-a0)/(a1-a0)*n;k=np.clip(np.floor(t),0,n-1).astype(int);c=np.array(cols)[k]
            c=mix(c,Y,.45*step(.12,.02,L-.12));vein=np.abs(t-np.round(t))*(a1-a0)/n*L;out_=(t<0)|(t>n);c=mix(c,K,np.maximum.reduce([step(-.078,-.066,d),step(.0155,.0095,vein),1.*out_,step(.075,.06,L)]))
            # white dots along the dark edge
            u=a*L/.052;dot=np.hypot((u-np.round(u))*.052,d+.034);sz=np.where(np.round(u)%2==0,.0135,.009);return mix(c,Wt,step(sz+.003,sz-.002,dot)*step(.2,.25,L))
        fl=16
        for sd in(1,-1):
            o=J['pelvis']+J['Rt']@V(sd*.03,.135,.28);R=J['Rt']@rot(0,0,sd*-fl)
            for w,cols,a0,a1,lo,hi in((up,[G,Y,O,R_,Y],.12,1.2,(-.08,-.12),(.62,.72)),(lw,[Y,O,R_,O,Y],-1.15,-.02,(-.08,-.5),(.52,.12))):
                l=(lo[0],lo[1]) if sd>0 else (-hi[0],lo[1]);h_=(hi[0],hi[1]) if sd>0 else (-lo[0],hi[1])
                flat2d(out,'wing2',o+J['Rt']@V(0,.012 if w is up else 0,0),R,(lambda q,w=w:w(q*V(sd,1))),l,h_,lambda q,d,sd=sd,w=w,cols=cols,a0=a0,a1=a1:wc(q*V(sd,1),w,cols,a0,a1,0),'smooth',.007,.0034)
# ------------------------------------------------------------------ GIRAFFE
def spots(q,scale,seed=0,gap=.16):
    """giraffe patches: cells around jittered points, separated by pale lines"""
    p=q/scale;b=np.floor(p).astype(int);best=np.full((len(q),2),9.,F)
    for i in range(-1,2):
        for j in range(-1,2):
            for k in range(-1,2):
                c=b+np.array([i,j,k]);h=np.sin(c@np.array([127.1,311.7,74.7])+seed)*43758.5453;f=np.stack([h%1,(h*1.7)%1,(h*2.3)%1],1);d=np.linalg.norm(p-c-f,axis=1);m=d<best[:,0];best[:,1]=np.where(m,best[:,0],np.minimum(best[:,1],d));best[:,0]=np.where(m,d,best[:,0])
    return step(gap-.05,gap+.05,best[:,1]-best[:,0])
class Giraffe(Animal):
    name='giraffe';base='#F9C258';spot='#B9602A';cream='#FBDFA6';dens=95000
    D=dict(hscale=1.2,headup=.13,headf=-.03,neck=(.95,.085),tr=(.175,.175,.16),torso=.44,shz=.39,shw=.185,arm=(.19,.19),armr=(.068,.068,.062),hand=.95,hipw=.115,leg=(.27,.27),legr=(.1,.085,.08),shorts=True,shortL=.62,logo=(.275,0,.2),shoe=.95,bustk=1.05)
    dep=.06;mouth=dict(w=.07,z=-.115,open=.062,smile=.028);yb=-.12;eyes=dict(x=.098,z=.055,r=(.064,.052,.082),yaw=20,iris='#4A2412',sink=.03);brows=dict(k=.5,x=.105,z=.16,w=.04,arch=.012,tilt=-.008,col='#6A3416',th=.011)
    hb=((-.42,-.6,-.4),(.42,.35,.45));hh=.0075
    def head(s,P,m):
        d=ell(P,(0,0,.02),(.172,.19,.175));d=smin(d,cone(P,(0,-.1,-.02),(0,-.3,-.075),.13,.115),.07);d=smin(d,ell(absx(P),(.052,-.345,-.045),(.06,.05,.045)),.04);d=smax(d,-ell(absx(P),(.05,-.396,-.03),(.012,.016,.017)),.01);d=smin(d,ell(P,(0,-.24,-.135-m['open']*.4),(.09,.13,.06)),.04)
        for sd in(1,-1): d=smin(d,chain(P,[(sd*.065,.02,.16),(sd*.08,.03,.29)],[.032,.026]),.02);d=smin(d,sph(P,(sd*.082,.03,.31),.042),.01)
        for sd in(1,-1):q=(P-V(sd*.25,.06,.125))@rot(0,sd*-24,sd*18);e=ell(q,(0,0,0),(.12,.03,.058));e=smax(e,-ell(q,(.0,-.036,0),(.09,.03,.036)),.012);d=smin(d,e,.03)
        return d
    def headcol(s,P):
        c=np.tile(C(s.base),(len(P),1));c=mix(c,C(s.spot),spots(P+V(.03,.02,.05),.115,3,.2)*(P[:,1]>-.16)*step(.06,.1,ell(absx(P),(.1,-.17,.055),(.02,.02,.03)))*(np.abs(P[:,0])<.2)*(P[:,2]<.2));c=mix(c,C(s.cream),step(-.2,-.24,P[:,1]))
        c=mix(c,C('#7A3E1C'),1.*((P[:,2]>.255)&(np.abs(P[:,0])<.14)))
        for sd in(1,-1):q=(P-V(sd*.25,.06,.125))@rot(0,sd*-24,sd*18);c=mix(c,C('#F3A08C'),step(1.05,.9,np.hypot(q[:,0]/.092,q[:,2]/.038))*(q[:,1]<-.004))
        c=mix(c,C('#8A5A32'),step(.022,.012,ell(absx(P),(.05,-.396,-.03),(.004,.012,.006))));return c
    def headlen(s,P): return np.where(P[:,1]<-.2,.0,np.where(P[:,2]>.24,.010,.012)).astype(F)
    def bodycol(s,P,J):
        c=np.tile(C(s.base),(len(P),1));m=spots(local(P,J['pelvis'],J['Rt'])+V(.05,.02,.0),.125,1,.17);best=np.full(len(P),9.,F)
        for k,(a,b) in{'L':('sh','wr'),'R':('sh','wr'),'l':('hp','an'),'r':('hp','an')}.items():
            A=J[k]
            for p,q in(('sh','el'),('el','wr')) if k in'LR' else(('hp','kn'),('kn','an')):
                d=cone(P,A[p],A[q],0,0);z=nrm(A[q]-A[p]);x=nrm(np.cross(z,V(.31,.8,.5)));R=np.stack([x,np.cross(z,x),z],1);n=d<np.minimum(best,.13 if k in'LR' else .16);m=np.where(n,spots(local(P,A[p],R)+V(.2,.3,.1),.105,ord(k)+ord(p[0]),.18),m);best=np.where(n,d,best)
        c=mix(c,C(s.spot),m)
        for k in'LR': A=J[k];c=mix(c,C('#6A3C20'),handmask(P,A,s.d))
        return c
    def bodylen(s,P,J): return np.full(len(P),.011,F)
    def face(s,out,J,e,base): lashes(out,s,J)
    def extras(s,out,J,e,hair):
        a,b=V(0,.1,.45),V(0,.06,.96);part(out,hair,s,lambda P:cone(P*V(1.8,1,1),a*V(1.8,1,1),b,.045,.05),(-.1,-.02,.4),(.1,.2,1.06),.009,C('#9A4A1E'),name='mane',length=.05,flow=lambda P,N:np.tile(V(0,1,.5),(len(P),1)),o=J['pelvis'],R=J['Rt'],lift=.8)
        o=J['pelvis'];pts=[(0,.15,.0),(-.07,.27,-.08),(-.17,.32,-.2)];part(out,hair,s,lambda P:chain(P,pts,[.028,.02,.017]),(-.25,.08,-.28),(.08,.42,.08),.008,C(s.base),name='tail',o=o,R=J['Rp'])
        part(out,hair,s,lambda P:chain(P,[(-.17,.32,-.19),(-.2,.33,-.27),(-.22,.33,-.36)],[.025,.045,.008]),(-.32,.2,-.42),(-.08,.45,-.12),.008,C('#7A3E1C'),name='tuft',length=.04,flow=lambda P,N:np.tile(V(-.2,0,-1),(len(P),1)),o=o,R=J['Rp'])
# ------------------------------------------------------------------ CROW
class Crow(Animal):
    name='crow';base='#23232C';beak='#5A5F72';dens=80000
    D=dict(headup=.33,tr=(.185,.2,.175),torso=.45,shz=.39,neck=(.46,.12),shw=.2,arm=(.19,.18),armr=(.07,.06,.05),hand=.4,hipw=.1,hipz=.06,leg=(.24,.22),legr=(.11,.05,.042),shorts=False,shirt_hem=.03,logo=(.29,0,.215),sleeve=.72)
    eyes=dict(x=.105,z=.065,r=(.074,.058,.092),yaw=20,iris='#7A3E16',sink=.032);brows=dict(k=.5,x=.115,z=.175,w=.046,arch=.012,tilt=-.012,col='#0E0E12',th=.013)
    hb=((-.4,-.46,-.4),(.4,.42,.45))
    def m(s,e): return dict(open=dict(smile=.6,happy=.9,excited=1.2,thinking=0,surprised=1.0)[e],w=.1,z=-.1,smile=0,cu=0)
    def cut(s,d,P,m): return d,np.full(len(P),9,F)
    def lip(s,v,m): return np.zeros(len(v),bool)
    def head(s,P,m):
        d=ell(P,(0,0,.01),(.225,.225,.235));d=smin(d,cone(P,(0,.02,-.1),(0,.04,-.25),.17,.15),.06)
        for a,b in(((0,.0,.2),(-.03,.05,.33)),((.03,.03,.2),(.05,.1,.31)),((-.03,.05,.19),(-.06,.14,.28)),((0,-.05,.21),(.02,-.03,.31))): d=smin(d,cone(P,a,b,.035,.006),.025)
        return d
    def headcol(s,P): return np.tile(C(s.base),(len(P),1))
    def headlen(s,P): return np.full(len(P),.022,F)+.02*step(-.1,-.22,P[:,2])
    def bodylen(s,P,J): return np.where(np.minimum(*[cone(P,J[k]['kn'],J[k]['an'],0,0) for k in'lr'])<.07,.0,.026).astype(F)
    def bodycol(s,P,J):
        c=np.tile(C(s.base),(len(P),1));q=np.minimum(*[cone(P,J[k]['kn'],J[k]['an'],0,0) for k in'lr']);return mix(c,C('#3A3B47'),step(.08,.06,q))
    def bits(s,out,base,Rh,hd,m):
        a=m['open']*17;R=rot(a,0,0);o=V(0,-.1,-.07)
        up=lambda P:smin(chain(P*V(1,1,1.05),[(0,-.12,.0),(0,-.32,.015),(0,-.47,-.03),(0,-.55,-.11)],[.135,.115,.075,.012],.04),ell(P,(0,-.2,.04),(.1,.12,.08)),.03)
        upc=lambda P:smax(up(P),-(P[:,2]+.055+.18*step(-.38,-.56,P[:,1])),.012)
        nos=lambda P:smax(upc(P),-ell(absx(P),(.068,-.36,.045),(.02,.024,.011)),.008)
        bead(out,Rh,hd,nos,(-.2,-.62,-.2),(.2,.08,.2),C(s.beak),'beak',.0075,'beak')
        lo=lambda P:smax(chain(P,[(0,-.0,.0),(0,-.22,-.005),(0,-.38,.0)],[.105,.085,.018],.03),P[:,2]-.012,.012)
        v,f=mesh(lo,(-.16,-.44,-.14),(.16,.13,.06),.0075);out.append(dict(name='jaw',v=world(world(v,o,R),hd,Rh),f=f,col=np.tile(C(s.beak)*.85,(len(v),1)),mat='beak'))
        if m['open']>.01:
            v,f=mesh(lambda P:ell(P,(0,-.12,.012),(.07,.17,.022)),(-.1,-.32,-.03),(.1,.08,.06),.007);out.append(dict(name='tongue',v=world(world(v,o,R),hd,Rh),f=f,col=np.tile(C('#D93A44'),(len(v),1)),mat='gloss'))
            v,f=mesh(lambda P:ell(P,(0,-.22,-.05),(.085,.2,.02)),(-.12,-.45,-.09),(.12,.02,-.01),.007);out.append(dict(name='palate',v=world(v,hd,Rh),f=f,col=np.tile(C('#7E1A22'),(len(v),1)),mat='gloss'))
    def build(s,pose,e='smile',**k):
        import copy;p=copy.deepcopy(pose);W_=dict(happy=dict(R=((.62,.35,-.05),(.22,.2,1)),L=((.6,-.1,-.75),(.35,.1,-.9))),excited=dict(L=((.62,.3,.05),(.2,.1,1)),R=((.62,.3,.05),(.2,.1,1))),surprised=dict(L=((.6,.4,-.2),(.28,.3,.95)),R=((.6,.4,-.2),(.28,.3,.95))),thinking=dict(L=((.35,.75,-.6),(-.5,.45,.85)),R=((.6,-.1,-.75),(.35,.1,-.9))),
            walk=dict(L=((.75,-.45,-.45),(.7,-.3,-.6)),R=((.75,.35,-.45),(.7,.3,-.6))),run=dict(L=((.8,-.5,.3),(.8,-.5,.3)),R=((.8,-.5,.3),(.8,-.5,.3))),dance=dict(L=((.75,0,.7),(.5,.1,1)),R=((.9,.1,-.2),(.9,.2,.05))),jump=2,wave=dict(L=((.8,.1,.35),(.45,.1,1)),R=((.85,0,-.4),(.8,.1,-.5))),sit=dict(L=((.8,.1,-.5),(.8,.2,-.45)),R=((.8,.1,-.5),(.8,.2,-.45)))).get(s.tag,dict(L=((.8,.05,-.5),(.8,.1,-.42)),R=((.8,.05,-.5),(.8,.1,-.42))))
        if W_==2: W_=dict(L=((.8,0,.6),(.65,.05,.9)),R=((.8,0,.6),(.65,.05,.9)))
        for q,(u,f) in W_.items():
            tr=V(f[2],0,-f[0]);tr=tr if tr@V(.45,0,-1)>0 else -tr;p[q]=dict(u=u,f=f,h='fist',t=tuple(-tr+V(0,.12,0)))
        return Animal.build(s,p,e,**k)
    def feathers(s,out,L,name='feather'):
        """L: list of (base, dir, normal, length, width)"""
        for b,d,n,l,w in L:
            d=nrm(d);x=nrm(np.cross(d,n));R=np.stack([x,np.cross(d,x),d],1).astype(F)
            fn=lambda P:smax(ell(P,(0,.10*l*(0),l*.5),(w,.013,l*.56)),-9+0*P[:,0],.01)
            v,f=mesh(fn,(-w-.02,-.03,-.08*l),(w+.02,.03,l*1.1),.0085);y=v.copy();y[:,1]+=.12*(v[:,2]/l)**2*l*.6
            c=mix(np.tile(C('#1D1D26'),(len(v),1)),C('#474A5C'),step(.006,.002,np.abs(v[:,0]))*.9+.35*step(w*.75,w*.95,np.abs(v[:,0])));out.append(dict(name=name,v=world(y,b,R).astype(F),f=f,col=c,mat='feather'))
    def extras(s,out,J,e,hair):
        for k in'LR':
            A=J[k];Hz=A['H'][:,2];tr=-A['H'][:,0];n=A['H'][:,1]*A['s'];tr=nrm(tr);tip=A['wr']+Hz*.02
            L=[]
            for i in range(9):
                t=i/8;b=A['el']+(tip-A['el'])*min(1,t*1.15);d=nrm(tr*(1-t)*1.0+Hz*(.35+t*1.0));L.append((b-n*.012*(i%2),d,n,.30+.17*np.sin(t*2.2),.058))
            for i in range(5): t=i/4;b=A['el']+(tip-A['el'])*t*.9;L.append((b+n*.022,nrm(tr*(1-t*.8)+Hz*(.3+t)),n,.17,.045))
            s.feathers(out,L)
        R=J['Rp'];L=[(J['pelvis']+R@V(x*.03,.14,-.05),R@V(x*.24,.75,-.78),R@V(0,.7,.7),.4-.03*abs(x),.055) for x in(-2,-1,0,1,2)];s.feathers(out,L,'tail')
# ------------------------------------------------------------------ KANGAROO
class Kangaroo(Animal):
    name='kangaroo';base='#DD9450';cream='#F6D6A6';dens=100000
    D=dict(hscale=1.2,headup=.25,headf=-.02,neck=(.555,.085),tr=(.205,.195,.155),torso=.46,shz=.41,shw=.185,arm=(.19,.18),armr=(.066,.064,.06),hand=1.0,hipw=.14,leg=(.27,.24),legr=(.16,.095,.082),shortL=.45,logo=(.29,0,.23))
    dep=.06;mouth=dict(w=.05,z=-.13,open=.056,smile=.022);yb=-.12;eyes=dict(x=.094,z=.05,r=(.058,.05,.074),yaw=20,iris='#4A2412',sink=.03);brows=dict(k=.5,x=.105,z=.142,w=.044,arch=.012,tilt=-.01,col='#4A2412',th=.012)
    hb=((-.42,-.6,-.4),(.42,.4,.7));hh=.0078
    def ear(s,P,sd): return (P-V(sd*.135,.06,.36))@rot(0,sd*15,sd*12)
    def head(s,P,m):
        d=ell(P,(0,.01,.02),(.182,.195,.185));d=smin(d,cone(P,(0,-.08,-.03),(0,-.3,-.085),.125,.078),.07);d=smin(d,ell(P,(0,-.2,-.135-m['open']*.35),(.075,.12,.055)),.04)
        for sd in(1,-1):q=s.ear(P,sd);e=ell(q,(0,0,0),(.082,.045,.215));e=smax(e,-ell(q,(0,-.05,.0),(.056,.045,.165)),.014);d=smin(d,e,.03)
        return d
    def headcol(s,P):
        c=np.tile(C(s.base),(len(P),1));mz=ell(P,(0,-.27,-.135),(.12,.19,.075));c=mix(c,C(s.cream),step(.014,-.014,mz))
        for sd in(1,-1):q=s.ear(P,sd);c=mix(c,C('#F2A28C'),step(1.05,.92,np.hypot(q[:,0]/.058,q[:,2]/.165))*(q[:,1]<-.003))
        return c
    def headlen(s,P): return np.where(P[:,1]<-.24,.0,np.where((P[:,2]>.2)&(P[:,1]<.03),.010,.0135)).astype(F)
    def bodycol(s,P,J):
        c=np.tile(C(s.base),(len(P),1))
        for k in'LR': A=J[k];c=mix(c,C('#6A3C22'),handmask(P,A,s.d))
        return c
    def bodylen(s,P,J): return np.full(len(P),.014,F)
    def face(s,out,J,e,base):
        p=front(base,0,-.062);bead(out,J['Rh'],J['hd'],lambda P:ell(P,p+V(0,.014,.0),(.048,.042,.034)),p-.09,p+.09,C('#2A1610'),h=.006);lashes(out,s,J)
    def extras(s,out,J,e,hair):
        pts=[(0,.12,-.02),(0,.34,-.16),(-.06,.58,-.36),(-.16,.8,-.44)];part(out,hair,s,lambda P,q=spline(pts,[.13,.1,.07,.03]):chain(P,*q,.05),(-.3,-.05,-.56),(.18,.92,.18),.01,C(s.base),name='tail',length=.014,flow=lambda P,N:np.tile(V(-.1,1,-.5),(len(P),1)),o=J['pelvis'],R=J['Rp'],dens=80000)
# ------------------------------------------------------------------ SQUIRREL
class Squirrel(Animal):
    name='squirrel';base='#C4602A';cream='#F6CF9E';dens=100000
    D=dict(headup=.385,tr=(.215,.225,.185),torso=.45,shz=.4,neck=(.47,.11),shw=.21,arm=(.19,.17),armr=(.078,.076,.07),hand=.95,hipw=.13,leg=(.2,.18),legr=(.145,.1,.09),shortL=.62,logo=(.315,0,.215))
    mouth=dict(w=.12,z=-.165,open=.12,smile=.05);yb=-.1;mp=dict(buck=True);eyes=dict(x=.112,z=.055,r=(.076,.06,.1),yaw=15,iris='#4A2412',sink=.034);brows=dict(x=.12,z=.2,w=.052,arch=.015,tilt=-.012,col='#4A1E0C',th=.0145)
    def head(s,P,m):
        Q=absx(P);d=ell(P,(0,0,.03),(.28,.265,.275));d=smin(d,ell(Q,(.17,-.07,-.13),(.17,.17,.145)),.1);d=smin(d,ell(P,(0,-.21,-.1),(.13,.14,.09)),.07);d=smin(d,ell(P,(0,-.16,-.2-m['open']*.35),(.135,.13,.08)),.06)
        for sd in(1,-1):
            q=(P-V(sd*.175,.0,.32))@rot(0,sd*16,sd*16);e=smax(ell(q,(0,0,0),(.078,.042,.12)),-ell(q,(0,-.045,-.005),(.054,.04,.085)),.014);d=smin(d,e,.03);d=smin(d,cone(P,(sd*.2,.01,.4),(sd*.225,.02,.49),.03,.005),.03)
        return d
    def headcol(s,P):
        c=np.tile(C(s.base),(len(P),1));Q=absx(P);m=np.minimum(ell(Q,(.13,-.2,-.14),(.165,.15,.12)),ell(P,(0,-.22,-.2),(.16,.16,.12)));m=np.minimum(m,ell(Q,(.115,-.24,.05),(.105,.12,.135)));c=mix(c,C(s.cream),step(.014,-.014,m)*(P[:,1]<-.06))
        for sd in(1,-1):q=(P-V(sd*.175,.0,.32))@rot(0,sd*16,sd*16);c=mix(c,C('#EE9C84'),step(1.05,.9,np.hypot(q[:,0]/.056,q[:,2]/.088))*(q[:,1]<-.003))
        l=(np.abs(P[:,0])<.004)&(P[:,1]<-.25)&(P[:,2]<-.08)&(P[:,2]>-.168);return np.where(l[:,None],C('#7A3A20'),c)
    def headlen(s,P): return np.where(ell(P,(0,-.27,-.14),(.16,.16,.12))<0,.008,np.where((P[:,2]>.24)&(P[:,1]<-.02)&(np.abs(P[:,0])>.12),.008,.016+.018*step(.2,.32,np.abs(P[:,0])))).astype(F)
    def bodylen(s,P,J): return np.full(len(P),.017,F)
    def face(s,out,J,e,base): p=front(base,0,-.07);bead(out,J['Rh'],J['hd'],lambda P:ell(P,p+V(0,.012,.0),(.042,.036,.032)),p-.08,p+.08,C('#A02A22'),h=.006)
    def extras(s,out,J,e,hair):
        pts=[(-.0,.2,-.02),(-.16,.42,.05),(-.34,.5,.34),(-.43,.46,.66),(-.47,.42,.94),(-.58,.38,1.12),(-.72,.36,1.12)];rr=[.07,.15,.2,.225,.205,.165,.09];pts,rr=spline(pts,rr);A=np.array(pts)
        def fl(P,N):
            d=np.stack([np.linalg.norm(P-V(*p),axis=1) for p in pts[:-1]],1);k=d.argmin(1);return nrm(np.array([nrm(A[i+1]-A[i]) for i in range(len(A)-1)])[k])+N*.35
        part(out,hair,s,lambda P:chain(P,pts,rr,.1),(-1.02,.0,-.25),(.2,.85,1.42),.016,lambda P:mix(np.tile(C(s.base),(len(P),1)),C('#E88A3E'),.6*step(.1,.9,P[:,2])),name='tail',length=.075,flow=fl,o=J['pelvis'],R=J['Rp'],dens=52000,clump=.42,lift=.5,rad=.0031)
# ------------------------------------------------------------------ swimmers
SW=dict( # pitch (nose down +), roll, side bend, back bend, fins L/R (out,fwd,up), feet fins
 front=dict(),side=dict(),back=dict(),
 happy=dict(roll=5,L=(1,.2,.35),R=(1,.35,.1)),excited=dict(L=(.75,.2,.9),R=(.75,.2,.9),bb=10),thinking=dict(roll=-6,L=(.25,1,.55),R=(1,.1,-.5)),surprised=dict(L=(.8,.55,.65),R=(.8,.55,.65)),
 walk=dict(pitch=8,bb=7,sb=9,L=(1,-.3,-.35),R=(1,-.3,-.35)),run=dict(pitch=22,bb=15,sb=-10,L=(.75,-.9,-.2),R=(.75,-.9,-.2)),dance=dict(roll=8,sb=-15,L=(.8,.1,.95),R=(1,.2,-.25)),
 jump=dict(pitch=-14,bb=17,roll=-8,L=(.8,.1,.9),R=(.8,.1,.9)),sit=dict(pitch=-10,bb=-13,L=(.9,.4,-.45),R=(.9,.4,-.45)),wave=dict(roll=7,L=(.55,.2,1),R=(1,.15,-.3)))
class Swimmer(Animal):
    swim=True;fur=False;skinmat='smooth';spine=[];cut_=(.3,.6)
    def swimbody(s,tag,J,out,hair,x):
        w=SW.get(s.tag,{});Rh=J['Rh'];hd=J['hd'];pts=[V(0,0,0)];a=s.a0;sb=0
        for i,(L,_) in enumerate(s.spine[1:]):
            a+=s.da[i]+w.get('bb',0)*.55;sb+=w.get('sb',0)*.55;d=V(np.sin(np.radians(sb)),np.sin(np.radians(a)),-np.cos(np.radians(a)));pts.append(pts[-1]+nrm(d)*L)
        P_=pts;rs=[q for _,q in s.spine];ax=nrm(P_[2]-P_[1]*.0-P_[0]);sx=V(1,0,0);fr=nrm(np.cross(sx,ax));Rb=np.stack([nrm(np.cross(fr,-ax))*1.,-fr if fr[1]>0 else fr,-ax],1).astype(F)
        # belly frame: X right, Y back, Z up the spine
        Z=-ax;Y=nrm(V(0,1,0)-Z*Z[1]);X=np.cross(Y,Z);Rb=np.stack([X,Y,Z],1).astype(F);fl=s.flat
        Q_=[P_[0]*.35+P_[1]*.65+V(0,.03,0)]+P_[1:];rq=[rs[1]*.93]+rs[1:]
        B=lambda P:chain(P*V(1,1/fl,1),[p*V(1,1/fl,1) for p in Q_],rq,.14)*.96
        B0=B;B=lambda P:np.maximum(B0(P),-(s.hbase(P)+.012))
        lo=np.min(P_,0)-.45;hi=np.max(P_,0)+.45;v,f=mesh(B,lo,hi,.0115);W=lambda p:world(p,hd,Rh).astype(F)
        out.append(dict(name='body',v=W(v),f=f,col=s.skin(v,P_,Rb).astype(F),mat=s.skinmat))
        # shirt
        t0,t1=s.cut_;pad=.026;S=[]
        for sd,k in((1,'L'),(-1,'R')):
            u=w.get(k,(1,.15,-.12));S.append((sd,Rb@V(sd*s.fin0[0],s.fin0[1],-s.fin0[2]),nrm(V(sd*u[0],-u[1],u[2]))))
        def sh(P,parts=False):
            q=P@Rb;d=B(P)-pad-.02*step(-t0,-t1,q[:,2]);sl=[];tb=d*1.
            for sd,o,u in S: e=cone(P,o-u*.06,o+u*.13,s.finr+.03,s.finr+.045);t=(P-o)@u;e=smax(e,t-.085,.012);sl.append((.085-t,e-tb));d=smin(d,e,.05)
            zc=-t0-.045*np.cos(np.arctan2(q[:,0],-q[:,1]));top=q[:,2]-zc;d=smax(d+.004*noise(q*V(1,1,2),14,3),top,.014);bot=-t1-q[:,2]+.02*np.cos(np.arctan2(q[:,0],-q[:,1]));d=smax(d,bot,.014);return (d,q,sl,-top,-bot) if parts else d
        v,f=mesh(sh,lo,hi,.0085);d,q,sl,top,bot=sh(v,True);c=np.tile(WHITE,(len(v),1));
        g=trims(sl,top);c=c*(1-.22*np.exp(-((bot-.034)/.004)**2))[:,None]
        lw,lz=s.logo;uv=np.stack([q[:,0]/lw+.5,(q[:,2]+lz)/(lw*1.057)+.5],1);uv[:,0]+=np.where(q[:,1]>-.02,np.sign(q[:,0]+1e-6)*6,0);uv[:,1]+=np.where((q[:,1]>-.02)&(np.abs(q[:,0])<lw*.7),9,0);out.append(dict(name='shirt',v=W(v),f=f,col=c.astype(F),g=g,mat='cloth',uv=uv))
        s.fins(out,S,P_,Rb,W,w,hd,Rh)
        R=rot(w.get('pitch',0),w.get('roll',0),0)
        for o in out:o['v']=(o['v']-hd)@R.T;o['v']=o['v'].astype(F)
        z=min(o['v'][:,2].min() for o in out)
        for o in out:o['v'][:,2]-=z
        J['hd']=V(0,0,-z);return out,hair
    def ribfin(s,out,W,o,dirv,n,L,wid,col,edge,name='fin',tipr=.5,ribs=6,bow=.25):
        """fan-shaped fin along dirv"""
        d=nrm(dirv);x=nrm(np.cross(n,d));R=np.stack([x,np.cross(d,x),d],1).astype(F);r=L*tipr*.55
        sd2=lambda q:smin(c2(q,(0,-.02),(0,L-r),wid,r),np.minimum(c2(q,(0,0),(-L*.3*tipr*1.6,L*.72),wid*.8,r*.72),c2(q,(0,0),(L*.3*tipr*1.6,L*.72),wid*.8,r*.72)),.05)
        def cf(q,sd): dd=sd(q);a=np.arctan2(q[:,0],q[:,1]+.06);t=a/.16;c=np.tile(col,(len(q),1));c=mix(c,edge,step(.13,.05,np.abs(t-np.round(t)))*.45*step(.05,.12,q[:,1]));return mix(c,edge,step(-.034,-.018,dd))
        fn=lambda P:smax(sd2(np.stack([P[:,0],P[:,2]],-1)),np.abs(P[:,1]+.006*np.cos(np.arctan2(P[:,0],P[:,2]+.06)/.16*6.283))-.016,.01)
        m=L*tipr+wid+.1;v,f=mesh(fn,(-m,-.05,-.12),(m,.05,L+.12),.0085);c=cf(np.stack([v[:,0],v[:,2]],-1),sd2);v=v.copy();v[:,1]+=bow*v[:,2]**2
        out.append(dict(name=name,v=W(world(v,o,R)),f=f,col=c.astype(F),mat='smooth'))
class Fish(Swimmer):
    name='fish';base='#F5701C';edge='#7A2A12';D=dict(headup=0)
    mouth=dict(w=.135,z=-.13,open=.14,smile=.06);yb=-.1;eyes=dict(x=.135,z=.085,r=(.088,.066,.112),yaw=20,iris='#1E4A9A',sink=.036);brows=dict(x=.145,z=.222,w=.055,arch=.016,tilt=-.012,col='#3A160A',th=.0135)
    spine=[(0,.31),(.32,.27),(.27,.225),(.2,.12),(.12,.07)];a0=4;da=(4,8,16,12);flat=.95;cut_=(.24,.68);logo=(.275,.495);fin0=(.215,-.02,.38);finr=.05
    def head(s,P,m): d=ell(P,(0,0,.02),(.335,.315,.335));d=smin(d,ell(absx(P),(.14,-.1,-.11),(.17,.17,.14)),.1);return smin(d,ell(P,(0,-.15,-.2-m['open']*.35),(.15,.15,.08)),.07)
    def headcol(s,P): 
        c=np.tile(C(s.base),(len(P),1));t=P[:,1]+.12*P[:,2]+.15*(P[:,0]/.33)**2*0;c=mix(c,C('#1C1210'),band(t,-.085,.055));c=mix(c,C('#FFFFFF'),band(t,-.067,.037));q=absx(P);return mix(c,C('#FFA24A'),.5*step(.05,-.2,P[:,1])*np.exp(-((q[:,0]/.2)**2+((P[:,2]+.02)/.2)**2)))
    def skin(s,P,p,Rb):
        c=np.tile(C(s.base),(len(P),1));d=np.stack([np.linalg.norm(P-q,axis=1) for q in p],1);ax=nrm(p[3]-p[2]);t=(P-p[2])@ax;c=mix(c,C('#1C1210'),band(t,.055,.185));c=mix(c,C('#FFFFFF'),band(t,.073,.167));u=(P-p[0]);k=u[:,1]+.12*u[:,2];c=np.where((u[:,2]>-.25)[:,None],s.headcol(P),c);return c
    def fins(s,out,S,p,Rb,W,w,hd,Rh):
        O,E=C(s.base),C(s.edge);n=Rb[:,1]
        for sd,o,u in S: s.ribfin(out,W,o+u*.02,u,nrm(np.cross(u,V(0,0,1))*sd+V(0,.0,.0)) if abs(u[2])<.9 else V(0,1,0),.34,.05,O,E,tipr=.55,bow=.12)
        ax=nrm(p[-1]-p[-2]);s.ribfin(out,W,p[-1]-ax*.03,ax,nrm(V(1,-1.1,0)),.38,.05,O,E,'tail',tipr=.95,bow=0)
        s.ribfin(out,W,V(0,.12,.27),nrm(V(0,.42,1)),nrm(V(1,-.4,0)),.3,.09,O,E,'dorsal',tipr=.95,bow=0);s.ribfin(out,W,p[2]+Rb@V(0,.18,.08),nrm(Rb@V(0,1,-.3)),V(1,0,0),.22,.06,O,E,'dorsal',tipr=.8,bow=0)
        for sd in(1,-1): s.ribfin(out,W,p[2]+Rb@V(sd*.1,-.08,-.17),nrm(Rb@V(sd*.55,-.25,-1)),nrm(Rb@V(sd*.2,-1,0)),.27,.04,O,E,'pelvic',tipr=.6,bow=.1)
class Whale(Swimmer):
    name='whale';base='#1F66C9';white='#F4F8FF';D=dict(headup=0)
    mouth=dict(w=.2,z=-.12,open=.2,smile=.075);yb=-.08;eyes=dict(x=.215,z=.085,r=(.064,.052,.088),yaw=36,iris='#1A3A6A',sink=.03);brows=dict(x=.21,z=.205,w=.05,arch=.012,tilt=-.012,col='#123E86',th=.013)
    spine=[(0,.36),(.36,.335),(.32,.285),(.24,.175),(.2,.095),(.12,.06)];a0=2;da=(3,8,14,2,-28);flat=.95;cut_=(.30,.80);logo=(.33,.59);fin0=(.27,-.0,.44);finr=.075
    hb=((-.55,-.66,-.5),(.55,.5,.55));hh=.0095;tw_=.8
    def head(s,P,m): d=ell(P,(0,0,.04),(.4,.38,.37));d=smin(d,ell(P,(0,-.2,.06),(.33,.26,.22)),.12);return smin(d,ell(P,(0,-.17,-.2-m['open']*.3),(.3,.25,.15)),.09)
    def headcol(s,P): c=np.tile(C(s.base),(len(P),1));t=P[:,2]+.10-.33*(P[:,1]+.15)*(P[:,1]>-.15)-.02*np.cos(P[:,0]*9);c=mix(c,C(s.white),step(.008,-.008,t+.45*np.maximum(P[:,1]+.02,0))*step(.14,.10,P[:,1]));return c
    def skin(s,P,p,Rb): c=np.tile(C(s.base),(len(P),1));q=P@Rb;t=q[:,1]+.06+.0*q[:,2];return mix(c,C(s.white),step(.01,-.01,t)*step(-.85,-.72,q[:,2]))
    mp=dict(teeth=False)
    def fins(s,out,S,p,Rb,W,w,hd,Rh):
        B=C(s.base)
        for sd,o,u in S:
            t=nrm(np.cross(u,V(0,1,0)));k=nrm(V(0,0,-1)-u*(-u[2]));a=o;b=o+u*.24+V(0,.02,0);c=b+nrm(u*.8+k*.35)*.16;y=nrm(np.cross(u,k));R=np.stack([u,y,np.cross(u,y)],1).astype(F);Q=[(z-a)@R for z in(a,b,c)];sc=V(1,2.6,1)
            v,f=mesh(lambda P:chain(P*sc,[z*sc for z in Q],[.085,.105,.02],.04)*.6,(-.12,-.09,-.3),(.55,.12,.3),.0095);out.append(dict(name='flipper',v=W(world(v,a,R)),f=f,col=np.tile(B*.95,(len(v),1)),mat='smooth'))
        ax=nrm(p[-1]-p[-2]);x=V(1,0,0);n=nrm(np.cross(x,ax));R=np.stack([x,np.cross(ax,x),ax],1).astype(F);sc=V(1,2.8,1)
        fl=lambda P:np.minimum(*[chain(P*sc,[V(0,0,-.03),V(sd*.17,0,.1),V(sd*.33,0,.17),V(sd*.42,0,.12)],[.065,.085,.06,.012],.05) for sd in(1,-1)])*.55
        v,f=mesh(fl,(-.5,-.08,-.15),(.5,.08,.32),.0095);out.append(dict(name='fluke',v=W(world(v,p[-1],R)),f=f,col=np.tile(B*.95,(len(v),1)),mat='smooth'))
        v,f=mesh(lambda P:cone(P*V(2.2,1,1),(0,.0,0),(0,.14,.05),.07,.012)*.7,(-.09,-.12,-.12),(.09,.2,.12),.009);out.append(dict(name='dorsal',v=W(world(v,p[2]+Rb@V(0,.25,-.02),Rb)),f=f,col=np.tile(B,(len(v),1)),mat='smooth'))
from animals import Bear
ALL={c.name:c for c in(Bear,Lion,Fish,Croc,Lamb,Bee,Whale,Giraffe,Crow,Kangaroo,Squirrel,Butterfly)}
