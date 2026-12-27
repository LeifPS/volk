// Kachelbares Gebirge mit simulierter Wassererosion (Tropfen). Ausgabe: 16-Bit-Höhen als Rohdaten. gcc -O3 -march=native -ffast-math erosion.c -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <stdint.h>
#define N 1024
#define M (N-1)
static float h[N*N], b[N*N];
static uint32_t s=12345; static inline float rf(){ s^=s<<13; s^=s>>17; s^=s<<5; return (s>>8)/16777216.f; }
static float hsh(int x,int y,int k){ uint32_t a=x*374761393u+y*668265263u+k*2246822519u; a=(a^(a>>13))*1274126177u; return ((a^(a>>16))>>8)/16777216.f; }
static float vn(float x,float y,int p,int k){ int xi=floorf(x),yi=floorf(y); float fx=x-xi,fy=y-yi; fx=fx*fx*fx*(fx*(fx*6-15)+10); fy=fy*fy*fy*(fy*(fy*6-15)+10);
 int x0=((xi%p)+p)%p,x1=(x0+1)%p,y0=((yi%p)+p)%p,y1=(y0+1)%p; float a=hsh(x0,y0,k),c=hsh(x1,y0,k),d=hsh(x0,y1,k),e=hsh(x1,y1,k); return (a+(c-a)*fx)*(1-fy)+(d+(e-d)*fx)*fy; }
int main(){
  // Grundform: Gipfel als verzerrte Pyramiden mit Graten, dazu feines Rauschen
  enum{P=120}; float px[P],py[P],ph[P],pr[P],pw[P]; int np=0;
  for(int v=0;v<40000&&np<P;v++){ float x=rf(),y=rf(); int ok=1; for(int k=0;k<np;k++){ float dx=fabsf(x-px[k]),dy=fabsf(y-py[k]); if(dx>.5f)dx=1-dx; if(dy>.5f)dy=1-dy; if(dx*dx+dy*dy<.078f*.078f){ok=0;break;} }
    if(ok){ px[np]=x;py[np]=y;ph[np]=.55f+.45f*rf();pr[np]=.105f+.05f*rf();pw[np]=rf()*6.28f;np++; } }
  for(int y=0;y<N;y++)for(int x=0;x<N;x++){ float u=x/(float)N,v=y/(float)N;
    float wx=0,wy=0,a=.034f; int q=9; for(int o=0;o<5;o++){ wx+=(vn(u*q,v*q,q,90+o)-.5f)*a; wy+=(vn(u*q,v*q,q,70+o)-.5f)*a; a*=.55f; q*=2; }
    float best=0,zw=0; for(int k=0;k<np;k++){ float dx=u+wx-px[k],dy=v+wy-py[k]; dx-=roundf(dx); dy-=roundf(dy); float d=sqrtf(dx*dx+dy*dy); if(d>pr[k]*1.3f)continue;
      float w=atan2f(dy,dx)+pw[k]; float kante=1-.16f*fabsf(sinf(w*1.5f))-.07f*fabsf(sinf(w*3.5f+1)); float c=1-d/(pr[k]*(1.12f*kante+.1f)); if(c<0)c=0; c=ph[k]*(c*.62f+c*c*.38f); if(c>best){zw=best;best=c;}else if(c>zw)zw=c; }
    float f=0,am=.5f; int fr=18; for(int o=0;o<5;o++){ f+=am*(1-fabsf(2*vn(u*fr,v*fr,fr,o)-1)); am*=.5f; fr*=2; }
    h[y*N+x]=(best+zw*.22f)*150+f*(9+best*26); }
  // Tropfen
  const int T=420000; const float inert=.06f, kap=5.f, dep=.28f, ero=.32f, verd=.018f, grav=4, minS=.01f; const int rad=3;
  float bw[49]; int bx[49],by[49],bn=0; float bs=0; for(int j=-rad;j<=rad;j++)for(int i=-rad;i<=rad;i++){ float d=sqrtf(i*i+j*j); if(d<rad){ bw[bn]=rad-d; bs+=bw[bn]; bx[bn]=i; by[bn]=j; bn++; } } for(int i=0;i<bn;i++)bw[i]/=bs;
  for(int t=0;t<T;t++){ float x=rf()*N,y=rf()*N,dx=0,dy=0,v=1,w=1,sed=0;
    for(int k=0;k<64;k++){ int xi=(int)x&M,yi=(int)y&M; float u=x-floorf(x),q=y-floorf(y); int x1=(xi+1)&M,y1=(yi+1)&M;
      float a=h[yi*N+xi],b1=h[yi*N+x1],c=h[y1*N+xi],d=h[y1*N+x1]; float gx=(b1-a)*(1-q)+(d-c)*q, gy=(c-a)*(1-u)+(d-b1)*u, H=a*(1-u)*(1-q)+b1*u*(1-q)+c*(1-u)*q+d*u*q;
      dx=dx*inert-gx*(1-inert); dy=dy*inert-gy*(1-inert); float l=sqrtf(dx*dx+dy*dy); if(l<1e-6)break; dx/=l;dy/=l; x+=dx;y+=dy; if(x<0)x+=N; if(y<0)y+=N; if(x>=N)x-=N; if(y>=N)y-=N;
      int X=(int)x&M,Y=(int)y&M; float U=x-floorf(x),Q=y-floorf(y); int X1=(X+1)&M,Y1=(Y+1)&M; float H2=h[Y*N+X]*(1-U)*(1-Q)+h[Y*N+X1]*U*(1-Q)+h[Y1*N+X]*(1-U)*Q+h[Y1*N+X1]*U*Q; float dh=H2-H;
      float cap=fmaxf(-dh,minS)*v*w*kap; if(sed>cap||dh>0){ float dd=dh>0?fminf(dh,sed):(sed-cap)*dep; sed-=dd; h[yi*N+xi]+=dd*(1-u)*(1-q); h[yi*N+x1]+=dd*u*(1-q); h[y1*N+xi]+=dd*(1-u)*q; h[y1*N+x1]+=dd*u*q; }
      else { float e=fminf((cap-sed)*ero,-dh); for(int i=0;i<bn;i++)h[((yi+by[i])&M)*N+((xi+bx[i])&M)]-=e*bw[i]; sed+=e; }
      v=sqrtf(fmaxf(0,v*v-dh*grav)); w*=1-verd; } }
  // leichte Hangrutschung
  for(int it=0;it<6;it++){ for(int i=0;i<N*N;i++)b[i]=h[i]; for(int y=0;y<N;y++)for(int x=0;x<N;x++){ float c=b[y*N+x]; int nb[4]={y*N+((x+1)&M),y*N+((x-1)&M),((y+1)&M)*N+x,((y-1)&M)*N+x}; for(int k=0;k<4;k++){ float d=c-b[nb[k]]; if(d>3.0f){ h[y*N+x]-=(d-3.0f)*.12f; h[nb[k]]+=(d-3.0f)*.12f; } } } }
  float lo=1e9,hi=-1e9; for(int i=0;i<N*N;i++){ if(h[i]<lo)lo=h[i]; if(h[i]>hi)hi=h[i]; }
  for(int i=0;i<N*N;i++){ uint16_t o=(uint16_t)((h[i]-lo)/(hi-lo)*65535); fwrite(&o,2,1,stdout); } return 0; }
