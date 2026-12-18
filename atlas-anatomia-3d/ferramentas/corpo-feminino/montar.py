# Monta o corpo feminino: o que é comum sai do atlas, ajustado; pele, mamas e pelve vêm da doadora (HRA).
import os;os.chdir('/home/claude/work/fem')
import re,ctypes
from scipy.spatial import cKDTree as KD
from collections import Counter
from ver3 import *
F=f;Z=corpo();H=hra();C=-.009;v_=lambda q:q.ctypes.data_as(ctypes.c_void_p)
E=lambda h:h['P']*[-1.,1,1]+[C,0,0];N=lambda h:h['P']-[C,0,0]
TRI=S[I].transpose(1,2,0).reshape(9,-1).astype('f4').copy();ks=KD(c)
def dentro(Q): p=Q.astype('f4').copy();o=np.zeros(len(p),'f4');LIB.giro(v_(p),len(p),v_(TRI),TRI.shape[1],v_(o));return np.abs(o)>.5
def fundo(Q): # profundidade até a pele (positiva = dentro), ponto mais próximo no plano do triângulo
    d,j=ks.query(Q);h=((Q-c[j])*n[j]).sum(1);perto=c[j]+(Q-c[j])-h[:,None]*n[j];return np.abs(h),perto,n[j],d
SO_M=re.compile(r'penis|testi[sc]|epidid|ductus-def|ejac|seminal|prostate|^urethra$');FORA=re.compile('hair|eyelash')
M=[];buf=open('/home/claude/work/full/rawF.bin','wb');off=0
def por(m,P,T,cores=None,mat=None):
    global off
    x={k:m[k] for k in('en','no','sid','sis','cam','grp','lado','cores')};x['nv']=len(P);x['nt']=len(T);x['off']=off
    for a,d in((P,'<f4'),(T,'<u4'),(np.zeros(len(T)) if mat is None else mat,'<u4')): s=np.ascontiguousarray(a).astype(d).tobytes();buf.write(s);off+=len(s)
    M.append(x)
raw=np.memmap(Zd+'raw.bin','u1','r') if (Zd:='/home/claude/work/full/') else 0;ext=np.memmap(Zd+'extras.bin','u1','r')
empurrados=0;masc=[]
for k,m in Z.items():
    if SO_M.search(k): masc.append(k);continue
    if m['sis']=='pele' and not re.search('nail|perionyx|hairs-of-eyebrow|hairs-of-head',k): continue
    s=ext if m.get('arq') else raw;o=m['off']+m['nv']*12+m['nt']*12;mat=np.frombuffer(s[o:o+m['nt']*4].tobytes(),'<u4')
    P=m['P']+F(m['P']);sg=np.where(P[:,0]>0,-1.,1.);A=P.copy();A[:,0]*=sg
    d0=ks.query(A)[0];g=np.where(d0<.02)[0]
    if len(g) and 'hairs-of-head' not in k:
        h,pe,nn,_=fundo(A[g]);sh=np.where(dentro(A[g]),h,-h)
        if m['sis']=='pele': novo=-.0005-np.clip(np.median(sh)-sh,-.0006,.0006) if 'nail' in k or 'peri' in k else np.minimum(sh,0)-.0022;muda=np.ones(len(g),bool)
        else: muda=sh<.003;novo=.0012+.0018*np.exp((np.minimum(sh,.003)-.003)/.003)
        q=pe-nn*novo[:,None];A[g[muda]]=q[muda];empurrados+=muda.sum() if m['sis']!='pele' else 0;P=A.copy();P[:,0]*=sg
    por(m,P,m['T'],mat=mat)
print('comuns',len(M),'só masculino',masc,'vértices trazidos para dentro',empurrados)
# ---------- pele da doadora, dividida nas regiões do atlas ----------
rg=[k for k,m in Z.items() if m['sis']=='pele' and not re.search('hair|nail|perionyx|eyelash',k)];pts=[];lab=[]
import ajuste_amostra as AA
for i,k in enumerate(rg):
    q=AA.sup(Z[k],500 if Z[k]['nt']>200 else 120);q[:,0]=-np.abs(q[:,0]);pts.append(q+F(q));lab.append(np.full(len(q),i))
kr=KD(np.concatenate(pts));lab=np.concatenate(lab);P=S.copy();import trimesh as tm;sl=tm.Trimesh(S,I,process=True).slice_plane([0,0,0],[-1,0,0]);P=np.array(sl.vertices);T=np.array(sl.faces);P[np.abs(P[:,0])<2e-5,0]=0;u,iv=np.unique(np.round(P,6),axis=0,return_inverse=True);T=iv.ravel()[T];T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])];P=u;ct=P[T].mean(1);_,j=kr.query(ct,k=5);L=np.array([Counter(lab[a]).most_common(1)[0][0] for a in j])
viz=[[] for _ in P];[viz[a].append(t) for t,tr in enumerate(T) for a in tr]
for _ in range(6): L=np.array([Counter(np.concatenate([L[viz[a]] for a in T[t]])).most_common(1)[0][0] for t in range(len(T))])
for i in range(len(rg)):                                  # região pequena demais vira parte da vizinha, para não abrir furo
    if 0<(L==i).sum()<8:
        for t in np.where(L==i)[0]:
            o=[x for a in T[t] for x in L[viz[a]] if x!=i];L[t]=Counter(o).most_common(1)[0][0] if o else L[t]
cor=Z['mammary-region']['cores'][0];vazias=[]
for i,k in enumerate(rg):
    t=T[L==i]
    if len(t)<4: vazias.append(k);continue
    us,iv=np.unique(t,return_inverse=True);p=P[us];t=iv.reshape(-1,3);m=dict(Z[k],cores=[cor])
    if m['lado']=='P': por(m,p,t)
    else: por(m,np.r_[p,p*[-1,1,1]],np.r_[t,t[:,[0,2,1]]+len(p)])
print('regiões de pele',len(rg)-len(vazias),'sem triângulos:',vazias)
# ---------- só feminino ----------
lin=lambda hx:[round(255*((int(hx[a:a+2],16)/255)**2.2)) for a in(1,3,5)];FEM={l.split('|')[0]:l.rstrip('\n').split('|') for l in open(Zd+'feminino.txt')};GR={'pele':'pele','fascia':'pele','orgao':'orgaos','articulacao':'juntas','arteria':'vasos','veia':'vasos'}
def fem(sid,lado,hs,f=N,extra=None):
    x=FEM[sid];Ps=[];Ts=[];b=0
    for h in hs: h=H['VH_F_'+h];p=f(h);t=h['I'][:,[0,2,1]] if f is E else h['I'];Ps.append(p);Ts.append(t+b);b+=len(p)
    if extra: Ps,Ts=[extra[0]],[extra[1]]
    if sid in('breast-fat','mammary-lobes','lactiferous-ducts','suspensory-ligaments-of-breast'): # a mama fica sob a pele
        for p in Ps: h,pe,nn,_=fundo(p);s_=np.where(dentro(p),h,-h);g=s_<.0035;no_=.0015+.002*np.exp((np.minimum(s_,.0035)-.0035)/.0035);p[g]=(pe-nn*no_[:,None])[g]
    por(dict(en=x[1],no=sid+{'P':'','':'','D':'-d','E':'-e'}[lado],sid=sid,sis=x[4],cam=int(x[5]),grp=GR[x[4]],lado=lado,cores=[lin(x[7])]),np.concatenate(Ps),np.concatenate(Ts))
for sid,hs in(('breast-fat',['fat_L']),('areola-of-breast',['areola_L']),('areolar-tubercles',['areolar_tubercles_L']),('nipple-of-breast',['nipple_L']),('mammary-lobes',['mammary_lobes_L']),('lactiferous-ducts',['main_lactiferous_ducts_L']),('lactiferous-sinuses',['main_lactiferous_sinuses_L']),('suspensory-ligaments-of-breast',['suspensory_ligaments_L'])): fem(sid,'P',hs,E)
for sid,hs in(('fundus-of-uterus',['fundus_of_uterus','cornua']),('body-of-uterus',['body_of_uterus']),('anterior-wall-of-uterus',['anterior_wall_of_uterus']),('posterior-wall-of-uterus',['posterior_wall_of_uterus']),('isthmus-of-uterus',['lower_uterine_segment']),('cervix-of-uterus',['cervix']),('internal-os-of-uterus',['internal_cervical_os']),('external-os-of-uterus',['external_cervical_os']),('vagina',['vagina','cervicovaginal_junction']),('vesico-uterine-pouch',['uterovesical_pouch']),('broad-ligament-of-uterus',['broad_ligament'])): fem(sid,'',hs)
lado=lambda h:'D' if N(H['VH_F_'+h])[:,0].mean()<0 else 'E'   # o lado vem da posição: a fonte troca os ligamentos redondos
for sid,hs in(('ovary',['left_ovary','right_ovary']),('fimbriae-of-uterine-tube',['fibria_of_uterine_tube_L','fibria_of_uterine_tube_R']),('infundibulum-of-uterine-tube',['uterine_tube_infundibulum_L','uterine_tube_infundibulum_R']),('ampulla-of-uterine-tube',['ampulla_of_uterine_tube_L','ampulla_of_uterine_tube_R']),('isthmus-of-uterine-tube',['isthmus_of_fallopian_tube_L','isthmus_of_fallopian_tube_R']),('mesosalpinx',['mesosalpinx_L','mesosalpinx_R']),('mesovarium',['mesovarium_L','mesovarium_R']),('round-ligament-of-uterus',['right_round_ligament_of_uterus','left_round_ligament_of_uterus']),('uterosacral-ligament',['right_uterosacral_ligament','left_uterosacral_ligament']),('cardinal-ligament',['right_cardinal_ligament_of_uterus','left_cardinal_ligament_of_uterus']),('ligament-of-ovary',['ovarian_ligament_L','ovarian_ligament_R']),('suspensory-ligament-of-ovary',['suspensory_ligament_of_ovary_L','suspensory_ligament_of_ovary_R']),('uterine-artery',['left_uterine_artery','right_uterine_artery']),('uterine-vein',['left_uterine_vein','right_uterine_vein'])):
    ls=[lado(h) for h in hs];assert sorted(ls)==['D','E'],(sid,ls);[fem(sid,l,[h]) for l,h in zip(ls,hs)]
# uretra: não existe na fonte; tubo do colo da bexiga até a frente do óstio da vagina
nk=N(H['VH_F_urinary_bladder_neck_smooth_muscle']);vg=N(H['VH_F_vagina']);a0=nk[nk[:,1]<nk[:,1].min()+.004].mean(0);b0=vg[vg[:,1]<vg[:,1].min()+.005].mean(0)+[0,.001,.012];a0[0]=b0[0]=0;t=np.linspace(0,1,14)[:,None];e=a0+(b0-a0)*t+np.array([0,0,-.003])*np.sin(np.pi*t);r=.0032;an=np.linspace(0,2*np.pi,12,endpoint=False);u_=(b0-a0)/np.linalg.norm(b0-a0);x_=np.array([1.,0,0]);y_=np.cross(u_,x_)
p=np.concatenate([q+r*(np.cos(an)[:,None]*x_+np.sin(an)[:,None]*y_) for q in e]);t=[[i*12+j,i*12+(j+1)%12,(i+1)*12+j] for i in range(13) for j in range(12)]+[[i*12+(j+1)%12,(i+1)*12+(j+1)%12,(i+1)*12+j] for i in range(13) for j in range(12)];print('uretra mm',round(np.linalg.norm(b0-a0)*1000,1),a0,b0);fem('urethra-of-female','',[],extra=(p,np.array(t)))
json.dump(M,open(Zd+'metaF.json','w'),ensure_ascii=False);json.dump({'M':masc,'F':[m['no'] for m in M if m['sid'] in FEM]},open(Zd+'sexo.json','w'));nos=[m['no'] for m in M];assert len(set(nos))==len(nos);print(len(M),'malhas')
