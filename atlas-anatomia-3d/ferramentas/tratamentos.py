# Próteses, órteses e odontologia: peças modeladas pelo projeto sobre as medidas de cada corpo.
import os,sys;os.chdir('/home/claude/work/fem')
import numpy as np,json,trimesh as tm,shapely.geometry as sg,shapely.affinity as sa
from scipy.interpolate import splprep,splev,griddata
from scipy.ndimage import gaussian_filter
Zd='/home/claude/work/full/'
def corpo(fem):
    M=json.load(open(Zd+('metaF.json' if fem else 'meta2.json')));raw=np.memmap(Zd+('rawF.bin' if fem else 'raw.bin'),'u1','r');ext=np.memmap(Zd+'extras.bin','u1','r');R={}
    for m in M: s=ext if m.get('arq') else raw;o=m['off'];n,t=m['nv'],m['nt'];R[m['no']]=dict(m,P=np.frombuffer(s[o:o+n*12].tobytes(),'<f4').reshape(-1,3).astype(float),T=np.frombuffer(s[o+n*12:o+n*12+t*12].tobytes(),'<u4').reshape(-1,3).astype(int))
    return R
u=lambda v:np.asarray(v,float)/np.linalg.norm(v);Y=np.array([0,1.,0])
def base(a,ref=None): a=u(a);r=np.array([0,0,1.]) if ref is None else np.asarray(ref,float);r=r if abs(u(r)@a)<.95 else np.array([1.,0,0]);x=u(np.cross(r,a));return x,np.cross(a,x)
def rev(perf,o,ax,seg=28):                        # perfil (raio, altura) girado em torno do eixo
    x,y=base(ax);ax=u(ax);an=np.linspace(0,2*np.pi,seg,False);P=[];n=len(perf)
    for r,h in perf: P.append(np.asarray(o)+ax*h+max(r,1e-5)*(np.cos(an)[:,None]*x+np.sin(an)[:,None]*y))
    T=[[i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+j] for i in range(n-1) for j in range(seg)]+[[i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j] for i in range(n-1) for j in range(seg)]
    P=np.concatenate(P);k=len(P);P=np.r_[P,[np.asarray(o)+ax*perf[0][1]],[np.asarray(o)+ax*perf[-1][1]]];T+=[[k,(j+1)%seg,j] for j in range(seg)]+[[k+1,(n-1)*seg+j,(n-1)*seg+(j+1)%seg] for j in range(seg)];return P,np.array(T)
def suave(pts,n,s=0): t,_=splprep(np.asarray(pts).T,s=s,k=min(3,len(pts)-1));return np.array(splev(np.linspace(0,1,n),t)).T
def tubo(C,r,seg=14,ref=None):                    # r: número, lista, ou lista de (a,b) para seção oval
    C=np.asarray(C,float);t=np.gradient(C,axis=0);t/=np.linalg.norm(t,axis=1)[:,None];x=base(t[0],ref)[0];an=np.linspace(0,2*np.pi,seg,False);r=np.broadcast_to(np.asarray(r,float),(len(C),)) if np.ndim(r)<2 else np.asarray(r);P=[]
    for c_,t_,q in zip(C,t,r): x=u(x-t_*(x@t_));y=np.cross(t_,x);a,b=(q,q) if np.ndim(q)==0 else q;P.append(c_+a*np.cos(an)[:,None]*x+b*np.sin(an)[:,None]*y)
    n=len(C);P=np.concatenate(P);T=[[i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+j] for i in range(n-1) for j in range(seg)]+[[i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j] for i in range(n-1) for j in range(seg)];k=len(P);P=np.r_[P,C[:1],C[-1:]];T+=[[k,(j+1)%seg,j] for j in range(seg)]+[[k+1,(n-1)*seg+j,(n-1)*seg+(j+1)%seg] for j in range(seg)];return P,np.array(T)
def parafuso(p,d,L,r,cab=1.9,passo=.0016,seg=18):  # p = cabeça, d = direção da ponta
    f=[(r*.9,-r*1.0),(r*cab,-r*.8),(r*cab,r*.1),(r,r*.7)];h=r*.8
    while h<L-r*2: f+=[(r*.78,h+passo*.25),(r*.78,h+passo*.5),(r,h+passo*.8)];h+=passo
    return rev(f+[(r*.6,L-r),(r*.08,L)],p,d,seg)
def junta(*g): P=[];T=[];b=0;[(P.append(p),T.append(np.asarray(t)+(b:=b) if False else np.asarray(t)+sum(len(q) for q in P[:-1]))) for p,t in g];return np.concatenate(P),np.concatenate(T)
tri=lambda m:tm.Trimesh(m['P'],m['T'],process=True) if isinstance(m,dict) else tm.Trimesh(*m,process=True)
def fatia(m,o,n,tampa=True):                       # fica o lado para onde n aponta
    t=tri(m);t.merge_vertices();
    try: r=t.slice_plane(o,u(n),cap=tampa)
    except Exception: r=t.slice_plane(o,u(n),cap=False);r=tampar(r,o,u(n)) if tampa else r
    return np.array(r.vertices),np.array(r.faces)
def tampar(r,o,n):
    e=r.edges_sorted;q,c=np.unique(e,axis=0,return_counts=True);b=q[c==1];b=b[np.abs((r.vertices[b[:,0]]-o)@n)<1e-5];P=np.array(r.vertices);c0=P[np.unique(b)].mean(0);k=len(P);return tm.Trimesh(np.r_[P,[c0]],np.r_[r.faces,[[x,y,k] for x,y in b]],process=False)
def casca(P,T,d0,d1):                              # chapa que acompanha uma superfície aberta
    m=tm.Trimesh(P,T,process=True);m.merge_vertices();N=np.array(m.vertex_normals);P=np.array(m.vertices);T=np.array(m.faces);n=len(P);a=P+N*d0;b=P+N*d1;e=np.sort(T[:,[0,1,1,2,2,0]].reshape(-1,2),1);d=T[:,[0,1,1,2,2,0]].reshape(-1,2);_,i,c=np.unique(e,axis=0,return_index=True,return_counts=True);bo=d[i[c==1]]
    return np.r_[a,b],np.r_[T[:,[0,2,1]],T+n,[[x,y,x+n] for x,y in bo],[[y,y+n,x+n] for x,y in bo]]
def caixa(c,ex,ey,ez,dim,raio=.0005):
    m=tm.creation.box(dim);m=m.subdivide();P=np.array(m.vertices);h=np.array(dim)/2;q=np.clip(P,-(h-raio),h-raio);d=P-q;l=np.linalg.norm(d,axis=1);P=np.where(l[:,None]>1e-9,q+d/np.maximum(l,1e-9)[:,None]*raio,P);return c+P[:,:1]*ex+P[:,1:2]*ey+P[:,2:]*ez,np.array(m.faces)
class Pele:
    def __init__(s,Z,nomes):
        g=[]
        for k in nomes:
            m=Z[k];g.append((m['P'],m['T']))
            if m['lado']=='P': g.append((m['P']*[-1,1,1],m['T'][:,[0,2,1]]))
        s.m=tm.Trimesh(*junta(*g),process=False)
    def raio(s,o,d,prim=True):
        R=np.full(len(o),np.nan);p,i,_=s.m.ray.intersects_location(o,d,multiple_hits=True)
        for k,h in zip(i,np.linalg.norm(p-o[i],axis=1)): R[k]=h if np.isnan(R[k]) else (min if prim else max)(R[k],h)
        return R
def radial(pele,eixo,th,folga,esp,ref,lisa=1.2,maxr=None,topo=None,prim=True):
    # eixo: pontos ao longo da peça; th: ângulos (volta completa ou tira aberta). topo(θ,v)->ajuste da altura
    E=np.asarray(eixo);t=np.gradient(E,axis=0);t/=np.linalg.norm(t,axis=1)[:,None];volta=abs(th[-1]-th[0])>2*np.pi-1e-6;th=th[:-1] if volta else th;nv,nt=len(E),len(th);O=np.zeros((nv,nt,3));Dr=np.zeros((nv,nt,3))
    for i in range(nv): z_=u(np.asarray(ref)-t[i]*(np.asarray(ref)@t[i]));x_=np.cross(t[i],z_);O[i]=E[i];Dr[i]=np.cos(th)[:,None]*z_+np.sin(th)[:,None]*x_
    if topo is not None: O+=topo(np.broadcast_to(th,(nv,nt)),np.linspace(0,1,nv)[:,None])[...,None]*t[:,None,:]
    R=pele.raio(O.reshape(-1,3),Dr.reshape(-1,3),prim).reshape(nv,nt)
    if maxr: R[R>maxr]=np.nan
    for i in range(nv):
        ok=~np.isnan(R[i])
        if ok.sum()>3: R[i]=np.interp(np.arange(nt),np.where(ok)[0],R[i][ok],period=nt if volta else None)
        else: R[i]=R[i-1] if i else np.nanmedian(R)
    R0=R;R=gaussian_filter(R,(lisa,lisa),mode=('nearest','wrap' if volta else 'nearest'));R=np.maximum(R,gaussian_filter(R0,.6,mode=('nearest','wrap' if volta else 'nearest')))
    A=(O+Dr*(R+folga)[...,None]).reshape(-1,3);B=(O+Dr*(R+folga+esp)[...,None]).reshape(-1,3);n=nv*nt;T=[];f=lambda i,j:i*nt+j%nt;J=nt if volta else nt-1
    for i in range(nv-1):
        for j in range(J): a,b,c,d=f(i,j),f(i,j+1),f(i+1,j),f(i+1,j+1);T+=[[n+a,n+b,n+c],[n+b,n+d,n+c],[a,c,b],[b,c,d]]
    for j in range(J): a,b=f(0,j),f(0,j+1);c,d=f(nv-1,j),f(nv-1,j+1);T+=[[a,b,n+a],[b,n+b,n+a],[c,n+c,d],[d,n+c,n+d]]
    if not volta:
        for i in range(nv-1): a,c=f(i,0),f(i+1,0);b,d=f(i,nt-1),f(i+1,nt-1);T+=[[a,n+a,c],[c,n+a,n+c],[b,d,n+b],[d,n+d,n+b]]
    return np.r_[A,B],np.array(T),R+folga+esp,O,Dr
COR=dict(metal='#aeb6bf',titanio='#8f9aa6',plastico='#eef0e8',ceramica='#f4efe4',osso='#e6dabf',azul='#31557f',preto='#34393f',espuma='#7f93a8',guta='#e58a5b',fio='#c9ced4',borracha='#c79a80',eletrodo='#3f7fa6')
lin=lambda hx:[round(255*((int(hx[a:a+2],16)/255)**2.2)) for a in(1,3,5)]
def fazer(fem):
    Z=corpo(fem);b=lambda k:Z[k]['P'];c=lambda k:(b(k).min(0)+b(k).max(0))/2;S={}
    def por(no,lado,*par): # par = (malha, cor)...
        cs=list(dict.fromkeys(x for _,x in par));P,T=junta(*[g for g,_ in par]);S[no]=(lado,P,T,np.concatenate([np.full(len(g[1]),cs.index(x)) for g,x in par]),[lin(COR[x]) for x in cs])
    info={}
    # ---------- fêmur: eixo, cabeça ----------
    F=b('femur');y0,y1=F[:,1].min(),F[:,1].max();Lf=y1-y0;me=(F[:,1]>y0+.25*Lf)&(F[:,1]<y0+.7*Lf);cen=lambda y,w=.012:(lambda q:(q.min(0)+q.max(0))/2)(F[np.abs(F[:,1]-y)<w]);pa,pb=cen(y0+.3*Lf),cen(y0+.68*Lf);ex=u(pb-pa)
    q=F[(F[:,0]>F[:,0].max()-.03)&(F[:,1]>y1-.07)]
    for _ in range(8): A=np.c_[2*q,np.ones(len(q))];s=np.linalg.lstsq(A,(q**2).sum(1),rcond=None)[0];hc=s[:3];hr=np.sqrt(s[3]+hc@hc);q=F[(np.abs(np.linalg.norm(F-hc,axis=1)-hr)<.0025)&(F[:,0]>hc[0]-.012)]
    info['cabeça do fêmur mm']=round(hr*1000,1);ph=pa+ex*((hc-pa)@ex);off=hc-ph;ng=u(off);alt=.0;no=ph-ex*np.linalg.norm(off)/np.tan(np.radians(50)) # onde o eixo do colo cruza a diáfise
    nk=u(hc-no) # eixo do colo
    corte=no+nk*(np.linalg.norm(hc-no)-hr-.012);por('cut-femur','P',(fatia(Z['femur'],corte,-nk),'osso'))
    o=u([-np.sin(np.radians(42)),-np.cos(np.radians(42)),.26]);an=np.linspace(0,np.pi/2,12);R1,R2=hr+.0025,hr-.0012;cup=[(R1*np.sin(a),-R1*np.cos(a)) for a in an]+[(R2*np.sin(a),-R2*np.cos(a)) for a in an[::-1]];R3=.0163;lin_=[(R2*np.sin(a),-R2*np.cos(a)) for a in an]+[(R3*np.sin(a),-R3*np.cos(a)) for a in an[::-1]]
    por('acetabular-component','P',(rev(cup,hc,o,40),'titanio'),(rev(lin_,hc,o,40),'plastico'))
    por('prosthetic-femoral-head','P',((lambda m:(np.array(m.vertices)*.016+hc,np.array(m.faces)))(tm.creation.icosphere(4,1.)),'ceramica'))
    ombro=no+nk*.016;ha=[no-ex*d for d in(.012,.03,.05,.075,.1,.125,.135)];C=np.r_[suave([hc+nk*.002,corte,ombro,*ha],40)];t=np.linspace(0,1,40);ra=np.c_[np.interp(t,[0,.12,.2,.32,.6,1],[.0062,.0062,.0085,.0125,.0085,.0028]),np.interp(t,[0,.12,.2,.32,.6,1],[.0062,.0062,.007,.0088,.0075,.0028])];por('femoral-stem','P',(tubo(C,ra,20,ref=[0,0,1]),'titanio'))
    # ---------- haste do fêmur ----------
    tr=F[F[:,1]>y0+.86*Lf];ponta=tr[tr[:,0]<pb[0]-.004];ponta=ponta[ponta[:,1]>ponta[:,1].max()-.008].mean(0);cam=[ponta+[.004,.006,0]]+[cen(y0+f*Lf) for f in(.78,.66,.54,.42,.3,.18,.09)];cam[1][0]=(pa+ex*((cam[1]-pa)@ex))[0];C=suave(cam,50,s=1e-5);por('femoral-nail','P',(tubo(C,np.r_[np.linspace(.0075,.0072,12),np.linspace(.0062,.0052,38)],18),'titanio'))
    lat=lambda o,d:(lambda m:m[0] if len(m) else o)(sorted(tri(Z['femur']).ray.intersects_location([o],[d])[0],key=lambda p:-np.linalg.norm(p-o)))
    i=np.argmin(np.linalg.norm(C-no,axis=1));li=C[i];d=u(hc-li);e=lat(li,-d);por('lag-screw','P',(parafuso(e-d*.002,d,np.linalg.norm(hc-e)+hr*.55,.0052,1.15,.003),'metal'))
    g=[]
    for f in(.10,.145): p=C[np.argmin(np.abs(C[:,1]-(y0+f*Lf)))];e=lat(p,np.array([-1.,0,0]));w=np.linalg.norm(lat(p,np.array([1.,0,0]))-e);g.append((parafuso(e-[.001,0,0],[1,0,0],w+.002,.0025,1.6),'metal'))
    por('distal-locking-screws','P',*g)
    # ---------- joelho ----------
    di=F[F[:,1]<y0+.05];cz=(di.min(0)+di.max(0))/2;m=tri(Z['femur']);m.merge_vertices();m=m.subdivide();v=np.array(m.vertices);f1=m.slice_plane([cz[0],y0+.024,cz[2]],u([0,-1,.75]));f1=f1.slice_plane([cz[0],y0+.058,0],[0,-1,0]);por('femoral-component-of-knee','P',(casca(np.array(f1.vertices),np.array(f1.faces),.0002,.0034),'metal'))
    Tb=b('tibia');ty=Tb[:,1].max();plat=np.median(Tb[(Tb[:,1]>ty-.02)][:,1]);yc=ty-.0135;por('cut-tibia','P',(fatia(Z['tibia'],[0,yc,0],[0,-1,0]),'osso'));sec=tri(Z['tibia']).section([0,1,0],[0,yc,0]);pl=max([sg.Polygon(np.array(e)[:,[0,2]]) for e in sec.discrete],key=lambda p:p.area).buffer(.003).buffer(-.0035);vt=lambda p,y,h:(lambda m:(np.c_[m.vertices[:,0],y+m.vertices[:,2],m.vertices[:,1]],np.array(m.faces)[:,[0,2,1]]))(tm.creation.extrude_polygon(p,h));cc=np.array([pl.centroid.x,yc,pl.centroid.y]);yb=min(y0-.0038,yc+.016)
    por('tibial-component-of-knee','P',(vt(pl,yc,.0035),'titanio'),(rev([(.0085,0),(.0075,-.02),(.005,-.042),(.002,-.045)],cc,Y,20),'titanio'));por('polyethylene-insert','P',(vt(sa.scale(pl,.97,.97),yc+.0035,max(.005,yb-yc-.0035)),'plastico'))
    # ---------- rádio ----------
    R=b('radius');cw=(c('lunate-bone')+c('capitate-bone'))/2;eixo_r=(lambda s,w:u(s-w))(R[np.linalg.norm(R-cw,axis=1)>.12].mean(0),R[np.linalg.norm(R-cw,axis=1)<.05].mean(0));tv=c('flexor-retinaculum-of-wrist')-c('capitate-bone');n=u(tv-eixo_r*(tv@eixo_r));lt=np.cross(eixo_r,n);s=(R-cw)@eixo_r;fim=s.min();pd=R[s<fim+.02];ctr=cw+eixo_r*fim;ctr=ctr+lt*(((pd.min(0)+pd.max(0))/2-ctr)@lt)+n*((pd.mean(0)-ctr)@n)
    w=(pd-ctr)@lt;lg=min(.0115,np.ptp(w)/2*.82);T_=sg.Polygon([(-lg,.006),(lg,.006),(lg*.98,.014),(.0046,.0235),(.0046,.062),(-.0046,.062),(-.0046,.0235),(-lg*.98,.014)]).buffer(.0016).buffer(-.0006)
    furos=[(-lg*.68,.0105),(-lg*.23,.0095),(lg*.23,.0095),(lg*.68,.0105),(0,.030),(0,.042),(0,.054)];pm=tm.creation.extrude_polygon(T_.difference(sg.MultiPoint(furos).buffer(.0011)),.0019);pm=pm.subdivide_to_size(.0022);V=np.array(pm.vertices);gx,gy=np.meshgrid(np.linspace(-.016,.016,33),np.linspace(.002,.066,65));O=ctr+gx[...,None]*lt+gy[...,None]*eixo_r+n*.04;rm=tri(Z['radius']);hit=np.full(gx.size,np.nan);p,i,_=rm.ray.intersects_location(O.reshape(-1,3),np.tile(-n,(gx.size,1)))
    for k,h in zip(i,(p-ctr)@n): hit[k]=h if np.isnan(hit[k]) else max(hit[k],h)
    ok=~np.isnan(hit);G=griddata(np.c_[gx.ravel(),gy.ravel()][ok],hit[ok],(gx,gy),method='nearest');lar=G.copy();G=gaussian_filter(np.maximum(G,np.quantile(G,.02)),2.2);G+=max(0,np.quantile(lar-G,.9));hh=lambda x,y:griddata(np.c_[gx.ravel(),gy.ravel()],G.ravel(),(x,y),method='linear');H_=hh(V[:,0],V[:,1])+.0007+V[:,2]
    por('volar-plate-of-radius','P',((ctr+V[:,:1]*lt+V[:,1:2]*eixo_r+H_[:,None]*n,np.array(pm.faces)),'titanio'));por('plate-screws-of-radius','P',*[(parafuso(ctr+x*lt+y*eixo_r+(float(hh(x,y))+.0026)*n,-n,.017 if y<.02 else .014,.00125,1.5,.0009,14),'metal') for x,y in furos])
    # ---------- coluna L4-L5 ----------
    vb=[k for k in Z if k in('vertebra-l4','vertebra-l5')];assert len(vb)==2;cab=[];g=[]
    for k in sorted(vb):
        P=b(k);m=tri(Z[k]);zf,zt=P[:,2].max(),P[:,2].min();best=None
        for z in np.linspace(zf-.45*(zf-zt),zt+.35*(zf-zt),26):
            s=m.section([0,0,1],[0,0,z])
            if s is None: continue
            for e in s.discrete:
                e=np.array(e)
                if len(e)<4: continue
                pg=sg.Polygon(e[:,:2]);x,y=pg.centroid.x,pg.centroid.y
                if -.032<x<-.009 and pg.area>2.5e-5 and pg.bounds[2]<-.004 and (best is None or pg.area<best[0]): best=(pg.area,x,y,z)
        info[k]=best and [round(v*1000,1) for v in best[1:]];assert best,k
        p=np.array(best[1:]);d=u([np.sin(np.radians(12)),0,np.cos(np.radians(12))]);h=p-d*.024;cab.append(h-d*.003);g+=[(parafuso(h,d,.050,.0030,1.3,.0024),'titanio'),(rev([(.0062,0),(.0062,-.010),(.0040,-.0105)],h+d*.002,d,20),'titanio')]
    ba=[x-[0,0,.004] for x in cab];dv=u(ba[0]-ba[1]);por('pedicle-screws','P',*g);por('spinal-rod','P',(tubo(suave([ba[0]+dv*.012,ba[0],ba[1],ba[1]-dv*.012],16),.00275,16),'metal'))
    D_=b('intervertebral-disc-l4-l5');dc=(D_.min(0)+D_.max(0))/2;sz=np.ptp(D_,0);por('interbody-cage','',(caixa(dc,*np.eye(3),(sz[0]*.5,sz[1]*.62,sz[2]*.5),.0025),'plastico'))
    # ---------- marca-passo (lado esquerdo) ----------
    pc=[k for k in Z if 'pectoralis-major' in k];gm=tm.Trimesh(*junta(*[(b(k)*[-1,1,1],Z[k]['T'][:,[0,2,1]]) for k in pc]),process=False);cl=b('clavicle')*[-1,1,1];xo=cl[:,0].min()*.45+cl[:,0].max()*.55;yo=cl[np.abs(cl[:,0]-xo)<.015][:,1].min()-.036
    def fr(x,y): p=gm.ray.intersects_location([[x,y,.4]],[[0,0,-1.]])[0];return p[p[:,2].argmax()]
    a,b1,c1=fr(xo,yo),fr(xo+.018,yo),fr(xo,yo+.018);nn=u(np.cross(b1-a,c1-a));xx=u(b1-a);yy=np.cross(nn,xx);pg=sg.box(-.011,-.009,.011,.009).buffer(.0125);em=lambda p,h,z:(lambda m:(a+nn*(z+m.vertices[:,2:])+xx*m.vertices[:,:1]+yy*m.vertices[:,1:2],np.array(m.faces)))(tm.creation.extrude_polygon(p,h));ca=sg.box(-.011,.0225,.011,.031).buffer(.0015)
    por('pacemaker-generator','',(em(pg,.0065,.0005),'metal'),(em(ca,.0065,.0005),'plastico'))
    sv=b('superior-vena-cava');sv=[sv[sv[:,1]>np.quantile(sv[:,1],.85)].mean(0),sv[sv[:,1]<np.quantile(sv[:,1],.2)].mean(0)];ls=b('left-subclavian-vein');rv=b('right-ventricle');ap=rv[(rv[:,1]<np.quantile(rv[:,1],.06))].mean(0);ap=ap*.8+rv.mean(0)*.2;va=np.mean([b(k).mean(0) for k in('septal-leaflet-of-right-atrioventricular-valve','inferior-leaflet-of-right-atrioventricular-valve')],0);lb=b('left-brachiocephalic-vein')
    W=[a+yy*.030+nn*.004,a+yy*.042+nn*.003,ls[ls[:,0]>np.quantile(ls[:,0],.8)].mean(0),ls[ls[:,0]<np.quantile(ls[:,0],.2)].mean(0),lb.mean(0),sv[0],sv[1],b('right-atrium').mean(0),va,ap];Cc=suave(W,120,s=2e-5);por('pacemaker-lead','',(tubo(Cc,.0017,10),'eletrodo'),(tubo(Cc[-5:],.0024,10),'metal'))
    # ---------- pele para órteses ----------
    sk=[k for k in Z if Z[k]['sis']=='pele' and not any(x in k for x in('hair','nail','perionyx','eyelash','breast','areola','nipple'))];cab_=('auric','helix','concha','tragus','scapha','fossa','eminentia','crura');pt=[k for k in sk if not any(x in k for x in cab_)]
    CV=lambda i:c(next(k for k in Z if k==f'vertebra-{i}'))
    pk=Pele(Z,pt);ya,yb_=CV('c7')[1]-.016,CV('c3')[1]-.002;zc=(CV('c5')[2]+c('cricoid-cartilage')[2])/2
    eixo=np.array([[0,y,zc+(y-ya)*.25] for y in np.linspace(ya,yb_,15)]);th=np.linspace(0,2*np.pi,73);col=radial(pk,eixo,th,.0015,.0085,[0,0,1],1.4,maxr=.095,topo=lambda t,v:np.cos(t)*(.004*v-.016*(1-v)));por('cervical-collar','',(col[:2],'espuma'))
    tron=[k for k in pt if not any(x in k for x in('arm','elbow','wrist','hand','palm','cubital','bicipital','foveola','deltoid-region','digits','leg','foot','sole','heel','ankle','malleol','knee','popliteal','hallucial','tarsal'))];ps=Pele(Z,tron);y_a,y_b=CV('l5')[1]-.055,CV('t9' if fem else 't7')[1];zb=(CV('l2')[2]+b('body-of-sternum')[:,2].mean())/2
    eixo=np.array([[0,y,zb] for y in np.linspace(y_a,y_b,40)]);th=np.linspace(0,2*np.pi,97);co=radial(ps,eixo,th,.005 if fem else .002,.0045,[0,0,1],2.2,maxr=.24,topo=lambda t,v:(-.02*np.abs(np.sin(t))*v+.03*np.abs(np.sin(t))*(1-v)));g=[(co[:2],'plastico')]
    for f in(.25,.5,.75):
        i=int(f*39);r=co[2][i];O,Dr=co[3][i],co[4][i];k=np.r_[np.arange(-9,10)];g.append((tubo(suave(O[k]+Dr[k]*(r[k]+.0022)[:,None],30),[(.0011,.011)]*30,10,ref=[0,1,0]),'azul'))
    por('thoracolumbar-brace','',*g)
    # ---------- tala de punho ----------
    el=b('ulna')[((b('ulna')-cw)@eixo_r)>np.quantile((b('ulna')-cw)@eixo_r,.9)].mean(0);mc=b('third-metacarpal-bone');mp=mc[np.linalg.norm(mc-cw,axis=1)>np.quantile(np.linalg.norm(mc-cw,axis=1),.9)].mean(0);fo=cw+(el-cw)*.62;fo+= (R[np.abs((R-fo)@eixo_r)<.015].mean(0)-fo)*.5
    pm_=Pele(Z,[k for k in pt if any(x in k for x in('forearm','wrist','palm','dorsum-of-hand','foveola'))]);eixo=suave([mp+(cw-mp)*.12,(mp+cw)/2,cw,(cw+fo)/2,fo],34);th=np.linspace(-2.25,2.25,60);ta=radial(pm_,eixo,th,.0012,.0030,n,1.3,maxr=.085,prim=False);g=[(ta[:2],'azul')]
    for f in(.12,.5,.9): i=int(f*33);r=ta[2][i];O,Dr=ta[3][i],ta[4][i];z_=Dr[30];x_=u(Dr[45]-z_*(Dr[45]@z_));a_=np.linspace(2.25,2*np.pi-2.25,14);Rr=pm_.raio(np.tile(O[0],(14,1)),np.cos(a_)[:,None]*z_+np.sin(a_)[:,None]*x_);Rr=np.where(np.isnan(Rr)|(Rr>.085),np.nanmedian(r),Rr);Rr=np.maximum(gaussian_filter(Rr,1.5),Rr)+.0022;Rr[0]=r[-1];Rr[-1]=r[0];g.append((tubo(suave(O[0]+(np.cos(a_)[:,None]*z_+np.sin(a_)[:,None]*x_)*Rr[:,None],26),[(.0008,.011)]*26,8,ref=eixo_r),'preto'))
    por('wrist-splint','P',*g)
    # ---------- joelheira ----------
    pj=Pele(Z,[k for k in pt if any(x in k for x in('thigh','leg','knee','popliteal','femoral-triangle'))]);kn=(cz+c('tibia')*0+np.array([cz[0],y0,cz[2]]))/2;kn=np.array([cz[0],y0,cz[2]]);tx=(Tb[Tb[:,1]<ty-.15].mean(0));sup_=lambda y:pa+ex*((y-pa[1])/ex[1]);inf_=lambda y:kn+(tx-kn)*((kn[1]-y)/(kn[1]-tx[1]));g=[];lad={}
    for nm,fn,a0,a1 in(('c',sup_,y0+.17,y0+.065),('p',inf_,y0-.065,y0-.165)):
        e=np.array([fn(y) for y in np.linspace(a0,a1,16)]);r=radial(pj,e,np.linspace(0,2*np.pi,61),.0012,.0042,[0,0,1],1.2,maxr=.14);g.append((r[:2],'preto'));lad[nm]=[[r[3][i,j]+r[4][i,j]*(r[2][i,j]+.0025) for i in(3,8,13)] for j in(15,45)]
    for j in(0,1):
        A,B=lad['c'][j],lad['p'][j];sx=np.sign((A[1]-sup_(A[1][1]))[0]);o_=np.array([[kn[0],kn[1]+.004,kn[2]]]);rr=pj.raio(o_,np.array([[sx,0,0.]]))[0];H0=np.array([kn[0]+sx*(rr+.0055),kn[1]+.004,kn[2]]);K=suave([*A,H0,*B],40);g+=[(tubo(K,[(.0022,.0085)]*40,12,ref=[0,0,1]),'metal'),(rev([(.0165,-.0035),(.0175,-.002),(.0175,.003),(.0150,.0045)],H0,[sx,0,0],30),'titanio')]
    por('hinged-knee-brace','P',*g)
    # ---------- prótese de perna (abaixo do joelho) ----------
    Lt=ty-Tb[:,1].min();yam=ty-.46*Lt;e0=inf_(yam);ej=u(inf_(yam)-inf_(yam-.05));e=np.array([inf_(y) for y in np.linspace(yam-.004,ty-.035,20)]);r=radial(pj,e,np.linspace(0,2*np.pi,61),.0015,.0042,[0,0,1],1.5,maxr=.12,topo=lambda t,v:np.cos(t)*.018*v);rb=r[2][0].mean();g=[(r[:2],'azul')]
    an=np.linspace(0,np.pi/2,10);rd=np.array([r[2][0]*np.cos(a) for a in an]);Pc=np.concatenate([r[3][0]+r[4][0]*x[:,None]-ej*.030*np.sin(a) for x,a in zip(rd,an)]);m_=60;Tc=[[i*m_+j,(i+1)*m_+j,i*m_+(j+1)%m_] for i in range(9) for j in range(m_)]+[[i*m_+(j+1)%m_,(i+1)*m_+j,(i+1)*m_+(j+1)%m_] for i in range(9) for j in range(m_)];g.append(((Pc,np.array(Tc)),'azul'))
    fp=[k for k in pt if any(x in k for x in('foot','sole','heel','hallucial','malleol','ankle','metatarsal-region'))];fg=tm.Trimesh(*junta(*[(b(k),Z[k]['T']) for k in fp]),process=True);fg.merge_vertices(digits_vertex=5);yt=.078;ft=fg.slice_plane([0,yt,0],[0,-1,0]);ft=tampar(ft,np.array([0,yt,0]),Y);tc=np.array(ft.vertices)[-1];g.append(((np.array(ft.vertices),np.array(ft.faces)),'borracha'))
    b0=e[0]-ej*.030;g+=[(rev([(.019,0),(.021,-.004),(.021,-.012),(.0165,-.016)],b0,ej,26),'titanio'),(tubo(suave([b0-ej*.012,(b0+tc)/2,tc+Y*.004],12),.0145,24),'metal'),(rev([(.022,0),(.022,.010),(.0165,.016)],tc,Y,26),'titanio')];por('transtibial-prosthesis','P',*g);info['amp']=float(yam)
    # ---------- odontologia ----------
    dn=lambda a:[f'{a}-medial-incisor',f'{a}-lateral-incisor',f'{a}-canine',f'{a}-first-premolar',f'{a}-second-premolar',f'{a}-first-molar-tooth',f'{a}-second-molar-tooth'];
    for arc,sg_ in(('upper',-1),('lower',1)):
        ks=dn(arc);z2=c(ks[-1])[2];g=[];pw=[]
        for q_,k in enumerate(ks):
            P=b(k);yo_=P[:,1].max() if sg_>0 else P[:,1].min();yc_=yo_-sg_*(.0046 if q_<3 else .0040);cr=P[np.abs(P[:,1]-yc_)<.002];cr=cr if len(cr)>3 else P;cm=(cr.min(0)+cr.max(0))/2;cm[1]=yc_;out=u([cm[0]*(1.0 if q_>2 else .55),0,max(.0008,(cm[2]-z2)*(1 if q_<3 else .28))]) if q_<5 else u([-1,0,.12]);hit=tri(Z[k]).ray.intersects_location([cm+out*.03],[-out])[0];p=hit[np.argmax(hit@out)] if len(hit) else cm+out*.004;tg=u(np.cross(Y,out));w=.0034 if q_<5 else .0052
            g+=[(caixa(p+out*.0006,tg,Y,out,(w,.0036,.0014),.0003),'metal')]+[(caixa(p+out*.0018+tg*sx*w*.28+Y*sy*.0012,tg,Y,out,(w*.34,.0011,.0014),.0002),'metal') for sx in(-1,1) for sy in(-1,1)];pw.append(p+out*.0017)
        p0=pw[0].copy();p0[0]=0;p0[2]+=.0006;W=suave([p0]+pw,70);W[0,0]=0;por(f'{arc}-brackets','P',*g);por(f'{arc}-archwire','P',(tubo(W,.00042,10),'fio'))
    k='lower-first-molar-tooth';P=b(k);ym=P[:,1].max();cr=P[P[:,1]>ym-.005];cm=(cr.min(0)+cr.max(0))/2;yg=ym-.0075;por('implant-crown','P',(fatia(Z[k],[0,yg+.0012,0],Y),'ceramica'));pg_=np.array([cm[0],yg,cm[2]]);por('implant-abutment','P',(rev([(.0021,-.0010),(.0026,.0005),(.0026,.0014),(.0018,.0052),(.0014,.0055)],pg_,Y,24),'titanio'))
    f_=[(.0022,0),(.0022,-.001)];h=-.001
    while h>-.0095: r_=.0021*(1-.28*(-h/.0105));f_+=[(r_*.82,h-.0002),(r_*.82,h-.0004),(r_,h-.0007)];h-=.0008
    por('dental-implant','P',(rev((f_+[(.0011,-.0104),(.0003,-.0108)])[::-1],pg_-Y*.0008,Y,24),'titanio'))
    k='upper-medial-incisor';P=b(k);yt_,yi=P[:,1].max(),P[:,1].min();sl=[(lambda q:(q.min(0)+q.max(0))/2)(P[np.abs(P[:,1]-y)<.0022]) if (np.abs(P[:,1]-y)<.0022).sum()>3 else P.mean(0) for y in np.linspace(yt_-.0015,yi+.0035,6)];C=suave(sl,24,s=1e-7);por('root-canal-filling','P',(tubo(C[:17],np.linspace(.0003,.00085,17),12),'guta'),(tubo(C[16:],np.linspace(.0009,.0014,8),12),'ceramica'))
    return Z,S,info
if __name__=='__main__':
    for fem in(False,True):
        Z,S,info=fazer(fem);print('feminino' if fem else 'masculino',info,len(S),'peças',{k:(len(v[2]),[round(float(x),3) for x in v[1].mean(0)]) for k,v in S.items()})
        M=[];off=0;f=open(Zd+('tratosF.bin' if fem else 'tratosM.bin'),'wb')
        for k,(l,P,T,mat,cores) in S.items():
            sm=tm.Trimesh(P,T,process=False,face_attributes={'m':mat});sm=tm.graph.smooth_shade(sm,angle=np.radians(38)) if len(T)<30000 else sm
            if len(sm.faces)==len(T): # separa os vértices nas quinas, para o metal não parecer mole
                o_=np.lexsort(np.round(np.array(sm.triangles_center),7).T);q_=np.lexsort(np.round(tm.Trimesh(P,T,process=False).triangles_center,7).T);m2=np.empty(len(T),int);m2[o_]=mat[q_];P,T,mat=np.array(sm.vertices),np.array(sm.faces),m2
            assert np.isfinite(P).all(),k;M.append(dict(no=k,sid=k,en=k,sis='tratamento',cam=8,grp='tratos',lado=l,cores=cores,nv=len(P),nt=len(T),off=off))
            for a,d in((P,'<f4'),(T,'<u4'),(mat,'<u4')): s=np.ascontiguousarray(a).astype(d).tobytes();f.write(s);off+=len(s)
        json.dump(M,open(Zd+('tratosF.json' if fem else 'tratosM.json'),'w'));json.dump(info,open(Zd+('infoF.json' if fem else 'infoM.json'),'w'))
