import { useEffect, useState } from "react"
import { CircleAlertIcon, CircleCheckIcon, ClockIcon } from "lucide-react"
import historico from "../../conferencias/historico.json"
import { dataBR, situacao, type Rodada } from "@/lib/conferencia"
import { cn } from "@/lib/utils"

export const RODADAS = historico as Rodada[]
export const ultima = (ind: string) => RODADAS.find((r) => r.indice === ind)
/** O HTML sai pronto no dia da conferência; se está atrasada, só o relógio de quem abre sabe. */
export function useSituacao(r?: Rodada) {
  const [s, setS] = useState(() => situacao(r, r && new Date(`${r.dia}T12:00`)))
  useEffect(() => setS(situacao(r)), [r])
  return s
}
export const ICONE = { certo: CircleCheckIcon, diferente: CircleAlertIcon, atrasado: ClockIcon }

/** Abre em outra aba: sair desta página apagaria a planilha da pessoa. */
export function Conferido({ ind }: { ind: string }) {
  const r = ultima(ind), s = useSituacao(r), Icone = ICONE[s]
  if (!r) return null
  return (
    <a href="https://giovannibot.github.io/correcao-inpc/conferencia.html" target="_blank" rel="noreferrer" className="-mx-1 inline-flex items-start gap-2 rounded-md px-1 py-1 leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Icone className={cn("mt-0.5 size-5 shrink-0", s === "certo" ? "text-certo" : s === "diferente" ? "text-destructive" : "text-muted-foreground")} aria-hidden="true" />
      <span>{s === "certo" ? `Conta conferida com o Banco Central em ${dataBR(r.dia)}.` : s === "diferente" ? `A conferência de ${dataBR(r.dia)} achou diferença.` : `A última conferência da conta foi em ${dataBR(r.dia)}.`} <span className="underline underline-offset-4">Ver o resultado</span></span>
    </a>
  )
}
