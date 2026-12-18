exec(open('ajuste.py').read().split("src=[];dst=[];info")[0]); src,dst,info,Mt,Mc,Mp,pele=pickle.load(open('p2.pkl','rb'))
cx=lambda P:(P.min(0),P.max(0)); b=lambda k:Z[k]['P']
def ponta(k,baixo,f=.12): P=b(k);y=P[:,1];lo,hi=y.min(),y.max();s=P[y<lo+f*(hi-lo)] if baixo else P[y>hi-f*(hi-lo)];return (s.min(0)+s.max(0))/2
D=['first','second','third','fourth','fifth'];fal=lambda p,i:f'{p}-phalanx-of-{D[i]}-finger-of-hand'
J=[ponta('humerus',False,.13),ponta('humerus',True,.07),b('lunate-bone').mean(0)*.5+b('capitate-bone').mean(0)*.5]
seg=[('humerus',J[0],J[1],0),('antebraco',J[1],J[2],1),('mao',J[2],ponta('third-metacarpal-bone',True),2)] # nome, base, fim, grupo
ded=[]
for i in range(5):
    mc=f'{D[i]}-metacarpal-bone';p0=ponta(mc,True) if i else ponta(mc,True);ks=[fal('proximal',i)]+([fal('middle',i)] if i else [])+[fal('distal',i)];c=[p0]+[ponta(k,True) for k in ks];ded.append((ks,np.array(c)))
# pele do braço do atlas
pe=[k for k in Z if Z[k]['sis']=='pele' and any(w in k for w in('-arm','elbow','forearm','wrist','of-hand','palm','cubital','bicipital','foveola','deltoid-region')) and 'palmaris' not in k and 'nail' not in k];print(pe)
S=np.concatenate([sup(Z[k],700) for k in pe])
# cada ponto de pele pertence aos segmentos próximos, com passagem suave nas articulações
caps=[(J[0],J[1]),(J[1],J[2])]+[(J[2],ded[i][1][0]) for i in range(1,5)]+[(J[2],b('trapezium-bone').mean(0)),(b('trapezium-bone').mean(0),ded[0][1][0])]
grupo=[0,1,2,2,2,2,2,3];nG=4
for i in range(5):
    c=ded[i][1]
    for j in range(len(c)-1): caps.append((c[j],c[j+1]));grupo.append(nG+(3*i if i else 0)+j-(1 if i else 0)*0)
grupo=np.array([0,1,2,2,2,2,2,3]+sum([[4+3*i+j for j in range(len(ded[i][1])-1)] for i in range(5)],[]));NG=19
def dcap(P,a,c): u=c-a;t=((P-a)@u/(u@u)).clip(0,1);return np.linalg.norm(P-a-t[:,None]*u,axis=1)
def pesos(P): d=np.stack([dcap(P,*c) for c in caps],1);w=1/(d+.004)**5;W=np.zeros((len(P),NG));[W.__setitem__((slice(None),g),W[:,g]+w[:,i]) for i,g in enumerate(grupo)];return W/W.sum(1,keepdims=True)
W=pesos(S);alvo=pele[(pele[:,0]<-.19)|((pele[:,0]<-.165)&(pele[:,1]>1.2))];alvo=alvo[(alvo[:,1]>.7)&~((alvo[:,1]<1.05)&(alvo[:,0]>-.235))];print(len(alvo),cx(alvo));kt=KD(alvo)
polz=b('trapezium-bone').mean(0)
# parâmetros: ombro(3) rot braço(3) rot antebraço(3) rot mão(3) comprimentos(3) grossuras(4) | polegar base rot(3) | por dedo: rot(3) comp(1) e duas dobras
def eixos(i):
    c=ded[i][1];u=c[-1]-c[0];f=np.cross(u,c[min(2,len(c)-1)]-c[1]);n=np.array([0,0,1.]);l=np.cross(u,n);return l/np.linalg.norm(l)
EX=[eixos(i) for i in range(5)]
def cadeia(p):
    T=[None]*NG;g=p[15:19]
    def mk(R,s,r,u,J0,J1): u=u/np.linalg.norm(u);A=np.eye(3)*r+(s-r)*np.outer(u,u);B=(R.as_matrix()@A).T;return (B,J1-J0@B)
    f=lambda T,x:x@T[0]+T[1]
    Ra=Ro.from_rotvec(p[3:6]);T[0]=mk(Ra,p[12],g[0],J[1]-J[0],J[0],p[:3]);e=f(T[0],J[1]);Rb=Ra*Ro.from_rotvec(p[6:9]);T[1]=mk(Rb,p[13],g[1],J[2]-J[1],J[1],e);w=f(T[1],J[2]);Rc=Rb*Ro.from_rotvec(p[9:12]);T[2]=mk(Rc,p[14],g[2],ded[2][1][0]-J[2],J[2],w)
    Rp=Rc*Ro.from_rotvec(p[19:22]);T[3]=mk(Rp,p[14],g[2],ded[0][1][0]-polz,polz,f(T[2],polz))
    for i in range(5):
        q=p[22+6*i:28+6*i];c=ded[i][1];pai=3 if i==0 else 2;R=(Rp if i==0 else Rc)*Ro.from_rotvec(q[:3]);j=f(T[pai],c[0])
        for k in range(len(c)-1):
            if k: R=R*Ro.from_rotvec(EX[i]*q[3+k])
            g_=4+3*i+k;T[g_]=mk(R,q[3],g[3],c[k+1]-c[k],c[k],j);j=f(T[g_],c[k+1])
        if len(c)-1<3: T[4+3*i+2]=T[4+3*i+1]
    return T
def aplica(p,P,W): T=cadeia(p);return sum(W[:,g:g+1]*(P@T[g][0]+T[g][1]) for g in range(NG) if W[:,g].any())
def rot(a,c): a=a/np.linalg.norm(a);c=c/np.linalg.norm(c);v=np.cross(a,c);s=np.linalg.norm(v);return Ro.from_rotvec(v/s*np.arctan2(s,a@c))
sh=np.array([-.178,1.335,-.085]);el=np.array([-.285,1.105,-.06]);wr=np.array([-.392,.892,-.03]);tp=np.array([-.425,.80,-.01])
Ra=rot(J[1]-J[0],el-sh);Rb=rot(Ra.apply(J[2]-J[1]),wr-el)*Ra;mu=ded[2][1][0]-J[2];Rc=rot(Rb.apply(mu),tp-wr)*Rb
p0=np.zeros(52);p0[:3]=sh;p0[3:6]=Ra.as_rotvec();p0[6:9]=(Ra.inv()*Rb).as_rotvec();p0[9:12]=(Rb.inv()*Rc).as_rotvec();p0[12:15]=[np.linalg.norm(el-sh)/np.linalg.norm(J[1]-J[0]),np.linalg.norm(wr-el)/np.linalg.norm(J[2]-J[1]),.92];p0[15:19]=[1,.95,.92,.9];p0[[25+6*i for i in range(5)]]=.92
inf=np.full(52,-np.inf);sup_=np.full(52,np.inf);ie=[12,13,14]+[25+6*i for i in range(5)];inf[ie]=.78;sup_[ie]=1.12;print('escalas iniciais',np.round(p0[12:15],2)); esc=np.r_[[.02]*3,[.25]*9,[.06]*3,[.15]*4,[.3]*3,np.tile([.25,.25,.25,.08,.25,.25],5)]
p=p0.copy()
for it in range(60):
    if it==30: p[22+18:28+18]=(p[22+12:28+12]+p[22+24:28+24])/2;p[22+18+4:28+18]=p0[22+18+4:28+18]
    Q=aplica(p,S,W);d,j=kt.query(Q);kq=KD(Q);d2,j2=kq.query(alvo);perto=alvo[:,0]<-.2;lim=max(.012,.05*.9**(it%30));ok=d<lim;ok2=perto&(d2<lim)
    Sa=np.r_[S[ok],S[j2[ok2]]];Wa=np.r_[W[ok],W[j2[ok2]]];Ta=np.r_[alvo[j[ok]],alvo[ok2]];sel=rng.choice(len(Sa),min(5000,len(Sa)),False);Sa,Wa,Ta=Sa[sel],Wa[sel],Ta[sel]
    res=lambda p:np.r_[(aplica(p,Sa,Wa)-Ta).ravel()/.004*np.sqrt(1/3),(p-p0)/esc*1.5]
    r=least_squares(res,p.clip(inf+1e-6,sup_-1e-6),bounds=(inf,sup_),loss='soft_l1',max_nfev=6);m=np.abs(r.x-p).max();p=r.x
    if it%8==0 or it==59: print(it,ok.sum(),ok2.sum(),'mm',round(np.median(d)*1000,2),round(np.median(d2[perto])*1000,2),'mov',round(m,4))
print('ombro',p[:3],'escalas',np.round(p[12:19],2),'dedos',np.round(p[[25+6*i for i in range(5)]],2))
T=cadeia(p);ob={'humerus':0,'radius':1,'ulna':1};[ob.__setitem__(k,2) for k in Z if Z[k]['sis']=='osso' and (k.endswith('metacarpal-bone') or k in('capitate-bone','hamate-bone','lunate-bone','pisiform-bone','scaphoid-bone','trapezium-bone','trapezoid-bone','triquetrum-bone'))];ob['first-metacarpal-bone']=3
for i in range(5):
    for k,nm in enumerate(ded[i][0]): ob[nm]=4+3*i+k
from PIL import Image;import ver2
OB=[]
for k,g in ob.items(): P=b(k);q=P@T[g][0]+T[g][1];OB.append((q,Z[k]['T'],(250,245,225)));s=rng.choice(len(P),min(len(P),60 if g<2 else 14),False);src.append(P[s]);dst.append(q[s])
k=KD(pele);print('ossos do braço até a pele, mm:',{n:round(min(k.query(o[0])[0])*1000,1) for n,o in zip(ob,OB) if 'phal' in n or n in('humerus','ulna','radius')})
a=S;Q=aplica(p,S,W);sk=(E(H['VH_F_skin']),H['VH_F_skin']['I'],(120,85,75));v=lambda l,*r:ver2.des(l,*r)
I1=v(OB,-.5,-.12,.7,1.45,1000);I2=v([sk],-.5,-.12,.7,1.45,1000);mi=I2.copy();m=I1.any(2);mi[m]=I1[m];d=((Q[:,0]+.5)*1000).astype(int),((1.45-Q[:,1])*1000).astype(int);I3=I2.copy();ok=(d[0]>=0)&(d[0]<380)&(d[1]>=0)&(d[1]<750);I3[d[1][ok],d[0][ok]]=(90,255,200);Image.fromarray(np.hstack([mi,I3])).save('../c3.png')
pickle.dump((src,dst,info,Mt,Mc,Mp,pele,p),open('p3.pkl','wb'))
