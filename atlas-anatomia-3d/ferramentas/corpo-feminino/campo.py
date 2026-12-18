exec(open('braco.py').read().split("p=p0.copy()")[0]); src,dst,info,Mt,Mc,Mp,pele,p=pickle.load(open('p3.pkl','rb'))
import time
h=lambda *k: np.concatenate([sup(H['VH_F_'+x],4000,E) for x in k])
def par(nome,S,M,n): s=am(S,n);src.append(s);dst.append(ap(M,s))
src,dst=src[:-30],dst[:-30]                                              # os ossos do braço voltam com a grossura certa
p=p.copy();p[15:19]=[.96,.93,.97,.93];T=cadeia(p)
ob={'humerus':0,'radius':1,'ulna':1};[ob.__setitem__(k,2) for k in Z if Z[k]['sis']=='osso' and (k.endswith('metacarpal-bone') or k in('capitate-bone','hamate-bone','lunate-bone','pisiform-bone','scaphoid-bone','trapezium-bone','trapezoid-bone','triquetrum-bone'))];ob['first-metacarpal-bone']=3
for i in range(5):
    for k,nm in enumerate(ded[i][0]): ob[nm]=4+3*i+k
assert len(ob)==30
for k,g in ob.items(): P=b(k);s=rng.choice(len(P),min(len(P),60 if g<2 else 12),False);src.append(P[s]);dst.append(P[s]@T[g][0]+T[g][1])
# tecidos do braço seguem as articulações; os do tronco perto do braço seguem costelas e quadril
TR=[(np.array([-.07,1.36,-.01]),np.array([-.09,1.15,0])),(np.array([-.09,1.15,0]),np.array([-.09,.95,-.01])),(np.array([-.085,.9,0]),np.array([-.085,.45,0]))]
mus=np.concatenate([sup(m,260) for k,m in Z.items() if m['sis'] in('musculo','fascia','pele') and m['lado']!='E' and 'hair' not in k]);mus=mus[mus[:,0]<0]
da=np.min([dcap(mus,*c)/(.035 if i<2 else .02) for i,c in enumerate(caps)],0);dt=np.min([dcap(mus,*c)/.085 for c in TR],0)
br=mus[(da<dt*.8)&(mus[:,1]<1.30)];br=am(br,1100);src.append(br);dst.append(aplica(p,br,pesos(br)));print('tecido do braço',len(br))
Mh=icp(sup(Z['hip-bone']),h('ilium_compact_bone_L','ischium_compact_bone_L','pubis_compact_bone_L'))[0];fl=mus[(dt<da*.6)&(mus[:,0]<-.1)&(mus[:,1]>.93)&(mus[:,1]<1.32)];fl=am(fl,260);w=((fl[:,1:2]-.98)/.2).clip(0,1);src.append(fl);dst.append(ap(Mt,fl)*w+ap(Mh,fl)*(1-w))
# coxas e pernas: a malha de músculos segue o fêmur e a tíbia com a mesma escala
Mf=icp(sup(Z['femur']),h('femur_L','articular_cartilage_of_knee_L'))[0];Mti=icp(sup(Z['tibia']),h('tibia_L'))[0]
cx_=mus[(mus[:,1]>.12)&(mus[:,1]<.79)&(mus[:,0]>-.2)&(da>dt*1.3)];print('coxa',len(cx_));cx_=am(cx_,2000);w=((cx_[:,1:2]-.38)/.1).clip(0,1);src.append(cx_);dst.append(ap(Mf,cx_)*w+ap(Mti,cx_)*(1-w))
# ombro: escápula e clavícula entre as costelas e a cabeça do úmero
um=lambda P:P+(J[0]@T[0][0]+T[0][1]-J[0]);esc_=b('scapula');gl=np.linalg.norm(esc_-J[0],axis=1)<.05;me=esc_[:,0]>np.quantile(esc_[:,0],.75);a=np.r_[esc_[gl],esc_[me]];Ms=afim(a,np.r_[um(esc_[gl]),ap(Mt,esc_[me])]);par('scapula',esc_,Ms,90);print('escápula escala',np.round(np.linalg.svd(Ms[:3])[1],2),'folga glenoide mm',round(1000*(KD(ap(Ms,esc_)).query(b('humerus')@T[0][0]+T[0][1])[0].min()),1))
cl=b('clavicle');t=((cl[:,:1]-cl[:,0].max())/(cl[:,0].min()-cl[:,0].max()));src.append(cl[::16]);dst.append((ap(Mt,cl)*(1-t)+ap(Ms,cl)*t)[::16])
# bexiga e reto ajustados aos da doadora, para o útero caber entre eles
print([k for k in Z if 'bladder' in k or 'rectum' in k or 'urethra' in k],[ (k,H[k]['vertexCount']) for k in H if 'bladder' in k.lower() or 'rectum' in k.lower() or 'ureth' in k.lower()])
bx=[k for k in H if 'bladder' in k.lower() and 'gall' not in k.lower() and H[k]['system']=='urinary'];bh=np.concatenate([np.r_[sup(H[k],1500,N),sup(H[k],1500,E)] for k in bx]);print('bexiga H',cx(bh),'Z',cx(b('urinary-bladder')))
Mx,e=icp(np.r_[sup(Z['urinary-bladder'],3000),sup(Z['urinary-bladder'],3000)*[-1,1,1]],bh);print('bexiga',round(e*1000,1));par('urinary-bladder',b('urinary-bladder'),Mx,60)
import ctypes
from scipy.linalg import lu_factor,lu_solve
from scipy.spatial.distance import cdist
LIB=ctypes.CDLL('./rbf.so')
class Campo:
    def __init__(s,A,D,suave):                       # phi(r) = -r, com termo linear
        n=len(A);K=np.zeros((n+4,n+4));K[:n,:n]=-cdist(A,A);K[np.arange(n),np.arange(n)]+=suave;K[:n,n]=1;K[:n,n+1:]=A;K[n,:n]=1;K[n+1:,:n]=A.T
        x=lu_solve(lu_factor(K,overwrite_a=True,check_finite=False),np.r_[D,np.zeros((4,3))]);s.a=A.T.astype('f4').copy();s.w=(-x[:n]).T.astype('f4').copy();s.l=x[n:];s.m=n
    def __call__(s,P):
        P=np.asarray(P,float);p=P.astype('f4').copy();o=np.zeros_like(p);f=lambda v:v.ctypes.data_as(ctypes.c_void_p);LIB.aval(f(p),len(p),f(s.a),f(s.w),s.m,f(o));return o+s.l[0]+P@s.l[1:]
def resolver(src,dst,suave=1.5e-3,cel=.0045):
    A=np.concatenate(src);B=np.concatenate(dst);A=np.r_[A,A*[-1,1,1]];B=np.r_[B,B*[-1,1,1]];_,u=np.unique(np.round(A/cel),axis=0,return_index=True);A,B=A[u],B[u];t=time.time();f=Campo(A,B-A,suave);print('pontos',len(A),'s',round(time.time()-t,1),flush=True);return f
da_=lambda P:np.min([dcap(P,*c) for c in caps],0)
if __name__=='__main__':
    f=resolver(src,dst);kp=KD(np.r_[pele,pele*[-1,1,1]])
    # confere: algum músculo sai da pele? lado pela normal da pele
    S=E(H['VH_F_skin']);I=H['VH_F_skin']['I'][:,[0,2,1]];c=S[I].mean(1);n=np.cross(S[I[:,1]]-S[I[:,0]],S[I[:,2]]-S[I[:,0]]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12;ks=KD(c)
    if ((c[S[I][:,:,1].mean(1).argmax()]-[0,1.5,-.05])@n[S[I][:,:,1].mean(1).argmax()])<0:n=-n
    TRI=S[I].transpose(1,2,0).reshape(9,-1).astype('f4').copy();MASC=('penis','testi','epidid','ductus-def','ejac','seminal','prostate')
    def dentro(Q):
        p=Q.astype('f4').copy();o=np.zeros(len(p),'f4');v=lambda a:a.ctypes.data_as(ctypes.c_void_p);LIB.giro(v(p),len(p),v(TRI),TRI.shape[1],v(o));return np.abs(o)>.5
    print('teste dentro/fora',dentro(np.array([[0,1,-.05],[0,1,.5],[-.14,.2,-.08]])))
    for volta in range(4):
        pior=[];ss=[];dd=[]
        for k,m in Z.items():
            if m['sis'] not in('musculo','osso','fascia','nervo','arteria','veia') or any(x in k for x in MASC): continue
            P=am(m['P'],150);P=P[P[:,0]<=.002]
            if not len(P): continue
            Q=P+f(P);d,j=ks.query(Q);s=((Q-c[j])*n[j]).sum(1);fora=(s>-.0012)|(d<.0012);g=np.where(fora)[0]
            if len(g): de=dentro(Q[g]);s[g]=np.where(de,-d[g],d[g]);fora[g]=s[g]>-.0012
            if fora.any(): pior.append((round(s.max()*1000,1),round(fora.mean(),2),k));g=np.where(fora)[0][:30];ss.append(P[g]);dd.append(c[j[g]]+(Q[g]-c[j[g]])*(np.where(s[g]>0,-1,1)*.003/np.maximum(d[g],1e-4))[:,None].clip(-3,3))
        pior.sort(reverse=True);print('volta',volta,'estruturas com ponto fora',len(pior),pior[:9])
        if volta==3 or not ss: break
        x=np.concatenate(ss);y=np.concatenate(dd);i=rng.choice(len(x),min(1100,len(x)),False);kx=KD(x[i]);lv=[kx.query(a)[0]>np.where((np.abs(a[:,0])<.2)&(a[:,1]>.14)&(a[:,1]<1.4)&(da_(a)>.05),.03,.009) for a in src];src=[x[i]]+[a[m] for a,m in zip(src,lv)];dst=[y[i]]+[a[m] for a,m in zip(dst,lv)];f=resolver(src,dst)
    pickle.dump((f.a,f.w,f.l,f.m,S,I,c,n),open('p4.pkl','wb'))
