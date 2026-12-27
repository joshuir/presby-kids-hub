import cv2,numpy as np,onnxruntime as ort
from scipy import ndimage as nd
import sys;im=cv2.imread(sys.argv[1])
B=dict(bear=(0,8,272,456),lion=(270,4,548,458),fish=(526,48,812,362),crocodile=(748,8,1042,452),lamb=(1036,24,1320,452),bee=(1306,16,1536,454),
 whale=(0,518,322,922),giraffe=(312,506,530,930),crow=(514,560,830,930),kangaroo=(806,512,1034,922),squirrel=(990,540,1310,924),butterfly=(1304,560,1536,920))
S=ort.InferenceSession('dl/isnet.onnx');G=ort.InferenceSession('dl/isnetg.onnx');U=ort.InferenceSession('dl/esr.onnx')
def mask(s,c):
    h,w=c.shape[:2];k=1024/max(h,w);r=cv2.resize(c,(int(w*k),int(h*k)),interpolation=cv2.INTER_CUBIC)
    p=np.full((1024,1024,3),255,np.uint8);y0=(1024-r.shape[0])//2;x0=(1024-r.shape[1])//2;p[y0:y0+r.shape[0],x0:x0+r.shape[1]]=r
    x=p[:,:,::-1].astype(np.float32)/255
    x=(x-(np.float32([.485,.456,.406]) if s is S else .5))/(1.)
    o=s.run(None,{s.get_inputs()[0].name:x.transpose(2,0,1)[None].astype(np.float32)})[0][0,0]
    o=(o-o.min())/(o.max()-o.min()+1e-6);o=o[y0:y0+r.shape[0],x0:x0+r.shape[1]]
    return cv2.resize(o,(w*4,h*4),interpolation=cv2.INTER_CUBIC).clip(0,1)
for n,(a,b,c,d) in B.items():
    p=8;q=cv2.copyMakeBorder(im[b:d,a:c],p,p,p,p,cv2.BORDER_CONSTANT,value=(253,253,253))
    y=U.run(None,{'x':q[:,:,::-1].astype(np.float32).transpose(2,0,1)[None]/255})[0][0].clip(0,1).transpose(1,2,0)[:,:,::-1]*255
    y=y.astype(np.uint8);cv2.imwrite(f'cut/{n}-up.png',y)
    cv2.imwrite(f'cut/{n}-ma.png',(mask(S,q)*255).astype(np.uint8));cv2.imwrite(f'cut/{n}-mg.png',(mask(G,q)*255).astype(np.uint8));print(n,y.shape,flush=True)
