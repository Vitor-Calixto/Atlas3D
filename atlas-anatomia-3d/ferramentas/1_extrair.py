import bpy,sys,re,json,collections,numpy as np,struct
bpy.ops.wm.open_mainfile(filepath=sys.argv[1],load_ui=False,use_scripts=False)
ta={}
for line in open(sys.argv[2],encoding='utf-8-sig'):
    p=line.strip().strip('"').split(';')
    if len(p)>=6 and p[0].isdigit(): ta.setdefault(p[1].strip().lower(),(int(p[0]),p[2].strip(),p[5].strip()))
sysof={}
for c in bpy.context.scene.collection.children:
    if c.name[0] in '13456789':
        for o in c.all_objects: sysof.setdefault(o.name,c.name[0])
dg=bpy.context.evaluated_depsgraph_get()
NC=re.compile(r'^(Kidney|Renal pelvis|Cochlea|Vestibule|Semicircular|Anterior semicirc|Cochlear duct|Saccule|Utricle)\b',re.I)
raw={};txt={}
for o in bpy.data.objects:
    s=sysof.get(o.name)
    if not s or o.type not in('MESH','CURVE') or (o.type=='MESH' and not len(o.data.polygons)) or re.search(r'\.(g|j|t|s)$',o.name) or NC.search(o.name.strip('(')) : continue
    e=o.evaluated_get(dg); me=e.to_mesh()
    if me is None: continue
    me.calc_loop_triangles(); nt=len(me.loop_triangles)
    if nt:
        co=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); M=np.array(e.matrix_world); co=co@M[:3,:3].T+M[:3,3]
        tri=np.empty(nt*3,'i4'); me.loop_triangles.foreach_get('vertices',tri); tri=tri.reshape(-1,3); mi=np.empty(nt,'i4'); me.loop_triangles.foreach_get('material_index',mi)
        if np.linalg.det(M[:3,:3])<0: tri=tri[:,::-1]
        mats=[(m.name if m else '') for m in me.materials] or ['']
        P=np.stack([co[:,0],co[:,2],-co[:,1]],1).astype('f4')
        raw[o.name]=(s,P,tri,np.minimum(mi,len(mats)-1),mats)
    e.to_mesh_clear()
kid=bpy.data.objects
for n in ('Kidney.r','Kidney.l'):
    o=bpy.data.objects[n]; b=np.array([o.matrix_world@__import__('mathutils').Vector(v) for v in o.bound_box]); print(n,b.min(0),b.max(0))
for t in bpy.data.texts: txt[t.name]=t.as_string()
json.dump(txt,open('full/wiki.json','w'))
out=[]
for n,(s,P,tri,mi,mats) in raw.items():
    side=n[-1] if n[-2:] in('.l','.r') else ''
    base=n[:-2] if side else n; nm=(base[1:-1] if base.startswith('(') and base.endswith(')') else base).strip()
    lado=''
    if side:
        m=raw.get(base+('.l' if side=='r' else '.r')); sim=False
        if m is not None and len(m[2])==len(tri):
            q=m[1]; a=np.array([-q[:,0].max(),q[:,1].min(),q[:,2].min()]); b=np.array([-q[:,0].min(),q[:,1].max(),q[:,2].max()])
            sim=np.abs(a-P.min(0)).max()<.0015 and np.abs(b-P.max(0)).max()<.0015
        if sim:
            if side=='l': continue
            lado='P'
        else: lado='D' if side=='r' else 'E'
    out.append((nm,s,lado,P,tri,mi,mats))
meta=[];buf=open('full/raw.bin','wb');off=0
for nm,s,lado,P,tri,mi,mats in out:
    t=ta.get(nm.lower()); r=dict(en=nm,s=s,lado=lado,mats=mats,nv=len(P),nt=len(tri),off=off)
    if t: r.update(ta2=t[0],la=t[1],pt=t[2])
    for a,d in((P,'<f4'),(tri,'<u4'),(mi,'<u4')): b=a.astype(d).tobytes(); buf.write(b); off+=len(b)
    meta.append(r)
json.dump(meta,open('full/raw.json','w'),ensure_ascii=False)
print(len(meta),sum(m['nt'] for m in meta),collections.Counter(m['lado'] for m in meta)); print('wiki',len(txt))
print('SEM PT',[ (m['en'],m['s']) for m in meta if not m.get('pt')])
print('MATS',collections.Counter((m['s'],x) for m in meta for x in m['mats']).most_common(150))
