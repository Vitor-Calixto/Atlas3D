import numpy as np
rng=np.random.default_rng(2)
def sup(m,n=6000,f=None):                             # pontos espalhados pela superfície, por área
    P=f(m) if f else m['P'];T=m.get('T',m.get('I'));A=P[T];a=np.linalg.norm(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]),axis=1);t=rng.choice(len(T),n,p=a/a.sum());u=rng.random((n,2));u[u.sum(1)>1]=1-u[u.sum(1)>1];return A[t,0]+(A[t,1]-A[t,0])*u[:,:1]+(A[t,2]-A[t,0])*u[:,1:]
