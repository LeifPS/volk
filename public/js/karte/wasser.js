// Meer, Seen und Flüsse: eine Wasserfläche auf y = 0. Farbe nach Tiefe, Wellen, Sonnenglitzern und Brandung am Ufer.
import { THREE, GLSL } from './welt.js';
import { GU } from './gelaende.js';
import { XU, MARKEN_GLSL } from './marken.js';

export const WU = { ...GU, ...XU, uSonne: { value: new THREE.Vector3(0, 1, 0) }, uSonnenfarbe: { value: new THREE.Color(1, 1, 1) }, uHimmel: { value: new THREE.Color(.5, .7, .9) }, uLicht: { value: 1 }, uRegen: { value: 0 } };
export class Wasser {
  constructor(szene) {
    const m = new THREE.ShaderMaterial({ uniforms: WU, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vWelt; varying float vTief; void main(){ vWelt=(modelMatrix*vec4(position,1.)).xyz; vec4 mv=viewMatrix*vec4(vWelt,1.); vTief=-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: GLSL + MARKEN_GLSL + /* glsl */`
uniform sampler2D tHoehe, tMulde, tBelag, tRausch, tStoff, tNeigung; uniform vec2 uGroesse; uniform float uZeit, uRaster, uLicht, uNah, uRegen; uniform vec3 uSonne, uSonnenfarbe, uHimmel; varying vec3 vWelt; varying float vTief;
vec2 welle(vec2 p,float t){ vec2 a=texture(tRausch,p*.085+vec2(t*.011,t*.007)).xy+texture(tRausch,p*.13+vec2(-t*.009,t*.013)).zw-1.; vec2 b=texture(tRausch,p*.42+vec2(t*.03,-t*.021)).yz+texture(tRausch,p*.61-vec2(t*.024,t*.03)).xw-1.; return a*.55+b*.45*uNah; }
void main(){ vec2 p=vWelt.xz, uv=p/uGroesse; bool in_=all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)));
  float h=in_?texture(tHoehe,uv).r:-1.; if(h>.004)discard; float d=max(0.,-h); float ufer=in_?texture(tMulde,uv).b:0.; float fl=in_?smoothstep(.1,.5,texture(tBelag,uv).r)*step(.35,ufer):0.;
  float kalt=1.-smoothstep(.04,.22,in_?1.-abs(p.y/uGroesse.y*2.-1.):0.);
  vec2 w=welle(p,uZeit); vec3 n=normalize(vec3(w.x*.46,1.,w.y*.46)); vec3 V=normalize(cameraPosition-vWelt);
  float moor=1., sumpf=0.; if(in_&&d<.16&&ufer>.15){ ivec2 h0=hexVon(p); float W=0.; for(int k=0;k<7;k++){ ivec2 hh=clamp(hexNachbar(h0,k),ivec2(0),ivec2(uFelder)-1); vec2 q=p-hexMitte(hh); float g=exp(-4.5*dot(q,q)); W+=g; sumpf+=g*step(abs(texelFetch(tStoff,hh,0).r*255.-7.),.5); } sumpf=smoothstep(.12,.55,sumpf/W); moor=1.-sumpf; }
  if(in_)moor*=smoothstep(.05,.20,length(texture(tNeigung,uv).xy)); // in ganz flachem Wasser (Sumpf, Watt) keine Brandung
  float gross=texture(tRausch,p*.02).x;
  vec3 flach=mix(vec3(.07,.42,.42),vec3(.10,.34,.38),kalt), mittel=vec3(.018,.19,.31), tief=vec3(.008,.075,.17);
  float dd=d+(gross-.5)*.16*smoothstep(.1,.5,d)+w.x*.02;
  vec3 c=mix(flach,mittel,smoothstep(.02,.34,dd)); c=mix(c,tief,smoothstep(.32,.95,dd)); c=mix(c,vec3(.05,.24,.28),fl*.8);
  c*=.93+.30*(w.x+w.y);
  // feine Wellenkämme in Windrichtung und Lichtnetze im flachen Wasser
  vec2 pw=mat2(.94,.34,-.34,.94)*p; float k1=texture(tRausch,pw*vec2(.075,.20)+vec2(uZeit*.0045,uZeit*.012)).x, k2=texture(tRausch,pw*vec2(.10,.235)+vec2(-uZeit*.004,uZeit*.009)+.37).y, k3=texture(tRausch,p*.36+vec2(uZeit*.010,-uZeit*.008)).z, k4=texture(tRausch,p*.40-vec2(uZeit*.009,-uZeit*.011)+.61).x;
  float kamm=smoothstep(.075,.0,abs(k1-k2))*smoothstep(.42,.62,k3); float netz=smoothstep(.085,.0,abs(k3-k4))*(1.-smoothstep(.10,.42,d))*uNah;
  c=mix(c,c*1.55+vec3(.012,.030,.034),(kamm*.48*(1.-fl)+netz*.65)*(.35+.65*uNah));
  c=mix(c,vec3(.050,.085,.045)*(1.+.8*(w.x+w.y)),sumpf*.86);
  float a=mix(.45,.96,smoothstep(.0,.2,d)); a=mix(a,.86,fl); a=mix(a,.80,sumpf); a*=smoothstep(-.012,.012,d+.006);
  vec3 L=normalize(uSonne); float dif=.45+.55*max(0.,dot(n,L)); vec3 farbe=c*(uSonnenfarbe*dif*uLicht+uHimmel*.35);
  float fr=.03+.5*pow(1.-max(0.,dot(n,V)),5.); farbe+=uHimmel*fr*.8;
  vec3 H=normalize(L+V); float sp=pow(max(0.,dot(n,H)),240.)*2.4+pow(max(0.,dot(n,H)),30.)*.13; farbe+=uSonnenfarbe*sp*uLicht*(1.-fl*.6);
  // Brandung: zwei wandernde Schaumsäume
  float r=texture(tRausch,p*.55+uZeit*.012).x, r2=texture(tRausch,p*1.9).y; float s1=d*(1.-fl)+fl*.2; float ph=fract(uZeit*.085+gross*2.); float band=smoothstep(.035,.0,abs(s1-.02-.085*(1.-ph))-.008)*ph*(1.-ph)*3.6; float saum=1.-smoothstep(.0,.03+.02*r,s1);
  float schaum=clamp((band*.8+saum*.85)*smoothstep(.32,.62,r*.55+r2*.5),0.,1.)*(1.-fl)*moor; schaum+=smoothstep(.955,1.05,texture(tRausch,p*.31+uZeit*.006).x*.6+w.x*.35+.36)*.35*step(.4,d)*uNah;
  farbe=mix(farbe,vec3(.86,.93,.95)*(uSonnenfarbe*.8*uLicht+uHimmel*.3),clamp(schaum,0.,1.)); a=max(a,schaum*.92);
  if(uRegen>.0){ vec2 z=p*9.; vec2 i=floor(z); float t=fract(uZeit*1.4+hz(i)); float rr=length(fract(z)-.5); farbe+=uRegen*.10*smoothstep(.05,.0,abs(rr-t*.45))*(1.-t)*uNah; }
  if(uRaster>0.&&in_){ float k=hexRand(p-hexMitte(hexVon(p))); float b=.012+vTief*.0009; farbe*=1.-(1.-smoothstep(b*.4,b*1.6,k))*uRaster*.22; }
  if(in_){ marken(p,vTief); farbe=mix(farbe,gMarke.rgb*(.55*uLicht+.45),gMarke.a); a=max(a,gMarke.a); }
  gl_FragColor=vec4(farbe,a); }` });
    this.netz = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m); this.netz.frustumCulled = false; this.netz.renderOrder = 2; szene.add(this.netz);
  }
  folgen([x0, z0, x1, z1]) { this.netz.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); this.netz.scale.set(x1 - x0 + 4, 1, z1 - z0 + 4); }
}
