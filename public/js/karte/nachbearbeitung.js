// Bildaufbau: Szene (HDR, Kantenglättung) -> Umgebungsverschattung -> Leuchten -> Farbabstimmung und Pergament-Nebel.
import { THREE, GLSL, durchgang, vollbild } from './welt.js';
import { HU } from './hoehe.js';

export const PU = { ...HU, tBild: { value: null }, tTiefe: { value: null }, tAO: { value: null }, tGlanz: { value: null }, tNebel: { value: null }, tPapier: { value: null }, tTusche: { value: null }, tRausch: { value: null }, uPx: { value: new THREE.Vector2() }, uInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uSicht: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uKam: { value: new THREE.Vector3() }, uZeit: { value: 0 }, uBelichtung: { value: 1 }, uRaum: { value: 0 }, uTon: { value: new THREE.Vector3(1, 1, 1) }, uDunst: { value: 0 }, uGrau: { value: 0 }, uRasterP: { value: .5 } };
const TIEFE = 'uniform sampler2D tTiefe; uniform mat4 uProjInv; vec3 ort(vec2 u){ float d=texture(tTiefe,u).r; vec4 v=uProjInv*vec4(vec3(u,d)*2.-1.,1.); return v.xyz/v.w; }\n';
const matAO = durchgang(PU, TIEFE + /* glsl */`uniform mat4 uProj; uniform vec2 uPx;
void main(){ float d=texture(tTiefe,vUv).r; if(d>=1.){ aus=vec4(1.); return; } vec3 P=ort(vUv); vec3 a=ort(vUv+vec2(uPx.x,0.))-P,a2=P-ort(vUv-vec2(uPx.x,0.)),b=ort(vUv+vec2(0.,uPx.y))-P,b2=P-ort(vUv-vec2(0.,uPx.y)); vec3 N=normalize(cross(abs(a.z)<abs(a2.z)?a:a2,abs(b.z)<abs(b2.z)?b:b2));
 float R=.34, rs=R*uProj[1][1]/-P.z*.5; float w0=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))*6.283; float s=0.;
 for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.; float w=w0+float(i)*2.4; vec2 u=vUv+vec2(cos(w)*uProj[0][0]/uProj[1][1],sin(w))*rs*sqrt(f); vec3 v=ort(u)-P; float l=dot(v,v); s+=max(0.,dot(v,N)-.012)/(l+.004)*step(l,R*R*1.6); }
 aus=vec4(clamp(1.-s*.026,0.,1.),0.,0.,1.); }`);
const matAOweich = durchgang({ ...PU, uRi: { value: new THREE.Vector2() } }, `uniform sampler2D tAO,tTiefe; uniform vec2 uRi; float t(vec2 u){ return texture(tTiefe,u).r; } void main(){ float d0=t(vUv),s=0.,W=0.; for(int i=-3;i<=3;i++){ vec2 u=vUv+uRi*float(i); float w=exp(-float(i*i)*.14)*exp(-abs(t(u)-d0)*2400.); s+=w*texture(tAO,u).r; W+=w; } aus=vec4(s/W,0.,0.,1.); }`);
const matHell = durchgang(PU, `uniform sampler2D tBild; uniform vec2 uPx; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*2.*uPx; vec3 q=min(texture(tBild,vUv+o).rgb,vec3(12.)); float l=max(q.r,max(q.g,q.b)); c+=q*smoothstep(1.05,2.2,l); } aus=vec4(c*.25,1.); }`);
const matRunter = durchgang({ tQ: { value: null }, uH: { value: new THREE.Vector2() } }, `uniform sampler2D tQ; uniform vec2 uH; void main(){ vec3 c=texture(tQ,vUv).rgb*4.; c+=texture(tQ,vUv+uH).rgb+texture(tQ,vUv-uH).rgb+texture(tQ,vUv+uH*vec2(1,-1)).rgb+texture(tQ,vUv+uH*vec2(-1,1)).rgb; aus=vec4(c/8.,1.); }`);
const matHoch = durchgang({ tQ: { value: null }, tR: { value: null }, uH: { value: new THREE.Vector2() } }, `uniform sampler2D tQ,tR; uniform vec2 uH; void main(){ vec3 c=vec3(0.); c+=texture(tQ,vUv+uH*vec2(1,1)).rgb+texture(tQ,vUv+uH*vec2(-1,1)).rgb+texture(tQ,vUv+uH*vec2(1,-1)).rgb+texture(tQ,vUv+uH*vec2(-1,-1)).rgb; c+=2.*(texture(tQ,vUv+uH*vec2(1.6,0)).rgb+texture(tQ,vUv-uH*vec2(1.6,0)).rgb+texture(tQ,vUv+uH*vec2(0,1.6)).rgb+texture(tQ,vUv-uH*vec2(0,1.6)).rgb); aus=vec4(c/12.*.9+texture(tR,vUv).rgb,1.); }`);
const matEnde = durchgang(PU, GLSL + TIEFE + /* glsl */`
uniform sampler2D tBild,tAO,tGlanz,tNebel,tPapier,tTusche,tRausch; uniform vec2 uPx,uGroesse; uniform mat4 uInv; uniform vec3 uKam,uTon; uniform float uZeit,uBelichtung,uRaum,uDunst,uGrau,uRasterP;
vec3 film(vec3 x){ x*=.62; return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(1./2.2)); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
float li(vec2 u){ return -ort(u).z; }
/** Zeichnungen auf dem leeren Pergament: je großem Kartenkästchen höchstens ein Bild, leicht verdreht und gespiegelt */
float tusche(vec2 p){ vec2 z=p/15., k=floor(z); float a=hz(k+3.1), b=hz(k+7.7), c=hz(k+19.3), w=hz(k+31.9); if(c<.22)return 0.; float nr=floor(w*7.99); if(nr<.5&&hz(k+53.)>.45)nr=6.; float gr=nr<.5?6.4:4.6+1.6*a; vec2 q=(fract(z)-.5)*15.-(vec2(a,b)-.5)*(15.-gr-1.); float dw=(c-.6)*.22; q=mat2(cos(dw),-sin(dw),sin(dw),cos(dw))*q/gr; if(nr>.5&&b>.5)q.x=-q.x; q+=.5;
  if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))return 0.; vec2 u=(q+vec2(mod(nr,4.),floor(nr/4.)))/vec2(4.,2.); vec2 s=vec2(.25,.5)/gr; return textureGrad(tTusche,u,dFdx(p)*s,dFdy(p)*s).r*(.55+.45*smoothstep(.2,.6,texture(tRausch,p*.23).x)); }
void main(){
  float d=texture(tTiefe,vUv).r; vec4 v=uInv*vec4(vec3(vUv,d)*2.-1.,1.); vec3 P=v.xyz/v.w; vec4 vf=uInv*vec4(vUv*2.-1.,1.,1.); vec3 S=normalize(vf.xyz/vf.w-uKam); vec2 E=uKam.xz+S.xz*(-uKam.y/min(S.y,-.02));
  vec2 M=d<1.?P.xz:E; vec2 nb=vec2(0.); vec2 u=M/uGroesse; if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.))))nb=texture(tNebel,u).rg;
  vec3 c=texture(tBild,vUv).rgb; float ao=texture(tAO,vUv).r; if(uRaum<.5&&d<1.)ao=mix(ao,1.,smoothstep(-.01,-.06,P.y)); c*=mix(vec3(.30,.27,.33),vec3(1.),ao); c+=texture(tGlanz,vUv).rgb*.34;
  if(uRaum<.5&&d<1.){ float wo=texture(tRausch,P.xz*.0085+vec2(uZeit*.0011,uZeit*.0006)).x*.65+texture(tRausch,P.xz*.021+vec2(uZeit*.0016,-uZeit*.0005)).y*.35; c*=1.-.20*smoothstep(.50,.66,wo); } // Wolkenschatten ziehen übers Land
  c=mix(c,vec3(.78,.84,.9)*uTon,uDunst*(d<1.?smoothstep(12.,70.,length(P-uKam))*.5+.12:.3));
  vec3 bild=film(c*uBelichtung*uTon); float l=lum(bild); bild=mix(vec3(l),bild,.90); bild=mix(bild,bild*bild*(3.-2.*bild),.22);
  if(uRaum<.5){
    vec3 pap=texture(tPapier,E*.075).rgb*.86+texture(tPapier,E.yx*.021).rgb*.18; vec3 tinte=vec3(.20,.125,.07);
    // erkundet, aber gerade nicht in Sicht: wie eine alte Zeichnung (Tusche auf Papier)
    float z=li(vUv), kn=0.; if(d<1.){ float a=li(vUv+vec2(uPx.x,0.)*1.3),b=li(vUv-vec2(uPx.x,0.)*1.3),e=li(vUv+vec2(0.,uPx.y)*1.3),f=li(vUv-vec2(0.,uPx.y)*1.3); kn=smoothstep(.006,.05,abs(a+b+e+f-4.*z)/(z*.05+.35)); }
    float hell=pow(l,.8); vec3 alt=mix(tinte,pap*1.06,clamp(hell*1.32+.10,0.,1.)); alt=mix(alt,bild*vec3(1.,.93,.8),.30); alt=mix(alt,tinte,kn*.55);
    if(d<1.){ float w=smoothstep(-.004,-.05,P.y); if(w>0.){ vec3 see=pap*mix(vec3(.70,.87,1.02),vec3(.52,.70,.90),smoothstep(-.18,-1.,P.y)); // altes Meer: blaugraues Papier mit kleinen Federwellen
      vec2 q=E*vec2(1.15,2.3); float zl=floor(q.y); q.x+=mod(zl,2.)*.5+hz(vec2(zl,3.))*.3; vec2 kk=vec2(floor(q.x),zl); q=fract(q)-.5; float y=q.y+.10*cos(q.x*9.); float fw=fwidth(E.x)*1.6; float we=(1.-smoothstep(.02+fw*.4,.05+fw*1.4,abs(y)))*smoothstep(.36,.24,abs(q.x))*step(.42,hz(kk))*(1.-smoothstep(.03,.09,fw));
      see=mix(see,tinte,we*.34); alt=mix(alt,see,w*.86); } }
    vec3 aus_=mix(alt,bild,nb.g);
    // unerforscht: leeres Pergament, am Rand feine Tuschelinien wie um eine Küste
    float n=nb.r; float r=texture(tRausch,E*.06).x; vec3 leer=pap*.80*(.94+.12*texture(tRausch,E*.011).y);
    vec2 g=E-hexMitte(hexVon(E)); leer=mix(leer,tinte,(1.-smoothstep(.004,.022,hexRand(g)))*.055*uRasterP*2.);
    { vec2 gg=abs(fract(E/30.)-.5)*30., fw=fwidth(E)*1.2+.012; float netz=max(1.-smoothstep(fw.x*.5,fw.x*1.5,abs(gg.x-15.)),1.-smoothstep(fw.y*.5,fw.y*1.5,abs(gg.y-15.))); leer=mix(leer,tinte,netz*.16); } leer=mix(leer,tinte,tusche(E)*.60*(1.-smoothstep(.004,.05,n)));
    float ring=0.; float q=n+(r-.5)*.03; for(int i=1;i<=3;i++){ float s=float(i)*.085; ring+=smoothstep(.012,.0,abs(q-s))*(.55-.1*float(4-i)); } leer=mix(leer,tinte,clamp(ring,0.,1.)*.5*smoothstep(.01,.05,n));
    float saum=smoothstep(.30,.62,n+(texture(tRausch,E*.31).x-.5)*.16); leer*=1.-.34*smoothstep(.0,.42,n)*(1.-saum);
    bild=mix(leer,aus_,saum);
  } else { // Weltraum: Unerforschtes liegt im Dunkeln, was gerade nicht beobachtet wird, ist blasser
    bool ausserhalb=(d<1.&&P.y<-2.6)||any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))); float saum=ausserhalb?1.:smoothstep(.28,.62,nb.r+(texture(tRausch,E*.12).x-.5)*.2); if(ausserhalb)nb.g=1.; vec3 fern=vec3(l)*vec3(.62,.72,.90)*.82; vec3 dunkel=bild*vec3(.20,.24,.34)+vec3(.004,.008,.018); bild=mix(dunkel,mix(mix(bild,fern,.55),bild,nb.g),d<1.?saum:max(saum,.75)); }
  bild=mix(bild,vec3(lum(bild)),uGrau);
  vec2 w=vUv-.5; bild*=1.-dot(w,w)*.42; bild+=(hz(gl_FragCoord.xy+fract(uZeit)*61.)-.5)/255.;
  aus=vec4(pow(max(bild,vec3(0.)),vec3(1.)),1.); }`);

export class Bildaufbau {
  constructor(gl) { this.gl = gl; this.voll = true; new THREE.TextureLoader().load(new URL('../../daten3d/boden/papier.webp', import.meta.url).href, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; PU.tPapier.value = t; }); new THREE.TextureLoader().load(new URL('../../daten3d/boden/tusche.webp', import.meta.url).href, (t) => { t.anisotropy = 8; t.flipY = false; PU.tTusche.value = t; }); }
  groesse(b, h, proben = 4) {
    for (const t of this.alle || []) t.dispose();
    const f = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, Z = (x, y, o) => new THREE.WebGLRenderTarget(Math.max(1, x), Math.max(1, y), { ...f, ...o });
    this.szene = Z(b, h, { depthBuffer: true, samples: proben }); this.szene.depthTexture = new THREE.DepthTexture(b, h, THREE.UnsignedIntType);
    const hb = b >> 1, hh = h >> 1; this.ao = Z(hb, hh, { type: THREE.UnsignedByteType }); this.ao2 = Z(hb, hh, { type: THREE.UnsignedByteType });
    this.gl_ = []; this.ho = []; for (let k = 0, x = hb, y = hh; k < 5; k++, x >>= 1, y >>= 1) { this.gl_.push(Z(x, y)); if (k < 4) this.ho.push(Z(x, y)); }
    this.alle = [this.szene, this.ao, this.ao2, ...this.gl_, ...this.ho]; PU.uPx.value.set(1 / b, 1 / h); this.b = b; this.h = h;
  }
  zeichnen(szene, kam, ziel = null) {
    const gl = this.gl; gl.setRenderTarget(this.szene); gl.render(szene, kam);
    PU.tBild.value = this.szene.texture; PU.tTiefe.value = this.szene.depthTexture; PU.uProj.value.copy(kam.projectionMatrix); PU.uProjInv.value.copy(kam.projectionMatrixInverse); PU.uInv.value.multiplyMatrices(kam.matrixWorld, kam.projectionMatrixInverse); PU.uKam.value.copy(kam.position);
    vollbild(gl, matAO, this.ao); const r = matAOweich.uniforms.uRi.value;
    PU.tAO.value = this.ao.texture; r.set(2 / this.b, 0); vollbild(gl, matAOweich, this.ao2); PU.tAO.value = this.ao2.texture; r.set(0, 2 / this.h); vollbild(gl, matAOweich, this.ao); PU.tAO.value = this.ao.texture;
    vollbild(gl, matHell, this.gl_[0]);
    for (let k = 1; k < 5; k++) { matRunter.uniforms.tQ.value = this.gl_[k - 1].texture; matRunter.uniforms.uH.value.set(1 / this.gl_[k - 1].width, 1 / this.gl_[k - 1].height); vollbild(gl, matRunter, this.gl_[k]); }
    let q = this.gl_[4]; for (let k = 3; k >= 0; k--) { matHoch.uniforms.tQ.value = q.texture; matHoch.uniforms.tR.value = this.gl_[k].texture; matHoch.uniforms.uH.value.set(1 / q.width, 1 / q.height); vollbild(gl, matHoch, this.ho[k]); q = this.ho[k]; }
    PU.tGlanz.value = q.texture; vollbild(gl, matEnde, ziel);
  }
}
