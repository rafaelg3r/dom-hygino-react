/** Cena do boi dentro de um elemento da página: câmera, luzes, giro, hover e toque. Sem React. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { criarBoi } from "./boi";
import type { Malha } from "./malha";

const ALVO = new THREE.Vector3(-0.02, 1.2, 0);
const ALTURA = 3.4;
const LARGURA = 4.95;
/** Polar de repouso: câmera um pouco acima do dorso. */
const POLAR = 1.39;

export interface Cena {
  /** Resolve quando os shaders estão compilados: antes disso o primeiro quadro travaria. */
  pronta: Promise<unknown>;
  /** Pinta o corte escolhido. Com `virar`, a câmera gira até ele. */
  escolher(nome: string | null, virar: boolean): void;
  destruir(): void;
}

interface Opcoes {
  caixa: HTMLElement;
  etiqueta: HTMLElement;
  malha: Malha;
  clicavel: (nome: string) => boolean;
  aoEscolher: (nome: string) => void;
  /** Cursor sobre um corte clicável: hora de adiantar a foto dele. */
  aoPassar: (nome: string) => void;
}

export function montarCena({
  caixa,
  etiqueta,
  malha,
  clicavel,
  aoEscolher,
  aoPassar,
}: Opcoes): Cena {
  const calmo = matchMedia("(prefers-reduced-motion: reduce)");
  const fim = new AbortController();
  const render = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const dprCheio = Math.min(devicePixelRatio, 2);
  let dprMovendo = dprCheio; // cai sozinho em aparelho lento
  render.setPixelRatio(dprCheio);
  render.toneMapping = THREE.ACESFilmicToneMapping;
  const tela = render.domElement;
  tela.setAttribute("aria-hidden", "true"); // a lista de cortes é o caminho acessível
  caixa.append(tela);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 60);

  // estúdio: painéis de luz só para reflexo
  const estudio = new THREE.Scene();
  const plano = new THREE.PlaneGeometry(1, 1);
  const painel = (
    x: number,
    y: number,
    z: number,
    l: number,
    a: number,
    i: number,
  ) => {
    const p = new THREE.Mesh(
      plano,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(i, i, i * 1.03),
        side: THREE.DoubleSide,
      }),
    );
    p.position.set(x, y, z);
    p.scale.set(l, a, 1);
    p.lookAt(0, 0, 0);
    estudio.add(p);
  };
  painel(0, 9, 0, 13, 5, 5);
  painel(-3, 4.5, 9, 9, 2.2, 4);
  painel(3, 4.5, -9, 9, 2.2, 4);
  painel(-10, 3, 0, 5, 4, 3);
  painel(10, 3, 0, 5, 4, 3);
  for (const x of [-5, 5.5])
    for (const z of [-9, 9]) painel(x, 1.6, z, 3, 5, 2.2);
  painel(7, 1, 7, 1, 8, 4);
  painel(-7, 1, -7, 1, 8, 4);
  painel(0, -8, 0, 14, 14, 0.12);
  const pmrem = new THREE.PMREMGenerator(render);
  const ambiente = pmrem.fromScene(estudio, 0.035);
  cena.environment = ambiente.texture;
  pmrem.dispose();

  // luzes presas à câmera: modelam os músculos de qualquer ângulo
  const luz = (x: number, y: number, z: number, i: number) => {
    const l = new THREE.DirectionalLight(0xf2f5fa, i);
    l.position.set(x, y, z);
    l.target.position.set(0, 0, -10);
    camera.add(l, l.target);
  };
  luz(-9, 9, -4, 3.4);
  luz(-5, 6, 4, 0.9);
  luz(10, 5, -18, 2.2);
  luz(-10, 3, -20, 1.7);
  cena.add(camera);

  const boi = criarBoi(malha);
  cena.add(boi.grupo);

  const orb = new OrbitControls(camera, tela);
  orb.target.copy(ALVO);
  orb.enablePan = false;
  orb.enableZoom = false; // a roda do mouse continua rolando a página
  orb.minPolarAngle = 0.35;
  orb.maxPolarAngle = 1.72;
  orb.rotateSpeed = 0.75;
  orb.enableDamping = !calmo.matches;
  orb.dampingFactor = 0.07;
  // touch-action fica "none" (padrão do OrbitControls): com "pan-y", puxar o boi para baixo recarregava a página

  let sujo = true;
  let quadro = 0;
  let antes = 0;
  let seguidos = 0;
  let media = 16;
  /** Pede um quadro. O laço para sozinho quando nada se mexe: boi parado não gasta nada. */
  function acordar() {
    if (quadro || fim.signal.aborted) return;
    antes = performance.now();
    quadro = requestAnimationFrame(passo);
  }
  let distancia = 10;
  let largura = 1;
  let altura = 1;
  const esfera = new THREE.Spherical();

  function posicionar(theta: number, phi: number) {
    camera.position.setFromSphericalCoords(distancia, phi, theta).add(ALVO);
    camera.lookAt(ALVO);
    sujo = true;
    acordar();
  }
  function lerAngulo() {
    return esfera.setFromVector3(camera.position.clone().sub(ALVO));
  }

  posicionar(-1.25, POLAR); // entra quase de frente e gira até o corte escolhido

  function ajustar() {
    largura = Math.max(1, caixa.clientWidth);
    altura = Math.max(1, caixa.clientHeight);
    render.setSize(largura, altura);
    camera.aspect = largura / altura;
    const tv = Math.tan((camera.fov * Math.PI) / 360);
    distancia = Math.max(
      ALTURA / 2 / tv,
      LARGURA / 2 / (tv * camera.aspect),
    ); // cabe o boi inteiro
    camera.far = distancia * 3;
    camera.updateProjectionMatrix();
    const { theta, phi } = lerAngulo();
    posicionar(theta, phi);
  }
  const observador = new ResizeObserver(() => {
    ajustar();
    mostrar(null);
  });
  observador.observe(caixa);

  // ---------- câmera vai até o corte ----------
  /** Posição de cada corte ao longo do boi (cabeça negativa, garupa positiva). */
  const centro = new Map<string, number>();
  for (const alvo of boi.alvos) {
    if (!alvo.name) continue;
    const pos = alvo.geometry.getAttribute("position");
    const idx = alvo.geometry.getIndex()!;
    let soma = 0;
    for (let i = 0; i < idx.count; i++) soma += pos.getX(idx.getX(i));
    centro.set(alvo.name, soma / idx.count);
  }
  let destino: number | null = null;
  function virarPara(nome: string) {
    const x = centro.get(nome);
    if (x === undefined) return;
    const giro = THREE.MathUtils.clamp(x * 0.42, -0.75, 0.75);
    const { theta } = lerAngulo();
    // fica do lado do boi em que a pessoa já está
    const alvo = Math.cos(theta) >= 0 ? giro : Math.PI - giro;
    destino =
      theta + Math.atan2(Math.sin(alvo - theta), Math.cos(alvo - theta));
    acordar();
  }
  orb.addEventListener("start", () => {
    destino = null;
  });

  // ---------- hover e toque ----------
  const raio = new THREE.Raycaster();
  const ponto = new THREE.Vector2();
  let cursor: { x: number; y: number; toque: boolean } | null = null;
  let apertado: { x: number; y: number } | null = null;
  let girou = false;
  let pendente = false;

  function sob(c: { x: number; y: number }) {
    ponto.set((c.x / largura) * 2 - 1, 1 - (c.y / altura) * 2);
    raio.setFromCamera(ponto, camera);
    return raio.intersectObjects(boi.alvos, false)[0]?.object.name || null;
  }
  function mostrar(nome: string | null) {
    boi.destacar(nome);
    if (nome && clicavel(nome)) aoPassar(nome);
    sujo = true;
    acordar();
    etiqueta.hidden = !nome;
    tela.style.cursor = apertado
      ? "grabbing"
      : nome && clicavel(nome)
        ? "pointer"
        : "grab";
    if (!nome || !cursor) return;
    etiqueta.textContent = clicavel(nome) ? nome : `${nome}: fora do cardápio`;
    const { offsetWidth: l, offsetHeight: a } = etiqueta;
    const m = 8;
    let x = cursor.x + (cursor.toque ? -l / 2 : 16);
    let y = cursor.y + (cursor.toque ? -a - 26 : 16);
    if (x + l + m > largura) x = cursor.x - l - 16;
    if (y + a + m > altura) y = cursor.y - a - 16;
    x = Math.max(m, Math.min(x, largura - l - m));
    y = Math.max(m, Math.min(y, altura - a - m));
    etiqueta.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  const local = (e: PointerEvent) => {
    const r = tela.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const { signal } = fim;
  tela.addEventListener(
    "pointerdown",
    (e) => {
      apertado = local(e);
      girou = false;
    },
    { signal },
  );
  addEventListener(
    "pointermove",
    (e) => {
      const p = local(e);
      if (apertado) {
        if (!girou && Math.hypot(p.x - apertado.x, p.y - apertado.y) > 6) {
          girou = true;
          mostrar(null);
        }
        return;
      }
      if (e.pointerType === "touch") return;
      if (e.target === tela) cursor = { ...p, toque: false };
      else if (cursor) cursor = null;
      else return;
      pendente = true;
      acordar();
    },
    { signal },
  );
  addEventListener(
    "pointerup",
    (e) => {
      if (!apertado) return;
      apertado = null;
      const toque = e.pointerType === "touch";
      if (girou) {
        cursor = toque ? null : { ...local(e), toque };
        pendente = true;
        acordar();
        return;
      }
      cursor = { ...local(e), toque };
      const nome = sob(cursor);
      if (nome && clicavel(nome)) aoEscolher(nome);
      mostrar(nome);
    },
    { signal },
  );
  addEventListener(
    "pointercancel",
    () => {
      apertado = null;
      cursor = null;
      mostrar(null);
    },
    { signal },
  );
  tela.addEventListener(
    "pointerleave",
    () => {
      if (apertado || cursor?.toque) return;
      cursor = null;
      mostrar(null);
    },
    { signal },
  );
  orb.addEventListener("change", () => {
    sujo = true;
    acordar();
    if (apertado) return;
    if (cursor?.toque) {
      cursor = null;
      mostrar(null);
    } else if (cursor) pendente = true;
  });

  function densidade(dpr: number) {
    if (render.getPixelRatio() !== dpr) render.setPixelRatio(dpr);
  }
  function passo(t: number) {
    quadro = 0;
    const ms = Math.max(t - antes, 0);
    const dt = Math.min(ms / 1000, 0.05);
    antes = t;
    // aparelho que não segura 45 quadros por segundo gira com menos pixels e volta à nitidez cheia parado
    if (++seguidos > 8) {
      media += (Math.min(ms, 80) - media) * 0.12;
      if (media > 22 && dprMovendo > 1) {
        dprMovendo = Math.max(1, dprMovendo - 0.35);
        media = 16;
        seguidos = 0;
      }
    }
    let segue = false;
    if (destino !== null) {
      const { theta, phi } = lerAngulo();
      const k = calmo.matches ? 1 : 1 - Math.exp(-dt * 3.2);
      const falta = destino - theta;
      if (Math.abs(falta) < 0.002) destino = null;
      posicionar(theta + falta * k, phi + (POLAR - phi) * k);
      segue = true;
    }
    if (orb.update()) segue = true;
    if (pendente) {
      pendente = false;
      mostrar(cursor && sob(cursor));
    }
    if (boi.atualizar(dt, calmo.matches)) segue = sujo = true;
    if (sujo) {
      sujo = false;
      densidade(segue ? dprMovendo : dprCheio);
      render.render(cena, camera);
    } else if (!segue && render.getPixelRatio() !== dprCheio) {
      densidade(dprCheio);
      render.render(cena, camera);
    }
    if (segue) quadro ||= requestAnimationFrame(passo);
    else if (!quadro) seguidos = 0;
  }

  ajustar();
  return {
    pronta: render.compileAsync(cena, camera),
    escolher(nome, virar) {
      boi.escolher(nome);
      if (nome && virar) virarPara(nome);
      sujo = true;
      acordar();
    },
    destruir() {
      fim.abort();
      observador.disconnect();
      cancelAnimationFrame(quadro);
      orb.dispose();
      for (const raiz of [cena, estudio])
        raiz.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          o.geometry.dispose();
          o.material.dispose();
        });
      ambiente.dispose();
      render.dispose();
      tela.remove();
    },
  };
}
