// Atlas de anatomia 3D — CC BY-SA 4.0
// As malhas são agrupadas em poucos blocos na placa de vídeo. Uma textura guarda o estado de cada
// peça (oculta, normal, fantasma, realce), então mudar uma peça não mexe na geometria.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { iniciarCorpos } from './corpos.js';

const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z);
const COR = { pele: '#d9a283', fascia: '#d8cdb8', musculo: '#a13a33', arteria: '#c4262b', veia: '#3d6fb0', nervo: '#e9c440', encefalo: '#d8b2a0', coracao: '#a3382f', orgao: '#cc9480', linfatico: '#7fa65a', bolsa: '#8fb8c9', articulacao: '#cbbf9e', osso: '#e6dabf', tratamento: '#8f9aa6' };
const ARQUIVOS = [['ossos', 'ossos'], ['musculos', 'músculos'], ['pele', 'pele e fáscias'], ['orgaos', 'órgãos'], ['vasos', 'vasos'], ['nervos', 'nervos e encéfalo'], ['juntas', 'articulações']];
const MODELO = document.querySelector('meta[name=modelo]').content; // ex.: modelo/{q}/{g}.glb
const largo = () => innerWidth >= 860, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
const guarda = { ler(k) { try { return localStorage.getItem(k); } catch { return null; } }, por(k, v) { try { localStorage.setItem(k, v); } catch { } } };

/* ---------- cena ---------- */
const tela = $('tela');
const gl = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: 'high-performance' });
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .01, 10);
cena.add(cam, new THREE.HemisphereLight('#f4fbff', '#5b4638', 1.5));
const luz = (c, i, p) => { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); cam.add(l); l.target.position.set(0, 0, -1); cam.add(l.target); };
luz('#fff6e8', 2.6, [-.8, 1.1, .6]); luz('#cfe8ff', .9, [1.2, -.2, .2]);
const orb = new OrbitControls(cam, tela);
orb.enableDamping = true; orb.dampingFactor = .12; orb.minDistance = .05; orb.maxDistance = 7; orb.zoomToCursor = true;
let pedir = 3, dpr = Math.min(devicePixelRatio || 1, 2), lento = 0, ultimo = 0; // só desenha quando algo muda
const redesenhar = () => { pedir = Math.max(pedir, 3); };
orb.addEventListener('change', redesenhar);
function tamanho() { gl.setPixelRatio(dpr); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); redesenhar(); }
addEventListener('resize', tamanho);
const medirDoca = new ResizeObserver(() => document.documentElement.style.setProperty('--doca', $('doca').offsetHeight + 'px')); medirDoca.observe($('doca'));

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
    const FV = `flat varying vec4 vS;flat varying vec4 vEx;flat varying float vI;varying vec3 vW;varying vec3 vP;`;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float sid;uniform highp sampler2D uA,uB,uC3;uniform float uExp;${FV}
ivec2 em(int i){return ivec2(i%${LARG},i/${LARG});}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
int si=int(sid+.5);int ii=si*2+(modelMatrix[0][0]<0.?1:0);vI=float(ii);vS=texelFetch(uA,em(ii),0);vEx=texelFetch(uC3,em(si),0);vec4 de=texelFetch(uB,em(si),0);
vP=position;vW=(modelMatrix*vec4(position,1.)).xyz;transformed+=de.xyz*de.w*uExp;`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
if(${fantasma ? 'vS.r<1.5' : 'abs(vS.r-1.)>.5'})gl_Position=vec4(2.,2.,2.,1.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${FV}uniform vec3 uC,uU,uV;uniform vec2 uAmp;uniform float uTampa,uPick,uJL;float borda=1.;float alt=0.;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if(vEx.a<-.5)roughnessFactor=.3;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if(vEx.a>-.5&&vW.y<(vW.x<0.?uAmp.x:uAmp.y))discard;
if(vS.a>0.){vec3 d=vW-uC;float t=dot(d,uU)/uJL;if(abs(t)<1.&&length(d)<.06){borda=abs(dot(d,uV))-vS.a*sqrt(1.-t*t);if(borda<0.)discard;}}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if(vEx.a>0.){vec3 a=vEx.xyz,e=normalize(abs(a.y)<.9?cross(a,vec3(0,1,0)):cross(a,vec3(1,0,0))),g=cross(a,e);
vec3 q=vec3(dot(vP,e)*1100.+6.*n3(vP*60.),dot(vP,g)*1100.,dot(vP,a)*45.);float perto=1./(1.+pow(length(fwidth(q.xy)),2.));
float s=n3(q)*.65+n3(q*vec3(2.3,2.3,1.5))*.35,carne=clamp((vColor.r-vColor.g)/max(vColor.r,.01)*1.2,.25,1.);
diffuseColor.rgb*=mix(1.,mix(.55,1.4,s),perto*vEx.a*carne);diffuseColor.rgb*=.86+.28*n3(vP*vec3(70.,35.,70.));alt=s*perto*vEx.a*carne*.00022;}
else if(vEx.a>-.5)diffuseColor.rgb*=.9+.2*n3(vP*90.);
if(borda<.0022)diffuseColor.rgb=mix(vec3(.45,.03,.03),diffuseColor.rgb,smoothstep(.0004,.0022,borda));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(vEx.a>0.){vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);normal=normalize(abs(dt)*normal+sign(dt)*(dFdx(alt)*r1+dFdy(alt)*r2));}`)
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
async function carregar(g, q, aoAndar) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await baixar(MODELO.replace('{q}', (sexo === 'F' ? 'f-' : '') + q).replace('{g}', g), aoAndar), '');
  gltf.scene.updateMatrixWorld(true); const lotes = new Map(), v = V(0, 0, 0);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return; let no = o; while (no && !porNo.has(no.name)) no = no.parent; if (!no) return;
    const un = porNo.get(no.name), A = o.geometry.attributes, n = A.position.count, P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), cx = new THREE.Box3();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(o.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; cx.expandByPoint(v); N[i * 4] = A.normal.getX(i) * 127; N[i * 4 + 1] = A.normal.getY(i) * 127; N[i * 4 + 2] = A.normal.getZ(i) * 127; C[i * 4] = A.color.getX(i) * 255; C[i * 4 + 1] = A.color.getY(i) * 255; C[i * 4 + 2] = A.color.getZ(i) * 255; C[i * 4 + 3] = 255; }
    un.caixa = cx; un.P = P; const c = cx.getCenter(V(0, 0, 0)), chave = un.e.sis + regiao(c) + (un.lado === 'P');
    const d = radial(c), i = un.i; tB.image.data.set([d.x, d.y, d.z, .04 + .026 * (8 - un.e.cam)], i * 4);
    const ex = un.e.sis === 'musculo' || un.e.sis === 'coracao' ? eixoPrincipal(P) : V(0, 1, 0); tC.image.data.set([ex.x, ex.y, ex.z, un.e.sis === 'musculo' ? 1 : un.e.sis === 'coracao' ? .6 : un.e.sis === 'fascia' && !/omentum|pleura/.test(un.e.id) ? .35 : un.e.sis === 'tratamento' ? -1 : 0], i * 4);
    if (un.e.sis === 'fascia' && tC.image.data[i * 4 + 3]) { const f = eixoPrincipal(P); tC.image.data.set([f.x, f.y, f.z], i * 4); }
    if (!lotes.has(chave)) lotes.set(chave, []); lotes.get(chave).push({ un, P, N, C, I: o.geometry.index.array, n }); o.geometry.dispose();
  });
  for (const [chave, L] of lotes) {
    const nv = L.reduce((a, l) => a + l.n, 0), ni = L.reduce((a, l) => a + l.I.length, 0), P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), S = new Float32Array(nv), I = new Uint32Array(ni); let a = 0, b = 0; const cx = new THREE.Box3();
    for (const l of L) { P.set(l.P, a * 3); N.set(l.N, a * 4); C.set(l.C, a * 4); S.fill(l.un.i, a, a + l.n); for (let k = 0; k < l.I.length; k++) I[b + k] = l.I[k] + a; l.un.P = P.subarray(a * 3, (a + l.n) * 3); a += l.n; b += l.I.length; cx.union(l.un.caixa); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); geo.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); geo.setAttribute('sid', new THREE.BufferAttribute(S, 1)); geo.setIndex(new THREE.BufferAttribute(I, 1));
    geo.boundingBox = cx.clone(); geo.boundingSphere = cx.getBoundingSphere(new THREE.Sphere()); const raio0 = geo.boundingSphere.radius;
    for (const esp of chave.endsWith('true') ? [1, -1] : [1]) for (const f of [false, true]) { const m = new THREE.Mesh(geo, f ? fantasma : opaco); m.scale.x = esp; m.renderOrder = f ? 2 : 0; m.userData = { g, f, ids: L.map(l => l.un.i * 2 + (esp < 0 ? 1 : 0)), raio0 }; m.visible = false; m.updateMatrixWorld(); cena.add(m); blocos.push(m); }
  }
  tB.needsUpdate = tC.needsUpdate = true; prontos.add(g);
}
const prontos = new Set(); let qual = 'leve';

/* ---------- estado ---------- */
const est = { fora: new Set(), prof: 3, iso: null, sel: null, lado: null, des: false, sis: new Set(), modo: 'Dis', passo: 0, trat: new Map() }, pilha = [];
const guardar = () => { pilha.push({ fora: new Set(est.fora), prof: est.prof, trat: new Map(est.trat), iso: est.iso && new Set(est.iso) }); if (pilha.length > 60) pilha.shift(); $('desf').disabled = false; };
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
  const sel = new Set(est.sel ? pecas(est.sel, est.lado) : []), D = tA.image.data, tr = efeitos(); temFantasma = false;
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
      if (tr.vidro.has(i) && !foco) fan = true;
    }
    if (cir && e.sis === 'tratamento') ver = false; if (fan && (e.sis === 'pele' || e.sis === 'fascia') && !cir) ver = false;
    if (VIDRO.test(e.id) && !foco && ver) { fan = true; }
    D[i * 4] = !ver ? 0 : fan ? (e.sis === 'osso' || tr.vidro.has(i) || VIDRO.test(e.id) ? 3 : 2) : 1; if (ver && fan) temFantasma = true;
    D[i * 4 + 1] = foco; D[i * 4 + 2] = cor; if (jan || janAlvo.has(i)) janAlvo.set(i, jan);
  }
  tA.needsUpdate = true;
  for (const b of blocos) { const { f, ids } = b.userData; b.visible = ids.some(i => { const r = D[i * 4]; return f ? r > 1.5 : r === 1; }); }
  $('pNome').textContent = dados.camadas[est.prof]; $('prof').value = est.prof; $('prof').setAttribute('aria-valuetext', dados.camadas[est.prof]);
  $('aDes').setAttribute('aria-pressed', est.des); $('aIso').setAttribute('aria-pressed', !!est.iso); redesenhar();
}

/* ---------- câmera ---------- */
let voo = null;
function voar(alvo, pos) { voo = { a0: orb.target.clone(), p0: cam.position.clone(), a1: alvo.clone(), p1: pos.clone(), t: calmo ? 1 : 0 }; redesenhar(); }
const rodape = () => $('doca').offsetHeight + 20 + (!largo() && !$('ficha').hidden && est.modo !== 'Cir' ? $('ficha').offsetHeight + 8 : 0);
function enquadrar(caixa, dir, folga = 1.25) {
  if (caixa.isEmpty()) return; const c = caixa.getCenter(V(0, 0, 0)), s = caixa.getSize(V(0, 0, 0)), baixo = rodape(), tg = Math.tan(cam.fov * Math.PI / 360);
  const livre = Math.max(.25, 1 - (baixo + 72) / innerHeight), prof = Math.abs(dir.y) > .7, d = Math.max((prof ? s.z : s.y) / 2 / tg / livre, (Math.abs(dir.x) > .7 ? s.z : s.x) / 2 / tg / cam.aspect / (largo() ? .6 : .92), .1) * folga;
  c.y -= (baixo - 72) / innerHeight * d * tg; voar(c, c.clone().addScaledVector(dir, d));
}
const caixaPeca = i => { const b = unicas[i >> 1].caixa; return !b ? new THREE.Box3() : i & 1 ? new THREE.Box3(V(-b.max.x, b.min.y, b.min.z), V(-b.min.x, b.max.y, b.max.z)) : b.clone(); };
const caixaDe = ids => { const b = new THREE.Box3(); for (const i of ids) b.union(caixaPeca(i)); return b; };
const frente = () => cam.position.clone().sub(orb.target).normalize();
const IRM = { Corpo: [[-.35, 0, -.14], [.35, 1.76, .14], [.1, .03, 1]], Costas: [[-.35, 0, -.14], [.35, 1.76, .14], [-.1, .03, -1]], Cabeça: [[-.1, 1.48, -.1], [.1, 1.76, .1], [.45, .1, 1]], Tórax: [[-.2, 1.12, -.1], [.2, 1.5, .1], [.1, .05, 1]], Abdome: [[-.18, .84, -.1], [.18, 1.18, .1], [.1, .05, 1]], Dentes: [[-.034, 1.5, .03], [.034, 1.56, .09], [-.3, .04, 1]], Mão: [[-.36, .66, 0], [-.2, .9, .1], [-.1, .05, 1]], Joelho: [[-.16, .36, -.06], [-.02, .62, .08], [-.5, .05, 1]], Pé: [[-.17, 0, -.1], [-.03, .16, .16], [-1, .5, .9]] };
const IRF = { Corpo: [[-.47, 0, -.2], [.47, 1.67, .09], [.1, .03, 1]], Costas: [[-.47, 0, -.2], [.47, 1.67, .09], [-.1, .03, -1]], Cabeça: [[-.1, 1.42, -.15], [.1, 1.67, .06], [.45, .1, 1]], Tórax: [[-.19, 1.07, -.15], [.19, 1.42, .06], [.1, .05, 1]], Abdome: [[-.17, .8, -.15], [.17, 1.1, .06], [.1, .05, 1]], Pelve: [[-.15, .73, -.18], [.15, .97, .02], [.2, .25, 1]], Dentes: [[-.037, 1.465, 0], [.037, 1.525, .055], [-.3, .04, 1]], Mão: [[-.48, .73, -.06], [-.34, .93, .02], [-.1, .05, 1]], Joelho: [[-.2, .34, -.11], [-.08, .55, 0], [-.5, .05, 1]], Pé: [[-.2, 0, -.17], [-.1, .14, .1], [-1, .5, .9]] };
const IR = () => sexo === 'F' ? IRF : IRM;
function irPara(k) { const [a, b, d] = IR()[k] || IR().Corpo; enquadrar(new THREE.Box3(V(...a), V(...b)), V(...d).normalize(), 1.06); }

/* ---------- ficha ---------- */
const add = (pai, tag, txt, cls) => { const x = document.createElement(tag); if (txt) x.textContent = txt; if (cls) x.className = cls; pai.append(x); return x; };
function ficha() {
  const e = est.sel && E.get(est.sel); $('ficha').hidden = !e; if (!e) return;
  $('fNome').textContent = e.pt; $('fLat').textContent = e.la || e.en || ''; const L = $('lados'); L.replaceChildren(); L.hidden = !temLados(est.sel);
  for (const [v, n] of [['D', 'Direito'], ['E', 'Esquerdo'], [null, 'Os dois']]) { const b = add(L, 'button', n); b.setAttribute('aria-pressed', est.lado === v); b.onclick = () => { est.lado = v; ficha(); pintar(); }; }
  const alvo = $('texto'), dono = e.txt || !e.pai ? e : E.get(e.pai), t = dono.txt || {}; alvo.replaceChildren(); const dl = add(alvo, 'dl');
  if (dono !== e) add(dl, 'dd', 'Faz parte de: ' + dono.pt + '.'); else if (e.pai) { const d = add(dl, 'dd', '', 'r'); add(d, 'button', 'Faz parte de: ' + E.get(e.pai).pt).onclick = () => selecionar(e.pai, est.lado, true); }
  if (t.descricao) add(dl, 'dd', t.descricao); if (t.descricao_en) { add(dl, 'dt', 'Em inglês, da Wikipedia'); add(dl, 'dd', t.descricao_en).lang = 'en'; }
  for (const [k, n] of [['origem', 'Origem'], ['insercao', 'Inserção'], ['acao', 'Ação'], ['raizes', 'Inervação e raízes']]) if (t[k]) { add(dl, 'dt', n); add(dl, 'dd', t[k]); }
  const g = {}; for (const [r, id, ob] of dono.rel || []) (g[r] ||= []).push([id, ob]);
  for (const r in g) { add(dl, 'dt', r[0].toUpperCase() + r.slice(1)); const d = add(dl, 'dd', '', 'r'); for (const [id, ob] of g[r].filter(x => tem(x[0]))) add(d, 'button', E.get(id).pt + (ob ? ' (' + ob + ')' : '')).onclick = () => selecionar(id, est.lado, true); }
  add(alvo, 'p', (dono.txt ? t.descricao_en ? 'Texto sem tradução nem revisão.' : 'Texto em rascunho, sem revisão de anatomista.' : 'Descrição ainda não escrita.') + (e.ta2 ? ' TA2 nº ' + e.ta2 + '.' : ''), 'n');
}
function selecionar(id, lado = null, ir = false) {
  est.sel = id; est.lado = id && temLados(id) ? lado : null; if (!id) est.des = false;
  if (id && ir && !cir) { for (const i of pecas(id, est.lado)) { const e = unicas[i >> 1].e; est.fora.delete(i); if (e.cam < est.prof) est.prof = e.cam; est.sis.delete(e.sis); est.iso?.add(i); } est.des = true; }
  ficha(); sistemas(); pintar(); if (ir && id && !cir) enquadrar(caixaDe(pecas(id, est.lado)), frente(), 1.3);
}
const retirar = () => { if (!est.sel) return; guardar(); pecas(est.sel, est.lado).forEach(p => est.fora.add(p)); selecionar(null); };
const isolar = () => { if (!est.sel) return; guardar(); est.iso = est.iso ? null : new Set(pecas(est.sel, est.lado)); est.des = false; pintar(); if (est.iso) enquadrar(caixaDe([...est.iso]), frente(), 1.35); };
const desfazer = () => { const p = pilha.pop(); if (!p) return; Object.assign(est, p); painelTrat(); $('desf').disabled = !pilha.length; pintar(); };
function sistemas() {
  const c = $('sis'); c.replaceChildren();
  for (const [id, nome] of dados.sistemas) { const l = add(c, 'label'), k = add(l, 'input'), i = add(l, 'i'); add(l, 'span', nome); add(l, 'b', String(cont[id] || 0)); k.type = 'checkbox'; k.id = 'sis-' + id; k.checked = !est.sis.has(id); i.style.background = COR[id]; k.onchange = () => { k.checked ? est.sis.delete(id) : est.sis.add(id); pintar(); }; }
}
const cont = {};

/* ---------- corte e expansão ---------- */
let sentido = -1; const CAIXA = { M: [[-.34, 0, -.15], [.34, 1.76, .15]], F: [[-.5, 0, -.23], [.5, 1.67, .11]] }, total = new THREE.Box3(V(-.34, 0, -.15), V(.34, 1.76, .15));
function cortar() {
  const v = +$('corte').value, ax = $('plano').value, on = v > 0, n = V(0, 0, 0); n[ax] = sentido; const f = sentido < 0 ? 1 - v / 100 : v / 100;
  planoCorte.normal.copy(n); planoCorte.constant = -sentido * (total.min[ax] + (total.max[ax] - total.min[ax]) * f); u.uTampa.value = on ? 1 : 0; gl.clippingPlanes = on ? [planoCorte] : [];
  $('cNome').textContent = on ? v + '%' : 'Sem corte'; redesenhar();
}
function verCorte() { const n = planoCorte.normal, b = total.clone(), ax = $('plano').value, c = -planoCorte.constant * n[ax]; if (ax === 'y') { b.min.y = c - .05; b.max.y = c + .05; b.min.x = -.2; b.max.x = .2; } enquadrar(b, V(ax === 'x' ? 0 : .25, ax === 'y' ? 0 : .06, ax === 'z' ? 0 : ax === 'x' ? .35 : .6).addScaledVector(n, -1).normalize(), ax === 'y' ? 1.3 : 1.05); }
const EIXOM = [[[0, 1.68, 0], [0, 1.45, -.02], [0, .95, -.02]], [[-.16, 1.39, 0], [-.22, 1.09, 0], [-.262, .86, .02], [-.28, .72, .06]], [[-.085, .9, 0], [-.085, .48, .01], [-.09, .08, -.02], [-.1, .02, .1]]].map(l => l.map(p => V(...p)));
const EIXOF = [[[0, 1.6, -.05], [0, 1.39, -.09], [0, .9, -.09]], [[-.158, 1.35, -.088], [-.26, 1.09, -.06], [-.37, .9, -.03], [-.43, .78, -.02]], [[-.13, .82, -.08], [-.135, .43, -.07], [-.135, .08, -.1], [-.14, .02, .03]]].map(l => l.map(p => V(...p)));
function radial(c) { const EIXOS = sexo === 'F' ? EIXOF : EIXOM; const esq = c.x > 0 ? -1 : 1, k = V(c.x * esq, c.y, c.z), l = new THREE.Line3(), q = V(0, 0, 0), p = V(0, 0, 0); let m = 1e9; for (const L of EIXOS) for (let i = 0; i < L.length - 1; i++) { l.set(L[i], L[i + 1]); l.closestPointToPoint(k, true, q); const d = q.distanceToSquared(k); if (d < m) { m = d; p.copy(q); } } const d = k.sub(p); d.x *= esq; return d.multiplyScalar(1 / Math.max(d.length(), .02)); }
function expandir() { u.uExp.value = $('expl').value / 100 * 1.6; $('eNome').textContent = $('expl').value + '%'; for (const b of blocos) b.geometry.boundingSphere.radius = b.userData.raio0 + u.uExp.value * .3; redesenhar(); }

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
  $('cPasso').textContent = `${R.titulo} · passo ${est.passo + 1} de ${R.passos.length}`; $('cTit').textContent = p.t; $('cTxt').textContent = p.x; $('cAv').textContent = R.aviso; $('ant').disabled = est.passo === 0; $('prox').disabled = fechar; limparRotulos();
  for (const [tipo, id] of p.acoes || []) if (tipo === 'destacar' || tipo === 'preservar') {
    const un = donas.get(id)[0], P = un.P, alvo = mao.c.clone().addScaledVector(mao.u, PONTA[id] ?? .004); if (!P) continue; let b = 1e9; const pt = V(0, 0, 0);
    for (let k = 0; k < P.length; k += 3) { const d = (P[k] - alvo.x) ** 2 + (P[k + 1] - alvo.y) ** 2 + (P[k + 2] - alvo.z) ** 2; if (d < b) { b = d; pt.set(P[k], P[k + 1], P[k + 2]); } }
    const en = E.get(id), nome = (en.pai ? E.get(en.pai) : en).pt.replace(/^Músculo /, ''); rot.push({ el: add($('rotulos'), 'div', nome[0].toUpperCase() + nome.slice(1), tipo === 'preservar' ? 'p' : ''), pt });
  }
  const d = p.cam.dist * 1.55 * Math.max(1, .7 / cam.aspect), c = mao.c.clone().addScaledVector(mao.u, .006), dir = mao.n.clone().addScaledVector(mao.v, .18).addScaledVector(mao.u, -.12).normalize(); pintar();
  c.y -= (rodape() - 72) / innerHeight * d * Math.tan(cam.fov * Math.PI / 360); voar(c, c.clone().addScaledVector(dir, d));
}
const limparRotulos = () => { rot.splice(0).forEach(r => r.el.remove()); $('fios').replaceChildren(); };
function rotular() {
  if (!rot.length) return; const w = innerWidth, usados = [], fios = [];
  for (const r of rot) {
    const p = r.pt.clone().project(cam); let x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * innerHeight; const px = x, py = y, lw = r.el.offsetWidth; x = x > w / 2 ? Math.min(w - lw - 12, x + 70) : Math.max(12, x - lw - 70);
    if (!largo() && rot.length > 2) { x = 12; y = 86 + usados.length * 31; } else for (const q of usados) if (Math.abs(q.y - y) < 30 && x < q.x + q.w && q.x < x + lw) y = q.y + 31;
    usados.push({ x, y, w: lw }); fios.push(`M${px} ${py}L${x > px ? x : Math.min(px, x + lw)} ${y}M${px - 3} ${py}a3 3 0 1 0 6 0a3 3 0 1 0-6 0`); r.el.style.transform = `translate(${x}px,${y - 14}px)`;
  }
  $('fios').innerHTML = `<path d="${fios.join('')}" fill="none" stroke="#000" stroke-width="4"/><path d="${fios.join('')}" fill="#fff" stroke="#fff" stroke-width="1.5"/>`;
}

/* ---------- toque: desenha 1 pixel com o número da peça no lugar da cor ---------- */
const alvoPick = new THREE.WebGLRenderTarget(1, 1), px = new Uint8Array(4); let ini = null, dedos = 0;
function tocar(x, y) {
  const W = innerWidth, H = innerHeight, vis = blocos.map(b => b.visible); u.uPick.value = 1; cam.setViewOffset(W, H, x, y, 1, 1); gl.setRenderTarget(alvoPick); const c0 = gl.getClearAlpha(); gl.setClearAlpha(0); let id = -1;
  for (const f of [false, true]) { if (f && !temFantasma) break; blocos.forEach((b, k) => { b.visible = vis[k] && b.userData.f === f; }); gl.clear(); gl.render(cena, cam); gl.readRenderTargetPixels(alvoPick, 0, 0, 1, 1, px); id = px[0] + px[1] * 256 - 1; if (id >= 0) break; }
  blocos.forEach((b, k) => { b.visible = vis[k]; }); gl.setRenderTarget(null); gl.setClearAlpha(c0); cam.clearViewOffset(); u.uPick.value = 0; redesenhar(); return id;
}
tela.addEventListener('pointerdown', e => { dedos++; ini = dedos > 1 ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; voo = null; });
const solta = () => { dedos = Math.max(0, dedos - 1); }; tela.addEventListener('pointercancel', solta);
tela.addEventListener('pointerup', e => { solta(); if (!ini || Math.hypot(e.clientX - ini.x, e.clientY - ini.y) > 7 || performance.now() - ini.t > 600) return; $('achados').hidden = true; const i = tocar(e.clientX, e.clientY); i < 0 ? selecionar(null) : selecionar(unicas[i >> 1].e.id, ladoDe(i)); });

/* ---------- interface ---------- */
$('aDes').onclick = () => { est.des = !est.des; pintar(); }; $('aIso').onclick = isolar; $('aRet').onclick = retirar;
$('aMais').onclick = () => { const t = $('texto'); t.hidden = !t.hidden; $('aMais').setAttribute('aria-pressed', !t.hidden); };
$('fechar').onclick = () => selecionar(null); $('desf').onclick = desfazer;
$('rest').onclick = () => { guardar(); est.fora.clear(); est.sis.clear(); est.prof = 3; est.iso = null; est.trat.clear(); painelTrat(); selecionar(null); irPara('Corpo'); };
let arrasto = false; $('prof').oninput = e => { if (!arrasto) { guardar(); arrasto = true; } est.prof = +e.target.value; pintar(); }; $('prof').onchange = () => { arrasto = false; };
$('corte').oninput = cortar; $('plano').onchange = () => { cortar(); verCorte(); }; $('inv').onclick = () => { sentido *= -1; $('corte').value = 100 - $('corte').value; cortar(); verCorte(); }; $('expl').oninput = expandir;
$('ant').onclick = () => irPasso(est.passo - 1); $('prox').onclick = () => irPasso(est.passo + 1);
$('bCam').onclick = () => { $('corpos').hidden = true; const p = $('camadas'); p.hidden = !p.hidden; $('bCam').setAttribute('aria-pressed', !p.hidden); };
const botoesIr = () => { $('ir').replaceChildren(); for (const k in IR()) add($('ir'), 'button', k).onclick = () => { if (est.modo === 'Cir') modo('Dis'); if (k === 'Dentes') { guardar(); est.prof = 8; est.iso = null; pintar(); } irPara(k); if (!largo()) $('bCam').click(); }; };
for (const [a, t] of [['tTodos', true], ['tNada', false]]) $(a).onclick = () => { est.sis = new Set(t ? [] : dados.sistemas.map(s => s[0]).filter(s => s !== 'osso')); sistemas(); pintar(); };
function modo(m) {
  const era = est.modo; if (m === 'Cir' && prontos.size < ARQUIVOS.length) { $('aviso').hidden = false; $('aviso').textContent = 'A demonstração abre assim que todos os sistemas carregarem.'; return; }
  est.modo = m; document.body.classList.toggle('cir', m === 'Cir'); for (const b of document.querySelectorAll('#abas button')) b.setAttribute('aria-selected', b.dataset.m === m); for (const k of ['Dis', 'Cor', 'Exp', 'Tra', 'Cir']) $('m' + k).hidden = k !== m; if (m === 'Tra') { painelTrat(); carregarTratos().catch(falhaTratos); }
  if (era === 'Cir' && m !== 'Cir') { cir = null; limparRotulos(); pintar(); if (m !== 'Cor') irPara('Corpo'); }
  if (m === 'Cir') { $('corte').value = 0; cortar(); $('expl').value = 0; expandir(); est.sel = null; est.des = false; ficha(); prepararMao(); irPasso(0); } else if (m === 'Cor' && era !== 'Cor') { if ($('corte').value === '0') $('corte').value = 27; cortar(); verCorte(); }
}
for (const b of document.querySelectorAll('#abas button')) b.onclick = () => modo(b.dataset.m);
$('q').oninput = () => {
  const q = norm($('q').value.trim()), c = $('achados'); c.replaceChildren(); c.hidden = q.length < 2; if (c.hidden) return; const pal = q.split(/\s+/);
  const nota = e => { const n = norm(e.pt); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(' ' + q) ? 2 : e.busca.includes(q) ? 3 : pal.every(w => e.busca.includes(w)) ? 4 : 9; };
  const r = [...E.values()].filter(e => tem(e.id) && (e.sis !== 'tratamento' || [...TRAT.values()].some(t => t.peca.includes(e.id)))).map(e => [e, nota(e)]).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1] || !!a[0].pai - !!b[0].pai || a[0].pt.length - b[0].pt.length).slice(0, 14);
  for (const [e] of r) { const b = add(c, 'button', e.pt); add(b, 'small', e.la || e.en || ''); b.onclick = () => { c.hidden = true; $('q').value = ''; $('q').blur(); if (est.modo === 'Cir') modo('Dis'); e.sis === 'tratamento' ? (modo('Tra'), colocar([...TRAT.values()].find(t => t.peca.includes(e.id)).id).then(() => selecionar(e.id)).catch(falhaTratos)) : selecionar(e.id, null, true); }; }
  if (!r.length) add(c, 'p', 'Nada encontrado. Tente outro nome ou parte dele.').style.padding = '8px 10px';
};
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; const k = e.key.toLowerCase();
  if (k === 'escape') selecionar(null); else if (k === 'r') retirar(); else if (k === 'i') isolar(); else if (k === 'd' && est.sel) $('aDes').click(); else if (k === 'z') desfazer(); else if (k === '/') { e.preventDefault(); $('q').focus(); } else if (cir && k === 'arrowright') irPasso(est.passo + 1); else if (cir && k === 'arrowleft') irPasso(est.passo - 1);
});

/* ---------- próteses, órteses e odontologia ---------- */
let tratosDe = '', tratosVem = null, ladoTrat = 'D';
const falhaTratos = e => { console.error(e); $('aviso').hidden = false; $('aviso').textContent = e.message?.startsWith('Espere') ? e.message : 'Não foi possível carregar as próteses e aparelhos. Tente de novo.'; };
async function carregarTratos() { // baixa só quando a pessoa usa
  const k = sexo + qual; if (tratosDe === k) return tratosVem; if (prontos.size < ARQUIVOS.length) throw Error('Espere o corpo terminar de carregar.');
  for (const b of blocos.filter(b => b.userData.g === 'tratos')) { cena.remove(b); b.geometry.dispose(); blocos.splice(blocos.indexOf(b), 1); } tratosDe = k;
  return tratosVem = carregar('tratos', qual).then(() => { prontos.delete('tratos'); expandir(); pintar(); }, e => { tratosDe = ''; throw e; });
}
async function colocar(id) {
  const t = TRAT.get(id); await carregarTratos(); if (!t) return; guardar(); est.trat.set(id, t.lados ? ladoTrat : 'A'); est.iso = null; est.prof = t.vista.prof; for (const p of t.peca) for (const i of pecas(p)) est.fora.delete(i); est.sis.delete('tratamento');
  $('tSel').value = id; selecionar(null); painelTrat(); const d = V(...t.vista.dir); if (t.lados && ladoTrat === 'E') d.x *= -1; enquadrar(caixaDe(t.foco.flatMap(x => pecas(x, t.lados && ladoTrat !== 'A' ? ladoTrat : null))), d.normalize(), 1.3);
}
function painelTrat() {
  const t = TRAT.get($('tSel').value), on = t && est.trat.get(t.id); $('tBot').textContent = on ? 'Retirar' : 'Colocar'; $('tBot').disabled = !t; $('tLado').hidden = !t?.lados; $('tTxt').textContent = t ? t.texto : 'Escolha uma prótese, órtese ou aparelho para ver no corpo.';
  if (on && on !== 'A') ladoTrat = on; $('tLado').value = ladoTrat; const n = est.trat.size - (on ? 1 : 0); $('tMais').textContent = n ? `Também no corpo: ${[...est.trat.keys()].filter(k => k !== t?.id).map(k => TRAT.get(k).nome).join(', ')}.` : '';
}
$('tSel').onchange = () => { const id = $('tSel').value; painelTrat(); if (id && !est.trat.has(id)) colocar(id).catch(falhaTratos); };
$('tLado').onchange = () => { ladoTrat = $('tLado').value; if (est.trat.has($('tSel').value)) colocar($('tSel').value).catch(falhaTratos); };
$('tBot').onclick = () => { const id = $('tSel').value; if (est.trat.has(id)) { guardar(); est.trat.delete(id); selecionar(null); painelTrat(); } else colocar(id).catch(falhaTratos); };

/* ---------- salvar e abrir um corpo ---------- */
// as peças são guardadas pelo nome da estrutura e pelo lado, para continuar valendo se o modelo mudar
const paraNomes = c => [...new Set([...c].map(i => unicas[i >> 1].e.id + '/' + (ladoDe(i) || '')))];
const deNomes = l => { const r = new Set(); for (const n of Array.isArray(l) ? l : []) { const [id, lado] = String(n).split('/'); for (const un of donas.get(id) || []) for (const i of [un.i * 2, un.i * 2 + 1]) if (existe(i) && (ladoDe(i) || '') === lado) r.add(i); } return r; };
const num = (x, a, b, p) => Number.isFinite(+x) && x !== null ? Math.min(b, Math.max(a, +x)) : p;
const estado = () => ({ v: 1, sexo, prof: est.prof, fora: paraNomes(est.fora), iso: est.iso && paraNomes(est.iso), sis: [...est.sis], sel: est.sel, lado: est.lado, des: est.des, corte: { eixo: $('plano').value, pos: +$('corte').value, sentido }, expansao: +$('expl').value, trat: [...est.trat], camera: [...(voo ? voo.p1 : cam.position), ...(voo ? voo.a1 : orb.target)].map(x => +x.toFixed(4)) });
async function aplicar(s) {
  if (!s || s.v !== 1) throw Error('Este corpo foi salvo por uma versão mais nova do atlas.'); if (prontos.size < ARQUIVOS.length || trocando) throw Error('Espere o corpo terminar de carregar.'); await trocarSexo(s.sexo === 'F' ? 'F' : 'M'); if (est.modo === 'Cir') modo('Dis'); guardar();
  est.prof = Math.round(num(s.prof, 0, 8, 3)); est.fora = deNomes(s.fora); est.iso = s.iso ? deNomes(s.iso) : null; est.sis = new Set((s.sis || []).filter(x => COR[x])); est.sel = E.has(s.sel) && tem(s.sel) ? s.sel : null; est.lado = est.sel && (s.lado === 'D' || s.lado === 'E') ? s.lado : null; est.des = !!s.des && !!est.sel;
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
  orb.update(); animarJanelas(dt);
  if (pedir > 0) { pedir--; alcance(); gl.render(cena, cam); rotular(); if (bruto > .05 && bruto < .5) lento++; else lento = Math.max(0, lento - 1); if (lento > 25 && dpr > .8) { dpr *= .8; lento = 0; tamanho(); } } // celular lento: menos resolução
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
  if (s === sexo || trocando) return; if (prontos.size < ARQUIVOS.length) { $('aviso').hidden = false; $('aviso').textContent = 'Espere o corpo terminar de carregar para trocar.'; return; }
  trocando = true; const antes = sexo; if (est.modo === 'Cir') modo('Dis'); selecionar(null); $('hd').disabled = $('sM').disabled = $('sF').disabled = true;
  tratosDe = ''; for (const b of blocos.splice(0)) { cena.remove(b); b.geometry.dispose(); } prontos.clear(); for (const x of unicas) { x.caixa = x.P = null; } redesenhar();
  est.fora.clear(); est.iso = null; pilha.length = 0; $('desf').disabled = true; ajustarSexo(s); sistemas(); pintar();
  try { irPara('Corpo'); await tudo(qual, false); guarda.por('atlas-sexo', s); if (est.modo === 'Cor') cortar(); }
  catch (e) { console.error(e); for (const b of blocos.splice(0)) { cena.remove(b); b.geometry.dispose(); } prontos.clear(); ajustarSexo(antes); $('aviso').hidden = false; $('aviso').textContent = 'Não foi possível abrir este corpo. Recarregue a página.'; throw Error('Não foi possível abrir este corpo. Recarregue a página.'); }
  finally { trocando = false; $('hd').disabled = $('sM').disabled = $('sF').disabled = false; }
}
for (const [b, v] of [['sM', 'M'], ['sF', 'F']]) $(b).onclick = () => trocarSexo(v).catch(() => { });

/* ---------- início ---------- */
async function tudo(q, primeira) {
  let k = 0; const N = ARQUIVOS.length;
  for (const [g, nome] of ARQUIVOS) {
    const diz = n => { const s = `Carregando ${nome}: ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`; if ($('carga')) { $('cMsg').textContent = s; $('cBar').value = k / 3 * 100; } else { $('aviso').hidden = false; $('aviso').textContent = `${s} (${k + 1} de ${N})`; } };
    diz(0); if (!primeira) for (const b of blocos.filter(b => b.userData.g === g)) { cena.remove(b); b.geometry.dispose(); blocos.splice(blocos.indexOf(b), 1); }
    await carregar(g, q, diz); k++; pintar();
    if (primeira && k === 3) { irPara('Corpo'); if (voo) { voo.t = 1; } $('carga').remove(); requestAnimationFrame(quadro); } await new Promise(r => setTimeout(r, 30));
  }
  if (est.trat.size || est.modo === 'Tra') await carregarTratos(); $('aviso').hidden = true; if (cir) prepararMao(); expandir();
}
try {
  dados = await fetch('dados/estruturas.json').then(r => { if (!r.ok) throw Error('dados ' + r.status); return r.json(); });
  for (const e of dados.estruturas) { e.busca = norm([e.pt, e.la, e.en, ...(e.sin || [])].filter(Boolean).join(' ')); E.set(e.id, e); if (e.pai) { if (!filhos.has(e.pai)) filhos.set(e.pai, []); filhos.get(e.pai).push(e.id); } }
  dados.malhas.forEach(([no, id, lado, , sx], i) => { const un = { i, no, e: E.get(id), lado, sexo: sx }; unicas.push(un); porNo.set(no, un); if (!donas.has(id)) donas.set(id, []); donas.get(id).push(un); });
  for (const t of dados.tratamentos) { TRAT.set(t.id, t); let o = [...$('tSel').children].find(x => x.label === t.grupo); if (!o) { o = document.createElement('optgroup'); o.label = t.grupo; $('tSel').append(o); } const p = add(o, 'option', t.nome); p.value = t.id; }
  ajustarSexo(guarda.ler('atlas-sexo') === 'F' ? 'F' : 'M');
  tA = textura(unicas.length * 2); tB = textura(unicas.length); tC = textura(unicas.length); u.uA.value = tA; u.uB.value = tB; u.uC3.value = tC;
  qual = guarda.ler('atlas-qualidade') || (matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 8 ? 'leve' : 'alta'); $('hd').checked = qual === 'alta';
  $('hd').onchange = async () => { qual = $('hd').checked ? 'alta' : 'leve'; guarda.por('atlas-qualidade', qual); $('hd').disabled = true; try { await tudo(qual, false); } catch { $('aviso').hidden = false; $('aviso').textContent = 'Não foi possível trocar a qualidade. Recarregue a página.'; } $('hd').disabled = false; };
  cam.position.set(.3, 1, 5); tamanho(); sistemas(); $('hd').disabled = true;
  window.__app = { est, selecionar, modo, irPasso, irPara, pintar, cortar, expandir, tocar, verCorte, estado, aplicar, trocarSexo, colocar, blocos, unicas, prontos, gl, cena, cam, orb, $, fim() { if (voo) { cam.position.copy(voo.p1); orb.target.copy(voo.a1); voo = null; } orb.update(); for (let k = 0; k < 60; k++) animarJanelas(.05); alcance(); gl.render(cena, cam); rotular(); } };
  await tudo(qual, true); $('hd').disabled = false;
  iniciarCorpos({ est, estado, aplicar, get sexo() { return sexo; }, nome: id => E.get(id)?.pt || '' });
} catch (err) { console.error(err); const m = 'Não foi possível abrir o modelo 3D. Recarregue a página ou tente em outro navegador.'; if ($('carga')) { $('cMsg').textContent = m; $('cBar').hidden = true; } else { $('aviso').hidden = false; $('aviso').textContent = m; } }
