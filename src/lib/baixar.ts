import { lerDia, lerValor, milharUS, num, type Colunas } from "@/lib/motor"
import type { Ajustes, Calculo, Sel } from "@/lib/calculo"
import { NOVA } from "@/lib/calculo"
import type { Arquivo } from "@/lib/arquivo"

const claude = () => (window as any).claude
export async function salvar(filename: string, data: string | Uint8Array) {
  if (claude()?.use) {
    const d = await claude().use("downloads")
    if (!d) throw Error("O download não está disponível aqui. Use Copiar coluna.")
    try { await d.save({ filename, data }) } catch (e: any) { throw Error(e?.code === "declined" ? "Download cancelado. Nada foi salvo." : "O download falhou. Tente de novo ou use Copiar coluna.") }
    return
  }
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob([data as BlobPart])); a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
/** Texto que o Excel executaria como fórmula ganha um apóstrofo; número, data e telefone ficam como estão. */
const mansa = (c: string) => (/^\s*[=+\-@]\s*\S/.test(c) && lerValor(c) == null && !lerDia(c) && !/^[+-]?[\d\s().-]+$/.test(c) ? "'" + c : c)
const celula = (sep: string) => (c: any) => { c = mansa(String(c ?? "")); return c.includes(sep) || /["\r\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c }

/** O CSV enviado volta igual, no mesmo separador e formato de número, com a coluna preenchida. */
export function csvPreenchido(a: Arquivo, c: Calculo, col: Colunas, sel: Sel, destino: number, ajustes: Ajustes) {
  const fora = new Set(c.ignoradas), tt = new Map(c.totais.map((t) => [t.n0, t])), m = new Map(c.linhas.map((r) => [r.n0, r])), sep = a.sep ?? ";"
  const us = milharUS(a.linhas.map((l) => l[sel.V] ?? "")), ponto = us || !a.linhas.some((l) => /,\d{1,2}$/.test(l[sel.V] ?? "")) && a.linhas.some((l) => /\.\d{1,2}$/.test(l[sel.V] ?? "")), tem = (re: RegExp) => a.linhas.some((l) => re.test(l[sel.V] ?? ""))
  const milP = ponto && tem(/\d,\d{3}\./), mil = !ponto && tem(/\d\.\d{3}(,|$)/), n = (v: number) => (ponto ? (milP ? (v / 100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ",") : (v / 100).toFixed(2)) : num(v / 100, 2, mil))
  return "\ufeff" + a.linhas.map((l, i) => {
    const r = m.get(i + 1), titulo = sel.H === NOVA && col.cab && i + 1 === col.pula, o = [...l]
    if (r || titulo) { while (o.length <= destino) o.push(""); o[destino] = titulo ? "Valor corrigido" : r!.erro ? "" : n(r!.corr!) }
    const t = tt.get(i + 1), aj = ajustes[i + 1]; if (t?.bate) { while (o.length <= destino) o.push(""); o[destino] = n(t.c) } else if ((t || fora.has(i + 1)) && o.length > destino) o[destino] = ""
    if (aj?.I) o[sel.I] = aj.I; if (aj?.V) o[sel.V] = aj.V; if (aj?.F) o[sel.F] = aj.F
    return o.map(celula(sep)).join(sep)
  }).join("\r\n")
}
