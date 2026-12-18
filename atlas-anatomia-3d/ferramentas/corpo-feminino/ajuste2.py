exec(open('ajuste.py').read().split("# ---------- cabeça")[0])
# ---------- cabeça ----------
R=['frontal-region','nasal-region','mental-region','buccal-region','zygomatic-region','parotideomasseteric-region','orbital-region','oral-region','submental-triangle','mastoid-region','temporal-region','infra-orbital-region']
rosto=np.concatenate([sup(Z[k],500) for k in R]);rosto=rosto[rosto[:,1]>1.49];rosto=np.r_[rosto,rosto*[-1,1,1]]
cab=pele[pele[:,1]>1.42];cab=np.r_[cab,cab*[-1,1,1]];kc=KD(cab)
gz=[k for k in Z if Z[k]['sis']=='encefalo' and ('gyrus' in k or 'pole' in k) and Z[k]['P'][:,1].min()>1.5];gh=[k for k in H if H[k]['system']=='nervous' and ('gyrus' in H[k]['name'] or 'pole' in H[k]['name'])]
zz=np.concatenate([sup(Z[k],150) for k in gz]);zz=np.r_[zz,zz*[-1,1,1]];hh=np.concatenate([np.r_[sup(H[k],100,N),sup(H[k],100,E)] for k in gh]);print('encéfalo',cx(zz),cx(hh))
Mb,e=icp(zz,hh,reg=0);print('encéfalo erro',round(e*1000,2),np.round(np.diag(Mb[:3]),2))
olho=[k for k in H if H[k]['name']=='Left sclera'][0];oz=Z['sclera']['P'].mean(0);oh=E(H[olho]).mean(0);print('olho pelo encéfalo',ap(Mb,oz[None])-oh)
# afim da cabeça: rosto na pele, encéfalo no encéfalo e olho no olho
M=Mb.copy();kh=KD(hh)
for i in range(60):
    q=ap(M,rosto);d,j=kc.query(q);ok=d<=np.quantile(d,.9);qb=ap(M,zz);db,jb=kh.query(qb);a=[rosto[ok],zz[::4],np.repeat([oz,oz*[-1,1,1]],150,0)];b=[cab[j[ok]],hh[jb[::4]],np.repeat([oh,oh*[-1,1,1]],150,0)];M=afim(np.concatenate(a),np.concatenate(b))
Mc=M;print('rosto erro mm',round(np.median(kc.query(ap(Mc,rosto))[0])*1000,2),'encéfalo',round(np.median(kh.query(ap(Mc,zz))[0])*1000,2),'olho mm',np.round((ap(Mc,oz[None])-oh)*1000,1),np.round(Mc,3).tolist())
cr=[k for k in Z if Z[k]['sis']=='osso' and Z[k]['P'][:,1].min()>1.49 and k not in('hyoid-bone',) and not k.startswith(('atlas','axis','vert'))];print(len(cr))
for k in cr: par(k,Z[k]['P'],Mc,8 if len(Z[k]['P'])<3000 else 40)
s=rosto[::6];q=ap(Mc,s);d,j=kc.query(q);ok=d<.012;src.append(s[ok]);dst.append(cab[j[ok]])    # rosto colado na pele
for k in('mandible','frontal-bone','occipital-bone'): q=ap(Mc,Z[k]['P']);print(k,cx(q),'pele mm',round(kc.query(q)[0].min()*1000,1))
# ---------- pé ----------
fz=[k for k in Z if Z[k]['sis']=='pele' and ('foot' in k or k in('sole','heel-region','hallucial-eminence','lateral-malleolus','medial-malleolus','metatarsal-region','anterior-region-of-ankle')) and 'nail' not in k];pe=np.concatenate([sup(Z[k],900) for k in fz]);pe=pe[pe[:,1]<.1]
ph=pele[(pele[:,1]<.085)&(pele[:,0]<0)];print('pé',cx(pe),cx(ph));Mp,e=icp(pe,ph,corte=.95);print('pé erro',round(e*1000,2),np.round(Mp,3).tolist())
kf=KD(ph);s=pe[::12];q=ap(Mp,s);d,j=kf.query(q);ok=d<.01;src.append(s[ok]);dst.append(ph[j[ok]])
of=[k for k in Z if Z[k]['sis']=='osso' and Z[k]['P'][:,1].max()<.1];print(len(of))
for k in of: par(k,Z[k]['P'],Mp,14)
q=ap(Mp,Z['talus']['P']);t=ap(icp(sup(Z['tibia']),h('tibia_L'))[0],Z['tibia']['P']);print('tálus topo',q[:,1].max(),'tíbia base',t[:,1].min(),np.r_[q.mean(0),t[t[:,1]<.1].mean(0)])
pickle.dump((src,dst,info,Mt,Mc,Mp,pele),open('p2.pkl','wb'))
