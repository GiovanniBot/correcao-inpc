// Zip feito para planilhas: abre e grava com o compressor do próprio navegador, fora da linha principal.
// O que não mudou é copiado como está, sem descompactar: uma aba enorme não custa nada ao salvar.
type Entrada = { nome: string; metodo: number; crc: number; tam: number; dados: Uint8Array }
export type Zip = Map<string, Entrada>

const passa = (d: Uint8Array | string, t: GenericTransformStream) => new Response(new Blob([d as BlobPart]).stream().pipeThrough(t as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>))

export function lerZip(buf: ArrayBuffer): Zip {
  const v = new DataView(buf), n = buf.byteLength, txt = new TextDecoder(), z: Zip = new Map()
  let f = n - 22; while (f >= 0 && f > n - 66_000 && v.getUint32(f, true) !== 0x06054b50) f--
  if (f < 0 || v.getUint32(f, true) !== 0x06054b50) throw Error("zip")
  const total = v.getUint16(f + 10, true); let p = v.getUint32(f + 16, true)
  for (let i = 0; i < total; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw Error("zip")
    const metodo = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), comp = v.getUint32(p + 20, true), tam = v.getUint32(p + 24, true)
    const a = v.getUint16(p + 28, true), b = v.getUint16(p + 30, true), c = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true)
    const nome = txt.decode(new Uint8Array(buf, p + 46, a)).replace(/\\/g, "/").replace(/^\//, "")
    if (v.getUint32(local, true) !== 0x04034b50 || (metodo !== 0 && metodo !== 8)) throw Error("zip")
    const ini = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true)
    z.set(nome, { nome, metodo, crc, tam, dados: new Uint8Array(buf, ini, comp) }); p += 46 + a + b + c
  }
  return z
}
/** Descompacta aos pedaços. Para se sair mais do que o arquivo declara, ou mais do que uma planilha de verdade tem. */
async function* abre(e: Entrada) {
  if (e.tam > 700_000_000) throw Error("grande")
  const r = new Blob([e.dados as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw") as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>).getReader(); let n = 0
  try { for (;;) { const { done, value } = await r.read(); if (done) return; n += value.length; if (n > e.tam) throw Error("zip"); yield value } } finally { r.cancel().catch(() => {}) }
}
export async function textoDe(z: Zip, nome: string): Promise<string | null> {
  const e = z.get(nome); if (!e) return null
  if (e.metodo === 0) return new TextDecoder().decode(e.dados)
  let t = ""; const d = new TextDecoder(); for await (const p of abre(e)) t += d.decode(p, { stream: true }); return t + d.decode()
}

/** Texto de uma aba até a última célula preenchida. Lê aos pedaços: a tela não trava, e o fim vazio é descartado. */
export async function textoUtil(z: Zip, nome: string): Promise<string | null> {
  const e = z.get(nome); if (!e || e.metodo === 0 || e.tam < 3_000_000) return textoDe(z, nome)
  const d = new TextDecoder()
  let util: string[] = [], vazio: string[] = [], rabo = "", folga = performance.now()
  for await (const value of abre(e)) {
    const p = d.decode(value, { stream: true })
    if (p) { vazio.push(p); if (/<\/(\w+:)?c>/.test(rabo + p)) { for (const v of vazio) util.push(v); vazio = [] } rabo = p.slice(-24) }
    if (performance.now() - folga > 12) { await new Promise((ok) => setTimeout(ok, 0)); folga = performance.now() }
  }
  return util.join("") + (vazio[0] ?? "")
}

const TAB = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const crc32 = (d: Uint8Array) => { let c = ~0; for (let i = 0; i < d.length; i++) c = TAB[(c ^ d[i]) & 255] ^ (c >>> 8); return ~c >>> 0 }
export async function nova(nome: string, texto: string): Promise<Entrada> {
  const d = new TextEncoder().encode(texto)
  return { nome, metodo: 8, crc: crc32(d), tam: d.length, dados: new Uint8Array(await passa(d, new CompressionStream("deflate-raw")).arrayBuffer()) }
}
export function gravarZip(z: Iterable<Entrada>): Uint8Array {
  const es = [...z].map((e) => ({ ...e, n: new TextEncoder().encode(e.nome), pos: 0 }))
  const o = new Uint8Array(es.reduce((t, e) => t + 76 + e.n.length * 2 + e.dados.length, 22)), v = new DataView(o.buffer)
  let p = 0
  // versão 2.0, nomes em UTF-8, 01/01/1980
  const comum = (q: number, e: (typeof es)[number]) => { v.setUint16(q, 20, true); v.setUint16(q + 2, 0x800, true); v.setUint16(q + 4, e.metodo, true); v.setUint32(q + 6, 0x00210000, true); v.setUint32(q + 10, e.crc, true); v.setUint32(q + 14, e.dados.length, true); v.setUint32(q + 18, e.tam, true); v.setUint16(q + 22, e.n.length, true) }
  for (const e of es) { e.pos = p; v.setUint32(p, 0x04034b50, true); comum(p + 4, e); o.set(e.n, p + 30); o.set(e.dados, p + 30 + e.n.length); p += 30 + e.n.length + e.dados.length }
  const ini = p
  for (const e of es) { v.setUint32(p, 0x02014b50, true); v.setUint16(p + 4, 20, true); comum(p + 6, e); v.setUint32(p + 42, e.pos, true); o.set(e.n, p + 46); p += 46 + e.n.length }
  v.setUint32(p, 0x06054b50, true); v.setUint16(p + 8, es.length, true); v.setUint16(p + 10, es.length, true); v.setUint32(p + 12, p - ini, true); v.setUint32(p + 16, ini, true)
  return o
}
