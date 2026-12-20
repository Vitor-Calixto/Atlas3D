// GLB de músculos -> binário simples para o cálculo das fibras
import fs from 'node:fs';import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptDecoder} from 'meshoptimizer';
await MeshoptDecoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
for(const q of ['leve','alta','f-leve','f-alta']){const d=await io.read(`../../site/modelo/${q}/musculos.glb`),L=[],B=[];let o=0;const put=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);B.push(b);const r=o;o+=b.length;return r};
for(const n of d.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const M=n.getWorldMatrix(),p=m.listPrimitives()[0],P=p.getAttribute('POSITION'),C=p.getAttribute('COLOR_0'),nv=P.getCount(),a=new Float32Array(nv*3),c=new Float32Array(nv),t=[];for(let i=0;i<nv;i++){P.getElement(i,t);for(let k=0;k<3;k++)a[i*3+k]=M[k]*t[0]+M[4+k]*t[1]+M[8+k]*t[2]+M[12+k];C.getElement(i,t);c[i]=t[0]-t[1]>.2?1:0}
L.push({no:n.getName()||m.getName(),nv,nt:p.getIndices().getCount()/3,P:put(a),C:put(c),I:put(new Uint32Array(p.getIndices().getArray()))})}
fs.writeFileSync(q+'.bin',Buffer.concat(B));fs.writeFileSync(q+'.json',JSON.stringify(L));console.log(q,L.length,L[0])}
