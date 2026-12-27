# Real-ESRGAN x4 (RRDBNet) through onnxruntime, weights read with a restricted unpickler
import zipfile,pickle,numpy as np,collections,onnx,sys
from onnx import helper as h, numpy_helper as nh, TensorProto as T
def load(p):
    z=zipfile.ZipFile(p);root=[n for n in z.namelist() if n.endswith('data.pkl')][0];base=root[:-8]
    class S: pass
    def reb(st,off,size,stride,*a): 
        n=int(np.prod(size)); return st[off:off+n].reshape(size).astype(np.float32)
    class U(pickle.Unpickler):
        def find_class(s,m,n):
            if n=='_rebuild_tensor_v2': return reb
            if n=='OrderedDict': return collections.OrderedDict
            if n in('FloatStorage','HalfStorage'): return n
            raise ValueError((m,n))
        def persistent_load(s,pid):
            return np.frombuffer(z.read(base+'data/'+pid[2]),np.float32 if pid[1]=='FloatStorage' else np.float16)
    d=U(z.open(root)).load(); return d.get('params_ema',d.get('params',d))
def build(pth,out):
    w=load(pth);nodes=[];init=[];k=[0]
    def nn(): k[0]+=1; return f't{k[0]}'
    def conv(x,name):
        for s in('weight','bias'): init.append(nh.from_array(np.ascontiguousarray(w[f'{name}.{s}']),f'{name}.{s}'))
        o=nn();nodes.append(h.make_node('Conv',[x,name+'.weight',name+'.bias'],[o],kernel_shape=[3,3],pads=[1]*4));return o
    def lr(x): o=nn();nodes.append(h.make_node('LeakyRelu',[x],[o],alpha=.2));return o
    def add(a,b,s=False):
        if s: o=nn();nodes.append(h.make_node('Mul',[a,'c02'],[o]));a=o
        o=nn();nodes.append(h.make_node('Add',[a,b],[o]));return o
    init.append(nh.from_array(np.float32(.2),'c02'));init.append(nh.from_array(np.float32([1,1,2,2]),'sc'))
    f=conv('x','conv_first');b=f;nb=1+max(int(x.split('.')[1]) for x in w if x.startswith('body.'))
    for i in range(nb):
        r=b
        for j in(1,2,3):
            xs=[b]
            for c in range(1,6):
                if c>1: o=nn();nodes.append(h.make_node('Concat',xs,[o],axis=1));q=o
                else:q=xs[0]
                q=conv(q,f'body.{i}.rdb{j}.conv{c}')
                xs.append(lr(q) if c<5 else q)
            b=add(xs[5],b,True)
        b=add(b,r,True)
    f=add(conv(b,'conv_body'),f)
    for u in('conv_up1','conv_up2'):
        o=nn();nodes.append(h.make_node('Resize',[f,'','sc'],[o],mode='nearest',coordinate_transformation_mode='asymmetric',nearest_mode='floor'));f=lr(conv(o,u))
    f=conv(lr(conv(f,'conv_hr')),'conv_last');nodes.append(h.make_node('Identity',[f],['y']))
    g=h.make_graph(nodes,'e',[h.make_tensor_value_info('x',T.FLOAT,[1,3,None,None])],[h.make_tensor_value_info('y',T.FLOAT,None)],init)
    onnx.save(h.make_model(g,opset_imports=[h.make_opsetid('',13)],ir_version=8),out)
if __name__=='__main__': build('dl/esr.pth','dl/esr.onnx'); build('dl/esrg.pth','dl/esrg.onnx')
