// Guarda o trabalho só desta aba do navegador, para sobreviver a um recarregamento.
// As escolhas ficam na sessão. A planilha fica no banco do navegador, cifrada com uma chave que só a sessão tem:
// fechou a aba, a chave some e o que restou não pode mais ser lido.
const CHAVE = "correcao", REGRA = "correcao:regra", SEGREDO = "correcao:chave"
export type RegraMeses = [comIni: boolean, comFim: boolean, piso: boolean]
export type ArquivoGuardado = { nome: string; aba: number; id?: string; bytes?: number }
export type Guardado = { antes?: Guardado; texto?: string; arquivo?: ArquivoGuardado; perdido?: { nome: string; bytes: number }; escolhas?: Record<number, object>; ajustes?: Record<number, object>; todas?: boolean; hist?: object[]; fimSel?: number | null; regra?: RegraMeses; ind?: string }
export const guardar = (g: Guardado | null) => { try { g ? sessionStorage.setItem(CHAVE, JSON.stringify(g)) : sessionStorage.removeItem(CHAVE) } catch { /* sem armazenamento */ } }
export const recuperar = (): Guardado | null => { try { return JSON.parse(sessionStorage.getItem(CHAVE) ?? "null") } catch { return null } }
export const guardarRegra = (r: RegraMeses) => { try { localStorage.setItem(REGRA, JSON.stringify(r)) } catch { /* sem armazenamento */ } }
export const regraDe = (r: unknown): RegraMeses | null => (Array.isArray(r) ? [!!r[0], !!r[1], r[2] !== false] : null)
export const lerRegra = (): RegraMeses | null => { try { return regraDe(JSON.parse(localStorage.getItem(REGRA) ?? "null")) } catch { return null } }

const pede = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const loja = async (modo: IDBTransactionMode) => { const r = indexedDB.open("correcao", 1); r.onupgradeneeded = () => r.result.createObjectStore("arquivos"); return (await pede(r)).transaction("arquivos", modo).objectStore("arquivos") }
const chave = async () => {
  let k = sessionStorage.getItem(SEGREDO)
  if (!k) { k = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))); sessionStorage.setItem(SEGREDO, k) }
  return crypto.subtle.importKey("raw", Uint8Array.from(atob(k), (c) => c.charCodeAt(0)), "AES-GCM", false, ["encrypt", "decrypt"])
}
type Registro = { iv: Uint8Array<ArrayBuffer>; dado: ArrayBuffer; texto: boolean; t: number }
/** Devolve false quando o navegador não deixou guardar. */
export async function guardarArquivo(id: string, d: ArrayBuffer | string): Promise<boolean> {
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12)), texto = typeof d === "string"
    const dado = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await chave(), texto ? new TextEncoder().encode(d) : d)
    await pede((await loja("readwrite")).put({ iv, dado, texto, t: Date.now() } satisfies Registro, id)); return true
  } catch { return false }
}
export async function lerArquivoGuardado(id: string): Promise<ArrayBuffer | string | null> {
  try {
    const r = (await pede((await loja("readonly")).get(id))) as Registro | undefined; if (!r) return null
    const d = await crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv }, await chave(), r.dado)
    return r.texto ? new TextDecoder().decode(d) : d
  } catch { return null }
}
/** Apaga o que sobrou de abas antigas. */
export async function faxina() {
  try { const s = await loja("readwrite"), c = s.openCursor(); c.onsuccess = () => { const k = c.result; if (!k) return; if (Date.now() - (k.value as Registro).t > 12 * 36e5) k.delete(); k.continue() } } catch { /* sem banco */ }
}
