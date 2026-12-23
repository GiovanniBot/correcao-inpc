// Lê o XML de uma aba sem montar a árvore: salta direto para as células com conteúdo.
// Uma aba com um milhão de linhas vazias formatadas passa em milésimos de segundo.
export type Folha = { L: string[][]; formulas: Map<string, string>; semConta: Set<string>; ocultas: Set<number>; numericas: number[]; fora: boolean }
export type Contexto = { comp: string[]; datas: boolean[]; d1904: boolean }

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }
const solta = (s: string) => (s.includes("&") ? s.replace(/&(#x?)?(\w+);/g, (t, n, c) => (n ? String.fromCodePoint(parseInt(c, n === "#x" ? 16 : 10)) : ENT[c] ?? t)) : s)
const limpo = (s: string) => (/^\s|\s$|\s\s|[\n\r\t]/.test(s) ? s.replace(/\s+/g, " ").trim() : s)
const indice = (l: string) => { let n = 0; for (let i = 0; i < l.length; i++) n = n * 26 + l.charCodeAt(i) - 64; return n - 1 }
const atr = (t: string, a: string) => { const i = t.indexOf(` ${a}="`); if (i < 0) return ""; const f = i + a.length + 3; return t.slice(f, t.indexOf('"', f)) }
/** Prefixo dos elementos: alguns programas gravam <x:c> no lugar de <c>. */
const prefixo = (s: string, raiz: string) => s.slice(0, 4000).match(new RegExp(`<((?:\\w+:)?)${raiz}[\\s>]`))?.[1] ?? ""
const textos = (s: string, P: string) => { // junta os <t>, sem a leitura fonética
  if (s.includes(`<${P}rPh`)) s = s.replace(new RegExp(`<${P}rPh[\\s>][\\s\\S]*?</${P}rPh>`, "g"), "")
  let o = "", p = 0
  for (;;) { const i = s.indexOf(`<${P}t`, p); if (i < 0) return solta(o); const a = s.indexOf(">", i), c = s[i + P.length + 2]; if (s[a - 1] === "/" || (c !== ">" && c !== " ")) { p = a + 1; continue } const f = s.indexOf(`</${P}t>`, a); if (f < 0) return solta(o); o += s.slice(a + 1, f); p = f + 1 }
}
export function compartilhados(s: string | null): string[] {
  if (!s) return []
  const P = prefixo(s, "sst"), o: string[] = []; let p = 0
  for (;;) {
    const i = s.indexOf(`<${P}si`, p); if (i < 0) return o
    const a = s.indexOf(">", i); if (s[a - 1] === "/") { o.push(""); p = a + 1; continue }
    const f = s.indexOf(`</${P}si>`, a); if (f < 0) return o
    o.push(limpo(textos(s.slice(a + 1, f), P))); p = f + 1
  }
}
export const emData = (n: number, d1904: boolean) => new Date(Math.round((n + (d1904 ? 1462 : 0) - 25569) * 864e5)).toISOString().slice(0, 10).split("-").reverse().join("/")

export function lerFolha(s: string, { comp, datas, d1904 }: Contexto): Folha {
  const P = prefixo(s, "worksheet"), FIM = `</${P}c>`, INI = `<${P}c `, F = `<${P}f`, V = `<${P}v`, L: string[][] = []
  const r: Folha = { L, formulas: new Map(), semConta: new Set(), ocultas: new Set(), numericas: [], fora: false }
  const poe = (linha: number, col: number, ref: string, tag: string, dentro: string) => {
    const t = atr(tag, "t"); let v = ""
    const fi = dentro.indexOf(F)
    if (fi >= 0) {
      const a = dentro.indexOf(">", fi), f = dentro[a - 1] === "/" ? "" : solta(dentro.slice(a + 1, dentro.indexOf(`</${P}f>`, a)))
      r.formulas.set(ref, f); if (f.includes("!")) r.fora = true
    }
    if (t === "inlineStr") v = textos(dentro, P)
    else {
      const i = dentro.indexOf(V); if (i >= 0) { const a = dentro.indexOf(">", i); if (dentro[a - 1] !== "/") v = dentro.slice(a + 1, dentro.indexOf(`</${P}v>`, a)) }
      if (fi >= 0 && !v && t !== "str") r.semConta.add(ref)
      if (!v || t === "e" || t === "b") return
      if (t === "s") v = comp[+v] ?? ""
      else if (t === "str") v = solta(v)
      else if (t === "d") v = v.slice(0, 10)
      else { const n = +v; v = datas[+atr(tag, "s")] ? emData(n, d1904) : Number.isInteger(n) ? String(n) : (Math.sign(n) * Math.round(Math.abs(n) * 100 + 1e-6) / 100).toFixed(2).replace(".", ",") }
    }
    if (v === "") return
    while (L.length < linha) L.push([])
    const l = L[linha - 1]; while (l.length < col) l.push(""); l[col] = t === "s" ? v : limpo(v)
  }
  const primeira = s.indexOf(`<${P}c`, s.indexOf(`<${P}sheetData`)), semRef = primeira >= 0 && !atr(s.slice(primeira, s.indexOf(">", primeira)), "r")
  if (semRef) { // sem endereço nas células: conta linhas e colunas
    let n = 0
    for (const m of s.matchAll(new RegExp(`<${P}row\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${P}row>)`, "g"))) {
      n = +atr(m[1], "r") || n + 1; let c = -1
      for (const k of (m[2] ?? "").matchAll(new RegExp(`<${P}c\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${P}c>)`, "g"))) { c++; if (k[2] !== undefined) poe(n, c, nomeCol(c) + n, k[1], k[2]) }
    }
  } else for (let f = s.indexOf(FIM); f >= 0; f = s.indexOf(FIM, f + 4)) {
    const i = s.lastIndexOf(INI, f), a = s.indexOf(">", i), tag = s.slice(i, a), ref = atr(tag, "r"), k = ref.search(/\d/)
    poe(+ref.slice(k), indice(ref.slice(0, k)), ref, tag, s.slice(a + 1, f))
  }
  for (let i = s.indexOf(' hidden="'); i >= 0; i = s.indexOf(' hidden="', i + 9)) {
    if (!/[1t]/.test(s[i + 9])) continue
    const a = s.lastIndexOf("<", i); if (s.startsWith(`<${P}row`, a)) r.ocultas.add(+atr(s.slice(a, s.indexOf(">", a)), "r"))
  }
  while (L.length && !L[L.length - 1].some(Boolean)) L.pop()
  // Coluna com título de data e só números de série: é data que perdeu o formato
  const topo = L.slice(0, 15)
  for (let q = 0; q < topo.length; q++) topo[q].forEach((t, i) => {
    if (r.numericas.includes(i) || !/^(data|dt\b|vencimento)/i.test(t)) return
    const v = L.slice(q + 1).filter((l) => l[i]); if (!v.length || !v.every((l) => /^\d{5}$/.test(l[i]) && +l[i] > 20000 && +l[i] < 60000)) return
    for (const l of v) l[i] = emData(+l[i], d1904); r.numericas.push(i)
  })
  return r
}
const nomeCol = (i: number): string => (i > 25 ? nomeCol(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26))
/** Separa as linhas vazias do fim: só o que tem conteúdo precisa ser aberto para escrever. */
export function corta(s: string): [texto: string, cauda: string] {
  const P = prefixo(s, "worksheet"), u = s.lastIndexOf(`</${P}c>`); if (u < 0) return [s, ""]
  const f = s.indexOf(`</${P}row>`, u) + P.length + 6, d = s.indexOf(`</${P}sheetData>`, f)
  return d - f < 50_000 ? [s, ""] : [s.slice(0, f) + s.slice(d), s.slice(f, d)]
}
export const junta = (s: string, cauda: string) => { if (!cauda) return s; const P = prefixo(s, "worksheet"), i = s.lastIndexOf(`</${P}sheetData>`); return s.slice(0, i) + cauda + s.slice(i) }
