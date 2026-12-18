import pickle,ctypes,numpy as np,sys
from carregar import *;import ver2;from PIL import Image
LIB=ctypes.CDLL('./rbf.so');a,w,l,m,S,I,c,n=pickle.load(open('p4.pkl','rb'))
def f(P): p=P.astype('f4').copy();o=np.zeros_like(p);v=lambda q:q.ctypes.data_as(ctypes.c_void_p);LIB.aval(v(p),len(p),v(a),v(w),m,v(o));return o+l[0]+P@l[1:]
if __name__=='__main__':
    Z=corpo();G={'osso':(240,235,215),'musculo':(190,50,45),'orgao':(210,150,130),'nervo':(240,210,60),'arteria':(220,30,30),'veia':(60,110,200)}
    Q={k:(m['P']+f(m['P']),m['T'],G[m['sis']],m) for k,m in Z.items() if m['sis'] in G}
    def v(ss,*r,esp=True,**k):
        L=[]
        for q,T,cr,m in Q.values():
            if m['sis'] in ss:
                L.append((q,T,cr))
                if esp and m['lado']=='P': L.append((q*[-1,1,1],T,cr))
        return ver2.des(L,*r,**k)
    R=(-.5,.5,0,1.7,430)
    Image.fromarray(np.hstack([v(('osso','musculo'),-.25,.25,.05,.95,900),v(('osso','musculo'),-.25,.25,.05,.95,900,sg=-1),v(('osso','musculo'),-.25,.1,1.0,1.7,1300)[:809]])).save('../c3.png')
