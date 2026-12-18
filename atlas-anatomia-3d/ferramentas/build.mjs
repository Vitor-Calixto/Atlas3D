import fs from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
await S.ready;
const modo = process.argv[2] || '', trat = modo.startsWith('tratos'), fem = modo === 'feminino' || modo === 'tratosF', meta = JSON.parse(fs.readFileSync(trat ? modo + '.json' : fem ? 'metaF.json' : 'meta2.json')), raw = fs.readFileSync(trat ? modo + '.bin' : fem ? 'rawF.bin' : 'raw.bin'), ext = fs.readFileSync('extras.bin');
const FINO = new Set(['arteria', 'veia', 'nervo']);
const tri = {}; const stats = {};
for (const q of ['alta', 'leve']) {
  const G = {};
  for (const m of meta) {
    const src = m.arq ? ext : raw, o = src.byteOffset + m.off, cp = (off, n, T) => { const a = src.buffer.slice(src.byteOffset + m.off + off, src.byteOffset + m.off + off + n * 4); return new T(a); };
    const P = cp(0, m.nv * 3, Float32Array), T = cp(m.nv * 12, m.nt * 3, Uint32Array), M = cp(m.nv * 12 + m.nt * 12, m.nt, Uint32Array);
    // normais suaves por posição
    const N = new Float32Array(m.nv * 3);
    for (let i = 0; i < T.length; i += 3) { const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
    // separa vértices por cor
    const cor = m.cores.map(c => c.join()), cid = cor.map(c => cor.indexOf(c)), map = new Map(), VI = [], VC = [], I = new Uint32Array(T.length);
    for (let i = 0; i < T.length; i++) { const c = cid[M[i / 3 | 0]] ?? 0, k = T[i] * 16 + c; let v = map.get(k); if (v === undefined) { v = VI.length; map.set(k, v); VI.push(T[i]); VC.push(c); } I[i] = v; }
    const p = new Float32Array(VI.length * 3); VI.forEach((v, i) => { p[i * 3] = P[v * 3]; p[i * 3 + 1] = P[v * 3 + 1]; p[i * 3 + 2] = P[v * 3 + 2]; });
    const fino = FINO.has(m.sis), pele = m.sis === 'pele';
    let err = trat ? (q === 'alta' ? .00003 : .0001) : q === 'alta' ? (fino ? .00006 : .00012) : fino ? .0002 : .00045; let box = 0; { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i++) { const k = i % 3; a[k] = Math.min(a[k], p[i]); b[k] = Math.max(b[k], p[i]); } box = Math.max(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
    err = Math.min(err, box * .01);
    const alvo = q === 'alta' ? 0 : Math.min(I.length, 9000 * 3);
    let J = I; if (I.length > 600) { [J] = S.simplify(I, p, 3, 0, err, ['ErrorAbsolute', 'LockBorder'].slice(0, pele ? 2 : 1)); if (J.length < 12) J = I; if (q === 'leve' && J.length > alvo) [J] = S.simplify(I, p, 3, alvo, err * 4, ['ErrorAbsolute']); }
    const re = new Map(), K = new Uint32Array(J.length), ord = []; J.forEach((v, i) => { let n = re.get(v); if (n === undefined) { n = ord.length; re.set(v, n); ord.push(v); } K[i] = n; });
    const np = new Float32Array(ord.length * 3), nn = new Float32Array(ord.length * 3), nc = new Uint8Array(ord.length * 4);
    ord.forEach((v, i) => { const s = VI[v] * 3, l = Math.hypot(N[s], N[s + 1], N[s + 2]) || 1, c = m.cores[VC[v]]; for (let k = 0; k < 3; k++) { np[i * 3 + k] = p[v * 3 + k]; nn[i * 3 + k] = N[s + k] / l; nc[i * 4 + k] = c[k]; } nc[i * 4 + 3] = 255; });
    (G[m.grp] ||= []).push({ m, K, np, nn, nc }); if (q === 'alta') tri[m.no] = K.length / 3;
    const st = stats[q + ' ' + m.grp] ||= [0, 0]; st[0]++; st[1] += K.length / 3;
  }
  const dir = (fem ? 'f-' : '') + q; fs.mkdirSync(dir, { recursive: true });
  for (const g in G) {
    const bufs = [], bv = [], acc = [], meshes = [], nodes = []; let off = 0;
    const add = (a, target, ct, type, x = {}) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); bv.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }); bufs.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { bufs.push(Buffer.alloc(pad)); off += pad; } acc.push({ bufferView: bv.length - 1, componentType: ct, count: a.length / { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], type, ...x }); return acc.length - 1; };
    for (const { m, K, np, nn, nc } of G[g]) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < np.length; i++) { const k = i % 3; a[k] = Math.min(a[k], np[i]); b[k] = Math.max(b[k], np[i]); }
      meshes.push({ name: m.no, primitives: [{ attributes: { POSITION: add(np, 34962, 5126, 'VEC3', { min: a, max: b }), NORMAL: add(nn, 34962, 5126, 'VEC3'), COLOR_0: add(nc, 34962, 5121, 'VEC4', { normalized: true }) }, indices: add(K, 34963, 5125, 'SCALAR'), material: 0 }] }); nodes.push({ name: m.no, mesh: meshes.length - 1 }); }
    const j = { asset: { version: '2.0', copyright: 'Z-Anatomy (CC BY-SA 4.0); BodyParts3D (c) DBCLS (CC BY 4.0)' + (fem ? '; HRA 3D Reference Organ Set for Female v1.5, K. Browne and H. Schlehlein, HuBMAP (CC BY 4.0). Adapted.' : '') }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors: acc, bufferViews: bv, buffers: [{ byteLength: off }], materials: [{ name: 'tecido', doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .6 } }] };
    let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const bin = Buffer.concat(bufs), h = Buffer.alloc(20); h.writeUInt32LE(0x46546C67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bin.length, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4E4F534A, 16); const h2 = Buffer.alloc(8); h2.writeUInt32LE(bin.length, 0); h2.writeUInt32LE(0x004E4942, 4);
    fs.writeFileSync(`${dir}/${g}.raw.glb`, Buffer.concat([h, js, h2, bin]));
  }
}
fs.writeFileSync(trat ? 'triT.json' : fem ? 'triF.json' : 'tri.json', JSON.stringify(tri)); console.table(stats);
