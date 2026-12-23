import { corrigir, ehTotal, k0, kN, diaBR, lerDia, lerValor, mesAntes, milharUS, num, porque, reais, rot, type Colunas, type Indice, type Resultado } from "@/lib/motor"

/** M: ordem das datas em texto. 0 dia/mês, 1 mês/dia, 2 só inverte as que não cabem em dia/mês, -1 em dúvida. T: coluna de descrição. */
export type Sel = { V: number; I: number; F: number; H: number; T: number; M: number }
export const NOVA = -2
export type Linha = Resultado & { n0: number; ini: string; bruto: string; desc: string; fim: number | null; val: number | null; motivo?: string; aj?: Ajustes[number]; formula?: boolean; fimTxt?: string }
export type Regra = { x: Indice; ind: string; fim: number; comIni: boolean; comFim: boolean; piso: boolean }
export type Ajustes = Record<number, { I?: string; V?: string; F?: string; X?: boolean; c?: { I?: number; V?: number; F?: number } }>
/** O que foi digitado vale para a coluna em que foi digitado: trocando de coluna, espera ela voltar. */
export function validos(aj: Ajustes = {}, sel: Sel): Ajustes {
  const o: Ajustes = {}
  for (const [n, a] of Object.entries(aj)) {
    if (a.X) { o[+n] = a; continue }
    const k: Ajustes[number] = {}; let tem = false
    for (const c of ["I", "V", "F"] as const) if (a[c] !== undefined && sel[c] >= 0 && (a.c?.[c] ?? sel[c]) === sel[c]) { k[c] = a[c]; tem = true }
    if (tem) o[+n] = k
  }
  return o
}
export type TotalLinha = { n0: number; bate: boolean; v: number | null; c: number; tem: boolean; soma: boolean }
export type Calculo = { linhas: Linha[]; ruins: Linha[]; totais: TotalLinha[]; textos: number[]; ignoradas: number[]; formulas: string[]; ocupadas: number; texto: boolean; o: number; c: number; n: number; lei: boolean; ass: string }

export const letra = (i: number): string => (i < 0 ? "" : (i > 25 ? letra(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26)))

/** Junta o que foi detectado com o que a pessoa escolheu, sem nunca apontar para uma coluna que não existe. */
export function selecao(col: Colunas, esc: Partial<Sel> = {}): Sel {
  const n = col.nome.length, ok = (v: number | undefined, d: number) => (v !== undefined && v < n ? v : d)
  const I = ok(esc.I, col.I)
  return { I, T: ok(esc.T, col.T), M: esc.M ?? (col.qm[I] > 0 && !col.qb[I] ? -1 : 0), V: ok(esc.V, col.V), F: ok(esc.F, col.F), H: ok(esc.H, col.H >= 0 ? col.H : NOVA) }
}

const VAZIO: Calculo = { linhas: [], ruins: [], totais: [], textos: [], ignoradas: [], formulas: [], ocupadas: 0, texto: false, o: 0, c: 0, n: 0, lei: false, ass: "" }
export function calcular(col: Colunas, sel: Sel, r: Regra, arquivo: boolean, somas: Map<number, string> | null, brutos: Ajustes = {}, semConta?: Set<string>): Calculo {
  if (sel.I < 0 || sel.V < 0) return VAZIO
  const ajustes = validos(brutos, sel), { x, ind, comIni, comFim, piso } = r, t: Calculo = { ...VAZIO, linhas: [], ruins: [], totais: [], textos: [], ignoradas: [], formulas: [] }
  const fim = col.D.length + col.pula // última linha: soma até B1048576 não precisa passar daqui
  let soma = 0, quantos = 0, h = 7, segV = 0, segC = 0
  const us = milharUS(col.D.map((l) => l[sel.V] ?? ""))
  const porLinha = new Map<number, number>() // corrigido de cada linha e total, para refazer as somas
  const tots = new Set<number>(), le = (s: string, digitada: boolean) => (digitada || sel.M <= 0 ? lerDia(s) : sel.M === 1 ? lerDia(s, true) : lerDia(s) ?? lerDia(s, true))
  const duvida = (s: string) => { const m = sel.M < 0 && s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d/); return !!m && +m[1] <= 12 && +m[2] <= 12 && +m[1] !== +m[2] }
  const em = (c: number, n: number) => (arquivo ? `Digite ${c === sel.V ? "o certo" : "a certa"} aqui ou corrija ${letra(c)}${n}.` : `Digite ${c === sel.V ? "o certo" : "a certa"} aqui.`), faz = (c: number, n: number) => (arquivo ? `Digite aqui ou preencha ${letra(c)}${n}.` : "Digite aqui.")
  // Depois da última linha completa só há rodapé: assinatura, local e data, observações
  let ultima = col.D.length - 1
  while (ultima >= 0 && !(lerDia(col.D[ultima][sel.I]) && lerValor(col.D[ultima][sel.V], us) != null)) ultima--
  col.D.forEach((l, i) => {
    const n0 = i + col.pula + 1, aj = ajustes[n0], a = aj?.I ?? l[sel.I] ?? "", b = aj?.V ?? l[sel.V] ?? ""
    if (col.cab && a && a.toLowerCase() === col.nome[sel.I].toLowerCase()) return // cabeçalho repetido no meio da planilha
    const lido = le(a, !!aj?.I), ini = lido?.k ?? null, v = lerValor(b, us)
    // Soma de cima para baixo na própria coluna é total; soma de outras colunas é o valor da linha
    const igual = (x: number) => v != null && Math.abs(v - x) < 0.005, conta = somas?.get(n0)?.replace(/\$/g, ""), vertical = !!conta && /\b(SUM|SUBTOTAL|AGGREGATE)\(/i.test(conta) && new RegExp(`\\b${letra(sel.V)}\\d+:${letra(sel.V)}\\d+`).test(conta)
    if (vertical || (!a && !aj && quantos > 1 && igual(soma)) || (ehTotal(l) && (ini == null || (quantos > 1 && (igual(soma) || igual(segV)))))) {
      // Total conhecido: fórmula de soma, ou número igual à soma geral ou à do bloco
      const f = conta?.match(/^(SUM\(|SUBTOTAL\((?:10)?9,)[A-Z]+(\d+):[A-Z]+(\d+)\)$/i)
      let c = igual(soma) ? t.c : igual(segV) ? segC : null
      if (f) { c = 0; for (let k = +f[2]; k <= Math.min(+f[3], fim); k++) if (/^SUM\(/i.test(f[1]) || !tots.has(k)) c += porLinha.get(k) ?? 0 }
      else if (conta) {
        // C6+C10 ou SUM(C6;C10): soma de subtotais
        const L = letra(sel.V), p = conta.replace(/\bSUM\(|\)/gi, "").split(/[+,;]/).map((x) => x.trim().match(new RegExp(`^${L}(\\d+)(?::${L}(\\d+))?$`)))
        if (p.every(Boolean)) { c = 0; for (const m of p) for (let k = +m![1]; k <= Math.min(+(m![2] ?? m![1]), fim); k++) c += porLinha.get(k) ?? 0 }
      }
      if (c != null) porLinha.set(n0, c)
      tots.add(n0); segV = segC = 0
      t.totais.push({ n0, v, bate: c != null, c: c ?? 0, tem: sel.H >= 0 && !!l[sel.H], soma: vertical || (!!conta && new RegExp(`\\b${letra(sel.V)}\\d`).test(conta)) }); return
    }
    if (!a && !b && !(semConta?.has(letra(sel.V) + n0) || semConta?.has(letra(sel.I) + n0))) return
    if (aj?.X) { t.ignoradas.push(n0); return }
    // Só texto, sem número: título de seção ou rodapé, não um valor faltando
    if (!aj && (a || b) && !semConta?.has(letra(sel.V) + n0) && ((!b && !lido && !mesAntes(a)) || (!a && v == null)) && (i > ultima || !/\d/.test(a + b))) { t.textos.push(n0); return }
    const F = sel.F >= 0 ? aj?.F ?? l[sel.F] ?? "" : "", f = sel.F >= 0 ? le(F, !!aj?.F)?.k ?? null : r.fim, res: Resultado = !aj?.I && duvida(a) ? { erro: "dupla" } : corrigir(x, v, ini, f, comIni, comFim, piso)
    const velho = sel.H >= 0 ? l[sel.H] : ""
    if (sel.H >= 0 && (velho || semConta?.has(letra(sel.H) + n0)) && !(velho && !res.erro && lerValor(velho) != null && Math.round(lerValor(velho)! * 100) === res.corr)) { t.ocupadas++; if (velho && lerValor(velho) == null) t.texto = true }
    let motivo: string | undefined
    switch (res.erro) {
      case "dupla": motivo = `Pode ser ${diaBR(lido!)} ou ${diaBR(lerDia(a, true)!)}, dependendo da ordem. Escolha no aviso acima da tabela.`; break
      case "ini": motivo = a ? `${porque(a)} ${em(sel.I, n0)}` : `Sem data. ${faz(sel.I, n0)}`; break
      case "valor": motivo = b ? `${/^#{3,}$/.test(b) ? porque(b) : `“${b}” não é um valor.`} ${em(sel.V, n0)}` : `Sem valor. ${faz(sel.V, n0)}`; break
      case "fim": motivo = F ? `“${F}” não é uma data final. ${em(sel.F, n0)}` : `Sem data final. ${faz(sel.F, n0)}`; break
      case "ordem": motivo = sel.F >= 0 ? `Começa depois da data final, ${rot(f!)}. Digite aqui a data final certa ou corrija ${arquivo ? `${letra(sel.I)}${n0} e ${letra(sel.F)}${n0}` : "as datas"}.` : `Começa depois da data final, ${rot(f!)}. Corrija a data aqui${r.fim < kN(x) ? " ou mude a data final" : ""}.`; break
      case "antes": motivo = `O ${ind} daqui começa em ${rot(k0(x))}, com o Real. Se a data estiver certa, corrija este valor pela tabela do tribunal.`; break
      case "depois": motivo = `O índice de ${rot(kN(x) + 1)} ainda não saiu. ${sel.F >= 0 ? "Digite aqui uma data final anterior." : "Use uma data final anterior."}`; break
    }
    const vazia = res.erro === "ini" && !a ? sel.I : res.erro === "valor" && !b ? sel.V : -1, formula = vazia >= 0 && !!semConta?.has(letra(vazia) + n0)
    if (formula) { motivo = `${letra(vazia)}${n0} tem uma fórmula sem resultado salvo. Veja o aviso acima da tabela.`; t.formulas.push(letra(vazia) + n0) }
    if (v != null) { soma += v; segV += v; quantos++ }
    const o: Linha = { n0, val: v, ini: lido && !aj?.I && sel.M > 0 ? diaBR(lido) : a, bruto: v != null ? reais(Math.round(v * 100 + 1e-6)) : b, desc: (l[sel.T] ?? "").replace(/^\s*-\s+|\s+-\s*$/g, ""), fim: f, ...res, motivo, formula, aj, fimTxt: sel.F >= 0 ? F : undefined }
    t.linhas.push(o)
    if (o.erro) t.ruins.push(o); else { t.o += o.orig!; t.c += o.corr!; t.n++; segC += o.corr!; porLinha.set(n0, o.corr!); if (o.b! >= 2024 * 12 + 8) t.lei = true }
    h = (h * 31 + (o.erro ? 1 : o.corr!) + n0) % 9007199254740881
  })
  t.ass = `${sel.H}|${t.linhas.length}|${h}`
  return t
}

export const CAUSA = { dupla: "com dia e mês em dúvida", ini: "sem data válida", valor: "sem valor válido", fim: "sem data final válida", ordem: "depois da data final", antes: "antes de jul/1994", depois: "com índice ainda não publicado" }
export const lista = (n: (number | string)[], max = 5) => (n.length > max ? `${n.slice(0, max).join(", ")} e mais ${num(n.length - max, 0)}` : n.length > 1 ? `${n.slice(0, -1).join(", ")} e ${n.at(-1)}` : String(n[0]))
export function causas(r: Linha[]) {
  const m = new Map<string, number[]>()
  for (const l of r) { const c = CAUSA[l.erro!]; m.has(c) ? m.get(c)!.push(l.n0) : m.set(c, [l.n0]) }
  return [...m].map(([c, n]) => `${n.length > 1 ? "linhas" : "linha"} ${lista(n)}, ${c}`).join("; ")
}
