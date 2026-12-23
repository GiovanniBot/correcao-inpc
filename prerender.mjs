// O HTML já sai com a tela desenhada: a primeira imagem não espera o JavaScript.
import { readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs"
import { pathToFileURL } from "node:url"
const { html } = await import(pathToFileURL(".ssr/server.js"))
let p = readFileSync("dist/index.html", "utf8")
const css = p.match(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+)"[^>]*>/)
p = p.replace(css[0], () => `<style>${readFileSync("dist/" + css[1], "utf8").replace(/url\(\.?\/?(?=[\w-]+\.woff2)/g, "url(./assets/")}</style>`)
p = p.replace(/(<script type="module") crossorigin/, "$1").replace("<!--app-->", () => html())
// Só o próprio site roda script, e só fala com o Banco Central e o IBGE: nem um pacote invadido conseguiria mandar a planilha para fora.
// O artefato do Claude tem a proteção dele e injeta scripts próprios: lá, SEM_CSP=1.
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src https://api.bcb.gov.br https://servicodados.ibge.gov.br; base-uri 'none'; form-action 'none'"
if (/<script>/.test(p)) throw Error("Script solto no HTML: a CSP bloquearia.")
if (!process.env.SEM_CSP) p = p.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`)
writeFileSync("dist/index.html", p); rmSync("dist/" + css[1]); rmSync(".ssr", { recursive: true })
