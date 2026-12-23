import type * as React from "react"
import { Fragment, memo, useEffect, useLayoutEffect, useRef, useState } from "react"
import { useWindowVirtualizer } from "@tanstack/react-virtual"
import { ChevronDownIcon } from "lucide-react"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Field, FieldError } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { cn } from "@/lib/utils"
import type { Linha } from "@/lib/calculo"
import { MES, diaBR, k0, lerData, lerDia, lerValor, mesAntes, num, porque, reais, rot, type Indice } from "@/lib/motor"

/** Número de processo só quebra depois de hífen ou ponto. */
const Quebra = ({ t }: { t: string }) => <>{t.split(/(?<=[-.\/])/).map((p, i) => <Fragment key={i}>{p}<wbr /></Fragment>)}</>
/** Variações mês a mês, em blocos por ano, com o acumulado de cada um para conferir. */
const Meses = ({ r, x }: { r: Linha; x: Indice }) => {
  if (!r.n) return <p>Nenhum índice entra nesse período, então o valor não muda.</p>
  const anos = new Map<number, number[]>()
  for (let k = r.a!; k <= r.b!; k++) { const a = Math.floor(k / 12); anos.has(a) ? anos.get(a)!.push(k) : anos.set(a, [k]) }
  const v = (k: number) => x.v[k - k0(x)]
  return (
    <>
      <p className="mb-3">{r.n} {r.n > 1 ? "índices" : "índice"}, de {rot(r.a!)} a {rot(r.b!)}. Fator {num(r.fator!, 8)}, correção de {num((r.fator! - 1) * 100, 2)}%.{r.piso && <b> Como o período teve deflação, vale o valor original.</b>}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(7.75rem,1fr))] gap-x-6 gap-y-4">
        {[...anos].map(([a, ks]) => (
          <section key={a} aria-label={`${a}`}>
            <h3 className="mb-1 flex justify-between border-b border-input pb-0.5 font-bold"><span>{a}</span><span>{num((ks.reduce((p, k) => p * (1 + v(k) / 10000), 1) - 1) * 100, 2)}%</span></h3>
            <ol>{ks.map((k) => <li key={k} className="flex justify-between"><span className="text-muted-foreground">{MES[k % 12]}</span><span>{num(v(k) / 100, 2)}%</span></li>)}</ol>
          </section>
        ))}
      </div>
    </>
  )
}

export type Campo = "I" | "V" | "F"
type Editar = { por(n0: number, campo: Campo, texto: string, jeito?: "fica" | "solto"): void; varios(n0: number, campo: Campo, textos: string[]): void; ignorar(n0: number): void; tirar(n0: number): void }
const DATA = { I: "Data de início", F: "Data final", V: "Valor" }

// 31132020 e 5/2/20 viram dd/mm/aaaa
const arruma = (v: string) => {
  v = v.replace(/^(\d{2})\/(\d{2})(\d{4})$/, "$1/$2/$3")
  const m = /^\d{1,2}[/.-]\d{1,2}[/.-](\d{2}|\d{4})$/.test(v) && lerDia(v)
  return m ? diaBR(m) : v
}
/** O que já vem no campo: a data escrita na planilha, com dia e mês no lugar se estavam trocados. */
const sugere = (v: string) => { const t = mesAntes(v) && lerDia(v, true); return t ? diaBR(t) : /^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$/.test(v) ? v : "" }
/** Barras entram sozinhas; quem digita as suas não ganha barras dobradas. */
export function mascara(v: string, antes: string) {
  if (/^\d{8}$/.test(v)) return `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`
  v = v.replace(/\/{2,}/g, "/")
  return v.length > antes.length && (/^\d{2}$/.test(v) || (/^\d{2}\/\d{2}$/.test(v) && +v.slice(3) <= 12)) ? v + "/" : v
}
/** Completa ou corrige a data ou o valor sem sair da tabela. */
function Completar({ r, editar }: { r: Linha; editar: Editar }) {
  const campo: Campo = (r.erro === "valor" ? "V" : r.erro === "fim" || r.erro === "depois" || (r.erro === "ordem" && r.fimTxt !== undefined) ? "F" : "I"), id = `falta-${r.n0}`
  const [inicial] = useState(campo === "I" ? (r.erro === "ini" ? sugere(r.ini) : r.ini) : campo === "F" ? (r.erro === "fim" ? sugere(r.fimTxt ?? "") : r.fimTxt ?? "") : ""), [t, setT] = useState(inicial), [ruim, setRuim] = useState("")
  const cru = (campo === "F" ? r.fimTxt : campo === "I" ? r.ini : "") ?? "", igual = !!cru && t.trim() === cru.trim() // ainda é o que está errado na planilha
  const usar = () => { const v = arruma(t.trim()), ok = campo === "V" ? lerValor(v) != null : lerData(v) != null; ok && !igual ? editar.por(r.n0, campo, v) : ok ? setRuim("É o mesmo que já está na linha. Mude antes de usar.") : setRuim(campo === "V" ? `“${v}” não é um valor. Use o formato 3.199,90.` : `${porque(v)}${/^\d+\D\d+\D\d{4}$/.test(v) ? "" : " Use dia, mês e ano, como 03/11/2022."}`) }
  return (
    <Field data-invalid={!!ruim || undefined} className="mt-1.5 max-w-60 gap-1">
      <InputGroup className="text-foreground">
        <InputGroupInput id={id} data-inicial={inicial} className="scroll-mt-14 scroll-mb-28" aria-label={`${DATA[campo]} da linha ${r.n0}`} aria-invalid={!!ruim || undefined} aria-describedby={[`motivo-${r.n0}`, ruim && id + "-e"].filter(Boolean).join(" ") || undefined} inputMode={campo === "V" ? "decimal" : "numeric"} autoComplete="off" placeholder={campo === "V" ? "0,00" : "dd/mm/aaaa"} value={t} onFocus={(e) => e.target.select()} onBlur={(e) => { // saiu do campo com algo válido: vale como Usar
            if (igual || t === inicial || e.currentTarget.closest("[data-slot=field]")?.contains(e.relatedTarget)) return
            const v = arruma(t.trim()); if (campo === "V" ? lerValor(v) != null : lerData(v) != null) editar.por(r.n0, campo, v, "solto") }}
          onPaste={(e) => { const l = e.clipboardData.getData("text/plain").trimEnd().split(/\r?\n/); if (l.length > 1) { e.preventDefault(); editar.varios(r.n0, campo, l.map((x) => x.trim())) } }}
          onChange={(e) => { setRuim(""); setT(campo === "V" ? e.target.value : mascara(e.target.value.trim(), t)) }} onKeyDown={(e) => { if (e.key === "Enter") usar() }} />
        <InputGroupAddon align="inline-end"><InputGroupButton size="sm" variant="secondary" disabled={!t.trim() || igual} aria-label={`Usar na linha ${r.n0}`} onClick={usar}>Usar</InputGroupButton></InputGroupAddon>
      </InputGroup>
      {ruim && <FieldError id={id + "-e"}>{ruim}</FieldError>}
      <Button variant="link" size="xs" className="relative w-fit! self-start px-0 text-sm text-foreground underline after:absolute after:-inset-x-2 after:-inset-y-1.5" aria-label={`Ignorar linha ${r.n0}`} onClick={() => editar.ignorar(r.n0)}>Ignorar linha</Button>
    </Field>
  )
}
const EDITA = new Set(["ini", "valor", "fim", "ordem", "antes"])

type Props = { linhas: Linha[]; indice: Indice; temFim: boolean; temDesc: boolean; total?: { o: number; c: number; nome: string }; editar: Editar; trecho?: (r: Linha) => string }
export const Resultados = memo(function Resultados({ linhas, indice, temFim, temDesc, total, editar, trecho }: Props) {
  const caixa = useRef<HTMLDivElement>(null), [margem, setMargem] = useState(0)
  useLayoutEffect(() => { const t = (caixa.current?.getBoundingClientRect().top ?? 0) + scrollY + 41; if (Math.abs(t - margem) > 1) setMargem(t) })
  const [aberta, abrirLinha] = useState<number | null>(null), [saindo, setSaindo] = useState<number | null>(null)
  const setAberta = (n: number | null) => { if (aberta !== null && aberta !== n) { setSaindo(aberta); setTimeout(() => setSaindo((s) => (s === aberta ? null : s)), 200) } abrirLinha(n) }
  // Linha aberta perto do fim da tela: traz os meses à vista
  useEffect(() => {
    const r = aberta === null ? null : document.getElementById(`linha-${aberta}`)?.getBoundingClientRect()
    if (r) { const falta = r.bottom - (innerHeight - 16); if (falta > 0) scrollBy({ top: Math.min(falta, r.top - 42) }) }
  }, [aberta])
  const virtual = linhas.length > 60
  const v = useWindowVirtualizer({ count: linhas.length, estimateSize: () => (temDesc ? 65 : 49), overscan: 24, enabled: virtual, scrollMargin: margem })
  const itens = virtual ? v.getVirtualItems() : linhas.map((_, index) => ({ index, start: 0, end: 0 }))
  const antes = virtual && itens.length ? itens[0].start - margem : 0
  const depois = virtual && itens.length ? v.getTotalSize() + margem - itens[itens.length - 1].end : 0
  const [cols, setCols] = useState(4) // no celular a coluna Valor some
  useLayoutEffect(() => { const m = matchMedia("(min-width: 40rem)"), f = () => setCols(m.matches ? 4 : 3); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f) }, [])
  const vao = (h: number) => h > 0 && <TableBody aria-hidden="true"><TableRow className="border-0! hover:bg-transparent"><TableCell className="vao p-0" style={{ height: h }} /></TableRow></TableBody>
  const sub = "block text-sm break-words text-muted-foreground"
  return (
    <div ref={caixa} onKeyDown={(e) => { if (e.key === "Escape" && aberta !== null) { const n = aberta; setAberta(null); caixa.current?.querySelector<HTMLElement>(`[data-l="${n}"]`)?.focus() } }}>
      <Table className="table-fixed" aria-rowcount={linhas.length + 1} aria-label="Valores corrigidos">
        <TableHeader className="sticky top-0 z-10 bg-background shadow-[inset_0_-1px_0_var(--border)]">
          <TableRow className="hover:bg-transparent">
            <TableHead>Data</TableHead>
            <TableHead className="hidden w-40 text-right sm:table-cell">Valor</TableHead>
            <TableHead className="w-40 text-right sm:w-44">Corrigido</TableHead>
            <TableHead className="w-11 p-0"><span className="sr-only">Meses</span></TableHead>
          </TableRow>
        </TableHeader>
        {vao(antes)}
        {itens.map(({ index }, ordem) => {
          const r = linhas[index], ab = aberta === r.n0, achado = trecho?.(r)
          return (
            <TableBody key={r.n0} id={`linha-${r.n0}`} style={{ "--i": ordem } as React.CSSProperties} data-index={index} ref={virtual ? v.measureElement : undefined}>
              <TableRow aria-rowindex={index + 2} className={cn("h-12", r.erro && "*:align-top", ab && "border-b-0! bg-muted")}>
                <TableCell className="whitespace-normal">
                  {r.ini || "Sem data"}{temFim && r.fim != null && <span className="text-muted-foreground"> até {rot(r.fim)}</span>}
                  {temDesc && r.desc && <span className={cn(sub, "line-clamp-2")}><Quebra t={r.desc} /></span>}
                  {achado && <span className={cn(sub, "line-clamp-2")}>{achado}</span>}
                  {r.aj && <span className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">Digitado aqui<Button variant="link" size="xs" className="relative after:absolute after:-inset-x-2 after:-inset-y-2.5 px-0 text-sm text-foreground underline" aria-label={`Desfazer o que foi digitado na linha ${r.n0}`} onClick={() => editar.tirar(r.n0)}>Desfazer</Button></span>}
                  {r.erro && <span className="block text-[0.9375rem] text-destructive"><span id={`motivo-${r.n0}`}>Linha {r.n0}. {r.motivo}</span>{!r.formula && (EDITA.has(r.erro) || (r.erro === "depois" && temFim)) && <Completar key={r.erro + r.ini + r.fimTxt} r={r} editar={editar} />}</span>}
                </TableCell>
                <TableCell className="hidden truncate text-right sm:table-cell">{r.erro ? r.bruto || "–" : reais(r.orig!)}</TableCell>
                <TableCell className="text-right font-bold text-valor">{r.erro ? "–" : reais(r.corr!)}<span className="block truncate text-sm font-normal text-muted-foreground sm:hidden">{r.erro ? r.bruto : `era ${reais(r.orig!)}`}</span></TableCell>
                <TableCell className="p-0">{!r.erro && <Button variant="ghost" size="icon" className="scroll-mt-14" data-l={r.n0} aria-expanded={ab} aria-controls={ab ? `meses-${r.n0}` : undefined} aria-label={`Ver os meses da linha ${r.n0}`} onClick={() => setAberta(ab ? null : r.n0)}><ChevronDownIcon className={cn("transition-transform duration-200", ab && "rotate-180")} /></Button>}</TableCell>
              </TableRow>
              {(ab || saindo === r.n0) && !r.erro && <TableRow id={`meses-${r.n0}`} className="bg-muted hover:bg-muted"><TableCell colSpan={cols} className="p-0 whitespace-normal"><div className="surge" data-entra={ab || undefined} data-fecha={!ab || undefined} inert={!ab}><div><div className="px-2 pb-4"><Meses r={r} x={indice} /></div></div></div></TableCell></TableRow>}
            </TableBody>
          )
        })}
        {vao(depois)}
        {total && <TableFooter className="border-0 bg-secondary font-bold"><TableRow className="h-12 hover:bg-transparent">
          <TableCell className="whitespace-normal">{total.nome}</TableCell><TableCell className="hidden text-right sm:table-cell">{reais(total.o)}</TableCell><TableCell className="text-right">{reais(total.c)}</TableCell><TableCell />
        </TableRow></TableFooter>}
      </Table>
    </div>
  )
})
