import { kN, lerData, type Indice } from "@/lib/motor"

const cent = (t: unknown) => (typeof t === "string" && /^-?\d{1,2}(\.\d{1,2})?$/.test(t) ? Math.round(+t * 100) : null)
const pega = async (u: string) => { const r = await fetch(u, { signal: AbortSignal.timeout(15_000), credentials: "omit", referrerPolicy: "no-referrer" }); if (!r.ok) throw Error(`HTTP ${r.status}`); return r.json() }
/** Meses que saíram depois do último gravado. Mesma regra da rotina mensal: mês encerrado, até 5%, e Banco Central igual ao IBGE. */
export async function mesesNovos(x: Indice, hoje = new Date()): Promise<number[]> {
  const u = kN(x), atual = hoje.getFullYear() * 12 + hoje.getMonth(), m = (k: number) => String((k % 12) + 1).padStart(2, "0"), a = (k: number) => Math.floor(k / 12), v: number[] = []
  // o pedido começa no último mês já conhecido, então nunca vem vazio
  const bc = new Map(((await pega(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${x.sgs}/dados?formato=json&dataInicial=01/${m(u)}/${a(u)}&dataFinal=31/12/${hoje.getFullYear()}`)) as { data: string; valor: string }[]).map((r) => [lerData(r.data), r.valor]))
  for (let k = u + 1; k < atual && bc.has(k); k++) { const n = cent(bc.get(k)); if (n === null || Math.abs(n) > 500) throw Error("valor estranho"); v.push(n) }
  if (!v.length) return v
  const ibge = (await pega(`https://servicodados.ibge.gov.br/api/v3/agregados/${x.sidra[0]}/periodos/${a(u + 1)}${m(u + 1)}-${a(u + v.length)}${m(u + v.length)}/variaveis/${x.sidra[1]}?localidades=N1[all]`))[0].resultados[0].series[0].serie
  const certo = v.findIndex((n, i) => { const t = ibge[`${a(u + 1 + i)}${m(u + 1 + i)}`]; if (t !== undefined && cent(t) !== n) throw Error("fontes divergem"); return t === undefined })
  return certo < 0 ? v : v.slice(0, certo)
}
