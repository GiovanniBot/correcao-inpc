// O HTML já sai com a tela desenhada: a primeira imagem não espera o JavaScript.
import { readFileSync, writeFileSync, rmSync } from "node:fs"
import { pathToFileURL } from "node:url"
const { paginas } = await import(pathToFileURL(".ssr/server.js"))
// Só o próprio site roda script, e só fala com o Banco Central e o IBGE: nem um pacote invadido conseguiria mandar a planilha para fora.
// O artefato do Claude tem a proteção dele e injeta scripts próprios: lá, SEM_CSP=1.
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src https://api.bcb.gov.br https://servicodados.ibge.gov.br; base-uri 'none'; form-action 'none'"
const folhas = new Set()
for (const [arq, html] of Object.entries(paginas)) {
  let p = readFileSync(`dist/${arq}`, "utf8")
  const css = [...p.matchAll(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+)"[^>]*>/g)]
  if (css.length !== 1) throw Error(`${arq}: esperava uma folha de estilo, vieram ${css.length}.`)
  p = p.replace(css[0][0], () => `<style>${readFileSync("dist/" + css[0][1], "utf8").replace(/url\(\.?\/?(?=[\w-]+\.woff2)/g, "url(./assets/")}</style>`)
  p = p.replace(/(<script type="module") crossorigin/, "$1").replace("<!--app-->", html)
  if (/<script>/.test(p)) throw Error("Script solto no HTML: a CSP bloquearia.")
  if (!process.env.SEM_CSP) p = p.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`)
  writeFileSync(`dist/${arq}`, p); folhas.add(css[0][1])
}
for (const f of folhas) rmSync("dist/" + f)
rmSync(".ssr", { recursive: true })
