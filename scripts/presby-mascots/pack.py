"""Checks every picture, then writes the master folders and the website copies."""
import os,sys,shutil,zipfile,numpy as np
from PIL import Image
from scipy import ndimage as nd
N='bear lion fish crocodile lamb bee whale giraffe crow kangaroo squirrel butterfly'.split()
M={'front':'front','side':'side','back':'back','happy':'happy','excited':'excited','thinking':'thinking','surprised':'surprised','walk':'walking','run':'running','dance':'dancing','jump':'jumping','sit':'sitting','wave':'waving'}
SUB={**{k:'views' for k in('front','side','back')},**{k:'expressions' for k in('happy','excited','thinking','surprised')},**{k:'poses' for k in('walking','running','dancing','jumping','sitting','waving')}}
AV=dict(bear=(.5,.235,.42),lion=(.5,.24,.46),fish=(.60,.40,.46),crocodile=(.52,.20,.46),lamb=(.45,.22,.44),bee=(.5,.28,.40),whale=(.6,.30,.56),giraffe=(.6,.17,.34),crow=(.56,.24,.42),kangaroo=(.52,.24,.36),squirrel=(.60,.27,.44),butterfly=(.62,.30,.34))
def check(p,bust,n):
    im=Image.open(p);a=np.asarray(im);e=[]
    if im.mode!='RGBA': return ['no transparency']
    al=a[...,3];h,w=al.shape
    if abs(w/h-.8)>.001: e.append('size')
    if al[:4].max()>8 or al[:,:3].max()>8 or al[:,-3:].max()>8: e.append('touches edge')
    if not bust and al[-3:].max()>8: e.append('touches bottom')
    l,k=nd.label(al>40);s=nd.sum(al>40,l,range(1,k+1))
    if s.max()/s.sum()<(.93 if n=='whale' else .985): e.append(f'loose pieces {s.max()/s.sum():.3f}')
    if (al>250).sum()/(h*w)<.10: e.append('too small')
    return e
def bottom_cut(p): a=np.asarray(Image.open(p))[...,3];return a[-3:].max()>8
who=sys.argv[1].split(',') if len(sys.argv)>1 else N;W='/home/claude/presby-kids-hub/public/presby-mascots';O='presby-mascots';bad=0;tot=0
for n in who:
    d=f'{O}/{n}';shutil.rmtree(d,ignore_errors=True)
    for s in('main','views','expressions','poses','source'): os.makedirs(f'{d}/{s}')
    os.makedirs(f'{W}/{n}',exist_ok=True);src={'main':f'main/{n}-main.png',**{v:f'final/{n}/{n}-{k}.png' for k,v in M.items()}}
    for tag,p in src.items():
        if not os.path.exists(p): print('MISSING',n,tag);bad+=1;continue
        e=check(p,SUB.get(tag)=='expressions',n);tot+=1
        if e: print(n,tag,e);bad+=1
        im=Image.open(p).convert('RGBA');a=np.array(im);a[a[...,3]<3]=0;im=Image.fromarray(a);im.save(f"{d}/{SUB.get(tag,'main')}/{n}-{tag}.png",compress_level=6)
        im.resize((640,800),Image.LANCZOS).save(f'{W}/{n}/{n}-{tag}.webp',quality=84,method=6,alpha_quality=90)
    im=Image.open(f'{d}/main/{n}-main.png');w,h=im.size;al=np.asarray(im)[...,3];cx,cy,r=AV[n];r=r*w;box=(int(cx*w-r/1),int(cy*h-r/1),int(cx*w+r/1),int(cy*h+r/1))
    c=Image.new('RGBA',(box[2]-box[0],box[3]-box[1]));c.paste(im.crop((max(box[0],0),max(box[1],0),min(box[2],w),min(box[3],h))),(max(-box[0],0),max(-box[1],0)));c=c.resize((512,512),Image.LANCZOS);c.save(f'{d}/main/{n}-avatar.png');c.resize((256,256),Image.LANCZOS).save(f'{W}/{n}/{n}-avatar.webp',quality=86,method=6)
    if os.path.exists(f'glb/{n}.glb'): shutil.copy(f'glb/{n}.glb',f'{d}/source/{n}.glb')
print('checked',tot,'problems',bad)
