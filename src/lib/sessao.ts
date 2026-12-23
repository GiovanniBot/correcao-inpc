// A planilha nunca é guardada: fechou ou recarregou a página, ela some. Só a regra da conta fica lembrada.
const REGRA = "correcao:regra"
export type RegraMeses = [comIni: boolean, comFim: boolean, piso: boolean]
export const guardarRegra = (r: RegraMeses) => { try { localStorage.setItem(REGRA, JSON.stringify(r)) } catch { /* sem armazenamento */ } }
export const lerRegra = (): RegraMeses | null => { try { const r = JSON.parse(localStorage.getItem(REGRA) ?? "null"); return Array.isArray(r) ? [!!r[0], !!r[1], r[2] !== false] : null } catch { return null } }
/** Versões antigas guardavam a planilha para sobreviver a um recarregamento. Apaga o que tiver sobrado. */
export const apagaAntigos = () => { try { for (const k of ["correcao", "correcao:chave"]) sessionStorage.removeItem(k); indexedDB.deleteDatabase("correcao") } catch { /* sem armazenamento */ } }
