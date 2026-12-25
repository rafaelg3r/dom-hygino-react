/** O boi como THREE.Group. Em React Three Fiber: <primitive object={boi.grupo} /> e boi.atualizar no useFrame. */
import * as THREE from 'three';
import type { Malha } from './malha';

const PRETO = new THREE.Color(0x0e0e10), PRATA = new THREE.Color(0xd3d6da), VERMELHO = new THREE.Color(0xc4061a);   // com a luz da cena, chega no --pink-red do site
const ENCHE_PRATA = new THREE.Color(0.8, 0.83, 0.87), ENCHE_VERMELHO = new THREE.Color(0.55, 0.01, 0.025);
const ESPESSURA = 0.0042;
/** Quanto o corte escolhido fica saltado para fora do boi. */
const SALTO = 0.03;
const OLHO: [number, number, number] = [-1.66, 2.168, 0.21];

/** Material com oclusão por vértice e contorno prateado (fresnel), mais forte por cima, como o traço do touro da logo. */
function acetinado(props: THREE.MeshPhysicalMaterialParameters, contorno = 1) {
  const m = new THREE.MeshPhysicalMaterial(props);
  const u = { uContorno: { value: contorno }, uPrata: { value: 0 }, uCor: { value: ENCHE_PRATA.clone() }, uSalto: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float oclusao; varying float vOclusao; uniform float uSalto;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOclusao = oclusao; transformed += normal * uSalto;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vOclusao; uniform float uContorno, uPrata; uniform vec3 uCor;')
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= vOclusao; reflectedLight.indirectSpecular *= mix(vOclusao, 1.0, .15);
        reflectedLight.directSpecular *= mix(vOclusao, 1.0, .35);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= vOclusao; clearcoatSpecularDirect *= vOclusao;
        #endif`)
      .replace('#include <opaque_fragment>', `
        float fRasante = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
        float fAlto = smoothstep(-.75, .7, normal.y + .25 * abs(normal.x));
        outgoingLight += uContorno * vec3(.80, .83, .87) * (pow(fRasante, 4.5) * 1.15 + pow(fRasante, 2.0) * .035) * fAlto * mix(vOclusao, 1.0, .25);
        outgoingLight *= smoothstep(.02, .5, vOclusao);      // buracos fundos (narina, concha da orelha) ficam escuros
        // enchimento de frente: a prata acende também na barriga e no peito, onde o estúdio é escuro
        float fFaixa = normal.y + .35 * normal.x;
        outgoingLight += uPrata * uCor * (.035 + .20 * smoothstep(-.75, .35, fFaixa) * (1.0 - .75 * smoothstep(.12, .42, fFaixa)) + .30 * exp(-pow((fFaixa + .32) * 5.5, 2.0))) * mix(vOclusao, 1.0, .1);
        #include <opaque_fragment>`);
  };
  return Object.assign(m, { contorno: u.uContorno, prata: u.uPrata, enche: u.uCor, salto: u.uSalto });
}
type Acetinado = ReturnType<typeof acetinado>;

/** Fio de metal ao longo das divisas, deitado na superfície. */
function fios(m: Malha): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], O: number[] = [], I: number[] = [], L = 4;
  const p = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (const { pontos, fechada } of m.linhas) {
    if (pontos.length < 2) continue;
    let c = Array.from(pontos, (i) => new THREE.Vector3().fromArray(m.pos, 3 * i));
    const nn = Array.from(pontos, (i) => new THREE.Vector3().fromArray(m.nor, 3 * i)), u = c.length;
    for (let k = 0; k < 2; k++) c = c.map((q, i) => (!fechada && (i === 0 || i === u - 1) ? q : q.clone().multiplyScalar(2).add(c[(i || u - 1) - 1]).add(c[i === u - 1 ? 1 : i + 1]).multiplyScalar(0.25)));
    const base = P.length / 3;
    c.forEach((q, i) => {
      t.subVectors(c[Math.min(i + 1, u - 1)], c[Math.max(i - 1, 0)]).normalize(); n.copy(nn[i]); n.addScaledVector(t, -n.dot(t)).normalize(); b.crossVectors(t, n);
      for (let k = 0; k < L; k++) {
        const a = (k / L) * Math.PI * 2; d.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
        p.copy(q).addScaledVector(n, ESPESSURA * 0.5).addScaledVector(d, ESPESSURA); P.push(p.x, p.y, p.z); N.push(d.x, d.y, d.z); O.push(m.ao[pontos[i]]);
        if (i) { const e = base + (i - 1) * L, f = base + i * L, k1 = (k + 1) % L; I.push(e + k, e + k1, f + k, f + k, e + k1, f + k1); }
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('oclusao', new THREE.Float32BufferAttribute(O, 1)); g.setIndex(I);
  return g;
}

export function criarBoi(m: Malha) {
  const grupo = new THREE.Group(), regioes: { malha: THREE.Mesh; nome: string | null; mat: Acetinado; brilho: number; escolha: number; vel: number }[] = [];
  const pos = new THREE.BufferAttribute(m.pos, 3), nor = new THREE.BufferAttribute(m.nor, 3), ao = new THREE.BufferAttribute(m.ao, 1);
  m.regioes.forEach(({ nome, indices }) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('oclusao', ao); g.setIndex(new THREE.BufferAttribute(indices, 1));
    const mat = acetinado({ color: PRETO, roughness: 0.5, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.42 });
    const malha = new THREE.Mesh(g, mat); malha.name = nome ?? ''; grupo.add(malha); regioes.push({ malha, nome, mat, brilho: 0, escolha: 0, vel: 0 });
  });
  grupo.add(new THREE.Mesh(fios(m), acetinado({ color: 0xc4c8cd, metalness: 1, roughness: 0.3 }, 0.25)));
  for (const lado of [1, -1]) {                             // globo do olho (posição impressa por 1_esculpir.py)
    const g = new THREE.SphereGeometry(0.067, 20, 14); g.setAttribute('oclusao', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.8), 1));
    const olho = new THREE.Mesh(g, acetinado({ color: 0x020202, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }, 0.2)); olho.position.set(OLHO[0], OLHO[1], OLHO[2] * lado); grupo.add(olho);
  }

  let ativo: string | null = null, escolhido: string | null = null;
  return {
    grupo,
    /** Malhas que recebem o raio do cursor; name vazio = sem nome. */
    alvos: regioes.map((r) => r.malha),
    destacar(nome: string | null) { ativo = nome || null; },
    /** Corte escolhido: fica vermelho até outro ser escolhido. */
    escolher(nome: string | null) {
      if (nome !== escolhido) for (const r of regioes) if (r.nome && r.nome === nome) r.vel = 1.1;
      escolhido = nome;
    },
    /** Avança as transições de cor. Devolve true enquanto ainda muda. */
    atualizar(dt: number, instantaneo = false) {
      let mudando = false;
      for (const r of regioes) {
        const e = r.nome && r.nome === escolhido ? 1 : 0, b = r.nome && r.nome === ativo && !e ? 1 : 0;
        const s = r.mat.salto, ate = e * SALTO;
        if (s.value !== ate || r.vel) {                      // mola: o corte salta, passa do ponto e assenta
          r.vel += ((ate - s.value) * 170 - r.vel * 11) * dt; s.value += r.vel * dt; mudando = true;
          if (instantaneo || (Math.abs(ate - s.value) < 2e-4 && Math.abs(r.vel) < 2e-3)) { s.value = ate; r.vel = 0; }
        }
        if (r.brilho === b && r.escolha === e) continue;
        const passo = (de: number, para: number) => (instantaneo || Math.abs(para - de) < 0.004 ? para : de + (para - de) * (1 - Math.exp(-dt * 14)));
        r.brilho = passo(r.brilho, b); r.escolha = passo(r.escolha, e); mudando = true;
        const aceso = Math.max(r.brilho, r.escolha);
        r.mat.color.lerpColors(PRETO, PRATA, r.brilho).lerp(VERMELHO, r.escolha); r.mat.enche.value.lerpColors(ENCHE_PRATA, ENCHE_VERMELHO, r.escolha);
        r.mat.metalness = r.brilho * (1 - r.escolha); r.mat.roughness = 0.5 - 0.2 * r.brilho + 0.1 * r.escolha;
        // menos reflexo branco no escolhido: o vermelho não vira rosa
        r.mat.clearcoat = 0.45 - 0.33 * r.escolha; r.mat.specularIntensity = 1 - 0.65 * r.escolha; r.mat.envMapIntensity = 1 - 0.5 * r.escolha; r.mat.contorno.value = 1 - 0.7 * aceso; r.mat.prata.value = aceso;
      }
      return mudando;
    },
  };
}
