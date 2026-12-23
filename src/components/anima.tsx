import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"

const FECHA = 200
/** Enquanto dados novos entram, os avisos já chegam abertos: só o bloco inteiro se move. */
export const calma = { ate: Infinity }
const parado = () => matchMedia("(prefers-reduced-motion: reduce)").matches

/** Abre e fecha empurrando o resto aos poucos, em vez de fazer a página pular. Sem filhos, fecha e some. */
export function Surge({ children, aoSair }: { children?: ReactNode; aoSair?(): void }) {
  const vivo = !!children, [mostra, setMostra] = useState(vivo), ultimo = useRef<ReactNode>(children), agora = () => typeof performance !== "undefined" && performance.now() > calma.ate
  const [entra, setEntra] = useState(agora)
  if (vivo) ultimo.current = children
  if (vivo && !mostra) { setMostra(true); setEntra(agora()) }
  useEffect(() => { if (!entra) return; const t = setTimeout(() => setEntra(false), 300); return () => clearTimeout(t) }, [entra])
  useEffect(() => { if (vivo) return; const t = setTimeout(() => { setMostra(false); aoSair?.() }, FECHA); return () => clearTimeout(t) }, [vivo])
  return vivo || mostra ? <div className="surge" data-entra={(vivo && entra) || undefined} data-fecha={!vivo || undefined} inert={!vivo}><div>{ultimo.current}</div></div> : null
}
/** Lista em que cada item entra e sai com Surge. A chave diz quem é quem. */
export function ListaSurge({ itens }: { itens: [string, ReactNode][] }) {
  const [, refaz] = useState(0), antes = useRef<string[]>([]), novos = new Map(itens)
  const ordem = itens.map(([c]) => c)
  antes.current.forEach((c, i) => { if (!novos.has(c)) ordem.splice(Math.min(i, ordem.length), 0, c) })
  antes.current = ordem
  return ordem.map((c) => <Surge key={c} aoSair={() => { antes.current = antes.current.filter((k) => k !== c); refaz((n) => n + 1) }}>{novos.get(c)}</Surge>)
}
/** Número que corre até o novo valor. Escreve direto na tela, sem redesenhar o resto do app. */
export function Numero({ valor, formata }: { valor: number; formata(n: number): string }) {
  const e = useRef<HTMLSpanElement>(null), de = useRef(valor)
  useLayoutEffect(() => {
    const a = de.current; de.current = valor
    if (a === valor || parado()) return
    const t0 = performance.now(), dura = 650; let q = 0
    const anda = (t: number) => { const p = Math.min(1, Math.max(0, (t - t0) / dura)), k = 1 - (1 - p) ** 4; if (e.current) e.current.textContent = formata(Math.round(a + (valor - a) * k)); if (p < 1) q = requestAnimationFrame(anda) }
    anda(t0); q = requestAnimationFrame(anda)
    return () => { cancelAnimationFrame(q); if (e.current) e.current.textContent = formata(valor) }
  }, [valor])
  return <span ref={e}>{formata(valor)}</span>
}
