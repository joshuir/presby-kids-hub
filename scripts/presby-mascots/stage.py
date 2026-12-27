import warnings;warnings.filterwarnings('ignore')
import bpy,numpy as np,time,mathutils,os
F=np.float32
def nodes(m): m.use_nodes=True;return m.node_tree
class Stage:
    def __init__(s,w=1000,h=1250,spp=28,logo='ref/logo.png'):
        bpy.ops.wm.read_factory_settings(use_empty=True);sc=s.sc=bpy.context.scene;r=sc.render;r.engine='CYCLES';c=sc.cycles;c.device='CPU';c.samples=max(1,spp);c.use_adaptive_sampling=True;c.adaptive_threshold=.045
        c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.max_bounces=5;c.diffuse_bounces=2;c.glossy_bounces=2;c.transparent_max_bounces=6;c.transmission_bounces=2;c.caustics_reflective=False;c.caustics_refractive=False;c.sample_clamp_indirect=4
        r.film_transparent=True;r.resolution_x=w;r.resolution_y=h;r.image_settings.file_format='PNG';r.image_settings.color_mode='RGBA';r.image_settings.compression=15;r.use_persistent_data=False
        sc.view_settings.view_transform='Standard';sc.view_settings.look='None'
        W=bpy.data.worlds.new('w');sc.world=W;nt=nodes(W);bg=nt.nodes['Background']
        tc=nt.nodes.new('ShaderNodeTexCoord');sx=nt.nodes.new('ShaderNodeSeparateXYZ');mr=nt.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=-1;mr.inputs[2].default_value=1;cr=nt.nodes.new('ShaderNodeValToRGB')
        cr.color_ramp.elements[0].color=(.42,.36,.34,1);cr.color_ramp.elements[1].color=(.85,.93,1,1);nt.links.new(tc.outputs['Generated'],sx.inputs[0]);nt.links.new(sx.outputs[2],mr.inputs[0]);nt.links.new(mr.outputs[0],cr.inputs[0]);nt.links.new(cr.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=.62
        def area(loc,e,size,col=(1,1,1)):
            l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=size;l.color=col;o=bpy.data.objects.new('l',l);o.location=loc;o.rotation_euler=(mathutils.Vector((0,0,1))-o.location).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(o);o.parent=s.rig;return o
        s.rig=bpy.data.objects.new('rig',None);sc.collection.objects.link(s.rig)
        area((-2.8,-4.2,4.2),228,2.0,(1,.965,.91));area((4.2,-3.2,1.6),62,3.2,(.86,.93,1));area((2.4,3.8,3.6),260,1.8,(1,.97,.93));area((-3.6,3.2,2.4),130,1.8,(.88,.94,1))
        cam=bpy.data.cameras.new('c');s.cam=bpy.data.objects.new('c',cam);cam.lens=110;cam.sensor_width=36;sc.collection.objects.link(s.cam);sc.camera=s.cam
        s.tmp=[];s.M=s.mats(logo)
    def mats(s,logo):
        M={}
        def mk(n,rough,spec=.4,sub=0,coat=0,sheen=0,bump=None,emit=0):
            m=bpy.data.materials.new(n);nt=nodes(m);b=nt.nodes['Principled BSDF'];a=nt.nodes.new('ShaderNodeAttribute');a.attribute_name='col';nt.links.new(a.outputs['Color'],b.inputs['Base Color'])
            b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=spec;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.12;b.inputs['Sheen Weight'].default_value=sheen
            if sub: b.inputs['Subsurface Weight'].default_value=sub;b.inputs['Subsurface Radius'].default_value=(.06,.03,.02);b.inputs['Subsurface Scale'].default_value=.6
            if emit: b.inputs['Emission Color'].default_value=(1,1,1,1);b.inputs['Emission Strength'].default_value=emit
            if bump:
                k,sc,st,d=bump;t=nt.nodes.new('ShaderNodeTexNoise' if k=='n' else 'ShaderNodeTexVoronoi');t.inputs['Scale'].default_value=sc
                tc=nt.nodes.new('ShaderNodeTexCoord');nt.links.new(tc.outputs['Object'],t.inputs['Vector']);bp=nt.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=st;bp.inputs['Distance'].default_value=d;nt.links.new(t.outputs[0],bp.inputs['Height']);nt.links.new(bp.outputs[0],b.inputs['Normal'])
            if n in('skin','smooth','scales'):
                ka=nt.nodes.new('ShaderNodeAttribute');ka.attribute_name='k';sx=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(ka.outputs['Vector'],sx.inputs[0]);prev=a.outputs['Color']
                for ch,cc in((1,(.068,.003,.006)),(0,(.011,.0045,.0025))):
                    mr=nt.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=.0008;mr.inputs[2].default_value=-.0008;nt.links.new(sx.outputs[ch],mr.inputs[0]);mm=nt.nodes.new('ShaderNodeMix');mm.data_type='RGBA';nt.links.new(mr.outputs[0],mm.inputs[0]);nt.links.new(prev,mm.inputs[6]);mm.inputs[7].default_value=(*cc,1);prev=mm.outputs[2]
                nt.links.new(prev,b.inputs['Base Color'])
            M[n]=m;return m
        mk('skin',.62,.3,sub=.12);mk('fur',.72,.22);mk('smooth',.42,.42,sub=.15,bump=('n',26,.10,.01));mk('scales',.4,.45,bump=('v',30,.32,.012));mk('shoe',.42,.45,coat=.08);mk('eye',.3,.25);mk('glint',.3,emit=1.6);mk('gloss',.22,.5,coat=.3);mk('beak',.42,.35,sub=.05);mk('feather',.5,.4)
        c=mk('cloth',.8,.18,sheen=.15,bump=('n',190,.12,.004));nt=c.node_tree;b=nt.nodes['Principled BSDF'];a=[n for n in nt.nodes if n.type=='ATTRIBUTE'][0]
        from kit import YEL,RED,BLUE
        ga=nt.nodes.new('ShaderNodeAttribute');ga.attribute_name='g';sx=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(ga.outputs['Vector'],sx.inputs[0]);prev=a.outputs['Color']
        for ch,cc in((1,YEL),(2,RED),(0,BLUE)):
            mr=nt.nodes.new('ShaderNodeMapRange');mr.inputs[1].default_value=.0007;mr.inputs[2].default_value=-.0007;nt.links.new(sx.outputs[ch],mr.inputs[0]);mm=nt.nodes.new('ShaderNodeMix');mm.data_type='RGBA';nt.links.new(mr.outputs[0],mm.inputs[0]);nt.links.new(prev,mm.inputs[6]);mm.inputs[7].default_value=(*[float(x) for x in cc],1);prev=mm.outputs[2]
        if os.path.exists(logo):
            u=nt.nodes.new('ShaderNodeUVMap');u.uv_map='logo';i=nt.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(os.path.abspath(logo));i.extension='CLIP';i.interpolation='Cubic';mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA'
            nt.links.new(u.outputs[0],i.inputs[0]);nt.links.new(i.outputs['Alpha'],mx.inputs[0]);nt.links.new(prev,mx.inputs[6]);nt.links.new(i.outputs['Color'],mx.inputs[7]);nt.links.new(mx.outputs[2],b.inputs['Base Color'])
        w=mk('wing',.25,.5,coat=.4);b=w.node_tree.nodes['Principled BSDF'];b.inputs['Alpha'].default_value=.72
        return M
    def clear(s):
        for o in s.tmp:
            d=o.data;bpy.data.objects.remove(o,do_unlink=True)
            (bpy.data.meshes if isinstance(d,bpy.types.Mesh) else bpy.data.hair_curves).remove(d)
        s.tmp=[]
    def mesh(s,o):
        v,f=np.asarray(o['v'],F),np.asarray(o['f'],np.int32);m=bpy.data.meshes.new(o['name']);m.vertices.add(len(v));m.vertices.foreach_set('co',v.ravel());m.loops.add(f.size);m.loops.foreach_set('vertex_index',f.ravel());m.polygons.add(len(f));m.polygons.foreach_set('loop_start',np.arange(0,f.size,3,dtype=np.int32));m.polygons.foreach_set('use_smooth',np.ones(len(f),bool));m.update(calc_edges=True)
        c=m.attributes.new('col','FLOAT_COLOR','POINT');c.data.foreach_set('color',np.concatenate([np.clip(o['col'],0,1),np.ones((len(v),1))],1).astype(F).ravel())
        a=m.attributes.new('k','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',np.asarray(o.get('k',np.ones((len(v),3))),F).ravel())
        if 'g' in o: a=m.attributes.new('g','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',o['g'].ravel())
        if 'uv' in o: l=m.uv_layers.new(name='logo');l.data.foreach_set('uv',np.asarray(o['uv'],F)[f.ravel()].ravel())
        m.materials.append(s.M[o['mat']]);ob=bpy.data.objects.new(o['name'],m);s.sc.collection.objects.link(ob);s.tmp.append(ob)
        n=np.empty(len(v)*3,F);m.vertices.foreach_get('normal',n);return n.reshape(-1,3)
    def hair(s,h):
        N,K,_=h['P'].shape;c=bpy.data.hair_curves.new('fur');c.add_curves([K]*N);c.attributes['position'].data.foreach_set('vector',h['P'].reshape(-1))
        r=c.attributes.get('radius') or c.attributes.new('radius','FLOAT','POINT');r.data.foreach_set('value',np.tile(np.linspace(1,.12,K)**.7*h['rad'],N).astype(F))
        a=c.attributes.new('col','FLOAT_COLOR','CURVE');a.data.foreach_set('color',np.concatenate([h['col'],np.ones((N,1),F)],1).ravel());c.materials.append(s.M['fur']);o=bpy.data.objects.new('fur',c);s.sc.collection.objects.link(o);s.tmp.append(o)
    def shot(s,path,yaw=0,pitch=4,centre=(0,0,1),height=2.2,lens=110):
        """yaw turns the camera round the character; the lights go with it so every view is lit alike"""
        y,p=np.radians(yaw),np.radians(pitch);r=s.sc.render;asp=r.resolution_y/r.resolution_x;s.cam.data.lens=lens;s.cam.data.sensor_fit='VERTICAL';s.cam.data.sensor_height=36
        d=height/2/(18/lens);c=mathutils.Vector(centre);dv=mathutils.Vector((np.sin(y)*np.cos(p),-np.cos(y)*np.cos(p),np.sin(p)));s.cam.location=c+dv*d;s.cam.rotation_euler=(-dv).to_track_quat('-Z','Y').to_euler();s.rig.rotation_euler=(0,0,y);s.cam.data.clip_end=100
        r.filepath=os.path.abspath(path);t=time.time();bpy.ops.render.render(write_still=True);return time.time()-t
