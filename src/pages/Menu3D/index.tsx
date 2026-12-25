import styles from "./styles.module.css";
import { useEffect, useRef, type CSSProperties } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { HashLink as Link } from "react-router-hash-link";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Flame, LayoutGrid, Wine } from "lucide-react";
import Boi3D from "../../components/Boi3D";
import {
  corteDoProduto,
  cortesComProduto,
  produtosDoCorte,
} from "../../components/Boi3D/produtosPorCorte";
import { Button } from "../../components/Button";
import { useCurrentLine, useCurrentSteak } from "../../utils/currentLine";
import { products, type Product } from "../../utils/products";
import { Carne } from "./Carne";
import { adiantar, fotoDe } from "./fotos";

import boutiqueLogo from "../../assets/menu/logos/mini/boutique.webp";
import novilhoLogo from "../../assets/menu/logos/mini/novilho.webp";
import nobreLogo from "../../assets/menu/logos/mini/nobre.webp";
import pampeiraLogo from "../../assets/menu/logos/mini/pampeira.webp";
import diaADiaLogo from "../../assets/menu/logos/mini/dia-a-dia.webp";

const linhas: { nome: Product["line"]; logo: string; fundo: string }[] = [
  { nome: "Boutique", logo: boutiqueLogo, fundo: "#fff" },
  { nome: "Novilho Jovem", logo: novilhoLogo, fundo: "#241e1e" },
  { nome: "Campo Nobre", logo: nobreLogo, fundo: "#1c53a6" },
  { nome: "Pampeira", logo: pampeiraLogo, fundo: "#30a749" },
  { nome: "Dia a dia", logo: diaADiaLogo, fundo: "#fffbf8" },
];

/** Nome curto fica em uma linha; o comprido divide em duas o mais iguais possível. */
function quebrar(nome: string) {
  const palavras = nome.split(" ");
  if (palavras.length === 1 || nome.length <= 9) return [nome];
  const maior = (l: string[]) => Math.max(...l.map((t) => t.length));
  return palavras
    .slice(1)
    .map((_, i) => [
      palavras.slice(0, i + 1).join(" "),
      palavras.slice(i + 1).join(" "),
    ])
    .reduce((a, b) => (maior(b) < maior(a) ? b : a));
}

function Titulo({ nome }: { nome: string }) {
  const partes = quebrar(nome);
  const n = Math.max(...partes.map((t) => t.length));
  return (
    <h1
      className={styles.titulo}
      style={{ "--n": n, "--linhas": partes.length } as CSSProperties}
    >
      <span className={styles.soLeitor}>{nome}</span>
      {partes.map((parte, l) => (
        <span key={parte} className={styles.linhaTitulo} aria-hidden="true">
          {Array.from(parte, (letra, i) => (
            <span key={i} style={{ "--i": i + l * 4 } as CSSProperties}>
              {letra === " " ? "\u00a0" : letra}
            </span>
          ))}
        </span>
      ))}
    </h1>
  );
}

function Nivel({ nome, valor }: { nome: string; valor: number }) {
  return (
    <div className={styles.nivel} role="img" aria-label={`${nome}: ${valor} de 5`}>
      <span>{nome}</span>
      <div>
        {Array.from({ length: 5 }, (_, i) => (
          <i
            key={i}
            data-cheio={i < valor}
            style={{ "--i": i } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

export function Menu3D() {
  const [, setSearchParams] = useSearchParams();
  const linha = useCurrentLine();
  const carne = useCurrentSteak();
  const todos = useRef<HTMLUListElement>(null);
  const faixaProdutos = useRef<HTMLDivElement>(null);

  const corte = corteDoProduto(carne);
  const produto = products.find(
    (p) => p.line === linha && p.name.toLowerCase() === carne.toLowerCase(),
  );

  const pos = corte ? cortesComProduto.indexOf(corte) : 0;
  const total = cortesComProduto.length;
  const anterior = cortesComProduto[(pos + total - 1) % total];
  const proximo = cortesComProduto[(pos + 1) % total];

  // continua na mesma linha quando ela tem o corte
  function produtoDe(nome: string) {
    const opcoes = produtosDoCorte(nome);
    return opcoes.find((p) => p.line === linha) ?? opcoes[0];
  }
  function abrir(p: Product) {
    setSearchParams({ linha: p.line, carne: p.name.toLowerCase() });
  }
  function escolherCorte(nome: string) {
    todos.current?.hidePopover();
    if (nome !== corte) abrir(produtoDe(nome));
  }
  const adiantarCorte = (nome: string) => adiantar(fotoDe(produtoDe(nome)).src);

  // as duas vizinhas já ficam prontas para as setas, depois que a atual terminou de entrar
  const vizinhas = [anterior, proximo].map((c) => fotoDe(produtoDe(c)).src);
  const [a, b] = vizinhas;
  useEffect(() => {
    const espera = setTimeout(() => [a, b].forEach(adiantar), 1500);
    return () => clearTimeout(espera);
  }, [a, b]);

  // corte com muitos produtos vira faixa com rolagem: mantém o escolhido à vista
  useEffect(() => {
    const faixa = faixaProdutos.current;
    const item = faixa?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!faixa || !item) return;
    faixa.scrollTo({
      left: item.offsetLeft - (faixa.clientWidth - item.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [produto]);

  if (!corte || !produto)
    return <Navigate to="?linha=Novilho Jovem&carne=picanha" replace />;

  const opcoes = produtosDoCorte(corte);
  const naLinha = opcoes.filter((p) => p.line === linha);
  const chave = `${produto.line} ${produto.name}`;

  return (
    <motion.main
      className={styles.pagina}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
    >
      <section className={styles.ladoBoi} aria-label="Escolha no boi">
        <div className={styles.boi}>
          <Boi3D
            corte={corte}
            onEscolher={escolherCorte}
            onPassar={adiantarCorte}
          />
        </div>
        <p className={styles.dica}>Gire o boi e toque em um corte</p>
        <nav className={styles.passos} aria-label="Cortes do boi">
          <button
            type="button"
            aria-label={`Corte anterior: ${anterior}`}
            onClick={() => escolherCorte(anterior)}
          >
            <ArrowLeft size={20} aria-hidden="true" />
            <span>{anterior}</span>
          </button>
          <button
            type="button"
            className={styles.abrirTodos}
            aria-label="Ver todos os cortes"
            popoverTarget="todos-os-cortes"
          >
            <LayoutGrid size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={`Próximo corte: ${proximo}`}
            onClick={() => escolherCorte(proximo)}
          >
            <span>{proximo}</span>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </nav>
        <ul
          ref={todos}
          id="todos-os-cortes"
          popover="auto"
          className={styles.todos}
          aria-label="Todos os cortes"
        >
          {cortesComProduto.map((nome) => (
            <li key={nome}>
              <button
                type="button"
                aria-pressed={nome === corte}
                onPointerEnter={() => adiantarCorte(nome)}
                onClick={() => escolherCorte(nome)}
              >
                {nome}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.ladoCarne} aria-label="Carne escolhida">
        <div key={chave} className={styles.cabeca}>
          <Titulo nome={produto.name} />
          <div className={styles.resumo}>
            <p>{produto.tagline}</p>
            {produto.line !== "Dia a dia" && (
              <>
                <Nivel nome="Marmorização" valor={produto.marbling ?? 0} />
                <Nivel nome="Maciez" valor={produto.softness ?? 0} />
              </>
            )}
          </div>
        </div>

        <Carne produto={produto} />

        <div className={styles.texto}>
          <div className={styles.linhas} role="group" aria-label="Linha">
            {linhas.map(({ nome, logo, fundo }) => {
              const p = opcoes.find((o) => o.line === nome);
              return (
                p && (
                  <button
                    key={nome}
                    type="button"
                    aria-pressed={nome === linha}
                    style={{ backgroundColor: fundo }}
                    onPointerEnter={() => adiantar(fotoDe(p).src)}
                    onClick={() => nome !== linha && abrir(p)}
                  >
                    <img src={logo} alt={`Linha ${nome}`} />
                  </button>
                )
              );
            })}
          </div>
          {naLinha.length > 1 && (
            <div
              ref={faixaProdutos}
              className={styles.produtos}
              role="group"
              aria-label={`Produtos de ${corte} na linha ${linha}`}
            >
              {naLinha.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  aria-pressed={p === produto}
                  onPointerEnter={() => adiantar(fotoDe(p).src)}
                  onClick={() => abrir(p)}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
          <div key={chave} className={styles.sobe}>
            <p className={styles.descricao}>{produto.description}</p>
            <dl className={styles.dicas}>
              <div>
                <dt>
                  <Flame size={18} aria-hidden="true" /> Preparo sugerido
                </dt>
                <dd>{produto.suggestedPreparation}</dd>
              </div>
              {produto.line !== "Dia a dia" && (
                <div>
                  <dt>
                    <Wine size={18} aria-hidden="true" /> Harmonização
                  </dt>
                  <dd>{produto.harmonization}</dd>
                </div>
              )}
            </dl>
          </div>
          <Link to="/#lojas" className={styles.lojas}>
            <Button size="medium">Ver nossas lojas</Button>
          </Link>
        </div>
      </section>
    </motion.main>
  );
}
