import { useEffect, useState } from "react";
import type { Product } from "../../utils/products";
import medidas from "../../assets/menu/carnes-3d/medidas.json";

/** Fotos recortadas e leves só desta página, uma por produto: `linha-nome.webp`. */
const urls = import.meta.glob<string>("../../assets/menu/carnes-3d/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

export function fotoDe({ line, name }: Product) {
  const chave = `${line} ${name}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const [largura, altura] = (medidas as Record<string, number[]>)[chave];
  return {
    src: urls[`../../assets/menu/carnes-3d/${chave}.webp`],
    largura,
    altura,
  };
}

const baixadas = new Map<string, Promise<unknown>>();

/** Baixa e decodifica uma vez só, para a animação de entrada não engasgar. */
export function adiantar(src: string) {
  let pronta = baixadas.get(src);
  if (!pronta) {
    const img = new Image();
    img.src = src;
    pronta = img.decode().catch(() => baixadas.delete(src));
    baixadas.set(src, pronta);
  }
  return pronta;
}

export function useFotoPronta(src: string) {
  const [pronta, setPronta] = useState("");
  useEffect(() => {
    let vale = true;
    adiantar(src).then(() => vale && setPronta(src));
    return () => {
      vale = false;
    };
  }, [src]);
  return pronta === src;
}
