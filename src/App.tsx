import { Fragment, type ReactNode, Suspense, lazy, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { CalendarIcon, CheckIcon, ChevronDownIcon, CircleAlertIcon, CircleCheckIcon, CircleHelpIcon, ClipboardCopyIcon, ClipboardPasteIcon, DownloadIcon, FileSpreadsheetIcon, EyeOffIcon, SearchIcon, Undo2Icon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { ItemGroup } from "@/components/ui/item"
import { Toaster } from "@/components/ui/sonner"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Toggle } from "@/components/ui/toggle"
import { Aviso } from "@/components/aviso"
import { CampoLista, Lista } from "@/components/escolha"
import { Resultados, type Campo } from "@/components/resultados"
import { lerArquivo, lerTexto, type Arquivo } from "@/lib/arquivo"
import { csvPreenchido, salvar } from "@/lib/baixar"
import { NOVA, calcular, causas, letra, lista, selecao, validos, type Ajustes, type Linha, type Sel } from "@/lib/calculo"
import { EM_BREVE, INDICES, MES, colunas, k0, kN, lerData, lerDia, lerValor, limparCache, diaBR, mesAntes, num, reais, rot, semSobra, tabela } from "@/lib/motor"
import { faxina, guardar, guardarArquivo, guardarRegra, lerArquivoGuardado, lerRegra, recuperar, regraDe, type Guardado, type RegraMeses } from "@/lib/sessao"
import { ListaSurge, Numero, Surge, calma } from "@/components/anima"
import { cn } from "@/lib/utils"

// As escolhas de coluna andam junto com os dados: nunca valem para outra planilha
type Passo = { ajustes: Record<number, Ajustes>; escolhas: Record<number, Partial<Sel>>; todas?: boolean; aba: number; fim: number | null; regra: RegraMeses }
type Dados = { texto: string; arquivo?: Arquivo; escolhas: Record<number, Partial<Sel>>; ajustes: Record<number, Ajustes>; todas?: boolean }
const VAZIO: Dados = { texto: "", escolhas: {}, ajustes: {} }
const COLADO = "Dados colados"
const pl = (n: number, um: string, varios: string) => `${num(n, 0)} ${n === 1 ? um : varios}`
const claude = () => (window as any).claude
// Data digitada vira o número de série do Excel
const serial = (t: string) => { const { k, d } = lerDia(t)!; return Date.UTC(Math.floor(k / 12), k % 12, d) / 864e5 + 25569 }
/** Sem acento e em minúsculas, para a busca achar “conceicao” em “Conceição”. */
const chao = (s: string) => (/[^\x00-\x7f]/.test(s) ? s.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : s).toLowerCase()
const mesCurto = (s: string) => s.replace(/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)(eiro|ereiro|co|il|o|ho|osto|embro|ubro)\b/g, "$1").replace(/([a-z]{3}) (de )?(\d{4})$/, "$1/$3")
const noId = (id: string) => setTimeout(() => {
  const e = document.getElementById(id); e?.focus({ preventScroll: id === "t4" })
  if (id === "t4") scrollTo({ top: 0 })
}, 60)

const salvos = new Set<string>() // planilhas já guardadas no banco do navegador

const trazAjuda = () => import("@/components/ajuda"), Ajuda = lazy(trazAjuda) // só carrega quando alguém vai abrir

export default function App() {
  const [ajuda, setAjuda] = useState(false), [usouAjuda, setUsouAjuda] = useState(false)
  const [dados, setDados] = useState<Dados>(VAZIO)
  const [pilha, setPilha] = useState<Dados[]>([]), passado = pilha.at(-1) ?? null // o que estava aberto antes, do mais antigo ao mais novo
  const [digitado, setDigitado] = useState<{ n0: number; t: string; jeito?: "fica" | "solto" } | null>(null)
  const [colagem, setColagem] = useState<{ n0: number; c: Campo; textos: string[]; faltam: number } | null>(null) // lista que cabe de dois jeitos
  const [colou, setColou] = useState("")

  const [colAberta, setColAberta] = useState(false)
  const [ind, setInd] = useState("INPC")
  const [[comIni, comFim, piso], setRegra] = useState<RegraMeses>([true, false, true])
  const [fimSel, setFimSel] = useState<number | null>(null)
  const [base, setBase] = useState({ v: 0, falhou: false })
  const [esperado, setEsperado] = useState(0), [buscando, setBuscando] = useState(false) // último mês de índice que já deveria ter saído
  const [erro, setErro] = useState<{ titulo: string; texto: string } | null>(null)
  const [parou, setParou] = useState(false)
  const [lendo, setLendo] = useState("")
  const [arrasta, setArrasta] = useState(false)
  const [recibo, setRecibo] = useState<{ texto: string; ass: string } | null>(null)
  const [filtro, setFiltro] = useState<"" | "erros">("")
  const [espera, setEspera] = useState<Guardado | null>(null) // recarregou com planilha grande: falta reabrir o arquivo
  const [busca, setBusca] = useState("")
  const [fila, setFila] = useState<File[]>([]) // arquivos soltos juntos: abre um e guarda os outros
  const [ocupado, setOcupado] = useState(false)
  const [feito, setFeito] = useState("") // só para leitor de tela: a volta fica visível em Seus valores
  const hist = useRef<{ antes: Passo[]; depois: Passo[] }>({ antes: [], depois: [] })

  const chegar = useRef<false | true | "quieto">(false) // ao abrir dados novos, leva ao resultado quando ele estiver pronto
  const arq = useRef<HTMLInputElement>(null)

  const x = INDICES[ind], maxFim = kN(x) + (comFim ? 0 : 1), fim = Math.min(fimSel ?? maxFim, maxFim)
  const fonte = useDeferredValue(dados), pendente = fonte !== dados, calculando = pendente && (fonte.arquivo !== dados.arquivo || fonte.texto !== dados.texto) // a tela inteira mostra o que já foi calculado; dados novos entram todos de uma vez
  const { arquivo } = fonte, colado = !arquivo || arquivo.nome === COLADO, plan = arquivo?.plan, aba = arquivo?.aba ?? 0
  const col = useMemo(() => colunas(arquivo ? arquivo.linhas : tabela(fonte.texto)), [arquivo, fonte.texto])
  const sel = selecao(col, fonte.escolhas[aba]), largura = col.nome.length, destino = sel.H === NOVA ? largura : sel.H
  const regra = useMemo(() => ({ x, ind, fim, comIni, comFim, piso }), [x, ind, fim, comIni, comFim, piso, base])
  const errI = sel.I < 0 ? "Escolha a coluna com as datas." : !col.qd[sel.I] ? "Esta coluna não tem datas." : ""
  const errV = sel.V < 0 ? "Escolha a coluna com os valores." : !col.qv[sel.V] ? "Esta coluna não tem valores." : ""
  const semNada = !col.qd.some(Boolean) || !col.qv.some(Boolean), problema = largura > 0 && !!(errI || errV)
  const semConta = useMemo(() => plan?.semConta(aba), [plan, aba])
  const calc = useMemo(() => calcular(col, problema ? { ...sel, I: -1 } : sel, regra, !!arquivo, plan && sel.V >= 0 ? plan.somas(aba, sel.V) : null, fonte.ajustes[aba], plan ? semConta : undefined), [col, fonte.ajustes, sel.I, sel.V, sel.F, sel.H, sel.T, sel.M, regra, arquivo, problema])
  const { linhas, ruins } = calc, ass = `${arquivo?.nome}|${aba}|${fonte.todas}|${calc.ass}`

  const buscaD = useDeferredValue(busca), filtraErros = filtro === "erros" && ruins.length > 0
  const vistas = useMemo(() => {
    const q = mesCurto(chao(buscaD.trim())), b = filtraErros ? ruins : linhas
    if (!q) return b
    const so = q.replace(/\./g, "").match(/^linha (\d+)$/); if (so) return b.filter((r) => r.n0 === +so[1])
    // "1000", "1.000" e "R$ 1.000,00" acham o mesmo valor
    const junta = (s: string) => s.replace(/[.\s\u00a0]|r\$/g, ""), qv = /\d/.test(q) ? junta(q) : ""
    const temMes = /[a-z]{3}/.test(q), mesDe = (r: Linha) => { const k = temMes ? lerData(r.ini) : null; return k != null ? rot(k) : "" }
    return b.filter((r) => `linha ${r.n0} ${num(r.n0, 0)} ${r.ini} ${mesDe(r)} ${r.fim != null && sel.F >= 0 ? rot(r.fim) : ""}`.includes(q) || (q.includes(",") && !r.erro && num(r.fator!, 8).includes(q)) || col.D[r.n0 - col.pula - 1]?.some((c, i) => i !== sel.V && c && chao(c).includes(q)) || (qv && junta(`${r.bruto} | ${r.erro ? "" : reais(r.corr!)}`.toLowerCase()).includes(qv)))
  }, [linhas, ruins, filtraErros, buscaD, col, sel.F, sel.V])
  const totVistas = useMemo(() => vistas.reduce((t, r) => (r.erro ? t : { o: t.o + r.orig!, c: t.c + r.corr!, n: t.n + 1 }), { o: 0, c: 0, n: 0 }), [vistas])

  const trabalhando = linhas.length > 0
  const semLeitura = !fonte.arquivo && fonte.texto.trim() !== "" && semNada, invalido = semLeitura && parou
  const outras = (arquivo?.uteis ?? []).filter((i) => i !== aba)

  // ---- carregar, trocar e desfazer
  const ocupadoLendo = !!lendo || calculando
  const temAlgo = !!(dados.arquivo || dados.texto), nomeDe = (d: Dados) => (d.arquivo ? `A planilha “${d.arquivo.nome}” foi trocada` : "O texto anterior foi trocado")
  const zera = () => { calma.ate = Infinity; hist.current = { antes: [], depois: [] }; setErro(null); setColagem(null); setColou(""); setRecibo(null); setFiltro(""); setBusca(""); setColAberta(false); setFeito(""); toast.dismiss() }
  const voltarRef = useRef((_: Dados) => {})
  const voltar = (p: Dados) => { zera(); setDados(p); setPilha((l) => [...(temAlgo ? [dados] : []), ...l.slice(0, -1)]); chegar.current = true }
  voltarRef.current = voltar
  function abrir(d: Dados) {
    const p = temAlgo ? dados : null
    zera(); if (p) setPilha((l) => [...l.slice(-3), p]); setDados(d); chegar.current = true
    if (p) setFeito(`${nomeDe(p)}. `)
  }
  function tirar() { const p = dados; zera(); setPilha((l) => [...l.slice(-3), p]); setDados(VAZIO); setFimSel(null); noId("enviar"); setFeito("Tudo limpo."); toast("Tudo limpo", { duration: 10_000, action: { label: "Desfazer", onClick: () => voltarRef.current(p) } }) }
  const falha = (e: any, titulo = "Não abri o arquivo") => { setErro({ titulo, texto: (e?.name === "Error" && e.message ? e.message : "Não consegui ler esses dados. Se o arquivo for muito grande, divida em partes.") + (temAlgo ? " O que estava aberto continua aqui." : "") }); setTimeout(() => document.getElementById("falha")?.scrollIntoView({ block: "nearest" }), 60) }
  async function receber(f?: File | null) {
    if (!f) return
    setErro(null); setLendo(f.size > 3_000_000 ? "grande" : f.name)
    try {
      const buf = await f.arrayBuffer(), e = espera?.perdido?.nome === f.name && espera.perdido.bytes === buf.byteLength ? espera : null; await new Promise((ok) => setTimeout(ok, 30))
      // mesma planilha de antes de recarregar: volta com o que já tinha sido escolhido e digitado
      abrir({ ...VAZIO, arquivo: { ...(await lerArquivo(f.name, buf, e?.arquivo?.aba)), bytes: buf.byteLength, id: crypto.randomUUID() }, ...(e && { escolhas: e.escolhas ?? {}, ajustes: (e.ajustes as any) ?? {}, todas: e.todas }) })
      if (e) setFimSel(e.fimSel ?? null)
      setEspera(null)
    }
    catch (e) { falha(e) } finally { setLendo("") }
  }
  const receberVarios = (f: File[]) => { setFila(f.slice(1)); receber(f[0]) }
  const digitar = (t: string) => {
    if (t.length > 150_000) { try { abrir({ ...VAZIO, arquivo: { ...lerTexto(COLADO, t), id: crypto.randomUUID() } }) } catch (e) { falha(e, "Não reconheci o texto colado") } return }
    if (!t && dados.texto) setPilha((l) => [...l.slice(-3), dados])
    // o que foi digitado na tabela continua valendo nas linhas que não mudaram
    const antes = dados.texto.split(/\r?\n/), agora = t.split(/\r?\n/), aj = Object.entries(dados.ajustes[0] ?? {}).flatMap(([n, a]) => { const l = antes[+n - 1], k = agora[+n - 1] === l ? +n - 1 : agora.indexOf(l); return l && k >= 0 ? [[k + 1, a]] : [] })
    zera(); setDados({ ...VAZIO, texto: t, ajustes: { 0: Object.fromEntries(aj) } }); setParou(false)
  }
  const colarSolto = (t: string) => {
    t = semSobra(t)
    try { const a = lerTexto(COLADO, t); abrir(t.length > 150_000 ? { ...VAZIO, arquivo: { ...a, id: crypto.randomUUID() } } : { ...VAZIO, texto: t }) }
    catch {
      // só datas ou só valores, com linhas esperando por eles: completa a tabela
      const l = t.trimEnd().split(/\r?\n/).map((s) => s.trim()), so = (f: (s: string) => unknown) => l.every((s) => !s || f(s) != null)
      const c: Campo | "" = so(lerData) ? "I" : so((s) => lerValor(s)) ? "V" : "", alvo = c && ruins.find((r) => r.erro === (c === "I" ? "ini" : "valor"))
      if (c && alvo) return editar.varios(alvo.n0, c, l)
      falha(Error(/#{4}/.test(t) ? "O Excel copiou #### porque a coluna está estreita. Alargue a coluna lá e copie de novo." : "Cada linha precisa de uma data e de um valor, assim: 03/11/2022 e 3.199,90."), "Não reconheci o texto colado")
    }
  }
  const trocaAba = (i: number) => { setFeito(""); chegar.current = true; setRecibo(null); setFiltro(""); setBusca(""); setDados({ ...dados, arquivo: { ...dados.arquivo!, aba: i, linhas: dados.arquivo!.plan!.ler(i) } }) }

  // Tudo o que muda a tabela passa por aqui, para Ctrl+Z voltar um passo
  const passo = (): Passo => ({ ajustes: dados.ajustes, escolhas: dados.escolhas, todas: dados.todas, aba, fim: fimSel, regra: [comIni, comFim, piso] })
  const marca = () => { hist.current = { antes: [...hist.current.antes.slice(-49), passo()], depois: [] } }
  const mexe = (f: (a: Ajustes) => Ajustes) => {
    marca(); setErro(null)
    setDados((d) => ({ ...d, ajustes: { ...d.ajustes, [aba]: f(d.ajustes[aba] ?? {}) } }))
  }
  const andar = (para: "antes" | "depois") => {
    const h = hist.current, p = h[para].at(-1); if (!p) { if (para === "antes" && !temAlgo && passado) { voltar(passado); return true } return false }
    const outro = para === "antes" ? "depois" : "antes", eu = passo()
    const que = p.fim !== eu.fim ? `data final em ${rot(Math.min(p.fim ?? maxFim, maxFim))}` : p.regra[0] !== comIni || p.regra[1] !== comFim || p.regra[2] !== piso ? "regra da conta" : JSON.stringify(p.escolhas) !== JSON.stringify(eu.escolhas) ? "colunas" : p.todas !== eu.todas ? "abas do download" : `linha ${lista([...new Set([...Object.keys(p.ajustes[p.aba] ?? {}), ...Object.keys(eu.ajustes[p.aba] ?? {})])].filter((n) => JSON.stringify(p.ajustes[p.aba]?.[+n]) !== JSON.stringify(eu.ajustes[p.aba]?.[+n])), 3)}${p.aba !== aba && plan ? ` da aba ${plan.abas[p.aba]}` : ""}`
    const texto = `${para === "antes" ? "Desfeito" : "Refeito"}: ${que}.`
    hist.current = { ...h, [para]: h[para].slice(0, -1), [outro]: [...h[outro], passo()] } as typeof h
    setColou(""); setFeito(texto); toast.dismiss(); toast.success(texto); setDados((d) => ({ ...d, ajustes: p.ajustes, escolhas: p.escolhas, todas: p.todas })); setFimSel(p.fim ?? null); setRegra(p.regra); guardarRegra(p.regra); return true
  }
  const escolhe = (c: keyof Sel) => (v: string | number) => { setFeito(""); setErro(null); marca(); setDados({ ...dados, escolhas: { ...dados.escolhas, [aba]: { ...dados.escolhas[aba], [c]: +v } } }) }
  const editar = {
    por(n0: number, c: Campo, t: string, jeito?: "fica" | "solto") {
      mexe((a) => ({ ...a, [n0]: { ...a[n0], [c]: t, c: { ...a[n0]?.c, [c]: sel[c] } } }))
      setDigitado({ n0, t, jeito }); setColou("")
    },
    // Coluna colada num campo: distribui pelas linhas incompletas seguintes
    varios(n0: number, c: Campo, textos: string[], modo?: "faltam" | "seguidas") {
      const erro = { I: "ini", V: "valor", F: "fim" }[c], alvo = linhas.filter((l) => l.n0 >= n0 && l.erro === erro)
      const jeitos = { faltam: new Map(textos.map((t, i) => [alvo[i]?.n0, t] as const)), seguidas: new Map(alvo.map((l) => [l.n0, textos[l.n0 - n0]] as const)) }
      jeitos.faltam.delete(undefined as any)
      // Coluna inteira ou só as que faltam? Quando dá diferença, quem colou decide
      const difere = alvo.some((l) => (jeitos.faltam.get(l.n0) ?? "") !== (jeitos.seguidas.get(l.n0) ?? ""))
      if (!modo && difere && textos.length !== alvo.length) { setColagem({ n0, c, textos, faltam: alvo.length }); setColou(""); setFeito("A lista colada cabe de dois jeitos. Escolha no aviso acima da tabela."); return noId("t4") }
      const novo: Ajustes = { ...dados.ajustes[aba] }, ruim: string[] = []; let ok = 0
      for (const [n, t] of jeitos[modo ?? "faltam"]) { if (!t) continue; if ((c === "V" ? lerValor(t) : lerData(t)) != null) { novo[n] = { ...novo[n], [c]: t, c: { ...novo[n]?.c, [c]: sel[c] } }; ok++ } else ruim.push(`linha ${n}: “${t}”`) }
      const sobra = modo === "seguidas" ? 0 : Math.max(0, textos.length - alvo.length), texto = `${pl(ok, "linha completada", "linhas completadas")}.${ruim.length ? ` Não reconheci ${pl(ruim.length, "item", "itens")}: ${ruim.slice(0, 4).join("; ")}${ruim.length > 4 ? " e outros" : ""}.` : ""}${sobra ? ` ${pl(sobra, "item sobrou", "itens sobraram")}.` : ""}`
      setColagem(null); if (ok) mexe(() => novo)
      setFeito(texto); ruim.length || sobra || !ok ? setColou(texto) : (setColou(""), toast.success(texto)); noId("t4")
    },
    ignorar(n0: number) {
      const prox = ruins.find((k) => k.n0 > n0); setColou("")
      mexe((a) => ({ ...a, [n0]: { X: true } }))
      setFeito(`Linha ${n0} ignorada. Ela não conta como valor.`); noId(prox ? `falta-${prox.n0}` : "t4")
    },
    // x: as ignoradas; sem x: as digitadas
    todas(x = false) {
      const a = dados.ajustes[aba] ?? {}, fica = Object.fromEntries(Object.entries(a).filter(([, v]) => !!v.X !== x)), n = Object.keys(a).length - Object.keys(fica).length, texto = `${pl(n, "linha voltou", "linhas voltaram")} ao que ${n > 1 ? "estavam" : "estava"} na planilha.`
      mexe(() => fica); setFiltro(""); setColou(""); setFeito(texto); noId("t4")
      toast.success(texto, { duration: 10_000, action: { label: "Desfazer", onClick: () => { mexe(() => a); setFeito("O que você digitou voltou.") } } })
    },
    tirar(n0: number) {
      mexe(({ [n0]: _, ...resto }) => resto)
      setFeito(`Linha ${n0} voltou ao que estava.`); setTimeout(() => (document.getElementById(`falta-${n0}`) ?? document.querySelector<HTMLElement>(`[data-l="${n0}"]`) ?? document.getElementById("t4"))?.focus(), 60)
    },
  }

  // ---- saída
  const nomeBase = (arquivo?.nome ?? "valores").replace(/\.\w+$/, ""), podeBaixar = trabalhando && !lendo && !ocupado && calc.n > 0, temResultado = trabalhando && calc.n > 0
  const avisar = (texto: string) => {
    setFeito(""); if (recibo?.texto === texto && recibo.ass === ass) toast.success("Feito de novo.") // o recibo na tela é igual ao anterior
    else
    setRecibo({ texto, ass })
    const t = document.getElementById("t4")?.getBoundingClientRect().top ?? 0
    if (t < 0 || t > innerHeight - 200) toast.success(texto) // o recibo está fora da tela
  }
  // Sair de um campo com o clique no botão muda os valores: espera a conta e usa os números novos
  const [ok, setOk] = useState(""), some = useRef(0)
  const atual = useRef<Record<string, () => Promise<void>>>({}), pend = useRef(false); pend.current = pendente
  const tenta = (nome: string, f: () => Promise<void>, demora = true) => {
    atual.current[nome] = f
    return async () => {
      if (demora) { setOcupado(true); await new Promise((ok) => setTimeout(ok, 30)) }
      while (pend.current) await new Promise((ok) => setTimeout(ok, 20))
      try { await atual.current[nome](); setOk(nome); clearTimeout(some.current); some.current = window.setTimeout(() => setOk(""), 1600) } catch (e: any) { toast.error(e?.message || "Não deu certo. Tente de novo.") } finally { setOcupado(false) }
    }
  }
  const nRuinsTxt = (r: Linha[], onde = "") => (r.length ? ` ${onde ? `Na aba ${onde}, ` : ""}${r.length > 1 ? (onde ? "as linhas" : "As linhas") : onde ? "a linha" : "A linha"} ${lista(r.map((l) => l.n0))} ${r.length > 1 ? "aparecem" : "aparece"} como fora do total.` : "")
  const branco = (r: Linha[]) => (r.length ? ` ${r.length > 1 ? "As linhas" : "A linha"} ${lista(r.map((l) => l.n0))} ${r.length > 1 ? "ficaram" : "ficou"} em branco.` : "")
  const parcial = (c: typeof calc) => { const v = c.totais.filter((t) => t.bate || t.soma).map((t) => t.n0); return v.length && (c.ruins.length || c.ignoradas.length) ? ` O total da linha ${lista(v)} soma só as linhas corrigidas.` : "" }
  const semTotal = (c: typeof calc) => { const v = c.totais.filter((t) => !t.bate && !t.soma).map((t) => t.n0); return v.length ? ` O total da linha ${lista(v)} ficou em branco.` : "" }
  const parte = (c: typeof calc, k: typeof col, s: Sel, i: number) => {
    const h = s.H === NOVA ? k.nome.length : s.H, valores = new Map<number, number | null>(c.linhas.map((r) => [r.n0, r.erro ? null : r.corr!])), f = plan!.formulas(i, h)
    // Total digitado à mão: refaz se era mesmo a soma; senão, avisa
    const semF = c.totais.filter((t) => !f.has(t.n0)), copiarSoma = semF.filter((t) => t.soma && !t.tem).map((t) => t.n0)
    semF.forEach((t) => t.bate && !copiarSoma.includes(t.n0) && valores.set(t.n0, t.c))
    semF.forEach((t) => !t.bate && !t.soma && valores.set(t.n0, null)); c.ignoradas.forEach((n) => valores.set(n, null))
    const ajustes = Object.entries(validos(fonte.ajustes[i], s)).flatMap(([n, a]) => [...(a.I ? [{ linha: +n, col: s.I, data: serial(a.I) }] : []), ...(a.F ? [{ linha: +n, col: s.F, data: serial(a.F) }] : []), ...(a.V ? [{ linha: +n, col: s.V, valor: lerValor(a.V)! }] : [])])
    return { aba: i, col: h, valores, ajustes, copiarSoma, titulo: s.H === NOVA && k.cab ? { linha: k.pula, texto: "Valor corrigido" } : null, modelo: s.V }
  }
  const entrou = (a: ReturnType<typeof parte>["ajustes"]) => (a.length ? ` Também entrou o que você digitou em ${lista(a.map((k) => letra(k.col) + k.linha))}.` : "")
  // As abas que entram no download, já calculadas
  const mais = useMemo(() => (fonte.todas ? outras : []).flatMap((i) => { const k = colunas(plan!.ler(i)), s = selecao(k, fonte.escolhas[i]), c = calcular(k, s, regra, true, plan!.somas(i, s.V), fonte.ajustes[i], plan!.semConta(i)); return c.n ? [{ i, k, s, c }] : [] }), [fonte, regra])
  const baixarPlanilha = tenta("baixarPlanilha", async () => {
    const partes = [parte(calc, col, sel, aba)], ditos = [`${plan!.abas.length > 1 ? `Na aba ${plan!.abas[aba]}, coluna` : "Coluna"} ${letra(destino)} preenchida em ${pl(calc.n, "linha", "linhas")}.${branco(ruins)}${parcial(calc)}${semTotal(calc)}${entrou(partes[0].ajustes)}`]
    for (const { i, k, s, c } of mais) { const p = parte(c, k, s, i); partes.push(p); ditos.push(`Na aba ${plan!.abas[i]}, coluna ${letra(p.col)} em ${pl(c.n, "linha", "linhas")}.${branco(c.ruins)}${parcial(c)}${semTotal(c)}${entrou(p.ajustes)}`) }
    await salvar(`${nomeBase}-corrigida.xlsx`, await plan!.preencher(partes))
    if (outras.length && !fonte.todas) ditos.push(`${outras.length > 1 ? "As abas" : "A aba"} ${outras.map((i) => plan!.abas[i]).join(" e ")} não ${outras.length > 1 ? "foram preenchidas" : "foi preenchida"}. Para incluir, use Opções.`)
    avisar(ditos.join(" "))
  })
  const baixarCsv = tenta("baixarCsv", async () => { await salvar(`${nomeBase}-corrigido.csv`, csvPreenchido(arquivo!, calc, col, sel, destino, validos(fonte.ajustes[aba], sel))); avisar(`Coluna ${letra(destino)} preenchida em ${pl(calc.n, "linha", "linhas")}.${branco(ruins)}${parcial(calc)}`) })
  const fora = mais.length ? nRuinsTxt(ruins, plan!.abas[aba]) + mais.map((m) => nRuinsTxt(m.c.ruins, plan!.abas[m.i])).join("") : nRuinsTxt(ruins)
  const baixarMemoria = tenta("baixarMemoria", async () => { await salvar(`${nomeBase}-memoria.xlsx`, await (await import("@/lib/memoria")).memoria([{ aba: plan?.abas[aba], c: calc, col, ...sel }, ...mais.map((m) => ({ aba: plan!.abas[m.i], c: m.c, col: m.k, ...m.s }))], regra, arquivo?.nome ?? "Dados colados")); avisar(arquivo ? `Memória de cálculo baixada${mais.length ? ` com ${mais.length + 1} abas` : plan && plan.abas.length > 1 ? `, só da aba ${plan.abas[aba]}` : ""}. Traz fator, regra, fonte e a variação de cada mês.${fora}` : `Memória de cálculo baixada com ${pl(calc.n, "valor corrigido", "valores corrigidos")}.${fora}`) })
  const baixarColado = tenta("baixarColado", async () => { await salvar("valores-corrigidos.csv", csvPreenchido({ nome: "valores.csv", aba: 0, linhas: tabela(dados.texto), sep: ";" }, calc, col, sel, destino, validos(fonte.ajustes[aba], sel))); avisar(`CSV baixado, com ${pl(calc.n, "valor corrigido", "valores corrigidos")}.${branco(ruins)}`) })
  // Mantém as linhas vazias, para a coluna colada cair na linha certa da planilha
  const copiarColuna = tenta("copiarColuna", async () => {
    const m = new Map<number, number>([...linhas.filter((r) => !r.erro).map((r) => [r.n0, r.corr!] as const), ...calc.totais.filter((t) => t.bate).map((t) => [t.n0, t.c] as const)])
    const t = col.D.map((_, i) => { const v = m.get(i + col.pula + 1); return v !== undefined ? num(v / 100, 2, false) : "" }), vagos = calc.totais.filter((t) => !t.bate).map((t) => t.n0)
    const fH = plan?.formulas(aba, destino), somasH = fH && calc.totais.some((t) => t.bate && fH.has(t.n0)) ? lista(calc.totais.filter((t) => t.bate && fH.has(t.n0)).map((t) => letra(destino) + t.n0), 3) : ""
    // Texto colado: a coluna sai com as mesmas linhas do que foi copiado, título incluído, para cair no lugar certo
    if (colado) t.unshift(...Array.from({ length: col.pula }, (_, i) => (col.cab && i === col.pula - 1 ? "Valor corrigido" : "")))
    try { await navigator.clipboard.writeText(t.join("\r\n")) } catch { throw Error("O navegador não deixou copiar. Baixe o arquivo no lugar.") }
    avisar(`Coluna ${plan && plan.abas.length > 1 ? `da aba ${plan.abas[aba]} ` : ""}copiada. Cole ${!colado ? `em ${letra(destino)}${col.pula + 1}` : `na mesma linha de onde você copiou os dados${col.pula ? ", com o título" : ""}`}.${calc.totais.length > vagos.length ? ` Os totais foram junto, já somados${somasH ? `, e tomam o lugar das fórmulas de ${somasH}` : ""}.` : ""}${vagos.length ? ` ${vagos.length > 1 ? "As linhas" : "A linha"} ${lista(vagos)}, de total, ${vagos.length > 1 ? "vão" : "vai"} em branco.` : ""}${branco(ruins)}${parcial(calc)}`)
  }, false)
  const principal = plan ? baixarPlanilha : colado ? copiarColuna : baixarCsv, rotuloBaixar = plan ? "Baixar planilha" : !colado ? "Baixar CSV" : "Copiar corrigidos"
  const ic = (nome: string, normal: ReactNode) => (ok === nome ? <CheckIcon className="feito" /> : normal)
  const icone = ocupado ? <Spinner /> : !colado ? ic(plan ? "baixarPlanilha" : "baixarCsv", <DownloadIcon />) : ic("copiarColuna", <ClipboardCopyIcon />)

  // ---- efeitos
  useEffect(() => { if (!semLeitura) return; const t = setTimeout(() => setParou(true), 900); return () => clearTimeout(t) }, [semLeitura, dados.texto])
  const linhasRef = useRef(0); linhasRef.current = linhas.length
  const acoes = useRef({ receber, receberVarios, principal: colado ? (arquivo ? baixarCsv : baixarColado) : principal, podeBaixar, colarSolto, aberto: temAlgo, semLeitura, andar }); acoes.current = { receber, receberVarios, principal: colado ? (arquivo ? baixarCsv : baixarColado) : principal, podeBaixar, colarSolto, aberto: temAlgo, semLeitura, andar }
  useEffect(() => { // colar, soltar e atalhos em qualquer ponto da tela
    const editavel = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName))
    const colar = (e: ClipboardEvent) => {
      if (editavel(e.target) || document.querySelector("[role=dialog]")) return
      const f = e.clipboardData?.files[0], t = e.clipboardData?.getData("text/plain") ?? ""
      if (t.trim()) { e.preventDefault(); acoes.current.colarSolto(t) } else if (f) { e.preventDefault(); acoes.current.receber(f) }
    }
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || document.querySelector("[role=dialog]")) return
      const k = e.key.toLowerCase()
      const b = document.getElementById("busca")
      if (k === "f" && b && b !== document.activeElement && linhasRef.current > 60) { e.preventDefault(); b.focus(); b.scrollIntoView({ block: "center" }) }
      const alvo = e.target as HTMLElement
      // num campo em que nada foi digitado, desfazer também é o da tabela
      if ((k === "z" || k === "y") && (!editavel(alvo) || alvo.dataset.inicial === (alvo as HTMLInputElement).value) && acoes.current.andar(k === "y" || e.shiftKey ? "depois" : "antes")) e.preventDefault()
      if (e.shiftKey) return
      if (k === "o") { e.preventDefault(); arq.current?.click() }
      if (k === "s") { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); acoes.current.podeBaixar ? acoes.current.principal() : acoes.current.aberto ? toast.error("Ainda não há valor corrigido para baixar", { description: acoes.current.semLeitura ? "O texto colado precisa de uma data e de um valor em cada linha." : "Veja o motivo no aviso acima da tabela." }) : toast("Ainda não há nada para baixar", { description: "Abra uma planilha ou cole os dados primeiro." }) }
    }
    let n = 0
    const tem = (e: DragEvent) => e.dataTransfer?.types.includes("Files")
    const entra = (e: DragEvent) => { if (tem(e)) { n++; setArrasta(true) } }, sai = (e: DragEvent) => { if (tem(e) && --n <= 0) { n = 0; setArrasta(false) } }
    const sobre = (e: DragEvent) => { if (tem(e)) e.preventDefault() }, solta = (e: DragEvent) => { if (!tem(e)) return; e.preventDefault(); n = 0; setArrasta(false); acoes.current.receberVarios([...e.dataTransfer!.files]) }
    const ev: [string, any][] = [["paste", colar], ["keydown", tecla], ["dragenter", entra], ["dragleave", sai], ["dragover", sobre], ["drop", solta]]
    ev.forEach(([k, f]) => addEventListener(k, f)); return () => ev.forEach(([k, f]) => removeEventListener(k, f))
  }, [])
  // Meses que saíram depois do último gravado em series.ts. O pedido começa no último mês já conhecido, então nunca vem vazio
  async function buscaIndices() {
    let falhou = false, mudou = false, novo = 0; const hoje = new Date()
    if (!claude()) {
      setBuscando(true)
      for (const i of Object.values(INDICES)) try {
        const u = kN(i), j = await (await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${i.sgs}/dados?formato=json&dataInicial=01/${String((u % 12) + 1).padStart(2, "0")}/${Math.floor(u / 12)}&dataFinal=31/12/${hoje.getFullYear()}`)).json()
        for (const r of j) { const v = Math.round(parseFloat(r.valor) * 100); if (lerData(r.data) === kN(i) + 1 && Number.isFinite(v)) { i.v.push(v); mudou = true; novo = kN(i) } }
      } catch { falhou = true }
      setBuscando(false)
    }
    if (mudou) { limparCache(); toast.success(`O índice de ${rot(novo)} acabou de chegar do Banco Central. A data final automática passou para ${rot(novo + 1)}.`) }
    if (mudou || falhou || base.falhou) setBase((b) => ({ v: b.v + 1, falhou }))
    // o IBGE divulga por volta do dia 10: a partir do 13, o do mês passado já deveria estar aqui
    setEsperado(hoje.getFullYear() * 12 + hoje.getMonth() - (hoje.getDate() >= 13 ? 1 : 2))
  }
  const pronto = useRef(false)
  useEffect(() => { // recupera o trabalho desta aba e, fora do Claude, busca os meses novos do índice
    const lembrada = lerRegra(); if (lembrada) setRegra(lembrada)
    faxina()
    const g = recuperar(), remonta = async (g: Guardado): Promise<Dados | null> => {
      const a = g.arquivo, d = a?.id ? await lerArquivoGuardado(a.id) : null
      if (a && d === null) return null
      if (a?.id) salvos.add(a.id)
      const arquivo = a && { ...(typeof d === "string" ? lerTexto(a.nome, d) : await lerArquivo(a.nome, d!, a.aba)), id: a.id, bytes: a.bytes }
      return { texto: g.texto ?? "", arquivo, escolhas: g.escolhas ?? {}, ajustes: (g.ajustes as any) ?? {}, todas: g.todas }
    };
    (async () => {
      if (g) try {
        const volta = g.texto || g.arquivo ? await remonta(g) : null, regra = regraDe(g.regra); if (regra) setRegra(regra)
        if (volta) { chegar.current = "quieto"; calma.ate = Infinity; setDados(volta); setFimSel(g.fimSel ?? null); if (g.ind && INDICES[g.ind]) setInd(g.ind); if (g.hist) hist.current = { antes: (g.hist as Passo[]).filter((p) => p.regra), depois: [] } }
        else if (g.arquivo) setEspera({ ...g, perdido: { nome: g.arquivo.nome, bytes: g.arquivo.bytes ?? 0 } })
        const p = g.antes && await remonta(g.antes); if (p) setPilha([p])
      } catch { guardar(null) }
      pronto.current = true
      if (chegar.current !== "quieto") delete document.documentElement.dataset.volta
    })()
    const t = setTimeout(buscaIndices, 800)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (!pronto.current) return
    const t = setTimeout(async () => {
      if (!temAlgo) { if (!espera) guardar(null); return }
      grava()
      for (const a of [dados.arquivo, passado?.arquivo]) if (a?.id && !salvos.has(a.id) && (await guardarArquivo(a.id, a.buf ?? a.csv!))) salvos.add(a.id)
    }, 250)
    return () => clearTimeout(t)
  }, [dados, fimSel, comIni, comFim, piso, ind, passado, espera])
  const grava = () => {
    const desmonta = ({ arquivo: a, ...d }: Dados): Guardado => ({ ...d, arquivo: a && { nome: a.nome, aba: a.aba, id: a.id, bytes: a.bytes } })
    guardar({ ...desmonta(dados), fimSel, hist: hist.current.antes.slice(-5), regra: [comIni, comFim, piso], ind, antes: passado ? desmonta(passado) : undefined })
  }
  useEffect(() => {
    const sai = () => { if (pronto.current && temAlgo) grava() }
    addEventListener("pagehide", sai); return () => removeEventListener("pagehide", sai)
  })
  const mudaFim = (k: number) => { setFeito(""); setErro(null); marca(); setFimSel(k) }
  const mudaRegra = (r: RegraMeses) => { setFeito(""); setErro(null); marca(); setRegra(r); guardarRegra(r) }
  useEffect(() => { if ((filtro === "erros" && !ruins.length)) setFiltro("") }, [filtro, ruins.length])
  const area = useRef<HTMLElement>(null)
  const anima = (e: HTMLElement | null, c: string, ms: number) => { if (!e) return; e.classList.remove(c); void e.offsetWidth; e.classList.add(c); setTimeout(() => e.classList.remove(c), ms) }
  useLayoutEffect(() => { // dados novos na tela: entram em sequência e, se foi a pessoa que abriu, o foco vai para o resultado
    if (!chegar.current || pendente) return
    delete document.documentElement.dataset.volta
    if (chegar.current === true) noId("t4"); chegar.current = false; anima(area.current, "chega", 900)
    calma.ate = performance.now() + 80
  }, [pendente, dados])
  const regraVista = useRef(regra)
  useLayoutEffect(() => { if (regraVista.current !== regra) { regraVista.current = regra; anima(area.current, "recalcula", 400) } }, [regra])
  // sem dados novos em curso, volta a animar os avisos
  useEffect(() => { if (!pendente && calma.ate === Infinity) calma.ate = performance.now() + 80 })
  useLayoutEffect(() => { anima(area.current, "chega", 900) }, [])
  useEffect(() => { // depois do recálculo: diz se a linha ficou certa e leva à próxima incompleta
    if (!digitado || pendente) return
    const l = linhas.find((k) => k.n0 === digitado.n0); setDigitado(null)
    if (!l?.erro) anima(document.getElementById(`linha-${digitado.n0}`), "brilha", 1500)
    if (digitado.jeito === "solto") return setFeito(l?.erro ? `Linha ${l.n0} ainda fora do total. ${l.motivo}` : `Linha ${digitado.n0} completada com ${digitado.t}.`)
    if (digitado.jeito && !l?.erro) { setFeito(`Linha ${digitado.n0} corrigida para ${digitado.t}.`); return void setTimeout(() => document.querySelector<HTMLElement>(`[data-l="${digitado.n0}"]`)?.focus(), 60) }
    if (l?.erro) { setFeito(`Linha ${l.n0} ainda fora do total. ${l.motivo}`); noId(`falta-${l.n0}`); return }
    setFeito(`Linha ${digitado.n0} completada com ${digitado.t}.`)
    const prox = ruins.find((k) => k.n0 > digitado.n0 && (/^(ini|valor|fim)$/.test(k.erro!) || (sel.F >= 0 && /^(ordem|depois)$/.test(k.erro!)))); noId(prox ? `falta-${prox.n0}` : "t4")
  }, [digitado, pendente, linhas])
  // Escolha errada de coluna com a tela rolada: traz a explicação à vista
  useEffect(() => { if (problema && mostraCol && scrollY > 0) scrollTo({ top: 0 }) }, [problema])
  const limpaBusca = () => { setBusca(""); noId("busca") }

  // A busca olha a planilha toda: se o texto achado não está na tabela, ele aparece na linha
  const trecho = (r: Linha) => { const q = chao(buscaD.trim()), l = col.D[r.n0 - col.pula - 1] ?? [], i = l.findIndex((c, k) => c && k !== sel.V && chao(c).includes(q)); return i < 0 || [sel.I, sel.F, sel.T].includes(i) || String(r.n0) === q ? "" : `${semNome(i) ? lugar(i) : col.nome[i]}: ${l[i]}` }
  // ---- textos das colunas
  const semNome = (i: number) => !col.cab || !col.nome[i] || col.nome[i].startsWith("Coluna ")
  const lugar = (i: number) => (arquivo ? letra(i) : `coluna ${i + 1}`)
  const opcoes = (c: keyof Sel) => {
    const u = new Set((["I", "V", "F", "H"] as const).filter((k) => k !== c).map((k) => sel[k]))
    return col.nome.map((n, v) => { const t = `${arquivo ? letra(v) : `Coluna ${v + 1}`}${semNome(v) ? "" : `: ${n}`}`; const falta = c === "I" ? !col.qd[v] && "sem datas" : c === "V" ? !col.qv[v] && "sem valores" : ""; return { v, t: u.has(v) ? `${t} (já em uso)` : falta ? `${t} (${falta})` : t, off: u.has(v) || !!falta } })
  }
  const nomeCol = (i: number) => <><b>{lugar(i)}</b>{!semNome(i) && <> ({col.nome[i]})</>}</>
  const mostraCol = !semLeitura && largura > 0 && (!!arquivo || largura > 2 || problema)
  const onde = arquivo ? "em" : "na"
  const verColunas = () => { setColAberta(true); noId("cI") }
  const anoMax = Math.floor(maxFim / 12), ano = Math.floor(fim / 12), usaColF = col.qd.filter((n) => n > 0).length > 1 || sel.F >= 0
  const ocultas = useMemo(() => (plan ? plan.ocultas(aba) : null), [plan, aba]), nOcultas = ocultas?.size ? linhas.filter((l) => ocultas.has(l.n0)).length : 0
  const nRuins = ruins.length, preco = reais(calc.c), esc = fonte.escolhas[aba] ?? {}
  const falado = lendo ? "Lendo a planilha" : calculando ? "Calculando" : !trabalhando ? "" : !calc.n ? "Nenhuma linha pôde ser corrigida." : `Total corrigido: ${reais(calc.c)}. Era ${reais(calc.o)}.${nRuins ? ` ${pl(nRuins, "linha ficou", "linhas ficaram")} de fora.` : ""}`
  // O que o app escolheu sozinho, numa frase
  const resumo = trabalhando && mostraCol && !problema && <>Data {onde} {nomeCol(sel.I)}, valor {onde} {nomeCol(sel.V)}.{sel.F >= 0 && <> Data final em {nomeCol(sel.F)}.</>}{!colado && <> O corrigido vai para {sel.H === NOVA ? <>uma coluna nova, <b>{letra(destino)}</b></> : nomeCol(sel.H)}{calc.ocupadas > 0 && !calc.texto && ", no lugar do que está lá"}.</>}{sel.M > 0 && <> Datas lidas como <b>mês/dia</b>.</>}{nOcultas > 0 && ` Inclui ${pl(nOcultas, "linha oculta", "linhas ocultas")} no Excel.`}</>

  // ---- avisos: só o que pede uma decisão ou deixa valor de fora
  const quantas = (e: string) => ruins.filter((l) => l.erro === e).length, soOrdem = nRuins > 0 && quantas("ordem") >= Math.max(...["ini", "valor", "fim", "antes", "depois"].map(quantas))
  const acaoRuins = !nRuins || (sel.M < 0 && calc.n === 0) ? null : calc.n === 0 && soOrdem && sel.F < 0 ? <Button variant="outline" size="sm" onClick={() => noId("mes")}>Mudar a data final</Button> : calc.n === 0 && mostraCol ? <Button variant="outline" size="sm" onClick={verColunas}>Conferir colunas</Button> : linhas.length > 12 && linhas.length > nRuins && <Toggle variant="outline" size="sm" className="data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground" pressed={filtraErros} onPressedChange={(v) => setFiltro(v ? "erros" : "")}>{nRuins > 1 ? "Mostrar só essas" : "Mostrar só essa"}</Toggle>
  const valeRecibo = recibo && temResultado && recibo.ass === ass
  const outrosValores = esc.V === undefined && !col.certoV ? [...new Set([col.V, ...col.outrasV])].filter((i) => i >= 0 && i !== sel.V && i !== sel.H).slice(0, 2) : []
  const nomes = (v: number[]) => v.map((i, k) => <Fragment key={i}>{k > 0 && " e "}{nomeCol(i)}</Fragment>)
  const trocadas = sel.I >= 0 ? col.qm[sel.I] : 0, exTroca = trocadas && esc.M === undefined ? col.D.find((l) => mesAntes(l[sel.I] ?? ""))![sel.I] : "", certo = exTroca && diaBR(lerDia(exTroca, true)!)
  const troca = (c: keyof Sel, v: number, t: string) => <Button variant="outline" size="sm" onClick={() => { escolhe(c)(v); noId("t4") }}>{t}</Button>
  const cheias = mais.filter((m) => m.c.texto)
  // Colunas só de fórmulas nunca calculadas: o app não vê os números e pode ter escolhido outra
  const cegas = useMemo(() => !semConta?.size ? [] : [...new Set([...semConta].map((r) => col.nome.findIndex((_, i) => letra(i) === r.replace(/\d+/, ""))))].filter((i) => i >= 0 && i !== sel.H && i !== col.H && !col.qv[i] && !col.qd[i] && /valor|vlr|total|principal|quantia|r\$|data|dt/i.test(col.nome[i])), [semConta, col, sel.H])
  const avisos = ([
    ["formulas", (calc.formulas.length > 0 || cegas.length > 0) && <Aviso erro icone={<CircleAlertIcon />} titulo={<span>{cegas.length > 0 ? <>Não consegui ler {nomes(cegas)}: são fórmulas sem resultado salvo.</> : <>{pl(calc.formulas.length, "célula tem fórmula", "células têm fórmula")} sem resultado salvo: {lista(calc.formulas, 3)}.</>} Abra o arquivo no Excel, salve e abra aqui de novo.</span>} />],
    ["colagem", colagem && <Aviso icone={<ClipboardPasteIcon />} titulo={`Você colou ${colagem.textos.length} ${colagem.c === "V" ? "valores" : "datas"}, e ${colagem.faltam > 1 ? "faltam" : "falta"} ${colagem.faltam}. Onde colocar?`} acoes={<><Button variant="outline" size="sm" onClick={() => editar.varios(colagem.n0, colagem.c, colagem.textos, "faltam")}>Só nas que faltam, em ordem</Button><Button variant="outline" size="sm" onClick={() => editar.varios(colagem.n0, colagem.c, colagem.textos, "seguidas")}>Linha a linha, desde a {colagem.n0}</Button></>} fechar={() => setColagem(null)} />],
    ["colou", colou && <Aviso erro icone={<CircleAlertIcon />} titulo={colou} fechar={() => setColou("")} />],
    ["ordem", exTroca && <Aviso erro={sel.M < 0} icone={<CalendarIcon />} titulo={<span>{sel.M < 0 ? "Estas datas parecem" : `${pl(trocadas, "data parece", "datas parecem")}`} ter o mês antes do dia: {exTroca} seria {certo}.</span>} acoes={sel.M < 0 ? <>{troca("M", 1, "Ler como mês/dia")}{troca("M", 0, "Manter dia/mês")}</> : troca("M", 2, trocadas > 1 ? `Inverter essas ${num(trocadas, 0)}` : "Inverter essa")} />],
    ["fila", fila.length > 0 && <Aviso icone={<FileSpreadsheetIcon />} titulo={`${fila.length > 1 ? "Faltam" : "Falta"} ${pl(fila.length, "arquivo", "arquivos")}: ${lista(fila.map((f) => f.name), 3)}.`} acoes={<Button variant="outline" size="sm" onClick={() => receberVarios(fila)}>Abrir o próximo</Button>} fechar={() => setFila([])} />],
    ["linhas", valeRecibo ? <div className="troca" key="r"><Aviso icone={<CircleCheckIcon />} titulo={recibo.texto} acoes={acaoRuins} fechar={() => setRecibo(null)} /></div>
      : nRuins > 0 && !(sel.M < 0 && calc.n === 0) && <div className="troca" key="l"><Aviso erro="icone" icone={<CircleAlertIcon />} titulo={`${calc.n ? `${pl(nRuins, "linha ficou", "linhas ficaram")} de fora` : "Nenhuma linha pôde ser corrigida"}: ${causas(ruins)}.`} acoes={acaoRuins} /></div>], // o recibo já cita as linhas em branco: ocupa o lugar do aviso delas
    ["valores", outrosValores.length > 0 && <Aviso icone={<CircleAlertIcon />} titulo={<span>Confira: a conta usa os valores {arquivo ? "de" : "da"} {nomeCol(sel.V)}. Também há números {onde} {nomes(outrosValores)}.</span>} acoes={<>{outrosValores.map((i) => <Fragment key={i}>{troca("V", i, `Usar ${lugar(i)}`)}</Fragment>)}{troca("V", sel.V, `Manter ${lugar(sel.V)}`)}</>} />],
    ["fim", !col.cab && sel.F >= 0 && esc.F === undefined && <Aviso icone={<CalendarIcon />} titulo={<span>Há duas datas por linha. A correção de cada uma para na data {arquivo ? "de" : "da"} {nomeCol(sel.F)}.</span>} acoes={<>{troca("F", -1, "Uma data final para todas")}{troca("F", sel.F, "Manter")}</>} />],
    ["texto", (calc.texto || cheias.length > 0) && !!arquivo && <Aviso erro icone={<CircleAlertIcon />} titulo={<span>{calc.texto ? nomeCol(sel.H) : `Na aba ${plan!.abas[cheias[0].i]}, a coluna ${letra(cheias[0].s.H)}`} tem texto, que será trocado pelo valor corrigido.</span>} acoes={calc.texto && <Button variant="outline" size="sm" onClick={verColunas}>Escolher outra coluna</Button>} />],
    ["ignoradas", calc.ignoradas.length > 0 && <Aviso icone={<EyeOffIcon />} titulo={`${calc.ignoradas.length > 1 ? "Linhas ignoradas" : "Linha ignorada"}: ${lista(calc.ignoradas)}.`} acoes={<Button variant="ghost" size="sm" onClick={() => editar.todas(true)}><Undo2Icon />Trazer de volta</Button>} />],
  ] as [string, ReactNode][]).filter((n) => n[1])
  const abrindo = <><Spinner />{lendo === "grande" ? "Planilha grande, aguarde" : "Lendo a planilha"}</>
  const chave = (id: string, t: string, d: string, v: boolean, f: (v: boolean) => void) => <Field orientation="horizontal"><FieldContent><FieldLabel htmlFor={id}>{t}</FieldLabel><FieldDescription id={`${id}-d`}>{d}</FieldDescription></FieldContent><Switch id={id} aria-describedby={`${id}-d`} checked={v} onCheckedChange={f} /></Field>

  return (
    <>
      <p className="sr-only" role="status">{feito} {recibo?.ass === ass ? recibo.texto : falado}</p>
      <Input ref={arq} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden="true" accept=".xlsx,.xlsm,.xls,.csv,.tsv,.txt" onChange={(e) => { receberVarios([...(e.target.files ?? [])]); e.target.value = "" }} />

      <header className="bg-laranja text-ameixa">
        <div className="mx-auto max-w-3xl px-4 pt-6 pb-8 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <h1 className="font-bold">Correção pelo {ind}</h1>
            <Button id="como" variant="faixaLeve" className="-my-2.5 -mr-3 px-3" aria-haspopup="dialog" onPointerEnter={trazAjuda} onFocus={trazAjuda} onClick={() => { setAjuda(true); setUsouAjuda(true) }}><CircleHelpIcon />Como usar</Button>
          </div>
          <div className="conteudo mt-5 min-h-[11.5rem]">
            {temResultado ? (
              <div className="troca" key="total">
                <p className="leading-tight font-bold tracking-[-0.02em] whitespace-nowrap" style={{ fontSize: `min(3.5rem, calc((100vw - 2rem) / ${(preco.length * 0.58).toFixed(1)}))` }}><Numero valor={calc.c} formata={reais} /></p>
                <h2 id="t4" tabIndex={-1} className="mt-1 text-lg outline-none">{nRuins ? `${num(calc.n, 0)} de ${pl(linhas.length, "valor corrigido", "valores corrigidos")}` : pl(linhas.length, "valor corrigido", "valores corrigidos")}{sel.F >= 0 ? ", cada um até a sua data final" : ` até ${rot(fim)}`}. Antes, {reais(calc.o)}.</h2>
              </div>
            ) : (
              <div className="troca" key="inicio">
                <h2 id="t4" tabIndex={-1} className="max-w-xl text-[1.75rem] leading-tight font-bold text-balance outline-none sm:text-[2.25rem]">{trabalhando ? "Nenhuma linha pôde ser corrigida" : problema && !semLeitura ? "Escolha a coluna da data e a do valor" : "Abra a planilha e baixe com o valor corrigido ao lado"}</h2>
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              {trabalhando ? <>
                <Button size="lg" variant="faixa" disabled={!podeBaixar} onClick={principal}>{icone}{rotuloBaixar}</Button>
                <Button size="lg" variant="faixaLeve" className="px-4 max-[350px]:-ml-4" onClick={tirar}>Começar de novo</Button>
              </> : <Button id="enviar" size="lg" variant="faixa" disabled={ocupadoLendo} onClick={() => arq.current?.click()}>{ocupadoLendo ? abrindo : <><FileSpreadsheetIcon className="size-5" />Abrir planilha</>}</Button>}
            </div>
          </div>
        </div>
      </header>

      <main ref={area} aria-busy={calculando || undefined} className={cn("mx-auto min-h-[70vh] max-w-3xl space-y-6 px-4 pt-6 pb-16 sm:px-6", calculando && "ocupada")}>
        {(trabalhando || (problema && !semLeitura)) && <Collapsible open={colAberta || problema} onOpenChange={setColAberta}>
          <div className="flex flex-wrap items-end gap-x-2 gap-y-3">
            {sel.F < 0 && <FieldSet className="gap-0">
              <FieldLegend variant="label" className="mb-1.5!">Corrigir até</FieldLegend>
              <div className="flex gap-2">
                <div className="w-20"><Lista id="mes" rotulo="Mês final" valor={fim % 12} opcoes={MES.map((t, v) => ({ v, t, off: ano * 12 + v > maxFim }))} onChange={(v) => mudaFim(ano * 12 + +v)} /></div>
                <div className="w-24"><Lista id="ano" rotulo="Ano final" valor={ano} opcoes={Array.from({ length: anoMax - x.ano + 1 }, (_, i) => ({ v: anoMax - i, t: String(anoMax - i) }))} onChange={(v) => mudaFim(+v * 12 + (fim % 12))} /></div>
              </div>
            </FieldSet>}
            <Field className="w-24 gap-1.5"><FieldLabel htmlFor="ind">Índice</FieldLabel><Lista id="ind" valor={ind} opcoes={[...Object.keys(INDICES).map((v) => ({ v, t: v })), ...EM_BREVE.map((t) => ({ v: t, t: `${t} (em breve)`, off: true }))]} onChange={setInd} /></Field>
            {plan && (arquivo?.uteis?.length ?? 0) > 1 && <Field className="w-40 gap-1.5"><FieldLabel htmlFor="aba">Aba</FieldLabel><Lista id="aba" valor={aba} opcoes={plan.abas.map((t, v) => ({ v, t }))} onChange={(v) => trocaAba(+v)} /></Field>}
            {!problema && <CollapsibleTrigger asChild><Button id="altera" variant="ghost">Opções<ChevronDownIcon className={cn("transition-transform duration-200", colAberta && "rotate-180")} /></Button></CollapsibleTrigger>}
          </div>
          <CollapsibleContent>
            <FieldGroup className="pt-6 pb-2">
              {mostraCol && <div className="grid gap-4 sm:grid-cols-2">
                {!semNada && <>
                  <CampoLista id="cI" rotulo="Coluna da data" valor={sel.I} opcoes={opcoes("I")} onChange={escolhe("I")} erro={errI} />
                  <CampoLista id="cV" rotulo="Coluna do valor" valor={sel.V} opcoes={opcoes("V")} onChange={escolhe("V")} erro={errV} />
                  {arquivo && <CampoLista id="cH" rotulo="Escrever o corrigido em" valor={sel.H} opcoes={[{ v: NOVA, t: `Coluna nova, ${letra(largura)}` }, ...opcoes("H")]} onChange={escolhe("H")} />}
                  {usaColF && <CampoLista id="cF" rotulo="Data final" valor={sel.F} opcoes={[{ v: -1, t: "A mesma para todas" }, ...opcoes("F").filter((o) => col.qd[o.v] > 0)]} onChange={escolhe("F")} />}
                  {sel.I >= 0 && col.qm[sel.I] > 0 && <CampoLista id="cM" rotulo="Ordem das datas" valor={sel.M} opcoes={[...(sel.M < 0 ? [{ v: -1, t: "Escolha a ordem" }] : []), { v: 0, t: "Dia/mês" }, { v: 1, t: "Mês/dia" }, ...(col.qb[sel.I] ? [{ v: 2, t: "Mês/dia só onde não cabe" }] : [])]} onChange={escolhe("M")} />}
                </>}
              </div>}
              {outras.length > 0 && chave("todas", "Preencher todas as abas", `Também ${outras.map((i) => plan!.abas[i]).join(" e ")}, no mesmo arquivo.`, !!dados.todas, (v) => { marca(); setDados({ ...dados, todas: v }) })}
              {chave("si", "Incluir o mês inicial", "No DrCalc, fica ligado.", comIni, (v) => mudaRegra([v, comFim, piso]))}
              {chave("sf", "Incluir o mês final", "No DrCalc, fica desligado.", comFim, (v) => mudaRegra([comIni, v, piso]))}
              {chave("sp", "Nunca abaixo do original", "No DrCalc, fica ligado.", piso, (v) => mudaRegra([comIni, comFim, v]))}
              {trabalhando && <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={!podeBaixar} onClick={baixarMemoria}>{ic("baixarMemoria", <DownloadIcon />)}Baixar memória de cálculo</Button>
                {!colado ? <Button variant="outline" disabled={!podeBaixar} onClick={copiarColuna}>{ic("copiarColuna", <ClipboardCopyIcon />)}Copiar coluna</Button> : <Button variant="outline" disabled={!podeBaixar} onClick={arquivo ? baixarCsv : baixarColado}>{ic(arquivo ? "baixarCsv" : "baixarColado", <DownloadIcon />)}Baixar CSV</Button>}
              </div>}
              <p className="text-[0.9375rem] text-muted-foreground">Índices de {rot(k0(x))} a {rot(kN(x))}. Fonte: {x.fonte}.{base.falhou && " Sem conexão com o Banco Central agora."} Sem juros, multa ou honorários. Desde 30/08/2024, a Lei 14.905/2024 pode trocar o INPC pelo IPCA: vale o que a sentença mandar.</p>
            </FieldGroup>
          </CollapsibleContent>
        </Collapsible>}

        <Surge>{esperado > kN(x) && (fimSel === null || fimSel > maxFim) && sel.F < 0 && <div className="rounded-lg border"><ItemGroup aria-label="Índices"><Aviso erro="icone" icone={<CircleAlertIcon />} titulo={`O índice de ${rot(kN(x) + 1)} ainda não entrou aqui. A conta usa os índices até ${rot(kN(x))}.`} acoes={claude() ? <Button variant="outline" size="sm" asChild><a href="https://giovannibot.github.io/correcao-inpc/" target="_blank" rel="noreferrer">Abrir o site atualizado</a></Button> : <Button variant="outline" size="sm" disabled={buscando} onClick={buscaIndices}>{buscando && <Spinner />}Buscar de novo</Button>} /></ItemGroup></div>}</Surge>
        <Surge>{espera && !temAlgo && <Alert><FileSpreadsheetIcon /><AlertTitle>Abra {espera.perdido!.nome} de novo para continuar</AlertTitle><AlertDescription>O que você digitou volta com ele.</AlertDescription></Alert>}</Surge>
        <Surge>{erro && <Alert id="falha" variant="destructive" className="pr-12"><CircleAlertIcon /><AlertTitle>{erro.titulo}</AlertTitle><AlertDescription>{erro.texto}</AlertDescription><Button variant="ghost" size="icon-sm" className="absolute top-1.5 right-1.5 text-foreground" aria-label="Fechar o aviso" onClick={() => { setErro(null); noId(trabalhando ? "t4" : "enviar") }}><XIcon /></Button></Alert>}</Surge>

        {!fonte.arquivo && <Field data-invalid={invalido || undefined}>
          <FieldLabel htmlFor="txt">{trabalhando ? "Colunas de data e valor" : "Ou cole aqui as colunas de data e valor"}</FieldLabel>
          <Textarea id="txt" spellCheck={false} autoComplete="off" aria-invalid={invalido || undefined} aria-describedby={invalido ? "txt-e" : undefined} className="field-sizing-fixed h-36 resize-y leading-7 whitespace-pre [tab-size:10em]" value={dados.texto} placeholder={"03/11/2022\t3.199,90\n15/03/2018\t1.500,00"} onBlur={() => setParou(true)} onPaste={(e) => { // o campo nunca recebe as linhas vazias do fim: com a coluna inteira copiada, o navegador travaria
              const cru = e.clipboardData.getData("text/plain"), t = semSobra(cru), c = e.currentTarget
              if (!t && cru.includes("\n")) return e.preventDefault()
              if (t.length === cru.length || !t) return
              e.preventDefault()
              if (t.length > 4_000 || !document.execCommand("insertText", false, t)) digitar(c.value.slice(0, c.selectionStart) + t + c.value.slice(c.selectionEnd)) }} onChange={(e) => { const c = e.currentTarget; if (c.value.length - dados.texto.length > 10) setTimeout(() => { c.scrollLeft = 0 }, 30); digitar(c.value) }} />
          <Surge>{invalido && <FieldError id="txt-e">{/#{4}/.test(dados.texto) ? "O Excel copiou #### porque a coluna está estreita. Alargue a coluna lá e copie de novo." : "Não encontrei data e valor neste texto. Cada linha precisa dos dois, assim: 03/11/2022 e 3.199,90."}</FieldError>}</Surge>
          {!trabalhando && <FieldDescription>Nada sai do seu aparelho.</FieldDescription>}
        </Field>}

        {trabalhando && <div className="space-y-3">
          {resumo && <p>{fonte.arquivo && <b className="wrap-anywhere">{fonte.arquivo.nome}. </b>}{resumo}</p>}
          <Surge>{avisos.length > 0 && <div className="rounded-lg border"><ItemGroup aria-label="Avisos"><ListaSurge itens={avisos} /></ItemGroup></div>}</Surge>
          {linhas.length > 12 && <InputGroup>
            <InputGroupInput id="busca" type="search" aria-label="Buscar na tabela" autoComplete="off" placeholder="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") limpaBusca() }} />
            <InputGroupAddon><SearchIcon /></InputGroupAddon>
            {(busca || filtraErros) && <InputGroupAddon align="inline-end"><InputGroupText role="status">{num(vistas.length, 0)} de {num(linhas.length, 0)}</InputGroupText>{busca && <InputGroupButton size="icon-sm" aria-label="Limpar a busca" onClick={limpaBusca}><XIcon /></InputGroupButton>}</InputGroupAddon>}
          </InputGroup>}
          {vistas.length ? <Resultados key={`${arquivo?.id}|${aba}`} linhas={vistas} indice={x} temFim={sel.F >= 0} temDesc={sel.T >= 0} total={totVistas.n > 1 && (!!busca || filtraErros) ? { ...totVistas, nome: "Soma destas linhas" } : undefined} editar={editar} trecho={buscaD.trim() ? trecho : undefined} />
            : <Empty><EmptyHeader><EmptyTitle>Nenhuma linha com “{busca}”</EmptyTitle></EmptyHeader><EmptyContent><Button variant="outline" onClick={limpaBusca}>Limpar a busca</Button></EmptyContent></Empty>}
        </div>}
      </main>

      <div className="solta pointer-events-none fixed inset-0 z-50 grid place-items-center bg-laranja text-ameixa" data-on={arrasta || undefined} aria-hidden={!arrasta}><p className="flex items-center gap-3 text-3xl font-bold"><FileSpreadsheetIcon className="size-9" />Solte a planilha aqui</p></div>
      {usouAjuda && <Suspense><Ajuda aberta={ajuda} fecha={() => setAjuda(false)} /></Suspense>}
      <Toaster position="bottom-center" />
    </>
  )
}
