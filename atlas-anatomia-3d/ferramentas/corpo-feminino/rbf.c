#include <math.h>
#include <pthread.h>
typedef struct{const float*p,*a,*w;float*o;int n0,n1,m;}J;
static void*run(void*v){J*j=v;for(int i=j->n0;i<j->n1;i++){float x=j->p[3*i],y=j->p[3*i+1],z=j->p[3*i+2];float s0=0,s1=0,s2=0;const float*a=j->a,*w=j->w;int m=j->m;for(int k=0;k<m;k++){float dx=x-a[k],dy=y-a[m+k],dz=z-a[2*m+k];float r=sqrtf(dx*dx+dy*dy+dz*dz);s0+=r*w[k];s1+=r*w[m+k];s2+=r*w[2*m+k];}j->o[3*i]=s0;j->o[3*i+1]=s1;j->o[3*i+2]=s2;}return 0;}
void aval(const float*p,int n,const float*a,const float*w,int m,float*o){pthread_t t[2];J j[2];for(int i=0;i<2;i++){j[i]=(J){p,a,w,o,(long)n*i/2,(long)n*(i+1)/2,m};pthread_create(t+i,0,run,j+i);}for(int i=0;i<2;i++)pthread_join(t[i],0);}
void giro(const float*p,int n,const float*t,int m,float*o){for(int i=0;i<n;i++){float x=p[3*i],y=p[3*i+1],z=p[3*i+2];float s=0;
#pragma GCC ivdep
for(int k=0;k<m;k++){float ax=t[k]-x,ay=t[m+k]-y,az=t[2*m+k]-z,bx=t[3*m+k]-x,by=t[4*m+k]-y,bz=t[5*m+k]-z,cx=t[6*m+k]-x,cy=t[7*m+k]-y,cz=t[8*m+k]-z;float la=sqrtf(ax*ax+ay*ay+az*az),lb=sqrtf(bx*bx+by*by+bz*bz),lc=sqrtf(cx*cx+cy*cy+cz*cz);float d=ax*(by*cz-bz*cy)-ay*(bx*cz-bz*cx)+az*(bx*cy-by*cx),e=la*lb*lc+(ax*bx+ay*by+az*bz)*lc+(bx*cx+by*cy+bz*cz)*la+(ax*cx+ay*cy+az*cz)*lb;s+=atan2f(d,e);}o[i]=s/6.2831853f;}}
