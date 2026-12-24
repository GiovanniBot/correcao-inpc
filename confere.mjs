// Confere cada índice do site com as fontes oficiais e grava o relatório público em conferencias/.
// Rodado pelo GitHub quando sai índice novo (.github/workflows/indices.yml). Para repetir uma rodada: node --experimental-strip-types confere.mjs --semente 123
// Usa o mesmo código de conta do site (src/lib/motor.ts). A conta de comparação é outra: só com inteiros, a partir do que o Banco Central devolve na hora.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { gravaPdf, nomePdf } from "./pdf.mjs"
import { INDICES, corrigir, k0, kN, num, rot } from "./src/lib/motor.ts"
import { A_MAO, TITULO, dataBR, nota, quanto } from "./src/lib/conferencia.ts"

const POR_PERIODO = 10, CONSULTAS = 40
const m2 = (k) => String((k % 12) + 1).padStart(2, "0"), ano = (k) => Math.floor(k / 12)
const cent = (t) => { if (typeof t !== "string" || !/^-?\d{1,2}(\.\d{1,2})?$/.test(t)) throw Error(`Índice que não é número: ${String(t).slice(0, 20)}`); return Math.round(+t * 100) }
const AGENTE = "correcao-inpc (https://github.com/GiovanniBot/correcao-inpc)"
/** Fonte fora do ar não é diferença: a rodada para sem relatório, e o GitHub avisa. */
export class SemFonte extends Error {}

async function json(url, { busca, espera }) {
  for (let i = 1; ; i++) try {
    const r = await busca(url, { headers: { accept: "application/json", "user-agent": AGENTE }, signal: AbortSignal.timeout(60_000) })
    if (!r.ok) throw Error(`HTTP ${r.status}`)
    return await r.json()
  } catch (e) { if (i === 7) throw new SemFonte(`${new URL(url).host} não respondeu: ${e.message}${e.cause?.code ? ` (${e.cause.code})` : ""}`); await new Promise((ok) => setTimeout(ok, i * espera)) }
}
/** Sorteio que se repete com a mesma semente. */
const sorteio = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
/** De 1 centavo a R$ 10 milhões, com tantos valores pequenos quanto grandes. */
const valor = (r) => Math.round(10 ** (r() * 9))
const reais = (c) => num(c / 100, 2), pct = (c) => `${num(c / 100, 2)}%`

async function calculadora(sgs, nome, a, b, c, { busca }) {
  const corpo = new URLSearchParams({ aba: "1", selIndice: `${String(sgs).padStart(5, "0")}${nome}`, dataInicial: `${m2(a)}/${ano(a)}`, dataFinal: `${m2(b)}/${ano(b)}`, valorCorrecao: num(c / 100, 2, false), idIndice: "", nomeIndicePeriodo: "" })
  const r = await busca("https://www3.bcb.gov.br/CALCIDADAO/publico/corrigirPorIndice.do?method=corrigirPorIndice", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": AGENTE }, body: corpo, signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw Error(`HTTP ${r.status}`)
  const t = new TextDecoder("latin1").decode(await r.arrayBuffer()).replace(/<[^>]*>|&nbsp;/g, " ").replace(/\s+/g, " ")
  const f = t.match(/ndice de corre[^\d]{1,20}no per[^\d]{1,10}?odo\s*(\d+),(\d{7,8})\b/), v = t.match(/Valor corrigido na data final\s*R\$\s*([\d.]+),(\d{2})\b/)
  if (!f || !v) throw Error("resposta em outro formato")
  return { fator7: BigInt(f[1]) * 10_000_000n + BigInt(f[2].slice(0, 7)), corr: Number(v[1].replace(/\./g, "") + v[2]) }
}

export async function confere(nome, x, { semente, busca = fetch, espera = 10_000, pausa = 1000, porPeriodo = POR_PERIODO, consultas = CONSULTAS, dia = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) }) {
  const o = { busca, espera }, ini = k0(x), fim = kN(x), n = x.v.length, r = sorteio(semente), fora = []
  const difere = (id, t) => { if (fora.filter((f) => f.id === id).length < 20) fora.push({ id, t }) }
  const bc = new Map((await json(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${x.sgs}/dados?formato=json&dataInicial=01/${m2(ini)}/${ano(ini)}&dataFinal=01/${m2(fim)}/${ano(fim)}`, o)).map((l) => { const [, m, a] = l.data.split("/").map(Number); return [a * 12 + m - 1, cent(l.valor)] }))
  // O IBGE não aceita acesso dos servidores do GitHub. O Ipea republica as mesmas séries dele e aceita.
  const serie = async (cod) => new Map((await json(`https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='${cod}')`, o)).value.map((l) => [+l.VALDATA.slice(0, 4) * 12 + +l.VALDATA.slice(5, 7) - 1, l.VALVALOR]))
  const ipea = await serie(x.ipea[0]), numero = await serie(x.ipea[1])
  const itens = [], poe = (id, casos, iguais, mais = {}) => itens.push({ id, casos, iguais, ok: casos === iguais, ...mais })

  // 1 e 2. Os índices gravados no site, mês a mês, com as duas fontes
  let iguais = 0; for (let k = ini; k <= fim; k++) bc.get(k) === x.v[k - ini] ? iguais++ : difere("bc", `${rot(k)}: no site ${pct(x.v[k - ini])}, no Banco Central ${bc.has(k) ? pct(bc.get(k)) : "não há"}`)
  poe("bc", n, iguais)
  iguais = 0; for (let k = ini; k <= fim; k++) { const v = Number.isFinite(ipea.get(k)) ? +ipea.get(k).toFixed(4) : null; v === x.v[k - ini] / 100 ? iguais++ : difere("ipea", `${rot(k)}: no site ${pct(x.v[k - ini])}, no Ipea ${v === null ? "não há" : pct(v * 100)}`) }
  poe("ipea", n, iguais)

  // 3. A conta do site em todos os pares de mês inicial e final, com valores sorteados, contra inteiros e os dados do Banco Central
  let casos = 0; iguais = 0
  for (let a = ini; a <= fim; a++) for (let b = a, N = 1n, D = 1n; b <= fim; b++) {
    N *= BigInt(10000 + (bc.get(b) ?? 0)); D *= 10000n
    for (let i = 0; i < porPeriodo; i++) {
      const c = valor(r), certo = Math.max(c, Number((2n * BigInt(c) * N + D) / (2n * D))), site = corrigir(x, c / 100, a, b + 1, true, false).corr
      casos++; site === certo ? iguais++ : difere("conta", `R$ ${reais(c)} de ${rot(a)} até ${rot(b + 1)}: no site ${reais(site ?? 0)}, certo ${reais(certo)}`)
    }
  }
  poe("conta", casos, iguais)

  // 4. Por outro caminho: de um número-índice para o seguinte tem de dar a variação do mês. A margem é só o que os arredondamentos publicados explicam:
  // meia unidade na 2ª casa da variação (0,005%) e meia unidade na 2ª casa de cada número-índice.
  let maior = 0, desde = ini, certas = 0; iguais = 0
  for (let k = ini; k <= fim; k++) {
    const A = numero.get(k - 1), B = numero.get(k), v = x.v[k - ini] / 10000, d = Math.abs(B / A - 1 - v)
    if (Math.round((B / A - 1) * 10000) === x.v[k - ini]) certas++
    if (d <= 5e-5 + (0.005 / B + 0.005 / A) * (1 + Math.abs(v))) iguais++; else difere("numero", `${rot(k)}: no site ${pct(v * 10000)}, pelo número-índice ${num((B / A - 1) * 100, 4)}%`)
    const t = Math.abs(corrigir(x, 1, k, fim + 1, true, false, false).fator / (numero.get(fim) / A) - 1); if (t > maior) { maior = t; desde = k }
  }
  console.log(`Número-índice: ${certas} de ${n} meses dão a variação exata, com duas casas.`)
  poe("numero", n, iguais, { maior, desde: rot(desde) })

  // 5. A Calculadora do Cidadão, com meses sorteados. O fator dela tem 7 casas; o resultado pode mudar em centavos por isso.
  let resp = 0, centavo = 0, erro = ""; iguais = 0; maior = 0
  for (let i = 0; i < Math.min(consultas, n); i++) {
    const a = ini + Math.floor(((i + r()) * n) / Math.min(consultas, n)), c = valor(r)
    let z; try { z = await calculadora(x.sgs, nome, a, fim, c, o) } catch (e) { erro = e.message; if (!resp && i >= 2) break; await new Promise((ok) => setTimeout(ok, pausa * 3)); continue }
    let N = 1n, D = 1n; for (let k = a; k <= fim; k++) { N *= BigInt(10000 + x.v[k - ini]); D *= 10000n }
    const f7 = (2n * N * 10_000_000n + D) / (2n * D), site = corrigir(x, c / 100, a, fim + 1, true, false, false).corr, d = Math.abs(site - z.corr)
    resp++; f7 === z.fator7 ? iguais++ : difere("calculadora", `${rot(a)}: fator do site ${f7}, da calculadora ${z.fator7} (em 7 casas, sem vírgula)`)
    if (d) { centavo++; maior = Math.max(maior, d) }
    await new Promise((ok) => setTimeout(ok, pausa))
  }
  if (resp) poe("calculadora", resp, iguais, { centavo, maior })
  else { itens.push({ id: "calculadora", casos: 0, iguais: 0, ok: true, semResposta: true }); console.log(`Calculadora do Cidadão: ${erro}`) }
  return { rodada: { dia, indice: nome, de: rot(ini), ate: rot(fim), semente, arquivo: "", ok: itens.every((i) => i.ok), itens }, fora }
}

const linha = (i) => `| ${TITULO[i.id]} | ${quanto(i)} | ${i.semResposta ? "➖" : i.ok ? "✅" : "❌"} |`
export function relatorio(r, fora) {
  return `# ${r.indice}, ${dataBR(r.dia)}: ${r.ok ? "tudo igual ✅" : "há diferença ❌"}

Índices de ${r.de} a ${r.ate}. Gerado pelo \`confere.mjs\`, sem edição à mão.

| O que foi conferido | Resultado | |
| --- | --- | --- |
${r.itens.map(linha).join("\n")}

${r.itens.map((i) => [i, nota(i)]).filter(([, t]) => t).map(([i, t]) => `- **${TITULO[i.id]}.** ${t}`).join("\n")}
${fora.length ? `\n## Diferenças\n\nAté 20 por item.\n\n${fora.map((f) => `- ${f.t}`).join("\n")}\n` : ""}
## Para repetir esta rodada

\`\`\`
node --experimental-strip-types confere.mjs --semente ${r.semente}
\`\`\`

Os valores são sorteados. Nenhum dado de cliente ou de processo entra aqui.
`
}
export const indice = (h) => `# Conferências

Todo mês, quando sai o índice novo, o GitHub confere a conta do site com o Banco Central e o Ipea e grava o resultado aqui, dando certo ou não. O que cada item testa está no [confere.mjs](../confere.mjs).

| Dia | Índice | Meses | Resultado | PDF |
| --- | --- | --- | --- | --- |
${h.map((r) => `| [${dataBR(r.dia)}](${r.arquivo}) | ${r.indice} | ${r.de} a ${r.ate} | ${r.ok ? "✅ tudo igual" : "❌ há diferença"} | ${r.pdf ? `[${r.pdf}](pdf/${r.pdf})` : ""} |`).join("\n")}

A conferência testa se os índices são os oficiais e se a conta do site está certa. Ela não diz se o INPC é o índice do seu caso nem qual é a data de início: isso é decisão de quem cuida do processo.

O INPC é calculado pelo IBGE. O Banco Central e o Ipea republicam. A comparação direta com o IBGE é feita à mão, porque ele não aceita acesso dos servidores do GitHub.

## Conferido à mão

| Dia | Com quem | Resultado |
| --- | --- | --- |
${A_MAO.map((m) => `| ${dataBR(m.dia)} | ${m.com} | ${m.deu} |`).join("\n")}
`

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const p = process.argv.indexOf("--semente"), gravar = !!process.env.GITHUB_ACTIONS || process.argv.includes("--gravar"), pasta = new URL("./conferencias/", import.meta.url), arq = new URL("historico.json", pasta)
  let h = existsSync(arq) ? JSON.parse(readFileSync(arq, "utf8")) : [], ok = true
  try {
    for (const [nome, x] of Object.entries(INDICES)) {
      const { rodada, fora } = await confere(nome, x, { semente: p > 0 ? +process.argv[p + 1] | 0 : Math.floor(Math.random() * 2 ** 31) }), t = relatorio(rodada, fora)
      ok &&= rodada.ok; console.log(t)
      if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, t)
      if (!gravar) continue
      // Duas rodadas no mesmo dia ficam as duas: uma falha nunca é apagada pela seguinte
      const vez = h.filter((r) => r.dia === rodada.dia && r.indice === nome).length + 1
      rodada.arquivo = `${rodada.dia}-${nome.toLowerCase()}${vez > 1 ? `-${vez}` : ""}.md`
      mkdirSync(pasta, { recursive: true }); writeFileSync(new URL(rodada.arquivo, pasta), t)
      const pdf = nomePdf(rodada, h); if (gravaPdf(rodada, fora, new URL(`pdf/${pdf}`, pasta))) rodada.pdf = pdf
      h = [rodada, ...h]
      writeFileSync(arq, `[\n${h.map((r) => "  " + JSON.stringify(r)).join(",\n")}\n]\n`); writeFileSync(new URL("README.md", pasta), indice(h))
    }
  } catch (e) { if (!(e instanceof SemFonte)) throw e; console.error(e.message); process.exit(2) }
  process.exit(ok ? 0 : 1)
}
