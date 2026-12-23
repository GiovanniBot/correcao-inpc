// Lê e preenche .xlsx mexendo só nas células necessárias: formatação, fórmulas e outras abas ficam como estavam.
import { gravarZip, lerZip, nova, textoDe, textoUtil } from "@/lib/zip"
import { compartilhados, corta, junta, lerFolha, type Folha } from "@/lib/folha"

// Arquivos no formato "estrito" usam outro endereço de esquema: os elementos novos seguem o do próprio arquivo
const cria = (doc: Document, n: string) => doc.createElementNS(doc.documentElement.namespaceURI, n)
export const letra = (i: number): string => (i > 25 ? letra(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26))
const indice = (ref: string) => { let n = 0; for (const c of ref) { const k = c.charCodeAt(0); if (k < 65) break; n = n * 26 + k - 64 } return n - 1 }
const arvore = (t: string | null) => (t ? new DOMParser().parseFromString(t, "application/xml") : null)
const filhos = (e: Element, n: string) => [...e.children].filter((c) => c.localName === n)
const todos = (d: Document | Element | null, n: string) => (d ? [...d.getElementsByTagNameNS("*", n)] : [])
const SOMA = /\b(SUM|SUBTOTAL|AGGREGATE)\(/i
/** Move uma fórmula de lugar, como o Excel faz ao copiar: só as referências sem $ andam. */
export const desloca = (f: string, dl: number, dc: number) =>
  f.replace(/"[^"]*"|'[^']*'|(\$?)\b([A-Z]{1,3})(\$?)(\d+)\b(?![(\w])/g, (t, a, c, b, l) => (c === undefined ? t : a + (a ? c : letra(indice(c) + dc)) + b + (b ? l : +l + dl)))
/** Fórmula compartilhada guarda o texto numa célula só. Antes de mexer na coluna, cada célula do grupo ganha a sua. */
function soltaFormulas(doc: Document, col: number) {
  const fs = todos(doc, "f").filter((f) => f.getAttribute("t") === "shared"), pos = (f: Element) => f.parentElement!.getAttribute("r")!
  for (const m of fs.filter((f) => f.textContent)) {
    const si = m.getAttribute("si"), grupo = fs.filter((f) => f.getAttribute("si") === si)
    if (!grupo.some((f) => indice(pos(f)) === col)) continue
    const txt = m.textContent!, l0 = +pos(m).replace(/\D/g, ""), c0 = indice(pos(m))
    for (const f of grupo) { if (!f.textContent || f === m) f.textContent = desloca(txt, +pos(f).replace(/\D/g, "") - l0, indice(pos(f)) - c0); for (const a of ["t", "si", "ref"]) f.removeAttribute(a) }
  }
}
/** Refaz o resultado guardado das somas da coluna, para a prévia já mostrar o total certo. */
function refazTotais(doc: Document, L: string) {
  const cel = new Map(todos(doc, "c").map((c) => [c.getAttribute("r"), c]))
  let fim = 0; for (const r of todos(doc, "row")) fim = Math.max(fim, +(r.getAttribute("r") ?? 0)) // SUM(B2:B1048576) para na última linha que existe
  const tocada = (f: string) => new RegExp(`\\b${L}(\\d|:${L}\\b)`).test(f.replace(/\$/g, ""))
  for (const c of cel.values()) {
    const f = filhos(c, "f")[0]?.textContent; if (!f || !tocada(f)) continue
    filhos(c, "v").forEach((v) => v.remove())
    const m = f.replace(/\$/g, "").match(new RegExp(`^(?:SUM\\(|SUBTOTAL\\((?:10)?9,)${L}(\\d+):${L}(\\d+)\\)$`, "i")); if (!m) continue
    let s = 0; for (let n = +m[1]; n <= Math.min(+m[2], fim); n++) { const k = cel.get(L + n); if (k && !filhos(k, "f").length && !k.hasAttribute("t")) s += Math.round(+(filhos(k, "v")[0]?.textContent ?? 0) * 100) }
    c.removeAttribute("t"); const v = cria(doc, "v"); v.textContent = (s / 100).toFixed(2); c.append(v)
  }
  // Quem depende de um total refeito também perde o resultado antigo
  let mudou = new Set([...cel].filter(([, c]) => tocada(filhos(c, "f")[0]?.textContent ?? "")).map(([r]) => r!))
  for (let i = 0; i < 20 && mudou.size; i++) {
    const novo = new Set<string>()
    for (const [r, c] of cel) { const f = filhos(c, "f")[0]?.textContent; if (!f || tocada(f) || !filhos(c, "v").length) continue; if (f.replace(/\$/g, "").match(/\b[A-Z]{1,3}\d+\b/g)?.some((k) => mudou.has(k))) { filhos(c, "v").forEach((v) => v.remove()); novo.add(r!) } }
    mudou = novo
  }
}
const ehData = (f: string) => /[dy]/i.test(f.replace(/\[[^\]]*\]|"[^"]*"|\\.|_./g, ""))

export type Preenchimento = { aba: number; col: number; valores: Map<number, number | null>; titulo: { linha: number; texto: string } | null; modelo: number; ajustes: { linha: number; col: number; data?: number; valor?: number }[]; copiarSoma: number[] }
export type Planilha = {
  abas: string[]
  /** Aba que estava à frente quando o arquivo foi salvo. */
  frente: number
  ler(aba: number): string[][]
  /** Fórmula de cada linha da coluna. */
  somas(aba: number, col: number): Map<number, string>
  /** Células com fórmula e sem resultado guardado: acontece em arquivo gerado por sistema e nunca aberto no Excel. */
  semConta(aba: number): Set<string>
  /** Colunas de data que vieram como número (44868) e foram lidas como data. */
  numericas(aba: number): number[]
  /** Linhas escondidas no Excel. */
  ocultas(aba: number): Set<number>
  /** Colunas escondidas no Excel. */
  colOcultas(aba: number): Set<number>
  /** Linhas em que a coluna traz qualquer fórmula. */
  formulas(aba: number, col: number): Set<number>
  preencher(partes: Preenchimento[]): Promise<Uint8Array>
}

export async function abrir(buf: ArrayBuffer): Promise<Planilha> {
  const z = lerZip(buf), xml = async (p: string) => arvore(await textoDe(z, p))
  const [wb, relsXml, textos, est] = await Promise.all([xml("xl/workbook.xml"), xml("xl/_rels/workbook.xml.rels"), textoDe(z, "xl/sharedStrings.xml"), xml("xl/styles.xml")])
  if (!wb) throw Error("formato")
  const rels = new Map(todos(relsXml, "Relationship").map((r) => [r.getAttribute("Id"), r.getAttribute("Target")!]))
  const caminho = (t: string) => (t.startsWith("/") ? t.slice(1) : "xl/" + t.replace(/^\.\//, ""))
  const folhas = todos(wb, "sheet")
    .filter((s) => !s.getAttribute("state") || s.getAttribute("state") === "visible")
    .map((s) => ({ nome: s.getAttribute("name")!, arq: caminho(rels.get([...s.attributes].find((a) => a.localName === "id" && a.name !== "id")?.value ?? "") ?? "") }))
    .filter((s) => z.has(s.arq))
  const d1904 = /^(1|true)$/.test(todos(wb, "workbookPr")[0]?.getAttribute("date1904") ?? "")
  const comp = compartilhados(textos)
  const fmt = new Map(todos(est, "numFmt").map((f) => [f.getAttribute("numFmtId"), f.getAttribute("formatCode") ?? ""]))
  const xfs = todos(est, "cellXfs")[0]
  const datas = xfs ? filhos(xfs, "xf").map((x) => { const id = x.getAttribute("numFmtId") ?? "0", n = +id; return fmt.has(id) ? ehData(fmt.get(id)!) : (n >= 14 && n <= 17) || n === 22 || (n >= 27 && n <= 36) || (n >= 50 && n <= 58) }) : []

  const lidas: Folha[] = []
  for (const f of folhas) lidas.push(lerFolha((await textoUtil(z, f.arq))!, { comp, datas, d1904 }))
  // Garante largura para o número caber: célula estreita vira #### no Excel
  const alarga = (doc: Document, n: number, w: number) => {
    let cols = todos(doc, "cols")[0]
    if (!cols) { cols = cria(doc, "cols"); const d = todos(doc, "sheetData")[0]; d.parentElement!.insertBefore(cols, d) }
    const novo = (min: number, max: number, base?: Element) => { const c = base ? (base.cloneNode() as Element) : cria(doc, "col"); c.setAttribute("min", String(min)); c.setAttribute("max", String(max)); return c }
    const dentro = filhos(cols, "col").find((c) => +c.getAttribute("min")! <= n && +c.getAttribute("max")! >= n)
    if (dentro && +(dentro.getAttribute("width") ?? 0) >= w && !dentro.hasAttribute("hidden")) return
    const meu = novo(n, n, dentro); meu.setAttribute("width", w.toFixed(1)); meu.setAttribute("customWidth", "1"); meu.removeAttribute("hidden")
    if (dentro) {
      const a = +dentro.getAttribute("min")!, b = +dentro.getAttribute("max")!
      dentro.replaceWith(...(a < n ? [novo(a, n - 1, dentro)] : []), meu, ...(b > n ? [novo(n + 1, b, dentro)] : []))
    } else cols.insertBefore(meu, filhos(cols, "col").find((c) => +c.getAttribute("min")! > n) ?? null)
  }
  // activeTab conta todas as abas do arquivo, inclusive as que não são planilha
  const ordemAbas = todos(wb, "sheet").map((s) => s.getAttribute("name")), frente = Math.max(0, folhas.findIndex((f) => f.nome === ordemAbas[+(todos(wb, "workbookView")[0]?.getAttribute("activeTab") ?? 0)]))
  const daColuna = (refs: Iterable<string>, col: number) => { const L = letra(col); return [...refs].flatMap((r) => (r.startsWith(L) && r.charCodeAt(L.length) < 58 ? [+r.slice(L.length)] : [])) }

  return {
    abas: folhas.map((f) => f.nome),
    frente,
    ler: (aba) => lidas[aba].L,
    somas: (aba, col) => new Map(daColuna(lidas[aba].formulas.keys(), col).flatMap((n) => { const f = lidas[aba].formulas.get(letra(col) + n); return f ? [[n, f] as const] : [] })),
    semConta: (aba) => lidas[aba].semConta,
    numericas: (aba) => lidas[aba].numericas,
    ocultas: (aba) => lidas[aba].ocultas,
    colOcultas: (aba) => lidas[aba].colOcultas,
    formulas: (aba, col) => new Set(daColuna(lidas[aba].formulas.keys(), col)),
    async preencher(partes) {
      const saida = new Map(z)
      // O arquivo abre numa aba preenchida: a que já estava à frente ou, se ela ficou de fora, a que a pessoa estava vendo
      const abre = partes.some((p) => p.aba === frente) ? frente : partes[0].aba
      if (abre !== frente) saida.set(folhas[frente].arq, await nova(folhas[frente].arq, (await textoDe(z, folhas[frente].arq))!.replace(/(<(?:\w+:)?sheetView\b[^>]*?) tabSelected="(?:1|true)"/, "$1")))
      const grava = async (p: string, d: Document, cauda = "") => { let s = new XMLSerializer().serializeToString(d); if (!s.startsWith("<?xml")) s = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + s; saida.set(p, await nova(p, junta(s, cauda))) }
      for (const { aba, col, valores, titulo, modelo, ajustes, copiarSoma } of partes) {
      const [corpo, cauda] = corta((await textoDe(z, folhas[aba].arq))!), doc = arvore(corpo)!, L = letra(col)
      // Planilha sem endereço nas células: escreve os endereços antes de mexer
      let nl = 0
      for (const r of todos(doc, "row")) { nl = +(r.getAttribute("r") ?? 0) || nl + 1; r.setAttribute("r", String(nl)); filhos(r, "c").forEach((c, i) => c.hasAttribute("r") || c.setAttribute("r", letra(i) + nl)) }
      const linhaDe = new Map(todos(doc, "row").map((r) => [+r.getAttribute("r")!, r]))
      soltaFormulas(doc, col)
      const celula = (r: Element, n: number, col_ = col) => {
        const cs = filhos(r, "c"), ref = letra(col_) + n, col = col_
        let c = cs.find((x) => x.getAttribute("r") === ref)
        const base = cs.find((x) => x.getAttribute("r") === letra(modelo) + n)
        if (!c) {
          c = cria(doc, "c"); c.setAttribute("r", ref)
          r.insertBefore(c, cs.find((x) => indice(x.getAttribute("r") ?? "") > col) ?? null)
          r.removeAttribute("spans")
        }
        const s = +(c.getAttribute("s") ?? 0) // sem formato, ou com formato de data numa coluna de dinheiro: usa o do valor original
        if ((!s || (col_ === partes.find((p) => p.aba === aba)!.col && datas[s])) && base?.hasAttribute("s")) c.setAttribute("s", base.getAttribute("s")!)
        c.removeAttribute("t"); c.replaceChildren()
        return c
      }
      for (const r of todos(doc, "row")) {
        const n = +(r.getAttribute("r") ?? 0)
        if (titulo && n === titulo.linha) {
          const c = celula(r, n), is = cria(doc, "is"), t = cria(doc, "t")
          c.setAttribute("t", "inlineStr"); t.textContent = titulo.texto; is.append(t); c.append(is)
        }
        const x = valores.get(n)
        // null: linha que não deu para corrigir. A célula é esvaziada, para não sobrar um valor antigo
        if (x === null) { const c = filhos(r, "c").find((c) => c.getAttribute("r") === L + n); if (c && !SOMA.test(filhos(c, "f")[0]?.textContent ?? "")) celula(r, n) }
        else if (x !== undefined) { const v = cria(doc, "v"); v.textContent = (x / 100).toFixed(2); celula(r, n).append(v) }
      }
      todos(doc, "dimension")[0]?.remove()
      let maior = 0; for (const x of valores.values()) maior = Math.max(maior, Math.abs(x ?? 0))
      alarga(doc, col + 1, Math.max(titulo?.texto.length ?? 0, (maior / 100).toFixed(2).length * 1.3 + 5))
      for (const a of ajustes) {
        const r = linhaDe.get(a.linha); if (!r) continue
        const c = celula(r, a.linha, a.col), v = cria(doc, "v")
        if (a.data !== undefined) {
          v.textContent = String(a.data - (d1904 ? 1462 : 0))
          const m = todos(doc, "c").find((k) => k !== c && indice(k.getAttribute("r") ?? "") === a.col && datas[+(k.getAttribute("s") ?? 0)]); if (m) c.setAttribute("s", m.getAttribute("s")!)
        } else v.textContent = String(a.valor)
        c.append(v)
      }
      // Coluna nova: leva a soma da coluna de valor, como quem arrasta a fórmula para o lado
      for (const n of copiarSoma) {
        const r = linhaDe.get(n), f = r && filhos(filhos(r, "c").find((c) => c.getAttribute("r") === letra(modelo) + n) ?? r, "f")[0]?.textContent
        if (r && f) { const c = celula(r, n), e = cria(doc, "f"); e.textContent = desloca(f, 0, col - modelo); c.append(e) }
      }
      refazTotais(doc, L)
      const vista = todos(doc, "sheetView")[0]; if (vista) aba === abre ? vista.setAttribute("tabSelected", "1") : vista.removeAttribute("tabSelected")
      await grava(folhas[aba].arq, doc, cauda)
      }
      // Em outras abas, fórmula que olha para fora perde o resultado guardado: melhor vazio na prévia do que um número antigo
      for (const [i, f] of folhas.entries()) {
        if (partes.some((p) => p.aba === i) || !lidas[i].fora) continue
        const [corpo, cauda] = corta((await textoDe(saida, f.arq))!), d = arvore(corpo)!
        for (const e of todos(d, "f")) if (e.textContent?.includes("!")) filhos(e.parentElement!, "v").forEach((v) => v.remove())
        await grava(f.arq, d, cauda)
      }
      // Os totais que dependem da coluna precisam ser refeitos quando o Excel abrir
      const w = (await xml("xl/workbook.xml"))!; const cp = todos(w, "calcPr")[0]
      if (cp) { cp.setAttribute("fullCalcOnLoad", "1"); todos(w, "workbookView")[0]?.setAttribute("activeTab", String(Math.max(0, ordemAbas.indexOf(folhas[abre].nome))))
      await grava("xl/workbook.xml", w) }
      if (saida.delete("xl/calcChain.xml")) {
        for (const [p, n, a] of [["[Content_Types].xml", "Override", "PartName"], ["xl/_rels/workbook.xml.rels", "Relationship", "Target"]] as const) {
          const d = (await xml(p))!; todos(d, n).filter((e) => e.getAttribute(a)?.endsWith("calcChain.xml")).forEach((e) => e.remove()); await grava(p, d)
        }
      }
      return gravarZip(saida.values())
    },
  }
}
