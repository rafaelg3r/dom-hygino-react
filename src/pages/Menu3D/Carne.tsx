import styles from "./styles.module.css";
import { useEffect } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import type { Product } from "../../utils/products";
import { fotoDe, useFotoPronta } from "./fotos";

const MOLA = { stiffness: 60, damping: 18 };

/** Toda peça ocupa área parecida e aponta do canto para o alto à esquerda, sem invadir o título nem o texto. */
function encaixe(largura: number, altura: number) {
  const razao = largura / altura;
  const angulo = razao > 1.2 ? 20 : -26;
  const seno = Math.sin((Math.abs(angulo) * Math.PI) / 180);
  const cosseno = Math.sqrt(1 - seno * seno);
  const l = Math.sqrt(razao);
  const a = 1 / l;
  const folga = Math.min(
    1,
    1.2 / (l * cosseno + a * seno),
    1.38 / (l * seno + a * cosseno),
  );
  return { razao, angulo, lado: l * folga };
}

/** A carne inteira, inclinada, que entra girando do canto inferior direito da tela. */
export function Carne({ produto }: { produto: Product }) {
  const { src, largura, altura } = fotoDe(produto);
  const pronta = useFotoPronta(src);
  const calmo = useReducedMotion();

  // o cursor empurra a carne e a faixa em profundidades diferentes
  const x = useSpring(0, MOLA);
  const y = useSpring(0, MOLA);
  const faixaX = useTransform(x, (v) => v * -0.45);
  useEffect(() => {
    if (calmo || !matchMedia("(hover: hover)").matches) return;
    const mover = (e: PointerEvent) => {
      x.set((0.5 - e.clientX / innerWidth) * 36);
      y.set((0.5 - e.clientY / innerHeight) * 26);
    };
    addEventListener("pointermove", mover, { passive: true });
    return () => removeEventListener("pointermove", mover);
  }, [calmo, x, y]);

  const { razao, angulo, lado } = encaixe(largura, altura);

  return (
    <div className={styles.palcoCarne}>
      <motion.div className={styles.faixa} style={{ x: faixaX }} />
      <motion.div className={styles.profundidade} style={{ x, y }}>
        <AnimatePresence>
          {pronta && (
            <motion.div
              key={src}
              className={styles.carne}
              style={{
                width: `calc(var(--lado) * ${lado.toFixed(3)})`,
                aspectRatio: razao,
              }}
              initial={
                calmo
                  ? { opacity: 0, rotate: angulo }
                  : { x: "85%", y: "95%", rotate: angulo + 62, scale: 0.86 }
              }
              animate={{
                opacity: 1,
                x: 0,
                y: 0,
                rotate: angulo,
                scale: 1,
                transition: calmo
                  ? { duration: 0.2 }
                  : { type: "spring", stiffness: 105, damping: 16, mass: 1 },
              }}
              exit={
                calmo
                  ? { opacity: 0, transition: { duration: 0.12 } }
                  : {
                      x: "100%",
                      y: "110%",
                      rotate: angulo + 38,
                      transition: { duration: 0.36, ease: [0.55, 0, 0.9, 0.45] },
                    }
              }
            >
              <img
                src={src}
                width={largura}
                height={altura}
                alt={`${produto.name}, linha ${produto.line}`}
                draggable={false}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
