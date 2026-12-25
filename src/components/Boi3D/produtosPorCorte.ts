import { products, type Product } from "../../utils/products";

/**
 * Quais produtos do cardápio saem de cada região do boi.
 * As chaves são os nomes de cortes.ts; os valores, o `name` de products.ts em minúsculas.
 * Corte sem produto (Pescoço) fica fora da lista e não é clicável.
 * Moídas genéricas, burguer e kit carreteiro não têm região única, então só aparecem em /menu.
 */
const MAPA: Record<string, string[]> = {
  Acém: ["acem", "denver", "cowboy steak", "cupim", "carne moída acém"],
  Paleta: ["paleta", "steak shoulder"],
  Peito: ["brisket", "granito"],
  Entrecot: [
    "entrecot",
    "ancho grill",
    "prime rib",
    "tomahawk",
    "capa de filé",
    "capa de file",
  ],
  Costela: [
    "costela grill",
    "costela em tira",
    "costela em tira dupla",
    "costela janela",
    "costela gourmet do dianteiro",
    "costela minga desossada",
    "short rib",
    "house rib",
    "matambre",
    "bananinha",
    "entranha fina",
    "skirt steak",
  ],
  Chorizo: ["chorizo", "chorizo grill", "t-bone"],
  "Filé Mignon": ["file mignon", "petit file", "filé mignon em iscas"],
  Vazio: ["vazio", "vazio largo", "vazio bife"],
  Alcatra: ["miolo de alcatra", "aranha da alcatra"],
  Picanha: ["picanha"],
  Maminha: ["maminha"],
  Patinho: [
    "patinho",
    "patinho em cubos",
    "patinho em iscas",
    "carne moída patinho",
  ],
  "Coxão Mole": ["coxao mole", "coxão mole"],
  Lagarto: ["lagarto", "lagarto pequeno"],
  Ossobuco: ["ossobuco", "shank"],
};

export const cortesComProduto = Object.keys(MAPA);

export function produtosDoCorte(corte: string): Product[] {
  const nomes = MAPA[corte] ?? [];
  return products
    .filter((p) => nomes.includes(p.name.toLowerCase()))
    .sort(
      (a, b) =>
        nomes.indexOf(a.name.toLowerCase()) -
        nomes.indexOf(b.name.toLowerCase()),
    );
}

export function corteDoProduto(nome: string): string | null {
  return (
    cortesComProduto.find((c) => MAPA[c].includes(nome.toLowerCase())) ?? null
  );
}
