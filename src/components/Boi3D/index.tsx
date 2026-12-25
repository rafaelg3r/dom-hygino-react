import styles from "./styles.module.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Cena } from "./cena";
import { cortesComProduto } from "./produtosPorCorte";
import binUrl from "./boi.bin?url";

type Boi3DProps = {
  corte: string | null;
  onEscolher: (corte: string) => void;
  /** Cursor sobre um corte, antes do clique. */
  onPassar?: (corte: string) => void;
};

export default function Boi3D({ corte, onEscolher, onPassar }: Boi3DProps) {
  const caixa = useRef<HTMLDivElement>(null);
  const etiqueta = useRef<HTMLDivElement>(null);
  const cena = useRef<Cena | null>(null);
  // corte clicado no próprio boi: a pessoa já está olhando para ele, a câmera não gira
  const clicado = useRef<string | null>(null);
  const [estado, setEstado] = useState<"carregando" | "pronto" | "erro">(
    "carregando",
  );

  const aoEscolher = useEffectEvent((nome: string) => {
    clicado.current = nome;
    onEscolher(nome);
  });
  const aoPassar = useEffectEvent((nome: string) => onPassar?.(nome));
  const mostrarInicial = useEffectEvent((c: Cena) => c.escolher(corte, true));

  useEffect(() => {
    const cancelar = new AbortController();
    (async () => {
      try {
        // three.js só é baixado por quem abre esta página
        const [{ montarCena }, { lerMalha }, resposta] = await Promise.all([
          import("./cena"),
          import("./malha"),
          fetch(binUrl, { signal: cancelar.signal }),
        ]);
        if (!resposta.ok) throw new Error(`boi.bin: ${resposta.status}`);
        const malha = await lerMalha(await resposta.arrayBuffer());
        if (cancelar.signal.aborted) return;
        const nova = montarCena({
          caixa: caixa.current!,
          etiqueta: etiqueta.current!,
          malha,
          clicavel: (nome) => cortesComProduto.includes(nome),
          aoEscolher: (nome) => aoEscolher(nome),
          aoPassar: (nome) => aoPassar(nome),
        });
        cena.current = nova;
        await nova.pronta;
        if (cancelar.signal.aborted) return;
        mostrarInicial(nova);
        setEstado("pronto");
      } catch (erro) {
        if (cancelar.signal.aborted) return;
        console.error(erro);
        setEstado("erro");
      }
    })();
    return () => {
      cancelar.abort();
      cena.current?.destruir();
      cena.current = null;
    };
  }, []);

  useEffect(() => {
    cena.current?.escolher(corte, corte !== clicado.current);
    clicado.current = null;
  }, [corte]);

  return (
    <div className={styles.palco} data-estado={estado}>
      <div ref={caixa} className={styles.tela} />
      <div ref={etiqueta} className={styles.etiqueta} hidden />
      {estado !== "pronto" && (
        <p className={styles.aviso} role="status">
          {estado === "carregando"
            ? "Carregando o boi"
            : "O boi 3D não abriu neste navegador. Escolha o corte na lista."}
        </p>
      )}
    </div>
  );
}
