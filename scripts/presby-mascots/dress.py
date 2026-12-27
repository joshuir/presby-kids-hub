import cv2,numpy as np
from scipy import ndimage as nd
R=dict(bear=([(505,800,825,1108)],2),lion=([(558,915,838,1180)],0),fish=([(618,860,850,1072)],-4),crocodile=([(645,725,830,815),(645,915,975,1112)],0),lamb=([(562,782,838,1062)],-1),bee=([(310,838,555,1068)],5),
 whale=([(596,842,942,1155)],8),giraffe=([(345,862,568,1082)],0),crow=([(690,660,922,898)],2),kangaroo=([(485,764,690,968)],1),squirrel=([(740,755,968,988)],0),butterfly=([(464,668,618,820)],8))
CR=dict(crocodile=(797,1050,136)) # crest centre and width where the arms leave less room
crest=cv2.imread('ref/logo.png',-1).astype(np.float32)
BL=np.array([0xC8,0x50,0x1E],np.float32)/255
def ncv(img,w,s):
    k=lambda a:cv2.GaussianBlur(a.astype(np.float32),(0,0),s);return k(img*w[...,None])/(k(w)[...,None]+1e-5)
def heal(img,D,ok,it=260):
    """fill D by spreading the surrounding cloth inwards; only real cloth (ok) feeds it"""
    ys,xs=np.where(D);y0,y1,x0,x1=max(ys.min()-40,0),ys.max()+40,max(xs.min()-40,0),xs.max()+40;I=img[y0:y1,x0:x1].copy();d=D[y0:y1,x0:x1];o=ok[y0:y1,x0:x1]&~d;P=None
    ker=np.float32([[0,1,0],[1,0,1],[0,1,0]])
    for k in(16,8,4,2,1):
        sz=(max(2,I.shape[1]//k),max(2,I.shape[0]//k));w=cv2.resize(o.astype(np.float32),sz,interpolation=cv2.INTER_AREA);v=cv2.resize(I*o[...,None],sz,interpolation=cv2.INTER_AREA)/np.maximum(w,1e-4)[...,None];kn=w>.6;un=(cv2.resize(d.astype(np.float32),sz,interpolation=cv2.INTER_AREA)>.02)&~kn;act=(kn|un).astype(np.float32)
        cur=np.where(kn[...,None],v,cv2.resize(P,sz,interpolation=cv2.INTER_LINEAR) if P is not None else v[kn].mean(0));W_=np.maximum(cv2.filter2D(act,-1,ker),1e-4)[...,None]
        for _ in range(it): cur=np.where(un[...,None],cv2.filter2D(cur*act[...,None],-1,ker)/W_,cur)
        # keep unknown rest sensible for the next level
        P=np.where(act[...,None]>0,cur,cv2.GaussianBlur(cur*act[...,None],(0,0),3)/np.maximum(cv2.GaussianBlur(act,(0,0),3),1e-3)[...,None]).astype(np.float32)
    out=img.copy();out[y0:y1,x0:x1]=np.where(d[...,None],P,I);return out
for n,(rects,ang) in R.items():
    a=cv2.imread(f'cut/{n}-up.png').astype(np.float32)/255;m=cv2.imread(f'cut/{n}-ma.png',0).astype(np.float32)/255;H,W=m.shape
    hsv=cv2.cvtColor(a.astype(np.float32),cv2.COLOR_BGR2HSV);h,s,v=cv2.split(hsv);yy,xx=np.mgrid[:H,:W]
    if n=='whale': mg=cv2.imread(f'cut/{n}-mg.png',0).astype(np.float32)/255;m=np.where(yy>1150,mg*np.clip((1665-yy)/60,0,1),m)
    # 1. the old mark off the shirt
    ink=np.zeros((H,W),bool)
    for x0,y0,x1,y1 in rects:
        z=np.zeros((H,W),bool);z[y0:y1,x0:x1]=True;q=z&((s>.16)|(v<.72))
        if n=='crocodile': q&=~((h>62)&(h<126)&(s>.35)&(v>.12)&~((h>118)&(v<.62)))
        l,k=nd.label(q);
        for i in range(1,k+1):
            c=l==i;ys,xs=np.where(c)
            # pieces cut by the frame of the box belong to something else (an arm, a sleeve)
            if n!='crocodile' and (xs.min()<=x0 or xs.max()>=x1-1 or ys.max()>=y1-1): continue
            if len(xs)>25: ink|=c
    if n=='crocodile':
        q=lambda L:np.int32([(330+x/1.0388,640+y/1.0388) for x,y in L]);Z=np.zeros((H,W),np.uint8);cv2.fillPoly(Z,[q([(352,140),(420,98),(492,98),(497,119),(470,129),(410,151),(366,164),(355,160)]),q([(335,385),(400,371),(455,346),(490,320),(540,341),(600,361),(632,369),(632,482),(335,482)])],1);Z=Z>0;arm=~Z&(yy<1000)|(yy<930)
    if 0:
        arm=nd.binary_opening((h>62)&(h<124)&(s>.4)&(v>.2),iterations=3);l,k=nd.label(arm);arm=l==1+np.argmax(nd.sum(arm,l,range(1,k+1)));arm=nd.binary_dilation(arm,iterations=7);ink&=~arm
    D=nd.binary_dilation(ink,iterations=11)
    if n=='crocodile':
        bx=np.zeros((H,W),bool);bx[640+92:640+172,330+336:330+490]=True;b2=np.zeros((H,W),bool);b2[640+285:640+345,330+425:330+500]=True;bx|=b2&((h<18)|(h>335));D=Z|nd.binary_dilation(bx&(s>.45)&((h<18)|(h>335)|((h>135)&(h<215))),iterations=4)
    ok=(s<.16)&(v>.74)&(m>.9)&~nd.binary_dilation(D,iterations=2)
    f=heal(a,nd.binary_dilation(D,iterations=2),ok);e=cv2.GaussianBlur(D.astype(np.float32),(0,0),1.)[...,None];a=a*(1-e)+f*e
    if n=='crocodile': # small mark on the shorts
        z=np.zeros((H,W),bool);z[1270:1430,850:1010]=True;q=z&((s<.55)|(v>.62)|(h<120)|(h>175));q=nd.binary_dilation(q&z,iterations=13)&z;ok=nd.binary_dilation(z,iterations=30)&~q&(h>125)&(h<175)&(s>.8);f=heal(a,nd.binary_dilation(q,iterations=2),ok);e=cv2.GaussianBlur(q.astype(np.float32),(0,0),1.5)[...,None];a=a*(1-e)+f*e
    if n=='crocodile':
        pass
        # the arms' soft shadow, continued across the mended cloth
        hs2=cv2.cvtColor(a.astype(np.float32),cv2.COLOR_BGR2HSV);cl=(hs2[...,1]<.16)&(hs2[...,2]>.70);ab=np.zeros((H,W),bool);ab[860:1030,480:1010]=True;ab&=~cl;d=nd.distance_transform_edt(~ab);zz=cv2.GaussianBlur((Z&(yy>900)&cl).astype(np.float32),(0,0),1)[...,None]
        a=(a*(1-zz*(1-np.float32([.86,.81,.82]))*np.exp(-(d/40)**2)[...,None])).astype(np.float32)
        hs2=cv2.cvtColor(a.astype(np.float32),cv2.COLOR_BGR2HSV);sh_=((hs2[...,1]<.16)&(hs2[...,2]>.74)&(m>.9)).astype(np.float32);z=np.zeros((H,W),np.float32);z[985:1125,600:705]=1;z=cv2.GaussianBlur(z,(0,0),8)[...,None]*nd.binary_erosion(sh_>0,iterations=3)[...,None];a=(a*(1-z)+ncv(a.astype(np.float32),sh_,20)*z).astype(np.float32)
        z=np.zeros((H,W),bool);z[1240:1450,820:1020]=True;q=nd.binary_dilation(z&((hs2[...,1]<.86)|(hs2[...,2]>.6)),iterations=4);a=heal(a,q,nd.binary_dilation(z,iterations=20)&~q&(hs2[...,1]>.86))
    # 2. the old green kit -> Children's Service blue
    hsv=cv2.cvtColor(a.astype(np.float32),cv2.COLOR_BGR2HSV);h,s,v=cv2.split(hsv)
    g=np.clip((h-(np.where((yy>1100)&(xx>470)|(yy>610)&(yy<760)&(xx>430),106,126) if n=='crocodile' else 98))/8,0,1)*np.clip((184-h)/8,0,1)*np.clip((s-.22)/.2,0,1)
    if n=='butterfly':
        P=np.array([(70,90),(140,62),(205,92),(255,82),(295,165),(262,212),(232,232),(235,300),(222,465),(-10,455),(-5,330),(50,285),(60,205),(66,140)])+[370,520];z=np.zeros((H,W),np.uint8);cv2.fillPoly(z,[P.astype(np.int32)],1);z[1130:]=1;g=g*cv2.GaussianBlur(z.astype(np.float32),(0,0),1.5)
    if n=='crocodile': g=np.where((yy<610)|((xx<330)&(yy>900)&(yy<1500)),0,g)
    if n=='fish': pass
    val=np.clip(v*1.62,0,1);S=np.clip(s*.92,0,1);b=np.stack([val*np.ones_like(v),val*(1-S*.66),val*(1-S*.90)],-1);g=cv2.GaussianBlur(g.astype(np.float32),(0,0),.7)[...,None];a=a*(1-g)+b*g
    # 3. the church crest
    x0,y0,x1,y1=rects[-1]
    if n in CR: cx,cy,w=CR[n]
    else: cx,cy,w=(x0+x1)/2-dict(fish=16,butterfly=9).get(n,0),(y0+y1)/2-dict(butterfly=3).get(n,0),(x1-x0)*dict(fish=.88,butterfly=.86,bee=.92).get(n,.98)
    ch,cw=crest.shape[:2];k=w/cw;t=np.radians(ang);A=np.float32([[k*.96*np.cos(t),-k*np.sin(t),0],[k*.96*np.sin(t),k*np.cos(t),0]]);A[:,2]=[cx-A[0,0]*cw/2-A[0,1]*ch/2,cy-A[1,0]*cw/2-A[1,1]*ch/2]
    sm=cv2.GaussianBlur(crest,(0,0),max(.1,.42/k-.3));L=cv2.warpAffine(sm,A,(W,H),flags=cv2.INTER_LINEAR);al=L[...,3:]/255
    sh=cv2.GaussianBlur(a.max(-1),(0,0),6)[...,None]
    if n=='crocodile': al=al*(~arm)[...,None]
    a=a*(1-al)+np.clip(L[...,:3]/255*np.clip(sh*1.02,0,1),0,1)*al
    # 4. clean edges
    M=np.clip((m-.22)/.6,0,1);l,k=nd.label(M>.3);sz=nd.sum(M>.3,l,range(1,k+1));keep=[1+np.argmax(sz)]+([i+1 for i in range(k) if sz[i]>1500 and nd.center_of_mass(l==i+1)[0]>1150] if n=='whale' else []);keepm=nd.binary_dilation(np.isin(l,keep),iterations=6);M=M*keepm
    
    if n not in('bee','whale'):
        l,k=nd.label(M<.5);sz=nd.sum(M<.5,l,range(1,k+1));bd=set(l[0])|set(l[-1])|set(l[:,0])|set(l[:,-1]);out_=np.isin(l,[i for i in range(1,k+1) if i in bd or sz[i-1]>1200 and M[l==i].mean()<.12]);rim=nd.binary_dilation(out_,iterations=12);M=np.where(rim,M,1)
        if n=='lion': w_=cv2.cvtColor(a.astype(np.float32),cv2.COLOR_BGR2HSV);M=np.where(nd.binary_dilation((w_[...,1]<.45)&(w_[...,2]>.6)&rim&(xx<270)&(yy>1080)&(yy<1560),iterations=2),0,M)
    if n=='kangaroo':
        z=np.zeros((H,W),np.uint8);cv2.fillPoly(z,[np.int32([(20,135),(85,96),(112,100),(141,117),(168,131),(184,142),(160,172),(90,175)])+[600,1330]],1);z=z>0;M=np.where(z,1,M);rim=rim&~z
    core=M>.97;idx=nd.distance_transform_edt(~nd.binary_erosion(core,iterations=3),return_distances=False,return_indices=True);near=(M>0)&~nd.binary_erosion(core,iterations=3);near=near&rim if n not in('bee','whale') else near
    if n not in('bee','whale'): fg=a[idx[0],idx[1]];a=np.where(near[...,None],fg*.93+a*.07,a)
    ys,xs=np.where(M>.05);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1;c=np.dstack([a,M])[y0:y1,x0:x1];CW,CH=1600,2000;k=min(CW*.92/c.shape[1],CH*.94/c.shape[0],1.12)
    p=c.copy();p[...,:3]*=p[...,3:];p=cv2.resize(p,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC);o=np.zeros((CH,CW,4),np.float32);oy=(CH-p.shape[0])//2;ox=(CW-p.shape[1])//2;o[oy:oy+p.shape[0],ox:ox+p.shape[1]]=p
    o=np.clip(o,0,1);o[...,:3]=np.where(o[...,3:]>.004,o[...,:3]/np.maximum(o[...,3:],1e-4),0);cv2.imwrite(f'main/{n}-main.png',(np.clip(o,0,1)*255+.5).astype(np.uint8))
