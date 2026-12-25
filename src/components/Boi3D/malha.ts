/** Lê boi.bin: malha já recortada por corte, reduzida e comprimida por teste-boi-3d/scripts/otimizar-para-site.ts. */
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export interface Malha {
  pos: Float32Array;
  nor: Float32Array;
  ao: Float32Array;
  regioes: { nome: string | null; indices: Uint16Array }[];
  linhas: { pontos: Uint32Array; fechada: boolean }[];
}

interface Cabecalho {
  n: number;
  min: number[];
  tam: number;
  ni: number;
  ns: number;
  regioes: { nome: string | null; n: number }[];
  /** Pontos de cada linha; negativo = curva fechada. */
  linhas: number[];
  bytes: number[];
}

export async function lerMalha(bin: ArrayBuffer): Promise<Malha> {
  await MeshoptDecoder.ready;
  const fimCab = 4 + new DataView(bin).getUint32(0, true);
  const c: Cabecalho = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bin, 4, fimCab - 4)),
  );
  let em = fimCab;
  const abrir = (
    bloco: number,
    n: number,
    passo: number,
    modo: string,
    filtro?: string,
  ) => {
    const saida = new Uint8Array(n * passo);
    const origem = new Uint8Array(bin, em, c.bytes[bloco]);
    MeshoptDecoder.decodeGltfBuffer(saida, n, passo, origem, modo, filtro);
    em += c.bytes[bloco];
    return saida.buffer;
  };
  const P = new Uint16Array(abrir(0, c.n, 8, "ATTRIBUTES"));
  const N = new Int16Array(abrir(1, c.n, 8, "ATTRIBUTES", "OCTAHEDRAL"));
  const idx = new Uint32Array(abrir(2, c.ni, 4, "TRIANGLES"));
  const seq = new Uint32Array(abrir(3, c.ns, 4, "INDICES"));

  const pos = new Float32Array(c.n * 3);
  const nor = new Float32Array(c.n * 3);
  const ao = new Float32Array(c.n);
  for (let i = 0; i < c.n; i++) {
    for (let e = 0; e < 3; e++) {
      pos[3 * i + e] = c.min[e] + (P[4 * i + e] / 16383) * c.tam;
      nor[3 * i + e] = N[4 * i + e] / 32767;
    }
    ao[i] = P[4 * i + 3] / 255;
  }

  let r = 0;
  let l = 0;
  return {
    pos,
    nor,
    ao,
    regioes: c.regioes.map(({ nome, n }) => ({
      nome,
      indices: Uint16Array.from(idx.subarray(r, (r += n))),
    })),
    linhas: c.linhas.map((n) => ({
      pontos: seq.subarray(l, (l += Math.abs(n))),
      fechada: n < 0,
    })),
  };
}
