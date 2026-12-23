// Memória de cálculo em .xlsx, pronta para conferir e imprimir: cabeçalho com origem e regra, linhas, totais e a variação de cada mês.
import { gravarZip, nova } from "@/lib/zip"
import { MES, k0, lerDia, lerValor, num, rot, type Colunas } from "@/lib/motor"
import { CAUSA, letra, type Calculo, type Linha, type Regra } from "@/lib/calculo"

export type ParteMemoria = { aba?: string; c: Calculo; col: Colunas; T: number; V: number; I: number; F: number; M: number }
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
const esc = (v: unknown) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
// Estilos, na ordem de cellXfs
const E = { texto: 0, titulo: 1, forte: 2, cab: 3, data: 4, valor: 5, fator: 6, total: 7, totalValor: 8, taxa: 9, quebra: 10, cabDir: 11, esq: 12, recuo: 13, cabRecuo: 14, totalRecuo: 15 }
type Celula = [v: string | number | null, estilo?: number]
const ESTILOS = `<styleSheet ${NS}><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="0.00000000"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1E6EE"/></patternFill></fill></fills>
<borders count="3"><border/><border><left/><right/><top/><bottom style="thin"><color auto="1"/></bottom></border><border><left/><right/><top style="thin"><color auto="1"/></top><bottom/></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="16">${[
  [0, 0, 0, 0, '<alignment vertical="top"/>'], [0, 2, 0, 0, ""], [0, 1, 0, 0, ""], [0, 1, 2, 1, '<alignment vertical="center" wrapText="1"/>'], [164, 0, 0, 0, '<alignment horizontal="left" vertical="top"/>'], [4, 0, 0, 0, '<alignment vertical="top"/>'], [165, 0, 0, 0, '<alignment vertical="top"/>'], [0, 1, 0, 2, ""], [4, 1, 0, 2, ""], [2, 0, 0, 0, ""], [0, 0, 0, 0, '<alignment vertical="top" wrapText="1"/>'], [0, 1, 2, 1, '<alignment horizontal="right" vertical="center" wrapText="1"/>'],
  [0, 0, 0, 0, '<alignment horizontal="left" vertical="top"/>'], [0, 0, 0, 0, '<alignment horizontal="left" vertical="top" indent="1"/>'], [0, 1, 2, 1, '<alignment horizontal="left" vertical="center" wrapText="1" indent="1"/>'], [0, 1, 0, 2, '<alignment horizontal="left" indent="1"/>'],
].map(([n, f, p, b, a]) => `<xf numFmtId="${n}" fontId="${f}" fillId="${p}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${a ? ` applyAlignment="1">${a}</xf>` : "/>"}`).join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

function folha(L: Celula[][], larg: number[], cab: number, junta: string[] = []) {
  const linhas = L.map((l, i) => l.length ? `<row r="${i + 1}">${l.map(([v, s = 0], j) => { const r = `r="${letra(j)}${i + 1}" s="${s}"`; return v === null || v === "" ? (s ? `<c ${r}/>` : "") : typeof v === "number" ? `<c ${r}><v>${v}</v></c>` : `<c ${r} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>` }).join("")}</row>` : "").join("")
  return `<worksheet ${NS}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="${cab}" topLeftCell="A${cab + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${larg.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${linhas}</sheetData>${junta.length ? `<mergeCells count="${junta.length}">${junta.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;RPágina &amp;P de &amp;N</oddFooter></headerFooter></worksheet>`
}
const obs = (r: Linha) => [r.erro && `${CAUSA[r.erro][0].toUpperCase()}${CAUSA[r.erro].slice(1)}: fora do total`, r.piso && "Deflação no período: mantido o valor original", r.aj?.I && "Data de início informada no app", r.aj?.V && "Valor informado no app", r.aj?.F && "Data final informada no app"].filter(Boolean).join(". ")
const dia = (t: string): Celula => { const m = /\d.*\D.*\d.*\D.*\d/.test(t) ? lerDia(t) : null; return m ? [Date.UTC(Math.floor(m.k / 12), m.k % 12, m.d) / 864e5 + 25569, E.data] : [t] }

export async function memoria(partes: ParteMemoria[], { x, fim, comIni, comFim, piso }: Regra, origem: string): Promise<Uint8Array> {
  const varias = partes.length > 1, D = partes.some((p) => p.T >= 0), nomeT = partes[0].T >= 0 ? partes[0].col.nome[partes[0].T] : "Descrição"
  const cab: [string, number, number?][] = [...(varias ? [["Aba", 14] as [string, number]] : []), ["Linha", 7], ["Data de início", 15], ...(D ? [[varias || /^Coluna \d/.test(nomeT) ? "Descrição" : nomeT, 32] as [string, number]] : []), ["Valor", 16, 1], ["Data final", 12, 2], ["Meses aplicados", 23], ["Fator", 13, 1], ["Valor corrigido", 17, 1], ["Observação", 40, 2]]
  const s = (f: (c: Calculo) => number) => partes.reduce((t, p) => t + f(p.c), 0), fora = s((c) => c.ruins.length), ign = s((c) => c.ignoradas.length), agora = new Date()
  const L: Celula[][] = [
    [["Memória de cálculo", E.titulo]],
    [["Origem", E.forte], [""], [origem + (partes.length === 1 && partes[0].aba ? `, aba ${partes[0].aba}` : "")]],
    [["Gerada em", E.forte], [""], [agora.toLocaleDateString("pt-BR")]],
    [["Índice", E.forte], [""], [`${x.nome}. Fonte: ${x.fonte}`]],
    [["Data final", E.forte], [""], [partes.every((p) => p.F < 0) ? rot(fim) : partes.every((p) => p.F >= 0) ? "A de cada linha" : partes.map((p) => `${p.aba}: ${p.F < 0 ? rot(fim) : "a de cada linha"}`).join(". ")]],
    [["Regra", E.forte], [""], [`${comIni ? "Inclui" : "Exclui"} o mês inicial e ${comFim ? "inclui" : "exclui"} o mês final. Fator acumulado das variações mensais, mostrado com 8 casas. ${piso ? "Valor corrigido nunca abaixo do original" : "Deflação reduz o valor"}. Sem juros, multa ou honorários`]],
    ...(partes.some((p) => p.M > 0) ? [[["Datas", E.forte], [""], [`Na planilha, ${partes.every((p) => p.M === 1) ? "as datas estavam" : "há datas"} com o mês antes do dia. Aqui estão em dia, mês e ano`]] as Celula[]] : []),
    [["Total", E.forte], [""], [`De R$ ${num(s((c) => c.o) / 100, 2)} para R$ ${num(s((c) => c.c) / 100, 2)}${fora ? `, com ${fora} ${fora > 1 ? "linhas" : "linha"} fora do total` : ""}${ign ? `${fora ? " e" : ", com"} ${ign} ${ign > 1 ? "ignoradas" : "ignorada"}` : ""}`, E.forte]],
    [], cab.map(([t, , dir]) => [t, [E.cab, E.cabDir, E.cabRecuo][dir ?? 0]] as Celula),
  ]
  const nCab = L.length, vazio = (n: number, e = E.total) => Array.from({ length: n }, () => ["", e] as Celula)
  const total = (t: string, o: number, c: number, r: number) => L.push([[t, E.total], ...vazio((varias ? 2 : 1) + (D ? 1 : 0)), [o / 100, E.totalValor], ...vazio(3), [c / 100, E.totalValor], [r ? `${r} fora do total` : "", E.totalRecuo]])
  let a = Infinity, b = -Infinity
  for (const { aba, c, col, V, I, T } of partes) {
    // As ignoradas entram no lugar delas, para quem confere com o original não sentir falta
    const pulou = [...c.ignoradas], poe = (ate: number) => { while (pulou.length && pulou[0] < ate) { const n = pulou.shift()!, l = col.D[n - col.pula - 1]; L.push([...(varias ? [[aba!] as Celula] : []), [n, E.esq], dia(l[I] ?? ""), ...(D ? [[l[T] ?? "", E.quebra] as Celula] : []), lerValor(l[V]) != null ? [lerValor(l[V]), E.valor] : [l[V] ?? ""], [""], [""], [null], [null], ["Ignorada por quem fez o cálculo", E.recuo]]) } }
    for (const r of c.linhas) {
      poe(r.n0)
      if (r.n) { a = Math.min(a, r.a!); b = Math.max(b, r.b!) }
      L.push([...(varias ? [[aba!] as Celula] : []), [r.n0, E.esq], dia(r.ini), ...(D ? [[r.desc, E.quebra] as Celula] : []), r.val != null ? [r.val, E.valor] : [r.bruto], [r.fim != null ? rot(r.fim) : "", E.recuo], [r.erro ? "" : r.n ? `${rot(r.a!)} a ${rot(r.b!)}` : "Nenhum"], [r.erro ? null : r.fator!, E.fator], [r.erro ? null : r.corr! / 100, E.valor], [obs(r), E.recuo]])
    }
    poe(Infinity)
    if (varias) total(`Total ${aba}`, c.o, c.c, c.ruins.length)
  }
  total("Total", s((c) => c.o), s((c) => c.c), fora)
  const M: Celula[][] = [[["Variação de cada mês usado, em %", E.titulo]], [[`${x.nome}. Fonte: ${x.fonte}`]], [], [["Ano", E.cab], ...MES.map((m) => [m, E.cabDir] as Celula)]]
  if (b >= a) for (let y = Math.floor(a / 12); y <= Math.floor(b / 12); y++) M.push([[y, E.esq], ...MES.map((_, m) => { const k = y * 12 + m; return [k >= a && k <= b ? x.v[k - k0(x)] / 100 : null, E.taxa] as Celula })])
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006", T = "application/vnd.openxmlformats-officedocument.spreadsheetml"
  const arq: Record<string, string> = {
    "[Content_Types].xml": `<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}.styles+xml"/>${[1, 2].map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="${T}.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${P}/relationships">${[1, 2].map((i) => `<Relationship Id="rId${i}" Type="${R}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join("")}<Relationship Id="rId3" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook ${NS} xmlns:r="${R}"><sheets><sheet name="Memória" sheetId="1" r:id="rId1"/><sheet name="Índices" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'Memória'!$${nCab}:$${nCab}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="1">'Índices'!$4:$4</definedName></definedNames></workbook>`,
    "xl/styles.xml": ESTILOS,
    "xl/worksheets/sheet1.xml": folha(L, cab.map((c) => c[1]), nCab),
    "xl/worksheets/sheet2.xml": folha(M, [8, ...MES.map(() => 8)], 4),
  }
  return gravarZip(await Promise.all(Object.entries(arq).map(([p, t]) => nova(p, xml + t))))
}
