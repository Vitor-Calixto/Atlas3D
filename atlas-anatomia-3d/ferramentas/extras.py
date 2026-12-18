import json,struct,numpy as np
meta=json.load(open('meta.json')); raw=np.memmap('raw.bin',dtype='u1',mode='r+')
b=open('../raw.glb','rb').read(); L=struct.unpack('<I',b[12:16])[0]; g=json.loads(b[20:20+L]); B=b[28+L:]
def acc(i,dt,k):
    a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; return np.frombuffer(B,dt,a['count']*k,v['byteOffset']).reshape(-1,k).copy()
def node(n): 
    p=g['meshes'][[x for x in g['nodes'] if x['name']==n][0]['mesh']]['primitives'][0]; return acc(p['attributes']['POSITION'],'<f4',3),acc(p['indices'],'<u4',1).reshape(-1,3)
by={m['no']:m for m in meta}; h=by['humerus']; P=np.frombuffer(raw,'<f4',h['nv']*3,h['off']).reshape(-1,3); hp,_=node('humerus-d'); ctr=P.min(0)-hp.min(0); print('ctr',ctr)
def sm(a,b,v): t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
for n in('median-nerve','common-palmar-digital-branches-of-median-nerve'):
    m=by[n]; P=np.frombuffer(raw[m['off']:m['off']+m['nv']*12].tobytes(),'<f4').reshape(-1,3).copy(); y=P[:,1]-ctr[1]; d=.0036*sm(-.278,-.252,y)*(1-sm(-.222,-.190,y))
    if not __import__('os').path.exists('mov.ok'): P[:,2]+=d; raw[m['off']:m['off']+m['nv']*12]=np.frombuffer(P.astype('<f4').tobytes(),'u1'); m['mov']=True; print(n,d.max())
open('mov.ok','w').close()
A=json.load(open('../../dl/ha/public/models/atlas.json')); out=open('extras.bin','wb'); off=0
def put(m,P,T):
    global off
    m['off']=off; m['nv']=len(P); m['nt']=len(T); m['arq']='x'
    for a,d in((P,'<f4'),(T,'<u4'),(np.zeros(len(T)),'<u4')): s=a.astype(d).tobytes(); out.write(s); off+=len(s)
for m in meta:
    e=m.get('extra')
    if e=='tcl': p,t=node('flexor-retinaculum-of-wrist-d'); put(m,p+ctr,t)
    elif e:
        k=[x for x in A['parts'] if x['name']==('Right kidney' if e=='rimD' else 'Left kidney')][0]; d=open(f"../../dl/ha/public/models/body-{k['chunk']}.bin",'rb').read()
        p=np.frombuffer(d,'<f4',k['vertexCount']*3,k['positions']).reshape(-1,3).copy(); t=np.frombuffer(d,'<u4',k['indexCount'],k['indices']).reshape(-1,3)
        alvo=np.array([-.0590,1.0938,-.0099]) if e=='rimD' else np.array([.0616,1.1122,-.0183]); p+=alvo-(p.min(0)+p.max(0))/2; put(m,p,t); print(e,p.min(0),p.max(0),len(t))
json.dump(meta,open('meta2.json','w'),ensure_ascii=False)
