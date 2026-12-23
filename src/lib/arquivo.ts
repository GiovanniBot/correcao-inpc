import { colunas, semSobra, tabela } from "@/lib/motor"
import type { Planilha } from "@/lib/planilha"
export type Arquivo = { nome: string; linhas: string[][]; plan?: Planilha; aba: number; buf?: ArrayBuffer; csv?: string; sep?: string; bytes?: number; id?: string; uteis?: number[] }

const util = (l: string[][]) => { const c = colunas(l); return c.I >= 0 && c.V >= 0 ? 2 : c.qd.some(Boolean) && c.qv.some(Boolean) ? 1 : 0 }

/** Abre Excel ou CSV. Só devolve o que tem data e valor; senão, explica o que houve e o que fazer. */
export async function lerArquivo(nome: string, buf: ArrayBuffer, abaPedida?: number): Promise<Arquivo> {
  const b = new Uint8Array(buf, 0, Math.min(8, buf.byteLength)), excel = /\.(xlsx|xlsm)$/i.test(nome)
  if (!buf.byteLength) throw Error(`“${nome}” está vazio.`)
  if (b[0] === 0xd0 && b[1] === 0xcf)
    throw Error(excel ? `“${nome}” está protegido por senha. Tire a senha no Excel e abra de novo.` : `“${nome}” está no formato antigo do Excel. Salve como .xlsx e abra de novo.`)
  if (b[0] === 0x25 && b[1] === 0x50) throw Error(`“${nome}” é um PDF. Abra a planilha original, em .xlsx ou .csv.`)
  if (b[0] === 0x50 && b[1] === 0x4b) {
    let plan: Planilha
    try { plan = await (await import("@/lib/planilha")).abrir(buf) } catch { throw Error(`“${nome}” está incompleto ou danificado. Abra no Excel, salve de novo e tente com a nova cópia.`) }
    const notas = plan.abas.map((_, i) => util(plan.ler(i))), melhor = Math.max(0, ...notas) as 0 | 1 | 2
    if (!melhor && plan.abas.some((_, i) => plan.semConta(i).size > 0)) throw Error(`“${nome}” tem fórmulas sem resultado salvo. Abra no Excel, salve e abra aqui de novo.`)
    if (!melhor) throw Error(`Não encontrei datas e valores em “${nome}”. O arquivo precisa de uma coluna com datas, como 03/11/2022, e outra com valores, como 3.199,90. Se a data aparece como 44868, formate a coluna como data no Excel.`)
    const aba = abaPedida ?? (notas[plan.frente] === melhor ? plan.frente : notas.indexOf(melhor))
    return { nome, plan, aba, linhas: plan.ler(aba), buf, uteis: notas.flatMap((n, i) => (n === 2 ? [i] : [])) }
  }
  if (excel) throw Error(`“${nome}” não é uma planilha do Excel, apesar do nome. Confira o arquivo.`)
  if (new Uint8Array(buf, 0, Math.min(4096, buf.byteLength)).includes(0)) throw Error(`“${nome}” não é uma planilha. Abra um arquivo .xlsx ou .csv.`)
  let t: string
  try { t = new TextDecoder("utf-8", { fatal: true }).decode(buf) } catch { t = new TextDecoder("windows-1252").decode(buf) }
  return lerTexto(nome, t)
}
export function lerTexto(nome: string, t: string): Arquivo {
  t = semSobra(t)
  const linhas = tabela(t)
  if (!util(linhas)) throw Error(`Não encontrei datas e valores em “${nome}”. O arquivo precisa de uma coluna com datas, como 03/11/2022, e outra com valores, como 3.199,90. Se a data aparece como 44868, formate a coluna como data no Excel.`)
  return { nome, linhas, aba: 0, csv: t, sep: t.includes("\t") ? "\t" : t.includes(";") ? ";" : "," }
}
