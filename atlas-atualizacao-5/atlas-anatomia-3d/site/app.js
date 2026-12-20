// Atlas de anatomia 3D — CC BY-SA 4.0
// As malhas são agrupadas em poucos blocos na placa de vídeo. Uma textura guarda o estado de cada
// peça (oculta, normal, fantasma, realce), então mudar uma peça não mexe na geometria.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { iniciarCorpos } from './corpos.js';
import { porIcones } from './icones.js';
import { iniciarFerramentas } from './ferramentas.js';
import { iniciarLista, montarConjuntos } from './lista.js';
import { iniciarInicio } from './inicio.js';

const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z);
const COR = { pele: '#d9a283', fascia: '#d8cdb8', musculo: '#a13a33', arteria: '#c4262b', veia: '#3d6fb0', nervo: '#e9c440', encefalo: '#d8b2a0', coracao: '#a3382f', orgao: '#cc9480', linfatico: '#7fa65a', bolsa: '#8fb8c9', articulacao: '#cbbf9e', osso: '#e6dabf', tratamento: '#8f9aa6' };
const ARQUIVOS = [['ossos', 'ossos'], ['musculos', 'músculos'], ['pele', 'pele e fáscias'], ['orgaos', 'órgãos'], ['vasos', 'vasos'], ['nervos', 'nervos e encéfalo'], ['juntas', 'articulações']];
const MODELO = document.querySelector('meta[name=modelo]').content; // ex.: modelo/{q}/{g}.glb
const largo = () => innerWidth >= 860, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const guarda = { ler(k) { try { return localStorage.getItem(k); } catch { return null; } }, por(k, v) { try { localStorage.setItem(k, v); } catch { } } };

/* ---------- cena ---------- */
const tela = $('tela');
const gl = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: 'high-performance' });
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .01, 10);
cena.add(cam, new THREE.HemisphereLight('#f4fbff', '#3d3835', 1.15));
const luz = (c, i, p) => { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); cam.add(l); l.target.position.set(0, 0, -1); cam.add(l.target); };
luz('#fff8ee', 3, [-.8, 1.1, .6]); luz('#cfe8ff', .9, [1.2, -.2, .2]);
const orb = new OrbitControls(cam, tela);
orb.enableDamping = true; orb.dampingFactor = .12; orb.minDistance = .03; orb.maxDistance = 7; orb.zoomToCursor = true;
let pedir = 3, dpr = Math.min(devicePixelRatio || 1, 2), lento = 0, ultimo = 0; // só desenha quando algo muda
const redesenhar = () => { pedir = Math.max(pedir, 3); };
orb.addEventListener('change', redesenhar);
function tamanho() { gl.setPixelRatio(dpr); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; desviar(); medir(); redesenhar(); }
addEventListener('resize', () => tamanho());
// Área livre: o que sobra entre menus, ficha e folhas. O centro da câmera vai para o meio dela.
const desvio = { x: 0, y: 0, ax: 0, ay: 0 };
const desviar = () => cam.setViewOffset(innerWidth, innerHeight, -desvio.x, -desvio.y, innerWidth, innerHeight);
const aVista = x => !x.hidden && x.offsetParent !== null || x.getClientRects().length > 0;
function livre() {
  const W = innerWidth, H = innerHeight, b = { x: 8, y: 8, d: W - 8, b: H - 8 }; if (document.body.classList.contains('limpa')) return b;
  const obst = [$('topo'), $('trilho'), $('texto'), $('doca'), document.querySelector('.folha:not([hidden])')].filter(x => x && !x.hidden && aVista(x)).map(x => x.getBoundingClientRect()); let bom = null, area = -1;
  // cada menu pode ficar acima, abaixo ou de um dos lados da área livre: vale a combinação que deixa mais espaço
  (function tentar(r, k) { const w = r.d - r.x, h = r.b - r.y; if (w < 70 || h < 70 || w * h <= area) return; if (k === obst.length) { area = w * h; bom = r; return; } const q = obst[k]; if (q.right <= r.x || q.left >= r.d || q.bottom <= r.y || q.top >= r.b) return tentar(r, k + 1); tentar({ ...r, y: q.bottom + 4 }, k + 1); tentar({ ...r, b: q.top - 4 }, k + 1); tentar({ ...r, x: q.right + 4 }, k + 1); tentar({ ...r, d: q.left - 4 }, k + 1); })(b, 0);
  return bom || b;
}
function medir() { document.documentElement.style.setProperty('--topo', $('topo').offsetTop + Math.max(48, $('topo').offsetHeight) + 'px'); const L = livre(); desvio.ax = (L.x + L.d - innerWidth) / 2; desvio.ay = (L.y + L.b - innerHeight) / 2; redesenhar(); }
const olheiro = new ResizeObserver(() => medir()); for (const x of ['doca', 'texto', 'topo', 'trilho']) olheiro.observe($(x)); for (const x of document.querySelectorAll('.folha')) olheiro.observe(x);
let avisoT; export function avisar(t, ms = 3200) { const a = $('aviso'); clearTimeout(avisoT); a.hidden = !t; a.textContent = t || ''; if (t && ms) avisoT = setTimeout(() => { a.hidden = true; }, ms); }

/* ---------- dados e peças ---------- */
// unicas[i] = malha do arquivo. Cada uma tem duas instâncias: 2i (como está) e 2i+1 (espelhada, lado esquerdo).
const E = new Map(), filhos = new Map(), unicas = [], porNo = new Map(), donas = new Map(); let dados;
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const partes = id => filhos.get(id) || [id];
const ladoDe = i => { const l = unicas[i >> 1].lado; return l === 'P' ? (i & 1 ? 'E' : 'D') : l || null; };
let sexo = 'M'; // cada peça é dos dois corpos, só do masculino ou só do feminino
const existe = i => { const x = unicas[i >> 1]; return (!(i & 1) || x.lado === 'P') && (!x.sexo || x.sexo === sexo); };
const tem = id => partes(id).some(p => (donas.get(p) || []).some(x => !x.sexo || x.sexo === sexo));
function pecas(id, lado) { const r = []; for (const p of partes(id)) for (const u of donas.get(p) || []) for (const i of [u.i * 2, u.i * 2 + 1]) if (existe(i) && (!lado || !ladoDe(i) || ladoDe(i) === lado)) r.push(i); return r; }
const temLados = id => new Set(pecas(id).map(ladoDe).filter(Boolean)).size > 1;

/* ---------- texturas de estado ---------- */
let tA, tB, tC; const LARG = 256;
const textura = n => { const h = Math.ceil(n / LARG), t = new THREE.DataTexture(new Float32Array(LARG * h * 4), LARG, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
const u = { uA: { value: null }, uB: { value: null }, uC3: { value: null }, uExp: { value: 0 }, uPick: { value: 0 }, uTampa: { value: 0 }, uC: { value: V(0, 0, 0) }, uU: { value: V(0, 1, 0) }, uV: { value: V(1, 0, 0) }, uJL: { value: .03 }, uAmp: { value: new THREE.Vector2(-9, -9) } };
const planoCorte = new THREE.Plane(V(0, -1, 0), 10);
function material(fantasma) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .52, metalness: 0, side: THREE.DoubleSide, transparent: fantasma, depthWrite: !fantasma });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    const FV = `flat varying vec4 vS;flat varying vec4 vEx;flat varying float vI;varying vec3 vW;varying vec3 vP;varying vec4 vF;`;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float sid;attribute vec4 fib;uniform highp sampler2D uA,uB,uC3;uniform float uExp;${FV}
ivec2 em(int i){return ivec2(i%${LARG},i/${LARG});}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
int si=int(sid+.5);int ii=si*2+(modelMatrix[0][0]<0.?1:0);vI=float(ii);vS=texelFetch(uA,em(ii),0);vEx=texelFetch(uC3,em(si),0);vec4 de=texelFetch(uB,em(si),0);
vF=fib*vec4(.4,.4,.02,.8);vP=position;vW=(modelMatrix*vec4(position,1.)).xyz;transformed+=de.xyz*de.w*uExp;`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
if(${fantasma ? 'vS.r<1.5' : 'abs(vS.r-1.)>.5'})gl_Position=vec4(2.,2.,2.,1.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${FV}uniform vec3 uC,uU,uV;uniform vec2 uAmp;uniform float uTampa,uPick,uJL;float borda=1.;float alt=0.,brilho=0.;vec2 incl=vec2(0.);
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 h2(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
vec4 feixe(vec2 x){vec2 n=floor(x),f=x-n,p=vec2(9.),r=p;float a=99.,b=99.,k=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec3 o=h2(n+g);g+=.15+.7*o.xy-f;float d=dot(g,g);if(d<a){b=a;r=p;a=d;p=g;k=o.z;}else if(d<b){b=d;r=g;}}a=sqrt(a);b=sqrt(b);return vec4(b-a,k,p/max(a,.001)-r/b);} // folga até o feixe vizinho, número do feixe e para que lado a folga cresce`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if(vEx.a<-.5)roughnessFactor=.3;else if(brilho>0.)roughnessFactor=brilho;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if(vEx.a>-.5&&vW.y<(vW.x<0.?uAmp.x:uAmp.y))discard;
if(vS.a>0.){vec3 d=vW-uC;float t=dot(d,uU)/uJL;if(abs(t)<1.&&length(d)<.06){borda=abs(dot(d,uV))-vS.a*sqrt(1.-t*t);if(borda<0.)discard;}}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if(vEx.a>.9){ // músculo: vF.xy é constante ao longo de cada fibra, vF.z é a distância até o tendão e vF.w a posição na fibra
float px=length(fwidth(vF.xy));vec2 q=vF.xy+.0007*(vec2(n3(vP*70.),n3(vP*70.+9.))-.5);
float v1=1.-smoothstep(.2,.7,px/.0026),v2=1.-smoothstep(.18,.6,px/.00075),v0=1.-smoothstep(.3,1.,px/.007);
vec4 f1=v1>0.?feixe(q/.0026):vec4(.5,.5,0.,0.),f2=v2>0.?feixe(q/.00075+f1.y*9.):vec4(.5,.5,0.,0.);float g0=n3(vec3(q/.0055,vF.w*9.));
float c1=clamp(f1.x/.5,0.,1.),c2=clamp(f2.x/.55,0.,1.),r1=mix(.8,c1*c1*(3.-2.*c1),v1),r2=mix(.75,c2*c2*(3.-2.*c2),v2),id1=mix(.5,f1.y,v1),id2=mix(.5,f2.y,v2),veio=n3(vec3(q/.0011,vF.w*28.));veio=mix(.4,veio*veio,v1);
float m=vColor.b>vColor.r?-1.:smoothstep(-.0011,.0011,vF.z+(id1-.5)*.0034+(id2-.5)*.0014);
vec3 car=vec3(.39,.078,.05)*mix(.5,1.1,r1)*mix(.72,1.07,r2)*(.8+.4*id1)*(.9+.2*id2);car=mix(car,vec3(.66,.3,.22),.3*veio*r1);car*=mix(1.,.62+.76*g0,v0);
vec3 ten=vColor.b>vColor.r?vColor.rgb:vec3(.77,.686,.525)*mix(.74,1.04,r2)*(.9+.2*id2)*(.94+.12*id1);
diffuseColor.rgb=mix(ten,car,max(m,0.))*(.88+.24*n3(vP*vec3(70.,35.,70.)));
m=max(m,0.);vec2 gq=f1.zw*5.*c1*(1.-c1)*v1*mix(.03,.16,m)+f2.zw*5.*c2*(1.-c2)*v2*.11;incl=vec2(dot(gq,dFdx(vF.xy)),dot(gq,dFdy(vF.xy)));brilho=mix(.36,mix(.6,.42,r1),m);}
else if(vEx.a>0.){vec3 a=vEx.xyz,e=normalize(abs(a.y)<.9?cross(a,vec3(0,1,0)):cross(a,vec3(1,0,0))),g=cross(a,e);
vec3 q=vec3(dot(vP,e)*1100.+6.*n3(vP*60.),dot(vP,g)*1100.,dot(vP,a)*45.);float perto=1./(1.+pow(length(fwidth(q.xy)),2.));
float s=n3(q)*.65+n3(q*vec3(2.3,2.3,1.5))*.35,carne=clamp((vColor.r-vColor.g)/max(vColor.r,.01)*1.2,.25,1.);
diffuseColor.rgb*=mix(1.,mix(.55,1.4,s),perto*vEx.a*carne);diffuseColor.rgb*=.86+.28*n3(vP*vec3(70.,35.,70.));alt=s*perto*vEx.a*carne*.00022;}
else if(vEx.a>-.5)diffuseColor.rgb*=.9+.2*n3(vP*90.);
float rel=vColor.a*2.-1.;if(vEx.a>-.5)diffuseColor.rgb*=rel>0.?1.-.62*min(rel*1.5,1.):1.-.2*rel;
if(borda<.0022)diffuseColor.rgb=mix(vec3(.45,.03,.03),diffuseColor.rgb,smoothstep(.0004,.0022,borda));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(vEx.a>0.){vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);normal=normalize(abs(dt)*normal+sign(dt)*((dFdx(alt)+incl.x)*r1+(dFdy(alt)+incl.y)*r2));}`)
      .replace('#include <opaque_fragment>', `
float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);vec3 sc=vS.b<.5?vec3(1.,.55,0.):vec3(.02,.75,.4);
outgoingLight=mix(outgoingLight,sc*(.35+.65*dot(outgoingLight,vec3(.6))+rim),min(vS.g*(.42+.5*rim),.9));
if(uTampa>.5&&!gl_FrontFacing)outgoingLight=diffuseColor.rgb*.8+sc*vS.g*.2;
${fantasma ? 'diffuseColor.a=(vS.r>2.5?.2:.045)+.1*rim;' : ''}
#include <opaque_fragment>`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
if(uPick>.5){float c=vI+1.;gl_FragColor=vec4(mod(c,256.)/255.,floor(c/256.)/255.,0.,1.);}`);
  };
  m.customProgramCacheKey = () => 'atlas' + fantasma; return m;
}
const opaco = material(false), fantasma = material(true), blocos = [];
let temFantasma = false;

/* ---------- carregar ---------- */
async function baixar(url, aoAndar) {
  const r = await fetch(url); if (!r.ok) throw Error(url + ' ' + r.status);
  const ler = r.body.getReader(), ped = []; let n = 0;
  for (;;) { const { done, value } = await ler.read(); if (done) break; ped.push(value); n += value.length; aoAndar?.(n); }
  const b = new Blob(ped); if (!url.endsWith('.json')) return b.arrayBuffer();
  const t = atob(JSON.parse(await b.text()).glb_base64), x = new Uint8Array(t.length); for (let i = 0; i < x.length; i++) x[i] = t.charCodeAt(i); return x.buffer;
}
const regiao = c => c.y > 1.46 ? 'cabeca' : Math.abs(c.x) > .17 && c.y > .6 ? 'braco' : c.y < .86 ? 'perna' : 'tronco';
function eixoPrincipal(P) {
  const n = P.length / 3, st = Math.max(1, n / 300 | 0), c = [0, 0, 0], Q = []; for (let i = 0; i < n; i += st) { const q = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; Q.push(q); for (let k = 0; k < 3; k++) c[k] += q[k]; }
  for (let k = 0; k < 3; k++) c[k] /= Q.length; let a = V(.3, 1, .2).normalize(); const t = V(0, 0, 0);
  for (let k = 0; k < 10; k++) { const b = V(0, 0, 0); for (const q of Q) { t.set(q[0] - c[0], q[1] - c[1], q[2] - c[2]); b.addScaledVector(t, t.dot(a)); } a = b.normalize(); } return a;
}
function relevo(P, N, I, C) { // quanto cada ponto afunda ou salta em relação aos vizinhos
  const n = P.length / 3, S = new Float32Array(n), K = new Uint16Array(n);
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + (e + 1) % 3], x = P[b * 3] - P[a * 3], y = P[b * 3 + 1] - P[a * 3 + 1], z = P[b * 3 + 2] - P[a * 3 + 2], d = Math.hypot(x, y, z) || 1; S[a] += (x * N[a * 4] + y * N[a * 4 + 1] + z * N[a * 4 + 2]) / d / 127; S[b] -= (x * N[b * 4] + y * N[b * 4 + 1] + z * N[b * 4 + 2]) / d / 127; K[a]++; K[b]++; }
  for (let i = 0; i < n; i++) C[i * 4 + 3] = K[i] ? Math.max(0, Math.min(255, 128 + S[i] / K[i] * 260)) : 128;
}
async function carregar(g, q, aoAndar, vale = () => true) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await baixar(MODELO.replace('{q}', (sexo === 'F' ? 'f-' : '') + q).replace('{g}', g), aoAndar), ''); if (!vale()) return;
  for (const b of blocos.filter(b => b.userData.g === g)) { cena.remove(b); b.geometry.dispose(); blocos.splice(blocos.indexOf(b), 1); }
  gltf.scene.updateMatrixWorld(true); const lotes = new Map(), v = V(0, 0, 0);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return; let no = o; while (no && !porNo.has(no.name)) no = no.parent; if (!no) return;
    const un = porNo.get(no.name), A = o.geometry.attributes, n = A.position.count, P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), cx = new THREE.Box3();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(o.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; cx.expandByPoint(v); N[i * 4] = A.normal.getX(i) * 127; N[i * 4 + 1] = A.normal.getY(i) * 127; N[i * 4 + 2] = A.normal.getZ(i) * 127; C[i * 4] = A.color.getX(i) * 255; C[i * 4 + 1] = A.color.getY(i) * 255; C[i * 4 + 2] = A.color.getZ(i) * 255; C[i * 4 + 3] = 128; }
    const I0 = o.geometry.index.array; if (un.e.sis !== 'pele') relevo(P, N, I0, C); if (un.e.sis === 'linfatico' && /node/.test(un.e.id)) for (let i = 0; i < n * 4; i++) { if (i % 4 < 3) C[i] = Math.min(255, C[i] * 2.1 + 14); } // os linfonodos são pequenos: mais claros, para aparecer
    if (un.e.sis === 'osso') for (let i = 0; i < n; i++) { C[i * 4] *= .74; C[i * 4 + 1] *= .77; C[i * 4 + 2] *= .88; } else if (un.e.sis === 'musculo') for (let i = 0; i < n; i++) { const k = Math.max(0, C[i * 4] - C[i * 4 + 1] * 1.6); if (k > 8) { C[i * 4] = Math.min(255, C[i * 4] * 1.02); C[i * 4 + 1] = C[i * 4 + 1] * 1.5 + k * .075; C[i * 4 + 2] = C[i * 4 + 2] * 1.3 + k * .05; } }
    un.caixa = cx; un.P = P; const c = cx.getCenter(V(0, 0, 0)), chave = un.e.sis + regiao(c) + (un.lado === 'P');
    const d = radial(c), i = un.i; un.centro = c.clone(); un.abre = [d.x, d.y, d.z, .04 + .026 * (8 - un.e.cam)]; tB.image.data.set(un.abre, i * 4);
    const ex = un.e.sis === 'musculo' || un.e.sis === 'coracao' ? eixoPrincipal(P) : V(0, 1, 0); tC.image.data.set([ex.x, ex.y, ex.z, un.e.sis === 'musculo' ? (A._fibra ? 1 : .85) : un.e.sis === 'coracao' ? .6 : un.e.sis === 'fascia' && !/omentum|pleura/.test(un.e.id) ? .35 : un.e.sis === 'tratamento' ? -1 : 0], i * 4);
    if (un.e.sis === 'fascia' && tC.image.data[i * 4 + 3]) { const f = eixoPrincipal(P); tC.image.data.set([f.x, f.y, f.z], i * 4); }
    if (!lotes.has(chave)) lotes.set(chave, []); const F = A._fibra, X = F && new Int16Array(n * 4); if (X) for (let i = 0; i < n; i++) { X[i * 4] = F.getX(i) * 32767; X[i * 4 + 1] = F.getY(i) * 32767; X[i * 4 + 2] = F.getZ(i) * 32767; X[i * 4 + 3] = F.getW(i) * 32767; }
    lotes.get(chave).push({ un, P, N, C, X, I: o.geometry.index.array, n }); o.geometry.dispose();
  });
  for (const [chave, L] of lotes) {
    const nv = L.reduce((a, l) => a + l.n, 0), ni = L.reduce((a, l) => a + l.I.length, 0), P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), S = new Float32Array(nv), X = L[0].X && new Int16Array(nv * 4), I = new Uint32Array(ni); let a = 0, b = 0; const cx = new THREE.Box3();
    for (const l of L) { P.set(l.P, a * 3); N.set(l.N, a * 4); C.set(l.C, a * 4); if (X && l.X) X.set(l.X, a * 4); S.fill(l.un.i, a, a + l.n); for (let k = 0; k < l.I.length; k++) I[b + k] = l.I[k] + a; l.un.P = P.subarray(a * 3, (a + l.n) * 3); a += l.n; b += l.I.length; cx.union(l.un.caixa); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); geo.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); geo.setAttribute('sid', new THREE.BufferAttribute(S, 1)); if (X) geo.setAttribute('fib', new THREE.BufferAttribute(X, 4, true)); geo.setIndex(new THREE.BufferAttribute(I, 1));
    geo.boundingBox = cx.clone(); geo.boundingSphere = cx.getBoundingSphere(new THREE.Sphere()); const raio0 = geo.boundingSphere.radius;
    for (const esp of chave.endsWith('true') ? [1, -1] : [1]) for (const f of [false, true]) { const m = new THREE.Mesh(geo, f ? fantasma : opaco); m.scale.x = esp; m.renderOrder = f ? 2 : 0; m.userData = { g, f, ids: L.map(l => l.un.i * 2 + (esp < 0 ? 1 : 0)), raio0 }; m.visible = false; m.updateMatrixWorld(); cena.add(m); blocos.push(m); }
  }
  tB.needsUpdate = tC.needsUpdate = true; prontos.add(g);
}
const prontos = new Set(); let qual = 'leve';

/* ---------- estado ---------- */
const est = { fora: new Set(), prof: 3, iso: null, sel: null, lado: null, des: false, sis: new Set(), modo: 'Dis', passo: 0, trat: new Map(), mais: [], varios: false, vidro: new Set(), vidroTudo: false, aberta: false, semCartao: false, so: null }, pilha = [], volta = [];
const foto = (f = est) => ({ fora: new Set(f.fora), prof: f.prof, trat: new Map(f.trat), iso: f.iso && new Set(f.iso), vidro: new Set(f.vidro), vidroTudo: f.vidroTudo, sis: new Set(f.sis), so: f.so });
const limpo = () => foto({ fora: [], prof: 3, trat: [], iso: null, vidro: [], vidroTudo: false, sis: [], so: null }); // o corpo inteiro, como no começo
const botoesPilha = () => { $('desf').disabled = !pilha.length; $('refa').disabled = !volta.length; };
const guardar = () => { pilha.push(foto()); if (pilha.length > 60) pilha.shift(); volta.length = 0; botoesPilha(); };
const selecao = () => new Set([...(est.sel ? [[est.sel, est.lado]] : []), ...est.mais].flatMap(([id, l]) => pecas(id, l)));
const VIDRO = /^(cornea|anterior-chamber|anterior-segment-of-eye|posterior-segment-of-eye|lens)/; // partes transparentes do olho
let cir = null, janAlvo = new Map();
// tratamentos colocados: quais peças aparecem, o que some e o que fica transparente
function efeitos() {
  const r = { peca: new Set(), some: new Set(), vidro: new Set() }; let a = -9, b = -9; if (cir) { u.uAmp.value.set(a, b); return r; }
  for (const [id, lado] of est.trat) { const t = TRAT.get(id); for (const [k, v] of [['peca', r.peca], ['esconde', r.some], ['vidro', r.vidro]]) for (const x of t[k]) for (const i of pecas(x, t.lados ? lado : null)) v.add(i); if (t.vista.amputa) { if (lado !== 'E') a = t.vista.amputa[sexo]; if (lado !== 'D') b = t.vista.amputa[sexo]; } }
  u.uAmp.value.set(a, b); return r;
}
const TRAT = new Map();
function pintar() {
  const sel = selecao(), D = tA.image.data, tr = efeitos(), inteira = soInteira(sel); temFantasma = false;
  for (const un of unicas) for (const i of [un.i * 2, un.i * 2 + 1]) {
    if (!existe(i)) continue; const e = un.e; let ver, fan = false, foco = 0, cor = 0, jan = 0;
    if (cir) {
      const dir = ladoDe(i) !== 'E'; ver = !est.sis.has(e.sis) && e.sis !== 'bolsa' && e.sis !== 'linfatico' && !/original-model/.test(e.id) || cir.tudo.has(e.id);
      if (dir && cir.des.has(e.id)) foco = 1; if (dir && cir.pre.has(e.id)) { foco = 1.7; cor = 1; } if (sel.has(i)) foco = 1;
      if (cir.atraves) fan = !foco; if (dir && un.lado === 'P') jan = cir.janela(e);
    } else {
      ver = !est.fora.has(i) && e.cam >= est.prof && !est.sis.has(e.sis) && (!est.iso || est.iso.has(i));
      if (e.sis === 'tratamento') ver = tr.peca.has(i) && !est.fora.has(i) && !est.sis.has(e.sis) && (!est.iso || est.iso.has(i));
      else if (tr.some.has(i)) ver = false;
      if (sel.has(i)) { foco = 1; if (e.sis === 'nervo') { cor = 1; foco = 1.5; } if (est.des && (e.sis !== 'tratamento' || tr.peca.has(i)) && !tr.some.has(i)) ver = true; } else fan = est.des && sel.size > 0;
      if (tr.vidro.has(i) && !tr.some.has(i) && e.sis !== 'tratamento' && !est.fora.has(i) && !est.sis.has(e.sis) && (!est.iso || est.iso.has(i))) ver = true; // aparece transparente em qualquer profundidade
      if (inteira && foco) foco = cor = 0; // sozinha na tela, fica na cor natural
      if (tr.vidro.has(i) && !foco) fan = true;
      if (est.vidro.has(i) || est.vidroTudo && !foco && e.sis !== 'osso' && e.sis !== 'tratamento' && e.sis !== 'articulacao') fan = true;
    }
    if (cir && e.sis === 'tratamento') ver = false; if (fan && (e.sis === 'pele' || e.sis === 'fascia') && !cir) ver = false;
    if (VIDRO.test(e.id) && !foco && ver) { fan = true; }
    D[i * 4] = !ver ? 0 : fan ? (e.sis === 'osso' || tr.vidro.has(i) || est.vidro.has(i) || VIDRO.test(e.id) ? 3 : 2) : 1; if (ver && fan) temFantasma = true;
    D[i * 4 + 1] = foco; D[i * 4 + 2] = cor; if (jan || janAlvo.has(i)) janAlvo.set(i, jan);
  }
  tA.needsUpdate = true;
  for (const b of blocos) { const { f, ids } = b.userData; b.visible = ids.some(i => { const r = D[i * 4]; return f ? r > 1.5 : r === 1; }); }
  const cs = camadas(), ci = Math.max(0, cs.findIndex(c => c >= est.prof)), so1 = est.so && cs.length < 2; document.body.classList.toggle('so', !!est.so); document.body.classList.toggle('cams', !!est.so && !so1); $('soSai').hidden = !est.so;
  $('pNome').textContent = so1 ? nomeDe(conj.get(est.so.id) || E.get(est.so.id)) : dados.camadas[cs[ci]]; $('pNum').textContent = so1 ? 'Só esta estrutura' : `Camada ${ci + 1} de ${cs.length}`; $('pMenos').disabled = ci === 0; $('pMais').disabled = ci === cs.length - 1;
  const ha = !!est.sel; $('aDes').disabled = $('aRet').disabled = !ha; $('aIso').disabled = !ha && !est.iso; $('aDes').setAttribute('aria-pressed', est.des); $('aIso').setAttribute('aria-pressed', !!est.iso); $('aVar').setAttribute('aria-pressed', est.varios);
  $('aVid').setAttribute('aria-pressed', ha ? [...sel].every(i => est.vidro.has(i)) : est.vidroTudo || est.vidro.size > 0); redesenhar();
}

/* ---------- câmera ---------- */
let voo = null;
function voar(alvo, pos) { voo = { a0: orb.target.clone(), p0: cam.position.clone(), a1: alvo.clone(), p1: pos.clone(), t: calmo ? 1 : 0 }; redesenhar(); }
function enquadrar(caixa, dir, folga = 1.25, min = .1) {
  if (caixa.isEmpty()) return; medir(); const c = caixa.getCenter(V(0, 0, 0)), s = caixa.getSize(V(0, 0, 0)), L = livre(), tg = Math.tan(cam.fov * Math.PI / 360), prof = Math.abs(dir.y) > .7;
  const d = Math.max((prof ? s.z : s.y) / 2 / tg / ((L.b - L.y) / innerHeight), (Math.abs(dir.x) > .7 ? s.z : s.x) / 2 / tg / cam.aspect / ((L.d - L.x) / innerWidth), min) * folga; voar(c, c.clone().addScaledVector(dir, d));
}
// a estrutura escolhida não pode ficar atrás da ficha nem dos menus: se ficou, a câmera desliza até ela
function garantirVisivel(caber) {
  if (cir) return; const tr = est.modo === 'Tra' && est.trat.has($('tSel').value) && TRAT.get($('tSel').value), ld = tr && est.trat.get(tr.id); if (!est.sel && !tr && !est.so) return;
  const b = caixaDe(est.sel ? [...selecao()] : !tr ? focoSo() : tr.foco.flatMap(x => pecas(x, tr.lados && ld !== 'A' ? ld : null))); if (b.isEmpty()) return; medir(); const L = livre(), a = voo ? voo.a1 : orb.target, p = voo ? voo.p1 : cam.position, k = cam.clone(); k.position.copy(p); k.lookAt(a); k.setViewOffset(innerWidth, innerHeight, -desvio.ax, -desvio.ay, innerWidth, innerHeight); k.updateMatrixWorld();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { const v = V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(k), x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = L.d - L.x, h = L.b - L.y, dentro = x0 >= L.x - 4 && x1 <= L.d + 4 && y0 >= L.y - 4 && y1 <= L.b + 4; if (dentro || !caber && cx > L.x && cx < L.d && cy > L.y && cy < L.b) return;
  const c = b.getCenter(V(0, 0, 0)), dir = p.clone().sub(a), d = dir.length() * (caber ? Math.max(1, (x1 - x0) / w, (y1 - y0) / h) * 1.04 : 1); voar(c, c.clone().addScaledVector(dir.normalize(), d));
}
const caixaPeca = i => { const b = unicas[i >> 1].caixa; return !b ? new THREE.Box3() : i & 1 ? new THREE.Box3(V(-b.max.x, b.min.y, b.min.z), V(-b.min.x, b.max.y, b.max.z)) : b.clone(); };
const caixaDe = ids => { const b = new THREE.Box3(); for (const i of ids) b.union(caixaPeca(i)); return b; };
const frente = () => cam.position.clone().sub(orb.target).normalize();
const GIROS = { Frente: [.04, .03, 1], Costas: [-.04, .03, -1], Direita: [-1, .03, .04], Esquerda: [1, .03, .04], Cima: [0, 1, .01], Baixo: [0, -1, .01] };
function girar(k) { const a = voo ? voo.a1 : orb.target, d = (voo ? voo.p1 : cam.position).distanceTo(a); voar(a, a.clone().addScaledVector(V(...GIROS[k]).normalize(), d)); }
const IRM = { Corpo: [[-.35, 0, -.14], [.35, 1.76, .14], [.1, .03, 1]], Costas: [[-.35, 0, -.14], [.35, 1.76, .14], [-.1, .03, -1]], Cabeça: [[-.1, 1.48, -.1], [.1, 1.76, .1], [.45, .1, 1]], Tórax: [[-.2, 1.12, -.1], [.2, 1.5, .1], [.1, .05, 1]], Abdome: [[-.18, .84, -.1], [.18, 1.18, .1], [.1, .05, 1]], Dentes: [[-.034, 1.5, .03], [.034, 1.56, .09], [-.3, .04, 1]], Mão: [[-.36, .66, 0], [-.2, .9, .1], [-.1, .05, 1]], Joelho: [[-.16, .36, -.06], [-.02, .62, .08], [-.5, .05, 1]], Pé: [[-.17, 0, -.1], [-.03, .16, .16], [-1, .5, .9]] };
const IRF = { Corpo: [[-.47, 0, -.2], [.47, 1.67, .09], [.1, .03, 1]], Costas: [[-.47, 0, -.2], [.47, 1.67, .09], [-.1, .03, -1]], Cabeça: [[-.1, 1.42, -.15], [.1, 1.67, .06], [.45, .1, 1]], Tórax: [[-.19, 1.07, -.15], [.19, 1.42, .06], [.1, .05, 1]], Abdome: [[-.17, .8, -.15], [.17, 1.1, .06], [.1, .05, 1]], Pelve: [[-.15, .73, -.18], [.15, .97, .02], [.2, .25, 1]], Dentes: [[-.037, 1.465, 0], [.037, 1.525, .055], [-.3, .04, 1]], Mão: [[-.48, .73, -.06], [-.34, .93, .02], [-.1, .05, 1]], Joelho: [[-.2, .34, -.11], [-.08, .55, 0], [-.5, .05, 1]], Pé: [[-.2, 0, -.17], [-.1, .14, .1], [-1, .5, .9]] };
const IR = () => sexo === 'F' ? IRF : IRM;
function irPara(k) { const [a, b, d] = IR()[k] || IR().Corpo; enquadrar(new THREE.Box3(V(...a), V(...b)), V(...d).normalize(), 1.06); }

/* ---------- ficha ---------- */
const add = (pai, tag, txt, cls) => { const x = document.createElement(tag); if (txt) x.textContent = txt; if (cls) x.className = cls; pai.append(x); return x; };
let lingua = guarda.ler('atlas-lingua') || 'pt';
const nomeDe = e => e[lingua] || e.pt, outroNome = e => lingua === 'pt' ? e.la || e.en || '' : e.pt;
let prova = null; // teste em andamento: a ficha fica fechada para não dar a resposta
function ficha() {
  const t = !cir && est.modo === 'Tra' && TRAT.get($('tSel').value), e = est.sel && E.get(est.sel), cj = !cir && !t && est.so && conj.get(est.so.id), corpo = $('texto'), há = !prova && !home?.aberta && (e || (cir || t || cj) && !est.semCartao); corpo.replaceChildren();
  $('ficha').hidden = !há; $('busca').hidden = !!há; corpo.hidden = !há || !est.aberta; $('fAbre').setAttribute('aria-expanded', !!há && est.aberta); document.body.classList.toggle('lendo', !!(e || cj) && !!há && est.aberta); document.body.classList.toggle('lendoT', !e && !!t && !!há && est.aberta); if (!há) { medir(); return; }
  if (e && est.mais.length) {
    const l = [[est.sel, est.lado], ...est.mais]; $('fNome').textContent = `${l.length} estruturas`; $('fLat').textContent = l.map(x => nomeDe(E.get(x[0]))).join(', '); add(corpo, 'p', 'Toque em um nome para ficar só com ele.'); const d = add(corpo, 'div', '', 'r');
    for (const [id, lado] of l) add(d, 'button', nomeDe(E.get(id)) + (lado ? lado === 'D' ? ', direito' : ', esquerdo' : '')).onclick = () => { est.varios = false; selecionar(id, lado); }; medir(); return;
  }
  if (e) return fichaDe(e, corpo); if (cj) return fichaConj(cj, corpo);
  if (cir) { const R = dados.roteiro, p = R.passos[est.passo]; $('fNome').textContent = p.t; $('fLat').textContent = R.titulo; add(corpo, 'p', p.x); add(corpo, 'p', R.aviso, 'n'); }
  else { $('fNome').textContent = t.nome; $('fLat').textContent = t.grupo; add(corpo, 'p', t.texto); const o = [...est.trat.keys()].filter(k => k !== t.id).map(k => TRAT.get(k).nome); add(corpo, 'p', (o.length ? `Também no corpo: ${o.join(', ')}. ` : '') + 'Texto em rascunho, sem revisão de profissional de saúde.', 'n'); }
  medir();
}
function botoesLado(alvo, atual, f) { const L = add(alvo, 'div'); L.id = 'lados'; for (const [v, n] of [['D', 'Direito'], ['E', 'Esquerdo'], [null, 'Os dois']]) { const b = add(L, 'button', n); b.setAttribute('aria-pressed', atual === v); b.onclick = () => f(v); } }
function fichaConj(k, alvo) {
  const lado = est.so.lado; $('fNome').textContent = nomeDe(k); $('fLat').textContent = [lado && (lado === 'D' ? 'Direito' : 'Esquerdo'), outroNome(k)].filter(Boolean).join(' · '); if (k.lado) botoesLado(alvo, lado, v => verSo(k.id, v));
  const dl = add(alvo, 'dl'), l = k.ids.filter(tem).sort((x, y) => nomeDe(E.get(x)).localeCompare(nomeDe(E.get(y)), 'pt', { numeric: true })); add(dl, 'dd', k.texto); if (l.length < 150) { add(dl, 'dt', 'Partes'); const d = add(dl, 'dd', '', 'r'); for (const id of l) add(d, 'button', nomeDe(E.get(id))).onclick = () => { selecionar(id, lado); est.des = true; pintar(); }; } add(alvo, 'p', 'Texto em rascunho, sem revisão de anatomista.', 'n'); alvo.scrollTop = 0; medir();
}
function fichaDe(e, alvo) {
  $('fNome').textContent = nomeDe(e); $('fLat').textContent = [est.lado && (est.lado === 'D' ? 'Direito' : 'Esquerdo'), outroNome(e)].filter(Boolean).join(' · ');
  if (temLados(est.sel)) botoesLado(alvo, est.lado, v => { if (est.so?.id === est.sel) return verSo(est.sel, v); est.lado = v; ficha(); pintar(); garantirVisivel(); });
  const dono = e.txt || !e.pai ? e : E.get(e.pai), t = dono.txt || {}, dl = add(alvo, 'dl'), nota = notaDe(e.id); if (nota) { add(dl, 'dt', 'Sua nota'); add(dl, 'dd', nota); }
  if (dono !== e) add(dl, 'dd', 'Faz parte de: ' + nomeDe(dono) + '.'); else if (e.pai) { const d = add(dl, 'dd', '', 'r'); add(d, 'button', 'Faz parte de: ' + nomeDe(E.get(e.pai))).onclick = () => selecionar(e.pai, est.lado, true); }
  if (t.descricao) add(dl, 'dd', t.descricao); for (const [k, n] of [['origem', 'Origem'], ['insercao', 'Inserção'], ['acao', 'Ação'], ['raizes', 'Inervação e raízes']]) if (t[k]) { add(dl, 'dt', n); add(dl, 'dd', t[k]); }
  if (t.descricao_en) { add(dl, 'dt', 'Em inglês, da Wikipedia'); add(dl, 'dd', t.descricao_en).lang = 'en'; }
  const g = {}; for (const [r, id, ob] of dono.rel || []) (g[r] ||= []).push([id, ob]);
  for (const r in g) { const l = g[r].filter(x => tem(x[0])); if (!l.length) continue; add(dl, 'dt', r[0].toUpperCase() + r.slice(1)); const d = add(dl, 'dd', '', 'r'); for (const [id, ob] of l) add(d, 'button', nomeDe(E.get(id)) + (ob ? ' (' + ob + ')' : '')).onclick = () => selecionar(id, est.lado, true); }
  add(alvo, 'p', (dono.txt ? t.descricao_en ? 'Texto sem tradução nem revisão.' : 'Texto em rascunho, sem revisão de anatomista.' : 'Descrição ainda não escrita.') + (e.ta2 ? ' TA2 nº ' + e.ta2 + '.' : ''), 'n'); alvo.scrollTop = 0; medir();
}
let home = null, busca = null, notaDe = () => '', aoSelecionar = () => { };
function selecionar(id, lado = null, ir = false) {
  est.sel = id; est.lado = id && temLados(id) ? lado : null; est.mais = []; if (!id) est.des = false; else est.semCartao = false;
  if (id && ir && !cir) { for (const i of pecas(id, est.lado)) { const e = unicas[i >> 1].e; est.fora.delete(i); if (e.cam < est.prof) est.prof = e.cam; est.sis.delete(e.sis); est.iso?.add(i); } est.des = true; }
  ficha(); sistemas(); pintar(); aoSelecionar(); if (ir && id && !cir) enquadrar(caixaDe(pecas(id, est.lado)), frente(), 1.3); else garantirVisivel();
}
function somar(id, lado) { // com Vários ligado, cada toque soma ou tira uma estrutura
  const l = [...(est.sel ? [[est.sel, est.lado]] : []), ...est.mais], k = l.findIndex(x => x[0] === id && x[1] === lado); if (k >= 0) l.splice(k, 1); else l.unshift([id, lado]);
  [est.sel, est.lado] = l[0] || [null, null]; est.mais = l.slice(1); if (!est.sel) est.des = false; est.semCartao = false; ficha(); pintar(); aoSelecionar();
}
const retirar = () => { if (!est.sel) return; guardar(); for (const p of selecao()) est.fora.add(p); selecionar(null); };
/* ---------- ver só uma estrutura ---------- */
// camadas que existem no que está na tela: no corpo inteiro são todas; em uma parte, só as dela
const camadas = () => est.so ? est.so.cams ||= [...new Set([...est.iso || []].map(i => unicas[i >> 1].e.cam))].sort((a, b) => a - b) : dados.camadas.map((_, i) => i);
let conj = new Map();
const soInteira = s => !!est.so && !!est.iso && s.size > 0 && s.size === est.iso.size && [...s].every(i => est.iso.has(i));
const focoSo = () => { const f = conj.get(est.so.id)?.foco, p = f && f.flatMap(x => pecas(x, est.so.lado)); return p?.length ? p : [...est.iso || []]; };
function ladoBom(id) { // nos membros, os dois lados juntos ficariam pequenos: começa pelo direito
  if (!temLados(id) || E.get(id).sis === 'orgao') return null; if (/arteria|veia|nervo/.test(E.get(id).sis) && /sup|inf/.test(E.get(id).reg)) return 'D'; const s = l => caixaDe(pecas(id, l)).getSize(V(0, 0, 0)), um = s('D'), dois = s(null); return dois.x > 1.3 * Math.max(um.x, um.y) ? 'D' : null;
}
function verSo(id, lado) {
  const k = conj.get(id); if (cir) modo('Dis'); if (lado === undefined) lado = ladoBom(id); const P = (k ? k.ids : [id]).flatMap(x => pecas(x, lado)).filter(i => unicas[i >> 1].caixa); if (!P.length) { avisar('Esta parte ainda está carregando. Tente de novo em instantes.'); return false; }
  guardar(); const antes = est.so?.antes || foto(); semCorte(); Object.assign(est, { so: { id, lado, antes }, iso: new Set(P), fora: new Set(), sis: new Set(), vidro: new Set(), trat: new Map(), vidroTudo: false, prof: k?.prof || 0, varios: false, semCartao: false }); if (est.modo === 'Tra') modo('Dis'); painelTrat(); semCorte(); selecionar(k ? null : id, lado);
  const b = caixaDe(focoSo()), c = b.getCenter(V(0, 0, 0)), t = b.getSize(V(0, 0, 0)), tras = c.z < (sexo === 'F' ? -.105 : -.035), fundo = t.z > 1.4 * Math.max(t.x, t.y); // o que é comprido de frente para trás aparece de lado
  enquadrar(b, (k?.dir ? V(...k.dir) : fundo ? V(c.x > .01 ? .8 : -.8, .35, .5) : V(...(tras && !k?.foco ? GIROS.Costas : IR().Corpo[2]))).normalize(), k?.foco ? 1.5 : 1.2, .03); garantirVisivel(true); garantirVisivel(true); return true;
}
function voltarCorpo() { if (!est.so) return; guardar(); Object.assign(est, foto(est.so.antes)); est.so = null; est.varios = false; semCorte(); painelTrat(); selecionar(null); irPara('Corpo'); }
// na estrutura sozinha, as peças se afastam do centro dela, e não do eixo do corpo
let espalhado = false;
function espalhar() {
  if (!est.so && !espalhado) return; const D = tB.image.data; for (const un of unicas) if (un.abre) D.set(un.abre, un.i * 4); espalhado = !!est.so;
  if (est.so) { const c = caixaDe([...est.iso]).getCenter(V(0, 0, 0)); for (const i of est.iso) { const un = unicas[i >> 1]; if (!un.centro || i & 1 && est.iso.has(i - 1)) continue; const s = i & 1 ? -1 : 1; D.set([un.centro.x - c.x * s, un.centro.y - c.y, un.centro.z - c.z, .9], un.i * 4); } } tB.needsUpdate = true;
}
const isolar = () => { if (est.so) return est.sel && !soInteira(selecao()) ? void verSo(est.sel, est.lado) : voltarCorpo(); if (!est.sel && !est.iso) return; guardar(); est.iso = est.iso ? null : selecao(); est.des = false; pintar(); if (est.iso) enquadrar(caixaDe([...est.iso]), frente(), 1.35); };
const centrar = () => est.sel ? enquadrar(caixaDe([...selecao()]), frente(), 1.25) : est.iso ? enquadrar(caixaDe([...est.iso]), frente(), 1.25) : irPara('Corpo');
function transparecer() { // com seleção, só ela; sem seleção, tudo menos os ossos
  guardar(); const s = selecao(); if (s.size) { const on = [...s].every(i => est.vidro.has(i)); for (const i of s) on ? est.vidro.delete(i) : est.vidro.add(i); est.des = false; } else { const on = est.vidroTudo || est.vidro.size > 0; est.vidro.clear(); est.vidroTudo = !on; avisar(on ? 'Tudo opaco de novo.' : 'Só os ossos continuam opacos.'); } pintar();
}
const andar = (a, b) => { const p = a.pop(); if (!p) return; b.push(foto()); const era = est.so; Object.assign(est, p); if (est.so !== era) { est.mais = []; est.des = est.semCartao = false; est.lado = est.so?.lado ?? null; est.sel = est.so && E.has(est.so.id) ? est.so.id : null; const so = est.so; if (so) enquadrar(caixaDe(focoSo()), frente(), 1.3, .03); else irPara('Corpo'); } painelTrat(); botoesPilha(); expandir(); ficha(); sistemas(); pintar(); };
const desfazer = () => andar(pilha, volta), refazer = () => andar(volta, pilha);
function sistemas() {
  const c = $('sis'); c.replaceChildren();
  for (const [id, nome] of dados.sistemas) { const l = add(c, 'label'), k = add(l, 'input'), i = add(l, 'i'); add(l, 'span', nome); add(l, 'b', String(cont[id] || 0)); k.type = 'checkbox'; k.id = 'sis-' + id; k.checked = !est.sis.has(id); i.style.background = COR[id]; k.onchange = () => { k.checked ? est.sis.delete(id) : est.sis.add(id); pintar(); }; }
}
const cont = {};

/* ---------- corte e expansão ---------- */
let sentido = -1; const CAIXA = { M: [[-.34, 0, -.15], [.34, 1.76, .15]], F: [[-.5, 0, -.23], [.5, 1.67, .11]] }, total = new THREE.Box3(V(-.34, 0, -.15), V(.34, 1.76, .15));
const aCortar = () => est.so && est.iso ? caixaDe([...est.iso]).expandByScalar(.002) : total; // sozinha na tela, o corte percorre só ela
function cortar() {
  const v = +$('corte').value, ax = $('plano').value, on = v > 0, n = V(0, 0, 0); n[ax] = sentido; const f = sentido < 0 ? 1 - v / 100 : v / 100;
  planoCorte.normal.copy(n); const tt = aCortar(); planoCorte.constant = -sentido * (tt.min[ax] + (tt.max[ax] - tt.min[ax]) * f); u.uTampa.value = on ? 1 : 0; gl.clippingPlanes = on ? [planoCorte] : [];
  $('cNome').textContent = on ? v + '%' : 'Sem corte'; redesenhar();
}
function verCorte() { const n = planoCorte.normal, b = aCortar().clone(), ax = $('plano').value, c = -planoCorte.constant * n[ax]; if (ax === 'y' && !est.so) { b.min.y = c - .05; b.max.y = c + .05; b.min.x = -.2; b.max.x = .2; } enquadrar(b, V(ax === 'x' ? 0 : .25, ax === 'y' ? 0 : .06, ax === 'z' ? 0 : ax === 'x' ? .35 : .6).addScaledVector(n, -1).normalize(), est.so || ax === 'y' ? 1.3 : 1.05); }
const EIXOM = [[[0, 1.68, 0], [0, 1.45, -.02], [0, .95, -.02]], [[-.16, 1.39, 0], [-.22, 1.09, 0], [-.262, .86, .02], [-.28, .72, .06]], [[-.085, .9, 0], [-.085, .48, .01], [-.09, .08, -.02], [-.1, .02, .1]]].map(l => l.map(p => V(...p)));
const EIXOF = [[[0, 1.6, -.05], [0, 1.39, -.09], [0, .9, -.09]], [[-.158, 1.35, -.088], [-.26, 1.09, -.06], [-.37, .9, -.03], [-.43, .78, -.02]], [[-.13, .82, -.08], [-.135, .43, -.07], [-.135, .08, -.1], [-.14, .02, .03]]].map(l => l.map(p => V(...p)));
function radial(c) { const EIXOS = sexo === 'F' ? EIXOF : EIXOM; const esq = c.x > 0 ? -1 : 1, k = V(c.x * esq, c.y, c.z), l = new THREE.Line3(), q = V(0, 0, 0), p = V(0, 0, 0); let m = 1e9; for (const L of EIXOS) for (let i = 0; i < L.length - 1; i++) { l.set(L[i], L[i + 1]); l.closestPointToPoint(k, true, q); const d = q.distanceToSquared(k); if (d < m) { m = d; p.copy(q); } } const d = k.sub(p); d.x *= esq; return d.multiplyScalar(1 / Math.max(d.length(), .02)); }
function expandir() { espalhar(); u.uExp.value = $('expl').value / 100 * 1.6; $('eNome').textContent = $('expl').value + '%'; for (const b of blocos) b.geometry.boundingSphere.radius = b.userData.raio0 + u.uExp.value * .3; redesenhar(); }

/* ---------- cirurgia ---------- */
const mao = {}, rot = [];
const PONTA = { 'superficial-palmar-arch': .03, 'median-nerve': .007, 'palmar-aponeurosis': .016, palm: .03, 'ulnar-nerve': -.03, 'ulnar-artery': -.045, 'flexor-pollicis-longus': -.012, 'humero-ulnar-head-of-flexor-digitorum-superficialis': .016, 'flexor-digitorum-profundus': .002 };
function prepararMao() {
  const c = id => caixaDe(pecas(id, 'D')).getCenter(V(0, 0, 0)); mao.c = c('flexor-retinaculum-of-wrist'); mao.u = c('proximal-phalanx-of-third-finger-of-hand').sub(c('capitate-bone')).normalize();
  mao.n = mao.c.clone().sub(c('capitate-bone')); mao.n.addScaledVector(mao.u, -mao.n.dot(mao.u)).normalize(); mao.v = mao.u.clone().cross(mao.n).normalize(); u.uC.value.copy(mao.c).addScaledVector(mao.u, .004); u.uU.value.copy(mao.u); u.uV.value.copy(mao.v);
}
function irPasso(i) {
  const R = dados.roteiro, p = R.passos[est.passo = Math.max(0, Math.min(R.passos.length - 1, i))], a = k => new Set((p.acoes || []).filter(x => x[0] === k).map(x => x[1])), abrir = a('abrir'), fechar = est.passo === R.passos.length - 1;
  const J = { palm: .0165, 'palmar-aponeurosis': .0135, 'flexor-retinaculum-of-wrist': .0105 };
  cir = { des: a('destacar'), pre: a('preservar'), atraves: p.cam.vista === 'atraves', tudo: new Set((p.acoes || []).map(x => x[1])), janela(e) {
    if (this.des.has(e.id) && !abrir.has(e.id) || this.pre.has(e.id)) return 0; if (J[e.id]) return abrir.has(e.id) ? J[e.id] : 0; if (fechar) return 0;
    if (abrir.has('palm') && (e.sis === 'pele' || e.cam === 1)) return J.palm;
    if (abrir.has('palmar-aponeurosis') && (e.sis === 'fascia' || /palmaris|superficial-venous/.test(e.id))) return J['palmar-aponeurosis'];
    if (abrir.has('flexor-retinaculum-of-wrist') && e.sis === 'musculo' && /abductor-pollicis-brevis|superficial-head-of-flexor-pollicis|digiti-minimi/.test(e.id)) return J['flexor-retinaculum-of-wrist']; return 0; } };
  $('cTit').textContent = `Passo ${est.passo + 1} de ${R.passos.length}`; est.semCartao = false; ficha(); $('ant').disabled = est.passo === 0; $('prox').disabled = fechar; limparRotulos();
  for (const [tipo, id] of p.acoes || []) if (tipo === 'destacar' || tipo === 'preservar') {
    const un = donas.get(id)[0], P = un.P, alvo = mao.c.clone().addScaledVector(mao.u, PONTA[id] ?? .004); if (!P) continue; let b = 1e9; const pt = V(0, 0, 0);
    for (let k = 0; k < P.length; k += 3) { const d = (P[k] - alvo.x) ** 2 + (P[k + 1] - alvo.y) ** 2 + (P[k + 2] - alvo.z) ** 2; if (d < b) { b = d; pt.set(P[k], P[k + 1], P[k + 2]); } }
    const en = E.get(id), nome = (en.pai ? E.get(en.pai) : en).pt.replace(/^Músculo /, ''); rot.push({ el: add($('rotulos'), 'div', nome[0].toUpperCase() + nome.slice(1), tipo === 'preservar' ? 'p' : ''), pt });
  }
  const L = livre(), d = p.cam.dist * 1.3 * Math.max(1, .62 * innerHeight / (L.b - L.y), .6 * innerWidth / (L.d - L.x) / cam.aspect), c = mao.c.clone().addScaledVector(mao.u, .006), dir = mao.n.clone().addScaledVector(mao.v, .18).addScaledVector(mao.u, -.12).normalize(); pintar();
  voar(c, c.clone().addScaledVector(dir, d));
}
const limparRotulos = () => { rot.splice(0).forEach(r => r.el.remove()); $('fios').replaceChildren(); };
function rotular() {
  if (!rot.length) return; const w = innerWidth, L = livre(), usados = [], fios = [];
  for (const r of rot) {
    const p = r.pt.clone().project(cam); let x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * innerHeight; const px = x, py = y, lw = r.el.offsetWidth; x = x > w / 2 ? Math.min(w - lw - 12, x + 70) : Math.max(12, x - lw - 70);
    if (!largo() && rot.length > 2) { x = L.x + 6; y = L.y + 18 + usados.length * 27; } else for (const q of usados) if (Math.abs(q.y - y) < 30 && x < q.x + q.w && q.x < x + lw) y = q.y + 31;
    usados.push({ x, y, w: lw }); fios.push(`M${px} ${py}L${x > px ? x : Math.min(px, x + lw)} ${y}M${px - 3} ${py}a3 3 0 1 0 6 0a3 3 0 1 0-6 0`); r.el.style.transform = `translate(${x}px,${y - 14}px)`;
  }
  $('fios').innerHTML = `<path d="${fios.join('')}" fill="none" stroke="#000" stroke-width="4"/><path d="${fios.join('')}" fill="#fff" stroke="#fff" stroke-width="1.5"/>`;
}

/* ---------- toque: desenha 1 pixel com o número da peça no lugar da cor ---------- */
const alvoPick = new THREE.WebGLRenderTarget(1, 1), px = new Uint8Array(4); let ini = null, dedos = 0;
function tocar(x, y) {
  const W = innerWidth, H = innerHeight, vis = blocos.map(b => b.visible); u.uPick.value = 1; cam.setViewOffset(W, H, x - desvio.x, y - desvio.y, 1, 1); gl.setRenderTarget(alvoPick); const c0 = gl.getClearAlpha(); gl.setClearAlpha(0); let id = -1;
  for (const f of [false, true]) { if (f && !temFantasma) break; blocos.forEach((b, k) => { b.visible = vis[k] && b.userData.f === f; }); gl.clear(); gl.render(cena, cam); gl.readRenderTargetPixels(alvoPick, 0, 0, 1, 1, px); id = px[0] + px[1] * 256 - 1; if (id >= 0) break; }
  blocos.forEach((b, k) => { b.visible = vis[k]; }); gl.setRenderTarget(null); gl.setClearAlpha(c0); desviar(); u.uPick.value = 0; redesenhar(); return id;
}
// quais estruturas dá para tocar agora na área livre (para o teste)
function aoAlcance() {
  const W = innerWidth, H = innerHeight, e = 3, w = Math.ceil(W / e), h = Math.ceil(H / e), alvo = new THREE.WebGLRenderTarget(w, h), B = new Uint8Array(w * h * 4), vis = blocos.map(b => b.visible), c0 = gl.getClearAlpha(), L = livre(), n = new Map();
  u.uPick.value = 1; gl.setRenderTarget(alvo); gl.setClearAlpha(0); blocos.forEach((b, k) => { b.visible = vis[k] && !b.userData.f; }); gl.clear(); gl.render(cena, cam); gl.readRenderTargetPixels(alvo, 0, 0, w, h, B); blocos.forEach((b, k) => { b.visible = vis[k]; }); gl.setRenderTarget(null); gl.setClearAlpha(c0); u.uPick.value = 0; alvo.dispose(); redesenhar();
  for (let y = Math.ceil((H - L.b) / e); y < (H - L.y) / e && y < h; y++) for (let x = Math.ceil(L.x / e); x < L.d / e && x < w; x++) { const k = (y * w + x) * 4; if (B[k + 3] < 200) continue; const i = B[k] + B[k + 1] * 256 - 1; if (i >= 0) n.set(i, (n.get(i) || 0) + 1); }
  return [...n].filter(x => x[1] > 45).map(x => x[0]);
}
const mexer = v => document.body.classList.toggle('mexe', v);
tela.addEventListener('pointerdown', e => { dedos++; ini = dedos > 1 ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; voo = null; if (dedos > 1) mexer(true); if (document.activeElement !== document.body) document.activeElement.blur(); });
tela.addEventListener('pointermove', e => { if (dedos && (!ini || Math.hypot(e.clientX - ini.x, e.clientY - ini.y) > 7)) mexer(true); });
const solta = () => { dedos = Math.max(0, dedos - 1); if (!dedos) mexer(false); }; tela.addEventListener('pointercancel', solta);
tela.addEventListener('pointerup', e => {
  solta(); if (!ini || Math.hypot(e.clientX - ini.x, e.clientY - ini.y) > 7 || performance.now() - ini.t > 600) return; $('achados').hidden = true; const i = tocar(e.clientX, e.clientY); if (prova) return prova(i);
  if (i < 0) { if (!est.varios) selecionar(null); } else { const id = unicas[i >> 1].e.id, l = ladoDe(i); est.varios ? somar(id, temLados(id) ? l : null) : selecionar(id, l); }
});

/* ---------- interface ---------- */
porIcones();
$('aDes').onclick = () => { if (!est.sel) return; est.des = !est.des; pintar(); }; $('aIso').onclick = isolar; $('aRet').onclick = retirar; $('aVid').onclick = transparecer; $('aCen').onclick = centrar;
$('aVar').onclick = () => { est.varios = !est.varios; if (!est.varios && est.mais.length) selecionar(null); else pintar(); if (est.varios) avisar('Toque nas estruturas para somar. Toque de novo para tirar.'); };
$('fAbre').onclick = () => { est.aberta = !est.aberta; ficha(); garantirVisivel(true); };
$('fechar').onclick = () => { if (est.sel) est.varios = false; if (est.sel) selecionar(null); else { est.semCartao = true; ficha(); } }; $('desf').onclick = desfazer; $('refa').onclick = refazer;
const semCorte = () => { $('corte').value = 0; cortar(); $('expl').value = 0; expandir(); };
$('rest').onclick = () => { guardar(); est.fora.clear(); est.sis.clear(); est.prof = 3; est.iso = est.so = null; est.trat.clear(); est.vidro.clear(); est.vidroTudo = est.varios = false; semCorte(); painelTrat(); selecionar(null); irPara('Corpo'); };
const camada = d => { const cs = camadas(), n = cs[Math.max(0, cs.findIndex(c => c >= est.prof)) + d]; if (n === undefined) return; guardar(); est.prof = n; pintar(); }; $('pMais').onclick = () => camada(1); $('pMenos').onclick = () => camada(-1);
$('corte').oninput = cortar; $('plano').onchange = () => { cortar(); verCorte(); }; $('inv').onclick = () => { sentido *= -1; $('corte').value = 100 - $('corte').value; cortar(); verCorte(); }; $('expl').oninput = expandir;
$('ant').onclick = () => irPasso(est.passo - 1); $('prox').onclick = () => irPasso(est.passo + 1);
// folhas: uma por vez. No celular ocupam o lugar da doca, e o corpo segue livre em cima.
const FOLHAS = [...document.querySelectorAll('.folha')], aoAbrir = {};
function folha(id) {
  for (const f of FOLHAS) { const era = !f.hidden; f.hidden = f.id !== id; if (era && f.hidden) aoAbrir[f.id]?.(false); } document.body.classList.toggle('comfolha', !!id); for (const b of document.querySelectorAll('[data-p]')) b.setAttribute('aria-pressed', b.dataset.p === id); if (id) aoAbrir[id]?.(true); medir(); if (id) garantirVisivel(true);
}
for (const f of FOLHAS) { let h; // com o teclado aberto a folha cresce; só encolhe depois que o toque termina
  f.addEventListener('focusin', e => { if (/TEXTAREA|INPUT/.test(e.target.tagName) && e.target.type !== 'checkbox') { clearTimeout(h); f.classList.add('alta'); } }); f.addEventListener('focusout', () => { clearTimeout(h); h = setTimeout(() => f.classList.remove('alta'), 400); });
  const c = document.createElement('div'); c.className = 'cab'; add(c, 'h2', f.dataset.t); const b = add(c, 'button', '', 'q'); b.dataset.i = 'x'; b.setAttribute('aria-label', 'Fechar'); b.onclick = () => folha(null); f.prepend(c); porIcones(c); f.setAttribute('aria-label', f.dataset.t); }
for (const b of document.querySelectorAll('[data-p]')) b.onclick = () => folha($(b.dataset.p).hidden ? b.dataset.p : null);
const limpar = v => { if (v) folha(null); document.body.classList.toggle('limpa', v); medir(); }; $('soSai').onclick = voltarCorpo; $('bLimpa').onclick = () => limpar(true); $('volta').onclick = () => limpar(false);
for (const k in GIROS) add($('giros'), 'button', k).onclick = () => { if (est.modo === 'Cir') modo('Dis'); girar(k); };
const botoesIr = () => { $('ir').replaceChildren(); for (const k in IR()) if (k !== 'Costas') add($('ir'), 'button', k === 'Corpo' ? 'Corpo inteiro' : k).onclick = () => { if (est.modo === 'Cir') modo('Dis'); voltarCorpo(); if (k === 'Dentes') { guardar(); est.prof = 8; est.iso = null; pintar(); } irPara(k); }; };
for (const b of $('linguas').children) { const v = () => { for (const x of $('linguas').children) x.setAttribute('aria-pressed', x.dataset.l === lingua); }; v(); b.onclick = () => { lingua = b.dataset.l; guarda.por('atlas-lingua', lingua); v(); ficha(); pintar(); home?.desenhar(); }; }
for (const [a, t] of [['tTodos', true], ['tNada', false]]) $(a).onclick = () => { est.sis = new Set(t ? [] : dados.sistemas.map(s => s[0]).filter(s => s !== 'osso')); sistemas(); pintar(); };
function modo(m) {
  const era = est.modo; if (m === 'Cir' && prontos.size < ARQUIVOS.length) { avisar('A demonstração abre assim que todos os sistemas carregarem.'); return; }
  est.modo = m; document.body.classList.toggle('cir', m === 'Cir'); est.semCartao = false; if (m === 'Cir') est.aberta = true; for (const b of document.querySelectorAll('#abas button')) b.setAttribute('aria-selected', b.dataset.m === m); for (const k of ['Dis', 'Cor', 'Exp', 'Tra', 'Cir']) $('m' + k).hidden = k !== m; if (m === 'Tra') { painelTrat(); carregarTratos().catch(falhaTratos); }
  if (era === 'Cir' && m !== 'Cir') { cir = null; est.aberta = false; limparRotulos(); pintar(); ficha(); if (m !== 'Cor') irPara('Corpo'); } else if (m !== 'Cir') ficha();
  if (m === 'Cir') { $('corte').value = 0; cortar(); $('expl').value = 0; expandir(); est.sel = null; est.mais = []; est.varios = est.des = false; prepararMao(); irPasso(0); } else if (m === 'Cor' && era !== 'Cor') { if ($('corte').value === '0') $('corte').value = 27; cortar(); verCorte(); }
}
for (const b of document.querySelectorAll('#abas button')) b.onclick = () => modo(b.dataset.m);
$('q').oninput = () => {
  const q = norm($('q').value.trim()), c = $('achados'); c.replaceChildren(); c.hidden = q.length < 2; if (c.hidden) return; const pal = q.split(/\s+/);
  const nota = e => { const n = norm(nomeDe(e)); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(' ' + q) ? 2 : e.busca.includes(q) ? 3 : pal.every(w => e.busca.includes(w)) ? 4 : 9; };
  const r = [...E.values()].filter(e => tem(e.id) && (e.sis !== 'tratamento' || [...TRAT.values()].some(t => t.peca.includes(e.id)))).map(e => [e, nota(e)]).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1] || !!a[0].pai - !!b[0].pai || a[0].pt.length - b[0].pt.length).slice(0, 14);
  const ks = busca?.achar(q, pal) || []; for (const k of ks) { const b = add(c, 'button', nomeDe(k)); add(b, 'small', 'Ver só: ' + (outroNome(k) || k.pt)); b.onclick = () => { c.hidden = true; $('q').value = ''; $('q').blur(); if (home.aberta) abrir(k.id, nomeDe(k)); else verSo(k.id, k.lado || null); }; }
  for (const [e] of r) { const b = add(c, 'button', nomeDe(e)); add(b, 'small', outroNome(e)); b.onclick = () => { c.hidden = true; $('q').value = ''; $('q').blur(); if (est.modo === 'Cir') modo('Dis'); e.sis === 'tratamento' ? (modo('Tra'), colocar([...TRAT.values()].find(t => t.peca.includes(e.id)).id).then(() => selecionar(e.id)).catch(falhaTratos)) : home.aberta ? abrir('=' + e.id, nomeDe(e)) : est.so ? verSo(e.id) : selecionar(e.id, null, true); }; }
  if (!r.length && !ks.length) add(c, 'p', 'Nada encontrado. Tente outro nome ou parte dele.');
};
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (home?.aberta && k !== '/') { if (k === 'escape') { if (!$('espera').hidden) $('esSai').click(); else folha(null); } return; }
  if (prova && k !== 'escape') return; if (k === 'escape') FOLHAS.some(f => !f.hidden) ? folha(null) : $('fechar').click(); else if (k === 'r') retirar(); else if (k === 'i') isolar(); else if (k === 'd' && est.sel) $('aDes').click(); else if (k === 'z') desfazer(); else if (k === 'y') refazer(); else if (k === 't' && !cir) transparecer(); else if (k === 'c' && !cir) centrar(); else if (k === 'v' && !cir) $('aVar').click(); else if (k === 's' && !cir) folha($('lista').hidden ? 'lista' : null); else if (k === 'h') limpar(!document.body.classList.contains('limpa')); else if (k === '/') { e.preventDefault(); $('q').focus(); } else if (cir && k === 'arrowright') irPasso(est.passo + 1); else if (cir && k === 'arrowleft') irPasso(est.passo - 1);
});

/* ---------- próteses, órteses e odontologia ---------- */
let tratosDe = '', tratosVem = null, ladoTrat = 'D';
const falhaTratos = e => { console.error(e); avisar(e.message?.startsWith('Espere') ? e.message : 'Não foi possível carregar as próteses e aparelhos. Tente de novo.', 8000); };
async function carregarTratos() { // baixa só quando a pessoa usa
  const k = sexo + qual; if (tratosDe === k) return tratosVem; if (prontos.size < ARQUIVOS.length) throw Error('Espere o corpo terminar de carregar.');
  for (const b of blocos.filter(b => b.userData.g === 'tratos')) { cena.remove(b); b.geometry.dispose(); blocos.splice(blocos.indexOf(b), 1); } tratosDe = k;
  return tratosVem = carregar('tratos', qual).then(() => { prontos.delete('tratos'); expandir(); pintar(); }, e => { tratosDe = ''; throw e; });
}
async function colocar(id) {
  const t = TRAT.get(id); await carregarTratos(); if (!t) return; guardar(); voltarCorpo(); est.trat.set(id, t.lados ? ladoTrat : 'A'); est.iso = null; est.vidro.clear(); est.vidroTudo = false; semCorte(); est.prof = t.vista.prof; for (const p of t.peca) for (const i of pecas(p)) est.fora.delete(i); est.sis.delete('tratamento');
  $('tSel').value = id; selecionar(null); painelTrat(); const d = V(...t.vista.dir); if (t.lados && ladoTrat === 'E') d.x *= -1; enquadrar(caixaDe(t.foco.flatMap(x => pecas(x, t.lados && ladoTrat !== 'A' ? ladoTrat : null))), d.normalize(), 1.3);
}
function painelTrat() {
  const t = TRAT.get($('tSel').value), on = t && est.trat.get(t.id); $('tBot').textContent = on ? 'Retirar' : 'Colocar'; $('tBot').disabled = !t; $('tLado').hidden = !t?.lados; if (on && on !== 'A') ladoTrat = on; $('tLado').value = ladoTrat; if (est.modo === 'Tra') ficha();
}
$('tSel').onchange = () => { const id = $('tSel').value; est.semCartao = false; painelTrat(); if (id && !est.trat.has(id)) colocar(id).catch(falhaTratos); };
$('tLado').onchange = () => { ladoTrat = $('tLado').value; if (est.trat.has($('tSel').value)) colocar($('tSel').value).catch(falhaTratos); };
$('tBot').onclick = () => { const id = $('tSel').value; if (est.trat.has(id)) { guardar(); est.trat.delete(id); selecionar(null); painelTrat(); } else colocar(id).catch(falhaTratos); };

/* ---------- salvar e abrir um corpo ---------- */
// as peças são guardadas pelo nome da estrutura e pelo lado, para continuar valendo se o modelo mudar
const paraNomes = c => [...new Set([...c].map(i => unicas[i >> 1].e.id + '/' + (ladoDe(i) || '')))];
const deNomes = l => { const r = new Set(); for (const n of Array.isArray(l) ? l : []) { const [id, lado] = String(n).split('/'); for (const un of donas.get(id) || []) for (const i of [un.i * 2, un.i * 2 + 1]) if (existe(i) && (ladoDe(i) || '') === lado) r.add(i); } return r; };
const num = (x, a, b, p) => Number.isFinite(+x) && x !== null ? Math.min(b, Math.max(a, +x)) : p;
const estado = () => ({ v: 1, sexo, prof: est.prof, fora: paraNomes(est.fora), iso: est.iso && paraNomes(est.iso), so: est.so && { id: est.so.id, lado: est.so.lado }, sis: [...est.sis], sel: est.sel, lado: est.lado, des: est.des, corte: { eixo: $('plano').value, pos: +$('corte').value, sentido }, expansao: +$('expl').value, trat: [...est.trat], vidro: paraNomes(est.vidro), vidroTudo: est.vidroTudo, camera: [...(voo ? voo.p1 : cam.position), ...(voo ? voo.a1 : orb.target)].map(x => +x.toFixed(4)) });
async function aplicar(s) {
  if (home?.aberta) sairDoInicio();
  if (!s || s.v !== 1) throw Error('Este corpo foi salvo por uma versão mais nova do atlas.'); if (prontos.size < ARQUIVOS.length || trocando) throw Error('Espere o corpo terminar de carregar.'); await trocarSexo(s.sexo === 'F' ? 'F' : 'M'); if (est.modo === 'Cir') modo('Dis'); guardar();
  est.prof = Math.round(num(s.prof, 0, 8, 3)); est.fora = deNomes(s.fora); est.iso = s.iso ? deNomes(s.iso) : null; est.so = est.iso && s.so && (conj.has(s.so.id) || E.has(s.so.id)) ? { id: s.so.id, lado: ['D', 'E'].includes(s.so.lado) ? s.so.lado : null, antes: limpo() } : null; est.semCartao = false; est.sis = new Set((s.sis || []).filter(x => COR[x])); est.sel = E.has(s.sel) && tem(s.sel) ? s.sel : null; est.lado = est.sel && (s.lado === 'D' || s.lado === 'E') ? s.lado : null; est.des = !!s.des && !!est.sel; est.mais = []; est.varios = false; est.vidro = deNomes(s.vidro); est.vidroTudo = s.vidroTudo === true;
  est.trat = new Map((Array.isArray(s.trat) ? s.trat : []).filter(x => TRAT.has(x?.[0]) && ['D', 'E', 'A'].includes(x[1]))); painelTrat(); if (est.trat.size) await carregarTratos();
  $('plano').value = ['x', 'y', 'z'].includes(s.corte?.eixo) ? s.corte.eixo : 'y'; sentido = s.corte?.sentido === 1 ? 1 : -1; $('corte').value = num(s.corte?.pos, 0, 100, 0); cortar(); $('expl').value = num(s.expansao, 0, 100, 0); expandir(); ficha(); sistemas(); pintar();
  const c = s.camera; if (Array.isArray(c) && c.length === 6 && c.every(x => Number.isFinite(x) && Math.abs(x) < 10)) voar(V(...c.slice(3)), V(...c.slice(0, 3)));
}

/* ---------- laço ---------- */
function alcance() { const d = cam.position.distanceTo(orb.target), n = Math.max(.008, (d - 1) * .8), f = d + 2.4; if (Math.abs(n - cam.near) > n * .02) { cam.near = n; cam.far = f; cam.updateProjectionMatrix(); } }
function animarJanelas(dt) { let m = false; const D = tA.image.data; for (const [i, a] of janAlvo) { const k = i * 4 + 3; if (D[k] === a) { if (!a) janAlvo.delete(i); continue; } D[k] = calmo || Math.abs(a - D[k]) < .0002 ? a : D[k] + (a - D[k]) * Math.min(1, dt * 5); m = true; } if (m) { tA.needsUpdate = true; redesenhar(); } }
function quadro(t) {
  const bruto = (t - ultimo) / 1000, dt = Math.min(.05, bruto || .016); ultimo = t;
  if (voo) { voo.t = Math.min(1, voo.t + dt / .7); const k = 1 - Math.pow(1 - voo.t, 3); orb.target.lerpVectors(voo.a0, voo.a1, k); cam.position.lerpVectors(voo.p0, voo.p1, k); if (voo.t >= 1) voo = null; redesenhar(); }
  if (Math.abs(desvio.ax - desvio.x) + Math.abs(desvio.ay - desvio.y) > .3) { const k = calmo ? 1 : Math.min(1, dt * 9); desvio.x += (desvio.ax - desvio.x) * k; desvio.y += (desvio.ay - desvio.y) * k; desviar(); redesenhar(); }
  orb.update(); animarJanelas(dt);
  if (pedir > 0 && !home?.aberta) { pedir--; alcance(); gl.render(cena, cam); rotular(); if (bruto > .05 && bruto < .5) lento++; else lento = Math.max(0, lento - 1); if (lento > 25 && dpr > .8) { dpr *= .8; lento = 0; tamanho(); } } // celular lento: menos resolução
  requestAnimationFrame(quadro);
}

/* ---------- corpo masculino e feminino ---------- */
function ajustarSexo(s) {
  sexo = s; total.set(V(...CAIXA[s][0]), V(...CAIXA[s][1])); for (const k in cont) delete cont[k];
  for (const x of unicas) if (!x.sexo || x.sexo === s) cont[x.e.sis] = (cont[x.e.sis] || 0) + (x.lado === 'P' ? 2 : 1);
  for (const [b, v] of [['sM', 'M'], ['sF', 'F']]) $(b).setAttribute('aria-pressed', v === s); botoesIr();
}
let trocando = false;
async function trocarSexo(s) {
  if (s === sexo) return;
  trocando = true; const antes = sexo; if (est.modo === 'Cir') modo('Dis'); selecionar(null); $('hd').disabled = true;
  tratosDe = ''; for (const b of blocos.splice(0)) { cena.remove(b); b.geometry.dispose(); } prontos.clear(); for (const x of unicas) { x.caixa = x.P = null; } redesenhar();
  est.vidro.clear(); est.vidroTudo = false; volta.length = 0; est.fora.clear(); est.iso = est.so = null; semCorte(); pilha.length = 0; botoesPilha(); ajustarSexo(s); sistemas(); pintar();
  home?.desenhar(); try { irPara('Corpo'); if (!await tudo(qual)) return; guarda.por('atlas-sexo', s); if (est.modo === 'Cor') cortar(); }
  catch (e) { console.error(e); for (const b of blocos.splice(0)) { cena.remove(b); b.geometry.dispose(); } prontos.clear(); ajustarSexo(antes); avisar('Não foi possível abrir este corpo. Recarregue a página.', 8000); throw Error('Não foi possível abrir este corpo. Recarregue a página.'); }
  finally { if (sexo === s || prontos.size === ARQUIVOS.length) { trocando = false; $('hd').disabled = false; } }
}
for (const [b, v] of [['sM', 'M'], ['sF', 'F']]) $(b).onclick = () => trocarSexo(v).catch(() => { });

/* ---------- início ---------- */
let vez = 0, corrida = null; const urgente = new Set(), esperas = new Set();
const pausa = ms => new Promise(r => setTimeout(r, ms));
function tudo(q) { return corrida = carregarTudo(q); }
async function carregarTudo(q) {
  const eu = ++vez, falta = [...ARQUIVOS], N = falta.length; let k = 0;
  while (falta.length) {
    while (home?.aberta && !urgente.size && !home.parado()) await pausa(200); // sem travar quem está rolando a tela inicial
    const [g, nome] = falta.splice(Math.max(0, falta.findIndex(x => urgente.has(x[0]))), 1)[0];
    const diz = n => { if (eu !== vez) return; andou = (k + Math.min(.9, n / (q === 'alta' ? 2.4e6 : 1.1e6))) / N; home?.progresso(andou); for (const e of esperas) e.andar(); if (!home?.aberta) avisar(`Carregando ${nome}: ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB (${k + 1} de ${N})`, 0); };
    diz(0); await carregar(g, q, diz, () => eu === vez); if (eu !== vez) return false; k++; pintar(); for (const e of [...esperas]) e.ver(); await pausa(30);
  }
  home?.progresso(1); if (est.trat.size || est.modo === 'Tra') await carregarTratos(); avisar(''); if (cir) prepararMao(); expandir(); return true;
}
let andou = 0;
// espera os arquivos de que uma parte precisa, com uma tela que dá para cancelar
function quando(grupos, nome) {
  const falta = () => grupos.filter(g => !prontos.has(g)); if (!falta().length) return Promise.resolve(true);
  return new Promise(ok => {
    const fim = v => { esperas.delete(e); urgente.clear(); $('espera').hidden = true; ok(v); }, e = { ver() { if (!falta().length) fim(true); else e.andar(); }, andar() { const n = grupos.length - falta().length; $('esBar').value = Math.max(n / grupos.length, Math.min(.98, andou * ARQUIVOS.length / grupos.length)); }, falhar() { fim(false); } };
    for (const x of [...esperas]) x.falhar(); for (const g of grupos) urgente.add(g); $('esNome').textContent = nome; $('espera').hidden = false; $('esSai').onclick = () => fim(false); $('esSai').focus(); esperas.add(e); e.andar();
  });
}
/* ---------- tela inicial ---------- */
function sairDoInicio() {
  if (!home.aberta) return; folha(null); home.mostrar(false); ficha(); medir(); if (!historia) try { history.pushState({ atlas: 1 }, ''); historia = true; } catch { } // o botão voltar do celular leva de volta à tela inicial
  if (prontos.size < ARQUIVOS.length) avisar('Carregando as outras partes', 0);
}
let historia = false;
function irAoInicio() { if (home.aberta) return; if (document.body.classList.contains('limpa')) limpar(false); folha(null); avisar(''); $('achados').hidden = true; home.mostrar(true); ficha(); }
addEventListener('popstate', () => { historia = false; if (!home || home.aberta) return; if (prova) { try { history.pushState({ atlas: 1 }, ''); historia = true; } catch { } } else irAoInicio(); });
const TODOS = ARQUIVOS.map(x => x[0]), chegar = () => { if (voo) { voo.t = 1; } redesenhar(); };
async function abrir(c, nome) {
  const t = c[0], id = c.slice(1);
  if (c === '!M' || c === '!F') {
    const troca = sexo !== id; if (troca) trocarSexo(id).catch(() => { }); if (!await quando(['ossos', 'musculos', 'pele'], nome)) return; sairDoInicio(); modo('Dis'); $('rest').click(); return chegar(); // começa do corpo inteiro; o desfazer traz o que estava antes
  }
  if (t === '!' || t === '+') {
    if (!await quando(TODOS, nome)) return; sairDoInicio(); if (c === '!cirurgia') { modo('Cir'); return chegar(); } modo('Dis'); $('rest').click();
    if (c === '!teste') { chegar(); return folha('teste'); }
    modo('Tra'); try { await colocar(id); chegar(); } catch (e) { falhaTratos(e); } return;
  }
  const k = conj.get(t === '=' ? '' : c), lista = k ? k.ids : [id], lado = k ? k.lado || null : undefined, grupos = [...new Set(lista.flatMap(x => pecas(x, null)).map(i => unicas[i >> 1].g))];
  if (!await quando(grupos, nome)) return; sairDoInicio(); if (verSo(k ? k.id : id, lado)) { est.so.antes = limpo(); chegar(); }
}

try {
  // quem hospeda o atlas pode pedir conta antes de abrir: o módulo fica fora deste projeto
  const porta = document.querySelector('meta[name=acesso]')?.content, entrada = porta ? await import(porta) : null; await entrada?.liberar();
  dados = await fetch('dados/estruturas.json').then(r => { if (!r.ok) throw Error('dados ' + r.status); return r.json(); });
  for (const e of dados.estruturas) { e.busca = norm([e.pt, e.la, e.en, ...(e.sin || [])].filter(Boolean).join(' ')); E.set(e.id, e); if (e.pai) { if (!filhos.has(e.pai)) filhos.set(e.pai, []); filhos.get(e.pai).push(e.id); } }
  dados.malhas.forEach(([no, id, lado, g, sx], i) => { const un = { i, no, g, e: E.get(id), lado, sexo: sx }; unicas.push(un); porNo.set(no, un); if (!donas.has(id)) donas.set(id, []); donas.get(id).push(un); });
  for (const t of dados.tratamentos) { TRAT.set(t.id, t); let o = [...$('tSel').children].find(x => x.label === t.grupo); if (!o) { o = document.createElement('optgroup'); o.label = t.grupo; $('tSel').append(o); } const p = add(o, 'option', t.nome); p.value = t.id; }
  conj = montarConjuntos(E, norm); ajustarSexo(guarda.ler('atlas-sexo') === 'F' ? 'F' : 'M'); busca = iniciarLista({ E, conj, est, norm, nomeDe, outroNome, tem, verSo, voltarCorpo, folha, aoAbrir, sexo: () => sexo });
  tA = textura(unicas.length * 2); tB = textura(unicas.length); tC = textura(unicas.length); u.uA.value = tA; u.uB.value = tB; u.uC3.value = tC;
  qual = guarda.ler('atlas-qualidade') || (matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 8 ? 'leve' : 'alta'); $('hd').checked = qual === 'alta';
  $('hd').onchange = async () => { qual = $('hd').checked ? 'alta' : 'leve'; guarda.por('atlas-qualidade', qual); $('hd').disabled = true; try { await tudo(qual); } catch { avisar('Não foi possível trocar a qualidade. Recarregue a página.', 8000); } $('hd').disabled = false; };
  cam.position.set(.3, 1, 5); tamanho(); sistemas(); $('hd').disabled = true;
  window.__app = { abrir, irAoInicio, sairDoInicio, get home() { return home; }, TRAT, E, verSo, voltarCorpo, conj, selecao, caixaDe, livre, garantirVisivel, folha, aoAlcance, centrar, transparecer, girar, est, selecionar, modo, irPasso, irPara, pintar, cortar, expandir, tocar, verCorte, estado, aplicar, trocarSexo, colocar, blocos, unicas, prontos, gl, cena, cam, orb, $, fim() { if (voo) { cam.position.copy(voo.p1); orb.target.copy(voo.a1); voo = null; } medir(); desvio.x = desvio.ax; desvio.y = desvio.ay; desviar(); orb.update(); for (let k = 0; k < 60; k++) animarJanelas(.05); alcance(); gl.render(cena, cam); rotular(); } };
  home = iniciarInicio({ E, conj, TRAT, nomeDe, outroNome, tem, guarda, sexo: () => sexo, abrir }); document.body.classList.add('inicio'); $('carga').remove(); $('bCasa').onclick = () => { if (historia) { history.back(); setTimeout(irAoInicio, 200); } else irAoInicio(); }; irPara('Corpo'); if (voo) voo.t = 1; medir(); requestAnimationFrame(quadro); pintar();
  let p = tudo(qual); for (;;) { await p.catch(e => { if (p === corrida) throw e; }); if (p === corrida) break; p = corrida; } $('hd').disabled = false; // a pessoa pode trocar de corpo antes do fim
  iniciarCorpos({ est, estado, aplicar, get sexo() { return sexo; }, nome: id => E.get(id)?.pt || '', folha, assinar: entrada?.assinar });
  ({ notaDe, aoSelecionar } = iniciarFerramentas({ est, E, unicas, gl, cena, cam, tela, guarda, avisar, folha, aoAbrir, ficha, pintar, selecionar, redesenhar, aoAlcance, pecas, nomeDe, outroNome, garantirVisivel, por(f) { prova = f; document.body.classList.toggle('prova', !!f); ficha(); } }));
} catch (err) { console.error(err); const m = 'Não foi possível abrir o modelo 3D. Recarregue a página ou tente em outro navegador.'; if ($('carga')) { $('cMsg').textContent = m; $('cBar').hidden = true; } else { for (const e of [...esperas]) e.falhar(); if (home?.aberta) home.progresso(0, m); else avisar(m, 0); } }
