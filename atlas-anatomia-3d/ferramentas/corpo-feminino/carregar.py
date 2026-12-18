import json,numpy as np
D='/tmp/fem/h/public/models/'
def hra():
    a=json.load(open(D+'atlas-female.json'));B=[np.fromfile(D+c['url'].split('/')[-1],np.uint8) for c in a['chunks']];R={}
    for p in a['parts']:
        b=B[p['chunk']];n=p['vertexCount'];P=b[p['positions']:p['positions']+n*12].view(np.float32).reshape(-1,3).copy();N=b[p['normals']:p['normals']+n*6].view(np.int16).reshape(-1,3)/32767.;I=b[p['indices']:p['indices']+p['indexCount']*4].view(np.uint32).reshape(-1,3).copy()
        R[p['id']]=dict(p,P=P,N=N,I=I)
    return R
Z='/home/claude/work/full/'
def corpo():
    M=json.load(open(Z+'meta2.json'));raw=np.memmap(Z+'raw.bin','u1','r');ext=np.memmap(Z+'extras.bin','u1','r');R={}
    for m in M:
        s=ext if m.get('arq') else raw;o=m['off'];n=m['nv'];t=m['nt']
        R[m['no']]=dict(m,P=np.frombuffer(s[o:o+n*12].tobytes(),'<f4').reshape(-1,3).astype(float),T=np.frombuffer(s[o+n*12:o+n*12+t*12].tobytes(),'<u4').reshape(-1,3))
    return R
