"""Calcula o caminho das fibras de cada músculo.
Para cada ponto guarda (q1, q2, borda, t): q1 e q2 dizem de qual fibra o ponto faz parte (são constantes ao longo dela),
borda é a distância até a transição carne/tendão (positiva na carne) e t é a posição ao longo da fibra. Tudo em metros."""
import json,sys,numpy as np,scipy.sparse as sp,scipy.sparse.linalg as sl
from scipy.sparse.csgraph import dijkstra,connected_components
d=json.load(open('../../site/dados/estruturas.json'));ID={m[0]:m[1] for m in d['malhas']}
# direções para o lado direito do corpo (x negativo = lateral, y = cima, z = frente)
LEQUE={'temporalis-muscle':(0,-1,.3),'latissimus-dorsi-muscle':(-.7,1,0),'sternocostal-head-of-pectoralis-major-muscle':(-1,.3,0),'clavicular-head-of-pectoralis-major-muscle':(-1,-.3,0),
'ascending-part-of-trapezius-muscle':(-.6,1,0),'transverse-part-of-trapezius-muscle':(-1,0,0),'descending-part-of-trapezius-muscle':(-1,-.6,0),'gluteus-medius-muscle':(-.2,-1,0),'gluteus-minimus-muscle':(-.2,-1,0),
'iliacus-muscle':(0,-1,0),'subscapularis-muscle':(-1,.3,.3),'infraspinatus-muscle':(-1,.5,0),'scapular-spinal-part-of-deltoid-muscle':(-.6,-1,0),'acromial-part-of-deltoid-muscle':(0,-1,0),'clavicular-part-of-deltoid-muscle':(-.4,-1,0),'diaphragm':(0,1,0),'genioglossus-muscle':(0,-.4,1)}
RETO={'gluteus-maximus-muscle':(-.7,-.72,0),'mylohyoid-muscle':(1,-.3,-.2),'bucinator':(-.3,0,-1),'superficial-part-of-masseter':(0,-1,-.4),'deep-part-of-masseter':(0,-1,0),'medial-pterygoid-muscle':(-.4,-1,-.3),'rhomboid-major-muscle':(-.75,-.65,0),'rhomboid-minor-muscle':(-.75,-.65,0),
'serratus-posterior-inferior-muscle':(-.9,.4,0),'serratus-posterior-superior-muscle':(-.8,-.6,0),'quadratus-femoris-muscle':(1,0,0),'frontalis-muscle':(0,1,0),'occipitalis-muscle':(0,1,.2),'temporoparietalis-muscle':(0,1,0),'risorius-muscle':(.8,0,.5),'transversus-thoracis-muscle':(-.8,.5,0),'platysma':(.35,.9,.2),'orbicularis':(0,0,0),'depressor-labii-inferioris':(.35,.9,0),'nasalis-muscle':(.5,.8,0),'mentalis-muscle':(0,1,-.3),'procerus-muscle':(0,1,0),'transverse-head-of-adductor-pollicis':(.9,.2,0)}
HELICE={'external-abdominal-oblique-muscle':-42,'internal-abdominal-oblique-muscle':35,'transversus-abdominis-muscle':0,'external-intercostal-muscles':-50,'internal-intercostal-muscles':50,'innermost-intercostal-muscles':50,'serratus-anterior-muscle':-14,'inferior-pharyngeal-constrictor':0,'middle-pharyngeal-constrictor':0,'superior-pharyngeal-constrictor':0}
ANEL={'orbicularis-oris-muscle','orbital-part-of-orbicularis-oculi','palpebral-part-of-orbicularis-oculi','external-anal-sphincter','common-tendinous-ring'}
PCA2={'pronator-quadratus'}
un=lambda v:np.asarray(v,float)/np.linalg.norm(v)
def base(a):
    e=un(np.cross(a,(0,1,0) if abs(a[1])<.8 else (1,0,0)));return e,np.cross(a,e)
def malha(P,T):
    a,b,c=P[T[:,0]],P[T[:,1]],P[T[:,2]];n=np.cross(b-a,c-a);A2=np.linalg.norm(n,axis=1);ok=A2>1e-13;T,a,b,c,n,A2=T[ok],a[ok],b[ok],c[ok],n[ok],A2[ok];n=n/A2[:,None]
    g=np.stack([np.cross(n,c-b),np.cross(n,a-c),np.cross(n,b-a)],1)/A2[:,None,None] # gradiente de cada ponto do triângulo
    nt=len(T);r=np.repeat(np.arange(nt),3)
    G=[sp.csr_matrix((g[:,:,k].ravel(),(r,T.ravel())),(nt,len(P))) for k in range(3)];return T,A2/2,G
def resolver(M,fix,val):
    n=M.shape[0];liv=np.setdiff1d(np.arange(n),fix);u=np.zeros((n,)+val.shape[1:]);u[fix]=val
    if len(liv):
        A=M[liv][:,liv].tocsc()+sp.identity(len(liv))*1e-12*abs(M.diagonal()).max();rhs=-(M[liv][:,fix]@val);u[liv]=sl.splu(A).solve(np.asarray(rhs))
    return u
def arestas(P,T):
    e=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);w=np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1)+1e-9
    g=sp.coo_matrix((w,(e[:,0],e[:,1])),(len(P),)*2).tocsr();return g.maximum(g.T)
def contorno(P,T,phi,m):
    """percorre a seção phi=m e mede a posição de cada ponto no perímetro"""
    ph=phi[T]>m;cr=np.where(ph.any(1)&~ph.all(1))[0];pos={};viz={}
    for t in cr:
        ks=[]
        for a,b in ((0,1),(1,2),(2,0)):
            i,j=T[t,a],T[t,b]
            if (phi[i]>m)!=(phi[j]>m):
                k=(min(i,j),max(i,j));ks.append(k)
                if k not in pos: w=(m-phi[k[0]])/(phi[k[1]]-phi[k[0]]);pos[k]=P[k[0]]*(1-w)+P[k[1]]*w
        if len(ks)==2: viz.setdefault(ks[0],[]).append(ks[1]);viz.setdefault(ks[1],[]).append(ks[0])
    visto=set();voltas=[]
    for k0 in sorted(viz,key=lambda k:len(viz[k])): # começa pelas pontas, se a linha for aberta
        if k0 in visto: continue
        ch=[k0];visto.add(k0)
        while True:
            p=[x for x in viz[ch[-1]] if x not in visto]
            if not p: break
            ch.append(p[0]);visto.add(p[0])
        if len(ch)>2: voltas.append(ch)
    return pos,voltas
def seguir(P,T,g,phi,m):
    """leva as coordenadas da seção phi=m para o resto do músculo, ao longo das fibras. Cada volta do contorno vira um círculo
    do mesmo perímetro: assim não há emenda e o segundo valor não muda ao longo da fibra"""
    T,A,G=malha(P,T);n=len(P);gr=np.stack([x@phi for x in G],1);gr/=np.maximum(np.linalg.norm(gr,axis=1),1e-9)[:,None];N=np.zeros((n,3));d=np.zeros((n,3));fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    for k in range(3): np.add.at(d,T[:,k],gr*A[:,None]);np.add.at(N,T[:,k],fn)
    N/=np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None];W=g.copy();W.data=np.ones_like(W.data);W=sp.diags(1/np.maximum(np.asarray(W.sum(1)).ravel(),1))@W
    for _ in range(int(np.clip((.007/np.median(g.data))**2,6,70))): d/=np.maximum(np.linalg.norm(d,axis=1),1e-12)[:,None];d=.4*d+.6*(W@d);d-=N*(d*N).sum(1)[:,None]
    d*=np.where(phi>m,-1,1)[:,None] # sempre em direção à seção de referência
    # de cada ponto anda até o lado oposto do triângulo que está na direção da fibra
    best=np.full(n,-9.);wa=np.zeros(n);va=np.arange(n);vb=np.arange(n)
    for k in range(3):
        i,a,b=T[:,k],T[:,(k+1)%3],T[:,(k+2)%3];x,y,z=P[a]-P[i],P[b]-P[i],d[i];xx,yy,xy,xz,yz=[(p*q).sum(1) for p,q in ((x,x),(y,y),(x,y),(x,z),(y,z))];de=np.maximum(xx*yy-xy*xy,1e-20);al=(xz*yy-yz*xy)/de;be=(yz*xx-xz*xy)/de
        nota=np.minimum(al*np.sqrt(xx),be*np.sqrt(yy))/(abs(al)*np.sqrt(xx)+abs(be)*np.sqrt(yy)+1e-12);o=np.argsort(nota);i,a,b,al,be,nota=[v[o] for v in (i,a,b,al,be,nota)];melhor=nota>best[i];i,a,b,al,be,nota=[v[melhor] for v in (i,a,b,al,be,nota)]
        tmp=np.full(n,-1);tmp[i]=np.arange(len(i));u=np.where(tmp>=0)[0];q=tmp[u];best[u]=nota[q];va[u]=a[q];vb[u]=b[q];al,be=np.maximum(al[q],0),np.maximum(be[q],0);wa[u]=np.where(al+be>0,al/np.maximum(al+be,1e-12),.5)
    r=np.arange(n);DL=.03;M=sp.identity(n)-(1-DL)*sp.coo_matrix((np.concatenate([wa,1-wa]),(np.concatenate([r,r]),np.concatenate([va,vb]))),(n,n))-DL*W
    pos,voltas=contorno(P,T,phi,m);soma={};desl=0.;R=[]
    for ch in voltas:
        X=np.array([pos[k] for k in ch]);f=np.linalg.norm(np.diff(X,axis=0,append=X[:1]),axis=1);L=f.sum();r=L/2/np.pi;th=(np.cumsum(f)-f)/r
        for k,t in zip(ch,th):
            for i in k: soma.setdefault(i,[]).append((r*np.cos(t),r*np.sin(t),r,len(R)))
        R.append(r)
    if not R: c=P.mean(0);v=np.linalg.svd(P-c,full_matrices=False)[2];return (P-c)@v[1:3].T
    fix=np.array(sorted(soma));val=np.array([np.mean([x[:3] for x in soma[i] if x[3]==soma[i][0][3]],axis=0) for i in fix])
    q=resolver(M.tocsr(),fix,val);rr=np.hypot(q[:,0],q[:,1]);k=np.where(rr>.15*abs(q[:,2]),q[:,2]/np.maximum(rr,1e-9),1);return q[:,:2]*k[:,None]
def peca(P,T,flesh,k):
    n=len(P);c=P.mean(0);g=arestas(P,T);v=np.linalg.svd(P-c,full_matrices=False)[2]
    # distância até a borda do tendão
    e=g.tocoo();b=flesh[e.row]!=flesh[e.col];bor=np.unique(e.row[b]);sd=np.full(n,.02)
    if len(bor): sd=np.minimum(dijkstra(g,indices=bor,min_only=True),.02)
    sd=np.where(flesh,sd,-sd)
    if k in ANEL or k in HELICE:
        if k in ANEL:
            a=v[2];e1,e2=v[0],v[1];x,y=(P-c)@e1,(P-c)@e2;r=np.hypot(x,y);return np.stack([r,0*r,sd,np.arctan2(y,x)*.05],1)
        al=np.radians(HELICE[k]);far='pharyng' in k;RX,RZ=(.02,.02) if far else (.15,.11);th=np.arctan2(abs(P[:,0])/RX,P[:,2]/RZ) # 0 na frente, pi atrás
        tt=np.linspace(0,np.pi*1.2,400);arc=np.concatenate([[0],np.cumsum(np.hypot(RX*np.cos(tt[1:]),RZ*np.sin(tt[1:]))*np.diff(tt))]);s=-np.interp(th,tt,arc) # cresce para a frente
        z1=P[:,1]*np.cos(al)-s*np.sin(al);return np.stack([z1-z1.mean(),0*s,sd,s*np.cos(al)+(P[:,1]-c[1])*np.sin(al)],1)
    if n<24:
        a=v[0];e1,e2=base(a);return np.stack([(P-c)@e1,(P-c)@e2,sd,(P-c)@a],1)
    if k in RETO or k in PCA2:
        D=(P-c)@(un(RETO[k]) if k in RETO else v[1]);phi=D;m=np.median(D)
    elif k in LEQUE:
        s=P@un(LEQUE[k]);top=np.where(s>s.max()-.035*np.ptp(s))[0]
        if k=='diaphragm': top=np.where((s>s.max()-.03)&(np.hypot(P[:,0],P[:,2]-.01)<.03))[0]
        D=dijkstra(g,indices=top,min_only=True);phi=D;m=.6*D.max()
        phi=suave(g,phi,12)
    else:
        s=(P-c)@v[0];top=np.where(s<s.min()+.025*np.ptp(s))[0];D=dijkstra(g,indices=top,min_only=True);mx=D.max();fix=list(top);val=[0.]*len(top)
        # pontas: pontos que são o mais longe da origem dentro da sua vizinhança (cada cauda do músculo tem a sua)
        ordem=np.argsort(-D);livres=np.ones(n,bool)
        for i in ordem:
            if D[i]<.45*mx: break
            if not livres[i]: continue
            viz=dijkstra(g,indices=i,limit=.16*mx);p=np.isfinite(viz)
            if D[p].max()<=D[i]+1e-9:
                q=np.where(p&(D>D[i]-.02*mx))[0];q=q[~np.isin(q,fix)];fix+=list(q);val+=[D[i]/mx]*len(q)
            livres[p]=False
        TT,A,G=malha(P,T);L=sum(x.T@sp.diags(A)@x for x in G).tocsr();phi=resolver(L,np.array(fix),np.array(val));
        # mede o músculo em 5 alturas e usa a seção mais larga como referência das fibras
        best=-1;m=.5
        for q in (.3,.4,.5,.6,.7):
            w=np.where(abs(phi-q)<.03)[0]
            if len(w)>3:
                r=np.ptp((P[w]-P[w].mean(0))@v[1])
                if r>best*1.08: best,m=r,q
    q=seguir(P,T,g,phi,m);t=D-D.mean();return np.stack([q[:,0],q[:,1],sd,t],1)
def suave(g,f,n):
    W=g.copy();W.data=1/W.data;W=sp.diags(1/np.asarray(W.sum(1)).ravel())@W
    for _ in range(n): f=.4*f+.6*(W@f)
    return f
def rodar(q):
    L=json.load(open(q+'.json'));B=open(q+'.bin','rb').read();out=[];
    for l in L:
        P=np.frombuffer(B,np.float32,l['nv']*3,l['P']).reshape(-1,3).astype(float);f=np.frombuffer(B,np.float32,l['nv'],l['C'])>.5;T=np.frombuffer(B,np.uint32,l['nt']*3,l['I']).reshape(-1,3).astype(int);k=ID.get(l['no'],l['no'])
        # junta pontos iguais (a malha separa por cor)
        U,iv=np.unique(np.round(P/2e-5).astype(np.int64),axis=0,return_inverse=True);iv=iv.ravel();nu=len(U);PU=np.zeros((nu,3));PU[iv]=P;cnt=np.bincount(iv,minlength=nu);fu=np.bincount(iv,f,nu)/cnt
        TU=iv[T];TU=TU[(TU[:,0]!=TU[:,1])&(TU[:,1]!=TU[:,2])&(TU[:,0]!=TU[:,2])];gg=arestas(PU,TU);nc,lab=connected_components(gg,False);R=np.zeros((nu,4))
        for c in range(nc):
            idx=np.where(lab==c)[0];mp=np.full(nu,-1);mp[idx]=np.arange(len(idx));tc=mp[TU[lab[TU[:,0]]==c]]
            if len(tc)<2: R[idx,2]=.02*np.sign(fu[idx]-.4);continue
            r=peca(PU[idx],tc,fu[idx]>.5,k)
            if not np.isfinite(r).all(): print('ruim',k,c);r=np.nan_to_num(r)
            r[:,:2]*=np.clip((.3/np.linalg.norm(np.ptp(PU[idx],axis=0)))**.5,1,2.2) # músculo pequeno tem feixes mais finos
            mx=r[:,2].max()
            if 0<mx<.012: r[:,2]=np.where(r[:,2]>0,r[:,2]*min(.012/mx,4),r[:,2])
            R[idx]=r
        out.append(np.clip(np.round(R[iv]/np.array([.4,.4,.02,.8])*32767),-32767,32767).astype(np.int16))
    open(q+'.fib','wb').write(np.vstack(out).tobytes());print(q,sum(map(len,out)),flush=True)
if __name__=='__main__':
    for q in sys.argv[1:]: rodar(q)
