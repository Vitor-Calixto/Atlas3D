import sys;sys.path.insert(0,'.')
import numpy as np,pickle
from scipy.spatial import cKDTree as KD
from scipy.spatial.transform import Rotation as Ro
from scipy.optimize import least_squares
from carregar import *
Z=corpo();H=hra();C=-.009;rng=np.random.default_rng(1)
def E(h): return h['P']*[-1.,1,1]+[C,0,0]           # lado esquerdo espelhado para a direita; linha média em x=0
def N(h): return h['P']-[C,0,0]
def am(P,n): return P[rng.choice(len(P),min(n,len(P)),False)]
def afim(a,b,w=None): A=np.c_[a,np.ones(len(a))];return np.linalg.lstsq(A,b,rcond=None)[0]
ap=lambda M,p: np.c_[p,np.ones(len(p))]@M
def icp(S,T,it=60,reg=.15,corte=.9):                 # afim com os dois sentidos; começa pelas caixas
    sc=np.ptp(T,0)/np.ptp(S,0);M=np.zeros((4,3));M[:3]=np.diag(sc);M[3]=(T.min(0)+T.max(0))/2-sc*(S.min(0)+S.max(0))/2
    kt=KD(T)
    for i in range(it):
        Q=ap(M,S);d,j=kt.query(Q);d2,k=KD(Q).query(T);ok=d<=np.quantile(d,corte);ok2=d2<=np.quantile(d2,corte)
        a=np.r_[S[ok],S[k[ok2]]];b=np.r_[T[j[ok]],T[ok2]];M=afim(a,b)
    Q=ap(M,S);return M,np.sqrt(np.mean(kt.query(Q)[0]**2))
def sup(m,n=6000,f=None):                             # pontos espalhados pela superfície, por área
    P=f(m) if f else m['P'];T=m.get('T',m.get('I'));A=P[T];a=np.linalg.norm(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]),axis=1);t=rng.choice(len(T),n,p=a/a.sum());u=rng.random((n,2));u[u.sum(1)>1]=1-u[u.sum(1)>1];return A[t,0]+(A[t,1]-A[t,0])*u[:,:1]+(A[t,2]-A[t,0])*u[:,1:]
src=[];dst=[];info={}
def par(nome,S,M,n): s=am(S,n);src.append(s);dst.append(ap(M,s));info[nome]=sum(map(len,src))
h=lambda *k: np.concatenate([sup(H['VH_F_'+x],4000,E) for x in k])
# ---------- pernas e pelve: osso com osso ----------
for nome,S,T,n in(('hip-bone',sup(Z['hip-bone']),h('ilium_compact_bone_L','ischium_compact_bone_L','pubis_compact_bone_L'),160),('femur',sup(Z['femur']),h('femur_L','articular_cartilage_of_knee_L'),140),('tibia',sup(Z['tibia']),h('tibia_L'),110),('fibula',sup(Z['fibula']),h('fibula_L'),60),('patella',sup(Z['patella']),h('patella_L'),30)):
    M,e=icp(S,T);print(nome,'erro mm',round(e*1000,2),'escala',np.round(np.linalg.svd(M[:3])[1],2));par(nome,S,M,n)
sac=np.r_[sup(H['VH_F_sacrum'],4000,N),sup(H['VH_F_sacrum'],4000,E)];M,e=icp(sup(Z['sacrum']),sac);print('sacro',round(e*1000,2));par('sacrum',Z['sacrum']['P'],M,90);par('coccyx',Z['coccyx']['P'],M,20)
# ---------- coluna: caixa com caixa ----------
cx=lambda P:(P.min(0),P.max(0))
def vert(zn,a,b): S=Z[zn]['P'];z0,z1=cx(S);m=(a+b)/2;m[0]=0;e=(b-a)/(z1-z0);M=np.zeros((4,3));M[:3]=np.diag(e);M[3]=m-e*(z0+z1)/2;par(zn,S,M,26)
zn={k.split('-')[-1].upper():k for k in Z if k in('atlas-c1','axis-c2') or k.startswith('vertebra-')}
for r,nm,n in(('C','cervical',7),('T','thoracic',12)):
    for i in range(1,n+1): vert(zn[f'{r}{i}'],*cx(N(H[f'VH_F_{nm}_vertebra_{i}'])))
L=np.array([np.r_[cx(N(H[f'VH_F_lumbar_vertebra_{i}']))] for i in range(1,7)]) # seis lombares na doadora: as cinco do atlas ocupam o mesmo trecho
for i in range(1,6):
    t=(i-.5)/5*6-.5;v=np.array([np.interp(t,range(6),L[:,k]) for k in range(6)]);v[1]-=(v[4]-v[1])*.1;vert(zn[f'L{i}'],v[:3],v[3:])
# ---------- caixa torácica: pulmões ----------
zl=[k for k in Z if 'lobe' in k and 'lung' in k];print(zl);
hl=[k for k in H if 'bronchopulmonary segment' in H[k]['name'].lower()];print(len(hl))
junta=lambda F,ks,f=None,n=1500: np.concatenate([sup(F[k],n,f) for k in ks])
# os dois pulmões, com a doadora espelhada também, para o ajuste sair simétrico
zp=junta(Z,zl,n=3000);zp=np.r_[zp,zp*[-1,1,1]];hp=np.r_[junta(H,hl,N,500),junta(H,hl,E,500)];Mt,e=icp(zp,hp,reg=.1);print('pulmões',round(e*1000,2),np.round(Mt,3).tolist(),cx(zp),cx(hp))
ossos_t=[k for k in Z if Z[k]['sis']=='osso' and (('rib' in k and 'vert' not in k) or 'sternum' in k or 'xiphoid' in k)];print(len(ossos_t),ossos_t[:3])
pele=sup(H['VH_F_skin'],60000,E);kp=KD(pele)
for k in ossos_t: 
    if 'twelfth' in k: pass
    par(k,Z[k]['P'],Mt,12)
for k in('body-of-sternum','first-rib','sixth-rib','tenth-rib'):
    q=ap(Mt,Z[k]['P']);print(k,np.round(cx(q),3).tolist(),'até a pele mm',round(kp.query(q)[0].min()*1000,1))
# ---------- cabeça: encéfalo, olhos e pele do rosto ----------
pz=lambda *w:np.concatenate([Z[k]['P'] for k in Z if Z[k]['sis']=='pele' and any(x in k for x in w)])
rosto=np.r_[pz('frontal-region','nasal-region','mental-region','buccal','zygomatic','parotideo','orbital-region','oral-region','submental','mastoid','temporal-region'),];rosto=np.r_[rosto,rosto*[-1,1,1]]
cab=pele[pele[:,1]>1.45];cab=np.r_[cab,cab*[-1,1,1]];print('cabeça Z',cx(rosto),'H',cx(cab))
olho=[k for k in H if H[k]['name']=='Left sclera'][0];oz=Z['sclera']['P'].mean(0);oh=E(H[olho]).mean(0);print('olho',oz,oh, 'raio',np.ptp(Z['sclera']['P'],0),np.ptp(H[olho]['P'],0))
gz=[k for k in Z if Z[k]['sis']=='encefalo' and ('gyrus' in k or 'pole' in k or 'cerebell' in k or 'lobule' in k)];gh=[k for k in H if H[k]['system']=='nervous' and ('gyrus' in H[k]['name'] or 'pole' in H[k]['name'] or 'cerebell' in H[k]['name'])];zz=junta(Z,gz,n=300);hh=junta(H,gh,N,300);print('encéfalo',cx(zz),cx(hh),len(gz),len(gh))
pickle.dump((src,dst,info,Mt,pele),open('p1.pkl','wb'))
