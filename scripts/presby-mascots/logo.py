import cv2,numpy as np
from scipy import ndimage as nd
a=cv2.imread('ref/logo-shot.png')[186:715,400:901]; g=a.astype(int)
bg=(np.abs(g-230).max(-1)<16)&((g.max(-1)-g.min(-1))<6)
l,n=nd.label(bg);z=4;k=set(l[z])|set(l[-z-1])|set(l[:,z])|set(l[:,-z-1]);k.discard(0);k=[i for i in k if (l==i).sum()>300];m=~np.isin(l,k);m[:z]=m[:z]&False;m[-z:]=False;m[:,:3]=False;m[:,-3:]=False
m=nd.binary_opening(nd.binary_fill_holes(m),iterations=2);l,n=nd.label(m);m=l==1+np.argmax(nd.sum(m,l,range(1,n+1)))
S=3;y=cv2.resize(a,None,fx=S,fy=S,interpolation=cv2.INTER_LANCZOS4);A=cv2.GaussianBlur(cv2.resize(m.astype(np.float32),(y.shape[1],y.shape[0]),interpolation=cv2.INTER_CUBIC),(0,0),2.2);A=np.clip((A-.55)/.35,0,1)*255
ys,xs=np.where(A>8);o=np.dstack([y,A])[ys.min():ys.max()+1,xs.min():xs.max()+1];cv2.imwrite('ref/logo.png',o.astype(np.uint8));print(o.shape)
z=o[:,:,:3]*(o[:,:,3:]/255)+(1-o[:,:,3:]/255)*np.array([90,160,90]);cv2.imwrite('/tmp/l.png',cv2.resize(z.astype(np.uint8),None,fx=.4,fy=.4,interpolation=cv2.INTER_AREA))
