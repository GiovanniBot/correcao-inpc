// Acrescenta em src/lib/series.ts os meses que saíram. Só grava o que o Banco Central e o Ipea publicam igual. Os dois republicam o IBGE, que não aceita acesso dos servidores do GitHub.
// Rodado pelo GitHub (.github/workflows/indices.yml); à mão: node atualiza.mjs
import { appendFileSync, readFileSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

const SERIES = [{ nome: "INPC", sgs: 188, ipea: "PRECOS12_INPCBR12", inicio: 1994 * 12 + 6 }] // mês contínuo: ano * 12 + mês - 1
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"], rot = (k) => `${MES[k % 12]}/${Math.floor(k / 12)}`
const cent = (t) => { const v = Math.round(parseFloat(t) * 100); if (!Number.isFinite(v)) throw Error(`Valor que não é número: ${t}`); return v }

async function json(url, busca, espera) {
  for (let i = 1; ; i++) try {
    const r = await busca(url, { headers: { accept: "application/json", "user-agent": "correcao-inpc" }, signal: AbortSignal.timeout(30_000) })
    if (!r.ok) throw Error(`HTTP ${r.status}`)
    return await r.json()
  } catch (e) { if (i === 7) throw Error(`${new URL(url).host} não respondeu: ${e.message}${e.cause?.code ? ` (${e.cause.code})` : ""}`); await new Promise((ok) => setTimeout(ok, i * espera)) }
}

/** Compara a série gravada com as duas fontes e devolve os meses novos. Qualquer divergência para tudo. */
export async function novos(s, gravada, { busca = fetch, hoje = new Date(), espera = 10_000 } = {}) {
  const bc = await json(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${s.sgs}/dados?formato=json&dataInicial=01/${String((s.inicio % 12) + 1).padStart(2, "0")}/${Math.floor(s.inicio / 12)}&dataFinal=31/12/${hoje.getFullYear()}`, busca, espera)
  if (!Array.isArray(bc) || bc.length < gravada.length) throw Error(`O Banco Central devolveu ${bc?.length ?? "nada"}, e já temos ${gravada.length} meses.`)
  bc.forEach((r, i) => { const [, m, a] = r.data.split("/").map(Number); if (a * 12 + m - 1 !== s.inicio + i) throw Error(`Falta ou sobra mês no Banco Central: esperava ${rot(s.inicio + i)}, veio ${r.data}.`) })
  gravada.forEach((v, i) => { if (cent(bc[i].valor) !== v) throw Error(`${rot(s.inicio + i)} mudou no Banco Central: aqui ${v / 100}, lá ${bc[i].valor}. Confira antes de trocar.`) })
  const chegou = []
  if (bc.length > gravada.length) {
    const ipea = new Map((await json(`https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='${s.ipea}')`, busca, espera)).value.map((r) => [+r.VALDATA.slice(0, 4) * 12 + +r.VALDATA.slice(5, 7) - 1, r.VALVALOR]))
    for (let i = gravada.length; i < bc.length; i++) {
      const k = s.inicio + i, v = cent(bc[i].valor), t = ipea.get(k)
      if (t === undefined) { console.log(`${rot(k)} ainda não está no Ipea. Tento de novo amanhã.`); break }
      if (+Number(t).toFixed(4) !== v / 100) throw Error(`${rot(k)} diverge: Banco Central ${bc[i].valor}, Ipea ${t}.`)
      if (Math.abs(v) > 500) throw Error(`${rot(k)} veio com ${bc[i].valor}%. É alto demais para entrar sem alguém olhar.`)
      chegou.push(v)
    }
  }
  const ultimo = s.inicio + gravada.length + chegou.length - 1, devia = hoje.getFullYear() * 12 + hoje.getMonth() - 1
  if (hoje.getDate() >= 20 && ultimo < devia) throw Error(`Já é dia ${hoje.getDate()} e o ${s.nome} de ${rot(ultimo + 1)} não saiu. Confira no site do IBGE.`)
  return { chegou, ultimo }
}
/** Escreve a lista de volta, uma linha por ano. */
export function grava(texto, s, v) {
  const anos = new Map()
  v.forEach((x, i) => { const a = Math.floor((s.inicio + i) / 12); anos.set(a, [...(anos.get(a) ?? []), x]) })
  const re = new RegExp(`(export const ${s.nome} = \\[[^\\n]*\\n)[\\s\\S]*?(\\n\\])`)
  if (!re.test(texto)) throw Error(`Não achei ${s.nome} em series.ts.`)
  return texto.replace(re, (_, a, b) => a + [...anos].map(([y, l]) => `  /* ${y} */ ${l.join(", ")},`).join("\n") + b)
}
export { SERIES, rot }

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const arq = new URL("./src/lib/series.ts", import.meta.url), atual = await import(arq.href), ditos = []
  let texto = readFileSync(arq, "utf8")
  for (const s of SERIES) {
    const { chegou, ultimo } = await novos(s, atual[s.nome])
    if (chegou.length) { texto = grava(texto, s, [...atual[s.nome], ...chegou]); ditos.push(`${s.nome} de ${chegou.length > 1 ? `${rot(ultimo - chegou.length + 1)} a ` : ""}${rot(ultimo)}: ${chegou.map((v) => (v / 100).toFixed(2).replace(".", ",") + "%").join(", ")}`) }
    else console.log(`${s.nome}: nada novo. Último mês: ${rot(ultimo)}. Os ${atual[s.nome].length} meses gravados conferem com o Banco Central.`)
  }
  if (ditos.length) { writeFileSync(arq, texto); console.log(ditos.join("\n")); if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `novo=${ditos.join("; ")}\n`) }
}
