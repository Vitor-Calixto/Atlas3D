import sys;sys.path.insert(0,'.')
import numpy as np
from carregar import *
from PIL import Image
Zc=corpo();H=hra();c=-0.009
def des(nuvens,x0,x1,y0,y1,s,ax=(0,1,2),sg=1):
    im=np.zeros((int((y1-y0)*s),int((x1-x0)*s),3),np.uint8);z=np.full(im.shape[:2],-9.)
    for P,T,cr in nuvens:
        A=P[T];k=max(1,int(np.ceil(np.sqrt(np.median(np.linalg.norm(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]),axis=1))/2)*s*3.2)));k=min(k,24);pts=[];
        for i in range(k+1):
            for j in range(k+1-i): a,b=i/k,j/k;pts.append(A[:,0]*(1-a-b)+A[:,1]*a+A[:,2]*b)
        n=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12;sh=.25+.75*np.abs(n[:,ax[2]]*.8+n[:,1]*.35).clip(0,1);C=np.concatenate(pts);S=np.tile(sh,len(pts))
        u=((C[:,ax[0]]-x0)*s).astype(int);v=((y1-C[:,ax[1]])*s).astype(int);d=sg*C[:,ax[2]];ok=(u>=0)&(v>=0)&(u<im.shape[1])&(v<im.shape[0]);u,v,d,S=u[ok],v[ok],d[ok],S[ok];o=np.argsort(d);u,v,d,S=u[o],v[o],d[o],S[o];g=d>=z[v,u]-1e-4;z[v[g],u[g]]=d[g];im[v[g],u[g]]=(np.array(cr)*S[g,None]).clip(0,255).astype(np.uint8)
    return im
if __name__=='__main__':
    from collections import Counter
    sk=H['VH_F_skin'];pz=[(m['P'],m['T'],(220,170,150)) for m in Zc.values() if m['sis']=='pele'];bz=[(m['P'],m['T'],(240,235,215)) for m in Zc.values() if m['sis']=='osso']
    L=sk['P']*[-1,1,1]+[c,0,0]*1 if False else sk['P']
    a=des(pz,-.5,.05,0,1.8,440);b=des([(L,sk['I'],(220,170,150))],-.55,.05,0,1.8,440);d=des(bz,-.5,.05,0,1.8,440);e=des([(L,sk['I'],(220,170,150))],-.5,-.3,.72,1.0,1500);f=des(pz,-.36,-.2,.6,.9,1500)
    h=max(x.shape[0] for x in(a,b,d));Image.fromarray(np.hstack([np.pad(x,((0,h-x.shape[0]),(0,10),(0,0))) for x in(a,d,b,e,f)])).save('../c3.png')
    for k,m in Zc.items():
        if m['sis'] in('osso',) and not any(w in k for w in('phalanx','rib','tooth','incisor','canine','molar','vertebra','metac','metat')): print(k,m['lado'],m['nv'],np.round(m['P'].min(0),2),np.round(m['P'].max(0),2))
    print([ (k,m['lado']) for k,m in Zc.items() if any(w in k for w in('penis','testi','prostat','ductus-def','ejac','epidid','seminal','scrot','sperm','cremast','urethra','bulb','vas-','uter','perine','pudend','crus','genit','pub'))])
    print([k for k,m in Zc.items() if m['sis']=='pele'])
