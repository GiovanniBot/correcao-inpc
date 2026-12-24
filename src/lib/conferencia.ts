// O que a conferência mensal (confere.mjs) grava e o que o site mostra dela.
export type Item = { id: "bc" | "ipea" | "conta" | "numero" | "calculadora"; casos: number; iguais: number; ok: boolean; maior?: number; desde?: string; centavo?: number; semResposta?: boolean }
export type Rodada = { dia: string; indice: string; de: string; ate: string; semente: number; arquivo: string; pdf?: string; ok: boolean; itens: Item[] }

/** O que não dá para automatizar: o IBGE recusa os servidores do GitHub, e o DrCalc é um site de terceiros. */
export const A_MAO = [
  { dia: "2026-12-23", com: "IBGE, tabela 1736", deu: "389 de 389 meses iguais" },
  { dia: "2026-12-23", com: "DrCalc, INPC-IBGE", deu: "960 de 960 valores iguais" },
]
export const REPO = "https://github.com/GiovanniBot/correcao-inpc"

export const TITULO: Record<Item["id"], string> = {
  bc: "Índice de cada mês, igual ao do Banco Central",
  ipea: "Índice de cada mês, igual ao do Ipea, que republica o IBGE",
  conta: "Contas com valores sorteados, em todos os períodos possíveis",
  numero: "Variação de cada mês, refeita pelo número-índice publicado no Ipea",
  calculadora: "Fator igual ao da Calculadora do Cidadão, do Banco Central",
}
/** O índice sai uma vez por mês, até o dia 20. Passou disso sem conferência, não é mais verde. */
export const VALE_DIAS = 45
export type Situacao = "certo" | "diferente" | "atrasado"
export function situacao(r: Rodada | undefined, hoje = new Date()): Situacao {
  if (!r) return "atrasado"
  if (!r.ok) return "diferente"
  const [a, m, d] = r.dia.split("-").map(Number)
  return (hoje.getTime() - new Date(a, m - 1, d).getTime()) / 864e5 > VALE_DIAS ? "atrasado" : "certo"
}
export const dataBR = (dia: string) => dia.split("-").reverse().join("/")
const mil = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ".")
export const quanto = (i: Item) => (i.semResposta ? "não respondeu" : i.casos === i.iguais ? `${mil(i.casos)} iguais` : `${mil(i.iguais)} de ${mil(i.casos)}`)
export function nota(i: Item): string {
  if (i.semResposta) return "O site do Banco Central não respondeu nesta rodada. Os outros itens não dependem dele."
  if (i.id === "numero") return `Dividir um número-índice pelo outro é outro jeito de corrigir, e arredonda diferente. No pior mês, ${i.desde}, muda R$\u00a0${((i.maior ?? 0) * 1e4).toFixed(2).replace(".", ",")} em cada R$\u00a010.000,00 de resultado.`
  if (i.id === "calculadora") return `${i.centavo ? `Em ${i.centavo} ${i.centavo > 1 ? "valores" : "valor"}, o resultado final mudou` : "Nenhum resultado final mudou"}${i.centavo ? ` por arredondamento, no máximo R$\u00a0${((i.maior ?? 0) / 100).toFixed(2).replace(".", ",")}` : ""}. O Banco Central arredonda o fator em 7 casas.`
  return ""
}
