import copy
from kit import STAND,REL
def P(**k): p=copy.deepcopy(STAND);p.update(k);return p
FIST=dict(u=(.75,.35,-.2),f=(.15,.35,1),h='fist',t=(-1,.3,0))
UP=dict(u=(.8,.25,.35),f=(.35,.1,1),h='open',t=(-1,.1,.3))
HIP=dict(u=(.85,-.15,-.6),f=(-.75,.35,-.35),h='fist',t=(0,1,.2))
def L(u,f,yaw=12,p=0,roll=0): return dict(u=u,f=f,yaw=yaw,p=p,roll=roll)
WAVE=dict(u=(.85,.15,.1),f=(.35,.12,1),h='open',t=(-1,0,.15))
POSES=dict(
 front=dict(pose=P(),e='smile',yaw=0),side=dict(pose=P(),e='smile',yaw=90),back=dict(pose=P(),e='smile',yaw=180),
 happy=dict(pose=P(L=HIP,R=dict(u=(.7,.45,-.35),f=(.2,.45,.85),h='thumb',t=(-.25,.1,1))|dict(t=(-.2,.0,1),f=(.1,.95,.35)),head=(0,4,0)),e='happy',yaw=-14,bust=1),
 excited=dict(pose=P(L=FIST,R=FIST,head=(-4,0,0)),e='excited',yaw=-14,bust=1),
 thinking=dict(pose=P(L=dict(u=(.35,.75,-.75),f=(-.62,.42,.9),h='fist',t=(0,.3,1)),R=HIP,head=(3,-7,-6)),e='thinking',yaw=-14,bust=1),
 surprised=dict(pose=P(L=dict(u=(.75,.45,-.35),f=(.05,.25,1),h='open',t=(-1,.2,0)),R=dict(u=(.75,.45,-.35),f=(.05,.25,1),h='open',t=(-1,.2,0)),head=(-5,0,0)),e='surprised',yaw=-14,bust=1),
 walk=dict(pose=P(L=dict(u=(.35,-.55,-.8),f=(.15,-.1,-1),h='relax',t=(-.3,.9,0)),R=dict(u=(.35,.6,-.75),f=(0,.95,-.15),h='relax',t=(-.4,.2,1)),l=L((.03,.62,-.8),(0,.25,-1),6,-22),r=L((.03,-.32,-.95),(0,-.62,-.75),6,34),lean=(4,0,-5),head=(-2,0,6)),e='smile',yaw=-48),
 run=dict(pose=P(L=dict(u=(.4,-.85,-.45),f=(.0,.75,-.5),h='fist',t=(0,.4,1)),R=dict(u=(.4,.75,-.5),f=(-.1,.6,.85),h='fist',t=(-.7,.3,.3)),l=L((.03,1,-.25),(0,-.25,-1),4,-6),r=L((.03,-.62,-.8),(0,-1,-.12),4,68),lean=(15,0,-10),head=(-12,0,8)),e='happy',yaw=-52),
 dance=dict(pose=P(L=dict(u=(.75,.1,.75),f=(.15,.05,1),h='open',t=(-1,.1,.2)),R=dict(u=(.9,-.1,-.45),f=(-.7,.35,-.45),h='fist',t=(0,1,.2)),l=L((.75,.35,-.6),(.35,.05,-1),28,-14),r=L((.12,.05,-1),(.02,-.12,-1),16,0),lean=(0,-9,0),pel=(0,6,0),head=(0,9,0)),e='happy',yaw=-16),
 jump=dict(pose=P(L=dict(u=(.65,.1,.8),f=(.3,0,1),h='open',t=(-1,.1,.2)),R=dict(u=(.65,.1,.8),f=(.3,0,1),h='open',t=(-1,.1,.2)),l=L((.5,.75,-.45),(.12,-.75,-.75),16,26),r=L((.42,.35,-.8),(.1,-1,-.35),14,52),head=(-6,0,0)),e='excited',yaw=-20),
 sit=dict(pose=P(L=dict(u=(.5,.35,-.85),f=(-.3,.75,-.45),h='relax',t=(-.6,.4,0)),R=dict(u=(.5,.35,-.85),f=(-.3,.75,-.45),h='relax',t=(-.6,.4,0)),l=L((.42,1,-.12),(.12,1,-.18),14,-78),r=L((.42,1,-.12),(.12,1,-.18),14,-78),lean=(-3,0,0)),e='smile',yaw=-28,pitch=8),
 wave=dict(pose=P(L=WAVE,R=HIP,head=(0,5,0),lean=(0,3,0)),e='happy',yaw=-18),
)
